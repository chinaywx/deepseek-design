import * as React from "react";
import { designStudioAskAiPrompt, isDesignStudioHostMessage } from "./bridge";

/**
 * design-studio 客户端基座（瘦身版）：StudioView iframe 视图工厂 +
 * details.studio 面板注册。右侧 dock 骨架（标签栏 / ⟳刷新 / 头部开关）
 * 已由 DSH web UI 内置，插件只作为内容提供者注册面板视图；
 * 不注册 details / studio.panels / conversation.session.header.utilities。
 * 本文件是唯一权威源码 —— lib/client.js 是它的构建产物，禁止直接手改产物。
 */

export const inject = ["slots"];

export type DeepSeekDesignStudioClientOptions = {
  routeRoot: string;
  viewId: string;
  label: string;
  studioTitle: string;
  projectSuffix?: string;
};

export function createDeepSeekDesignStudioClient(options: DeepSeekDesignStudioClientOptions) {
  function StudioView({ sessionId, useWorkspaces, inputActions, refreshKey }: any) {
    const iframeRef = React.useRef<HTMLIFrameElement>(null);
    const workspace = useWorkspaces((state: any) => state.items.find((item: any) => item.sessionIds.includes(sessionId)));
    const projectId = String(sessionId) + (options.projectSuffix ?? "");
    React.useEffect(() => {
      if (!inputActions) return;
      const receive = (event: MessageEvent) => {
        if (event.origin !== window.location.origin || event.source !== iframeRef.current?.contentWindow) return;
        if (!isDesignStudioHostMessage(event.data)) return;
        if (event.data.type === "ask-document-ai") {
          inputActions.setDraft([
            "Help me improve the current " + options.studioTitle + " document.",
            "Project: design/" + projectId,
            "Read manifest.json, then read its entry file and linked design-tokens.css before editing.",
            "Preserve the existing structure unless I request a redesign.",
            "My requested change:",
          ].join("\n"));
          return;
        }
        inputActions.setDraft(designStudioAskAiPrompt((event.data as any).request));
      };
      window.addEventListener("message", receive);
      return () => window.removeEventListener("message", receive);
    }, [inputActions, projectId]);
    if (!workspace) {
      return (
        <div style={emptyStyle}>
          <strong>{options.studioTitle} needs a workspace</strong>
          <span>Open this conversation from a registered DeepSeek Harness workspace.</span>
        </div>
      );
    }
    const query = new URLSearchParams({
      workspaceId: String(workspace.workspaceId),
      sessionId: String(sessionId),
    });
    // DSH dock 的 ⟳ 刷新按钮通过 owner 传入递增 refreshKey，拼进 URL 强制重载。
    if (refreshKey !== undefined) query.set("refresh", String(refreshKey));
    return (
      <section style={shellStyle} aria-label={"iPolloWork " + options.studioTitle}>
        <iframe
          ref={iframeRef}
          title={"iPolloWork " + options.studioTitle}
          src={options.routeRoot + "/studio/?" + query.toString()}
          style={frameStyle}
          sandbox="allow-downloads allow-forms allow-modals allow-popups allow-same-origin allow-scripts"
        />
      </section>
    );
  }
  return StudioView;
}

/** 组装插件 apply：把面板视图注册进 DSH 内置 details.studio 槽位（dock 骨架归 DSH）。 */
export function createStudioApply(View: any, panelId: string, panelLabel: string) {
  return function apply(ctx: any) {
    ctx.slots.inject("details.studio", () => ctx.slots.register({
      name: "details.studio",
      id: panelId,
      order: 10,
      label: panelLabel,
    }, View));
  };
}

//#region styles
const shellStyle: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  width: "100%",
  height: "100%",
  minHeight: 0,
  background: "var(--color-background, #f6f7f9)",
};
const frameStyle: React.CSSProperties = {
  flex: 1,
  width: "100%",
  minHeight: 0,
  border: 0,
  background: "#f6f7f9",
};
const emptyStyle: React.CSSProperties = {
  display: "grid",
  placeContent: "center",
  gap: 8,
  height: "100%",
  padding: 32,
  color: "#70757f",
  textAlign: "center",
};
//#endregion
