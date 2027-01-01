import type { AnimationTimingOptions } from '../animation/animation-descriptor.js';
import { SplitInvalidOptionError } from '../errors/errors.js';
import { assertFinite, assertText, shellPreset, type ShellPresetOptions } from './shell-preset.js';

/** Configures a moving highlight on the panel background. */
export interface HighlightSweepPhaseOptions extends AnimationTimingOptions {
  /** Sweep direction for show and attention; hide runs in reverse by default. */
  direction?: 'left' | 'right' | 'top' | 'bottom';
  /** Band width as a percentage of the panel, from 0 to 100. */
  width?: number;
  color?: string;
  /** Progress endpoints in percent. Defaults depend on direction and phase. */
  fromPosition?: number;
  toPosition?: number;
}

/** Per-phase Highlight Sweep options. Pass false to disable a phase. */
export type HighlightSweepAnimOptions = ShellPresetOptions<HighlightSweepPhaseOptions>;

const highlightSweep = shellPreset<HighlightSweepPhaseOptions>(
  'highlightSweep',
  (
    kind,
    { direction = 'right', width = 35, color = 'rgb(255 255 255 / 36%)', fromPosition, toPosition },
  ) => {
    if (
      direction !== 'left' &&
      direction !== 'right' &&
      direction !== 'top' &&
      direction !== 'bottom'
    )
      throw new SplitInvalidOptionError(
        'highlightSweep.direction',
        direction,
        'left | right | top | bottom',
      );
    if (!Number.isFinite(width) || width < 0 || width > 100)
      throw new SplitInvalidOptionError('highlightSweep.width', width, 'número de 0 a 100');
    assertText('highlightSweep.color', color);
    const horizontal = direction === 'left' || direction === 'right';
    const forward = direction === 'right' || direction === 'bottom';
    // A background larger than its box moves left/up as its position increases.
    const end = forward !== (kind === 'hide') ? 0 : 100;
    const halfBand = width / 6;
    const backgroundImage = `linear-gradient(${horizontal ? '90deg' : '0deg'}, transparent ${50 - halfBand}%, ${width === 0 ? 'transparent' : color} 50%, transparent ${50 + halfBand}%)`;
    return [fromPosition ?? 100 - end, toPosition ?? end].map((position) => {
      assertFinite('highlightSweep.position', position);
      return {
        backgroundImage,
        backgroundSize: horizontal ? '300% 100%' : '100% 300%',
        backgroundPosition: horizontal ? `${position}% 50%` : `50% ${position}%`,
        backgroundRepeat: 'no-repeat',
      };
    });
  },
);

/** Creates the three independently configurable highlight-sweep phases. */
export const highlightSweepAnim = highlightSweep.animation;
/** Sweeps a highlight across the panel background when opening. */
export const highlightSweepOnShowAnim = highlightSweep.show;
/** Sweeps a highlight across the panel background when closing. */
export const highlightSweepOnHideAnim = highlightSweep.hide;
/** Sweeps a highlight across the panel background to draw attention. */
export const highlightSweepOnAttentionAnim = highlightSweep.attention;
