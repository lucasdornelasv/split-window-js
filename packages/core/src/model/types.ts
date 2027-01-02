import type { Observable } from 'rxjs';
import type {
  SplitAnimationEngineInput,
  SplitAnimationInput,
} from '../animation/animation-engine.js';
import type { SplitWindowRef } from '../manager/split-window-ref.js';
import type {
  SplitClassInput,
  SplitContainerPosition,
  SplitModeInput,
} from '../modes/container-mode.js';

/** One of the four window edges that can hold a body container. */
export type SplitBodySide = 'left' | 'right' | 'top' | 'bottom';

/** Reserved keys of the body containers. */
export type SplitBodyPlacement = SplitBodySide | 'dialog' | 'toast';
export type SplitBodyContainerKey = `body-${SplitBodyPlacement}`;

/** All body sides, in a stable order. */
export const SPLIT_BODY_SIDES: readonly SplitBodySide[] = ['left', 'right', 'top', 'bottom'];

/** Returns the reserved container key of a body side. */
export function bodyContainerKey(side: SplitBodyPlacement): SplitBodyContainerKey {
  return `body-${side}`;
}

/** Returns the body side of a reserved key, or `null` for any other key. */
export function bodySideOf(key: string): SplitBodySide | null {
  const side = key.startsWith('body-') ? key.slice(5) : '';
  return (SPLIT_BODY_SIDES as readonly string[]).includes(side) ? (side as SplitBodySide) : null;
}

/** A rectangle in viewport coordinates. `DOMRect` satisfies this shape. */
export interface SplitRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** What closed the tab, passed to `canClose`. */
export type SplitCloseTrigger = 'tab-button' | 'close-all' | 'close' | 'dismiss' | 'gesture';

export interface SplitCloseContext {
  ref: SplitWindowRef;
  trigger: SplitCloseTrigger;
  reason?: any;
}

/**
 * Verification called on every close request. `true` closes the tab, `false` keeps it open.
 * For an Observable, the first emitted value counts; completing without a value or erroring keeps the tab open.
 */
export type SplitCloseGuard = (
  ctx: SplitCloseContext,
) => boolean | Promise<boolean> | Observable<boolean>;

/** Veto for moves. `index` is absent while dragging, before the drop. */
export type SplitMoveGuard = (target: {
  containerKey: string;
  panelKey?: string;
  index?: number;
}) => boolean;

export type SplitCanMove =
  false | 'same-panel' | 'same-container' | 'any-container' | SplitMoveGuard;

export interface SplitPanelSize {
  width?: number | string;
  height?: number | string;
}

export interface SplitPanelOpenOptions {
  size?: string | SplitPanelSize;
}

export interface SplitPanelDefaults {
  sizes?: Readonly<Record<string, SplitPanelSize>>;
  defaultSize?: string | SplitPanelSize;
}

export type SplitAllowedMode = string | { key: string; name?: string; mode: SplitModeInput };

export interface SplitPanelGestures {
  dismiss?: boolean;
  /** Stops along the Panel's edge axis, in pixels or CSS lengths relative to its containing area. */
  snapPoints?: readonly (number | string)[];
}

/** Selects whether an opening may reuse an open panel or create one. */
export type SplitOpenMode = 'auto' | 'tab' | 'painel';

/** Options of `open()` understood by the core. Adapters extend this with their own options. */
export interface SplitWindowOptions {
  /** Target container. Without a value, the default container is used. */
  containerKey?: string;
  /** Targets an existing panel directly. */
  panelKey?: string;
  /** Default: auto, using the container's open preference. */
  openMode?: SplitOpenMode;
  /** Tab title. Without a value, `labels.defaultTitle` of the config ('Nova aba'). */
  title?: string;
  /** Numbering group. Without a value, the default group. */
  groupKey?: string;
  /** Activates the tab after opening. Default: `true`. */
  activate?: boolean;
  /** `false` hides the tab close button and makes "close all" skip the tab. Default: `true`. */
  closable?: boolean;
  /** Verification called on every close request. */
  canClose?: SplitCloseGuard;
  /** Veto for moves to another position or container. */
  canMove?: SplitCanMove;
  /** Keeps the Content instance detached in memory after closing. */
  persist?: boolean;
  /** Applies to the Panel that accepts this opening. */
  panel?: SplitPanelOpenOptions;
}

export type SplitReopenOptions = Pick<
  SplitWindowOptions,
  'containerKey' | 'panelKey' | 'openMode' | 'activate' | 'panel'
>;

export interface SplitContentAttachment {
  readonly containerKey: string;
  readonly panelKey: string;
  readonly reason: 'open' | 'move' | 'close' | 'dismiss' | 'destroy';
}

