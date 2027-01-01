import { SplitInvalidOptionError } from '../errors/errors.js';
import type { AnimationTimingOptions } from '../animation/animation-descriptor.js';
import type { SplitAnimationPhase } from '../animation/animation-engine.js';
import { allPhases, assertRange, phase, shell, type PhaseOpacityOptions } from './common.js';

/** Axis of oscillation, or the direction of the first strike. */
export type ShakeDirection = 'horizontal' | 'vertical' | 'left' | 'right' | 'top' | 'bottom';

const DIRECTIONS = {
  horizontal: ['X', 1],
  vertical: ['Y', 1],
  left: ['X', -1],
  right: ['X', 1],
  top: ['Y', -1],
  bottom: ['Y', 1],
} as const satisfies Record<ShakeDirection, readonly [string, number]>;

/** Configures one Shake phase. */
export interface ShakePhaseOptions extends AnimationTimingOptions, PhaseOpacityOptions {
  /** First peak displacement in pixels, default 8. Use 0 for opacity only. */
  level?: number;
  /** Horizontal by default. A side also sets the sign of the first displacement. */
  direction?: ShakeDirection;
  /** Number of complete oscillations, from 1 to 100, default 2. */
  count?: number;
  /** Fraction of peak displacement lost by the last oscillation, default 0.6. */
  damping?: number;
}

/** Per-phase options for Shake. Pass false to disable a phase. */
export interface ShakeAnimOptions {
  show?: ShakePhaseOptions | false;
  hide?: ShakePhaseOptions | false;
  attention?: ShakePhaseOptions | boolean;
}

function shakePhase<P extends SplitAnimationPhase>(
  kind: P,
  {
    level = 8,
    direction = 'horizontal',
    count = 2,
    damping = 0.6,
    fromOpacity = kind === 'show' ? 0 : 1,
    toOpacity = kind === 'hide' ? 0 : 1,
    ...timing
  }: ShakePhaseOptions,
) {
  if (!Number.isFinite(level) || level < 0)
    throw new SplitInvalidOptionError('shake.level', level, 'número >= 0 (px)');
  if (!Object.hasOwn(DIRECTIONS, direction))
    throw new SplitInvalidOptionError(
      'shake.direction',
      direction,
      'horizontal | vertical | left | right | top | bottom',
    );
  if (!Number.isInteger(count) || count < 1 || count > 100)
    throw new SplitInvalidOptionError('shake.count', count, 'inteiro de 1 a 100');
  assertRange('shake.damping', damping);
  assertRange('shake.fromOpacity', fromOpacity);
  assertRange('shake.toOpacity', toOpacity);
  const [axis, sign] = DIRECTIONS[direction];
  const peaks = count * 2;
  return phase('shake', kind, timing, () =>
    shell([
      { offset: 0, transform: 'none', opacity: fromOpacity },
      ...Array.from({ length: peaks }, (_, index) => {
        const offset = (index + 1) / (peaks + 1);
        const displacement = sign * (-1) ** index * level * (1 - (damping * index) / (peaks - 1));
        return {
          offset,
          transform: `translate${axis}(${displacement}px)`,
          opacity: fromOpacity + (toOpacity - fromOpacity) * offset,
        };
      }),
      { offset: 1, transform: 'none', opacity: toOpacity },
    ]),
  );
}

/** Oscillates around the resting position while opening. */
export function shakeOnShowAnim(options: ShakePhaseOptions = {}) {
  return shakePhase('show', options);
}

/** Oscillates around the resting position while closing. */
export function shakeOnHideAnim(options: ShakePhaseOptions = {}) {
  return shakePhase('hide', options);
}

/** Oscillates around the resting position to draw attention. */
export function shakeOnAttentionAnim(options: ShakePhaseOptions = {}) {
  return shakePhase('attention', options);
}

/** Creates the three independently configurable Shake phases. */
export function shakeAnim(options: ShakeAnimOptions = {}) {
  return allPhases(options, shakeOnShowAnim, shakeOnHideAnim, shakeOnAttentionAnim);
}
