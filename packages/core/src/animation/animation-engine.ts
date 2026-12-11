import {
  validateAnimationDefinition,
  type AnimationDefinition,
  resolveAnimationPlan,
  type AnimationDescriptor,
  type AnimationPlayer,
  type ResolvedAnimation,
} from './animation-descriptor.js';
import { SplitInvalidOptionError } from '../errors/errors.js';
import type {
  ContainerState,
  SplitBodySide,
  SplitContainerLayout,
  SplitRect,
} from '../model/types.js';
import { SPLIT_EASINGS, type SplitEasing, type SplitEasingInput } from './easing.js';

/** The part of `AbortSignal` the engines use. A DOM `AbortSignal` satisfies it. */
export interface SplitAbortSignal {
  readonly aborted: boolean;
  addEventListener(type: 'abort', listener: () => void, options?: { once?: boolean }): void;
}

/**
 * Elements of a container that a mode or an animation can touch.
 * @typeParam TElement - the element type of the adapter (`HTMLElement` in Angular).
 */
export interface SplitContainerElements<TElement = unknown> {
  /** The shell (tab strip + content). */
  readonly shell: TElement;
  /** The app host of a custom container, or the fixed host of a body container. */
  readonly host: TElement;
  /** Visible backdrop, supplied during opening and closing. */
  readonly backdrop: TElement | null;
  /** Element pushed by a body container in the `push` layout. */
  readonly pushTarget: TElement | null;
}

/** State of the container at one end of a transition. */
export interface SplitAnimationFrame {
  /** Rectangle of the shell, in viewport coordinates. */
  readonly rect: SplitRect;
  readonly opacity: number;
  /** Size of the host on the side axis (custom containers in `push`), as a CSS length. */
  readonly hostSize: string | null;
  /** Value of the push property on the push target (body containers in `push`). */
  readonly push: string | null;
}

/** CSS properties that change between the frames, when the layout has them. */
export interface SplitAnimationProperties {
  /** `width` or `height` of the host (custom containers in `push`). */
  readonly host: 'width' | 'height' | null;
  /** `padding-<side>` of the push target (body containers in `push`). */
  readonly push: string | null;
}

/** Runtime phase of a container animation. */
export type SplitAnimationPhase = 'show' | 'hide' | 'attention';

/** Name of an explicitly registered animation or engine-local preset. */
export type SplitAnimationPreset = string;

/** A side of the container, or `center` (`scale` only). */
export type SplitAnimationOrigin = SplitBodySide | 'center';

/** Options of one phase after merging the layers and filling the defaults. */
export interface SplitAnimationSettings {
  readonly preset: SplitAnimationPreset;
  /** In ms. Without a value, each engine uses its own default. */
  readonly duration?: number;
  /** Without a value: `defaultEasing(phase)`. */
  readonly easing?: SplitEasingInput;
  /** In ms. */
  readonly delay?: number;
  /** Resolved: a side for `slide`, a side or `center` for `scale`. */
  readonly origin: SplitAnimationOrigin;
  readonly distance: number | string;
  readonly scale: number;
  readonly respectReducedMotion: boolean;
}

/**
 * The measured context given to a descriptor or a legacy animation engine. On show and
 * hide the open layout is still applied while the animation runs.
 */
export interface SplitAnimationContext<TElement = unknown> {
  readonly phase: SplitAnimationPhase;
  readonly container: ContainerState<TElement>;
  readonly layout: SplitContainerLayout;
  readonly side: SplitBodySide;
  /** Panel size on the side axis, when the layout has one. */
  readonly size: string | null;
  readonly elements: SplitContainerElements<TElement>;
  readonly from: SplitAnimationFrame;
  readonly to: SplitAnimationFrame;
  readonly properties: SplitAnimationProperties;
  /** Continuation of an outward drag into the Panel's hide transition. */
  readonly gesture?: { from: { x: number; y: number }; to: { x: number; y: number } };
  /** Effective timing and identifiers for the engine and its local presets. */
  readonly options: SplitAnimationSettings;
  /** The user asked the system for reduced motion. */
  readonly reducedMotion: boolean;
  /** Aborted when another transition interrupts this one: stop and resolve. */
  readonly signal: SplitAbortSignal;
  /** Tells the adapter that elements started moving. */
  started(): void;
  /** Optional progress report, from 0 to 1. */
  progress(value: number): void;
}

