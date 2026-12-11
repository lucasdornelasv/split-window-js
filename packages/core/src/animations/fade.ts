import type {
  AnimationPhasesDescriptor,
  AnimationTimingOptions,
} from '../animation/animation-descriptor.js';
import type { SplitAnimationPhase } from '../animation/animation-engine.js';
import { assertRange, phase, shell, values } from './common.js';

interface FadeOptions extends AnimationTimingOptions {
  from?: number;
  to?: number;
}

export type FadeOnShowOptions = FadeOptions;
export type FadeOnHideOptions = FadeOptions;
export interface FadeOnAttentionOptions extends FadeOptions {
  returnTo?: number;
}

export interface FadeAnimOptions {
  show?: FadeOnShowOptions | false;
  hide?: FadeOnHideOptions | false;
  attention?: FadeOnAttentionOptions | true;
}

function fadePhase<P extends SplitAnimationPhase>(
  name: P,
  { from, to, returnTo, ...timing }: FadeOnAttentionOptions & { from: number; to: number },
) {
  const opacity = values(name, from, to, returnTo);
  opacity.forEach((value) => assertRange('fade.opacity', value));
  return phase('fade', name, timing, () => shell(opacity.map((opacity) => ({ opacity }))));
}

export function fadeOnShowAnim({ from = 0, to = 1, ...options }: FadeOnShowOptions = {}) {
  return fadePhase('show', { from, to, ...options });
}

export function fadeOnHideAnim({ from = 1, to = 0, ...options }: FadeOnHideOptions = {}) {
  return fadePhase('hide', { from, to, ...options });
}

export function fadeOnAttentionAnim({
  from = 1,
  to = 0.55,
  ...options
}: FadeOnAttentionOptions = {}) {
  return fadePhase('attention', { from, to, ...options });
}

export function fadeAnim({
  show,
  hide,
  attention,
}: FadeAnimOptions = {}): AnimationPhasesDescriptor {
  return {
    ...(show !== false && { show: fadeOnShowAnim(show) }),
    ...(hide !== false && { hide: fadeOnHideAnim(hide) }),
    ...(attention && {
      attention: fadeOnAttentionAnim(attention === true ? undefined : attention),
    }),
  };
}
