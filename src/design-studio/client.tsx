import * as React from "react";
import { designStudioAskAiPrompt, isDesignStudioHostMessage } from "./bridge";

/**
 * design-studio 客户端基座（从 deepseek-ippt@0.1.2 线上构建产物忠实重构）。
 * 包含：会话级面板偏好、StudioDock 侧边栏（含「⟳ 刷新画布」按钮）、
 * StudioToggle 头部开关、StudioView iframe 视图工厂。
 * 本文件是唯一权威源码 —— lib/client.js 是它的构建产物，禁止直接手改产物。
 */

export const inject = ["slots", "layout"];

//#region studio dock: per-session prefs (default closed), shared PPT+Design right panel
type PanelPref = { open: boolean; tab: string | null };
const panelPrefs = new Map<string, PanelPref>();
const prefSubs = new Set<() => void>();

function getPref(sid: unknown): PanelPref {
  return panelPrefs.get(String(sid)) ?? { open: false, tab: null };
}
function setPref(sid: unknown, patch: Partial<PanelPref>) {
  panelPrefs.set(String(sid), Object.assign({}, getPref(sid), patch));
  prefSubs.forEach((f) => f());
}
function usePref(sid: unknown): PanelPref {
  const [, force] = React.useReducer((x: number) => x + 1, 0);
  React.useEffect(() => {
    const f = () => force();
    prefSubs.add(f);
    return () => { prefSubs.delete(f); };
  }, []);
  return getPref(sid);
}

let dockCtx: any = null;
function dockLayout(): any {
  // 优先走服务注册表的实时查询，避免拿到 HMR 前的陈旧代理
  try {
    const viaGet = dockCtx?.get?.("layout");
    if (viaGet) return viaGet;
  } catch {}
  try {
    return dockCtx?.layout ?? null;
  } catch (e) {
    console.error("[studio-dock] layout access failed:", e);
    return null;
  }
}
function dockOpen() {
  const l = dockLayout();
  if (!l) return console.error("[studio-dock] layout service unavailable");
  try {
    l.openDetails();
  } catch (e) {
    console.error("[studio-dock] openDetails failed:", e);
  }
}
function dockClose() {
  const l = dockLayout();
  if (!l) return;
  try {
    l.closeDetails();
  } catch (e) {
    console.error("[studio-dock] closeDetails failed:", e);
  }
}
function handleToggle(sid: unknown) {
  const next = !getPref(sid).open;
  setPref(sid, { open: next });
  const l = dockLayout();
  if (!l) return;
  try {
    next ? l.openDetails() : l.closeDetails();
  } catch {}
}

const dockPanels = {
  entries(): { id: string; label: string }[] {
    try {
      return dockCtx.slots.entries("studio.panels").map((e: any) => ({
        id: e.options?.id ?? e.id,
        label: e.options?.label ?? e.options?.id ?? e.id,
      })).filter((e: any) => e.id);
    } catch (e) {
      console.error("[studio-dock] entries failed:", e);
      return [];
    }
  },
  subscribe(fn: () => void) {
    try {
      return dockCtx.slots.subscribe("studio.panels", fn);
    } catch {
      return () => {};
    }
  },
  version() {
    try {
      return dockCtx.slots.getVersion("studio.panels");
    } catch {
      return 0;
    }
  },
};
//#endregion

export type DeepSeekDesignStudioClientOptions = {
  routeRoot: string;
  viewId: string;
  label: string;
  studioTitle: string;
  projectSuffix?: string;
};

