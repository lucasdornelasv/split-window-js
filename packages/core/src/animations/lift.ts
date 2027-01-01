import type { AnimationTimingOptions } from '../animation/animation-descriptor.js';
import { values } from './common.js';
import {
  assertNonNegative,
  assertText,
  shellPreset,
  type ShellPresetOptions,
} from './shell-preset.js';

/** Configures the panel shadow. Elevation and blur are in pixels. */
export interface LiftPhaseOptions extends AnimationTimingOptions {
  fromElevation?: number;
  toElevation?: number;
  returnElevation?: number;
  blur?: number;
  color?: string;
}

/** Per-phase Lift options. Pass false to disable a phase. */
export type LiftAnimOptions = ShellPresetOptions<LiftPhaseOptions>;

const lift = shellPreset<LiftPhaseOptions>(
  'lift',
  (
    kind,
    {
      fromElevation = kind === 'show' ? 0 : 12,
      toElevation = kind === 'hide' ? 0 : kind === 'attention' ? 18 : 12,
      returnElevation,
      blur = 24,
      color = 'rgb(0 0 0 / 24%)',
    },
  ) => {
    assertNonNegative('lift.blur', blur);
    assertText('lift.color', color);
    return values(kind, fromElevation, toElevation, returnElevation).map((elevation) => {
      assertNonNegative('lift.elevation', elevation);
      return {
        boxShadow:
          elevation === 0 ? '0px 0px 0px transparent' : `0px ${elevation}px ${blur}px ${color}`,
      };
    });
  },
);

/** Creates the three independently configurable lift phases. */
export const liftAnim = lift.animation;
/** Changes the elevation of the panel shadow when opening. */
export const liftOnShowAnim = lift.show;
/** Changes the elevation of the panel shadow when closing. */
export const liftOnHideAnim = lift.hide;
/** Changes the elevation of the panel shadow to draw attention. */
export const liftOnAttentionAnim = lift.attention;
