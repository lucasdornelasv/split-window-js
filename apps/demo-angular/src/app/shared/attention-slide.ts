import {
  slideTransform,
  type AnimationDescriptor,
  type AnimationTimingOptions,
  type SplitAnimationOrigin,
} from '@split-window/core';

interface SlideComGiroOptions extends AnimationTimingOptions {
  origin?: SplitAnimationOrigin;
  distance?: string | number;
  rotation?: number;
}

export function slideComGiroOnAttentionAnim({
  origin,
  distance = '100%',
  rotation = 360,
  ...timing
}: SlideComGiroOptions = {}): AnimationDescriptor<'attention'> {
  return {
    phase: 'attention',
    name: 'slide-com-giro',
    timing,
    describe: ({ side }) => {
      const direction = !origin || origin === 'center' ? side : origin;
      const rest = `${slideTransform(direction, 0)} rotate(0deg)`;
      const out = `${slideTransform(direction, distance)} rotate(${rotation}deg)`;
      return [
        {
          target: 'shell',
          frames: [
            { offset: 0, transform: rest },
            { offset: 0.5, transform: out },
            { offset: 1, transform: rest },
          ],
        },
      ];
    },
  };
}
