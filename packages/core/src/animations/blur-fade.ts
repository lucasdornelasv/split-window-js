import type { AnimationTimingOptions } from '../animation/animation-descriptor.js';
import { assertRange, values, type AttentionOpacityOptions } from './common.js';
import {
  assertNonNegative,
  endpoints,
  shellPreset,
  type ShellPresetOptions,
} from './shell-preset.js';

/** Configures blur radii in pixels and opacity from 0 to 1. Return values apply to attention. */
export interface BlurFadePhaseOptions extends AnimationTimingOptions, AttentionOpacityOptions {
  fromBlur?: number;
  toBlur?: number;
  returnBlur?: number;
}

/** Per-phase Blur Fade options. Pass false to disable a phase. */
export type BlurFadeAnimOptions = ShellPresetOptions<BlurFadePhaseOptions>;

const blurFade = shellPreset<BlurFadePhaseOptions>(
  'blurFade',
  (
    kind,
    {
      fromBlur,
      toBlur,
      returnBlur,
      fromOpacity = kind === 'show' ? 0 : 1,
      toOpacity = kind === 'show' ? 1 : kind === 'hide' ? 0 : 0.85,
      returnOpacity,
    },
  ) => {
    const radii = endpoints(kind, 0, kind === 'attention' ? 2 : 6, fromBlur, toBlur, returnBlur);
    const opacity = values(kind, fromOpacity, toOpacity, returnOpacity);
    opacity.forEach((value) => assertRange('blurFade.opacity', value));
    return radii.map((radius, index) => {
      assertNonNegative('blurFade.blur', radius);
      return { filter: `blur(${radius}px)`, opacity: opacity[index] };
    });
  },
);

/** Creates the three independently configurable blur-fade phases. */
export const blurFadeAnim = blurFade.animation;
/** Animates blur and opacity when opening. */
export const blurFadeOnShowAnim = blurFade.show;
/** Animates blur and opacity when closing. */
export const blurFadeOnHideAnim = blurFade.hide;
/** Animates blur and opacity to draw attention. */
export const blurFadeOnAttentionAnim = blurFade.attention;
