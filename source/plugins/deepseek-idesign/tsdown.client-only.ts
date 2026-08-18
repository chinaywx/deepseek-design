// 一次性客户端构建配置：只产出 lib/client.js（浏览器半），不重建 node 半。
// 仓库导出布局里共享代码在 source/shared/ 下，完整 monorepo（apps/app、
// packages/types）不在此仓库中，因此 node 半与 studio app 不在此构建。
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "tsdown";
import { createStudioBuild } from "../../shared/studio-host/tsdown.ts";

const pluginRoot = resolve(fileURLToPath(new URL(".", import.meta.url)));

const [, clientConfig] = createStudioBuild({
  clientId: "deepseek-idesign",
  outputPluginRoot: pluginRoot,
  nodeEntry: resolve(pluginRoot, "src/index.ts"),
  clientEntry: resolve(pluginRoot, "src/client.tsx"),
});

export default defineConfig(clientConfig);
