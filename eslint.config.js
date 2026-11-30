import js from "@eslint/js";
import tseslint from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";

const otherWorkspacePackages = [
  "@mathsui/providers-anthropic",
  "@mathsui/providers-openai-compat",
  "@mathsui/verifier-lean",
  "@mathsui/source-local",
  "@mathsui/server",
  "@mathsui/web",
];

export default tseslint.config(
  { ignores: ["**/dist/**", "**/node_modules/**", "lean/**", "coverage/**", ".claude/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    },
  },
  {
    // The core owns the ports; it must never depend on an adapter or a vendor SDK.
    files: ["packages/core/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: otherWorkspacePackages, message: "packages/core must not import adapters or front ends." },
            { group: ["@anthropic-ai/*", "openai", "openai/*"], message: "packages/core must not import vendor SDKs; add an adapter package." },
            { group: ["node:*", "fs", "path", "child_process"], message: "packages/core stays runtime-neutral; do Node I/O in an adapter." },
          ],
        },
      ],
    },
  },
  {
    files: ["apps/web/**/*.{ts,tsx}"],
    plugins: { "react-hooks": reactHooks },
    rules: { ...reactHooks.configs.recommended.rules },
  },
);
