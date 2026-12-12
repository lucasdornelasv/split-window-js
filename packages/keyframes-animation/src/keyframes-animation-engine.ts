import {
  SplitAnimationEngine,
  SplitInvalidOptionError,
  defaultEasing,
  easingToCss,
  resolveAnimationPlan,
  playWithFragments,
  type AnimationDescriptor,
  type AnimationTrack,
  type AnimationPlayer,
  type ResolvedAnimation,
  type SplitAnimationContext,
  type SplitAnimationPhase,
  type SplitEasingInput,
} from '@split-window/core';

/** Keyframes, or a function that builds them from the context (frames, side, phase...). */
export type SplitKeyframesInput =
  Keyframe[] | ((ctx: SplitAnimationContext<HTMLElement>) => Keyframe[]);

/**
 * An engine-local preset added with `addPreset` and selected by name in `animation`.
 */
export interface KeyframesSplitAnimationPreset {
  /** Keyframes of the shell on show. Without it, those of `hide`, played backwards. */
  show?: SplitKeyframesInput;
  /** Keyframes of the shell on hide. Without it, those of `show`, played backwards. */
  hide?: SplitKeyframesInput;
  /** Keyframes of the shell when it requires attention. */
  attention?: SplitKeyframesInput;
  /**
   * Host size (custom `push`). Arrays play backwards on hide. Without it, the host size
   * animates only with `sizes`.
   */
  host?: SplitKeyframesInput;
  /**
   * Page padding (body `push`). Arrays play backwards on hide. Without it, the padding
   * animates only with `sizes`.
   */
  push?: SplitKeyframesInput;
  /**
   * Animates the host size and the page padding from the frames, like `slide`. Default:
   * `false`: they change at once, at the start of a show and at the end of a hide.
   */
  sizes?: boolean;
}

export interface KeyframesSplitAnimationEngineOptions {
  /** Presets of this engine, by name. Same as calling `addPreset` for each one. */
  presets?: Record<string, KeyframesSplitAnimationPreset>;
}

/** One element and the keyframes it plays. */
export interface SplitKeyframesTarget {
  element: Element;
  keyframes: Keyframe[];
}

const camel = (property: string) =>
  property.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());

/**
 * Plays resolved tracks through the Web Animations API. Engine-local presets added through
 * `addPreset` are adapted to the same track format.
 *
 * ```ts
 * new KeyframesSplitAnimationEngine().addPreset('pop', {
 *   show: [{ opacity: 0, transform: 'scale(.95)' }, { opacity: 1, transform: 'none' }],
 * });
 *
 * animation: 'pop', animationEngine: 'keyframes'
 * ```
 *
 * Extend it and override `play`, `timing` or `translateEasing` to customize execution.
 */
export class KeyframesSplitAnimationEngine extends SplitAnimationEngine<HTMLElement> {
  /** Presets added to this engine, by name. */
  protected readonly presets = new Map<string, KeyframesSplitAnimationPreset>();

  constructor(options: KeyframesSplitAnimationEngineOptions = {}) {
    super();
    for (const [name, preset] of Object.entries(options.presets ?? {})) {
      this.addPreset(name, preset);
    }
  }

  /**
   * Adds or replaces a preset, which can be selected by name with this engine.
   * @returns this engine, to chain calls.
   * @throws SplitInvalidOptionError for an invalid name or preset.
   */
  addPreset(name: string, preset: KeyframesSplitAnimationPreset): this {
    checkPresetName(name);
    const input = (key: keyof KeyframesSplitAnimationPreset) => {
      const value = preset?.[key];
      if (value !== undefined && !Array.isArray(value) && typeof value !== 'function') {
        throw new SplitInvalidOptionError(`presets.${name}.${key}`, value, 'keyframes ou função');
      }
    };
    if (typeof preset !== 'object' || preset === null) {
      throw new SplitInvalidOptionError(`presets.${name}`, preset, 'objeto de preset');
    }
    for (const key of ['show', 'hide', 'attention', 'host', 'push'] as const) input(key);
    if (preset.sizes !== undefined && typeof preset.sizes !== 'boolean') {
      throw new SplitInvalidOptionError(`presets.${name}.sizes`, preset.sizes, 'boolean');
    }
    this.presets.set(name, preset);
    return this;
  }

  override hasPreset(name: string, phase: SplitAnimationPhase): boolean {
    const preset = this.presets.get(name);
    return !!preset && (phase !== 'attention' || preset.attention !== undefined);
  }

  override play(plan: ResolvedAnimation<HTMLElement>): AnimationPlayer {
    return playWithFragments(
      plan,
      (element) => element.cloneNode(true) as HTMLElement,
      (element, copy) => element.after(copy),
      (plan) => this.playKeyframes(plan, true),
    );
  }

