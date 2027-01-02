/*
 * Public API of @split-window/angular. Re-exports the core types an Angular app needs, so it
 * imports only from this package (plus the animation engine packages it chooses).
 */
export { provideSplitWindows, provideSplitAnimationEngines } from './lib/provide-split-windows';
export { SplitWindowManager } from './lib/manager/split-window-manager';
export { splitAnimationEngineRegistryFactory } from './lib/animation/split-animation-engine-registry';
export { SplitContainerRegistry } from './lib/registry/split-container-registry';
export {
  SplitActiveContentRef,
  SplitActiveContentRef as SplitActiveWindow,
} from './lib/active-refs/split-active-content-ref';
export {
  SplitActiveContainerRef,
  SplitActivePanelRef,
} from './lib/active-refs/split-active-parents';
export { SplitContainerDirective } from './lib/directive/split-container.directive';
export {
  SplitAppearanceDirective,
  SplitPanelTemplateDirective,
  SplitTabTemplateDirective,
} from './lib/appearance/split-appearance.directive';
export { SplitAppearanceActionDirective } from './lib/appearance/split-appearance-action.directive';
export { SplitAppearanceRegistry } from './lib/appearance/split-appearance-registry';
export { SPLIT_APPEARANCE_TOKENS } from './lib/appearance/split-appearance-tokens';
export type {
  SplitAppearance,
  SplitAppearanceAction,
  SplitAppearanceControl,
  SplitAppearanceTarget,
  SplitCssVariables,
  SplitPanelAppearanceContext,
  SplitPanelSlot,
  SplitTabAppearanceContext,
  SplitTabSlot,
} from './lib/appearance/split-appearance';
export { SplitContainerComponent } from './lib/shell/split-container.component';
export { SplitTabStripComponent } from './lib/shell/split-tab-strip.component';
export {
  AngularSplitEngine,
  moveNode,
  type AngularTabHandle,
  type SplitContainerDisplay,
  type SplitDropListData,
  type SplitShellEntry,
} from './lib/engine/angular-split-engine';
export { rendererDomWriter } from './lib/engine/renderer-dom-writer';
export {
  SPLIT_WINDOW_CONFIG,
  SPLIT_WINDOW_MODES,
  SPLIT_CONTAINER_DEFAULTS,
  SPLIT_BODY_CONTAINERS,
  SPLIT_ANIMATION_ENGINES,
  type SplitAnimationEngineEntry,
} from './lib/tokens';
export type {
  SplitContent,
  SplitTemplateContext,
  SplitWindowOptions,
  SplitContainerOptions,
  SplitContainerDisplayOptions,
  SplitBodyContainerOptions,
  SplitBodyContainersConfig,
  SplitExpandOptions,
  SplitContainerDefaults,
  SplitContainerDefaultsConfig,
  SplitContainerBehaviorDefaults,
  SplitLabelsInput,
  SplitBodyContainerDefaults,
  SplitWindowAngularConfig,
} from './lib/types';

// Modes
export {
  SplitContainerMode,
  InlineSplitContainerMode,
  PushSplitContainerMode,
  OverlaySplitContainerMode,
  DefinedSplitContainerMode,
  DialogSplitContainerMode,
  ToastSplitContainerMode,
  offsetRect,
  axisOf,
} from './lib/modes/container-mode';
export type {
  SplitClassInput,
  SplitContainerPosition,
  SplitModeSettings,
  SplitModeContext,
  SplitModeResolveContext,
  SplitModeHooks,
  SplitModeDefinition,
  SplitModeFn,
  SplitModeInput,
} from './lib/modes/container-mode';
export type { SplitResolvedMode } from './lib/modes/mode-resolver';

