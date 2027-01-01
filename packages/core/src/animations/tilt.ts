import { SplitInvalidOptionError } from '../errors/errors.js';
import { rotationFrames, type RotationOptions } from './rotation.js';
import { shellPreset, type ShellPresetOptions } from './shell-preset.js';

/** Configures a Tilt phase. The default z axis rotates in the plane of the screen. */
export interface TiltPhaseOptions extends RotationOptions {
  axis?: 'x' | 'y' | 'z';
}

/** Per-phase Tilt options. Pass false to disable a phase. */
export type TiltAnimOptions = ShellPresetOptions<TiltPhaseOptions>;

const tilt = shellPreset<TiltPhaseOptions>('tilt', (kind, { axis = 'z', ...options }) => {
  if (axis !== 'x' && axis !== 'y' && axis !== 'z')
    throw new SplitInvalidOptionError('tilt.axis', axis, 'x | y | z');
  return rotationFrames(
    kind,
    'tilt',
    12,
    options,
    (angle) => `rotate${axis.toUpperCase()}(${angle}deg)`,
  );
});

/** Creates the three independently configurable tilt phases. */
export const tiltAnim = tilt.animation;
/** Tilts the panel when opening. */
export const tiltOnShowAnim = tilt.show;
/** Tilts the panel when closing. */
export const tiltOnHideAnim = tilt.hide;
/** Tilts the panel to draw attention. */
export const tiltOnAttentionAnim = tilt.attention;