/** Context passed to `maxTabs` functions and overflow/reject handlers. */
export interface SplitCapacityContext {
  containerKey: string;
  panelKey?: string;
  /** Current tabs, in strip order. */
  tabs: readonly SplitWindowRef[];
  /** Options of the arriving tab. */
  incoming: SplitWindowOptions;
  /** The arriving tab, on moves. */
  incomingRef?: SplitWindowRef;
  source: 'open' | 'move';
}

export type SplitOverflowStrategy =
  'reject' | 'replace-oldest' | 'replace-lru' | 'replace-same-label';

export type SplitOverflowDecision =
  { action: 'reject' } | { action: 'replace'; ref: SplitWindowRef };

export type SplitOverflowHandler = (ctx: SplitCapacityContext) => SplitOverflowDecision;

export type SplitRejectStrategy = 'throw' | 'redirect-default' | 'cancel';

export type SplitRejectDecision =
  { action: 'throw' | 'cancel' } | { action: 'redirect'; containerKey: string };

export type SplitRejectHandler = (ctx: SplitCapacityContext) => SplitRejectDecision;

/** Admission and presentation of contents in one panel. */
export interface SplitTabsOptions {
  /** False hides the strip and allows a single content in the panel. */
  enabled?: boolean;
  /** Hides the strip until there are at least two contents. */
  showWhenMultiple?: boolean;
  /** Number of contents, or a predicate that returns true when full. */
  max?: number | ((context: SplitCapacityContext) => boolean);
  canOpen?: (context: SplitCapacityContext) => boolean;
  onFull?: SplitOverflowStrategy | SplitOverflowHandler;
  onReject?: SplitRejectStrategy | SplitRejectHandler;
}

/** Available to panel guards for both openings and transfers. */
export interface SplitPanelCapacityContext {
  containerKey: string;
  panels: readonly { panelKey: string; contents: readonly SplitWindowRef[] }[];
  incoming: SplitWindowOptions;
  incomingPanelKey?: string;
  source: 'open' | 'move';
}

/** Admission of panels belonging to a container. */
export interface SplitStackOptions {
  enabled?: boolean;
  /** Number of panels, or a predicate that returns true when full. */
  max?: number | ((context: SplitPanelCapacityContext) => boolean);
  canOpen?: (context: SplitPanelCapacityContext) => boolean;
  onFull?: 'reject' | ((context: SplitPanelCapacityContext) => { action: 'reject' });
  onReject?: SplitRejectStrategy | ((context: SplitPanelCapacityContext) => SplitRejectDecision);
}

/** A length: a number in px, or a string in `px`, `vw`, `vh` or `%` (of the reference area). */
export type SplitLength = number | string;

/**
 * Full screen options.
 * @typeParam THost - the host type of the adapter (an `HTMLElement` in Angular).
 */
export interface SplitExpandOptions<THost = unknown> {
  /** Reference area. A string is a CSS selector. Default: `'viewport'`. */
  bounds?: 'viewport' | THost | string | (() => SplitRect);
  maxWidth?: SplitLength;
  maxHeight?: SplitLength;
  /** Free space inside the area, in px. Default: 0. */
  margin?: number;
  /** Position inside the area when the max size is smaller. Default: `'center'`. */
  align?: 'center' | 'start' | 'end';
  /** Esc restores the container. Default: `true`. */
  restoreOnEscape?: boolean;
}

/**
 * How a container takes space:
 * - `inline`: the panel fills its host (default of custom containers; invalid on the body).
 * - `push`: the panel takes space next to the content and pushes it while open.
 * - `overlay`: the panel floats over the content (default of body containers).
 * - `dialog`: a floating panel positioned within the viewport or its parent.
 * - `toast`: independent floating panels stacked at a position in the viewport.
 */
export type SplitContainerLayout = 'inline' | 'push' | 'overlay' | 'dialog' | 'toast';

/** All layouts, in a stable order. */
export const SPLIT_CONTAINER_LAYOUTS: readonly SplitContainerLayout[] = [
  'inline',
  'push',
  'overlay',
  'dialog',
  'toast',
];

/** Visual and pointer behavior of a container backdrop. */
export interface SplitBackdropOptions {
  /** Covers the viewport when true, or the container host's parent when false. */
  viewport?: boolean;
  /** Paints the backdrop. Default: true when enabled. */
  visible?: boolean;
  /** CSS color of the visible backdrop, including a CSS custom property reference. */
  color?: string;
  /** Opacity of the color layer, from 0 to 1. The blur is independent of this value. */
  opacity?: number;
  /** Blurs the area behind the visible backdrop. True uses 4px, a number sets the radius in px. */
  blur?: boolean | number;
  /** Prevents pointer events from reaching the content behind the backdrop. Default: true. */
  blockOutsideClick?: boolean;
  /** Requests dismissal of the container's tabs on an outside click. Default: false. */
  closeOnOutsideClick?: boolean;
}

