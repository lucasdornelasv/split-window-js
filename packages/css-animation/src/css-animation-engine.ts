import {
  SPLIT_ANIMATION_PRESETS,
  SplitAnimationEngine,
  SplitInvalidOptionError,
  SplitStyleStash,
  isBuiltInAnimationPreset,
  defaultEasing,
  easingToCss,
  reflow,
  resolveAnimationPlan,
  scaleTransformOrigin,
  slideTransform,
  transitionTimeMs,
  type AnimationDescriptor,
  type AnimationPlayer,
  type ResolvedAnimation,
  type SplitAnimationContext,
  type SplitEasingInput,
} from '@split-window/core';
import { playCssAnimation } from './css-animation-player.js';
import { SPLIT_CSS_ANIMATION_STYLES, SPLIT_CSS_ANIMATION_STYLE_ID } from './styles.js';

/** State classes (the `showing`/`show`/`hiding` of ng-bootstrap). */
export interface SplitCssAnimationClasses {
  /** Start state of a show, removed right after a reflow. */
  enterFrom: string;
  /** During a show. */
  showing: string;
  /** While open, after the show. */
  show: string;
  /** During a hide. */
  hiding: string;
}

export const SPLIT_CSS_ANIMATION_CLASSES: Readonly<SplitCssAnimationClasses> = Object.freeze({
  enterFrom: 'split-enter-from',
  showing: 'split-showing',
  show: 'split-show',
  hiding: 'split-hiding',
});

/**
 * A preset added to the engine (`addPreset`), picked by name in `animation.preset`,
 * `animation.show` or `animation.hide`, like the built-in ones. During a transition the
 * shell gets `data-split-animation="<name>"` and the state classes, so the look is CSS:
 *
 * ```css
 * [data-split-animation='pop']:is(.split-showing, .split-hiding) {
 *   transition: opacity var(--split-animation-duration) var(--split-animation-easing),
 *     transform var(--split-animation-duration) var(--split-animation-easing);
 * }
 * [data-split-animation='pop'].split-hiding {
 *   transition-timing-function: var(--split-animation-easing-hide);
 * }
 * [data-split-animation='pop']:is(.split-enter-from, .split-hiding) {
 *   opacity: 0;
 *   transform: scale(var(--pop-scale));
 * }
 * ```
 */
export interface CssSplitAnimationPreset {
  /** CSS of the preset, injected once per document when it is first used. */
  styles?: string;
  /** CSS variables set on the shell during the transition, fixed or from the context. */
  variables?:
    Record<string, string> | ((ctx: SplitAnimationContext<HTMLElement>) => Record<string, string>);
  /**
   * Animates the host size and the page padding with inline transitions, like `slide`.
   * Default: `false`: they change at once, at the start of a show and at the end of a hide.
   */
  sizes?: boolean;
}

export interface CssSplitAnimationEngineOptions {
  /** State classes. Custom names need your own CSS. */
  classes?: Partial<SplitCssAnimationClasses>;
  /** Injects the shared CSS defaults once per document. Default: `true`. */
  injectStyles?: boolean;
  /** Presets of this engine, by name. Same as calling `addPreset` for each one. */
  presets?: Record<string, CssSplitAnimationPreset>;
}

/** A property animated with an inline transition (host size, push padding). */
export interface SplitCssFlipTarget {
  element: HTMLElement;
  property: string;
  from: string;
  to: string;
}

/** Plays resolved tracks using CSS keyframes. Engine-local CSS presets remain supported. */
export class CssSplitAnimationEngine extends SplitAnimationEngine<HTMLElement> {
  private readonly waiting = new WeakMap<SplitAnimationContext<HTMLElement>, () => void>();
  private readonly stashes = new WeakMap<SplitAnimationContext<HTMLElement>, SplitStyleStash>();
  protected readonly classes: SplitCssAnimationClasses;
  protected readonly injectStyles: boolean;
  /** Presets added to this engine, by name. */
  protected readonly presets = new Map<string, CssSplitAnimationPreset>();

