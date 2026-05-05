#!/usr/bin/env node
/**
 * costbook-parse CLI
 *
 * Usage:
 *   costbook-parse <pdf> [options]
 *
 * Options:
 *   --format craftsman|generic   Parser format (default: craftsman)
 *   --out <path>                 Output path (default: stdout)
 *   --as csv|json                Output format (default: json)
 *   --source <name>              Source name for provenance (default: PDF filename)
 *   --edition <str>              Edition string (e.g. "2026")
 *   --sections <json>            JSON-encoded sections config (advanced)
 *   --help                       Show this message
 *
 * Examples:
 *   costbook-parse 2026-national-construction-estimator.pdf --as csv --out cost-codes.csv
 *   costbook-parse book.pdf --source "RSMeans 2026" --edition 2026 --as json --out out.json
 */

import * as fs from "fs/promises";
import * as path from "path";
import { parsePdf, formats, ParserConfig } from "./index.js";

interface CliArgs {
  pdf: string;
  format: string;
  out: string | null;
  as: "csv" | "json";
  source: string | null;
  edition: string | null;
  sections: ParserConfig["sections"];
  help: boolean;
}

function parseArgs(argv: string[]): CliArgs {
  const args: CliArgs = {
    pdf: "",
    format: "craftsman",
    out: null,
    as: "json",
    source: null,
    edition: null,
    sections: undefined,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--help" || a === "-h") args.help = true;
    else if (a === "--format") args.format = argv[++i] ?? "craftsman";
    else if (a === "--out" || a === "-o") args.out = argv[++i] ?? null;
    else if (a === "--as") {
      const val = argv[++i];
      if (val !== "csv" && val !== "json") {
        throw new Error(`--as must be "csv" or "json", got "${val}"`);
      }
      args.as = val;
    } else if (a === "--source") args.source = argv[++i] ?? null;
    else if (a === "--edition") args.edition = argv[++i] ?? null;
    else if (a === "--sections") {
      const json = argv[++i];
      args.sections = json ? JSON.parse(json) : undefined;
    } else if (!a.startsWith("--") && !args.pdf) {
      args.pdf = a;
    }
  }

  return args;
}

function printHelp(): void {
  console.log(`costbook-parse — extract line items from construction cost-book PDFs

Usage:
  costbook-parse <pdf> [options]

Options:
  --format craftsman|generic   Parser format (default: craftsman)
  --out <path>                 Output path (default: stdout)
  --as csv|json                Output format (default: json)
  --source <name>              Source name for provenance (default: PDF filename)
  --edition <str>              Edition string (e.g. "2026")
  --sections <json>            JSON-encoded sections config (advanced)
  --help                       Show this message

Examples:
  costbook-parse 2026-construction-estimator.pdf --as csv --out cost-codes.csv
  costbook-parse book.pdf --source "RSMeans 2026" --edition 2026 --as json
`);
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));

  if (args.help || !args.pdf) {
    printHelp();
    process.exit(args.help ? 0 : 1);
  }

  const sourceName = args.source ?? path.basename(args.pdf, path.extname(args.pdf));

  console.error(`📖 Parsing: ${args.pdf}`);
  console.error(`📛 Source name: ${sourceName}`);
  if (args.edition) console.error(`📅 Edition: ${args.edition}`);

  const result = await parsePdf(args.pdf, {
    sourceName,
    edition: args.edition ?? undefined,
    sections: args.sections,
  });

  console.error(
    `✅ Pages: ${result.meta.pageCount}, Lines: ${result.meta.lineCount}, ` +
      `Items: ${result.meta.extractedItemCount}, Codes: ${result.meta.generatedCodeCount}`
  );

  const output = args.as === "csv" ? formats.csv(result.codes) : formats.json(result.codes);

  if (args.out) {
    await fs.mkdir(path.dirname(path.resolve(args.out)), { recursive: true });
    await fs.writeFile(args.out, output);
    console.error(`💾 Wrote: ${args.out}`);
  } else {
    process.stdout.write(output);
    process.stdout.write("\n");
  }
}

main().catch((err) => {
  console.error("❌ Error:", err instanceof Error ? err.message : err);
  process.exit(1);
});
