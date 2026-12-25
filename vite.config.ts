import { defineConfig } from "vite-plus";

export default defineConfig({
  build: {
    target: "es2022",
  },
  lint: {
    categories: {
      correctness: "error",
    },
    ignorePatterns: ["dist/**"],
    options: {
      typeAware: true,
      typeCheck: true,
    },
  },
  fmt: {
    ignorePatterns: ["dist/**"],
    printWidth: 100,
    singleQuote: false,
    sortPackageJson: false,
  },
  test: {
    include: ["src/**/*.test.ts"],
  },
});
