import { SplitInvalidOptionError } from '../errors/errors.js';
import {
  validateAnimationTiming,
  type AnimationDescriptor,
  type AnimationKeyframe,
  type AnimationPhasesDescriptor,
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

/** Opacity at the endpoints of a phase. Defaults depend on the phase. */
export interface PhaseOpacityOptions {
  fromOpacity?: number;
  toOpacity?: number;
}

/** Opacity at the start, peak and end of an attention effect. */
export interface AttentionOpacityOptions extends PhaseOpacityOptions {
  returnOpacity?: number;
}

export function withOpacity<P extends SplitAnimationPhase>(
  name: string,
  motion: AnimationDescriptor<P>,
  {
    fromOpacity = motion.phase === 'show' ? 0 : 1,
    toOpacity = motion.phase === 'hide' ? 0 : motion.phase === 'attention' ? 0.8 : 1,
    returnOpacity,
  }: AttentionOpacityOptions,
): AnimationDescriptor<P> {
  const opacity = values(motion.phase, fromOpacity, toOpacity, returnOpacity);
  for (const value of opacity) assertRange(name + '.opacity', value);
  return {
    ...motion,
    name,
    describe: (context) =>
      motion.describe(context).map((track) => ({
        ...track,
        frames: track.frames.map((frame, index) => ({ ...frame, opacity: opacity[index] })),
      })),
  };
}

export function allPhases<S, H, A>(
  { show, hide, attention }: { show?: S | false; hide?: H | false; attention?: A | boolean },
  showFactory: (options?: S) => AnimationDescriptor<'show'>,
  hideFactory: (options?: H) => AnimationDescriptor<'hide'>,
  attentionFactory: (options?: A) => AnimationDescriptor<'attention'>,
): AnimationPhasesDescriptor {
  return {
    ...(show !== false && { show: showFactory(show) }),
    ...(hide !== false && { hide: hideFactory(hide) }),
    ...(attention !== false && {
      attention: attentionFactory(attention === true ? undefined : attention),
    }),
  };
}