  constructor(options: CssSplitAnimationEngineOptions = {}) {
    super();
    this.classes = { ...SPLIT_CSS_ANIMATION_CLASSES, ...options.classes };
    this.injectStyles = options.injectStyles ?? true;
    for (const [name, preset] of Object.entries(options.presets ?? {})) {
      this.addPreset(name, preset);
    }
  }

  /**
   * Adds (or replaces) a preset, picked by its name in the animation options. The names
   * of the built-in presets are reserved.
   * @returns this engine, to chain calls.
   * @throws SplitInvalidOptionError for an invalid name or preset.
   */
  addPreset(name: string, preset: CssSplitAnimationPreset): this {
    checkPresetName(name);
    const fail = (key: string, value: unknown, expected: string): never => {
      throw new SplitInvalidOptionError(`presets.${name}${key}`, value, expected);
    };
    if (typeof preset !== 'object' || preset === null) fail('', preset, 'objeto de preset');
    const { styles, variables, sizes } = preset;
    if (styles !== undefined && typeof styles !== 'string') fail('.styles', styles, 'texto CSS');
    if (
      variables !== undefined &&
      typeof variables !== 'function' &&
      (typeof variables !== 'object' || variables === null)
    ) {
      fail('.variables', variables, 'objeto ou função');
    }
    if (sizes !== undefined && typeof sizes !== 'boolean') fail('.sizes', sizes, 'boolean');
    this.presets.set(name, preset);
    return this;
  }

  override play(plan: ResolvedAnimation<HTMLElement>): AnimationPlayer {
    return playCssAnimation(plan);
  }

  protected override createPlayer(
    ctx: SplitAnimationContext<HTMLElement>,
    descriptor?: AnimationDescriptor<HTMLElement>,
  ): AnimationPlayer {
    const doc = ctx.elements.shell.ownerDocument;
    if (this.injectStyles) injectStyles(doc);
    const legacyPreset = !descriptor && this.presets.get(ctx.options.preset);
    if (legacyPreset) {
      const dispose = () => this.cleanupLegacy(ctx);
      try {
        const finished = this.animateLegacy(ctx, legacyPreset);
        return { finished, cancel: dispose, dispose };
      } catch (error) {
        dispose();
        throw error;
      }
    }
    const duration = this.duration(ctx);
    const milliseconds = parseFloat(duration) * (duration.endsWith('ms') ? 1 : 1000);
    const easing = this.easing(ctx);
    const plan = resolveAnimationPlan(ctx, this.requireDescriptor(ctx, descriptor), {
      duration: Number.isFinite(milliseconds) ? milliseconds : 200,
      delay: ctx.options.delay ?? 0,
      easing,
    });
    const stash = new SplitStyleStash();
    const classes = this.classesFor(ctx);
    const elements = this.stateElements(ctx);
    let player: AnimationPlayer | undefined;
    try {
      this.prepare(ctx, stash);
      for (const element of elements) {
        if (ctx.phase === 'show') stash.addClass(element, classes.showing);
        if (ctx.phase === 'hide') {
          element.classList.remove(classes.show);
          stash.addClass(element, classes.hiding);
        }
        if (ctx.phase === 'attention') stash.addClass(element, 'split-attention');
      }
      player = this.play(plan);
      ctx.started();
    } catch (error) {
      player?.dispose();
      stash.restore();
      throw error;
    }
    const done = () => this.finish(ctx);
    const finish = player.finished ? player.finished.then(done) : done();
    return {
      finished: finish,
      cancel: () => player.cancel(),
      dispose: () => {
        try {
          player.dispose();
        } finally {
          stash.restore();
        }
      },
    };
  }

