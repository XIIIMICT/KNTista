import { defineConfig } from "oxlint";

/**
 * oxlint replaces eslint in the backend. Defaults alone would leave imports,
 * Node and test code unchecked, so the relevant plugins are enabled explicitly.
 * `typescript`/`unicorn`/`oxc` stay on from the defaults and are not repeated.
 *
 * `categories` enables recommended sets per plugin; the `rules` below are the
 * deliberate deviations, each with its reason inline.
 */
export default defineConfig({
    plugins: ["typescript", "unicorn", "oxc", "import", "node", "jsdoc", "promise", "vitest"],
    categories: {
        correctness: "error",
        suspicious: "warn",
    },
    env: {
        es2024: true,
        node: true,
    },
    rules: {
        // Nest resolves the `@/`-free relative imports through tsconfig; only
        // real import problems matter, not ordering or dependency budgets.
        "import/no-unassigned-import": "off",
        "import/max-dependencies": "off",

        // Config and Prisma bootstrap deliberately read process.env once.
        "node/no-process-env": "off",

        // Plain block comments document intent; no JSDoc tags are used.
        "jsdoc/require-param": "off",
        "jsdoc/require-returns": "off",

        // Tests import their helpers from `bun:test`, not vitest globals.
        "vitest/require-hook": "off",
        "vitest/prefer-importing-vitest-globals": "off",

        // A `then` that only performs an effect returns nothing on purpose.
        "promise/always-return": "off",

        // Decorators and generated Prisma types use `_`-prefixed names.
        "no-underscore-dangle": "off",
        // Nest modules and documentation-only modules are empty decorated
        // classes by design.
        "typescript/no-extraneous-class": "off",
    },
    overrides: [
        {
            files: ["**/*.test.ts", "**/__tests__/**", "tests/**"],
            rules: {
                "no-console": "off",
            },
        },
    ],
});
