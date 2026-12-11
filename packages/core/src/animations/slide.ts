import { slideTransform, type SplitAnimationOrigin } from '../animation/animation-engine.js';
import type {
  AnimationPhasesDescriptor,
  AnimationTimingOptions,
} from '../animation/animation-descriptor.js';
import { assertDistance, assertOrigin, phase, shell } from './common.js';
import type { SplitBodySide } from '../model/types.js';

interface SlideOptions extends AnimationTimingOptions {
  origin?: SplitAnimationOrigin;
  distance?: number | string;
}

export interface SlideOnShowOptions extends SlideOptions {
  animateLayout?: boolean;
}

export interface SlideOnHideOptions extends SlideOnShowOptions {
  continueGesture?: boolean;
}

export type SlideOnAttentionOptions = SlideOptions;
export interface SlideAnimOptions {
  show?: SlideOnShowOptions | false;
  hide?: SlideOnHideOptions | false;
  attention?: SlideOnAttentionOptions | true;
}

function offset(origin: SplitAnimationOrigin | undefined, distance: number | string) {
  assertOrigin('slide.origin', origin);
  assertDistance('slide.distance', distance);
  return (side: SplitBodySide) =>
    slideTransform(!origin || origin === 'center' ? side : origin, distance);
}

export function slideOnShowAnim({
  origin,
  distance = '100%',
  animateLayout = true,
  ...timing
}: SlideOnShowOptions = {}) {
  const closed = offset(origin, distance);
  return phase(
    'slide',
    'show',
    timing,
    ({ side }) => shell([{ transform: closed(side) }, { transform: 'none' }]),
    { animateLayout },
  );
}

export function slideOnHideAnim({
  origin,
  distance = '100%',
  animateLayout = true,
  continueGesture = true,
  ...timing
}: SlideOnHideOptions = {}) {
  const closed = offset(origin, distance);
  return phase(
    'slide',
    'hide',
    timing,
    ({ side, gesture }) => {
      if (continueGesture && gesture) {
        return shell(
          [gesture.from, gesture.to].map(({ x, y }) => ({
            transform: `translate(${x}px, ${y}px)`,
          })),
        );
      }
      return shell([{ transform: 'none' }, { transform: closed(side) }]);
    },
    { animateLayout, handlesGesture: true },
  );
}

export function slideOnAttentionAnim({
  origin,
  distance = '100%',
  ...timing
}: SlideOnAttentionOptions = {}) {
  const displaced = offset(origin, distance);
  return phase('slide', 'attention', timing, ({ side }) =>
    shell([{ transform: 'none' }, { transform: displaced(side) }, { transform: 'none' }]),
  );
}

export function slideAnim({
  show,
  hide,
  attention,
}: SlideAnimOptions = {}): AnimationPhasesDescriptor {
  return {
    ...(show !== false && { show: slideOnShowAnim(show) }),
    ...(hide !== false && { hide: slideOnHideAnim(hide) }),
    ...(attention && {
      attention: slideOnAttentionAnim(attention === true ? undefined : attention),
    }),
  };
}
