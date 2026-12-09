import type { SplitWindowRef } from '../controller/split-window-ref.js';
import { SplitInvalidOptionError } from '../errors/errors.js';
import type {
  ContainerState,
  SplitCapacityContext,
  SplitPanelCapacityContext,
  SplitStackOptions,
  SplitTabsOptions,
} from '../model/types.js';

type TabCapacity = ContainerState<unknown> & { tabOptions?: SplitTabsOptions };

function tabOptions(container: TabCapacity): SplitTabsOptions {
  const { maxTabs, onFull, onReject, tabs } = container.options;
  return container.tabOptions ?? { max: maxTabs, onFull, onReject, ...tabs };
}

/** Whether the container is full for the arriving tab. */
export function isFull(container: TabCapacity, ctx: SplitCapacityContext): boolean {
  const options = tabOptions(container);
  if (options.enabled === false && ctx.tabs.length > 0) return true;
  const max = options.max;
  if (max === undefined) return false;
  if (typeof max === 'function') return max(ctx) === true;
  return ctx.tabs.length >= max;
}

function oldestBy(
  refs: readonly SplitWindowRef[],
  key: (ref: SplitWindowRef) => number,
): SplitWindowRef | null {
  let best: SplitWindowRef | null = null;
  for (const ref of refs) {
    if (
      !best ||
      key(ref) < key(best) ||
      (key(ref) === key(best) && ref._state.createdSeq < best._state.createdSeq)
    ) {
      best = ref;
    }
  }
  return best;
}

/**
 * Applies `onFull`. Returns the tab to replace, or `null` when the arriving tab is rejected.
 * Replacement is synchronous: tabs with `canClose` are never replaced. Pre-defined strategies
 * also skip the active tab and tabs with `closable: false`, and only reject on moves.
 */
export function pickReplacement(
  container: TabCapacity,
  ctx: SplitCapacityContext,
): SplitWindowRef | null {
  const options = tabOptions(container);
  if (options.enabled === false && ctx.tabs.length > 0) return null;
  const onFull = options.onFull ?? 'reject';
  if (typeof onFull === 'function') {
    const decision = onFull(ctx);
    if (!decision || decision.action !== 'replace') return null;
    const ref = decision.ref;
    if (!ctx.tabs.includes(ref) || ref.hasCanClose || ref === ctx.incomingRef) return null;
    return ref;
  }
  if (onFull === 'reject' || ctx.source === 'move') return null;
  const candidates = ctx.tabs.filter((ref) => !ref.isActive && !ref.hasCanClose && ref.closable);
  switch (onFull) {
    case 'replace-oldest':
      return oldestBy(candidates, (ref) => ref._state.createdSeq);
    case 'replace-lru':
      return oldestBy(candidates, (ref) => ref._state.activatedSeq);
    case 'replace-same-label': {
      const group = ctx.incoming.groupKey ?? null;
      const title = ctx.incoming.title;
      return oldestBy(
        candidates.filter((ref) => ref.groupKey === group && ref.title === title),
        (ref) => ref._state.createdSeq,
      );
    }
  }
}

export type SplitRejectResolution =
  { action: 'throw' } | { action: 'cancel' } | { action: 'redirect'; containerKey: string | null };

/** Applies `onReject`. A redirect to `null` means there is no default container. */
export function resolveReject(
  container: TabCapacity,
  ctx: SplitCapacityContext,
  defaultKey: string | null,
): SplitRejectResolution {
  return rejectWith(tabOptions(container).onReject, ctx, defaultKey);
}

/** Applies the rejection policy for a request to create a panel. */
export function resolvePanelReject(
  options: SplitStackOptions,
  ctx: SplitPanelCapacityContext,
  defaultKey: string | null,
): SplitRejectResolution {
  return rejectWith(options.onReject, ctx, defaultKey);
}

function rejectWith<Context>(
  policy:
    | 'throw'
    | 'cancel'
    | 'redirect-default'
    | ((ctx: Context) => import('../model/types.js').SplitRejectDecision)
    | undefined,
  ctx: Context,
  defaultKey: string | null,
): SplitRejectResolution {
  const onReject = policy ?? 'throw';
  if (typeof onReject === 'function') {
    const decision = onReject(ctx);
    switch (decision?.action) {
      case 'throw':
      case 'cancel':
        return { action: decision.action };
      case 'redirect':
        if (typeof decision.containerKey !== 'string' || decision.containerKey === '') {
          throw new SplitInvalidOptionError(
            'onReject().containerKey',
            decision.containerKey,
            'chave de container',
          );
        }
        return { action: 'redirect', containerKey: decision.containerKey };
      default:
        throw new SplitInvalidOptionError(
          'onReject()',
          decision,
          "{ action: 'throw' | 'cancel' | 'redirect' }",
        );
    }
  }
  if (onReject === 'redirect-default') return { action: 'redirect', containerKey: defaultKey };
  return { action: onReject };
}
