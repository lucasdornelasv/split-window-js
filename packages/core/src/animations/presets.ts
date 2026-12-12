import { collapseAnim, type CollapseAnimOptions } from './collapse.js';
import { explodeAnim, type ExplodeAnimOptions } from './explode.js';
import { fadeAnim, type FadeAnimOptions } from './fade.js';
import { noneAnim, type NoneAnimOptions } from './none.js';
import { pulseAnim, type PulseAnimOptions } from './pulse.js';
import { scaleAnim, type ScaleAnimOptions } from './scale.js';
import { slideAnim, type SlideAnimOptions } from './slide.js';

export interface AnimationPresetsOptions {
  slide?: SlideAnimOptions;
  fade?: FadeAnimOptions;
  scale?: ScaleAnimOptions;
  collapse?: CollapseAnimOptions;
  explode?: ExplodeAnimOptions;
  pulse?: PulseAnimOptions;
  none?: NoneAnimOptions;
}

/** Explicit catalog for the provider's `animations` option. Override any preset by phase. */
export function withPresets(options: AnimationPresetsOptions = {}) {
  return {
    slide: slideAnim(options.slide),
    fade: fadeAnim(options.fade),
    scale: scaleAnim(options.scale),
    collapse: collapseAnim(options.collapse),
    explode: explodeAnim(options.explode),
    pulse: pulseAnim(options.pulse),
    none: noneAnim(options.none),
  };
}
