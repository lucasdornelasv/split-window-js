import { SplitInvalidOptionError } from '../errors/errors.js';
import {
  defaultEasing,
  type SplitAnimationContext,
  type SplitAnimationPhase,
  type SplitContainerElements,
} from './animation-engine.js';
import { isEasing, type SplitEasingInput } from './easing.js';

/** A keyframe with CSS properties in camelCase or dash-case and an optional offset from 0 to 1. */
export interface AnimationKeyframe {
  readonly offset?: number | null;
  /** Timing curve from this frame to the next. */
  readonly easing?: string;
  readonly [property: string]: string | number | null | undefined;
}

export interface FragmentGrid {
  rows: number;
  columns: number;
  relative: boolean;
  tiles: readonly { dx: number; dy: number; spin: number }[];
}

export interface AnimationTrack {
  readonly grid?: FragmentGrid;
  /** Optional shell copies. Engines without fragment support use the ordinary frames. */
  readonly fragments?: readonly (readonly AnimationKeyframe[])[];
  /** The backdrop has a shared fade, applied automatically on show and hide. */
  readonly target: Exclude<keyof SplitContainerElements, 'backdrop'>;
  readonly frames: readonly AnimationKeyframe[];
}

export interface AnimationTimingOptions {
  readonly duration?: number;
  readonly delay?: number;
  readonly easing?: SplitEasingInput;
  readonly respectReducedMotion?: boolean;
}

export const ANIMATION_PHASES = ['show', 'hide', 'attention'] as const;

/** A single animation phase, including the settings used to play its tracks. */
export interface AnimationDescriptor<
  TPhase extends SplitAnimationPhase = SplitAnimationPhase,
  TElement = unknown,
> {
  readonly phase: TPhase;
  /** Identifies the effect in the animation context. */
  readonly name?: string;
  readonly timing?: AnimationTimingOptions;
  describe(context: SplitAnimationContext<TElement>): readonly AnimationTrack[];
  readonly animateLayout?: boolean;
  readonly handlesGesture?: boolean;
}

/** Independent phase descriptors. An omitted phase finishes immediately. */
export type AnimationPhasesDescriptor<TElement = unknown> = {
  readonly [Phase in SplitAnimationPhase]?: AnimationDescriptor<Phase, TElement>;
};

export type AnimationDefinition<TElement = unknown> =
  AnimationDescriptor<SplitAnimationPhase, TElement> | AnimationPhasesDescriptor<TElement>;

export function animationPhase<TElement>(
  definition: AnimationDefinition<TElement> | undefined,
  phase: SplitAnimationPhase,
): AnimationDescriptor<SplitAnimationPhase, TElement> | undefined {
  if (!definition) return undefined;
  return 'phase' in definition
    ? definition.phase === phase
      ? definition
      : undefined
    : definition[phase];
}

/** One execution, owned by the transition that started it. */
export interface AnimationPlayer {
  /** An empty or instantaneous animation can finish synchronously. */
  readonly finished: Promise<void> | void;
  /** Stops playback and settles finished. */
  cancel(): void;
  /** Releases temporary styles and other resources. Safe to call after cancellation. */
  dispose(): void;
}

export interface AnimationTiming {
  readonly duration: number;
  readonly easing: SplitEasingInput;
  readonly delay: number;
}

/** The targets and motion prepared for an engine. No preset lookup is needed to play it. */
export interface ResolvedAnimation<TElement = unknown> {
  readonly timing: AnimationTiming;
  readonly grid?: FragmentGrid;
  readonly fragments?: { source: TElement; pieces: NonNullable<AnimationTrack['fragments']> };
  readonly tracks: readonly {
    readonly element: TElement;
    readonly frames: readonly AnimationKeyframe[];
  }[];
}

/** Named descriptions shared by all animation engines. Starts empty. */
export class SplitAnimationDescriptorRegistry<TElement = unknown> {
  private readonly descriptors = new Map<string, AnimationDefinition<TElement>>();

  register(name: string, descriptor: AnimationDefinition<TElement>): void {
    if (typeof name !== 'string' || !name.trim()) {
      throw new SplitInvalidOptionError('animations', name, 'nome não vazio');
    }
    validateAnimationDefinition(`animations.${name}`, descriptor);
    this.descriptors.set(name, descriptor);
  }

  get(name: string): AnimationDefinition<TElement> | undefined {
    return this.descriptors.get(name);
  }
}

export function validateAnimationTiming(option: string, timing: AnimationTimingOptions): void {
  if (!timing || typeof timing !== 'object' || Array.isArray(timing))
    throw new SplitInvalidOptionError(option, timing, 'objeto de timing');
  for (const key of ['duration', 'delay'] as const) {
    const value = timing[key];
    if (value !== undefined && (typeof value !== 'number' || !Number.isFinite(value) || value < 0))
      throw new SplitInvalidOptionError(`${option}.${key}`, value, 'número >= 0 (ms)');
  }
  const { easing, respectReducedMotion } = timing;
  if (easing !== undefined && !(typeof easing === 'string' && easing.trim()) && !isEasing(easing))
    throw new SplitInvalidOptionError(`${option}.easing`, easing, 'easing ou texto CSS');
  if (respectReducedMotion !== undefined && typeof respectReducedMotion !== 'boolean')
    throw new SplitInvalidOptionError(
      `${option}.respectReducedMotion`,
      respectReducedMotion,
      'boolean',
    );
}

