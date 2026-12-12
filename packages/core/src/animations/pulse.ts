import { SplitInvalidOptionError } from '../errors/errors.js';
import type {
  AnimationPhasesDescriptor,
  AnimationTimingOptions,
} from '../animation/animation-descriptor.js';
import {
  scaleTransformOrigin,
  type SplitAnimationOrigin,
  type SplitAnimationPhase,
} from '../animation/animation-engine.js';
import { assertOrigin, assertRange, assertScale, phase, shell } from './common.js';

interface PulseOptions extends AnimationTimingOptions {
  origin?: SplitAnimationOrigin;
  fromScale?: number;
  peakScale?: number;
  /** Pulses within the total phase duration (1–100, default 1). */
  count?: number;
  peakAt?: number;
  toScale?: number;
}
export type PulseOnShowOptions = PulseOptions;
export type PulseOnHideOptions = PulseOptions;
export type PulseOnAttentionOptions = PulseOptions;
export interface PulseAnimOptions {
  show?: PulseOnShowOptions | false;
  hide?: PulseOnHideOptions | false;
  attention?: PulseOnAttentionOptions | true;
}

function pulsePhase<P extends SplitAnimationPhase>(
  name: P,
  {
    origin = 'center',
    fromScale = 1,
    toScale = 1,
    peakScale = 1.04,
    count = 1,
    peakAt = 0.5,
    ...timing
  }: PulseOptions,
) {
  assertOrigin('pulse.origin', origin);
  assertRange('pulse.peakAt', peakAt);
  if (!Number.isInteger(count) || count < 1 || count > 100)
    throw new SplitInvalidOptionError('pulse.count', count, 'inteiro entre 1 e 100');
  const scales = [fromScale, peakScale, toScale];
  scales.forEach((scale) => assertScale('pulse.factor', scale));
  const transformOrigin = scaleTransformOrigin(origin);
  const frame = (offset: number, scale: number) => ({
    offset,
    transform: `scale(${scale})`,
    transformOrigin,
  });
  return phase('pulse', name, timing, () => {
    const frames = [frame(0, fromScale)];
    for (let i = 0; i < count; i++) {
      frames.push(frame((i + peakAt) / count, peakScale), frame((i + 1) / count, toScale));
    }
    return shell(frames);
  });
}

export function pulseOnShowAnim(options: PulseOnShowOptions = {}) {
  return pulsePhase('show', options);
}
export function pulseOnHideAnim(options: PulseOnHideOptions = {}) {
  return pulsePhase('hide', options);
}
export function pulseOnAttentionAnim(options: PulseOnAttentionOptions = {}) {
  return pulsePhase('attention', options);
}

export function pulseAnim({
  show,
  hide,
  attention,
}: PulseAnimOptions = {}): AnimationPhasesDescriptor {
  return {
    ...(show !== false && { show: pulseOnShowAnim(show) }),
    ...(hide !== false && { hide: pulseOnHideAnim(hide) }),
    ...(attention && {
      attention: pulseOnAttentionAnim(attention === true ? undefined : attention),
    }),
  };
}