// Animation: the contract lives in the core; these types are bound to HTMLElement.
export type {
  SplitAnimationContext,
  SplitAnimationEngineInput,
  SplitAnimationFn,
  SplitAnimationInput,
  SplitContainerElements,
} from './lib/animation/animation-engine';
export {
  SplitAnimationEngine,
  NoopSplitAnimationEngine,
  FunctionSplitAnimationEngine,
  SplitAnimationEngineRegistry,
  SplitAnimationDescriptorRegistry,
  SPLIT_DEFAULT_EASING,
  SPLIT_DEFAULT_HIDE_EASING,
  SPLIT_DEFAULT_ANIMATION_SCALE,
  SPLIT_DEFAULT_ANIMATION_DISTANCE,
  defaultEasing,
  validateAnimation,
  slideTransform,
  scaleTransformOrigin,
  collapseReveal,
  SPLIT_NOOP_ANIMATION_ENGINE,
  // Easings: descriptions that each animation engine translates.
  SPLIT_EASINGS,
  cubicBezier,
  linear,
  steps,
  spring,
  customEasing,
  easingToCss,
  toEasingFunction,
  isEasing,
} from '@split-window/core';
export type {
  AnimationDescriptor,
  AnimationDefinition,
  AnimationPhasesDescriptor,
  AnimationTimingOptions,
  AnimationKeyframe,
  AnimationPlayer,
  AnimationTiming,
  AnimationTrack,
  ResolvedAnimation,
  SplitAnimationFrame,
  SplitAnimationOrigin,
  SplitAnimationPhase,
  SplitOpenMode,
  SplitCanMove,
  SplitContentAttachment,
  SplitReopenOptions,
  SplitPanelSize,
  SplitPanelOpenOptions,
  SplitPanelDefaults,
  SplitPanelGestures,
  SplitAllowedMode,
  SplitTabsOptions,
  SplitStackOptions,
  SplitPanelCapacityContext,
  SplitPanelMovedEvent,
  SplitBodyPlacement,
  SplitBackdropInput,
  SplitBackdropOptions,
  SplitScrollLock,
  SplitAnimationPreset,
  SplitAnimationProperties,
  SplitAnimationSettings,
  SplitCollapseReveal,
  SplitCubicBezierEasing,
  SplitCustomEasing,
  SplitEasing,
  SplitEasingInput,
  SplitFunctionEasing,
  SplitLinearEasing,
  SplitLinearStop,
  SplitSpringEasing,
  SplitSpringOptions,
  SplitStepPosition,
  SplitStepsEasing,
  SplitContainerTransitionEvent,
} from '@split-window/core';

// Shared helpers of the core
export { SplitStyleStash, DIRECT_DOM_WRITER, toClassList } from '@split-window/core';
export type { SplitDomWriter } from '@split-window/core';

export {
  SplitWindowRef,
  SplitContentRef,
  SplitPanelRef,
  SplitContainerRef,
  SplitTabRef,
  type SplitContentHierarchy,
  type SplitPanelRefState,
  type SplitContainerRefState,
  type SplitRefChange,
  SplitWindowError,
  SplitContainerNotFoundError,
  SplitNoDefaultContainerError,
  SplitContainerFullError,
  SplitReservedContainerKeyError,
  SplitDuplicateContainerError,
  SplitInvalidOptionError,
  DEFAULT_SPLIT_WINDOW_CONFIG,
  SPLIT_CONTAINER_LAYOUTS,
} from '@split-window/core';
export type {
  ContainerState,
  SplitBodySide,
  SplitCapacityContext,
  SplitCloseAllResult,
  SplitCloseContext,
  SplitCloseGuard,
  SplitCloseTrigger,
  SplitContainerLayout,
  SplitContainerStateChange,
  SplitDismissAllOptions,
  SplitMoveGuard,
  SplitOverflowDecision,
  SplitOverflowHandler,
  SplitOverflowStrategy,
  SplitRect,
  SplitRejectDecision,
  SplitRejectHandler,
  SplitRejectStrategy,
  SplitTabMovedEvent,
  SplitTabRejectedEvent,
  SplitWindowConfig,
  SplitWindowConfigInput,
  SplitWindowLabels,
} from '@split-window/core';

export type { SplitBackdropClickEvent } from './lib/engine/angular-split-engine';