  private animateLegacy(
    ctx: SplitAnimationContext<HTMLElement>,
    preset: CssSplitAnimationPreset,
  ): Promise<void> | void {
    const { shell } = ctx.elements;
    if (preset.styles) injectPresetStyles(shell.ownerDocument, ctx.options.preset, preset.styles);
    const stash = new SplitStyleStash();
    this.stashes.set(ctx, stash);
    const classes = this.classesFor(ctx);
    const elements = this.stateElements(ctx);
    const flips = this.flipTargets(ctx);
    if (ctx.gesture && ctx.phase === 'hide') {
      const position = ({ x, y }: { x: number; y: number }) => `${x}px ${y}px`;
      flips.push({
        element: shell,
        property: 'translate',
        from: position(ctx.gesture.from),
        to: position(ctx.gesture.to),
      });
    }
    this.prepare(ctx, stash);
    if (ctx.elements.backdrop && ctx.phase !== 'attention') {
      stash.setAttribute(ctx.elements.backdrop, 'data-split-legacy-backdrop', '');
    }
    if (ctx.phase === 'attention') {
      stash.addClass(shell, 'split-attention');
      reflow(shell);
      ctx.started();
      return this.waitFor([shell], ctx) ?? undefined;
    }
    const transition = (property: string) =>
      `${property} ${this.duration(ctx)} ${this.easing(ctx)} ${ctx.options.delay ?? 0}ms`;

    if (ctx.phase === 'show') {
      for (const el of elements) el.classList.add(classes.enterFrom);
    }
    for (const f of flips) {
      stash.set(f.element, 'transition', 'none');
      stash.set(f.element, f.property, f.from);
    }
    reflow(shell);
    ctx.started();
    for (const el of elements) {
      if (ctx.phase === 'show') {
        el.classList.remove(classes.enterFrom);
        el.classList.add(classes.showing);
      } else {
        el.classList.remove(classes.show);
        el.classList.add(classes.hiding);
      }
    }
    const animatedProperties = new Map<HTMLElement, string[]>();
    for (const { element, property } of flips) {
      const properties = animatedProperties.get(element) ?? [];
      properties.push(property);
      animatedProperties.set(element, properties);
    }
    for (const [element, properties] of animatedProperties) {
      element.style.setProperty('transition', properties.map(transition).join(', '));
    }
    for (const f of flips) f.element.style.setProperty(f.property, f.to);

    const wait = this.waitFor([...elements, ...flips.map((f) => f.element)], ctx);
    if (!wait) return this.finish(ctx);
    return wait.then(() => this.finish(ctx));
  }

  private cleanupLegacy(ctx: SplitAnimationContext<HTMLElement>): void {
    this.waiting.get(ctx)?.();
    const classes = this.classesFor(ctx);
    for (const el of this.stateElements(ctx)) {
      el.classList.remove(classes.enterFrom, classes.showing, classes.hiding);
      if (ctx.phase === 'hide') el.classList.remove(classes.show);
    }
    this.stashes.get(ctx)?.restore();
    this.stashes.delete(ctx);
  }

  /** State classes for this transition. */
  protected classesFor(_ctx: SplitAnimationContext<HTMLElement>): SplitCssAnimationClasses {
    return this.classes;
  }

  /** Elements that receive the state classes. */
  protected stateElements(ctx: SplitAnimationContext<HTMLElement>): HTMLElement[] {
    const { shell, backdrop } = ctx.elements;
    return backdrop && ctx.phase !== 'attention' ? [shell, backdrop] : [shell];
  }