/** True enables the default backdrop, false disables it, and an object overrides its options. */
export type SplitBackdropInput = boolean | SplitBackdropOptions;

/** Blocks scrolling of the nearest scrollable ancestor or the document viewport. */
export type SplitScrollLock = false | 'parent' | 'window';

/** Merges backdrop defaults with overrides, with booleans resetting the previous layer. */
export function mergeBackdrop(
  defaults: SplitBackdropInput | undefined,
  own: SplitBackdropInput | undefined,
): SplitBackdropInput | undefined {
  if (typeof defaults === 'object' && typeof own === 'object') return { ...defaults, ...own };
  return own ?? defaults;
}

export interface SplitContainerOptions<THost = unknown> {
  /** Display name of the Container. Defaults to its registration key. */
  name?: string;
  tabs?: SplitTabsOptions;
  stack?: SplitStackOptions;
  panel?: SplitPanelDefaults;
  allowedModes?: readonly SplitAllowedMode[];
  canMovePanel?: boolean;
  canMoveContent?: boolean;
  gestures?: false | SplitPanelGestures;
  /** First destination attempted by openMode: auto. Default: tab. */
  openPreference?: Exclude<SplitOpenMode, 'auto'>;
  /** Built-in layout, registered mode name, definition, mode class, instance, or factory. */
  mode?: SplitModeInput;
  /** Positioning of a dialog or the toast stack. */
  position?: SplitContainerPosition;
  /** Open, close, and attention animation options. */
  animation?: SplitAnimationInput<THost>;
  /** Animation engine used by this Container. */
  animationEngine?: SplitAnimationEngineInput<THost>;
  hostClass?: SplitClassInput;
  panelClass?: SplitClassInput;
  backdropClass?: SplitClassInput;
  /**
   * Edge the panel docks to in the `push` and `overlay` layouts. Body containers take it
   * from their key, so it is invalid there. Default: `'right'`.
   */
  side?: SplitBodySide;
  /** Width (left/right) or height (top/bottom) of the panel in `push`/`overlay`: '420px', '30vw'. */
  size?: string;
  /**
   * Element pushed by a body container in the `push` layout. A string is a CSS selector.
   * Default: the document body.
   */
  pushTarget?: THost | string;
  /** @deprecated Use tabs.max. */
  maxTabs?: number | ((ctx: SplitCapacityContext) => boolean);
  /** @deprecated Use tabs.onFull. */
  onFull?: SplitOverflowStrategy | SplitOverflowHandler;
  /** @deprecated Use tabs.onReject. */
  onReject?: SplitRejectStrategy | SplitRejectHandler;
  /** Closes (hides) the container when it becomes empty, without unregistering. */
  closeWhenEmpty?: boolean;
  /** Name shown in drop zones. Default: the key. */
  label?: string;
  /** Backdrop displayed or used to handle clicks outside the open container. */
  backdrop?: SplitBackdropInput;
  /** Area whose scrolling is locked while a panel is open. Defaults to false. */
  scrollLock?: SplitScrollLock;
  /** Dismisses the active content on Escape inside the panel. Defaults to true in dialogs. */
  closeOnEscape?: boolean;
  /** Size of the floating drop panel shown while the container is closed. */
  closedDropZone?: { width?: number; height?: number };
  /** Anchor of the floating drop panel when the host was never measured. */
  closedDropZoneAnchor?: THost;
  /** Full screen options. `false` hides the button. Default: the whole window. */
  expand?: SplitExpandOptions<THost> | false;
}

export type SplitBodyContainerOptions<THost = unknown> = Omit<
  SplitContainerOptions<THost>,
  'closedDropZoneAnchor' | 'side'
>;

export interface SplitBodyContainersConfig<THost = unknown> {
  /** Applies to every enabled side. */
  defaults?: SplitBodyContainerOptions<THost>;
  left?: boolean | SplitBodyContainerOptions<THost>;
  right?: boolean | SplitBodyContainerOptions<THost>;
  top?: boolean | SplitBodyContainerOptions<THost>;
  bottom?: boolean | SplitBodyContainerOptions<THost>;
  /** Registers a body-level dialog. */
  dialog?: boolean | SplitBodyContainerOptions<THost>;
  /** Registers the viewport toast stack. Defaults to the bottom right. */
  toast?: boolean | SplitBodyContainerOptions<THost>;
  /** Makes this body container the default. */
  default?: SplitBodyPlacement;
}

/** Texts used by the library. Translate them through the config. */
export interface SplitWindowLabels {
  defaultTitle: string;
  emptyContainer: string;
  closeTab: string;
  closeAll: string;
  expand: string;
  restore: string;
  tabList: string;
}

