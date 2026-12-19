import type { SplitCssVariables } from '@split-window/angular';

interface AppearanceRecipe {
  readonly id: string;
  readonly name: string;
  readonly variables: SplitCssVariables;
}

/** Recipes are authored by this example application using the library's public CSS tokens. */
export const APPEARANCE_RECIPES: readonly AppearanceRecipe[] = [
  {
    id: 'dark',
    name: 'Dark',
    variables: {
      '--split-color-scheme': 'dark',
      '--split-bg': '#111827',
      '--split-fg': '#f8fafc',
      '--split-muted-fg': '#cbd5e1',
      '--split-border': '#475569',
      '--split-strip-bg': '#1e293b',
      '--split-tab-hover-bg': '#334155',
      '--split-tab-active-bg': '#111827',
      '--split-tab-active-indicator': '#a5b4fc',
      '--split-focus-ring': '#a5b4fc',
      '--split-drop-highlight': '#a5b4fc',
      '--split-backdrop-bg': 'rgb(2 6 23 / 70%)',
    },
  },
  {
    id: 'azul',
    name: 'Azul',
    variables: {
      '--split-bg': '#eff6ff',
      '--split-fg': '#172554',
      '--split-muted-fg': '#1e3a8a',
      '--split-border': '#93c5fd',
      '--split-strip-bg': '#dbeafe',
      '--split-tab-hover-bg': '#bfdbfe',
      '--split-tab-active-bg': '#eff6ff',
      '--split-tab-active-indicator': '#1d4ed8',
      '--split-focus-ring': '#1d4ed8',
      '--split-drop-highlight': '#1d4ed8',
      '--split-toolbar-bg': '#dbeafe',
    },
  },
  {
    id: 'ciano',
    name: 'Ciano',
    variables: {
      '--split-bg': '#ecfeff',
      '--split-fg': '#083344',
      '--split-muted-fg': '#155e75',
      '--split-border': '#67e8f9',
      '--split-strip-bg': '#cffafe',
      '--split-tab-active-bg': '#ecfeff',
      '--split-tab-hover-bg': '#a5f3fc',
      '--split-tab-active-indicator': '#0e7490',
      '--split-focus-ring': '#0e7490',
      '--split-drop-highlight': '#0e7490',
      '--split-button-radius': '8px',
    },
  },
  {
    id: 'vermelho',
    name: 'Vermelho arredondado',
    variables: {
      '--split-bg': '#fff1f2',
      '--split-fg': '#4c0519',
      '--split-muted-fg': '#881337',
      '--split-border': '#fda4af',
      '--split-strip-bg': '#ffe4e6',
      '--split-tab-active-bg': '#fff1f2',
      '--split-tab-hover-bg': '#fecdd3',
      '--split-tab-active-indicator': '#be123c',
      '--split-focus-ring': '#be123c',
      '--split-panel-radius': '18px',
      '--split-tab-radius': '10px',
      '--split-button-radius': '999px',
      '--split-button-size': '30px',
      '--split-tabs-gap': '4px',
      '--split-strip-padding': '4px',
    },
  },
  {
    id: 'flat',
    name: 'Flat',
    variables: {
      '--split-bg': '#fafaf9',
      '--split-strip-bg': '#f5f5f4',
      '--split-tab-active-bg': '#ffffff',
      '--split-panel-radius': '0',
      '--split-button-radius': '0',
      '--split-shadow': 'none',
      '--split-tab-border-width': '0',
      '--split-tab-active-indicator': '#44403c',
    },
  },
  {
    id: 'arredondado',
    name: 'Arredondado',
    variables: {
      '--split-bg': '#faf5ff',
      '--split-fg': '#3b0764',
      '--split-muted-fg': '#581c87',
      '--split-strip-bg': '#f3e8ff',
      '--split-tab-active-bg': '#ffffff',
      '--split-tab-active-indicator': '#7e22ce',
      '--split-focus-ring': '#7e22ce',
      '--split-panel-radius': '24px',
      '--split-tab-radius': '18px',
      '--split-button-radius': '999px',
      '--split-tabs-gap': '6px',
      '--split-strip-padding': '6px',
    },
  },
  {
    id: 'compacto',
    name: 'Compacto',
    variables: {
      '--split-tab-height': '30px',
      '--split-tab-font-size': '0.875rem',
      '--split-tab-max-width': '140px',
      '--split-tab-label-padding': '0 6px',
      '--split-toolbar-gap': '2px',
      '--split-toolbar-padding': '0 3px',
      '--split-content-padding': '0.5rem',
    },
  },
  {
    id: 'alto-contraste',
    name: 'Alto contraste',
    variables: {
      '--split-bg': '#ffffff',
      '--split-fg': '#000000',
      '--split-muted-fg': '#202020',
      '--split-border': '#000000',
      '--split-strip-bg': '#ffffff',
      '--split-tab-active-bg': '#e0f2fe',
      '--split-tab-active-indicator': '#000000',
      '--split-tab-indicator-width': '3px',
      '--split-focus-ring': '#0047b3',
      '--split-focus-ring-width': '3px',
      '--split-button-border': '1px solid currentColor',
      '--split-button-size': '28px',
    },
  },
];

/** Builds a copyable rule from a selector and validated CSS custom properties. */
export function appearanceCss(selector: string, variables: SplitCssVariables): string {
  const declarations = Object.entries(variables)
    .filter((entry): entry is [string, string] => typeof entry[1] === 'string')
    .map(([name, value]) => `  ${name}: ${value};`);
  return declarations.length ? `${selector} {\n${declarations.join('\n')}\n}` : '';
}
