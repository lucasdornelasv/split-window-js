import type { Injector, TemplateRef, Type } from '@angular/core';
import type {
  SplitBodyContainerOptions as CoreBodyContainerOptions,
  SplitBodyContainersConfig as CoreBodyContainersConfig,
  SplitBodySide,
  SplitContainerDefaultsConfig as CoreContainerDefaultsConfig,
  AnimationDefinition,
  SplitContainerOptions as CoreContainerOptions,
  SplitExpandOptions as CoreExpandOptions,
  SplitWindowConfigInput,
  SplitWindowLabels,
  SplitWindowOptions as CoreWindowOptions,
} from '@split-window/core';
import type { SplitActiveContentRef } from './active-refs/split-active-content-ref';
import type {
  SplitActiveContainerRef,
  SplitActivePanelRef,
} from './active-refs/split-active-parents';
import type { SplitAnimationInput } from './animation/animation-engine';
import type { SplitWindowManager } from './manager/split-window-manager';
import type { AngularSplitEngine } from './engine/angular-split-engine';
import type {
  SplitClassInput,
  SplitContainerPosition,
  SplitModeInput,
  SplitModeSettings,
} from './modes/container-mode';
import type { SplitAnimationEngineEntry } from './tokens';
import type { SplitAppearance } from './appearance/split-appearance';

/** What `open()` accepts. */
export type SplitContent<T = unknown> = Type<T> | TemplateRef<any>;

/** Context of a template opened as a tab. */
export interface SplitTemplateContext {
  $implicit: SplitActiveContentRef;
  window: SplitActiveContentRef;
  content: SplitActiveContentRef;
  panel: SplitActivePanelRef;
  container: SplitActiveContainerRef;
}

/** Options of `SplitWindowManager.open()`. */
export interface SplitWindowOptions extends CoreWindowOptions {
  /** Inputs set on the component with `setInput`. */
  inputs?: Record<string, unknown>;
  /**
   * Parent injector of the tab. Without a value, the `EnvironmentInjector` of the manager
   * (as in `NgbModal`): the manager does not know the injector of its caller.
   */
  injector?: Injector;
}

/** Options only the Angular engine understands. */
export interface SplitAngularTabOptions {
  inputs?: Record<string, unknown>;
  injector?: Injector;
}

/** Display options of a container, resolved by the Angular engine. */
export interface SplitContainerDisplayOptions {
  /**
   * Display mode: `'inline'` (default of custom containers), `'push'`, `'dialog'`, `'toast'`,
   * `'overlay'` (default
   * of body containers), a mode registered in `provideSplitWindows({ modes })`, an object,
   * a class extending `SplitContainerMode`, an instance or a function.
   */
  mode?: SplitModeInput;
  /** Positioning of a dialog or the toast stack. */
  position?: SplitContainerPosition;
  /** Named animation, phase descriptor or set of phases. Default: off (or `containerDefaults.animation`). */
  animation?: SplitAnimationInput;
  /** Classes of the host (the app element, or the fixed host of a body container). */
  hostClass?: SplitClassInput;
  /** Classes of the `split-container` element. */
  panelClass?: SplitClassInput;
  /** Classes of the backdrop. */
  backdropClass?: SplitClassInput;
}

export type SplitContainerOptions = Omit<CoreContainerOptions<HTMLElement>, 'mode' | 'animation'> &
  SplitContainerDisplayOptions;

export type SplitBodyContainerOptions = Omit<
  CoreBodyContainerOptions<HTMLElement>,
  'mode' | 'animation'
> &
  SplitContainerDisplayOptions;

export interface SplitBodyContainersConfig extends Omit<
  CoreBodyContainersConfig<HTMLElement>,
  'defaults' | SplitBodySide | 'toast'
> {
  /** Applies to every enabled side. */
  defaults?: SplitBodyContainerOptions;
  left?: boolean | SplitBodyContainerOptions;
  right?: boolean | SplitBodyContainerOptions;
  top?: boolean | SplitBodyContainerOptions;
  bottom?: boolean | SplitBodyContainerOptions;
  /** Registers the viewport toast stack. Defaults to the bottom right. */
  toast?: boolean | SplitBodyContainerOptions;
}

export type SplitExpandOptions = CoreExpandOptions<HTMLElement>;

/**
 * Behavior options that `containerDefaults` can supply before mode and local overrides.
 */
export type SplitContainerBehaviorDefaults = Pick<
  CoreContainerOptions<HTMLElement>,
  'maxTabs' | 'onFull' | 'onReject' | 'closeWhenEmpty' | 'closedDropZone' | 'expand'
>;

/**
 * Global defaults of the containers:
 * - display (`mode` and its settings): overridden by the mode and by the container;
 * - behavior (`maxTabs`, `onFull`, `onReject`, `closeWhenEmpty`, `closedDropZone`,
 *   `expand`): applied below mode and local options.
 */
export interface SplitContainerDefaults extends SplitModeSettings, SplitContainerBehaviorDefaults {
  mode?: SplitModeInput;
}

/** Defaults specific to body containers. */
export type SplitBodyContainerDefaults = SplitContainerDefaults;

/** `containerDefaults` of `provideSplitWindows()`: for every container, then per kind. */
export type SplitContainerDefaultsConfig = CoreContainerDefaultsConfig<HTMLElement, Document>;

/**
 * Texts of the library: an object, or a factory that returns it. The factory runs once, in
 * an injection context, when the config is first injected, so it may use `inject()`:
 *
 * ```ts
 * labels: () => {
 *   const t = inject(MyTranslations);
 *   return { defaultTitle: t.get('tab.new'), closeTab: t.get('tab.close') };
 * }
 * ```
 */
export type SplitLabelsInput = Partial<SplitWindowLabels> | (() => Partial<SplitWindowLabels>);

/** Config of `provideSplitWindows()`. */
export interface SplitWindowAngularConfig extends Omit<SplitWindowConfigInput, 'labels'> {
  /** Texts of the library, or a factory run in an injection context. */
  labels?: SplitLabelsInput;
  /** Default appearance shared by Containers, Panels and Tabs owned by this provider. */
  appearance?: SplitAppearance;
  /**
   * Body containers enabled when the registry is created, without a `provideAppInitializer`:
   * `true` enables `body-right` as default and `body-dialog`; an object enables
   * the sides given (`{ left: true, right: { size: '30vw' }, default: 'right' }`). A later
   * `useBodyContainers()` call replaces it.
   */
  bodyContainers?: boolean | SplitBodyContainersConfig;
  /** Named modes, used as `mode: '<name>'`. */
  modes?: Record<string, SplitModeInput>;
  /**
   * Defaults of the containers: display (mode, animation, classes...) and behavior
   * (`maxTabs`, `onFull`, `closeWhenEmpty`...), per kind with `custom`/`body`.
   */
  containerDefaults?: SplitContainerDefaultsConfig;
  /**
   * Named animation engines, in order. An animated container without `animationEngine`
   * uses the first one; the noop engine is used only when none is registered or
   * `animationEngine: 'none'` is chosen.
   */
  animationEngines?: Record<string, SplitAnimationEngineEntry>;
  /** Named animation descriptors shared across engines. */
  animations?: Record<string, AnimationDefinition<HTMLElement>>;
  /** A subclass of `AngularSplitEngine` to use instead of it. */
  engine?: Type<AngularSplitEngine>;
  /** A subclass of `SplitWindowManager` to use instead of it. */
  manager?: Type<SplitWindowManager>;
}
