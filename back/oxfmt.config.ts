import { defineConfig } from "oxfmt";

export default defineConfig({
    tabWidth: 4,
    sortImports: true,
    // No Tailwind in the backend, and package.json is owned by the workspace
    // root tooling — never rewrite it from a formatter run.
    sortTailwindcss: false,
    sortPackageJson: false,
});