/** Default values of the library. */
export interface SplitWindowConfig {
  /** Default of `activate` in `open()`. */
  activate: boolean;
  /** Default of `closable` in `open()`. */
  closable: boolean;
  /** Default size of the floating drop panel. */
  closedDropZone: { width: number; height: number };
  /** Default size of body containers and of custom containers in the `overlay` layout. */
  bodySize: string;
  labels: SplitWindowLabels;
}

export type SplitWindowConfigInput = Partial<
  Omit<SplitWindowConfig, 'labels' | 'closedDropZone'>
> & {
  labels?: Partial<SplitWindowLabels>;
  closedDropZone?: Partial<SplitWindowConfig['closedDropZone']>;
};

export const DEFAULT_SPLIT_WINDOW_CONFIG: Readonly<SplitWindowConfig> = Object.freeze({
  activate: true,
  closable: true,
  closedDropZone: { width: 220, height: 120 },
  bodySize: '420px',
  labels: {
    defaultTitle: 'Nova aba',
    emptyContainer: 'Nenhuma aba aberta',
    closeTab: 'Fechar aba',
    closeAll: 'Fechar todas as abas',
    expand: 'Tela cheia',
    restore: 'Restaurar tamanho',
    tabList: 'Abas',
  },
});

/** Merges a partial config over the defaults. */
export function mergeSplitWindowConfig(input?: SplitWindowConfigInput): SplitWindowConfig {
  return {
    ...DEFAULT_SPLIT_WINDOW_CONFIG,
    ...input,
    closedDropZone: { ...DEFAULT_SPLIT_WINDOW_CONFIG.closedDropZone, ...input?.closedDropZone },
    labels: { ...DEFAULT_SPLIT_WINDOW_CONFIG.labels, ...input?.labels },
  };
}

/** Snapshot of a tab passed to the engine. */
export interface TabState {
  readonly id: string;
  readonly title: string;
  readonly label: string;
  readonly groupKey: string | null;
  readonly ordinal: number;
  readonly closable: boolean;
  readonly containerKey: string | null;
  readonly panelKey?: string;
}

/** State of a container, as seen by the engine. */
export interface ContainerState<THost = unknown> {
  /** Engine routing key. */
  readonly key: string;
  readonly containerKey?: string;
  readonly panelKey?: string;
  readonly stackEnabled?: boolean;
  readonly panelMode?: SplitModeInput;
  readonly panelSize?: SplitPanelSize;
  readonly panelRevision?: number;
  readonly name?: string;
  readonly kind: 'custom' | 'body';
  readonly side: SplitBodySide | null;
  /** The host. `null` on body containers: the engine creates it in `mountContainer`. */
  readonly host: THost | null;
  readonly options: Readonly<SplitBodyContainerOptions<THost> & SplitContainerOptions<THost>>;
  readonly label: string;
  readonly open: boolean;
  readonly expanded: boolean;
  readonly mounted: boolean;
}

/** A tab as shown in the strip. */
export interface SplitTabView {
  readonly id: string;
  readonly title: string;
  readonly label: string;
  readonly closable: boolean;
  readonly active: boolean;
  /** Whether the Content can start a drag when this snapshot was created. */
  readonly canDrag?: boolean;
  readonly ref: SplitWindowRef;
}

/** Immutable snapshot of a container, for rendering. */
export interface SplitContainerView<THost = unknown> {
  readonly key: string;
  readonly container: ContainerState<THost>;
  readonly tabs: readonly SplitTabView[];
  readonly activeId: string | null;
  readonly showTabs?: boolean;
  /** A "close all" is running on this container. */
  readonly closingAll: boolean;
  /** The full screen button is available. */
  readonly canExpand: boolean;
  /** A drag is running anywhere. */
  readonly dragging: boolean;
}

export interface SplitTabMovedEvent {
  ref: SplitWindowRef;
  type: 'reordered' | 'containerChanged';
  fromKey: string;
  toKey: string;
  fromPanelKey?: string;
  toPanelKey?: string;
  fromIndex: number;
  toIndex: number;
  label: string;
}

export interface SplitTabRejectedEvent {
  context: SplitCapacityContext;
  /** Resolution applied: the `onReject` result on opens, `'move-refused'` on moves. */
  resolution: 'throw' | 'cancel' | 'redirect' | 'move-refused';
  redirectTo?: string;
}

/** A panel changing its registered container. */
export interface SplitPanelMovedEvent {
  panelKey: string;
  fromContainerKey: string;
  toContainerKey: string;
}

export interface SplitContainerStateChange {
  key: string;
  panelKey?: string;
  containerKey?: string;
  open: boolean;
  expanded: boolean;
}

export interface SplitCloseAllResult {
  closed: SplitWindowRef[];
  /** Refused by `canClose` or with `closable: false`. */
  kept: SplitWindowRef[];
}

export interface SplitDismissAllOptions {
  containerKey?: string;
  panelKey?: string;
  reason?: any;
  force?: boolean;
}
