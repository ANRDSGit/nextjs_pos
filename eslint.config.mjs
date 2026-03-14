import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // This repo currently uses `any` in many places; treat it as a gradual-improvement item.
      "@typescript-eslint/no-explicit-any": "warn",

      // This rule is too aggressive for common Next.js/React patterns (mount effects, derived state).
      "react-hooks/set-state-in-effect": "off",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",

    // Prisma client output (generated code)
    "lib/prisma-client-mysql/**",

    // Local scripts (not shipped)
    "prisma/**",
  ]),
]);

export default eslintConfig;
