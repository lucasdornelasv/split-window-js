import { SplitStyleStash, type SplitDomWriter, type SplitScrollLock } from '@split-window/core';

const locks = new WeakMap<HTMLElement, { users: number; styles: SplitStyleStash }>();
const scrollableOverflow = /^(auto|scroll|overlay)$/;

/** Resolves a viewport or an ancestor of the registered host, even if it is already locked. */
export function scrollLockTarget(
  document: Document,
  host: HTMLElement | null,
  scope: SplitScrollLock,
): HTMLElement | null {
  if (scope === false) return null;
  if (scope === 'window') {
    return (document.scrollingElement as HTMLElement | null) ?? document.documentElement;
  }
  const view = document.defaultView;
  for (
    let parent = host?.parentElement;
    parent && view && parent !== document.body && parent !== document.documentElement;
    parent = parent.parentElement
  ) {
    if (locks.has(parent)) return parent;
    const { overflowX, overflowY } = view.getComputedStyle(parent);
    if (
      (scrollableOverflow.test(overflowX) && parent.scrollWidth > parent.clientWidth) ||
      (scrollableOverflow.test(overflowY) && parent.scrollHeight > parent.clientHeight)
    )
      return parent;
  }
  return null;
}

/** Keeps the lock until the last panel using this element releases it. */
export function lockScroll(target: HTMLElement, writer: SplitDomWriter): () => void {
  let lock = locks.get(target);
  if (!lock) {
    const styles = new SplitStyleStash(writer);
    const gutter = target.ownerDocument.defaultView?.getComputedStyle(target).scrollbarGutter;
    if (gutter === 'auto' && target.scrollHeight > target.clientHeight) {
      styles.set(target, 'scrollbar-gutter', 'stable', 'important');
    }
    styles.set(target, 'overflow-x', 'hidden', 'important');
    styles.set(target, 'overflow-y', 'hidden', 'important');
    lock = { users: 0, styles };
    locks.set(target, lock);
  }
  const entry = lock;
  entry.users++;
  return () => {
    if (--entry.users > 0) return;
    entry.styles.restore();
    locks.delete(target);
  };
}
