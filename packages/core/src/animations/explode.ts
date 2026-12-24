import { SplitInvalidOptionError } from '../errors/errors.js';
import type {
  AnimationTimingOptions,
  AnimationPhasesDescriptor,
} from '../animation/animation-descriptor.js';
import { phase } from './common.js';

export interface ExplodeOptions extends AnimationTimingOptions {
  /** Rows and columns each accept 1–100. Both default to 4. */
  rows?: number;
  columns?: number;
  /** Travel in pixels. Omit for variable panel-relative distances. */
  distance?: number;
  /** Spin in degrees, alternating direction. Omit for variable rotation. */
  rotation?: number;
}

export interface ExplodeOnAttentionOptions extends ExplodeOptions {
  /** Complete explosion and reconstruction cycles within the total duration. */
  count?: number;
}

export interface ExplodeAnimOptions {
  attention?: ExplodeOnAttentionOptions | true;
  show?: ExplodeOptions | false;
  hide?: ExplodeOptions | false;
}

function explode<P extends 'show' | 'hide' | 'attention'>(
  name: P,
  { rows = 4, columns = 4, distance, rotation, ...timing }: ExplodeOptions,
  count = 1,
) {
  for (const [key, value] of Object.entries({ rows, columns })) {
    if (!Number.isInteger(value) || value < 1 || value > 100)
      throw new SplitInvalidOptionError('explode.' + key, value, 'inteiro entre 1 e 100');
  }
  for (const [key, value] of Object.entries({ distance, rotation })) {
    if (value !== undefined && (!Number.isFinite(value) || value < 0))
      throw new SplitInvalidOptionError('explode.' + key, value, 'número finito não negativo');
  }
  const width = 100 / columns;
  const height = 100 / rows;
  const unit = distance === undefined ? '%' : 'px';
  function sequence<T>(outward: T[]): T[] {
    if (name === 'show') return outward.reverse();
    if (name === 'hide') return outward;
    const cycle = [...outward.slice(1), ...outward.slice(0, -1).reverse()];
    return [outward[0], ...Array.from({ length: count }, () => cycle).flat()];
  }
  return phase('explode', name, { duration: 520, ...timing }, () => {
    const motion = (i: number) => {
      const x = i % columns;
      const y = Math.floor(i / columns);
      const angle = Math.atan2(y - (rows - 1) / 2, x - (columns - 1) / 2) + Math.sin(i * 7) * 0.18;
      const radius = distance ?? 48 + ((i * 17) % 31);
      const spin = (i % 2 ? -1 : 1) * (rotation ?? 42 + ((i * 31) % 80));
      return { dx: Math.cos(angle) * radius, dy: Math.sin(angle) * radius, spin };
    };
    const frames = sequence([1, 0]).map((opacity) => ({ opacity }));
    const length = rows * columns;
    if (length >= 400) {
      const tiles = Array.from({ length }, (_, i) => motion(i));
      return [
        {
          target: 'shell',
          frames,
          grid: { rows, columns, relative: distance === undefined, tiles },
        },
      ];
    }
    const fragments = Array.from({ length }, (_, i) => {
      const { dx, dy, spin } = motion(i);
      const x = i % columns;
      const y = Math.floor(i / columns);
      const frame = (progress: number, opacity: number) => ({
        clipPath: `inset(${y * height}% ${(columns - 1 - x) * width}% ${(rows - 1 - y) * height}% ${x * width}%)`,
        transformOrigin: `${(x + 0.5) * width}% ${(y + 0.5) * height}%`,
        transform: `translate(${dx * progress}${unit}, ${dy * progress}${unit}) rotate(${spin * progress}deg) scale(${1 - progress * 0.76})`,
        opacity,
      });
      // A midpoint would restart the easing halfway through each outward or return motion.
      const frames = [frame(0, 1), frame(1, 0)];
      return sequence(frames);
    });
    return [{ target: 'shell', frames, fragments }];
  });
}

export function explodeOnShowAnim(options: ExplodeOptions = {}) {
  return explode('show', options);
}
export function explodeOnHideAnim(options: ExplodeOptions = {}) {
  return explode('hide', options);
}
export function explodeOnAttentionAnim({ count = 1, ...timing }: ExplodeOnAttentionOptions = {}) {
  if (!Number.isInteger(count) || count < 1 || count > 100)
    throw new SplitInvalidOptionError('explode.count', count, 'inteiro entre 1 e 100');
  return explode('attention', timing, count);
}
export function explodeAnim({
  show,
  hide,
  attention,
}: ExplodeAnimOptions = {}): AnimationPhasesDescriptor {
  return {
    ...(show !== false && { show: explodeOnShowAnim(show) }),
    ...(attention && {
      attention: explodeOnAttentionAnim(attention === true ? undefined : attention),
    }),
    ...(hide !== false && { hide: explodeOnHideAnim(hide) }),
  };
}
