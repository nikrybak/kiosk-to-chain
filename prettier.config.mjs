const config = {
  printWidth: 100,
  semi: true,
  singleQuote: false,
  trailingComma: "all",
  endOfLine: "lf",
  plugins: ["@ianvs/prettier-plugin-sort-imports"],
  importOrder: ["<THIRD_PARTY_MODULES>", "", "<BUILTIN_MODULES>", "", "^~/", "", "^[.]"],
  importOrderTypeScriptVersion: "6.0.0",
};

export default config;
