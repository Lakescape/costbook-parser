/**
 * @lakescape/costbook-parser
 *
 * Open-source parser for construction cost-book PDFs.
 *
 * Quickstart:
 *
 *   import { parsePdf, formats } from "@lakescape/costbook-parser";
 *
 *   const result = await parsePdf("./national-construction-estimator-2026.pdf", {
 *     sourceName: "2026 National Construction Estimator",
 *     edition: "2026",
 *     sections: {
 *       lumber: { keywords: ["lumber", "framing", "joist"] },
 *       concrete: { keywords: ["concrete", "cement", "grout"] },
 *     },
 *   });
 *
 *   console.log(`Extracted ${result.codes.length} cost codes`);
 *   await fs.writeFile("cost-codes.json", JSON.stringify(result.codes, null, 2));
 */

import * as fs from "fs/promises";
// @ts-expect-error — pdf-parse ships CommonJS without proper types
import pdfParse from "pdf-parse";

import { ParseResult, ParserConfig } from "./types.js";
import { parseText } from "./parsers/craftsman.js";

export * from "./types.js";
export * as craftsman from "./parsers/craftsman.js";

/**
 * Parse a Craftsman cost-book PDF from disk.
 * Reads the file, runs pdf-parse to extract text, then runs the line-item parser.
 */
export async function parsePdf(pdfPath: string, config: ParserConfig): Promise<ParseResult> {
  const buffer = await fs.readFile(pdfPath);
  const pdf = await pdfParse(buffer);
  const result = parseText(pdf.text, config);
  return {
    ...result,
    meta: {
      ...result.meta,
      pageCount: pdf.numpages,
    },
  };
}

/**
 * Parse cost-book text directly (when caller has already extracted text via
 * Tesseract, custom OCR, or a different PDF library).
 */
export function parseFromText(text: string, config: ParserConfig): ParseResult {
  return parseText(text, config);
}

/**
 * Output formatters.
 */
export const formats = {
  /**
   * Emit cost codes as CSV with headers matching the InsightEngine `cost_codes` schema.
   */
  csv(codes: ParseResult["codes"]): string {
    const headers = [
      "code",
      "category",
      "service_type",
      "description",
      "unit",
      "base_cost_cents",
      "markup_percentage",
      "source",
      "notes",
    ];
    const escape = (s: string): string => `"${s.replace(/"/g, '""')}"`;
    const rows = codes.map((c) => [
      c.code,
      c.category,
      c.service_type,
      escape(c.description),
      c.unit,
      c.base_cost_cents.toString(),
      c.markup_percentage.toString(),
      escape(c.source),
      escape(c.notes),
    ]);
    return [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
  },

  /**
   * Emit cost codes as a JSON array with stable formatting.
   */
  json(codes: ParseResult["codes"], indent: number = 2): string {
    return JSON.stringify(codes, null, indent);
  },
};
