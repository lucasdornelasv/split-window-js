import { SplitInvalidOptionError } from '../errors/errors.js';
import {
  collapseFrames,
  defaultEasing,
  isBuiltInAnimationPreset,
  scaleTransformOrigin,
  slideTransform,
  type SplitAnimationContext,
  type SplitAnimationPhase,
  type SplitContainerElements,
} from './animation-engine.js';
import type { SplitEasingInput } from './easing.js';

/** A keyframe with CSS properties in camelCase or dash-case and an optional offset from 0 to 1. */
export interface AnimationKeyframe {
  readonly offset?: number | null;
  /** Timing curve from this frame to the next. */
  readonly easing?: string;
  readonly [property: string]: string | number | null | undefined;
}

export interface AnimationTrack {
  /** The backdrop has a shared fade, applied automatically on show and hide. */
  readonly target: Exclude<keyof SplitContainerElements, 'backdrop'>;
  readonly frames: readonly AnimationKeyframe[];
}

type DescribePhase<TElement> = (
  context: SplitAnimationContext<TElement>,
) => readonly AnimationTrack[];

/** Reusable definition of the motion. An omitted phase produces no animation. */
export interface AnimationDescriptor<TElement = unknown> {
  readonly show?: DescribePhase<TElement>;
  readonly hide?: DescribePhase<TElement>;
  readonly attention?: DescribePhase<TElement>;
  /** Include the host size and page padding in the transition when the layout changes them. */
  readonly animateLayout?: boolean;
  /** The hide descriptor already incorporates the released drag position. */
  readonly handlesGesture?: boolean;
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
  readonly tracks: readonly {
    readonly element: TElement;
    readonly frames: readonly AnimationKeyframe[];
  }[];
}

/** Named descriptors shared by all animation engines in an application. */
export class SplitAnimationDescriptorRegistry<TElement = unknown> {
  private readonly descriptors = new Map<string, AnimationDescriptor<TElement>>();

  register(name: string, descriptor: AnimationDescriptor<TElement>): void {
    if (typeof name !== 'string' || !name.trim() || isBuiltInAnimationPreset(name)) {
      throw new SplitInvalidOptionError(
        'animations',
        name,
        'nome não vazio de uma animação customizada',
      );
    }
    if (!descriptor || typeof descriptor !== 'object' || Array.isArray(descriptor)) {
      throw new SplitInvalidOptionError(`animations.${name}`, descriptor, 'descriptor de animação');
    }
    for (const phase of ['show', 'hide', 'attention'] as const) {
      if (descriptor[phase] !== undefined && typeof descriptor[phase] !== 'function') {
        throw new SplitInvalidOptionError(
          `animations.${name}.${phase}`,
          descriptor[phase],
          'função',
        );
      }
    }
    this.descriptors.set(name, descriptor);
  }

  get(name: string): AnimationDescriptor<TElement> | undefined {
    return this.descriptors.get(name);
  }
}

function shell(frames: readonly AnimationKeyframe[]): readonly AnimationTrack[] {
  return [{ target: 'shell', frames }];
}

function between(
  phase: SplitAnimationPhase,
  closed: AnimationKeyframe,
  open: AnimationKeyframe,
): readonly AnimationTrack[] {
  if (phase === 'attention') return shell([open, closed, open]);
  return shell(phase === 'show' ? [closed, open] : [open, closed]);
}

function effects<TElement>(phase: DescribePhase<TElement>): AnimationDescriptor<TElement> {
  return { show: phase, hide: phase, attention: phase };
}

const BUILT_INS = {
  slide: {
    ...effects((ctx) => {
      if (ctx.phase === 'hide' && ctx.gesture) {
        const transform = ({ x, y }: { x: number; y: number }) => `translate(${x}px, ${y}px)`;
        return shell([
          { transform: transform(ctx.gesture.from) },
          { transform: transform(ctx.gesture.to) },
        ]);
      }
      return between(
        ctx.phase,
        { transform: slideTransform(ctx.options.origin, ctx.options.distance) },
        { transform: 'none' },
      );
    }),
    animateLayout: true,
    handlesGesture: true,
  },
  fade: effects((ctx) =>
    between(ctx.phase, { opacity: ctx.phase === 'attention' ? 0.55 : 0 }, { opacity: 1 }),
  ),
  scale: effects((ctx) => {
    const transformOrigin = scaleTransformOrigin(ctx.options.origin);
    return between(
      ctx.phase,
      { transform: `scale(${ctx.options.scale})`, transformOrigin },
      { transform: 'none', transformOrigin },
    );
  }),
  collapse: {
    ...effects((ctx) => {
      const reveal = collapseFrames(ctx);
      return between(
        ctx.phase,
        { [reveal.property]: reveal.closed },
        { [reveal.property]: reveal.open },
      );
    }),
    animateLayout: true,
  },
  pulse: effects((ctx) => {
    const transformOrigin = scaleTransformOrigin(ctx.options.origin);
    return shell([1, 1.04, 1].map((scale) => ({ transform: `scale(${scale})`, transformOrigin })));
  }),
  none: {},
} satisfies Record<string, AnimationDescriptor>;

export function builtInAnimation(name: string): AnimationDescriptor | undefined {
  return isBuiltInAnimationPreset(name) ? BUILT_INS[name] : undefined;
}

/** Fills unspecified offsets between the nearest explicit frames, as Web Animations does. */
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

export function animationTiming(context: SplitAnimationContext): AnimationTiming {
  return {
    duration: context.options.duration ?? 200,
    delay: context.options.delay ?? 0,
    easing: context.options.easing ?? defaultEasing(context.phase),
  };
}

/** Resolves a descriptor against the measured Panel and adds coordinated layout and backdrop motion. */
export function resolveAnimationPlan<TElement>(
  context: SplitAnimationContext<TElement>,
  descriptor: AnimationDescriptor<TElement>,
  timing: AnimationTiming = animationTiming(context),
): ResolvedAnimation<TElement> {
  const { phase, elements, from, to, properties, gesture } = context;
  const describe = descriptor[phase];
  if (!describe) return { timing, tracks: [] };

  const tracks = [...describe(context)];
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
  return { timing, tracks: output };
}
