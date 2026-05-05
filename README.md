# `@lakescape/costbook-parser`

> Open-source parser for construction cost-book PDFs (Craftsman National Construction Estimator and others). Extracts material/labor line items into structured JSON or CSV. **MIT-licensed.**

[![npm](https://img.shields.io/npm/v/@lakescape/costbook-parser?label=npm)](https://www.npmjs.com/package/@lakescape/costbook-parser)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Built by InsightEngine](https://img.shields.io/badge/Built%20by-InsightEngine-1B2A4A)](https://insightengine.io)

The parser the `InsightEngine` SaaS runs on, free for everyone.

---

## Why this exists

Construction cost data is locked in 500+ page PDFs that nobody wants to retype. RSMeans, Craftsman, BNi, Richardson — all proprietary, all expensive, all painful to ingest. We extracted ours for [InsightEngine](https://insightengine.io) (the bid-management SaaS for service contractors) and figured: this part should be open. The catalog *data* is the moat. The *parser* should be a commodity everyone can use.

If you're building bid software, a takeoff tool, or just want to load your team's preferred cost book into a database — start here.

## Installation

```bash
npm install @lakescape/costbook-parser
```

## CLI usage

```bash
# Parse a Craftsman PDF to JSON
npx costbook-parse 2026-national-construction-estimator.pdf --out cost-codes.json

# Or to CSV (Excel-friendly)
npx costbook-parse book.pdf --as csv --out cost-codes.csv \
  --source "2026 National Construction Estimator" \
  --edition 2026
```

Run `npx costbook-parse --help` for full options.

## Programmatic usage

```typescript
import { parsePdf, formats } from "@lakescape/costbook-parser";
import * as fs from "fs/promises";

const result = await parsePdf("./national-construction-estimator-2026.pdf", {
  sourceName: "2026 National Construction Estimator",
  edition: "2026",
  sections: {
    lumber:   { keywords: ["lumber", "framing", "joist", "plywood"] },
    concrete: { keywords: ["concrete", "cement", "grout"] },
    decking:  { keywords: ["decking", "trex", "composite"] },
    marine:   { keywords: ["dock", "piling", "pier", "marine", "bulkhead", "seawall"] },
  },
});

console.log(`Extracted ${result.codes.length} cost codes`);
console.log(`Pages: ${result.meta.pageCount}, Lines: ${result.meta.lineCount}`);

await fs.writeFile("cost-codes.csv", formats.csv(result.codes));
await fs.writeFile("cost-codes.json", formats.json(result.codes));
```

## Output schema

Each cost code follows the [`CostCode` JSON Schema](schema/cost-code.schema.json):

```json
{
  "code": "DOCK-MAT-WOOD-001",
  "category": "material",
  "service_type": "dock_repair",
  "description": "Pressure treated lumber, 2x6x12",
  "unit": "BF",
  "base_cost_cents": 125,
  "markup_percentage": 25,
  "source": "2026 National Construction Estimator",
  "notes": "Craft: B1, Manhours/unit: 0.040"
}
```

**Money is always in INTEGER CENTS.** Never floats. (The cost book prints dollars; we multiply by 100.)

## Supported formats

The default `craftsman` parser targets the canonical Craftsman line-item format:

```
Description                Craft@Hrs  Unit  Material  Labor  Total
2" x 6" joists             B1@.040    SF    3.00      1.58   4.58
```

This format is shared across:

- ✅ National Construction Estimator (2024, 2025, 2026)
- ✅ National Electrical Estimator
- ✅ National Repair & Remodeling Estimator
- ✅ National Painting Cost Estimator
- ✅ Steel Frame House Construction
- ✅ Pipe & Excavation Contracting
- ✅ Basic Engineering for Builders

Other Craftsman publications follow the same line-item shape. Found one that doesn't parse? [Open an issue](https://github.com/Lakescape/costbook-parser/issues).

## What it does NOT do (yet)

- **OCR for scanned PDFs.** Tesseract.js fallback is on the roadmap (P2).
- **Table extraction beyond line items.** Tabula/Camelot integration planned for tables that aren't line-by-line (page indices, equipment chapter charts, etc.).
- **Other publishers** — RSMeans, BNi, Richardson, Marshall & Swift each have different line shapes. Format adapters are the obvious next contribution. PRs welcome.
- **Vendor catalogs** (Basta, Sunstream, etc.) — those are vendor-specific CSV/Excel exports, not cost books.

## Roadmap

| Phase | Deliverable |
|---|---|
| **P1 (this release)** | Craftsman regex parser, CLI, JSON+CSV output, JSON Schema |
| P2 | OCR fallback (Tesseract.js) for scanned PDFs |
| P3 | Table extractor (Tabula or Camelot via Python sidecar) |
| P4 | LLM normalization pass (LlamaParse / Anthropic / OpenAI) |
| P5 | Format adapters: RSMeans, BNi, Richardson, Marshall & Swift |
| P6 | CSI MasterFormat tagging (auto-classify codes by CSI division) |

## Contributing

Pull requests welcome. The high-leverage contributions:

1. **New format adapters.** Add a parser for another publisher in `src/parsers/`.
2. **OCR fallback.** Tesseract.js integration for scanned PDFs.
3. **Test fixtures.** Donate a sample PDF page so we can build regression tests.
4. **Bug reports with sample text.** If a line fails to parse, paste it into an issue. The regex evolves with real-world data.

Run tests with `npm test`. Build with `npm run build`. Lint with `npm run lint`.

## Architectural notes

- **Pure functions.** `parseFromText()` is side-effect-free; `parsePdf()` is the only function that touches the filesystem.
- **No proprietary cost data ships.** Cost books themselves are copyrighted. This package contains parser logic only — bring your own licensed PDF.
- **Stable types.** The `CostCode` and `CostItem` types are public API; semver applies. Schema changes bump major version.
- **Unit of money:** integer cents, always. Never floats. Match the InsightEngine convention.

## License

[MIT](LICENSE) © 2026 Nathan Menkin / [InsightEngine](https://insightengine.io)

## Sponsor

This package is built and maintained by [InsightEngine](https://insightengine.io) — AI-powered bid management, pricing intelligence, and voice agent platform for service contractors. If `costbook-parser` saves you a week of PDF wrestling, [check us out](https://insightengine.io).
