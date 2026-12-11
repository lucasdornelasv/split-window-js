import type { CssSplitAnimationPreset } from '@split-window/css-animation';
import {
  scaleTransformOrigin,
  type AnimationDescriptor,
  type AnimationTimingOptions,
  type SplitAnimationOrigin,
  type SplitAnimationPhase,
} from '@split-window/core';
import type { KeyframesSplitAnimationPreset } from '@split-window/keyframes-animation';

/*
 * The "pop" preset of the demo, added to both engines in app.config.ts: the panel grows
 * from a little smaller while it fades in, and goes back the same way.
 */

/** For the CSS engine: the look is CSS, keyed by data-split-animation="pop". */
export const POP_CSS_PRESET: CssSplitAnimationPreset = {
  variables: { '--pop-scale': '0.92' },
  styles: `
[data-split-animation='pop'] { transform-origin: var(--split-transform-origin, center); }
[data-split-animation='pop']:is(.split-showing, .split-hiding) {
  transition-property: opacity, transform;
  transition-duration: var(--split-animation-duration);
  transition-timing-function: var(--split-animation-easing);
  transition-delay: var(--split-animation-delay);
}
[data-split-animation='pop'].split-hiding {
  transition-timing-function: var(--split-animation-easing-hide);
}
[data-split-animation='pop']:is(.split-enter-from, .split-hiding) {
  opacity: 0;
  transform: scale(var(--pop-scale));
}
[data-split-animation='pop'].split-attention {
  animation: split-demo-pop-attention var(--split-animation-duration)
    var(--split-attention-easing, ease-in-out) var(--split-animation-delay);
}
@keyframes split-demo-pop-attention {
  0%, 100% { opacity: 1; transform: none; }
  50% { opacity: 0.55; transform: scale(var(--pop-scale)); }
}`,
};

/** For the keyframes engine: the same look as keyframes (the hide plays them backwards). */
export const POP_KEYFRAMES_PRESET: KeyframesSplitAnimationPreset = {
  show: ({ options }) => {
    const transformOrigin = scaleTransformOrigin(options.origin);
    return [
      { opacity: 0, transform: 'scale(0.92)', transformOrigin },
      { opacity: 1, transform: 'none', transformOrigin },
    ];
  },
  attention: ({ options }) => {
    const transformOrigin = scaleTransformOrigin(options.origin);
    const open = { opacity: 1, transform: 'none', transformOrigin };
    return [open, { opacity: 0.55, transform: 'scale(0.92)', transformOrigin }, open];
  },
};

/** Portable equivalent for the Playground's per-phase controls. */
export function popPhaseAnim<P extends SplitAnimationPhase>(
  phase: P,
  { origin = 'center', ...timing }: AnimationTimingOptions & { origin?: SplitAnimationOrigin } = {},
): AnimationDescriptor<P> {
  const transformOrigin = scaleTransformOrigin(origin);
  const open = { opacity: 1, transform: 'none', transformOrigin };
  const closed = { opacity: 0, transform: 'scale(0.92)', transformOrigin };
  return {
    phase,
    name: 'pop',
    timing,
    describe: () => [
      {
        target: 'shell',
        frames:
          phase === 'show'
            ? [closed, open]
            : phase === 'hide'
              ? [open, closed]
              : [open, { ...closed, opacity: 0.55 }, open],
      },
    ],
  };
}