export function createDeepSeekDesignStudioClient(options: DeepSeekDesignStudioClientOptions) {
  function StudioView({ sessionId, useWorkspaces, inputActions }: any) {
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

//#region dock bar & toggle
const dockBarStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 4,
  padding: "6px 10px",
  borderBottom: "1px solid var(--dsw-alias-border-l2, #e3e5e8)",
  background: "var(--dsw-alias-bg-base, #fff)",
  flex: "0 0 auto",
};
function dockTabStyle(active: boolean): React.CSSProperties {
  return {
    border: "none",
    background: active ? "var(--dsw-alias-button-floating-fill, #eef0f3)" : "transparent",
    fontWeight: active ? 600 : 400,
    borderRadius: 6,
    padding: "4px 12px",
    cursor: "pointer",
    fontSize: 13,
    color: "inherit",
  };
}

/** 「⟳ 刷新画布」：重载当前面板 iframe，拉取磁盘上的最新文件（服务端实时读盘）。
 *  先尝试给 iframe URL 追加/替换 __refresh 时间戳参数：URL 变化必然触发完整导航，
 *  可绕过 index.html 自身的 immutable 缓存；失败再退化为 location.reload()。 */
function reloadStudioFrame() {
  const dock = document.querySelector('[aria-label="Studio dock"]');
  const frame = dock?.querySelector("iframe") as HTMLIFrameElement | null;
  if (!frame) return;
  try {
    const url = new URL(frame.src);
    url.searchParams.set("__refresh", String(Date.now()));
    frame.src = url.toString();
    return;
  } catch {}
  try {
    frame.contentWindow?.location.reload();
  } catch {
    frame.src = frame.src;
  }
}

function StudioDock({ sessionId, renderSlot }: any) {
  const pref = usePref(sessionId);
  (React as any).useSyncExternalStore(dockPanels.subscribe, dockPanels.version);
  const entries = dockPanels.entries();
  React.useEffect(() => {
    pref.open ? dockOpen() : dockClose();
  }, [sessionId, pref.open]);
  // 同步真实列宽回 pref：让步链/拖拽等外部原因导致详情栏关闭时，开关按钮状态保持一致
  React.useEffect(() => {
    const frame = [...document.querySelectorAll("div")].find((d) => (d as HTMLElement).style.gridTemplateColumns) as HTMLElement | undefined;
    if (!frame) return;
    const sync = () => {
      const parts = frame.style.gridTemplateColumns.split(" ");
      const det = parseFloat(parts[parts.length - 1]) || 0;
      const cur = getPref(sessionId);
      if (det === 0 && cur.open) setPref(sessionId, { open: false });
      else if (det > 0 && !cur.open) setPref(sessionId, { open: true });
    };
    const mo = new MutationObserver(sync);
    mo.observe(frame, { attributes: true, attributeFilter: ["style"] });
    sync();
    return () => mo.disconnect();
  }, [sessionId]);
  const active = entries.some((e) => e.id === pref.tab) ? pref.tab : entries[0]?.id;
  return (
    <section style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", minHeight: 0 }} aria-label="Studio dock">
      <div style={dockBarStyle}>
        {entries.map((e) => (
          <button key={e.id} type="button" style={dockTabStyle(e.id === active)} onClick={() => setPref(sessionId, { tab: e.id })}>
            {e.label}
          </button>
        ))}
        <span style={{ flex: 1 }} />
        <button type="button" style={dockTabStyle(false)} title="刷新画布（重新加载磁盘上的最新文件）" aria-label="刷新画布" onClick={reloadStudioFrame}>
          ⟳
        </button>
        <button
          type="button"
          style={dockTabStyle(false)}
          title="关闭画布面板"
          onClick={() => {
            setPref(sessionId, { open: false });
            dockClose();
          }}
        >
          ✕
        </button>
      </div>
      <div style={{ flex: 1, minHeight: 0, display: "flex" }}>
        {active ? renderSlot("studio.panels", {}, { only: active }) : null}
      </div>
    </section>
  );
}

function StudioToggle({ sessionId }: any) {
  const pref = usePref(sessionId);
  return (
    <button
      type="button"
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: 28,
        height: 28,
        border: "none",
        background: pref.open ? "var(--dsw-alias-button-floating-fill, #eef0f3)" : "transparent",
        borderRadius: 6,
        cursor: "pointer",
        color: pref.open ? "var(--dsw-alias-text-primary, inherit)" : "var(--dsw-alias-text-secondary, #70757f)",
      }}
      title={pref.open ? "关闭画布面板" : "展开画布面板"}
      aria-label={pref.open ? "关闭画布面板" : "展开画布面板"}
      onClick={() => handleToggle(sessionId)}
    >
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
        <rect x="1.5" y="2.5" width="13" height="11" rx="2" fill="none" stroke="currentColor" strokeWidth="1.3" />
        <path d="M10 2.5v11" stroke="currentColor" strokeWidth="1.3" />
        {pref.open ? (
          <path d="M10.7 3.2h2.1a1.2 1.2 0 0 1 1.2 1.2v7.2a1.2 1.2 0 0 1-1.2 1.2h-2.1z" fill="currentColor" stroke="none" opacity="0.35" />
        ) : null}
      </svg>
    </button>
  );
}
//#endregion

/** 组装插件 apply：注册 Dock 详情栏、面板视图、头部开关，并暴露 window.__studioDock 调试面。 */
export function createStudioApply(View: any, panelId: string, panelLabel: string) {
  return function apply(ctx: any) {
    dockCtx = ctx;
    (window as any).__studioDock = {
      prefs: panelPrefs,
      getPref,
      layout: () => dockLayout(),
      open: () => dockOpen(),
      close: () => dockClose(),
      columns: () => [...document.querySelectorAll("div")].find((d) => (d as HTMLElement).style.gridTemplateColumns)?.style.gridTemplateColumns,
      probe: () => {
        const l = dockLayout();
        let ok = false, err: string | null = null;
        try {
          l.openDetails();
          ok = true;
        } catch (e: any) {
          err = String(e?.message ?? e);
        }
        const frames = [...document.querySelectorAll("div")].filter((d) => (d as HTMLElement).style.gridTemplateColumns);
        return {
          hasLayout: !!l,
          openDetailsType: typeof l?.openDetails,
          viaGetType: (() => {
            try {
              return typeof dockCtx?.get?.("layout")?.openDetails;
            } catch (e: any) {
              return "err: " + e.message;
            }
          })(),
          sameRef: (() => {
            try {
              return dockCtx?.get?.("layout") === dockCtx?.layout;
            } catch {
              return "err";
            }
          })(),
          callOk: ok,
          callError: err,
          frameCount: frames.length,
          columnsBefore: frames.map((d) => (d as HTMLElement).style.gridTemplateColumns),
          dockMounted: !!document.querySelector('[aria-label="Studio dock"]'),
          toggles: document.querySelectorAll('[aria-label$="画布面板"]').length,
        };
      },
    };
    ctx.slots.inject("details", () => ctx.slots.register({
      name: "details",
      priority: -1,
      children: { "studio.panels": { kind: "list", scope: "session" } },
    }, StudioDock));
    ctx.slots.inject("studio.panels", () => ctx.slots.register({
      name: "studio.panels",
      id: panelId,
      order: 10,
      label: panelLabel,
    }, View));
    ctx.slots.inject("conversation.session.header.utilities", () => ctx.slots.register({
      name: "conversation.session.header.utilities",
      id: "studio-dock-toggle",
      order: 0,
    }, StudioToggle));
    console.warn("[studio-dock] applied; layout service:", (() => {
      try {
        return typeof ctx.layout?.openDetails;
      } catch (e: any) {
        return "gated: " + e.message;
      }
    })());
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
