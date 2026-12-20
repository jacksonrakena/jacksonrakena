import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const eslintConfig = [
  ...nextVitals,
  ...nextTypescript,
  {
    ignores: [".next/**", ".open-next/**", "next-env.d.ts", "src/app/invest/data/inputs/**"],
  },
];

export default eslintConfig;