  /** Sets the preset attribute and the CSS variables the presets (and your CSS) read. */
  protected prepare(ctx: SplitAnimationContext<HTMLElement>, stash: SplitStyleStash): void {
    const { shell, backdrop } = ctx.elements;
    const { from, to, options, phase } = ctx;
    stash.setAttribute(shell, 'data-split-animation', options.preset);
    const fadeBackdrop =
      backdrop && phase !== 'attention' && options.preset !== 'none' ? backdrop : null;
    if (fadeBackdrop) stash.setAttribute(fadeBackdrop, 'data-split-animation', 'fade');
    stash.set(shell, '--split-slide', slideTransform(options.origin, options.distance));
    stash.set(shell, '--split-scale', `${options.scale}`);
    stash.set(shell, '--split-transform-origin', scaleTransformOrigin(options.origin));
    const preset = this.presets.get(options.preset);
    const variables =
      typeof preset?.variables === 'function' ? preset.variables(ctx) : preset?.variables;
    for (const [name, value] of Object.entries(variables ?? {})) stash.set(shell, name, value);
    const duration = this.duration(ctx);
    stash.set(shell, '--split-animation-duration', duration);
    if (options.delay !== undefined)
      stash.set(shell, '--split-animation-delay', `${options.delay}ms`);
    if (options.easing !== undefined) {
      const easing = this.translateEasing(options.easing, ctx);
      stash.set(shell, '--split-animation-easing', easing);
      stash.set(shell, '--split-animation-easing-hide', easing);
    }
    if (phase === 'attention') {
      stash.set(shell, '--split-attention-easing', this.easing(ctx));
    }
    if (fadeBackdrop) {
      stash.set(fadeBackdrop, '--split-animation-duration', duration);
      stash.set(
        fadeBackdrop,
        '--split-animation-delay',
        cssVar(shell, '--split-animation-delay') || '0ms',
      );
      const easing = this.easing(ctx);
      stash.set(fadeBackdrop, '--split-animation-easing', easing);
      stash.set(fadeBackdrop, '--split-animation-easing-hide', easing);
    }
    const offsetX = from.rect.x - to.rect.x;
    const offsetY = from.rect.y - to.rect.y;
    stash.set(shell, '--split-from-x', `${phase === 'show' ? offsetX : 0}px`);
    stash.set(shell, '--split-from-y', `${phase === 'show' ? offsetY : 0}px`);
    stash.set(shell, '--split-to-x', `${phase === 'hide' ? -offsetX : 0}px`);
    stash.set(shell, '--split-to-y', `${phase === 'hide' ? -offsetY : 0}px`);
  }

  /**
   * Whether the sizes that change with the layout (host size, push padding) are animated:
   * with `slide` and `collapse`, and with an added preset that sets `sizes`. Otherwise they
   * change at once: the open layout is applied at the start of a show and removed only
   * after a hide.
   */
  protected animatesSizes(ctx: SplitAnimationContext<HTMLElement>): boolean {
    const preset = this.presets.get(ctx.options.preset);
    return preset?.sizes === true;
  }

  /**
   * Translates an easing to CSS (`cubicBezier([0.2, 0, 0, 1])` → `cubic-bezier(0.2, 0, 0, 1)`,
   * springs to a sampled `linear()`). Override it to support easings of your own type.
   */
  protected translateEasing(
    easing: SplitEasingInput,
    _ctx: SplitAnimationContext<HTMLElement>,
  ): string {
    return easingToCss(easing);
  }

  /**
   * Layout properties animated with inline transitions for engine-local CSS presets.
   */
  protected flipTargets(ctx: SplitAnimationContext<HTMLElement>): SplitCssFlipTarget[] {
    if (ctx.phase === 'attention' || !this.animatesSizes(ctx)) return [];
    const targets: SplitCssFlipTarget[] = [];
    const { from, to, properties, elements } = ctx;
    if (properties.host && from.hostSize !== null && to.hostSize !== null) {
      targets.push({
        element: elements.host,
        property: properties.host,
        from: from.hostSize,
        to: to.hostSize,
      });
    }
    if (properties.push && elements.pushTarget && from.push !== null && to.push !== null) {
      targets.push({
        element: elements.pushTarget,
        property: properties.push,
        from: from.push,
        to: to.push,
      });
    }
    return targets;
  }

  /**
   * Waits for the transitions of the elements. Returns `null` when none has a duration, so
   * the transition ends synchronously.
   */
  protected waitFor(
    elements: HTMLElement[],
    ctx: SplitAnimationContext<HTMLElement>,
  ): Promise<void> | null {
    const timed = [...new Set(elements)]
      .map((el) => ({ el, ms: transitionTimeMs(el) }))
      .filter((t) => t.ms > 0);
    if (timed.length === 0) return null;
    return new Promise<void>((resolve) => {
      let pending = timed.length;
      const cleanups: (() => void)[] = [];
      const finishAll = () => {
        this.waiting.delete(ctx);
        cleanups.splice(0).forEach((fn) => fn());
        resolve();
      };
      for (const { el, ms } of timed) {
        let settled = false;
        const settle = () => {
          if (settled) return;
          settled = true;
          if (--pending === 0) finishAll();
        };
        const onEnd = (event: Event) => {
          if (event.target === el) settle();
        };
        el.addEventListener('transitionend', onEnd);
        el.addEventListener('animationend', onEnd);
        const timer = setTimeout(settle, ms + 50);
        cleanups.push(() => {
          clearTimeout(timer);
          el.removeEventListener('transitionend', onEnd);
          el.removeEventListener('animationend', onEnd);
        });
      }
      this.waiting.set(ctx, finishAll);
      ctx.signal.addEventListener('abort', finishAll, { once: true });
    });
  }

