import { SPLIT_DEFAULT_EASING, SPLIT_DEFAULT_HIDE_EASING, easingToCss } from '@split-window/core';

/**
 * Styles of the presets, injected once per document by `CssSplitAnimationEngine` (as the
 * first stylesheet of `<head>`, so the app CSS wins). Every value is a custom property.
 *
 * During a transition the engine sets on the shell `data-split-animation="<preset>"` (the
 * preset of that phase), `--split-slide` (the transform of `slide` out of view, from
 * `origin` and `distance`), `--split-scale` and `--split-transform-origin` (`scale`). Shows
 * use `--split-animation-easing` (decelerating) and hides `--split-animation-easing-hide`
 * (accelerating); the `easing` option sets both.
 */
export const SPLIT_CSS_ANIMATION_STYLES = `
:where(:root) {
  --split-animation-duration: 200ms;
  --split-animation-easing: ${easingToCss(SPLIT_DEFAULT_EASING)};
  --split-animation-easing-hide: ${easingToCss(SPLIT_DEFAULT_HIDE_EASING)};
  --split-animation-delay: 0ms;
}
:is([data-split-animation='slide'], [data-split-animation='scale']) { --split-animation-property: transform; }
[data-split-animation='fade'] { --split-animation-property: opacity; }
:is([data-split-animation='scale'], [data-split-animation='pulse']) {
  transform-origin: var(--split-transform-origin, center);
}
:is([data-split-animation='slide'], [data-split-animation='fade'], [data-split-animation='scale']).split-showing {
  transition: var(--split-animation-property) var(--split-animation-duration)
    var(--split-animation-easing) var(--split-animation-delay);
}
:is([data-split-animation='slide'], [data-split-animation='fade'], [data-split-animation='scale']).split-hiding {
  transition: var(--split-animation-property) var(--split-animation-duration)
    var(--split-animation-easing-hide) var(--split-animation-delay);
}
[data-split-animation='slide']:is(.split-enter-from, .split-hiding) { transform: var(--split-slide); }
[data-split-animation='scale']:is(.split-enter-from, .split-hiding) { transform: scale(var(--split-scale)); }
[data-split-animation='fade']:is(.split-enter-from, .split-hiding) { opacity: 0; }
[data-split-animation='pulse']:is(.split-showing, .split-hiding) {
  animation: split-container-pulse var(--split-animation-duration)
    var(--split-animation-easing) var(--split-animation-delay);
}
[data-split-animation='slide'].split-attention { --split-attention-name: split-attention-slide; }
[data-split-animation='scale'].split-attention { --split-attention-name: split-attention-scale; }
[data-split-animation='fade'].split-attention { --split-attention-name: split-attention-fade; }
[data-split-animation='collapse'].split-attention { --split-attention-name: split-attention-collapse; }
[data-split-animation='pulse'].split-attention { --split-attention-name: split-container-pulse; }
.split-attention:is([data-split-animation='slide'], [data-split-animation='scale'],
  [data-split-animation='fade'], [data-split-animation='collapse'], [data-split-animation='pulse']) {
  animation: var(--split-attention-name) var(--split-animation-duration)
    var(--split-attention-easing, ease-in-out) var(--split-animation-delay);
}
@keyframes split-attention-slide {
  0%, 100% { transform: none; }
  50% { transform: var(--split-slide); }
}
@keyframes split-attention-scale {
  0%, 100% { transform: none; }
  50% { transform: scale(var(--split-scale)); }
}
@keyframes split-attention-fade {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.55; }
}
@keyframes split-attention-collapse {
  0%, 100% { clip-path: inset(0px); }
  50% { clip-path: var(--split-attention-clip); }
}
@keyframes split-container-pulse {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.04); }
}
`;

/** `id` of the injected `<style>`. */
export const SPLIT_CSS_ANIMATION_STYLE_ID = 'split-css-animation-styles';
