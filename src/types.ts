/**
 * Public types for @lakescape/costbook-parser
 *
 * These types are stable across minor versions. Breaking changes bumped to a new major.
 */

/**
 * Raw cost item parsed from a single line of a cost-book PDF.
 * One CostItem represents one row of the form:
 *   `Description  Craft@Hrs  Unit  Material  Labor  Total`
 */
export interface CostItem {
  /** Human-readable description of the item (e.g., "2x6 PT lumber, 12'") */
  description: string;
  /** Craft code from the cost book (e.g., "B1", "C2", "P1") */
  craft: string;
  /** Manhours per unit, as printed (e.g., "0.040") */
  manhours: string;
  /** Unit of measure (LF, SF, EA, BF, CY, etc.) */
  unit: string;
  /** Material cost per unit, in whole dollars (as printed) */
  material: number;
  /** Labor cost per unit, in whole dollars (as printed) */
  labor: number;
  /** Total cost per unit (material + labor), in whole dollars */
  total: number;
  /** Section header (e.g., "lumber", "concrete") — derived during extraction */
  section: string;
  /** Subsection or sub-header text near this line */
  subsection: string;
}

/**
 * Normalized cost code suitable for ingestion into a downstream catalog database.
 * One CostItem with both material and labor > 0 produces TWO CostCode rows.
 */
export interface CostCode {
  /** Stable identifier following pattern {SERVICE}-{CATEGORY}-{MATERIAL}-{SEQ}, e.g., "DOCK-MAT-WOOD-001" */
  code: string;
  /** material | labor | equipment */
  category: "material" | "labor" | "equipment";
  /** Service grouping (e.g., "dock_repair", "seawall", "general") */
  service_type: string;
  /** Item description (lifted from CostItem) */
  description: string;
  /** Unit of measure */
  unit: string;
  /** Cost in INTEGER CENTS (never floats) */
  base_cost_cents: number;
  /** Markup percentage (0-100), default by category */
  markup_percentage: number;
  /** Source attribution (e.g., "2025 National Construction Estimator") */
  source: string;
  /** Free-form notes (craft, manhours/unit, etc.) */
  notes: string;
}

/**
 * Configuration passed to a parser. Controls section detection and service-type mapping.
 */
export interface ParserConfig {
  /**
   * Source name for provenance attribution. Required.
   * Example: "2025 National Construction Estimator"
   */
  sourceName: string;
  /**
   * Optional edition string. Example: "2025" or "Q1-2026".
   */
  edition?: string;
  /**
   * Section detection rules. Keys are section names; values define keyword matching
   * or page ranges. If absent, all parsed lines are categorized as "general".
   */
  sections?: Record<string, SectionConfig>;
  /**
   * Default markup percentages by category. Material/equipment default to 25, labor 0.
   */
  defaultMarkup?: {
    material?: number;
    labor?: number;
    equipment?: number;
  };
}

export interface SectionConfig {
  /** Keywords that, when found in a line, mark it as belonging to this section */
  keywords?: string[];
  /** Page range (inclusive) where this section appears in the source PDF */
  pageRange?: { start: number; end: number };
  /** Service types this section maps to (used for cost-code service_type field) */
  serviceTypes?: string[];
}

/**
 * Result of a parser run.
 */
export interface ParseResult {
  /** Raw cost items extracted (one per matching line) */
  items: CostItem[];
  /** Normalized cost codes (one item may produce 1 or 2 codes) */
  codes: CostCode[];
  /** Parser metadata for diagnostics */
  meta: {
    sourceName: string;
    edition?: string;
    parsedAt: string;
    pageCount?: number;
    lineCount: number;
    extractedItemCount: number;
    generatedCodeCount: number;
  };
}
