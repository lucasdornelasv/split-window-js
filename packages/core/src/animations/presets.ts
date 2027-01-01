import { collapseAnim, type CollapseAnimOptions } from './collapse.js';
import { explodeAnim, type ExplodeAnimOptions } from './explode.js';
import { fadeAnim, type FadeAnimOptions } from './fade.js';
import { noneAnim, type NoneAnimOptions } from './none.js';
import { pulseAnim, type PulseAnimOptions } from './pulse.js';
import { scaleAnim, type ScaleAnimOptions } from './scale.js';
import { slideAnim, type SlideAnimOptions } from './slide.js';

import { shakeAnim, type ShakeAnimOptions } from './shake.js';
import { slideFadeAnim, type SlideFadeAnimOptions } from './slide-fade.js';
import { scaleFadeAnim, type ScaleFadeAnimOptions } from './scale-fade.js';

import { tiltAnim, type TiltAnimOptions } from './tilt.js';
import { flipAnim, type FlipAnimOptions } from './flip.js';
import { irisAnim, type IrisAnimOptions } from './iris.js';
import { blurFadeAnim, type BlurFadeAnimOptions } from './blur-fade.js';
import { liftAnim, type LiftAnimOptions } from './lift.js';
import { stretchAnim, type StretchAnimOptions } from './stretch.js';
import { outlinePulseAnim, type OutlinePulseAnimOptions } from './outline-pulse.js';
import { highlightSweepAnim, type HighlightSweepAnimOptions } from './highlight-sweep.js';

export interface AnimationPresetsOptions {
  tilt?: TiltAnimOptions;
  flip?: FlipAnimOptions;
  iris?: IrisAnimOptions;
  blurFade?: BlurFadeAnimOptions;
  lift?: LiftAnimOptions;
  stretch?: StretchAnimOptions;
  outlinePulse?: OutlinePulseAnimOptions;
  highlightSweep?: HighlightSweepAnimOptions;
  shake?: ShakeAnimOptions;
  slideFade?: SlideFadeAnimOptions;
  scaleFade?: ScaleFadeAnimOptions;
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
    tilt: tiltAnim(options.tilt),
    flip: flipAnim(options.flip),
    iris: irisAnim(options.iris),
    blurFade: blurFadeAnim(options.blurFade),
    lift: liftAnim(options.lift),
    stretch: stretchAnim(options.stretch),
    outlinePulse: outlinePulseAnim(options.outlinePulse),
    highlightSweep: highlightSweepAnim(options.highlightSweep),
    none: noneAnim(options.none),
    shake: shakeAnim(options.shake),
    slideFade: slideFadeAnim(options.slideFade),
    scaleFade: scaleFadeAnim(options.scaleFade),
  };
}
