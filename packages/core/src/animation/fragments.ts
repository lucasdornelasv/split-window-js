import { playGrid } from './fragment-grid.js';
import type { AnimationPlayer, ResolvedAnimation } from './animation-descriptor.js';

interface FragmentElement {
  readonly ownerDocument: {
    defaultView: {
      requestAnimationFrame(callback: () => void): number;
      cancelAnimationFrame(id: number): void;
    } | null;
  };
  inert: boolean;
  style: {
    opacity: string;
    pointerEvents: string;
    position: string;
    width: string;
    height: string;
    left: string;
    top: string;
    margin: string;
  };
  readonly offsetWidth: number;
  readonly offsetHeight: number;
  readonly offsetLeft: number;
  readonly offsetTop: number;
  remove(): void;
  removeAttribute(name: string): void;
  setAttribute(name: string, value: string): void;
  querySelector(selector: string): unknown;
  querySelectorAll(selector: string): {
    forEach(fn: (node: { removeAttribute(name: string): void }) => void): void;
  };
}

/** Play clipped, inert copies while keeping the live shell in the layout. */
export function playWithFragments<T extends FragmentElement>(
  plan: ResolvedAnimation<T>,
  clone: (element: T) => T,
  insert: (element: T, copy: T) => void,
  play: (plan: ResolvedAnimation<T>) => AnimationPlayer,
): AnimationPlayer {
  const fragments = plan.fragments;
  if (!fragments || (!fragments.pieces.length && !plan.grid) || !plan.timing.duration)
    return play(plan);
  const { source: shell, pieces } = fragments;
  const view = shell.ownerDocument.defaultView;
  if (!view) return play(plan);
  // The adapter mounts the tab content after starting the transition.
  const opacity = shell.style.opacity;
  shell.style.opacity = '0';
  let player: AnimationPlayer | undefined;
  let settle: () => void;
  let id: number;
  const finished = new Promise<void>((resolve, reject) => {
    settle = resolve;
    id = view.requestAnimationFrame(() => {
      shell.style.opacity = opacity;
      try {
        player = start();
        resolve(player.finished);
      } catch (error) {
        reject(error);
      }
    });
  });
  function stop(action: 'cancel' | 'dispose') {
    if (player) player[action]();
    else {
      view?.cancelAnimationFrame(id);
      shell.style.opacity = opacity;
      settle();
    }
  }
  return { finished, cancel: () => stop('cancel'), dispose: () => stop('dispose') };

  function start(): AnimationPlayer {
    if (shell.querySelector('iframe, object, embed, video, audio, canvas')) return play(plan);
    if (plan.grid) return playGrid(plan, plan.grid, shell, view, play);
    const copies: T[] = [];
    const clear = () => copies.splice(0).forEach((copy) => copy.remove());
    try {
      const tracks = plan.tracks.map((track) =>
        track.element === shell
          ? { element: shell, frames: [{ opacity: 0 }, { opacity: 0 }] }
          : track,
      );
      const box = {
        position: 'absolute',
        margin: '0',
        left: shell.offsetLeft + 'px',
        top: shell.offsetTop + 'px',
        width: shell.offsetWidth + 'px',
        height: shell.offsetHeight + 'px',
        pointerEvents: 'none',
      };
      for (const frames of pieces) {
        const copy = clone(shell);
        copies.push(copy);
        copy.inert = true;
        copy.setAttribute('aria-hidden', 'true');
        copy.setAttribute('data-split-fragment', '');
        copy.removeAttribute('id');
        copy.querySelectorAll('[id]').forEach((node) => node.removeAttribute('id'));
        copy.querySelectorAll('[name]').forEach((node) => node.removeAttribute('name'));
        Object.assign(copy.style, box);
        insert(shell, copy);
        tracks.push({ element: copy, frames });
      }
      const player = play({ timing: plan.timing, tracks });
      return {
        finished: player.finished,
        cancel: () => {
          try {
            player.cancel();
          } finally {
            clear();
          }
        },
        dispose: () => {
          try {
            player.dispose();
          } finally {
            clear();
          }
        },
      };
    } catch (error) {
      clear();
      throw error;
    }
  }
}
