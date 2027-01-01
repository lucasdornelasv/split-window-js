import type { AnimationTimingOptions } from '../animation/animation-descriptor.js';
import { scaleTransformOrigin, type SplitAnimationOrigin } from '../animation/animation-engine.js';
import { SplitInvalidOptionError } from '../errors/errors.js';
import { assertOrigin, assertScale } from './common.js';
import { endpoints, shellPreset, type ShellPresetOptions } from './shell-preset.js';

/** Configures scaling along one axis. Return scale applies to attention. */
export interface StretchPhaseOptions extends AnimationTimingOptions {
  axis?: 'x' | 'y';
  origin?: SplitAnimationOrigin;
  fromScale?: number;
  toScale?: number;
  returnScale?: number;
}

/** Per-phase Stretch options. Pass false to disable a phase. */
export type StretchAnimOptions = ShellPresetOptions<StretchPhaseOptions>;

const stretch = shellPreset<StretchPhaseOptions>(
  'stretch',
  (kind, { axis = 'x', origin = 'center', fromScale, toScale, returnScale }) => {
    if (axis !== 'x' && axis !== 'y')
      throw new SplitInvalidOptionError('stretch.axis', axis, 'x | y');
    assertOrigin('stretch.origin', origin);
    const transformOrigin = scaleTransformOrigin(origin);
    return endpoints(kind, 1, kind === 'hide' ? 0.88 : 1.12, fromScale, toScale, returnScale).map(
      (factor) => {
        assertScale('stretch.scale', factor);
        return { transform: `scale${axis.toUpperCase()}(${factor})`, transformOrigin };
      },
    );
  },
);

/** Creates the three independently configurable stretch phases. */
export const stretchAnim = stretch.animation;
/** Scales the panel on one axis when opening. */
export const stretchOnShowAnim = stretch.show;
/** Scales the panel on one axis when closing. */
export const stretchOnHideAnim = stretch.hide;
/** Scales the panel on one axis to draw attention. */
export const stretchOnAttentionAnim = stretch.attention;
