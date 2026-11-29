import { describe, expect, test } from "bun:test";

import {
    DEFAULT_MIN,
    DEFAULT_REPORT_PATH,
    coveragePercent,
    evaluateCoverage,
    parseArgs,
    totalLines,
    validateMin,
} from "../../scripts/check-coverage-parse.mjs";

const report = [
    "TN:",
    "SF:src/shared/api/client.ts",
    "LF:120",
    "LH:118",
    "end_of_record",
    "SF:src/features/modules/modules-view-model.ts",
    "LF:80",
    "LH:40",
    "end_of_record",
].join("\n");

describe("parseArgs", () => {
    test("defaults to a 65 percent floor and coverage/lcov.info", () => {
        expect(DEFAULT_MIN).toBe(65);
        expect(parseArgs([])).toEqual({ min: 65, path: DEFAULT_REPORT_PATH });
    });

    test("accepts both flag spellings, fractions and a custom path", () => {
        expect(parseArgs(["--min", "65"])).toEqual(parseArgs(["--min=65"]));
        expect(parseArgs(["--min=73.5", "coverage/custom.info"])).toEqual({
            min: 73.5,
            path: "coverage/custom.info",
        });
    });

    test.each([
        "--min",
        "--min=",
        "--min=0",
        "--min=101",
        "--min=NaN",
        "--bogus",
        "",
        "a.info b.info",
    ])("rejects %s", (argument) => {
        expect(() => parseArgs(argument.split(" "))).toThrow();
    });

    test("validateMin rejects NaN and out of range values", () => {
        expect(() => validateMin(Number.NaN)).toThrow();
        expect(() => validateMin(0)).toThrow();
        expect(() => validateMin(100.1)).toThrow();
        expect(validateMin(100)).toBe(100);
    });
});

describe("totalLines", () => {
    test("sums LF and LH across files", () => {
        expect(totalLines(report)).toEqual({ found: 200, hit: 158 });
    });

    test("accepts CRLF reports and reports with no records", () => {
        expect(totalLines("SF:a.ts\r\nLF:2\r\nLH:1\r\nend_of_record\r\n")).toEqual({
            found: 2,
            hit: 1,
        });
        expect(totalLines("TN:\nend_of_record")).toEqual({ found: 0, hit: 0 });
    });

    test.each([
        "LF:10",
        "LH:1",
        "LF:1\nLF:2\nLH:1",
        "LF:1\nLH:2",
        "SF:a.ts\nLF:-1\nLH:0",
        "SF:a.ts\nLF:1.5\nLH:1",
        "SF:a.ts\nLF:1\nLH:1\nLF:2\nLH:1\nend_of_record",
    ])("rejects malformed report %#", (lcov) => {
        expect(() => totalLines(lcov)).toThrow();
    });

    test("coveragePercent rejects empty and inconsistent totals", () => {
        expect(coveragePercent({ found: 4, hit: 3 })).toBe(75);
        expect(() => coveragePercent({ found: 0, hit: 0 })).toThrow();
        expect(() => coveragePercent({ found: 2, hit: 3 })).toThrow();
    });
});

describe("evaluateCoverage", () => {
    test("fails below the floor and passes at the floor", () => {
        expect(evaluateCoverage(report, 80).passes).toBe(false);
        expect(evaluateCoverage(report, 79).passes).toBe(true);
        expect(evaluateCoverage(report, 65)).toMatchObject({ found: 200, hit: 158 });
    });
});
