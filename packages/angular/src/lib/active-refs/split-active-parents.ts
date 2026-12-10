import { computed } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import type { SplitContainerRef, SplitPanelRef, SplitRefChange } from '@split-window/core';
import {
  EMPTY,
  distinctUntilChanged,
  map,
  of,
  startWith,
  switchMap,
  takeUntil,
  type Observable,
} from 'rxjs';
import type { SplitActiveContentRef } from './split-active-content-ref';

function watchParent<R, S>(
  ref: () => R | null,
  changed: Observable<unknown>,
  destroyed: Observable<void>,
  read: (parent: R) => S,
  changes: (parent: R) => Observable<SplitRefChange<S>>,
) {
  const parents = changed.pipe(startWith(null), map(ref), distinctUntilChanged());
  const state = toSignal(
    parents.pipe(
      switchMap((parent) =>
        parent
          ? changes(parent).pipe(
              map(({ current }) => current),
              startWith(read(parent)),
            )
          : of(null),
      ),
      takeUntil(destroyed),
    ),
    { requireSync: true, manualCleanup: true },
  );
  return {
    state,
    watch<E>(event: (parent: R) => Observable<E>): Observable<E> {
      return parents.pipe(
        switchMap((parent) => (parent ? event(parent) : EMPTY)),
        takeUntil(destroyed),
      );
    },
  };
}

/** Panel scope that follows the Content when it moves. */
export class SplitActivePanelRef {
  readonly ref;
  readonly state;
  readonly key;
  readonly container;
  readonly contents = computed(() => this.state()?.contents ?? []);
  readonly activeContent = computed(() => this.state()?.activeContent ?? null);
  readonly isOpen = computed(() => this.state()?.isOpen ?? false);
  readonly isExpanded = computed(() => this.state()?.isExpanded ?? false);
  readonly showTabs = computed(() => this.state()?.showTabs ?? false);
  readonly mode = computed(() => this.state()?.mode);
  readonly size = computed(() => this.state()?.size);
  readonly changes;
  readonly panelChanged;
  readonly containerChanged;
  readonly contentsChanged;
  readonly activeContentChanged;
  readonly expandedChanged;
  readonly showTabsChanged;
  readonly modeChanged;
  readonly modeKeyChanged;
  readonly sizeChanged;
  readonly opened;
  readonly closed;
  readonly destroyed;

  /** @internal Created by the engine in the Content injector. */
  constructor(content: SplitActiveContentRef) {
    this.ref = content.panel;
    this.key = content.panelKey;
    this.container = content.container;
    const scope = watchParent(
      this.ref,
      content.panelChanged,
      content.destroyed,
      (parent: SplitPanelRef) => parent.state,
      (parent) => parent.changes,
    );
    this.state = scope.state;
    this.changes = scope.watch((ref) => ref.changes);
    this.panelChanged = content.panelChanged;
    this.containerChanged = content.containerChanged;
    this.contentsChanged = scope.watch((ref) => ref.contentsChanged);
    this.activeContentChanged = scope.watch((ref) => ref.activeContentChanged);
    this.expandedChanged = scope.watch((ref) => ref.expandedChanged);
    this.showTabsChanged = scope.watch((ref) => ref.showTabsChanged);
    this.modeChanged = scope.watch((ref) => ref.modeChanged);
    this.modeKeyChanged = scope.watch((ref) => ref.modeKeyChanged);
    this.sizeChanged = scope.watch((ref) => ref.sizeChanged);
    this.opened = scope.watch((ref) => ref.opened);
    this.closed = scope.watch((ref) => ref.closed);
    this.destroyed = scope.watch((ref) => ref.destroyed);
  }
}

/** Container scope that follows the Content and its Panel. */
export class SplitActiveContainerRef {
  readonly ref;
  readonly state;
  readonly key;
  readonly panels = computed(() => this.state()?.panels ?? []);
  readonly name = computed(() => {
    this.state();
    return this.ref()?.name ?? null;
  });
  readonly changes;
  readonly containerChanged;
  readonly panelsChanged;
  readonly optionsChanged;
  readonly unregistered;

  /** @internal Created by the engine in the Content injector. */
  constructor(content: SplitActiveContentRef) {
    this.ref = content.container;
    this.key = content.containerKey;
    const scope = watchParent(
      this.ref,
      content.containerChanged,
      content.destroyed,
      (parent: SplitContainerRef) => parent.state,
      (parent) => parent.changes,
    );
    this.state = scope.state;
    this.changes = scope.watch((ref) => ref.changes);
    this.containerChanged = content.containerChanged;
    this.panelsChanged = scope.watch((ref) => ref.panelsChanged);
    this.optionsChanged = scope.watch((ref) => ref.optionsChanged);
    this.unregistered = scope.watch((ref) => ref.unregistered);
  }
}
