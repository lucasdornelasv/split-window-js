import type {
  AnimationKeyframe,
  AnimationTimingOptions,
} from '../animation/animation-descriptor.js';
import { type SplitAnimationPhase } from '../animation/animation-engine.js';
import { SplitInvalidOptionError } from '../errors/errors.js';
import { allPhases, phase, shell, values } from './common.js';

/** Options for presets whose tracks only animate the panel shell. */
export type ShellPresetOptions<T> = {
  show?: T | false;
  hide?: T | false;
  attention?: T | boolean;
};

/** Builds reusable tracks and keeps visual options separate from timing. */
export function shellPreset<T extends AnimationTimingOptions>(
  name: string,
  framesFor: (kind: SplitAnimationPhase, options: Partial<T>) => readonly AnimationKeyframe[],
) {
  const makePhase = <P extends SplitAnimationPhase>(kind: P, options: Partial<T> = {}) => {
    const { duration, delay, easing, respectReducedMotion } = options;
    const frames = framesFor(kind, options);
    return phase(name, kind, { duration, delay, easing, respectReducedMotion }, () =>
      shell(frames),
    );
  };
  const show = (options?: T) => makePhase('show', options);
  const hide = (options?: T) => makePhase('hide', options);
  const attention = (options?: T) => makePhase('attention', options);
  return {
    show,
    hide,
    attention,
    animation: (options: ShellPresetOptions<T> = {}) => allPhases(options, show, hide, attention),
  };
}

export function endpoints(
  kind: SplitAnimationPhase,
  resting: number,
  displaced: number,
  from?: number,
  to?: number,
  returnTo?: number,
) {
  return values(
    kind,
    from ?? (kind === 'show' ? displaced : resting),
    to ?? (kind === 'show' ? resting : displaced),
    returnTo,
  );
}

export function assertFinite(option: string, value: number): void {
  if (!Number.isFinite(value)) throw new SplitInvalidOptionError(option, value, 'número finito');
}

export function assertNonNegative(option: string, value: number): void {
  assertFinite(option, value);
  if (value < 0) throw new SplitInvalidOptionError(option, value, 'número >= 0');
}

export function assertText(option: string, value: string): void {
  if (typeof value !== 'string' || !value.trim())
    throw new SplitInvalidOptionError(option, value, 'texto CSS não vazio');
}
