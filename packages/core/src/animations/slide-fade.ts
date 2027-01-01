import { SplitInvalidOptionError } from '../errors/errors.js';
import {
  allPhases,
  withOpacity,
  type AttentionOpacityOptions,
  type PhaseOpacityOptions,
} from './common.js';
import {
  slideOnShowAnim,
  slideOnHideAnim,
  slideOnAttentionAnim,
  type SlideOnShowOptions,
  type SlideOnHideOptions,
  type SlideOnAttentionOptions,
} from './slide.js';

/** Slide and opacity options for opening. */
export type SlideFadeOnShowOptions = SlideOnShowOptions & PhaseOpacityOptions;
/** Slide and opacity options for closing, including gesture continuation. */
export type SlideFadeOnHideOptions = SlideOnHideOptions & PhaseOpacityOptions;
/** Slide and opacity options for drawing attention. */
export type SlideFadeOnAttentionOptions = SlideOnAttentionOptions & AttentionOpacityOptions;

/** Per-phase options for Slide Fade. Pass false to disable a phase. */
export interface SlideFadeAnimOptions {
  show?: SlideFadeOnShowOptions | false;
  hide?: SlideFadeOnHideOptions | false;
  attention?: SlideFadeOnAttentionOptions | boolean;
}

/** Slides from the configured edge while fading in. */
export function slideFadeOnShowAnim({
  distance = 16,
  fromOpacity,
  toOpacity,
  ...motion
}: SlideFadeOnShowOptions = {}) {
  return withOpacity('slideFade', slideOnShowAnim({ ...motion, distance }), {
    fromOpacity,
    toOpacity,
  });
}

/** Slides toward the configured edge while fading out. */
export function slideFadeOnHideAnim({
  distance = 16,
  continueGesture = true,
  fromOpacity,
  toOpacity,
  ...motion
}: SlideFadeOnHideOptions = {}) {
  if (typeof continueGesture !== 'boolean')
    throw new SplitInvalidOptionError('slideFade.continueGesture', continueGesture, 'boolean');
  return withOpacity('slideFade', slideOnHideAnim({ ...motion, distance, continueGesture }), {
    fromOpacity,
    toOpacity,
  });
}

/** Slides away and back while briefly changing opacity. */
export function slideFadeOnAttentionAnim({
  distance = 8,
  fromOpacity,
  toOpacity,
  returnOpacity,
  ...motion
}: SlideFadeOnAttentionOptions = {}) {
  return withOpacity('slideFade', slideOnAttentionAnim({ ...motion, distance }), {
    fromOpacity,
    toOpacity,
    returnOpacity,
  });
}

/** Creates the three independently configurable Slide Fade phases. */
export function slideFadeAnim(options: SlideFadeAnimOptions = {}) {
  return allPhases(options, slideFadeOnShowAnim, slideFadeOnHideAnim, slideFadeOnAttentionAnim);
}