  /** Final classes of a completed transition. */
  protected finish(ctx: SplitAnimationContext<HTMLElement>): void {
    if (ctx.phase !== 'show' || ctx.signal.aborted) return;
    const classes = this.classesFor(ctx);
    for (const el of this.stateElements(ctx)) {
      el.classList.remove(classes.showing);
      el.classList.add(classes.show);
    }
  }

  /** Duration of the inline transitions. */
  protected duration(ctx: SplitAnimationContext<HTMLElement>): string {
    if (ctx.options.duration !== undefined) return `${ctx.options.duration}ms`;
    return cssVar(ctx.elements.shell, '--split-animation-duration') || '200ms';
  }

  /** Easing of the inline transitions: the option, the CSS variable of the phase, or the default. */
  protected easing(ctx: SplitAnimationContext<HTMLElement>): string {
    const variable =
      ctx.phase === 'attention'
        ? '--split-attention-easing'
        : ctx.phase === 'hide'
          ? '--split-animation-easing-hide'
          : '--split-animation-easing';
    if (ctx.options.easing !== undefined) return this.translateEasing(ctx.options.easing, ctx);
    return (
      cssVar(ctx.elements.shell, variable) || this.translateEasing(defaultEasing(ctx.phase), ctx)
    );
  }
}

function cssVar(el: HTMLElement, name: string): string {
  const view = el.ownerDocument.defaultView;
  return view ? view.getComputedStyle(el).getPropertyValue(name).trim() : '';
}

/** Adds the shared CSS defaults to a document, once. */
export function injectStyles(doc: Document): void {
  if (doc.getElementById(SPLIT_CSS_ANIMATION_STYLE_ID)) return;
  const style = doc.createElement('style');
  style.id = SPLIT_CSS_ANIMATION_STYLE_ID;
  style.textContent = SPLIT_CSS_ANIMATION_STYLES;
  doc.head.prepend(style);
}

/** Attribute that marks the `<style>` of an added preset with the preset name. */
export const SPLIT_CSS_PRESET_STYLE_ATTRIBUTE = 'data-split-css-preset';

/**
 * Adds the styles of an added preset to a document, once (updated when they change). They
 * go right after the other styles of the engine, at the start of `<head>`, so the app CSS
 * wins.
 */
export function injectPresetStyles(doc: Document, name: string, css: string): void {
  const engineStyles = [...doc.head.querySelectorAll<HTMLStyleElement>('style')].filter(
    (s) =>
      s.id === SPLIT_CSS_ANIMATION_STYLE_ID || s.hasAttribute(SPLIT_CSS_PRESET_STYLE_ATTRIBUTE),
  );
  const existing = engineStyles.find(
    (s) => s.getAttribute(SPLIT_CSS_PRESET_STYLE_ATTRIBUTE) === name,
  );
  if (existing) {
    if (existing.textContent !== css) existing.textContent = css;
    return;
  }
  const style = doc.createElement('style');
  style.setAttribute(SPLIT_CSS_PRESET_STYLE_ATTRIBUTE, name);
  style.textContent = css;
  const last = engineStyles[engineStyles.length - 1];
  if (last) last.after(style);
  else doc.head.prepend(style);
}

/** A preset name: not empty and not one of the built-in presets. */
function checkPresetName(name: string): void {
  if (typeof name !== 'string' || name.trim() === '' || isBuiltInAnimationPreset(name)) {
    throw new SplitInvalidOptionError(
      'presets',
      name,
      `nome não vazio, diferente dos presets prontos (${SPLIT_ANIMATION_PRESETS.join(', ')})`,
    );
  }
}
