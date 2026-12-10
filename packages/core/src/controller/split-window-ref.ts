import {
  EMPTY,
  Observable,
  ReplaySubject,
  Subject,
  Subscription,
  asapScheduler,
  catchError,
  observeOn,
} from 'rxjs';
import type {
  SplitCloseGuard,
  SplitCloseTrigger,
  SplitCanMove,
  SplitContentAttachment,
  SplitReopenOptions,
  SplitWindowOptions,
} from '../model/types.js';
import { formatTabLabel } from '../numbering/tab-group-resolver.js';
import { validateCanMove, validateContainerKey } from '../model/validation.js';
import { SplitInvalidOptionError } from '../errors/errors.js';

/** @internal Operations the ref delegates to its controller. */
export interface SplitRefHost {
  _openRef(ref: SplitWindowRef, options?: SplitReopenOptions): boolean;
  _destroyRef(ref: SplitWindowRef): Promise<void>;
  _requestClose(
    ref: SplitWindowRef,
    kind: 'close' | 'dismiss',
    value: any,
    trigger: SplitCloseTrigger,
    force: boolean,
  ): Promise<boolean>;
  _activate(ref: SplitWindowRef): void;
  _moveTo(ref: SplitWindowRef, containerKey: string, index: number | undefined): boolean;
  _setTitle(ref: SplitWindowRef, title: string): void;
  _changed(ref: SplitWindowRef): void;
  _setInputs(ref: SplitWindowRef, inputs: Readonly<Record<string, unknown>>): void;
  _isActive(ref: SplitWindowRef): boolean;
}

/** @internal Mutable state of a ref, owned by the controller. */
export interface SplitRefState {
  title: string;
  groupKey: string | null;
  ordinal: number;
  closable: boolean;
  canClose: SplitCloseGuard | null;
  canMove: SplitCanMove | null;
  persist: boolean;
  containerKey: string | null;
  panelKey: string | null;
  status: 'created' | 'open' | 'closing' | 'closed' | 'rejected' | 'destroyed';
  createdSeq: number;
  activatedSeq: number;
  closing: Promise<boolean> | null;
  handle: unknown;
}

let nextId = 0;

/** Control of one open tab and its events. */
export class SplitWindowRef<T = unknown> {
  /** Unique, stable while the tab exists. */
  readonly id: string;
  private outcome = new ReplaySubject<any>(1);
  private cycleEnd = new Subject<void>();

  /** Emits the result of this opening, or errors on dismissal. */
  get result(): Observable<any> {
    return this.outcome.asObservable();
  }

  /** @internal */
  readonly _state: SplitRefState;
  private _instance: T | undefined;
  private readonly attachedSubject = new Subject<SplitContentAttachment>();
  private readonly detachedSubject = new Subject<SplitContentAttachment>();
  private readonly destroyedSubject = new Subject<void>();

  readonly attached = this.attachedSubject.asObservable();
  readonly detached = this.detachedSubject.asObservable();
  readonly destroyed = this.destroyedSubject.asObservable();

  private readonly closedSubject = new Subject<any>();
  private readonly dismissedSubject = new Subject<any>();
  private readonly closePreventedSubject = new Subject<{
    trigger: SplitCloseTrigger;
    reason?: any;
  }>();
  private readonly hiddenSubject = new Subject<void>();
  private readonly activatedSubject = new Subject<void>();
  private readonly deactivatedSubject = new Subject<void>();
  private readonly titleChangedSubject = new Subject<{ title: string; label: string }>();
  private readonly dragStartedSubject = new Subject<void>();
  private readonly dragEndedSubject = new Subject<{ moved: boolean }>();
  private readonly reorderedSubject = new Subject<{ from: number; to: number }>();
  private readonly containerChangedSubject = new Subject<{
    fromKey: string;
    toKey: string;
    index: number;
    label: string;
  }>();

  readonly closed: Observable<any> = this.closedSubject.asObservable();
  readonly dismissed: Observable<any> = this.dismissedSubject.asObservable();
  readonly closePrevented = this.closePreventedSubject.asObservable();
  readonly hidden: Observable<void> = this.hiddenSubject.asObservable();
  readonly activated: Observable<void> = this.activatedSubject.asObservable();
  readonly deactivated: Observable<void> = this.deactivatedSubject.asObservable();
  readonly titleChanged = this.titleChangedSubject.asObservable();
  readonly dragStarted: Observable<void> = this.dragStartedSubject.asObservable();
  readonly dragEnded = this.dragEndedSubject.asObservable();
  readonly reordered = this.reorderedSubject.asObservable();
  readonly containerChanged = this.containerChangedSubject.asObservable();

