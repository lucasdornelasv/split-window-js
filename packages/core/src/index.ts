export * from './model/types.js';
export {
  validateContainerKey,
  validateContainerOptions,
  validateExpandOptions,
  validateLength,
  validateWindowOptions,
} from './model/validation.js';
export * from './errors/errors.js';
export { TabGroupResolver, nextOrdinal, formatTabLabel } from './numbering/tab-group-resolver.js';
export { SplitContainerStack } from './stack/split-container-stack.js';
export { SplitContainerRegistry, ContainerRecord } from './registry/split-container-registry.js';
export {
  SplitWindowRef,
  SplitWindowRef as SplitContentRef,
  type SplitContentHierarchy,
} from './manager/split-window-ref.js';
export {
  SplitTabRef,
  SplitPanelRef,
  SplitContainerRef,
  type SplitRefChange,
  type SplitPanelRefState,
  type SplitContainerRefState,
} from './manager/split-hierarchy-refs.js';
export {
  SplitWindowManager,
  evaluateGuard,
  type SplitMoveSource,
  type SplitDropTarget,
} from './manager/split-window-manager.js';
export { isFull, pickReplacement, resolveReject } from './policies/capacity.js';
export type { SplitWindowEngine, TabHandle } from './engine/split-window-engine.js';
export {
  BaseSplitWindowEngine,
  type SplitContainerTransitionEvent,
  type SplitTransitionPlan,
} from './engine/base-split-window-engine.js';
export * from './animation/animation-engine.js';
export * from './animation/animation-descriptor.js';
export * from './animation/easing.js';
export * from './modes/container-mode.js';
export * from './modes/mode-resolver.js';
export * from './geometry/geometry.js';
export * from './utils/index.js';
export * from './animation/fragments.js';
