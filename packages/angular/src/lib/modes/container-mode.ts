import type {
  SplitModeContext as CoreContext,
  SplitModeSettings as CoreSettings,
  SplitModeDefinition as CoreDefinition,
  SplitModeHooks as CoreHooks,
  SplitModeInput as CoreInput,
  SplitModeFn as CoreFn,
} from '@split-window/core';

export {
  SplitContainerMode,
  InlineSplitContainerMode,
  PushSplitContainerMode,
  OverlaySplitContainerMode,
  DialogSplitContainerMode,
  ToastSplitContainerMode,
  DefinedSplitContainerMode,
  offsetRect,
  axisOf,
  mergeModeSettings,
  pickModeSettings,
} from '@split-window/core';
export type {
  SplitClassInput,
  SplitContainerPosition,
  SplitModeResolveContext,
} from '@split-window/core';
export type SplitModeContext = CoreContext<HTMLElement, Document>;
export type SplitModeSettings = CoreSettings<HTMLElement>;
export type SplitModeDefinition = CoreDefinition<HTMLElement, Document>;
export type SplitModeHooks = CoreHooks<HTMLElement, Document>;
export type SplitModeInput = CoreInput<HTMLElement, Document>;
export type SplitModeFn = CoreFn<HTMLElement, Document>;