  /** @internal Created by the controller. */
  constructor(
    private readonly host: SplitRefHost,
    options: Required<Pick<SplitWindowOptions, 'title' | 'closable'>> & SplitWindowOptions,
    createdSeq: number,
  ) {
    this.id = `split-tab-${++nextId}`;
    this._state = {
      title: options.title,
      groupKey: options.groupKey ?? null,
      ordinal: 1,
      closable: options.closable,
      canClose: options.canClose ?? null,
      canMove: options.canMove ?? null,
      persist: options.persist ?? false,
      containerKey: null,
      panelKey: null,
      status: 'created',
      createdSeq,
      activatedSeq: 0,
      closing: null,
      handle: undefined,
    };
  }

  /** Opens the prepared Content or reopens a detached persistent Content. */
  open(options?: SplitReopenOptions): boolean {
    return this.host._openRef(this, options);
  }

  /** Releases the instance and ends the lifetime of this ref. */
  destroy(): Promise<void> {
    return this.host._destroyRef(this);
  }

  /** Instance created by the engine (the component in Angular; `undefined` for templates). */
  get componentInstance(): T | undefined {
    return this._instance;
  }

  /** `true` when `open()` was cancelled by `onReject: 'cancel'`. */
  get rejected(): boolean {
    return this._state.status === 'rejected';
  }

  /** Current container, or `null` after closing or when rejected. */
  get containerKey(): string | null {
    return this._state.containerKey;
  }

  /** Identity of the panel showing this content. */
  get panelKey(): string | null {
    return this._state.panelKey;
  }

  get title(): string {
    return this._state.title;
  }

  /** Title with the number, as shown in the strip. */
  get label(): string {
    return formatTabLabel(this._state.title, this._state.ordinal);
  }

  get groupKey(): string | null {
    return this._state.groupKey;
  }

  get ordinal(): number {
    return this._state.ordinal;
  }

  get closable(): boolean {
    return this._state.closable;
  }

  /** Whether a `canClose` is set. */
  get hasCanClose(): boolean {
    return this._state.canClose !== null;
  }

  get isOpen(): boolean {
    return this._state.status === 'open';
  }

  get isActive(): boolean {
    return this.isOpen && this.host._isActive(this);
  }

  /** Closes the tab and emits on `result`. Resolves with `true` if the tab closed. */
  close(result?: any, options?: { force?: boolean }): Promise<boolean> {
    return this.host._requestClose(this, 'close', result, 'close', !!options?.force);
  }

  /** Closes the tab and errors on `result`. Resolves with `true` if the tab closed. */
  dismiss(reason?: any, options?: { force?: boolean }): Promise<boolean> {
    return this.host._requestClose(this, 'dismiss', reason, 'dismiss', !!options?.force);
  }

  /** Activates the tab in its current container. */
  activate(): void {
    if (this.isOpen) this.host._activate(this);
  }

  /**
   * Moves the tab to a panel key or a registered container key. Without `index`, to the end. Returns `true` when the tab
   * changed place, `false` when the destination refused it.
   */
  moveTo(containerKey: string, index?: number): boolean {
    if (!this.isOpen) return false;
    validateContainerKey(containerKey);
    return this.host._moveTo(this, containerKey, index);
  }

  /** Changes the title. The tab moves to the new group + title pair and gets a new number. */
  setTitle(title: string): void {
    if (typeof title !== 'string') throw new SplitInvalidOptionError('title', title, 'texto');
    if (this._state.status === 'destroyed' || title === this._state.title) return;
    if (this.isOpen) this.host._setTitle(this, title);
    else {
      this._state.title = title;
      this._emitTitleChanged();
    }
  }

  setClosable(closable: boolean): void {
    if (this._state.status === 'destroyed' || this._state.closable === !!closable) return;
    this._state.closable = !!closable;
    if (this.isOpen) this.host._changed(this);
  }

  setCanClose(guard: SplitCloseGuard | null): void {
    if (this._state.status === 'destroyed') return;
    if (guard !== null && typeof guard !== 'function') {
      throw new SplitInvalidOptionError('canClose', guard, 'função ou null');
    }
    this._state.canClose = guard;
    if (this.isOpen) this.host._changed(this);
  }

  setCanMove(guard: SplitCanMove | null): void {
    if (this._state.status === 'destroyed') return;
    validateCanMove(guard);
    this._state.canMove = guard;
    if (this.isOpen) this.host._changed(this);
  }

  /**
   * Updates inputs of the open content (in Angular, `setInput` on the component). Only names
   * the content declares are applied and `undefined` values are skipped; the rest is ignored.
   * Does nothing for closed tabs, templates or a `null`/`undefined` argument.
   */
  setInputData(data: Readonly<Record<string, unknown>> | null | undefined): void {
    if (data == null || this._state.handle === undefined || this._state.status === 'destroyed')
      return;
    if (typeof data !== 'object' || Array.isArray(data)) {
      throw new SplitInvalidOptionError('inputs', data, 'objeto');
    }
    this.host._setInputs(this, data);
  }

