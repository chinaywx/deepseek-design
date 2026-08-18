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
		* design-studio 客户端基座（瘦身版）：StudioView iframe 视图工厂 +
		* details.studio 面板注册。右侧 dock 骨架（标签栏 / ⟳刷新 / 头部开关）
		* 已由 DSH web UI 内置，插件只作为内容提供者注册面板视图；
		* 不注册 details / studio.panels / conversation.session.header.utilities。
		* 本文件是唯一权威源码 —— lib/client.js 是它的构建产物，禁止直接手改产物。
		*/
		const inject = ["slots"];
		function createDeepSeekDesignStudioClient(options) {
			function StudioView({ sessionId, useWorkspaces, inputActions, refreshKey }) {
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
				if (refreshKey !== void 0) query.set("refresh", String(refreshKey));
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
		/** 组装插件 apply：把面板视图注册进 DSH 内置 details.studio 槽位（dock 骨架归 DSH）。 */
		function createStudioApply(View, panelId, panelLabel) {
			return function apply(ctx) {
				ctx.slots.inject("details.studio", () => ctx.slots.register({
					name: "details.studio",
					id: panelId,
					order: 10,
					label: panelLabel
				}, View));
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