/**
 * Base class of every animation engine. Extend it, or one of the engines of
 * `@split-window/css-animation` and `@split-window/keyframes-animation`.
 */
export abstract class SplitAnimationEngine<TElement = unknown> {
  private readonly directPlayers = new WeakMap<SplitAnimationContext<TElement>, AnimationPlayer>();

  /** Plays an already resolved animation. Override this in descriptor-based engines. */
  play(_plan: ResolvedAnimation<TElement>): AnimationPlayer {
    throw new SplitInvalidOptionError('animation.engine', this, 'motor que implemente play()');
  }

  /** Adapts legacy animate/cleanup engines and starts descriptor-based engines. */
  start(
    context: SplitAnimationContext<TElement>,
    descriptor?: AnimationDescriptor<SplitAnimationPhase, TElement>,
  ): AnimationPlayer {
    const current = this.withTiming(context, descriptor);
    if (this.hasNativeMotion()) {
      const finished = this.animate(current, descriptor);
      return { finished, cancel() {}, dispose: () => this.cleanup(current) };
    }
    return this.createPlayer(current, descriptor);
  }

  /** Starts a single animation when used directly, outside a Panel transition. */
  animate(
    context: SplitAnimationContext<TElement>,
    descriptor?: AnimationDescriptor<SplitAnimationPhase, TElement>,
  ): Promise<void> | void {
    const player = this.createPlayer(this.withTiming(context, descriptor), descriptor);
    this.directPlayers.set(context, player);
    context.signal.addEventListener('abort', () => player.cancel(), { once: true });
    return player.finished;
  }

  /** Releases resources after a direct call to animate. Legacy engines can override it. */
  cleanup(context: SplitAnimationContext<TElement>): void {
    const player = this.directPlayers.get(context);
    this.directPlayers.delete(context);
    player?.dispose();
  }

  protected createPlayer(
    context: SplitAnimationContext<TElement>,
    descriptor?: AnimationDescriptor<SplitAnimationPhase, TElement>,
  ): AnimationPlayer {
    const plan = resolveAnimationPlan(context, this.requireDescriptor(context, descriptor));
    const player = this.play(plan);
    context.started();
    return player;
  }

  private withTiming(
    context: SplitAnimationContext<TElement>,
    descriptor: AnimationDescriptor<SplitAnimationPhase, TElement> | undefined,
  ): SplitAnimationContext<TElement> {
    return descriptor?.timing
      ? {
          ...context,
          options: {
            ...context.options,
            ...descriptor.timing,
            respectReducedMotion:
              descriptor.timing.respectReducedMotion ?? context.options.respectReducedMotion,
          },
        }
      : context;
  }

  /** Whether this engine implements motion directly from the measured context. */
  hasNativeMotion(): boolean {
    return this.animate !== SplitAnimationEngine.prototype.animate;
  }

  /** Whether the engine provides motion for an explicitly registered local preset. */
  hasPreset(_name: string, _phase: SplitAnimationPhase): boolean {
    return false;
  }

  protected requireDescriptor(
    context: SplitAnimationContext<TElement>,
    descriptor?: AnimationDescriptor<SplitAnimationPhase, TElement>,
  ): AnimationDescriptor<SplitAnimationPhase, TElement> {
    if (!descriptor) {
      throw new SplitInvalidOptionError(
        'animation.preset',
        context.options.preset,
        'animação registrada',
      );
    }
    return descriptor;
  }
}

/**
 * Default engine, used when no engine is registered, when `'none'` is chosen and with
 * reduced motion. Nothing moves, but the transition goes through every step synchronously:
 * `started()`, `progress(1)` and the end, so the adapter emits the same events.
 */
