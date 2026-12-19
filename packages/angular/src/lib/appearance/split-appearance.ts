import type { TemplateRef } from '@angular/core';
import type { SplitContainerRef, SplitPanelRef, SplitTabRef } from '@split-window/core';

/** Identity of an appearance scope. Panel and tab identities survive moves. */
export type SplitAppearanceTarget =
  'application' | { containerKey: string } | { panelKey: string } | { tabId: string };

/** Built-in controls whose visibility can be customized. */
export type SplitAppearanceControl =
  'expand' | 'closeAll' | 'menu' | 'gesture' | 'closeTab' | 'move';

/** Slots owned by a Container or Panel. Action slots receive the related action. */
export type SplitPanelSlot =
  | 'toolbarStart'
  | 'toolbarEnd'
  | 'expandIcon'
  | 'expandButton'
  | 'closeAllIcon'
  | 'closeAllButton'
  | 'menuIcon'
  | 'menuButton'
  | 'gestureIcon'
  | 'gestureButton'
  | 'empty'
  | 'dropZone';

/** Slots owned by a Tab or movable Content. */
export type SplitTabSlot =
  'label' | 'closeIcon' | 'closeButton' | 'moveIcon' | 'moveButton' | 'preview';

/** The behavior and accessible state of a built-in action. */
export interface SplitAppearanceAction {
  readonly label: string;
  readonly disabled?: boolean;
  readonly pressed?: boolean;
  readonly expanded?: boolean;
  readonly popup?: 'menu';
  readonly tabIndex?: number;
  readonly ariaHidden?: boolean;
  readonly stopDrag?: boolean;
  readonly gestureAxis?: 'width' | 'height';
  readonly run?: (event: MouseEvent) => void;
  readonly keydown?: (event: KeyboardEvent) => void;
  readonly pointerdown?: (event: PointerEvent) => void;
  readonly pointermove?: (event: PointerEvent) => void;
  readonly pointerup?: (event: PointerEvent) => void;
  readonly pointercancel?: (event: PointerEvent) => void;
}

/** A template for a Panel or Container receives only those scopes. */
export interface SplitPanelAppearanceContext {
  readonly container: SplitContainerRef<HTMLElement> | null;
  readonly panel: SplitPanelRef<HTMLElement> | null;
  readonly action?: SplitAppearanceAction;
}

/** A template for a Tab also receives its stable reference and visible label. */
export interface SplitTabAppearanceContext extends SplitPanelAppearanceContext {
  readonly tab: SplitTabRef | null;
  readonly label: string;
}

/** CSS custom properties applied to the current visual scope. */
export type SplitCssVariables = Readonly<Partial<Record<`--${string}`, string>>>;

/** Overrides for one application, Container, Panel or Tab. */
export interface SplitAppearance {
  readonly className?: string;
  readonly variables?: SplitCssVariables;
  readonly actions?: Partial<Record<SplitAppearanceControl, boolean>>;
  readonly panelTemplates?: Partial<
    Record<SplitPanelSlot, TemplateRef<SplitPanelAppearanceContext>>
  >;
  readonly tabTemplates?: Partial<Record<SplitTabSlot, TemplateRef<SplitTabAppearanceContext>>>;
}
