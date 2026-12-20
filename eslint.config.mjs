import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "next-env.d.ts",
    "dist/**",
    ".test-output/**",
    ".local/**",
    ".wrangler/**",
    ".sites-runtime/**",
    // 3D pet stage (docs/PETS.md): static page, vendored three.js r128 and plain-script models served as-is.
    "public/lingchong/**",
    // 《寻灵》网关由灵宠仓库导出、在那边检查（lib/xunling/README.md）；这里自己写的入口 lib/xunling/entry.ts 照常检查。
    "lib/xunling/gateway/**",
    "lib/xunling/contracts/**",
    "lib/xunling/live/**",
    "lib/xunling/battle-events/**",
    "lib/xunling/world-sync.ts",
  ]),
  {
    files: ["components/ui/**/*.{ts,tsx}", "hooks/use-mobile.ts"],
    rules: {
      // These files are vendored verbatim from shadcn@4.17.0. Keep the
      // registry source intact while applying the stricter rules to Site code.
      "@typescript-eslint/no-unused-vars": "off",
      "react-hooks/purity": "off",
      "react-hooks/set-state-in-effect": "off",
    },
  },
]);

export default eslintConfig;
