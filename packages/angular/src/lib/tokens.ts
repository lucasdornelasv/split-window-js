import { InjectionToken } from '@angular/core';
import {
  mergeSplitWindowConfig,
  type SplitAnimationEngine,
  type SplitWindowConfig,
} from '@split-window/core';
import type { SplitModeInput } from './modes/container-mode';
import type { SplitBodyContainersConfig, SplitContainerDefaultsConfig } from './types';

/** Default values of SplitWindow, set through `provideSplitWindows(config)`. */
export const SPLIT_WINDOW_CONFIG = new InjectionToken<SplitWindowConfig>('SPLIT_WINDOW_CONFIG', {
  factory: () => mergeSplitWindowConfig(),
});

/**
 * Named modes from `provideSplitWindows({ modes })`. The registry registers them in order.
 */
export const SPLIT_WINDOW_MODES = new InjectionToken<readonly Record<string, SplitModeInput>[]>(
  'SPLIT_WINDOW_MODES',
);

/**
 * Body containers enabled when the registry is created, from
 * `provideSplitWindows({ bodyContainers })`: `true` is `useBodyContainers()` without
 * arguments (body-right as the default plus body-dialog). An object is passed as is.
 */
export const SPLIT_BODY_CONTAINERS = new InjectionToken<boolean | SplitBodyContainersConfig>(
  'SPLIT_BODY_CONTAINERS',
  { factory: () => false },
);

/** Display defaults of the containers, from `provideSplitWindows({ containerDefaults })`. */
export const SPLIT_CONTAINER_DEFAULTS = new InjectionToken<SplitContainerDefaultsConfig>(
  'SPLIT_CONTAINER_DEFAULTS',
  { factory: () => ({}) },
);

/**
 * A registered animation engine: the engine itself, or a factory that returns it. The
 * factory runs once, in an injection context, when the registry is created, so it may use
 * `inject()`.
 *
 * ```ts
 * animationEngines: {
 *   css: new CssSplitAnimationEngine(),
 *   keyframes: () => new KeyframesSplitAnimationEngine(inject(MY_KEYFRAMES)),
 * }
 * ```
 */
export type SplitAnimationEngineEntry =
  SplitAnimationEngine<HTMLElement> | (() => SplitAnimationEngine<HTMLElement>);

/**
 * Named animation engines (multi provider), in registration order. Without a chosen
 * engine, an animated container uses the first one; the noop engine is used only when none
 * is registered or `engine: 'none'` is chosen. `provideSplitWindows({ animationEngines })`
 * and `provideSplitAnimationEngines()` add to it.
 */
export const SPLIT_ANIMATION_ENGINES = new InjectionToken<
  readonly Record<string, SplitAnimationEngineEntry>[]
>('SPLIT_ANIMATION_ENGINES');
