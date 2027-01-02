/** Visual CSS custom properties supported by the library, grouped by part. */
export const SPLIT_APPEARANCE_TOKENS = {
  palette: [
    '--split-bg',
    '--split-fg',
    '--split-muted-fg',
    '--split-border',
    '--split-radius',
    '--split-font',
    '--split-shadow',
  ],
  surface: [
    '--split-panel-bg',
    '--split-panel-fg',
    '--split-panel-border-width',
    '--split-panel-border-style',
    '--split-panel-border-color',
    '--split-panel-radius',
    '--split-panel-shadow',
    '--split-color-scheme',
    '--split-content-bg',
    '--split-content-fg',
    '--split-content-padding',
    '--split-empty-fg',
    '--split-empty-font-size',
    '--split-body-radius',
    '--split-dialog-radius',
  ],
  tabs: [
    '--split-strip-bg',
    '--split-tab-bg',
    '--split-tab-hover-bg',
    '--split-tab-active-bg',
    '--split-tab-active-indicator',
    '--split-tab-height',
    '--split-tab-max-width',
    '--split-strip-border-width',
    '--split-strip-border-color',
    '--split-strip-height',
    '--split-strip-gap',
    '--split-strip-scrollbar-width',
    '--split-strip-scrollbar-color',
    '--split-tabs-gap',
    '--split-strip-padding',
    '--split-tab-gap',
    '--split-tab-padding',
    '--split-tab-border-width',
    '--split-tab-border-color',
    '--split-tab-radius',
    '--split-tab-min-width',
    '--split-tab-fg',
    '--split-tab-hover-fg',
    '--split-tab-active-fg',
    '--split-tab-focus-offset',
    '--split-tab-focus-radius',
    '--split-tab-active-shadow',
    '--split-tab-indicator-width',
    '--split-tab-label-padding',
    '--split-tab-font-size',
    '--split-tab-font-weight',
  ],
  controls: [
    '--split-focus-ring',
    '--split-gesture-hit-width',
    '--split-gesture-handle-length',
    '--split-gesture-handle-thickness',
    '--split-gesture-handle-radius',
    '--split-gesture-handle-color',
    '--split-gesture-handle-vertical-length',
    '--split-focus-ring-width',
    '--split-button-size',
    '--split-button-padding',
    '--split-button-border',
    '--split-button-radius',
    '--split-button-bg',
    '--split-button-fg',
    '--split-button-icon-size',
    '--split-button-hover-bg',
    '--split-button-hover-fg',
    '--split-button-disabled-opacity',
    '--split-toolbar-gap',
    '--split-toolbar-padding',
    '--split-toolbar-border-width',
    '--split-toolbar-border-color',
    '--split-toolbar-bg',
    '--split-toolbar-fg',
  ],
  menu: [
    '--split-menu-min-width',
    '--split-menu-padding',
    '--split-menu-border',
    '--split-menu-radius',
    '--split-menu-bg',
    '--split-menu-fg',
    '--split-menu-shadow',
    '--split-menu-item-padding',
    '--split-menu-title-fg',
    '--split-menu-item-hover-bg',
    '--split-menu-item-disabled-opacity',
  ],
  drag: [
    '--split-drop-highlight',
    '--split-drop-zone-bg',
    '--split-drag-duration',
    '--split-drag-easing',
    '--split-drag-placeholder-opacity',
    '--split-drag-preview-bg',
    '--split-drag-preview-fg',
    '--split-drag-preview-border',
    '--split-drag-preview-radius',
    '--split-drag-preview-shadow',
    '--split-drop-zone-padding',
    '--split-drop-zone-border-width',
    '--split-drop-zone-border-color',
    '--split-drop-zone-radius',
    '--split-drop-zone-fg',
    '--split-drop-zone-shadow',
  ],
  backdrop: [
    '--split-backdrop-bg',
    '--split-backdrop-filter',
    '--split-backdrop-color',
    '--split-backdrop-color-opacity',
  ],
  layers: [
    '--split-body-z-index',
    '--split-expanded-z-index',
    '--split-drop-zone-z-index',
    '--split-drag-preview-z-index',
    '--split-overlay-z-index',
    '--split-toast-z-index',
    '--split-toast-gap',
  ],
} as const;

const VISUAL_TOKENS = Object.values(SPLIT_APPEARANCE_TOKENS).flat();

/** Reads the resolved visual properties before an element leaves its CSS scope. */
export function readAppearanceTokens(source: Element): Record<string, string> {
  const styles = source.ownerDocument.defaultView?.getComputedStyle(source);
  const values: Record<string, string> = {};
  if (!styles) return values;
  for (const token of VISUAL_TOKENS) {
    const value = styles.getPropertyValue(token).trim();
    if (value) values[token] = value;
  }
  return values;
}

/** Returns inherited visual tokens that differ across two DOM scopes. */
export function scopedAppearanceTokens(
  source: Element,
  destination: Element,
): Record<string, string> {
  if (source === destination) return {};
  const inherited = readAppearanceTokens(source);
  const current = readAppearanceTokens(destination);
  return Object.fromEntries(
    Object.entries(inherited).filter(([name, value]) => current[name] !== value),
  );
}
