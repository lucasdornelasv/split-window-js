import { SplitInvalidOptionError } from '../errors/errors.js';
import { rotationFrames, type RotationOptions } from './rotation.js';
import { assertNonNegative, shellPreset, type ShellPresetOptions } from './shell-preset.js';

/** Configures a Flip phase. Perspective is a positive distance in pixels. */
export interface FlipPhaseOptions extends RotationOptions {
  axis?: 'x' | 'y';
  perspective?: number;
}

/** Per-phase Flip options. Pass false to disable a phase. */
export type FlipAnimOptions = ShellPresetOptions<FlipPhaseOptions>;

const flip = shellPreset<FlipPhaseOptions>(
  'flip',
  (kind, { axis = 'y', perspective = 800, ...options }) => {
    if (axis !== 'x' && axis !== 'y') throw new SplitInvalidOptionError('flip.axis', axis, 'x | y');
    assertNonNegative('flip.perspective', perspective);
    if (perspective === 0)
      throw new SplitInvalidOptionError('flip.perspective', perspective, 'número > 0 (px)');
    return rotationFrames(
      kind,
      'flip',
      45,
      options,
      (angle) => `perspective(${perspective}px) rotate${axis.toUpperCase()}(${angle}deg)`,
    );
  },
);

/** Creates the three independently configurable flip phases. */
export const flipAnim = flip.animation;
/** Rotates the panel in 3D when opening. */
export const flipOnShowAnim = flip.show;
/** Rotates the panel in 3D when closing. */
export const flipOnHideAnim = flip.hide;
/** Rotates the panel in 3D to draw attention. */
export const flipOnAttentionAnim = flip.attention;