  /**
   * Ties the tab to `subscription`, both ways:
   * - when the tab is dismissed, or hidden after `close`, `subscription` is unsubscribed;
   * - when `subscription` is unsubscribed while the tab is open, the tab is dismissed (going
   *   through `canClose`).
   *
   * Returns the link: unsubscribing it undoes the tie without touching either side. Attaching
   * to a closed subscription dismisses the tab at once; attaching a finished tab unsubscribes
   * `subscription` at once.
   */
  attachTo(subscription: Subscription): Subscription {
    if (typeof subscription?.add !== 'function' || typeof subscription.remove !== 'function') {
      throw new SplitInvalidOptionError('subscription', subscription, 'Subscription do RxJS');
    }
    const cycle = this.cycleEnd;
    const watchers = cycle.subscribe({ complete: () => subscription.unsubscribe() });
    const dismissTab = () => {
      if (this.cycleEnd === cycle && this.isOpen) void this.dismiss();
    };
    subscription.add(watchers);
    subscription.add(dismissTab);
    return new Subscription(() => {
      subscription.remove(watchers);
      subscription.remove(dismissTab);
      watchers.unsubscribe();
    });
  }

  /** Observes one opening. Dismissal completes the request without a value. */
  asRequest<R = any>(): Observable<R> {
    const outcome = this.outcome;
    const cycle = this.cycleEnd;
    return new Observable<R>((subscriber) => {
      const source = outcome
        .pipe(
          catchError(() => EMPTY),
          observeOn(asapScheduler),
        )
        .subscribe(subscriber);
      return () => {
        source.unsubscribe();
        if (this.cycleEnd === cycle && this.isOpen) void this.dismiss();
      };
    });
  }

  /** @internal */
  _setComponentInstance(instance: T | undefined): void {
    this._instance = instance;
  }

  /** @internal */
  _emit(event: 'activated' | 'deactivated' | 'dragStarted'): void {
    if (event === 'activated') this.activatedSubject.next();
    else if (event === 'deactivated') this.deactivatedSubject.next();
    else this.dragStartedSubject.next();
  }

  /** @internal */
  _emitTitleChanged(): void {
    this.titleChangedSubject.next({ title: this.title, label: this.label });
  }

  /** @internal */
  _emitDragEnded(moved: boolean): void {
    this.dragEndedSubject.next({ moved });
  }

  /** @internal */
  _emitReordered(from: number, to: number): void {
    this.reorderedSubject.next({ from, to });
  }

  /** @internal */
  _emitContainerChanged(fromKey: string, toKey: string, index: number): void {
    this.containerChangedSubject.next({ fromKey, toKey, index, label: this.label });
  }

  /** @internal */
  _emitClosePrevented(trigger: SplitCloseTrigger, reason: any): void {
    this.closePreventedSubject.next({ trigger, reason });
  }

  /** @internal */
  _beginOpen(): void {
    if (this._state.status !== 'created') {
      this.outcome = new ReplaySubject<any>(1);
      this.cycleEnd = new Subject<void>();
    }
    this._state.status = 'open';
  }

  /** @internal */
  _emitAttachment(kind: 'attached' | 'detached', attachment: SplitContentAttachment): void {
    (kind === 'attached' ? this.attachedSubject : this.detachedSubject).next(attachment);
  }

  /** @internal Settles the current result before the exit transition. */
  _settle(kind: 'close' | 'dismiss' | 'destroy', value: any): void {
    this._state.status = 'closing';
    this._state.containerKey = null;
    this._state.panelKey = null;
    if (kind === 'close') {
      this.closedSubject.next(value);
      this.outcome.next(value);
      this.outcome.complete();
    } else if (kind === 'dismiss') {
      this.dismissedSubject.next(value);
      this.outcome.error(value);
      this.cycleEnd.complete();
    } else {
      this.outcome.complete();
    }
  }

  /** @internal Finishes the visibility cycle after removing the Content from the Panel. */
  _finish(retain: boolean): void {
    const cycle = this.cycleEnd;
    if (retain) this._state.status = 'closed';
    this.hiddenSubject.next();
    cycle.complete();
    if (!retain) this._destroy();
  }

  /** @internal */
  _destroy(): void {
    if (this._state.status === 'destroyed') return;
    this._instance = undefined;
    this._state.status = 'destroyed';
    this.outcome.complete();
    this.cycleEnd.complete();
    this.destroyedSubject.next();
    this.completeEvents();
  }

  private completeEvents(): void {
    for (const subject of [
      this.closedSubject,
      this.dismissedSubject,
      this.closePreventedSubject,
      this.hiddenSubject,
      this.activatedSubject,
      this.deactivatedSubject,
      this.titleChangedSubject,
      this.dragStartedSubject,
      this.dragEndedSubject,
      this.reorderedSubject,
      this.containerChangedSubject,
      this.attachedSubject,
      this.detachedSubject,
      this.destroyedSubject,
    ])
      subject.complete();
  }

  /** @internal */
  _markRejected(retry: boolean): void {
    this._state.status = 'rejected';
    this.outcome.error('container-full');
    this.cycleEnd.complete();
    if (!retry) this.completeEvents();
  }
}
