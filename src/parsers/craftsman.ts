/**
 * Craftsman National Construction Estimator parser.
 *
 * Targets the canonical Craftsman line-item format:
 *   `Description                Craft@Hrs  Unit  Material  Labor  Total`
 *
 * Compatible with:
 *   - National Construction Estimator (2024, 2025, 2026)
 *   - National Electrical Estimator
 *   - National Repair & Remodeling Estimator
 *   - National Painting Cost Estimator
 *
 * Other Craftsman publications follow the same line-item shape and should
 * parse correctly. Open an issue if you find a format the regex misses.
 */

import { CostItem, CostCode, ParserConfig, ParseResult } from "../types.js";

/**
 * Canonical line regex.
 * Captures: 1=description, 2=Craft@Hrs, 3=unit, 4=material, 5=labor, 6=total
 *
 * Example matches:
 *   `2" x 6" joists                     B1@.040    SF    3.00     1.58   4.58`
 *   `Concrete, ready-mix 3000psi        L1@1.50    CY  185.00    78.00 263.00`
 */
const COST_LINE_PATTERN =
  /^(.+?)\s+([A-Z][A-Z0-9]@[\d.]+)\s+([A-Z]+)\s+([\d.,]+)\s+([\d.,]+)\s+([\d.,]+)\s*$/;

/**
 * Parse a single line into a partial CostItem if it matches the cost-line shape.
 * Returns null if the line is not a cost line (e.g., section header, blank, prose).
 */
export function parseCostLine(
  line: string,
  previousDescription: string = ""
): Partial<CostItem> | null {
  const match = line.trim().match(COST_LINE_PATTERN);
  if (!match) return null;

  const [, descRaw, craftHrs, unit, mat, lab, tot] = match;
  const [craft, manhours] = craftHrs.split("@");

  return {
    description: descRaw.trim() || previousDescription,
    craft,
    manhours,
    unit,
    material: parseFloat(mat.replace(/,/g, "")),
    labor: parseFloat(lab.replace(/,/g, "")),
    total: parseFloat(tot.replace(/,/g, "")),
  };
}

/**
 * Generate a stable cost code following pattern {SERVICE}-{CATEGORY}-{MATERIAL}-{SEQ}.
 * Material type is inferred from description keywords; categories are abbreviated
 * (MAT/LAB/EQUIP) and sequence is zero-padded to 3 digits.
 */
export function generateCostCode(
  serviceType: string,
  category: "material" | "labor" | "equipment",
  description: string,
  sequence: number
): string {
  const desc = description.toLowerCase();
  let materialType = "GEN";

  if (/wood|lumber|plywood|2x|board\s?foot|bf/.test(desc)) materialType = "WOOD";
  else if (/concrete|cement|grout/.test(desc)) materialType = "CONC";
  else if (/steel|metal|iron|rebar/.test(desc)) materialType = "STEEL";
  else if (/stone|rock|gravel|riprap/.test(desc)) materialType = "STONE";
  else if (/sand|dirt|fill|topsoil/.test(desc)) materialType = "FILL";
  else if (/deck|trex|composite/.test(desc)) materialType = "DECK";
  else if (/piling|pier|piling|post/.test(desc)) materialType = "PILE";
  else if (/wire|conduit|cable/.test(desc)) materialType = "ELEC";
  else if (/paint|primer|stain/.test(desc)) materialType = "PAINT";

  const servicePrefix = (serviceType || "GEN").toUpperCase().substring(0, 4);
  const catPrefix = category === "material" ? "MAT" : category === "labor" ? "LAB" : "EQUIP";

  return `${servicePrefix}-${catPrefix}-${materialType}-${sequence.toString().padStart(3, "0")}`;
}

/**
 * Map a parsed CostItem into one or two CostCode rows (material + labor).
 * Equipment-only rows are not produced from line items; they require explicit
 * equipment cost-book sections (Craftsman includes those in dedicated chapters).
 */
export function mapToCostCodes(
  item: CostItem,
  sequence: number,
  config: ParserConfig
): CostCode[] {
  const codes: CostCode[] = [];
  const serviceType = item.section || "general";
  const matMarkup = config.defaultMarkup?.material ?? 25;
  const labMarkup = config.defaultMarkup?.labor ?? 0;

  if (item.material > 0) {
    codes.push({
      code: generateCostCode(serviceType, "material", item.description, sequence),
      category: "material",
      service_type: serviceType,
      description: item.description,
      unit: item.unit,
      base_cost_cents: Math.round(item.material * 100),
      markup_percentage: matMarkup,
      source: config.sourceName,
      notes: `Craft: ${item.craft}, Manhours/unit: ${item.manhours}`,
    });
  }

  if (item.labor > 0) {
    codes.push({
      code: generateCostCode(serviceType, "labor", item.description, sequence + 10000),
      category: "labor",
      service_type: serviceType,
      description: `${item.description} - Labor`,
      unit: item.unit,
      base_cost_cents: Math.round(item.labor * 100),
      markup_percentage: labMarkup,
      source: config.sourceName,
      notes: `Craft: ${item.craft}, Manhours/unit: ${item.manhours}`,
    });
  }

  return codes;
}

/**
 * Detect which configured section a line belongs to, by keyword match.
 * Returns null if no section matches.
 */
export function detectSection(line: string, config: ParserConfig): string | null {
  if (!config.sections) return null;
  const lower = line.toLowerCase();

  for (const [sectionName, sectionConfig] of Object.entries(config.sections)) {
    if (sectionConfig.keywords?.some((kw) => lower.includes(kw.toLowerCase()))) {
      return sectionName;
    }
  }
  return null;
}

/**
 * Parse extracted PDF text into structured cost codes.
 * Pure function — accepts text input, no I/O. Caller is responsible for OCR /
 * pdf-parse / etc. before invoking this.
 */
export function parseText(text: string, config: ParserConfig): ParseResult {
  const lines = text.split("\n");
  const items: CostItem[] = [];
  let currentSection = "";
  let currentSubsection = "";

  for (const line of lines) {
    // Update section tracking from headers
    const detectedSection = detectSection(line, config);
    if (detectedSection) {
      currentSection = detectedSection;
      currentSubsection = line.trim();
    }

    // Try to parse as cost line
    const parsed = parseCostLine(line, currentSubsection);
    if (parsed && parsed.material !== undefined) {
      items.push({
        ...(parsed as CostItem),
        section: currentSection || "general",
        subsection: currentSubsection,
      });
    } else if (line.trim() && !parseCostLine(line) && line.length < 100) {
      // Heuristic: short non-cost lines are likely subsection headers
      currentSubsection = line.trim();
    }
  }

  const codes: CostCode[] = [];
  items.forEach((item, idx) => {
    codes.push(...mapToCostCodes(item, idx + 1, config));
  });

  return {
    items,
    codes,
    meta: {
      sourceName: config.sourceName,
      edition: config.edition,
      parsedAt: new Date().toISOString(),
      lineCount: lines.length,
      extractedItemCount: items.length,
      generatedCodeCount: codes.length,
    },
  };
}
