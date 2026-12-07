import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

const noCommentsRule = {
  meta: {
    type: "suggestion",
    schema: [],
    messages: { noComment: "Комментарии в коде запрещены: понятность даёт имя, тип и структура" },
  },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          context.report({ loc: comment.loc, messageId: "noComment" });
        }
      },
    };
  },
};

const contractInterfaceRule = {
  meta: {
    type: "suggestion",
    schema: [],
    messages: {
      dataInterface:
        "interface только для контрактов с методами, которые реализуют классы; данные описывайте через type",
    },
  },
  create(context) {
    return {
      TSInterfaceDeclaration(node) {
        const onlyMethods =
          node.body.body.length > 0 &&
          node.body.body.every((member) => member.type === "TSMethodSignature");
        if (!onlyMethods) {
          context.report({ node: node.id, messageId: "dataInterface" });
        }
      },
    };
  },
};

const localPlugin = {
  rules: { "no-comments": noCommentsRule, "contract-interfaces": contractInterfaceRule },
};

export default defineConfig([
  globalIgnores([
    ".next/**",
    "out/**",
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
    "data/**",
    "_private/**",
    "_output/**",
    "AI_HISTORY/**",
    "next-env.d.ts",
  ]),
  ...nextVitals,
  ...nextTs,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: { local: localPlugin },
    linterOptions: { reportUnusedDisableDirectives: "error" },
    rules: {
      "local/no-comments": "error",
      "no-console": "error",
      "local/contract-interfaces": "error",
      "@typescript-eslint/consistent-type-definitions": "off",
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^~/(modules|ui)/[^/]+/.+",
              message:
                "Импорт из чужого модуля только через его index: ~/modules/<name> или ~/ui/<name>",
            },
            {
              regex: "^\.\./",
              message:
                "Выход из папки модуля запрещён: используйте ~/modules/<name> или ~/ui/<name>",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["**/*.mjs", "**/*.js"],
    extends: [tseslint.configs.disableTypeChecked],
  },
  prettier,
]);