export class NoopSplitAnimationEngine<TElement = unknown> extends SplitAnimationEngine<TElement> {
  override start(context: SplitAnimationContext<TElement>): AnimationPlayer {
    this.animate(context);
    return { finished: undefined, cancel() {}, dispose() {} };
  }

  override animate(ctx: SplitAnimationContext<TElement>): void {
    ctx.started();
    ctx.progress(1);
  }
}

/** A function used as an animation engine. */
export type SplitAnimationFn<TElement = unknown> = {
  animate(ctx: SplitAnimationContext<TElement>): Promise<void> | void;
}['animate'];

/** Wraps a function as an engine. */
export class FunctionSplitAnimationEngine<
  TElement = unknown,
> extends SplitAnimationEngine<TElement> {
  constructor(private readonly fn: SplitAnimationFn<TElement>) {
    super();
  }

  override animate(ctx: SplitAnimationContext<TElement>): Promise<void> | void {
    return this.fn(ctx);
  }
}

/** A class of engine. Adapters may create it with their dependency injection. */
export type SplitAnimationEngineClass<TElement = unknown> = new (
  ...args: any[]
) => SplitAnimationEngine<TElement>;

/**
 * What `animationEngine` accepts: the name of a registered engine, `'none'` (the noop
 * engine), an instance, a class or a function. Without a value: the first registered engine,
 * or the noop engine when none is registered.
 */
export type SplitAnimationEngineInput<TElement = unknown> =
  | 'none'
  | (string & {})
  | SplitAnimationEngine<TElement>
  | SplitAnimationEngineClass<TElement>
  | SplitAnimationFn<TElement>;

/** A registered name, a phase or set of phases, or false to turn off animation. */
export type SplitAnimationInput<TElement = unknown> =
  false | string | AnimationDefinition<TElement>;

/** Easing of a show when nothing else is configured (decelerates: fast start, soft landing). */
export const SPLIT_DEFAULT_EASING: SplitEasing = SPLIT_EASINGS.decelerate;

/**
 * Easing of a hide when nothing else is configured (accelerates). A decelerating curve on a
 * hide makes the panel look gone long before the transition ends, so what follows it (the
 * page growing back in `push`) looks late.
 */
export const SPLIT_DEFAULT_HIDE_EASING: SplitEasing = SPLIT_EASINGS.accelerate;

/** Default easing of a phase. Attention eases into and out of each leg of the movement. */
export function defaultEasing(phase: SplitAnimationPhase): SplitEasing {
  if (phase === 'attention') return SPLIT_EASINGS.easeInOut;
  return phase === 'hide' ? SPLIT_DEFAULT_HIDE_EASING : SPLIT_DEFAULT_EASING;
}

/** Default of `scale`. */
export const SPLIT_DEFAULT_ANIMATION_SCALE = 0.9;
/** Default of `distance`. */
export const SPLIT_DEFAULT_ANIMATION_DISTANCE = '100%';

/** Whether a value is an engine instance (duck typed, so it works across bundles). */
export function isAnimationEngine<TElement = any>(
  value: unknown,
): value is SplitAnimationEngine<TElement> {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { animate?: unknown }).animate === 'function'
  );
}

/** Whether a function is an engine class (its prototype has `animate`). */
export function isAnimationEngineClass(value: unknown): value is SplitAnimationEngineClass<any> {
  return (
    typeof value === 'function' &&
    typeof (value as { prototype?: { animate?: unknown } }).prototype?.animate === 'function'
  );
}

/** Negates a CSS length: `40px` → `-40px`, `100%` → `-100%`, `2rem + 1px` → `calc(-1 * (...))`. */
function negate(length: string): string {
  const value = length.trim();
  if (/^-?\d*\.?\d+[a-z%]*$/i.test(value)) {
    return value.startsWith('-') ? value.slice(1) : `-${value}`;
  }
  return `calc(-1 * (${value}))`;
}

/**
 * Transform of a `slide` out of view: moved by `distance` toward `origin`.
 * `slideTransform('right', '100%')` → `translateX(100%)`; `('top', 40)` → `translateY(-40px)`.
 */
