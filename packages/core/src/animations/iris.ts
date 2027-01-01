import type { AnimationTimingOptions } from '../animation/animation-descriptor.js';
import { assertDistance } from './common.js';
import { assertText, shellPreset, type ShellPresetOptions } from './shell-preset.js';

/** Configures the radius and origin of a circular reveal. Numeric radii are in pixels. */
export interface IrisPhaseOptions extends AnimationTimingOptions {
  centerX?: string;
  centerY?: string;
  fromRadius?: string | number;
  toRadius?: string | number;
  /** Final radius after the attention phase. */
  returnRadius?: string | number;
}

/** Per-phase Iris options. Pass false to disable a phase. */
export type IrisAnimOptions = ShellPresetOptions<IrisPhaseOptions>;

const iris = shellPreset<IrisPhaseOptions>(
  'iris',
  (
    kind,
    {
      centerX = '50%',
      centerY = '50%',
      fromRadius = kind === 'show' ? 0 : '150%',
      toRadius = kind === 'show' ? '150%' : kind === 'hide' ? 0 : '65%',
      returnRadius = fromRadius,
    },
  ) => {
    assertText('iris.centerX', centerX);
    assertText('iris.centerY', centerY);
    const radii =
      kind === 'attention' ? [fromRadius, toRadius, returnRadius] : [fromRadius, toRadius];
    return radii.map((radius) => {
      assertDistance('iris.radius', radius);
      return {
        clipPath: `circle(${typeof radius === 'number' ? radius + 'px' : radius} at ${centerX} ${centerY})`,
      };
    });
  },
);

/** Creates the three independently configurable iris phases. */
export const irisAnim = iris.animation;
/** Animates a circular mask when opening. */
export const irisOnShowAnim = iris.show;
/** Animates a circular mask when closing. */
export const irisOnHideAnim = iris.hide;
/** Animates a circular mask to draw attention. */
export const irisOnAttentionAnim = iris.attention;
