import { SplitInvalidOptionError } from '../errors/errors.js';
import type {
  AnimationTimingOptions,
  AnimationPhasesDescriptor,
} from '../animation/animation-descriptor.js';
import { phase } from './common.js';

export interface ExplodeOnAttentionOptions extends AnimationTimingOptions {
  /** Complete explosion and reconstruction cycles within the total duration. */
  count?: number;
}

export interface ExplodeAnimOptions {
  attention?: ExplodeOnAttentionOptions | true;
  show?: AnimationTimingOptions | false;
  hide?: AnimationTimingOptions | false;
}

function explode<P extends 'show' | 'hide' | 'attention'>(
  name: P,
  timing: AnimationTimingOptions,
  count = 1,
) {
  function sequence<T>(outward: T[]): T[] {
    if (name === 'show') return outward.reverse();
    if (name === 'hide') return outward;
    const cycle = [...outward.slice(1), ...outward.slice(0, -1).reverse()];
    return [outward[0], ...Array.from({ length: count }, () => cycle).flat()];
  }
  return phase('explode', name, { duration: 520, ...timing }, () => {
    const fragments = Array.from({ length: 16 }, (_, i) => {
      const x = i % 4;
      const y = Math.floor(i / 4);
      const angle = Math.atan2(y - 1.5, x - 1.5) + Math.sin(i * 7) * 0.18;
      const radius = 48 + ((i * 17) % 31);
      const spin = (i % 2 ? -1 : 1) * (42 + ((i * 31) % 80));
      const frame = (progress: number, opacity: number) => ({
        clipPath: `inset(${y * 25}% ${(3 - x) * 25}% ${(3 - y) * 25}% ${x * 25}%)`,
        transformOrigin: `${(x + 0.5) * 25}% ${(y + 0.5) * 25}%`,
        transform: `translate(${Math.cos(angle) * radius * progress}%, ${Math.sin(angle) * radius * progress}%) rotate(${spin * progress}deg) scale(${1 - progress * 0.76})`,
        opacity,
      });
      const frames = [frame(0, 1), frame(0.45, 0.9), frame(1, 0)];
      return sequence(frames);
    });
    const opacity = sequence([1, 0]);
    return [{ target: 'shell', frames: opacity.map((opacity) => ({ opacity })), fragments }];
  });
}

export function explodeOnShowAnim(options: AnimationTimingOptions = {}) {
  return explode('show', options);
}
export function explodeOnHideAnim(options: AnimationTimingOptions = {}) {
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
