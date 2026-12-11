import { SplitInvalidOptionError } from '../errors/errors.js';
import {
  validateAnimationTiming,
  type AnimationDescriptor,
  type AnimationKeyframe,
  type AnimationTimingOptions,
  type AnimationTrack,
} from '../animation/animation-descriptor.js';
import type { SplitAnimationOrigin, SplitAnimationPhase } from '../animation/animation-engine.js';

export function phase<P extends SplitAnimationPhase>(
  name: string,
  phase: P,
  timing: AnimationTimingOptions,
  describe: AnimationDescriptor<P>['describe'],
  flags?: Pick<AnimationDescriptor, 'animateLayout' | 'handlesGesture'>,
): AnimationDescriptor<P> {
  validateAnimationTiming(name + '.' + phase, timing);
  return { name, phase, timing, describe, ...flags };
}

export function shell(frames: readonly AnimationKeyframe[]): readonly AnimationTrack[] {
  return [{ target: 'shell', frames }];
}

export function values(phase: SplitAnimationPhase, from: number, to: number, returnTo = from) {
  return phase === 'attention' ? [from, to, returnTo] : [from, to];
}

export function assertRange(option: string, value: number): void {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1)
    throw new SplitInvalidOptionError(option, value, 'número entre 0 e 1');
}

export function assertScale(option: string, value: number): void {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0)
    throw new SplitInvalidOptionError(option, value, 'número > 0');
}

export function assertOrigin(option: string, value: SplitAnimationOrigin | undefined): void {
  if (value !== undefined && !['left', 'right', 'top', 'bottom', 'center'].includes(value))
    throw new SplitInvalidOptionError(option, value, 'left | right | top | bottom | center');
}

export function assertDistance(option: string, value: number | string): void {
  if (
    !(typeof value === 'number' && Number.isFinite(value) && value >= 0) &&
    !(typeof value === 'string' && value.trim())
  )
    throw new SplitInvalidOptionError(option, value, 'número >= 0 (px) ou comprimento CSS');
}
