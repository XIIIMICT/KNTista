import { defineConfig } from "oxlint";

/**
 * oxlint covers the JS/TS half of the frontend checks. The defaults enable
 * only unicorn, typescript and oxc, so React hooks, Next App Router and the
 * test helpers would otherwise go unchecked. Arc components are installed
 * source: their internals are never edited, and the rules below deliberately
 * allow the patterns they use.
 */
export default defineConfig({
    plugins: ["react", "react-perf", "nextjs", "vitest", "promise", "node", "import", "jsdoc"],
    categories: {
        correctness: "error",
        suspicious: "warn",
        // React Compiler memoizes JSX props; installed Arc sources are not
        // adapted to these style-only perf rules.
        perf: "off",
    },
    env: {
        browser: true,
        es2024: true,
        node: true,
    },
    rules: {
        "react/react-in-jsx-scope": "off",
        "react/jsx-max-depth": "off",
        "react/jsx-props-no-spreading": "off",
        "react/rules-of-hooks": "error",
        "react/exhaustive-deps": "warn",
        // Installed Arc components list motion values deliberately; a missing
        // dependency there would freeze their animations.
        "react/exhaustive-effect-dependencies": "off",
        "react/no-multi-comp": "off",
        "react/no-unstable-nested-components": ["warn", { allowAsProps: true }],
        "react/immutability": "off",
        "react/refs": "off",
        "react/set-state-in-effect": "off",
        "react/preserve-manual-memoization": "off",
        "react/no-array-index-key": "off",

        // Tests import from bun:test, not vitest globals.
        "vitest/require-hook": "off",
        "vitest/prefer-importing-vitest-globals": "off",

        // Side-effect CSS imports and the @/ alias are intentional.
        "import/no-unassigned-import": "off",
        "import/max-dependencies": "off",

        "jsdoc/require-param": "off",
        "jsdoc/require-returns": "off",

        "node/no-process-env": "off",
        "nextjs/no-html-link-for-pages": "off",
        "nextjs/no-img-element": "off",
        "promise/always-return": "off",
        "no-console": "off",
    },
    overrides: [
        {
            files: ["**/*.test.ts", "**/*.test.tsx", "**/__tests__/**", "e2e/**", "scripts/**"],
            rules: {
                "no-console": "off",
                "react/globals": "off",
            },
        },
    ],
});
