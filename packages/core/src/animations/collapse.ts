import type {
  AnimationKeyframe,
  AnimationPhasesDescriptor,
  AnimationTimingOptions,
} from '../animation/animation-descriptor.js';
import {
  slideTransform,
  type SplitAnimationContext,
  type SplitAnimationOrigin,
  type SplitAnimationPhase,
} from '../animation/animation-engine.js';
import type { SplitBodySide } from '../model/types.js';
import { assertOrigin, assertRange, phase, shell, values } from './common.js';

interface CollapseOptions extends AnimationTimingOptions {
  origin?: SplitAnimationOrigin;
  from?: number;
  to?: number;
}
export interface CollapseOnShowOptions extends CollapseOptions {
  animateLayout?: boolean;
}
export type CollapseOnHideOptions = CollapseOnShowOptions;
export interface CollapseOnAttentionOptions extends CollapseOptions {
  returnTo?: number;
}
export interface CollapseAnimOptions {
  show?: CollapseOnShowOptions | false;
  hide?: CollapseOnHideOptions | false;
  attention?: CollapseOnAttentionOptions | true;
}

const opposite = { right: 'left', left: 'right', top: 'bottom', bottom: 'top' } as const;

function reveal(
  ctx: SplitAnimationContext,
  edge: SplitBodySide,
  visible: number,
): AnimationKeyframe {
  const hidden = `${Number(((1 - visible) * 100).toFixed(8))}%`;
  if (
    ctx.phase !== 'attention' &&
    ctx.layout === 'push' &&
    ctx.properties.host &&
    edge === ctx.side
  ) {
    return { transform: visible === 1 ? 'none' : slideTransform(opposite[edge], hidden) };
  }
  const insets = {
    right: `inset(0px 0px 0px ${hidden})`,
    left: `inset(0px ${hidden} 0px 0px)`,
    top: `inset(0px 0px ${hidden} 0px)`,
    bottom: `inset(${hidden} 0px 0px 0px)`,
  };
  return { 'clip-path': visible === 1 ? 'inset(0px 0px 0px 0px)' : insets[edge] };
}

function collapsePhase<P extends SplitAnimationPhase>(
  name: P,
  {
    origin,
    from,
    to,
    returnTo,
    animateLayout,
    ...timing
  }: CollapseOnShowOptions & CollapseOnAttentionOptions & { from: number; to: number },
) {
  assertOrigin('collapse.origin', origin);
  const amounts = values(name, from, to, returnTo);
  amounts.forEach((value) => assertRange('collapse.visible', value));
  return phase(
    'collapse',
    name,
    timing,
    (ctx) => {
      const edge = !origin || origin === 'center' ? ctx.side : origin;
      return shell(amounts.map((amount) => reveal(ctx, edge, amount)));
    },
    { animateLayout },
  );
}

export function collapseOnShowAnim({
  from = 0,
  to = 1,
  animateLayout = true,
  ...options
}: CollapseOnShowOptions = {}) {
  return collapsePhase('show', { from, to, animateLayout, ...options });
}

export function collapseOnHideAnim({
  from = 1,
  to = 0,
  animateLayout = true,
  ...options
}: CollapseOnHideOptions = {}) {
  return collapsePhase('hide', { from, to, animateLayout, ...options });
}

export function collapseOnAttentionAnim({
  from = 1,
  to = 0.7,
  ...options
}: CollapseOnAttentionOptions = {}) {
  return collapsePhase('attention', { from, to, ...options });
}

export function collapseAnim({
  show,
  hide,
  attention,
}: CollapseAnimOptions = {}): AnimationPhasesDescriptor {
  return {
    ...(show !== false && { show: collapseOnShowAnim(show) }),
    ...(hide !== false && { hide: collapseOnHideAnim(hide) }),
    ...(attention && {
      attention: collapseOnAttentionAnim(attention === true ? undefined : attention),
    }),
  };
}
