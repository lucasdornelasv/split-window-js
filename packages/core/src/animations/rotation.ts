import type { AnimationTimingOptions } from '../animation/animation-descriptor.js';
import {
  scaleTransformOrigin,
  type SplitAnimationOrigin,
  type SplitAnimationPhase,
} from '../animation/animation-engine.js';
import { SplitInvalidOptionError } from '../errors/errors.js';
import { assertOrigin } from './common.js';
import { assertFinite, endpoints } from './shell-preset.js';

/** Angles are in degrees. The return angle and count apply to attention. */
export interface RotationOptions extends AnimationTimingOptions {
  origin?: SplitAnimationOrigin;
  fromAngle?: number;
  toAngle?: number;
  returnAngle?: number;
  /** Number of alternating excursions, from 1 to 100. */
  count?: number;
}

export function rotationFrames(
  kind: SplitAnimationPhase,
  name: string,
  transitionAngle: number,
  { fromAngle, toAngle, returnAngle, origin = 'center', count = 1 }: RotationOptions,
  transform: (angle: number) => string,
) {
  assertOrigin(name + '.origin', origin);
  if (!Number.isInteger(count) || count < 1 || count > 100)
    throw new SplitInvalidOptionError(name + '.count', count, 'inteiro de 1 a 100');
  const transformOrigin = scaleTransformOrigin(origin);
  const angles = endpoints(
    kind,
    0,
    kind === 'attention' ? transitionAngle / 2 : transitionAngle,
    fromAngle,
    toAngle,
    returnAngle,
  );
  if (kind === 'attention' && count > 1) {
    const [from, peak, end] = angles;
    for (let index = 1; index < count; index++)
      angles.push(from + (peak - from) * (-1) ** index, end);
  }
  angles.forEach((angle) => assertFinite(name + '.angle', angle));
  return angles.map((angle) => ({ transform: transform(angle), transformOrigin }));
}
