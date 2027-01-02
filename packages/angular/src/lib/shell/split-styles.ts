/** Palette defaults, panel shell, content and detached layout layers. */
export const SPLIT_CONTAINER_STYLES = `
/* Zero specificity: an app ':root' (or any selector) wins regardless of stylesheet order. */
:where(:root) {
  --split-bg: #ffffff;
  --split-fg: #1f2328;
  --split-muted-fg: #59636e;
  --split-border: #d1d9e0;
  --split-strip-bg: #f6f8fa;
  --split-tab-bg: transparent;
  --split-tab-hover-bg: #eaeef2;
  --split-tab-active-bg: #ffffff;
  --split-tab-active-indicator: #0969da;
  --split-focus-ring: #0969da;
  --split-drop-highlight: #0969da;
  --split-drop-zone-bg: rgba(9, 105, 218, 0.08);
  --split-backdrop-bg: rgba(0, 0, 0, 0.32);
  --split-radius: 6px;
  --split-tab-height: 36px;
  --split-tab-max-width: 220px;
  --split-font: inherit;
  --split-body-z-index: 1040;
  --split-expanded-z-index: 1050;
  --split-drop-zone-z-index: 1060;
  --split-drag-preview-z-index: 1070;
  --split-overlay-z-index: 1030;
  --split-toast-z-index: 1080;
  --split-toast-gap: 0.5rem;
  --split-shadow: 0 8px 24px rgba(31, 35, 40, 0.18);
}

split-container {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  box-sizing: border-box;
  background: var(--split-panel-bg, var(--split-bg));
  color: var(--split-panel-fg, var(--split-fg));
  font: var(--split-font);
  border: var(--split-panel-border-width, 1px) var(--split-panel-border-style, solid)
    var(--split-panel-border-color, var(--split-border));
  border-radius: var(--split-panel-radius, var(--split-radius));
  box-shadow: var(--split-panel-shadow, none);
  color-scheme: var(--split-color-scheme, inherit);
  overflow: hidden;
  outline: none;
}
split-container[hidden] { display: none; }
split-container.split-container--expanded {
  z-index: var(--split-expanded-z-index);
  box-shadow: var(--split-panel-shadow, var(--split-shadow));
}

.split-content {
  position: relative;
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
  color: var(--split-content-fg, inherit);
}
split-container.split-container--empty > .split-content { background: var(--split-content-bg, transparent); }
.split-content:empty::before {
  content: attr(data-empty-label);
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--split-empty-fg, var(--split-muted-fg));
  font-size: var(--split-empty-font-size, inherit);
}
.split-empty {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: var(--split-empty-fg, var(--split-muted-fg));
  font-size: var(--split-empty-font-size, inherit);
}
.split-content .cdk-drag-placeholder { display: none; }
.split-tab-panel {
  height: 100%;
  box-sizing: border-box;
  background: var(--split-content-bg, transparent);
  color: var(--split-content-fg, inherit);
  padding: var(--split-content-padding, 0);
}
.split-tab-panel[hidden] { display: none; }

split-container.split-drop-target {
  outline: 2px solid var(--split-drop-highlight);
  outline-offset: -2px;
}

/* A registration host can contain multiple independently mounted panels. */
.split-panel-host { min-width: 0; min-height: 0; }
/* Body containers */
.split-body-host {
  position: fixed;
  z-index: var(--split-body-z-index);
  box-sizing: border-box;
  --split-body-size: 420px;
}
.split-body-host[hidden] { display: none; }
.split-body-host--left { top: 0; bottom: 0; left: 0; width: var(--split-body-size); }
.split-body-host--right { top: 0; bottom: 0; right: 0; width: var(--split-body-size); }
.split-body-host--top { top: 0; left: 0; right: 0; height: var(--split-body-size); }
.split-body-host--bottom { bottom: 0; left: 0; right: 0; height: var(--split-body-size); }
.split-body-host split-container { border-radius: var(--split-body-radius, var(--split-panel-radius, 0)); box-shadow: var(--split-panel-shadow, var(--split-shadow)); }
.split-container-backdrop {
  inset: 0;
  z-index: var(--split-body-z-index);
  pointer-events: none;
}
.split-container-backdrop--visible {
  background: var(--split-backdrop-bg);
  -webkit-backdrop-filter: var(--split-backdrop-filter, none);
  backdrop-filter: var(--split-backdrop-filter, none);
}
.split-container-backdrop--tinted { background: transparent; }
.split-container-backdrop--tinted::before {
  content: '';
  position: absolute;
  inset: 0;
  background-color: var(--split-backdrop-tint, var(--split-backdrop-color, #000));
  opacity: var(--split-backdrop-tint-opacity, var(--split-backdrop-color-opacity, 0.32));
  pointer-events: none;
}
.split-container-backdrop--blocking { pointer-events: auto; }
.split-container-backdrop[hidden] { display: none; }

.split-expand-layer { position: static; }

/* Custom containers in push/overlay: the engine sets --split-inset/-w/-h per side. */
split-container.split-container--custom.split-layout--push,
split-container.split-container--custom.split-layout--overlay {
  position: absolute;
  inset: var(--split-inset);
  width: var(--split-w);
  height: var(--split-h);
}
split-container.split-container--custom.split-layout--overlay {
  z-index: var(--split-overlay-z-index);
  box-shadow: var(--split-panel-shadow, var(--split-shadow));
}
.split-dialog-layer {
  inset: 0;
  display: grid;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  box-sizing: border-box;
  pointer-events: none;
  z-index: var(--split-body-z-index);
}
.split-dialog-layer[hidden] { display: none; }
.split-dialog-layer > .cdk-focus-trap-anchor {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
.split-dialog-layer > split-container {
  pointer-events: auto;
  border-radius: var(--split-dialog-radius, var(--split-panel-radius, var(--split-radius)));
  width: var(--split-dialog-width);
  height: var(--split-dialog-height);
  max-width: 100%;
  max-height: 100%;
  min-width: 0;
  box-shadow: var(--split-panel-shadow, var(--split-shadow));
}
split-container.split-container--leaving .split-content:empty::before { content: none; }

.split-toast-layer {
  position: fixed;
  inset: env(safe-area-inset-top) env(safe-area-inset-right)
    env(safe-area-inset-bottom) env(safe-area-inset-left);
  box-sizing: border-box;
  display: grid;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  z-index: var(--split-toast-z-index);
  pointer-events: none;
}
.split-toast-stack {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-auto-rows: max-content;
  gap: var(--split-toast-gap);
  max-height: 100%;
  min-width: 0;
  overflow: auto;
}
.split-toast-item { max-width: 100%; pointer-events: auto; }
.split-toast-item[hidden] { display: none; }
.split-toast-stack[inert] .split-toast-item { pointer-events: none; }
.split-toast-item > split-container {
  position: relative;
  height: auto;
  box-shadow: var(--split-panel-shadow, var(--split-shadow));
}
.split-toast-item .split-tab-panel { height: auto; }
.split-toast-close {
  align-self: end;
  margin: 0.25rem;
  min-width: 24px;
  min-height: 24px;
  border: 0;
  border-radius: var(--split-radius);
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.split-toast-close:focus-visible { outline: 2px solid var(--split-focus-ring); }
.split-toast-announcer {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
`;

