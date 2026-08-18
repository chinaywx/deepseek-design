import { createDeepSeekDesignStudioClient, createStudioApply, inject } from "./design-studio/client";

const PptView = createDeepSeekDesignStudioClient({
  routeRoot: "/ipollowork-ppt",
  viewId: "ipollowork-ppt-studio",
  label: "PPT",
  studioTitle: "DeepSeek iPPT",
  projectSuffix: "-ippt",
});

export const apply = createStudioApply(PptView, "ppt", "PPT");
export { inject };
