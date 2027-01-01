import type { AnimationTimingOptions } from '../animation/animation-descriptor.js';
import {
  assertFinite,
  assertNonNegative,
  assertText,
  shellPreset,
  type ShellPresetOptions,
} from './shell-preset.js';

/** Configures the contour. Width and offset are in pixels. Negative offsets place it inside. */
export interface OutlinePulsePhaseOptions extends AnimationTimingOptions {
  width?: number;
  offset?: number;
  color?: string;
}

/** Per-phase Outline Pulse options. Pass false to disable a phase. */
export type OutlinePulseAnimOptions = ShellPresetOptions<OutlinePulsePhaseOptions>;

const outlinePulse = shellPreset<OutlinePulsePhaseOptions>(
  'outlinePulse',
  (kind, { width = 3, offset = 2, color = '#2563eb' }) => {
    assertNonNegative('outlinePulse.width', width);
    assertFinite('outlinePulse.offset', offset);
    assertText('outlinePulse.color', color);
    const widths = kind === 'hide' ? [width, 0] : [0, width, 0];
    return widths.map((stroke) => ({
      outlineWidth: `${stroke}px`,
      outlineOffset: `${offset}px`,
      outlineStyle: 'solid',
      outlineColor: stroke === 0 ? 'transparent' : color,
    }));
  },
);

/** Creates the three independently configurable outline-pulse phases. */
export const outlinePulseAnim = outlinePulse.animation;
/** Animates the panel outline when opening. */
export const outlinePulseOnShowAnim = outlinePulse.show;
/** Animates the panel outline when closing. */
export const outlinePulseOnHideAnim = outlinePulse.hide;
/** Animates the panel outline to draw attention. */
export const outlinePulseOnAttentionAnim = outlinePulse.attention;