/** Tab list, actions, menu and drag preview. */
export const SPLIT_TAB_STRIP_STYLES = `
.split-gesture-handle {
  touch-action: none;
  user-select: none;
  cursor: grab;
  min-width: var(--split-gesture-hit-width, 30px);
}
.split-gesture-handle:active { cursor: grabbing; }
.split-gesture-handle [data-split-part="gesture-indicator"] {
  display: block;
  width: var(--split-gesture-handle-length, 18px);
  height: var(--split-gesture-handle-thickness, 4px);
  border-radius: var(--split-gesture-handle-radius, 4px);
  background: var(--split-gesture-handle-color, currentColor);
}
.split-gesture-handle[data-gesture-axis="width"] [data-split-part="gesture-indicator"] {
  width: var(--split-gesture-handle-thickness, 4px);
  height: var(--split-gesture-handle-vertical-length, 16px);
}
.split-strip-row {
  display: flex;
  align-items: stretch;
  background: var(--split-strip-bg);
  border-bottom: var(--split-strip-border-width, 1px) solid
    var(--split-strip-border-color, var(--split-border));
  min-height: var(--split-strip-height, var(--split-tab-height));
  gap: var(--split-strip-gap, 0px);
}
.split-strip {
  display: flex;
  flex: 1 1 auto;
  min-width: 0;
  overflow-x: auto;
  scrollbar-width: var(--split-strip-scrollbar-width, thin);
  scrollbar-color: var(--split-strip-scrollbar-color, auto);
  gap: var(--split-tabs-gap, 0px);
  padding: var(--split-strip-padding, 0);
}
.split-tab {
  display: flex;
  align-items: center;
  gap: var(--split-tab-gap, 4px);
  max-width: var(--split-tab-max-width);
  padding: var(--split-tab-padding, 0 4px 0 0);
  background: var(--split-tab-bg);
  border-right: var(--split-tab-border-width, 1px) solid var(--split-tab-border-color, var(--split-border));
  border-radius: var(--split-tab-radius, 0);
  min-width: var(--split-tab-min-width, auto);
  color: var(--split-tab-fg, var(--split-muted-fg));
  cursor: pointer;
  user-select: none;
  box-sizing: border-box;
  height: var(--split-tab-height);
  position: relative;
}
.split-tab:hover { background: var(--split-tab-hover-bg); color: var(--split-tab-hover-fg, var(--split-tab-fg, var(--split-muted-fg))); }
.split-tab--active:hover { color: var(--split-tab-hover-fg, var(--split-tab-active-fg, var(--split-fg))); }
.split-tab__label:focus-visible {
  outline: var(--split-focus-ring-width, 2px) solid var(--split-focus-ring);
  outline-offset: var(--split-tab-focus-offset, -2px);
  border-radius: var(--split-tab-focus-radius, 4px);
}
.split-tab--active {
  background: var(--split-tab-active-bg);
  color: var(--split-tab-active-fg, var(--split-fg));
  box-shadow: var(--split-tab-active-shadow, inset 0 calc(-1 * var(--split-tab-indicator-width, 2px)) 0 var(--split-tab-active-indicator));
}
.split-tab__label {
  flex: 1 1 auto;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  padding: var(--split-tab-label-padding, 0 8px 0 12px);
  line-height: var(--split-tab-height);
  font-size: var(--split-tab-font-size, inherit);
  font-weight: var(--split-tab-font-weight, inherit);
}
.split-icon-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--split-button-size, 24px);
  height: var(--split-button-size, 24px);
  padding: var(--split-button-padding, 0);
  border: var(--split-button-border, 0);
  border-radius: var(--split-button-radius, 4px);
  background: var(--split-button-bg, transparent);
  color: var(--split-button-fg, inherit);
  font: inherit;
  font-size: var(--split-button-icon-size, 16px);
  line-height: 1;
  cursor: pointer;
  flex: none;
}
.split-icon-button:hover:not(:disabled) { background: var(--split-button-hover-bg, var(--split-tab-hover-bg)); color: var(--split-button-hover-fg, var(--split-fg)); }
.split-icon-button:focus-visible { outline: var(--split-focus-ring-width, 2px) solid var(--split-focus-ring); }
.split-icon-button:disabled { opacity: var(--split-button-disabled-opacity, 0.4); cursor: default; }
.split-actions {
  display: flex;
  align-items: center;
  gap: var(--split-toolbar-gap, 2px);
  padding: var(--split-toolbar-padding, 0 6px);
  border-left: var(--split-toolbar-border-width, 1px) solid var(--split-toolbar-border-color, var(--split-border));
  background: var(--split-toolbar-bg, transparent);
  color: var(--split-toolbar-fg, var(--split-muted-fg));
}
/* Drag and drop */
.split-strip.cdk-drop-list-dragging .split-tab:not(.cdk-drag-placeholder) {
  transition: transform var(--split-drag-duration, 200ms) var(--split-drag-easing, cubic-bezier(0, 0, 0.2, 1));
}
.split-tab.cdk-drag-placeholder { opacity: var(--split-drag-placeholder-opacity, 0.35); }
.split-tab.cdk-drag-animating { transition: transform var(--split-drag-duration, 200ms) var(--split-drag-easing, cubic-bezier(0, 0, 0.2, 1)); }
.split-drag-preview {
  z-index: var(--split-drag-preview-z-index) !important;
  background: var(--split-drag-preview-bg, var(--split-tab-active-bg));
  color: var(--split-drag-preview-fg, var(--split-fg));
  border: var(--split-drag-preview-border, 1px solid var(--split-border));
  border-radius: var(--split-drag-preview-radius, var(--split-radius));
  box-shadow: var(--split-drag-preview-shadow, var(--split-shadow));
  font: var(--split-font);
}
.split-single-content { display: flex; flex: 1 1 auto; align-items: center; }
.split-single-content [cdkDragHandle] { cursor: grab; }
.split-panel-menu:popover-open {
  position: fixed;
  inset: auto;
  margin: 0;
  min-width: var(--split-menu-min-width, 11rem);
  max-width: calc(100vw - 16px);
  max-height: calc(100vh - 16px);
  overflow: auto;
  padding: var(--split-menu-padding, 4px);
  border: var(--split-menu-border, 1px solid var(--split-border));
  border-radius: var(--split-menu-radius, var(--split-radius));
  background: var(--split-menu-bg, var(--split-bg));
  color: var(--split-menu-fg, var(--split-fg));
  box-shadow: var(--split-menu-shadow, var(--split-shadow));
  font: var(--split-font);
}
.split-panel-menu-title { padding: var(--split-menu-item-padding, 6px 8px); color: var(--split-menu-title-fg, var(--split-muted-fg)); }
.split-panel-menu [role='menuitem'] {
  display: block;
  width: 100%;
  padding: var(--split-menu-item-padding, 6px 8px);
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: start;
}
.split-panel-menu [role='menuitem']:is(:hover, :focus-visible) { background: var(--split-menu-item-hover-bg, var(--split-tab-active-bg)); }
.split-panel-menu [aria-disabled='true'] { opacity: var(--split-menu-item-disabled-opacity, 0.5); }

@media (prefers-reduced-motion: reduce) {
  .split-strip.cdk-drop-list-dragging .split-tab, .split-tab.cdk-drag-animating { transition: none; }
}
`;

/** Floating drop zones for closed containers. */
export const SPLIT_DROP_ZONE_STYLES = `
/* Floating drop zones of closed containers */
.split-drop-zone {
  position: fixed;
  z-index: var(--split-drop-zone-z-index);
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  padding: var(--split-drop-zone-padding, 8px);
  border: var(--split-drop-zone-border-width, 2px) dashed var(--split-drop-zone-border-color, var(--split-drop-highlight));
  border-radius: var(--split-drop-zone-radius, var(--split-radius));
  background: var(--split-bg);
  background-image: linear-gradient(var(--split-drop-zone-bg), var(--split-drop-zone-bg));
  color: var(--split-drop-zone-fg, var(--split-fg));
  box-shadow: var(--split-drop-zone-shadow, var(--split-shadow));
  font: var(--split-font);
  text-align: center;
}
.split-drop-zone.cdk-drop-list-dragging { border-style: solid; }
.split-drop-zone .cdk-drag-placeholder { display: none; }
`;