export function slideTransform(origin: SplitAnimationOrigin, distance: number | string): string {
  const length = typeof distance === 'number' ? `${distance}px` : distance;
  switch (origin) {
    case 'left':
      return `translateX(${negate(length)})`;
    case 'right':
      return `translateX(${length})`;
    case 'top':
      return `translateY(${negate(length)})`;
    case 'bottom':
      return `translateY(${length})`;
    default:
      return 'none';
  }
}

/** How the panel of a `collapse` is revealed: a property of the shell, from `closed` to `open`. */
export interface SplitCollapseReveal {
  readonly property: 'clip-path' | 'transform';
  /** Value with the panel hidden (start of a show, end of a hide). */
  readonly closed: string;
  /** Value with the panel fully shown. */
  readonly open: string;
}

const OPPOSITE: Record<SplitBodySide, SplitBodySide> = {
  left: 'right',
  right: 'left',
  top: 'bottom',
  bottom: 'top',
};

/**
 * Reveal of a `collapse`, like a curtain: the panel stays still in its final place and shows
 * from the chosen edge. The opening and closing of a custom `push` follow the host edge.
 * Attention clips part of the shell while the layout stays open.
 */
export function collapseReveal(ctx: {
  options: { preset: SplitAnimationPreset; origin?: SplitAnimationOrigin };
  phase?: SplitAnimationPhase;
  layout: SplitContainerLayout;
  side: SplitBodySide;
  properties: SplitAnimationProperties;
}): SplitCollapseReveal | null {
  return ctx.options.preset === 'collapse' ? collapseFrames(ctx) : null;
}

/** Geometry of a collapse, for portable descriptors. */
export function collapseFrames(ctx: {
  options: { origin?: SplitAnimationOrigin };
  phase?: SplitAnimationPhase;
  layout: SplitContainerLayout;
  side: SplitBodySide;
  properties: SplitAnimationProperties;
}): SplitCollapseReveal {
  const { origin } = ctx.options;
  const edge = origin && origin !== 'center' ? origin : ctx.side;
  const attention = ctx.phase === 'attention';
  if (!attention && ctx.layout === 'push' && ctx.properties.host !== null) {
    return {
      property: 'transform',
      closed: slideTransform(OPPOSITE[ctx.side], '100%'),
      open: 'none',
    };
  }
  // inset(top right bottom left): the edge on the content side starts fully inset.
  const inset = attention ? '30%' : '100%';
  const closed: Record<SplitBodySide, string> = {
    right: `inset(0px 0px 0px ${inset})`,
    left: `inset(0px ${inset} 0px 0px)`,
    top: `inset(0px 0px ${inset} 0px)`,
    bottom: `inset(${inset} 0px 0px 0px)`,
  };
  return { property: 'clip-path', closed: closed[edge], open: 'inset(0px 0px 0px 0px)' };
}

/** `transform-origin` of a `scale`: `left` → `left center`, `center` → `center`. */
export function scaleTransformOrigin(origin: SplitAnimationOrigin): string {
  switch (origin) {
    case 'left':
    case 'right':
      return `${origin} center`;
    case 'top':
    case 'bottom':
      return `center ${origin}`;
    default:
      return 'center';
  }
}

/** Checks the container animation input before it reaches a transition. */
export function validateAnimation(option: string, value: unknown): void {
  if (value === undefined || value === false) return;
  if (typeof value === 'string') {
    if (!value.trim()) throw new SplitInvalidOptionError(option, value, 'nome não vazio');
    return;
  }
  validateAnimationDefinition(option, value);
}

export function validateAnimationEngine(option: string, value: unknown): void {
  if (value === undefined || typeof value === 'function' || isAnimationEngine(value)) return;
  if (typeof value !== 'string' || !value.trim())
    throw new SplitInvalidOptionError(option, value, 'nome de motor, instância, classe ou função');
}

/** Name of the noop engine, always available. */
export const SPLIT_NOOP_ANIMATION_ENGINE = 'none';

