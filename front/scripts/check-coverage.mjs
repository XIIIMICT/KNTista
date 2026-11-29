/**
 * Coverage gate for the frontend. `bun test` can emit LCOV but has no
 * threshold flag, so this reads the report and fails below the line floor.
 *
 * Usage: bun scripts/check-coverage.mjs [--min 65] [--min=65] [report/path]
 */
import { readFileSync } from "node:fs";

import { evaluateCoverage, parseArgs } from "./check-coverage-parse.mjs";

function fail(error) {
    console.error(`coverage gate: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
}

function main() {
    let args;
    try {
        args = parseArgs(process.argv.slice(2));
    } catch (error) {
        fail(error);
    }

    let lcov;
    try {
        lcov = readFileSync(args.path, "utf8");
    } catch {
        console.error(`coverage gate: ${args.path} not found. Run bun test --coverage first.`);
        process.exit(1);
    }

    let result;
    try {
        result = evaluateCoverage(lcov, args.min);
    } catch (error) {
        fail(error);
    }

    const summary = `${result.percent.toFixed(2)}% of ${result.found} lines (${result.hit} hit)`;
    if (!result.passes) {
        console.error(`coverage gate: ${summary} is below the ${args.min}% floor.`);
        process.exit(1);
    }
    console.log(`coverage gate: ${summary} meets the ${args.min}% floor.`);
}

main();
