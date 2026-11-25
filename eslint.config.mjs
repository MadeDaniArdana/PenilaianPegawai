import next from "eslint-config-next/core-web-vitals";
import ts from "eslint-config-next/typescript";

const config = [
  { ignores: [".next/**", "src/generated/**", "node_modules/**", "next-env.d.ts", "playwright-report/**", "test-results/**"] },
  ...next,
  ...ts,
  { rules: { "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", destructuredArrayIgnorePattern: "^_" }] } },
];

export default config;