  private playKeyframes(
    { tracks, timing }: ResolvedAnimation<HTMLElement>,
    segmentEasing: boolean,
  ): AnimationPlayer {
    const animations: Animation[] = [];
    const completions: Promise<unknown>[] = [];
    const dispose = () => animations.splice(0).forEach((animation) => animation.cancel());
    const easing = easingToCss(timing.easing);
    try {
      for (const { element, frames } of tracks) {
        if (timing.duration + timing.delay <= 0 || !frames.length || !element.animate) continue;
        const perFrame =
          segmentEasing &&
          (frames.length > 2 || frames.some((frame) => frame.easing !== undefined));
        const keyframes = frames.map((frame) => {
          const native: Keyframe = Object.fromEntries(
            Object.entries(frame).map(([property, value]) => [
              property.startsWith('--') ? property : camel(property),
              value,
            ]),
          ) as Keyframe;
          if (perFrame) native.easing ??= easing;
          return native;
        });
        const animation = element.animate(keyframes, {
          duration: timing.duration,
          delay: timing.delay,
          easing: perFrame ? 'linear' : easing,
          fill: 'both',
        });
        animations.push(animation);
        completions.push(animation.finished.catch(() => undefined));
      }
    } catch (error) {
      dispose();
      throw error;
    }
    return {
      finished: completions.length ? Promise.all(completions).then(() => undefined) : undefined,
      cancel: dispose,
      dispose,
    };
  }

  protected override createPlayer(
    ctx: SplitAnimationContext<HTMLElement>,
    descriptor?: AnimationDescriptor<SplitAnimationPhase, HTMLElement>,
  ): AnimationPlayer {
    const preset = !descriptor && this.presets.get(ctx.options.preset);
    const resolved = this.requireDescriptor(
      ctx,
      descriptor ?? (preset ? this.legacyDescriptor(preset, ctx.phase) : undefined),
    );
    const timing = this.timing(ctx);
    const plan = resolveAnimationPlan(ctx, resolved, {
      duration: Number(timing.duration),
      delay: timing.delay ?? 0,
      easing: timing.easing ?? 'linear',
    });
    const player =
      preset && ctx.phase !== 'attention' ? this.playKeyframes(plan, false) : this.play(plan);
    ctx.started();
    return player;
  }

  /**
   * Translates an easing to the Web Animations API, which takes CSS easings
   * (`cubicBezier([0.2, 0, 0, 1])` → `cubic-bezier(0.2, 0, 0, 1)`, springs to a sampled
   * `linear()`). Override it to support easings of your own type.
   */
  protected translateEasing(
    easing: SplitEasingInput,
    _ctx: SplitAnimationContext<HTMLElement>,
  ): string {
    return easingToCss(easing);
  }

  /** Timing of every animation of the transition. */
  protected timing(ctx: SplitAnimationContext<HTMLElement>): KeyframeAnimationOptions {
    return {
      duration: ctx.options.duration ?? 200,
      easing: this.translateEasing(ctx.options.easing ?? defaultEasing(ctx.phase), ctx),
      delay: ctx.options.delay ?? 0,
      // Holds the end state until `cleanup`, which runs right before the final layout.
      fill: 'both',
    };
  }

  /** Adapts the original engine-local presets to the common descriptor contract. */
  private legacyDescriptor(
    preset: KeyframesSplitAnimationPreset,
    phase: SplitAnimationPhase,
  ): AnimationDescriptor<SplitAnimationPhase, HTMLElement> {
    const describe = (ctx: SplitAnimationContext<HTMLElement>): AnimationTrack[] => {
      if (ctx.phase === 'attention')
        return [{ target: 'shell', frames: this.read(preset.attention, ctx, false) ?? [] }];
      const primary = ctx.phase === 'show' ? preset.show : preset.hide;
      const fallback = ctx.phase === 'show' ? preset.hide : preset.show;
      const frames = primary
        ? this.read(primary, ctx, false)
        : [...(this.read(fallback, ctx, false) ?? [])].reverse();
      const tracks: AnimationTrack[] = [{ target: 'shell', frames: frames ?? [] }];
      const host = ctx.properties.host && this.read(preset.host, ctx, true);
      const push = ctx.properties.push && this.read(preset.push, ctx, true);
      if (host) tracks.push({ target: 'host', frames: host });
      if (push) tracks.push({ target: 'pushTarget', frames: push });
      return tracks;
    };
    return { phase, describe, animateLayout: preset.sizes };
  }

  private read(
    input: SplitKeyframesInput | undefined,
    ctx: SplitAnimationContext<HTMLElement>,
    reverseOnHide: boolean,
  ): Keyframe[] | null {
    if (!input) return null;
    if (typeof input === 'function') return input(ctx);
    return reverseOnHide && ctx.phase === 'hide' ? [...input].reverse() : input;
  }
}

/** Validates the name of an explicitly registered local preset. */
function checkPresetName(name: string): void {
  if (typeof name !== 'string' || name.trim() === '') {
    throw new SplitInvalidOptionError('presets', name, 'nome não vazio');
  }
}