/**
 * Named animation engines, in registration order. A container picks one by name (or gives
 * an engine directly); without a choice, the first registered engine is used, and the noop
 * engine only when nothing is registered or `'none'` is chosen.
 */
export class SplitAnimationEngineRegistry<TElement = unknown> {
  private readonly entries = new Map<
    string,
    SplitAnimationEngine<TElement> | SplitAnimationEngineClass<TElement>
  >();
  private readonly instances = new Map<unknown, SplitAnimationEngine<TElement>>();
  private noopEngine: NoopSplitAnimationEngine<TElement> | null = null;

  /** The noop engine, created on first use. */
  private get noop(): NoopSplitAnimationEngine<TElement> {
    return (this.noopEngine ??= new NoopSplitAnimationEngine<TElement>());
  }

  /**
   * @param instantiate - creates engine classes (adapters pass their dependency injection).
   */
  constructor(
    private readonly instantiate: (
      type: SplitAnimationEngineClass<TElement>,
    ) => SplitAnimationEngine<TElement> = (type) => new type(),
  ) {}

  /** Registers an engine (instance or class) under a name. A name registered again is replaced in place. */
  register(
    name: string,
    engine: SplitAnimationEngine<TElement> | SplitAnimationEngineClass<TElement>,
  ): void {
    if (typeof name !== 'string' || name.trim() === '' || name === SPLIT_NOOP_ANIMATION_ENGINE) {
      throw new SplitInvalidOptionError(
        'animationEngines',
        name,
        `nome não vazio, diferente de '${SPLIT_NOOP_ANIMATION_ENGINE}'`,
      );
    }
    if (!isAnimationEngine<TElement>(engine) && !isAnimationEngineClass(engine)) {
      throw new SplitInvalidOptionError(
        `animationEngines.${name}`,
        engine,
        'motor ou classe de motor',
      );
    }
    this.entries.set(name, engine);
  }

  has(name: string): boolean {
    return name === SPLIT_NOOP_ANIMATION_ENGINE || this.entries.has(name);
  }

  /** Registered names, in order (without `'none'`). */
  names(): string[] {
    return [...this.entries.keys()];
  }

  /** Engine of a name, or `undefined`. */
  get(name: string): SplitAnimationEngine<TElement> | undefined {
    if (name === SPLIT_NOOP_ANIMATION_ENGINE) return this.noop;
    const entry = this.entries.get(name);
    return entry === undefined ? undefined : this.create(entry);
  }

  /**
   * Resolves an engine input. Without a value: the first registered engine, or the noop
   * engine when nothing is registered. Unknown names throw `SplitInvalidOptionError`.
   */
  resolve(input?: SplitAnimationEngineInput<TElement>): SplitAnimationEngine<TElement> {
    if (input === undefined) {
      const first = this.entries.values().next();
      return first.done ? this.noop : this.create(first.value);
    }
    if (typeof input === 'string') {
      const engine = this.get(input);
      if (!engine) {
        throw new SplitInvalidOptionError(
          'animation.engine',
          input,
          [SPLIT_NOOP_ANIMATION_ENGINE, ...this.names()].join(' | '),
        );
      }
      return engine;
    }
    if (isAnimationEngine<TElement>(input)) return input;
    if (isAnimationEngineClass(input)) return this.create(input);
    if (typeof input === 'function') {
      let wrapped = this.instances.get(input);
      if (!wrapped) {
        wrapped = new FunctionSplitAnimationEngine(input as SplitAnimationFn<TElement>);
        this.instances.set(input, wrapped);
      }
      return wrapped;
    }
    throw new SplitInvalidOptionError('animation.engine', input, 'nome, motor, classe ou função');
  }

  private create(
    entry: SplitAnimationEngine<TElement> | SplitAnimationEngineClass<TElement>,
  ): SplitAnimationEngine<TElement> {
    if (isAnimationEngine<TElement>(entry)) return entry;
    let instance = this.instances.get(entry);
    if (!instance) {
      instance = this.instantiate(entry);
      this.instances.set(entry, instance);
    }
    return instance;
  }
}