function validatePhase(option: string, value: unknown, phase?: SplitAnimationPhase): void {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    throw new SplitInvalidOptionError(option, value, 'descriptor de fase');
  const descriptor = value as AnimationDescriptor;
  if (!ANIMATION_PHASES.includes(descriptor.phase) || (phase && descriptor.phase !== phase))
    throw new SplitInvalidOptionError(
      `${option}.phase`,
      descriptor.phase,
      phase ?? 'show | hide | attention',
    );
  if (typeof descriptor.describe !== 'function')
    throw new SplitInvalidOptionError(`${option}.describe`, descriptor.describe, 'função');
  if (descriptor.timing !== undefined)
    validateAnimationTiming(`${option}.timing`, descriptor.timing);
  for (const key of ['animateLayout', 'handlesGesture'] as const) {
    const flag = descriptor[key];
    if (flag !== undefined && typeof flag !== 'boolean')
      throw new SplitInvalidOptionError(`${option}.${key}`, flag, 'boolean');
  }
}

export function validateAnimationDefinition(option: string, value: unknown): void {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    throw new SplitInvalidOptionError(option, value, 'descriptor de animação');
  if ('phase' in value) {
    validatePhase(option, value);
    return;
  }
  for (const [key, descriptor] of Object.entries(value)) {
    if (!ANIMATION_PHASES.includes(key as SplitAnimationPhase))
      throw new SplitInvalidOptionError(`${option}.${key}`, descriptor, 'show | hide | attention');
    if (descriptor !== undefined)
      validatePhase(`${option}.${key}`, descriptor, key as SplitAnimationPhase);
  }
}

export function animationFrameOffsets(frames: readonly AnimationKeyframe[]): number[] {
  const offsets = frames.map(
    ({ offset }, index) =>
      offset ?? (index === frames.length - 1 ? 1 : index === 0 ? 0 : undefined),
  );
  let start = 0;
  for (let end = 1; end < offsets.length; end++) {
    const offset = offsets[end];
    if (offset === undefined) continue;
    const first = offsets[start]!;
    for (let index = start + 1; index < end; index++) {
      offsets[index] = first + ((offset - first) * (index - start)) / (end - start);
    }
    start = end;
  }
  return offsets as number[];
}

function gestureFrames(
  frames: readonly AnimationKeyframe[],
  gesture: NonNullable<SplitAnimationContext['gesture']>,
): readonly AnimationKeyframe[] {
  const source = frames.length < 2 ? [frames[0] ?? {}, frames[0] ?? {}] : frames;
  const offsets = animationFrameOffsets(source);
  return source.map((frame, index) => {
    const fraction = offsets[index];
    const x = gesture.from.x + (gesture.to.x - gesture.from.x) * fraction;
    const y = gesture.from.y + (gesture.to.y - gesture.from.y) * fraction;
    return { ...frame, translate: `${x}px ${y}px` };
  });
}

export function animationTiming(
  context: SplitAnimationContext,
  timing?: AnimationTimingOptions,
): AnimationTiming {
  return {
    duration: timing?.duration ?? context.options.duration ?? 200,
    delay: timing?.delay ?? context.options.delay ?? 0,
    easing: timing?.easing ?? context.options.easing ?? defaultEasing(context.phase),
  };
}

/** Resolves a descriptor against the measured Panel and adds coordinated layout and backdrop motion. */
export function resolveAnimationPlan<TElement>(
  context: SplitAnimationContext<TElement>,
  descriptor: AnimationDescriptor<SplitAnimationPhase, TElement>,
  timing: AnimationTiming = animationTiming(context, descriptor.timing),
): ResolvedAnimation<TElement> {
  const { phase, elements, from, to, properties, gesture } = context;
  if (descriptor.phase !== phase || timing.duration + timing.delay === 0)
    return { timing, tracks: [] };

  const tracks = [...descriptor.describe(context)];
  const output: { element: TElement; frames: readonly AnimationKeyframe[] }[] = [];
  const add = (element: TElement | null, frames: readonly AnimationKeyframe[]) => {
    if (element !== null && frames.length) output.push({ element, frames });
  };
  const addLayout = (
    target: 'host' | 'pushTarget',
    property: string | null,
    start: string | null,
    end: string | null,
  ) => {
    if (
      property &&
      start !== null &&
      end !== null &&
      !tracks.some((track) => track.target === target)
    ) {
      add(elements[target], [{ [property]: start }, { [property]: end }]);
    }
  };

  const continuation = phase === 'hide' && !descriptor.handlesGesture ? gesture : undefined;
  for (const { target, frames } of tracks) {
    if (target === 'shell')
      add(elements.shell, continuation ? gestureFrames(frames, continuation) : frames);
    else if (phase !== 'attention') add(elements[target], frames);
  }
  if (continuation && !tracks.some(({ target }) => target === 'shell'))
    add(elements.shell, gestureFrames([], continuation));
  if (phase !== 'attention') {
    if (descriptor.animateLayout) {
      addLayout('host', properties.host, from.hostSize, to.hostSize);
      addLayout('pushTarget', properties.push, from.push, to.push);
    }
    const opacity = phase === 'show' ? [0, 1] : [1, 0];

    add(
      elements.backdrop,
      opacity.map((value) => ({ opacity: value })),
    );
  }
  const grid = tracks.find((track) => track.target === 'shell' && track.grid)?.grid;
  if (grid && !continuation && elements.shell)
    return { timing, tracks: output, grid, fragments: { source: elements.shell, pieces: [] } };
  const pieces = tracks.find((track) => track.target === 'shell' && track.fragments)?.fragments;
  if (pieces && !continuation && elements.shell)
    return { timing, tracks: output, fragments: { source: elements.shell, pieces } };
  return { timing, tracks: output };
}
