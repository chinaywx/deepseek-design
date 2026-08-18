import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "tsdown";

// 只构建客户端 bundle（lib/client.js）；服务端 lib/index.js 沿用 npm 产物，不在本仓库重建。
// 配置对齐上游 studio-host/tsdown.ts 的 client 段：CJS + browser + ModuleLoader 包装。
const pluginRoot = resolve(fileURLToPath(new URL(".", import.meta.url)));

export default defineConfig({
  name: "deepseek-ippt/client",
  entry: { client: resolve(pluginRoot, "src/client.tsx") },
  outDir: resolve(pluginRoot, "lib"),
  format: "cjs",
  platform: "browser",
  target: "es2022",
  dts: false,
  sourcemap: true,
  clean: false,
  deps: { neverBundle: ["react", "react/jsx-runtime", "react-dom", "react-dom/client", "@deepseek-ai/cordis"] },
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  outputOptions: {
    entryFileNames: "client.js",
    banner: 'window.__ModuleLoader__.load({ id: "deepseek-ippt", factory: (require) => {',
    footer: "return module.exports; } });",
    intro: "var module = { exports: {} }; var exports = module.exports;",
  },
});
