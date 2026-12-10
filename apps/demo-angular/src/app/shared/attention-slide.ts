import { slideTransform, type AnimationDescriptor } from '@split-window/angular';

/** One descriptor shared by the CSS and Keyframes engines. */
export const SLIDE_COM_GIRO: AnimationDescriptor<HTMLElement> = {
  attention: ({ options, side }) => {
    const origin = options.origin === 'center' ? side : options.origin;
    const rest = `${slideTransform(origin, 0)} rotate(0deg)`;
    const out = `${slideTransform(origin, options.distance)} rotate(360deg)`;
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
