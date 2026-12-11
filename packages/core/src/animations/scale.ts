import type {
  AnimationPhasesDescriptor,
  AnimationTimingOptions,
} from '../animation/animation-descriptor.js';
import {
  scaleTransformOrigin,
  type SplitAnimationOrigin,
  type SplitAnimationPhase,
} from '../animation/animation-engine.js';
import { assertOrigin, assertScale, phase, shell, values } from './common.js';

interface ScaleOptions extends AnimationTimingOptions {
  origin?: SplitAnimationOrigin;
  from?: number;
  to?: number;
}

export type ScaleOnShowOptions = ScaleOptions;
export type ScaleOnHideOptions = ScaleOptions;
export interface ScaleOnAttentionOptions extends ScaleOptions {
  returnTo?: number;
}
export interface ScaleAnimOptions {
  show?: ScaleOnShowOptions | false;
  hide?: ScaleOnHideOptions | false;
  attention?: ScaleOnAttentionOptions | true;
}

function scalePhase<P extends SplitAnimationPhase>(
  name: P,
  {
    from,
    to,
    returnTo,
    origin = 'center',
    ...timing
  }: ScaleOnAttentionOptions & { from: number; to: number },
) {
  assertOrigin('scale.origin', origin);
  const transformOrigin = scaleTransformOrigin(origin);
  const scales = values(name, from, to, returnTo);
  scales.forEach((scale) => assertScale('scale.factor', scale));
  return phase('scale', name, timing, () =>
    shell(
      scales.map((scale) => ({
        transform: scale === 1 ? 'none' : `scale(${scale})`,
        transformOrigin,
      })),
    ),
  );
}

export function scaleOnShowAnim({ from = 0.9, to = 1, ...options }: ScaleOnShowOptions = {}) {
  return scalePhase('show', { from, to, ...options });
}

export function scaleOnHideAnim({ from = 1, to = 0.9, ...options }: ScaleOnHideOptions = {}) {
  return scalePhase('hide', { from, to, ...options });
}

export function scaleOnAttentionAnim({
  from = 1,
  to = 0.9,
  ...options
}: ScaleOnAttentionOptions = {}) {
  return scalePhase('attention', { from, to, ...options });
}

export function scaleAnim({
  show,
  hide,
  attention,
}: ScaleAnimOptions = {}): AnimationPhasesDescriptor {
  return {
    ...(show !== false && { show: scaleOnShowAnim(show) }),
    ...(hide !== false && { hide: scaleOnHideAnim(hide) }),
    ...(attention && {
      attention: scaleOnAttentionAnim(attention === true ? undefined : attention),
    }),
  };
}
