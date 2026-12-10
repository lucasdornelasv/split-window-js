import { SPLIT_DEFAULT_EASING, SPLIT_DEFAULT_HIDE_EASING, easingToCss } from '@split-window/core';

/** Defaults for CSS timing and the backdrop of engine-local CSS presets. */
export const SPLIT_CSS_ANIMATION_STYLES = `
:where(:root) {
  --split-animation-duration: 200ms;
  --split-animation-easing: ${easingToCss(SPLIT_DEFAULT_EASING)};
  --split-animation-easing-hide: ${easingToCss(SPLIT_DEFAULT_HIDE_EASING)};
  --split-animation-delay: 0ms;
}
/* Engine-local CSS presets still use the state classes and timing variables. */
[data-split-legacy-backdrop].split-enter-from,
[data-split-legacy-backdrop].split-hiding { opacity: 0; }
[data-split-legacy-backdrop].split-showing {
  transition: opacity var(--split-animation-duration)
    var(--split-animation-easing) var(--split-animation-delay);
}
[data-split-legacy-backdrop].split-hiding {
  transition: opacity var(--split-animation-duration)
    var(--split-animation-easing-hide) var(--split-animation-delay);
}
`;

/** `id` of the injected `<style>`. */
export const SPLIT_CSS_ANIMATION_STYLE_ID = 'split-css-animation-styles';
