window.__ModuleLoader__.load({
	id: "deepseek-ippt",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		//#region \0rolldown/runtime.js
		var __create = Object.create;
		var __defProp = Object.defineProperty;
		var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
		var __getOwnPropNames = Object.getOwnPropertyNames;
		var __getProtoOf = Object.getPrototypeOf;
		var __hasOwnProp = Object.prototype.hasOwnProperty;
		var __copyProps = (to, from, except, desc) => {
			if (from && typeof from === "object" || typeof from === "function") for (var keys = __getOwnPropNames(from), i = 0, n = keys.length, key; i < n; i++) {
				key = keys[i];
				if (!__hasOwnProp.call(to, key) && key !== except) __defProp(to, key, {
					get: ((k) => from[k]).bind(null, key),
					enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable
				});
			}
			return to;
		};
		var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", {
			value: mod,
			enumerable: true
		}) : target, mod));
		//#endregion
		let react = require("react");
		react = __toESM(react, 1);
		let react_jsx_runtime = require("react/jsx-runtime");
		function isDesignStudioHostMessage(value) {
			if (!value || typeof value !== "object") return false;
			if (Reflect.get(value, "channel") !== "ipollowork-design-studio-host-v1") return false;
			const type = Reflect.get(value, "type");
			if (type === "ask-document-ai") return true;
			if (type !== "ask-ai") return false;
			const request = Reflect.get(value, "request");
			if (!request || typeof request !== "object") return false;
			const target = Reflect.get(request, "target");
			return typeof Reflect.get(request, "id") === "string" && typeof Reflect.get(request, "sessionId") === "string" && typeof Reflect.get(request, "workspaceId") === "string" && typeof Reflect.get(request, "filePath") === "string" && Boolean(target) && typeof target === "object" && typeof Reflect.get(target, "locator") === "string" && typeof Reflect.get(target, "label") === "string";
		}
		function designStudioAskAiPrompt(request) {
			const target = request.target;
			const summary = [
				target.text ? `Text: ${target.text.slice(0, 240)}` : "",
				target.alt ? `Alt: ${target.alt.slice(0, 240)}` : "",
				target.src ? `Source: ${target.src.slice(0, 240)}` : ""
			].filter(Boolean);
			return [
				"Help me edit the selected element in iPolloWork Design Studio.",
				`File: ${request.filePath}`,
				`Element: ${target.label}`,
				`CSS locator: ${target.locator}`,
				...summary,
				"Read the current file before editing. Change only this element unless I explicitly request a wider redesign, preserve unrelated structure and styles, and keep the linked design-tokens.css theme contract.",
				"My requested change:"
			].join("\n");
		}
		//#endregion
		//#region src/design-studio/client.tsx
		/**
		* design-studio 客户端基座（从 deepseek-ippt@0.1.2 线上构建产物忠实重构）。
		* 包含：会话级面板偏好、StudioDock 侧边栏（含「⟳ 刷新画布」按钮）、
		* StudioToggle 头部开关、StudioView iframe 视图工厂。
		* 本文件是唯一权威源码 —— lib/client.js 是它的构建产物，禁止直接手改产物。
		*/
		const inject = ["slots", "layout"];
		const panelPrefs = /* @__PURE__ */ new Map();
		const prefSubs = /* @__PURE__ */ new Set();
		function getPref(sid) {
			return panelPrefs.get(String(sid)) ?? {
				open: false,
				tab: null
			};
		}
		function setPref(sid, patch) {
			panelPrefs.set(String(sid), Object.assign({}, getPref(sid), patch));
			prefSubs.forEach((f) => f());
		}
		function usePref(sid) {
			const [, force] = react.useReducer((x) => x + 1, 0);
			react.useEffect(() => {
				const f = () => force();
				prefSubs.add(f);
				return () => {
					prefSubs.delete(f);
				};
			}, []);
			return getPref(sid);
		}
		let dockCtx = null;
		function dockLayout() {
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
		function handleToggle(sid) {
			const next = !getPref(sid).open;
			setPref(sid, { open: next });
			const l = dockLayout();
			if (!l) return;
			try {
				next ? l.openDetails() : l.closeDetails();
			} catch {}
		}
		const dockPanels = {
			entries() {
				try {
					return dockCtx.slots.entries("studio.panels").map((e) => ({
						id: e.options?.id ?? e.id,
						label: e.options?.label ?? e.options?.id ?? e.id
					})).filter((e) => e.id);
				} catch (e) {
					console.error("[studio-dock] entries failed:", e);
					return [];
				}
			},
			subscribe(fn) {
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
			}
		};
		function createDeepSeekDesignStudioClient(options) {
			function StudioView({ sessionId, useWorkspaces, inputActions }) {
				const iframeRef = react.useRef(null);
				const workspace = useWorkspaces((state) => state.items.find((item) => item.sessionIds.includes(sessionId)));
				const projectId = String(sessionId) + (options.projectSuffix ?? "");
				react.useEffect(() => {
					if (!inputActions) return;
					const receive = (event) => {
						if (event.origin !== window.location.origin || event.source !== iframeRef.current?.contentWindow) return;
						if (!isDesignStudioHostMessage(event.data)) return;
						if (event.data.type === "ask-document-ai") {
							inputActions.setDraft([
								"Help me improve the current " + options.studioTitle + " document.",
								"Project: design/" + projectId,
								"Read manifest.json, then read its entry file and linked design-tokens.css before editing.",
								"Preserve the existing structure unless I request a redesign.",
								"My requested change:"
							].join("\n"));
							return;
						}
						inputActions.setDraft(designStudioAskAiPrompt(event.data.request));
					};
					window.addEventListener("message", receive);
					return () => window.removeEventListener("message", receive);
				}, [inputActions, projectId]);
				if (!workspace) return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					style: emptyStyle,
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("strong", { children: [options.studioTitle, " needs a workspace"] }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: "Open this conversation from a registered DeepSeek Harness workspace." })]
				});
				const query = new URLSearchParams({
					workspaceId: String(workspace.workspaceId),
					sessionId: String(sessionId)
				});
				return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("section", {
					style: shellStyle,
					"aria-label": "iPolloWork " + options.studioTitle,
					children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("iframe", {
						ref: iframeRef,
						title: "iPolloWork " + options.studioTitle,
						src: options.routeRoot + "/studio/?" + query.toString(),
						style: frameStyle,
						sandbox: "allow-downloads allow-forms allow-modals allow-popups allow-same-origin allow-scripts"
					})
				});
			}
			return StudioView;
		}
		const dockBarStyle = {
			display: "flex",
			alignItems: "center",
			gap: 4,
			padding: "6px 10px",
			borderBottom: "1px solid var(--dsw-alias-border-l2, #e3e5e8)",
			background: "var(--dsw-alias-bg-base, #fff)",
			flex: "0 0 auto"
		};
		function dockTabStyle(active) {
			return {
				border: "none",
				background: active ? "var(--dsw-alias-button-floating-fill, #eef0f3)" : "transparent",
				fontWeight: active ? 600 : 400,
				borderRadius: 6,
				padding: "4px 12px",
				cursor: "pointer",
				fontSize: 13,
				color: "inherit"
			};
		}
		/** 「⟳ 刷新画布」：重载当前面板 iframe，拉取磁盘上的最新文件（服务端实时读盘）。
		*  先尝试给 iframe URL 追加/替换 __refresh 时间戳参数：URL 变化必然触发完整导航，
		*  可绕过 index.html 自身的 immutable 缓存；失败再退化为 location.reload()。 */
		function reloadStudioFrame() {
			const frame = document.querySelector("[aria-label=\"Studio dock\"]")?.querySelector("iframe");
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
		function StudioDock({ sessionId, renderSlot }) {
			const pref = usePref(sessionId);
			react.useSyncExternalStore(dockPanels.subscribe, dockPanels.version);
			const entries = dockPanels.entries();
			react.useEffect(() => {
				pref.open ? dockOpen() : dockClose();
			}, [sessionId, pref.open]);
			react.useEffect(() => {
				const frame = [...document.querySelectorAll("div")].find((d) => d.style.gridTemplateColumns);
				if (!frame) return;
				const sync = () => {
					const parts = frame.style.gridTemplateColumns.split(" ");
					const det = parseFloat(parts[parts.length - 1]) || 0;
					const cur = getPref(sessionId);
					if (det === 0 && cur.open) setPref(sessionId, { open: false });
					else if (det > 0 && !cur.open) setPref(sessionId, { open: true });
				};
				const mo = new MutationObserver(sync);
				mo.observe(frame, {
					attributes: true,
					attributeFilter: ["style"]
				});
				sync();
				return () => mo.disconnect();
			}, [sessionId]);
			const active = entries.some((e) => e.id === pref.tab) ? pref.tab : entries[0]?.id;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
				style: {
					display: "flex",
					flexDirection: "column",
					width: "100%",
					height: "100%",
					minHeight: 0
				},
				"aria-label": "Studio dock",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					style: dockBarStyle,
					children: [
						entries.map((e) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							style: dockTabStyle(e.id === active),
							onClick: () => setPref(sessionId, { tab: e.id }),
							children: e.label
						}, e.id)),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { style: { flex: 1 } }),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							style: dockTabStyle(false),
							title: "刷新画布（重新加载磁盘上的最新文件）",
							"aria-label": "刷新画布",
							onClick: reloadStudioFrame,
							children: "⟳"
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							style: dockTabStyle(false),
							title: "关闭画布面板",
							onClick: () => {
								setPref(sessionId, { open: false });
								dockClose();
							},
							children: "✕"
						})
					]
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					style: {
						flex: 1,
						minHeight: 0,
						display: "flex"
					},
					children: active ? renderSlot("studio.panels", {}, { only: active }) : null
				})]
			});
		}
		function StudioToggle({ sessionId }) {
			const pref = usePref(sessionId);
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
				type: "button",
				style: {
					display: "inline-flex",
					alignItems: "center",
					justifyContent: "center",
					width: 28,
					height: 28,
					border: "none",
					background: pref.open ? "var(--dsw-alias-button-floating-fill, #eef0f3)" : "transparent",
					borderRadius: 6,
					cursor: "pointer",
					color: pref.open ? "var(--dsw-alias-text-primary, inherit)" : "var(--dsw-alias-text-secondary, #70757f)"
				},
				title: pref.open ? "关闭画布面板" : "展开画布面板",
				"aria-label": pref.open ? "关闭画布面板" : "展开画布面板",
				onClick: () => handleToggle(sessionId),
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("svg", {
					viewBox: "0 0 16 16",
					width: "16",
					height: "16",
					"aria-hidden": "true",
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("rect", {
							x: "1.5",
							y: "2.5",
							width: "13",
							height: "11",
							rx: "2",
							fill: "none",
							stroke: "currentColor",
							strokeWidth: "1.3"
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
							d: "M10 2.5v11",
							stroke: "currentColor",
							strokeWidth: "1.3"
						}),
						pref.open ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
							d: "M10.7 3.2h2.1a1.2 1.2 0 0 1 1.2 1.2v7.2a1.2 1.2 0 0 1-1.2 1.2h-2.1z",
							fill: "currentColor",
							stroke: "none",
							opacity: "0.35"
						}) : null
					]
				})
			});
		}
		/** 组装插件 apply：注册 Dock 详情栏、面板视图、头部开关，并暴露 window.__studioDock 调试面。 */
		function createStudioApply(View, panelId, panelLabel) {
			return function apply(ctx) {
				dockCtx = ctx;
				window.__studioDock = {
					prefs: panelPrefs,
					getPref,
					layout: () => dockLayout(),
					open: () => dockOpen(),
					close: () => dockClose(),
					columns: () => [...document.querySelectorAll("div")].find((d) => d.style.gridTemplateColumns)?.style.gridTemplateColumns,
					probe: () => {
						const l = dockLayout();
						let ok = false, err = null;
						try {
							l.openDetails();
							ok = true;
						} catch (e) {
							err = String(e?.message ?? e);
						}
						const frames = [...document.querySelectorAll("div")].filter((d) => d.style.gridTemplateColumns);
						return {
							hasLayout: !!l,
							openDetailsType: typeof l?.openDetails,
							viaGetType: (() => {
								try {
									return typeof dockCtx?.get?.("layout")?.openDetails;
								} catch (e) {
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
							columnsBefore: frames.map((d) => d.style.gridTemplateColumns),
							dockMounted: !!document.querySelector("[aria-label=\"Studio dock\"]"),
							toggles: document.querySelectorAll("[aria-label$=\"画布面板\"]").length
						};
					}
				};
				ctx.slots.inject("details", () => ctx.slots.register({
					name: "details",
					priority: -1,
					children: { "studio.panels": {
						kind: "list",
						scope: "session"
					} }
				}, StudioDock));
				ctx.slots.inject("studio.panels", () => ctx.slots.register({
					name: "studio.panels",
					id: panelId,
					order: 10,
					label: panelLabel
				}, View));
				ctx.slots.inject("conversation.session.header.utilities", () => ctx.slots.register({
					name: "conversation.session.header.utilities",
					id: "studio-dock-toggle",
					order: 0
				}, StudioToggle));
				console.warn("[studio-dock] applied; layout service:", (() => {
					try {
						return typeof ctx.layout?.openDetails;
					} catch (e) {
						return "gated: " + e.message;
					}
				})());
			};
		}
		const shellStyle = {
			display: "flex",
			flexDirection: "column",
			width: "100%",
			height: "100%",
			minHeight: 0,
			background: "var(--color-background, #f6f7f9)"
		};
		const frameStyle = {
			flex: 1,
			width: "100%",
			minHeight: 0,
			border: 0,
			background: "#f6f7f9"
		};
		const emptyStyle = {
			display: "grid",
			placeContent: "center",
			gap: 8,
			height: "100%",
			padding: 32,
			color: "#70757f",
			textAlign: "center"
		};
		//#endregion
		exports.apply = createStudioApply(createDeepSeekDesignStudioClient({
			routeRoot: "/ipollowork-ppt",
			viewId: "ipollowork-ppt-studio",
			label: "PPT",
			studioTitle: "DeepSeek iPPT",
			projectSuffix: "-ippt"
		}), "ppt", "PPT");
		exports.inject = inject;
		return module.exports;
	}
});

//# sourceMappingURL=client.js.map