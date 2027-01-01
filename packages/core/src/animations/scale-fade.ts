import {
  allPhases,
  withOpacity,
  type AttentionOpacityOptions,
  type PhaseOpacityOptions,
} from './common.js';
import {
  scaleOnShowAnim,
  scaleOnHideAnim,
  scaleOnAttentionAnim,
  type ScaleOnShowOptions,
} from './scale.js';

/** Scaling and opacity options used on opening and closing. */
export interface ScaleFadeTransitionOptions
  extends Omit<ScaleOnShowOptions, 'from' | 'to'>, PhaseOpacityOptions {
  fromScale?: number;
  toScale?: number;
}

/** Scaling and opacity options for drawing attention, including the return values. */
export interface ScaleFadeOnAttentionOptions
  extends ScaleFadeTransitionOptions, AttentionOpacityOptions {
  returnScale?: number;
}

/** Per-phase options for Scale Fade. Pass false to disable a phase. */
export interface ScaleFadeAnimOptions {
  show?: ScaleFadeTransitionOptions | false;
  hide?: ScaleFadeTransitionOptions | false;
  attention?: ScaleFadeOnAttentionOptions | boolean;
}

/** Grows to the configured scale while fading in. */
export function scaleFadeOnShowAnim({
  fromScale = 0.96,
  toScale = 1,
  fromOpacity,
  toOpacity,
  ...motion
}: ScaleFadeTransitionOptions = {}) {
  return withOpacity('scaleFade', scaleOnShowAnim({ ...motion, from: fromScale, to: toScale }), {
    fromOpacity,
    toOpacity,
  });
}

/** Shrinks to the configured scale while fading out. */
export function scaleFadeOnHideAnim({
  fromScale = 1,
  toScale = 0.96,
  fromOpacity,
  toOpacity,
  ...motion
}: ScaleFadeTransitionOptions = {}) {
  return withOpacity('scaleFade', scaleOnHideAnim({ ...motion, from: fromScale, to: toScale }), {
    fromOpacity,
    toOpacity,
  });
}

/** Changes scale and opacity briefly, then returns to the configured values. */
export function scaleFadeOnAttentionAnim({
  fromScale = 1,
  toScale = 1.04,
  returnScale,
  fromOpacity,
  toOpacity,
  returnOpacity,
  ...motion
}: ScaleFadeOnAttentionOptions = {}) {
  return withOpacity(
    'scaleFade',
    scaleOnAttentionAnim({ ...motion, from: fromScale, to: toScale, returnTo: returnScale }),
    { fromOpacity, toOpacity, returnOpacity },
  );
}

/** Creates the three independently configurable Scale Fade phases. */
export function scaleFadeAnim(options: ScaleFadeAnimOptions = {}) {
  return allPhases(options, scaleFadeOnShowAnim, scaleFadeOnHideAnim, scaleFadeOnAttentionAnim);
}
