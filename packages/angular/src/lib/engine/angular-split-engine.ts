import {
  ApplicationRef,
  ChangeDetectorRef,
  DOCUMENT,
  EnvironmentInjector,
  Injectable,
  Injector,
  PLATFORM_ID,
  RendererFactory2,
  RendererStyleFlags2,
  TemplateRef,
  createComponent,
  computed,
  effect,
  inject,
  reflectComponentType,
  signal,
  type ComponentRef,
  type EmbeddedViewRef,
  type EffectRef,
  type Renderer2,
  type Type,
  type ViewRef,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Subject } from 'rxjs';
import { ConfigurableFocusTrapFactory, type ConfigurableFocusTrap } from '@angular/cdk/a11y';
import type { CdkDragDrop, CdkDropList } from '@angular/cdk/drag-drop';
import {
  BaseSplitWindowEngine,
  computeClosedDropZoneRect,
  computeExpandedRect,
  rectsMatch,
  resolveLength,
  SplitAnimationEngineRegistry,
  SplitAnimationDescriptorRegistry,
  animationPhase,
  SplitInvalidOptionError,
  SplitStyleStash,
  toClassList,
  type ContainerState,
  type SplitAnimationEngine,
  type SplitAnimationContext,
  type SplitRect,
  type SplitTransitionPlan,
  type SplitWindowRef,
  type TabState,
} from '@split-window/core';
import { SplitActiveContentRef } from '../active-refs/split-active-content-ref';
import { SplitActiveContainerRef, SplitActivePanelRef } from '../active-refs/split-active-parents';
import type { SplitContainerElements } from '../animation/animation-engine';
import { SplitAppearanceRegistry } from '../appearance/split-appearance-registry';
import { scopedAppearanceTokens } from '../appearance/split-appearance-tokens';
import {
  axisOf,
  type SplitContainerPosition,
  type SplitModeContext,
} from '../modes/container-mode';
import { SplitModeResolver, type SplitResolvedMode } from '../modes/mode-resolver';
import { SplitContainerComponent } from '../shell/split-container.component';
import {
  SplitDropZoneLayerComponent,
  type SplitFloatingZone,
} from '../shell/split-drop-zone-layer.component';
import { SPLIT_WINDOW_CONFIG } from '../tokens';
import { rendererDomWriter } from './renderer-dom-writer';
import {
  closestStop,
  gestureAxis,
  gestureOffset,
  gesturePosition,
  pointerCoordinate,
  shouldDismissGesture,
  type GestureAxis,
} from './panel-gesture';
import { lockScroll, scrollLockTarget } from './scroll-lock';
import type {
  SplitAngularTabOptions,
  SplitContent,
  SplitTemplateContext,
  SplitWindowOptions,
} from '../types';

/** Data attached to every CDK drop list of the library. */
export interface SplitDropListData {
  key: string;
  kind: 'strip' | 'content' | 'float';
  registration?: boolean;
}

/** A rendered tab. */
export interface AngularTabHandle {
  ref: SplitWindowRef;
  panel: HTMLElement;
  /** Root view attached to the `ApplicationRef` for the whole life of the tab. */
  view: ViewRef | null;
  componentRef: ComponentRef<unknown> | null;
  /**
   * Change detector switched off while the tab is inactive. For components it is the
   * component's own view: `ApplicationRef.detachView()` would also remove the nodes from the
   * DOM, and the app tick ignores the attached flag of root views.
   */
  cd: ChangeDetectorRef | null;
  active: SplitActiveContentRef;
  /** Container the panel is in. */
  containerKey: string | null;
  /** Whether the caller supplied a title suitable for announcing a toast. */
  announceTitle?: boolean;
  appearanceEffect?: EffectRef;
}

/** Mode of a container and the static classes and styles it put on the elements. */
export interface SplitContainerDisplay {
  resolved: SplitResolvedMode;
  /** `container.options` the mode was resolved from: a new object means a reconfiguration. */
  options: object;
  panelRevision?: number;
  /** Classes and styles of the mode, kept while the container exists. */
  stash: SplitStyleStash;
}

/** A click blocked by an open container's backdrop. */
export interface SplitBackdropClickEvent {
  readonly key: string;
  readonly panelKey?: string;
  readonly containerKey?: string;
  readonly originalEvent: MouseEvent;
}

/** A mounted container. */
export interface SplitShellEntry {
  componentRef: ComponentRef<SplitContainerComponent>;
  /** The `split-container` element. */
  shell: HTMLElement;
  /** Element that holds the shell when not expanded (the app host or the body host). */
  home: HTMLElement;
  bodyHost: HTMLElement | null;
  ownedHost: boolean;
  backdrop: HTMLElement | null;
  releaseBackdropParent?: () => void;
  expandCleanup: (() => void) | null;
  dialogLayer?: HTMLElement;
  releaseDialogParent?: () => void;
  dialogFocus?: {
    trap: ConfigurableFocusTrap;
    previous: HTMLElement | null;
    announcer?: HTMLElement;
  };
  display: SplitContainerDisplay;
  /** Open layout of the mode, undone after the container hides. */
  layout: SplitStyleStash;
  /** Context of the applied open layout; `null` while closed. */
  modeCtx: SplitModeContext | null;
  scrollLock?: { target: HTMLElement; release: () => void };
  appearanceEffect?: EffectRef;
}

interface PanelGesture {
  key: string;
  entry: SplitShellEntry;
  axis: GestureAxis;
  pointerId: number;
  start: number;
  last: number;
  lastTime: number;
  speed: number;
  startSize: number;
  size: number;
  distance: number;
  dismiss: boolean;
  stops: readonly number[];
  stash: SplitStyleStash;
  released: boolean;
}

const hasMoveBefore =
  typeof Element !== 'undefined' && typeof (Element.prototype as any).moveBefore === 'function';

/**
 * Moves a node keeping its state where the browser supports `moveBefore()` (iframes do not
 * reload, videos keep playing, focus is kept). Falls back to `insertBefore`, through the
 * renderer when one is given (`Renderer2` has no `moveBefore`).
 */
export function moveNode(
  parent: Element,
  node: Element,
  before: Node | null = null,
  renderer?: Renderer2,
): void {
  if (node.parentNode === parent && node.nextSibling === before) return;
  if (hasMoveBefore && node.isConnected && parent.isConnected) {
    try {
      (parent as any).moveBefore(node, before);
      return;
    } catch {
      // different documents or a disconnected node: fall back
    }
  }
  if (renderer) renderer.insertBefore(parent, node, before);
  else parent.insertBefore(node, before);
}

function toRect(rect: DOMRect | SplitRect): SplitRect {
  return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
}

/** Position of a floating panel (custom push/overlay) inside its host: `inset` per side. */
const PANEL_INSET: Record<'push' | 'overlay', Record<string, string>> = {
  // overlay: against the side edge of the host
  overlay: { right: '0 0 0 auto', left: '0 auto 0 0', top: '0 0 auto 0', bottom: 'auto 0 0 0' },
  // push: against the content side, so the panel slides in as the host grows
  push: { right: '0 auto 0 0', left: '0 0 0 auto', top: 'auto 0 0 0', bottom: '0 0 auto 0' },
};

/**
 * The Angular engine: renders the shells with `createComponent`, moves tabs without
 * destroying them, applies full screen, the modes of the containers and, through
 * `BaseSplitWindowEngine`, their animated transitions. It never decides: it asks the core.
 * Every write to the DOM goes through `Renderer2` (also the styles of the modes, through a
 * renderer-backed `SplitStyleStash`); only reads, focus, `moveBefore` and the synthetic
 * events of `cancelDrag` use the DOM directly.
 *
 * Replace it with a subclass through dependency injection:
 *
 * ```ts
 * @Injectable()
 * class MyEngine extends AngularSplitEngine {
 *   protected override enter(container: ContainerState<HTMLElement>) {
 *     super.enter(container);
 *     // ...
 *   }
 * }
 * provideSplitWindows({ engine: MyEngine });
 * ```
 */
@Injectable()
export class AngularSplitEngine extends BaseSplitWindowEngine<
  SplitContent,
  HTMLElement,
  SplitAngularTabOptions,
  HTMLElement
> {
  protected readonly appRef = inject(ApplicationRef);
  protected readonly environmentInjector = inject(EnvironmentInjector);
  protected readonly document = inject(DOCUMENT);
  protected readonly resolver = inject(SplitModeResolver);
  protected readonly config = inject(SPLIT_WINDOW_CONFIG);
  /** Named animation engines, resolved on each transition. */
  protected readonly animationDescriptors = inject(
    SplitAnimationDescriptorRegistry,
  ) as SplitAnimationDescriptorRegistry<HTMLElement>;
  protected readonly animationEngines = inject(
    SplitAnimationEngineRegistry,
  ) as SplitAnimationEngineRegistry<HTMLElement>;
  /** Renderer for every DOM write of the engine. */
  protected readonly renderer: Renderer2 = inject(RendererFactory2).createRenderer(null, null);
  /** Writer of the style stashes (modes included), backed by the renderer. */
  protected readonly domWriter = rendererDomWriter(this.renderer);
  private readonly appearances = inject(SplitAppearanceRegistry);
  readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  protected readonly shells = new Map<string, SplitShellEntry>();
  /** Modes of custom containers prepared on registration, before their first tab. */
  protected readonly prepared = new Map<string, SplitContainerDisplay>();
  private gesture?: PanelGesture;
  private readonly gestureExit = new Map<string, NonNullable<SplitAnimationContext['gesture']>>();
  private readonly gestureSettles = new WeakMap<HTMLElement, Animation>();
  private layerRef: ComponentRef<SplitDropZoneLayerComponent> | null = null;
  private expandLayer: HTMLElement | null = null;
  private toasts?: {
    layer: HTMLElement;
    stack: HTMLElement;
    announcer: HTMLElement;
    appearance: EffectRef;
  };
  private readonly pendingToastAnnouncements = new Set<SplitWindowRef>();
  private toastAnnouncementTimer?: ReturnType<typeof setTimeout>;
  private readonly lastKnownRects = new WeakMap<HTMLElement, SplitRect>();
  private readonly hostObserver: ResizeObserver | null =
    this.isBrowser && typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver((entries) =>
          entries.forEach((e) => this.remember(e.target as HTMLElement)),
        )
      : null;

  private readonly focusTraps = inject(ConfigurableFocusTrapFactory);
  private readonly positionedParents = new WeakMap<
    HTMLElement,
    { users: number; styles: SplitStyleStash }
  >();

  private readonly opened = new Map<string, SplitShellEntry>();
  private unlistenBackdrop?: () => void;
  private readonly backdropClickSubject = new Subject<SplitBackdropClickEvent>();

  /** Clicks intercepted by a container backdrop. */
  readonly backdropClick = this.backdropClickSubject.asObservable();

  /** Floating drop zones shown during a drag. */
  readonly floatingZones = signal<SplitFloatingZone[]>([]);

  override disconnect(): void {
    for (const key of [...this.shells.keys()]) this.destroyShell(key);
    for (const display of this.prepared.values()) display.stash.restore();
    this.prepared.clear();
    this.layerRef?.destroy();
    this.layerRef = null;
    if (this.expandLayer) this.detach(this.expandLayer);
    clearTimeout(this.toastAnnouncementTimer);
    this.toastAnnouncementTimer = undefined;
    this.pendingToastAnnouncements.clear();
    if (this.toasts) {
      this.toasts.appearance.destroy();
      this.detach(this.toasts.layer);
    }
    this.toasts = undefined;
    this.hostObserver?.disconnect();
    this.unlistenBackdrop?.();
    this.unlistenBackdrop = undefined;
    this.backdropClickSubject.complete();
    super.disconnect();
  }

  // ------------------------------------------------------------ containers

  /**
   * Resolves the mode of a custom container on registration and styles its host, so a
   * `push`/`overlay` host is collapsed before the first tab.
   */
  prepareContainer(container: ContainerState<HTMLElement>): void {
    if (!this.isBrowser || container.kind !== 'custom' || !container.host) return;
    const currentPanel = this.manager.registry._panel(container.key);
    if (currentPanel?.containerKey === container.key && this.shells.has(container.key)) return;
    this.prepared.get(container.key)?.stash.restore();
    const display = this.createDisplay(container);
    this.prepared.set(container.key, display);
    if (!container.stackEnabled) {
      this.applyStatic(display, { host: container.host, shell: null, backdrop: null });
    } else if (display.resolved.layout === 'push') {
      const current = this.document.defaultView?.getComputedStyle(container.host).display;
      if (current !== 'flex' && current !== 'grid') {
        display.stash.set(container.host, 'display', 'flex');
        display.stash.set(
          container.host,
          'flex-direction',
          axisOf(display.resolved.side) === 'width' ? 'row' : 'column',
        );
      }
    }
  }

  /** Undoes `prepareContainer`. */
  releaseContainer(container: ContainerState<HTMLElement>): void {
    this.prepared.get(container.key)?.stash.restore();
    this.prepared.delete(container.key);
  }

  mountContainer(container: ContainerState<HTMLElement>): void {
    if (!this.isBrowser || this.shells.has(container.key)) return;
    const prepared = !container.stackEnabled ? this.prepared.get(container.key) : undefined;
    if (prepared) this.prepared.delete(container.key);
    prepared?.stash.restore();
    const display = this.createDisplay(container);
    const { home, bodyHost, ownedHost } = this.createPanelHost(container, display.resolved);
    const componentRef = createComponent(SplitContainerComponent, {
      environmentInjector: this.environmentInjector,
    });
    componentRef.setInput('containerKey', container.key);
    const shell = componentRef.location.nativeElement as HTMLElement;
    this.setHidden(shell, true);
    this.renderer.appendChild(home, shell);
    this.appRef.attachView(componentRef.hostView);
    componentRef.changeDetectorRef.detectChanges();
    const entry: SplitShellEntry = {
      componentRef,
      shell,
      home,
      bodyHost,
      ownedHost,
      backdrop: null,
      expandCleanup: null,
      display,
      layout: new SplitStyleStash(this.domWriter),
      modeCtx: null,
    };
    this.shells.set(container.key, entry);
    this.placeDialog(entry, container);
    this.syncBackdrop(entry);
    this.applyStatic(display, this.staticElements(entry));
    this.bindPanelAppearance(entry, container);
    this.ensureLayer();
  }

  private createPanelHost(
    container: ContainerState<HTMLElement>,
    mode: SplitResolvedMode,
    separate = container.stackEnabled === true,
  ): Pick<SplitShellEntry, 'home' | 'bodyHost' | 'ownedHost'> {
    if (mode.layout === 'toast') {
      const home = this.createElement('div', 'split-toast-item');
      this.setHidden(home, true);
      const stack = this.placeToastStack(mode.position);
      moveNode(
        stack,
        home,
        mode.position.vertical === 'bottom' ? null : stack.firstChild,
        this.renderer,
      );
      return { home, bodyHost: null, ownedHost: true };
    }
    if (container.kind === 'body') {
      const home = this.createElement('div', 'split-body-host');
      if (container.side) this.renderer.addClass(home, `split-body-host--${container.side}`);
      this.setHidden(home, true);
      this.renderer.appendChild(this.document.body, home);
      return { home, bodyHost: home, ownedHost: true };
    }
    const root = container.host!;
    const home = separate ? this.createElement('div', 'split-panel-host') : root;
    if (separate) this.renderer.appendChild(root, home);
    this.remember(home);
    this.hostObserver?.observe(home);
    return { home, bodyHost: null, ownedHost: separate };
  }

  /** Rehomes the existing Angular shell and its views without replaying an opening. */
  movePanel(container: ContainerState<HTMLElement>): void {
    const entry = this.shells.get(container.key);
    if (!entry) return;
    this.cancelPanelGesture(container.key);
    const focus = this.document.activeElement;
    const restoreFocus = focus instanceof HTMLElement && entry.shell.contains(focus);
    this.completeTransition(container.key, true);
    entry.expandCleanup?.();
    entry.expandCleanup = null;
    this.removeLayout(entry);
    entry.display.stash.restore();
    this.detachBackdrop(entry);

    const previousHome = entry.home;
    const owned = entry.ownedHost;
    this.hostObserver?.unobserve(previousHome);
    const display = this.createDisplay(container);
    const home = this.createPanelHost(container, display.resolved);
    const ownerKey = container.containerKey ?? container.key;
    if (!container.stackEnabled) {
      this.prepared.get(ownerKey)?.stash.restore();
      this.prepared.delete(ownerKey);
    }
    moveNode(home.home, entry.shell, null, this.renderer);
    this.detachDialog(entry);
    if (owned) this.detach(previousHome);
    Object.assign(entry, home);
    entry.display = display;
    this.placeDialog(entry, container);
    this.syncBackdrop(entry);
    this.applyStatic(entry.display, this.staticElements(entry));
    this.bindPanelAppearance(entry, container);
    this.setVisible(entry, container.open);
    if (container.open) {
      this.opened.delete(container.key);
      this.opened.set(container.key, entry);
      this.applyLayout(entry, container);
    }
    this.updateBackdropStack();
    for (const ref of this.manager.getTabs(container.panelKey ?? container.key)) {
      const handle = ref._state.handle as AngularTabHandle | undefined;
      handle?.active.sync();
    }
    if (restoreFocus) focus.focus({ preventScroll: true });
  }

  unmountContainer(container: ContainerState<HTMLElement>): void {
    this.destroyShell(container.key);
  }

  /**
   * Re-applies the options of a container after a change: backdrop, and the mode when
   * `container.options` was replaced (reconfiguration).
   */
  applyContainerOptions(container: ContainerState<HTMLElement>): void {
    const entry = this.shells.get(container.key);
    if (!entry) return;
    if (
      entry.display.options !== container.options ||
      entry.display.panelRevision !== container.panelRevision
    ) {
      this.cancelPanelGesture(container.key);
      if (container.kind === 'custom' && container.stackEnabled && !entry.ownedHost) {
        this.movePanel(container);
        return;
      }
      this.completeTransition(container.key, true);
      const wasOpen = entry.modeCtx !== null;
      if (wasOpen) this.removeLayout(entry);
      entry.display.stash.restore();
      entry.display = this.createDisplay(container);
      const reposition = entry.dialogLayer || entry.display.resolved.layout === 'dialog';
      if (reposition) {
        entry.expandCleanup?.();
        entry.expandCleanup = null;
        this.placeDialog(entry, container);
      }
      this.syncBackdrop(entry);
      this.applyStatic(entry.display, this.staticElements(entry));
      if (entry.display.resolved.layout === 'toast')
        this.placeToastStack(entry.display.resolved.position);
      this.bindPanelAppearance(entry, container);
      if (wasOpen) {
        this.applyLayout(entry, container);
        this.updateBackdropStack();
      }
      if (reposition && container.expanded) entry.expandCleanup = this.expand(container, entry);
    }
  }

  panelGestureAxis(key: string): GestureAxis | null {
    const resolved = this.resolvedMode(key);
    if (
      !resolved?.gestures ||
      !(resolved.gestures.dismiss || resolved.gestures.snapPoints?.length)
    ) {
      return null;
    }
    if (resolved.layout === 'overlay' || resolved.layout === 'push')
      return gestureAxis(resolved.side);
    if (resolved.layout !== 'dialog') return null;
    const { vertical, horizontal } = resolved.position;
    if (vertical === 'top' || vertical === 'bottom') return gestureAxis(vertical);
    if (horizontal === 'left' || horizontal === 'right') return gestureAxis(horizontal);
    return null;
  }

  startPanelGesture(key: string, event: PointerEvent): void {
    if (this.gesture || !event.isPrimary || event.button !== 0) return;
    const info = this.panelGestureInfo(key);
    if (!info) return;
    const { entry, axis } = info;
    this.gestureSettles.get(entry.shell)?.cancel();
    const size = entry.shell.getBoundingClientRect()[axis.axis];
    const start = pointerCoordinate(axis, event);
    this.gesture = {
      ...info,
      key,
      pointerId: event.pointerId,
      start,
      last: start,
      lastTime: event.timeStamp,
      speed: 0,
      startSize: size,
      size,
      distance: 0,
      stash: new SplitStyleStash(this.domWriter),
      released: false,
    };
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
  }

  updatePanelGesture(event: PointerEvent): void {
    const drag = this.gesture;
    if (!drag || drag.released || drag.pointerId !== event.pointerId) return;
    const { entry, axis, stash } = drag;
    const position = pointerCoordinate(axis, event);
    const time = event.timeStamp - drag.lastTime;
    if (time > 0 && position !== drag.last) {
      drag.speed = (axis.sign * (position - drag.last)) / time;
      drag.last = position;
      drag.lastTime = event.timeStamp;
    }
    const outward = axis.sign * (position - drag.start);
    if (outward === 0 && drag.distance === 0 && drag.size === drag.startSize) return;
    const preview = gesturePosition(drag.startSize, outward, drag.stops, drag.dismiss);
    if (drag.stops.length) {
      const size = `${preview.size}px`;
      if (entry.dialogLayer) stash.set(entry.dialogLayer, `--split-dialog-${axis.axis}`, size);
      else if (entry.bodyHost) stash.set(entry.bodyHost, '--split-body-size', size);
      else {
        stash.set(entry.shell, '--split-size', size);
        if (entry.display.resolved.layout === 'push') stash.set(entry.home, axis.axis, size);
      }
    }
    const { x, y } = gestureOffset(axis, preview.distance);
    stash.set(entry.shell, 'translate', `${x}px ${y}px`);
    drag.distance = preview.distance;
    drag.size = preview.size;
  }

  async finishPanelGesture(event: PointerEvent): Promise<void> {
    const drag = this.gesture;
    if (!drag || drag.released || drag.pointerId !== event.pointerId) return;
    this.updatePanelGesture(event);
    drag.released = true;
    const { key, entry, axis, distance, size } = drag;
    const speed = event.timeStamp - drag.lastTime < 100 ? drag.speed : 0;
    if (drag.dismiss && shouldDismissGesture(distance, size, speed)) {
      const closed = await this.manager.dismissPanelByGesture(key, () => {
        this.cancelPanelGesture(key);
        if (drag.stops.length) this.manager.snapPanel(key, axis.axis, size);
        this.gestureExit.set(key, {
          from: gestureOffset(axis, distance),
          to: gestureOffset(axis, Math.max(size, distance) + 24),
        });
      });
      if (closed) return;
    }
    if (this.gesture !== drag) return;
    this.cancelPanelGesture(key);
    const stop = size !== drag.startSize ? closestStop(drag.stops, size) : undefined;
    if (stop !== undefined) this.manager.snapPanel(key, axis.axis, stop);
    this.settlePanelGesture(entry, axis, distance, size, stop ?? drag.startSize);
  }

  cancelPanelPointer(event: PointerEvent): void {
    const drag = this.gesture;
    if (drag && !drag.released && drag.pointerId === event.pointerId) {
      this.cancelPanelGesture(drag.key);
      this.settlePanelGesture(drag.entry, drag.axis, drag.distance, drag.size, drag.startSize);
    }
  }

  handlePanelGestureKey(key: string, event: KeyboardEvent): void {
    const info = this.panelGestureInfo(key);
    if (!info) return;
    const { entry, axis, stops, dismiss } = info;
    const arrows = axis.axis === 'width' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown'];
    const index = arrows.indexOf(event.key);
    if (index < 0) return;
    event.preventDefault();
    const outward = index === (axis.sign === 1 ? 1 : 0);
    const size = entry.shell.getBoundingClientRect()[axis.axis];
    const next = outward
      ? [...stops].reverse().find((stop) => stop < size - 1)
      : stops.find((stop) => stop > size + 1);
    if (next !== undefined) this.manager.snapPanel(key, axis.axis, next);
    else if (outward && dismiss) void this.manager.dismissPanelByGesture(key, () => {});
  }

  private panelGestureInfo(key: string) {
    const entry = this.shells.get(key);
    const record = this.manager.registry._get(key);
    const axis = this.panelGestureAxis(key);
    if (
      !entry ||
      !axis ||
      !record?.open ||
      record.expanded ||
      this.isTransitioning(key) ||
      this.manager.draggingTab ||
      this.manager.isClosingAll(key)
    )
      return null;
    const { resolved } = entry.display;
    const viewport = {
      width: this.document.documentElement.clientWidth,
      height: this.document.documentElement.clientHeight,
    };
    const area =
      (entry.dialogLayer?.parentElement !== this.document.body && resolved.kind !== 'body'
        ? this.panelAnchor(entry)?.getBoundingClientRect()
        : null) ?? viewport;
    const stops = [
      ...new Set(
        (resolved.gestures?.snapPoints ?? []).map((point) =>
          Math.min(
            area[axis.axis],
            resolveLength(point, axis.axis === 'width' ? 'x' : 'y', viewport, area) ?? 0,
          ),
        ),
      ),
    ]
      .filter((size) => size > 0)
      .sort((a, b) => a - b);
    return { entry, axis, stops, dismiss: resolved.gestures?.dismiss === true };
  }

  private cancelPanelGesture(key: string): void {
    if (this.gesture?.key !== key) return;
    this.gesture.stash.restore();
    this.gesture = undefined;
  }

  private settlePanelGesture(
    entry: SplitShellEntry,
    axis: GestureAxis,
    distance: number,
    fromSize: number,
    toSize: number,
  ): void {
    const { shell } = entry;
    if (!shell.animate || this.prefersReducedMotion() || (distance === 0 && fromSize === toSize))
      return;
    const { x, y } = gestureOffset(axis, distance);
    const ratio = toSize > 0 ? fromSize / toSize : 1;
    const scale = axis.axis === 'width' ? `${ratio} 1` : `1 ${ratio}`;
    const transformOrigin = {
      left: 'left center',
      right: 'right center',
      top: 'center top',
      bottom: 'center bottom',
    }[axis.side];
    this.gestureSettles.get(shell)?.cancel();
    const animation = shell.animate(
      [
        { translate: `${x}px ${y}px`, scale, transformOrigin },
        { translate: '0px 0px', scale: '1', transformOrigin },
      ],
      { duration: 160, easing: 'ease-out' },
    );
    this.gestureSettles.set(shell, animation);
  }

  /** Content element of a mounted container. */
  contentElement(key: string): HTMLElement | null {
    return this.shells.get(key)?.componentRef.instance.contentElement() ?? null;
  }

  syncContentAccessibility(
    key: string,
    showTabs: boolean,
    tabs: readonly { id: string; title: string }[],
  ): void {
    const content = this.contentElement(key);
    if (!content) return;
    for (const tab of tabs) {
      const panel = this.document.getElementById(`${tab.id}-panel`);
      if (!panel || !content.contains(panel)) continue;
      this.renderer.setAttribute(panel, 'role', showTabs ? 'tabpanel' : 'region');
      if (showTabs) {
        this.renderer.setAttribute(panel, 'aria-labelledby', `${tab.id}-tab`);
        this.renderer.removeAttribute(panel, 'aria-label');
      } else {
        this.renderer.removeAttribute(panel, 'aria-labelledby');
        this.renderer.setAttribute(panel, 'aria-label', tab.title);
      }
    }
  }

  /** Shell element of a mounted container. */
  shellElement(key: string): HTMLElement | null {
    return this.shells.get(key)?.shell ?? null;
  }

  /** Resolved mode of a mounted (or prepared) container. */
  resolvedMode(key: string): SplitResolvedMode | null {
    return (this.shells.get(key)?.display ?? this.prepared.get(key))?.resolved ?? null;
  }

  protected destroyShell(key: string): void {
    const entry = this.shells.get(key);
    if (!entry) return;
    entry.appearanceEffect?.destroy();
    this.cancelPanelGesture(key);
    this.gestureExit.delete(key);
    this.gestureSettles.get(entry.shell)?.cancel();
    try {
      this.cancelTransition(key);
      this.removeLayout(entry);
    } finally {
      this.syncScrollLock(entry);
    }
    entry.expandCleanup?.();
    this.hostObserver?.unobserve(entry.home);
    entry.display.stash.restore();
    entry.componentRef.destroy();
    this.detach(entry.shell);
    this.detachDialog(entry);
    if (entry.ownedHost) this.detach(entry.home);
    this.detachBackdrop(entry);
    this.opened.delete(key);
    this.updateBackdropStack();
    this.shells.delete(key);
  }

  // ------------------------------------------------------------ DOM writes (Renderer2)

  /** Creates an element with classes. */
  protected createElement(tag: string, ...classes: string[]): HTMLElement {
    const el = this.renderer.createElement(tag) as HTMLElement;
    for (const name of classes) this.renderer.addClass(el, name);
    return el;
  }

  /** Removes an element from its parent. */
  protected detach(el: Element): void {
    const parent = this.renderer.parentNode(el);
    if (parent) this.renderer.removeChild(parent, el);
  }

  protected setHidden(el: HTMLElement, hidden: boolean): void {
    this.renderer.setProperty(el, 'hidden', hidden);
  }

  protected toggleClass(el: Element, name: string, on: boolean): void {
    if (on) this.renderer.addClass(el, name);
    else this.renderer.removeClass(el, name);
  }

  private ensureLayer(): void {
    if (this.layerRef) return;
    this.layerRef = createComponent(SplitDropZoneLayerComponent, {
      environmentInjector: this.environmentInjector,
    });
    this.renderer.appendChild(this.document.body, this.layerRef.location.nativeElement);
    this.appRef.attachView(this.layerRef.hostView);
    this.unlistenBackdrop = this.renderer.listen(
      this.document,
      'click',
      (event: MouseEvent) => this.handleBackdropClick(event),
      { capture: true },
    );
  }

  // ------------------------------------------------------------ modes

  protected createDisplay(container: ContainerState<HTMLElement>): SplitContainerDisplay {
    return {
      resolved: this.resolver.resolve(container),
      options: container.options,
      panelRevision: container.panelRevision,
      stash: new SplitStyleStash(this.domWriter),
    };
  }

  private staticElements(entry: SplitShellEntry) {
    return { host: entry.home, shell: entry.shell, backdrop: entry.backdrop };
  }

  /** Detached elements need the same scope as the shell they belong to. */
  private bindPanelAppearance(
    entry: SplitShellEntry,
    container: ContainerState<HTMLElement>,
  ): void {
    entry.appearanceEffect?.destroy();
    const panelHost = container.containerKey === 'body-toast' ? entry.home : entry.bodyHost;
    const parts = [entry.dialogLayer ?? panelHost, entry.backdrop].filter(
      (element): element is HTMLElement => element != null,
    );
    if (!parts.length) return;
    const key = container.containerKey ?? container.key;
    for (const part of parts) {
      const name =
        part === entry.backdrop
          ? 'backdrop'
          : part === entry.dialogLayer
            ? 'dialog-layer'
            : part === entry.bodyHost
              ? 'body-host'
              : 'toast-item';
      this.renderer.setAttribute(part, 'data-split-part', name);
      this.renderer.setAttribute(part, 'data-container-key', key);
      if (container.panelKey)
        this.renderer.setAttribute(part, 'data-panel-key', container.panelKey);
    }
    const resolvedAppearance = computed(() => this.appearances.resolve(key, container.panelKey));
    entry.appearanceEffect = effect(
      (cleanup) => {
        const appearance = resolvedAppearance();
        const scopes = parts.map((part) => {
          const parent = part.parentElement;
          return !entry.bodyHost && parent && !entry.home.contains(parent)
            ? scopedAppearanceTokens(entry.home, parent)
            : {};
        });
        const stash = new SplitStyleStash(this.domWriter);
        for (const [index, part] of parts.entries()) {
          stash.addClass(part, ...toClassList(appearance.className));
          for (const [name, value] of Object.entries({
            ...scopes[index],
            ...appearance.variables,
          })) {
            if (
              typeof value === 'string' &&
              !(
                part === entry.backdrop &&
                entry.display.resolved.backdrop?.blur &&
                name === '--split-backdrop-filter'
              )
            ) {
              stash.set(part, name, value);
            }
          }
        }
        cleanup(() => stash.restore());
      },
      { injector: this.environmentInjector },
    );
  }

  /** Classes and styles of the mode that stay while the container exists. */
  protected applyStatic(
    display: SplitContainerDisplay,
    els: { host: HTMLElement; shell: HTMLElement | null; backdrop: HTMLElement | null },
  ): void {
    const { stash, resolved } = display;
    const { kind, layout, side, size } = resolved;
    const { host, shell, backdrop } = els;
    stash.restore();
    stash.addClass(
      host,
      kind === 'custom' && 'split-host',
      `split-layout--${layout}`,
      `split-side--${side}`,
      ...resolved.hostClass,
    );
    if (kind === 'body') stash.set(host, '--split-body-size', size ?? this.config.bodySize);
    const floating = kind === 'custom' && (layout === 'push' || layout === 'overlay');
    if (floating) {
      // The host does not take space while closed (push) or never does (overlay).
      const axis = axisOf(side);
      stash.set(host, 'flex', '0 0 auto');
      stash.set(host, axis, '0px');
      stash.set(host, `min-${axis}`, '0px');
      stash.set(host, 'overflow', layout === 'push' ? 'hidden' : 'visible');
      const view = this.document.defaultView;
      if (view && ['', 'static'].includes(view.getComputedStyle(host).position)) {
        stash.set(host, 'position', 'relative');
      }
    }
    if (shell) {
      stash.addClass(
        shell,
        `split-container--${kind}`,
        `split-layout--${layout}`,
        `split-side--${side}`,
        ...resolved.panelClass,
      );
      if (floating) {
        const horizontal = axisOf(side) === 'width';
        stash.set(shell, '--split-inset', PANEL_INSET[layout][side]!);
        stash.set(shell, '--split-w', horizontal ? 'var(--split-size)' : 'auto');
        stash.set(shell, '--split-h', horizontal ? 'auto' : 'var(--split-size)');
        if (layout === 'overlay' && size) stash.set(shell, '--split-size', size);
      }
    }
    if (shell && layout === 'inline') {
      if (resolved.width) stash.set(shell, 'width', resolved.width);
      if (resolved.height) stash.set(shell, 'height', resolved.height);
    }
    if (shell && layout === 'toast') {
      stash.set(host, 'width', size ?? this.config.bodySize);
      if (resolved.position.height) stash.set(shell, 'height', resolved.position.height);
    }
    if (backdrop) stash.addClass(backdrop, ...resolved.backdropClass);
  }

  private syncBackdrop(entry: SplitShellEntry): void {
    this.detachBackdrop(entry);
    const { backdrop } = entry.display.resolved;
    if (
      !backdrop ||
      !(backdrop.visible || backdrop.blockOutsideClick || backdrop.closeOnOutsideClick)
    )
      return;
    const parent = backdrop.viewport ? null : this.panelAnchor(entry);
    const target = parent ?? this.document.body;
    const panel = entry.dialogLayer ?? entry.bodyHost ?? entry.home;
    const layer = this.createElement('div', 'split-container-backdrop');
    if (entry.bodyHost) this.renderer.addClass(layer, 'split-body-backdrop');
    this.toggleClass(layer, 'split-container-backdrop--visible', backdrop.visible);
    this.toggleClass(layer, 'split-container-backdrop--blocking', backdrop.blockOutsideClick);
    const { color, opacity } = backdrop;
    if (backdrop.visible && (color !== undefined || opacity !== undefined)) {
      this.renderer.addClass(layer, 'split-container-backdrop--tinted');
      if (color !== undefined) this.domWriter.setStyle(layer, '--split-backdrop-tint', color);
      if (opacity !== undefined)
        this.domWriter.setStyle(layer, '--split-backdrop-tint-opacity', String(opacity));
    }
    if (backdrop.visible && backdrop.blur) {
      const radius = backdrop.blur === true ? 4 : backdrop.blur;
      this.domWriter.setStyle(layer, '--split-backdrop-filter', `blur(${radius}px)`);
    }
    this.domWriter.setStyle(layer, 'position', parent ? 'absolute' : 'fixed');
    this.renderer.setAttribute(layer, 'aria-hidden', 'true');
    if (parent) entry.releaseBackdropParent = this.anchorParent(parent);
    this.setHidden(layer, !!entry.shell.hidden);
    this.renderer.insertBefore(target, layer, panel.parentElement === target ? panel : null);
    entry.backdrop = layer;
  }

  private detachBackdrop(entry: SplitShellEntry): void {
    if (entry.backdrop) this.detach(entry.backdrop);
    entry.backdrop = null;
    entry.releaseBackdropParent?.();
    entry.releaseBackdropParent = undefined;
  }

  private handleBackdropClick(event: MouseEvent): void {
    const path = event.composedPath();
    const target = path[0];
    if (!(target instanceof Node)) return;

    for (const [key, entry] of [...this.opened].reverse()) {
      const config = entry.display.resolved.backdrop;
      const backdrop = entry.backdrop;
      if (path.includes(entry.shell)) return;
      if (!config || !backdrop || !(config.blockOutsideClick || config.closeOnOutsideClick))
        continue;
      if (backdrop !== target) {
        if (config.blockOutsideClick || !event.detail || !this.hitsBackdrop(backdrop, event))
          continue;
      }
      this.handleOutsideClick(key, entry, event);
      return;
    }
  }

  private hitsBackdrop(backdrop: HTMLElement, event: MouseEvent): boolean {
    // Hit-test the click with the pass-through backdrop temporarily enabled.
    // The event already has a target, so the original click can still reach it.
    const blocking = 'split-container-backdrop--blocking';
    this.renderer.addClass(backdrop, blocking);
    try {
      const { clientX, clientY } = event;
      let hit = this.document.elementFromPoint(clientX, clientY);
      while (hit?.shadowRoot) {
        const root = hit.shadowRoot;
        const inner = root.elementFromPoint(clientX, clientY);
        if (!inner || !root.contains(inner)) break;
        hit = inner;
      }
      return hit === backdrop;
    } finally {
      this.renderer.removeClass(backdrop, blocking);
    }
  }

  private handleOutsideClick(key: string, entry: SplitShellEntry, event: MouseEvent): void {
    const config = entry.display.resolved.backdrop;
    if (!config || !this.isConnected) return;
    if (config.blockOutsideClick) {
      event.preventDefault();
      event.stopPropagation();
    }
    const container = this.manager.registry._get(key);
    if (!container?.open) return;
    if (config.blockOutsideClick) {
      if (entry.dialogFocus && !entry.shell.contains(this.document.activeElement)) {
        entry.shell.focus({ preventScroll: true });
      }
      this.backdropClickSubject.next({
        key,
        panelKey: container.panelKey,
        containerKey: container.containerKey,
        originalEvent: event,
      });
    }
    if (this.manager.isClosingAll(key)) return;
    if (config.closeOnOutsideClick) {
      void this.manager
        .dismissFromBackdrop(key)
        .then((closed) => {
          if (!closed && config.blockOutsideClick && this.opened.get(key) === entry) {
            this.requestAttention(container);
          }
        })
        .catch((error: unknown) => this.reportError(error));
    } else if (config.blockOutsideClick) {
      this.requestAttention(container);
    }
  }

  private updateBackdropStack(): void {
    const overlays = [...this.opened.values()].filter(
      (entry) => entry.dialogLayer || entry.bodyHost || entry.backdrop,
    );
    const bodyOffsets = new Map<string, string[]>();
    for (const [index, entry] of overlays.entries()) {
      const distance = 2 * (overlays.length - index - 1);
      const panel = entry.dialogLayer ?? entry.bodyHost ?? entry.home;
      entry.layout.set(panel, 'z-index', `calc(var(--split-body-z-index) - ${distance})`);
      const mode = entry.display.resolved;
      if (entry.bodyHost && mode.layout === 'push') {
        const offsets = bodyOffsets.get(mode.side) ?? [];
        entry.layout.set(panel, mode.side, offsets.length ? `calc(${offsets.join(' + ')})` : '0px');
        offsets.push(mode.size ?? this.config.bodySize);
        bodyOffsets.set(mode.side, offsets);
      }
      if (entry.backdrop) {
        this.domWriter.setStyle(
          entry.backdrop,
          'z-index',
          `calc(var(--split-body-z-index) - ${distance + 1})`,
        );
      }
    }
    this.activeToastAnnouncer();
  }

  private placeToastStack(position: SplitContainerPosition): HTMLElement {
    if (!this.toasts) {
      const layer = this.createElement('div', 'split-toast-layer');
      const stack = this.createElement('div', 'split-toast-stack');
      this.renderer.setAttribute(layer, 'data-split-part', 'toast-layer');
      this.renderer.setAttribute(stack, 'data-split-part', 'toast-stack');
      this.renderer.setAttribute(stack, 'data-container-key', 'body-toast');
      this.renderer.appendChild(layer, stack);
      const appearance = effect(
        (cleanup) => {
          const { variables } = this.appearances.resolve('body-toast');
          const stash = new SplitStyleStash(this.domWriter);
          for (const name of ['--split-toast-z-index', '--split-toast-gap'] as const) {
            const value = variables?.[name];
            if (typeof value === 'string') stash.set(layer, name, value);
          }
          cleanup(() => stash.restore());
        },
        { injector: this.environmentInjector },
      );
      this.toasts = { layer, stack, appearance, announcer: this.createToastAnnouncer(layer) };
      this.renderer.appendChild(this.document.body, layer);
    }
    const { layer, stack } = this.toasts;
    const vertical = position.vertical ?? 'bottom';
    const horizontal = position.horizontal ?? 'right';
    const placement = stack.getAttribute('data-placement');
    if (placement && placement.startsWith('bottom-') !== (vertical === 'bottom')) {
      const active = this.document.activeElement;
      for (const item of Array.from(stack.children).reverse()) {
        moveNode(stack, item, null, this.renderer);
      }
      if (
        active instanceof HTMLElement &&
        stack.contains(active) &&
        this.document.activeElement !== active
      )
        active.focus({ preventScroll: true });
    }
    this.renderer.setAttribute(stack, 'data-placement', `${vertical}-${horizontal}`);
    this.domWriter.setStyle(
      stack,
      'align-self',
      { top: 'start', center: 'center', bottom: 'end' }[vertical],
    );
    this.domWriter.setStyle(stack, 'justify-items', horizontal);
    this.setFloatingMargin(layer, position.margin ?? '1rem');
    stack.scrollTop = vertical === 'bottom' ? stack.scrollHeight : 0;
    this.activeToastAnnouncer();
    return stack;
  }

  private createToastAnnouncer(parent: HTMLElement): HTMLElement {
    const region = this.createElement('div', 'split-toast-announcer');
    this.renderer.setAttribute(region, 'aria-live', 'polite');
    this.renderer.setAttribute(region, 'aria-atomic', 'true');
    this.renderer.appendChild(parent, region);
    return region;
  }

  private activeToastAnnouncer(): HTMLElement | undefined {
    if (!this.toasts) return;
    const { stack, announcer } = this.toasts;
    const modal = [...this.opened.values()].reverse().find((entry) => entry.dialogFocus);
    const focus = modal?.dialogFocus;
    if (!modal || !focus) {
      this.renderer.removeAttribute(stack, 'inert');
      return announcer;
    }
    this.renderer.setAttribute(stack, 'inert', '');
    return (focus.announcer ??= this.createToastAnnouncer(modal.shell));
  }

  private announceToast(key: string): void {
    const ref = this.manager.getTabs(key)[0];
    const handle = ref?._state.handle as AngularTabHandle | undefined;
    if (!handle?.announceTitle || !ref.title.trim()) return;
    this.pendingToastAnnouncements.add(ref);
    if (this.toastAnnouncementTimer !== undefined) return;
    const announcer = this.activeToastAnnouncer();
    if (announcer) this.renderer.setProperty(announcer, 'textContent', '');
    this.toastAnnouncementTimer = setTimeout(() => {
      this.toastAnnouncementTimer = undefined;
      const message = [...this.pendingToastAnnouncements]
        .filter((toast) => toast.isOpen && toast.containerKey === 'body-toast')
        .map((toast) => toast.title.trim())
        .filter(Boolean)
        .join('. ');
      this.pendingToastAnnouncements.clear();
      const region = this.activeToastAnnouncer();
      if (region && message) this.renderer.setProperty(region, 'textContent', message);
    }, 100);
  }

  private placeDialog(entry: SplitShellEntry, container: ContainerState<HTMLElement>): void {
    const { shell, home, display } = entry;
    const document = this.document;
    const { position, layout, size, backdrop } = display.resolved;
    const parent = position.viewport === false ? this.panelAnchor(entry) : null;
    const target = parent ?? document.body;

    if (layout !== 'dialog') {
      if (entry.dialogLayer) moveNode(home, shell, null, this.renderer);
      this.detachDialog(entry);
      if (entry.bodyHost) this.setHidden(entry.bodyHost, !!shell.hidden);
      return;
    }
    if (entry.dialogLayer) {
      moveNode(home, shell, null, this.renderer);
      this.detachDialog(entry);
    }
    const layer = this.createElement('div', 'split-dialog-layer');
    entry.dialogLayer = layer;
    if (parent) entry.releaseDialogParent = this.anchorParent(parent);
    this.setHidden(layer, !!shell.hidden);
    if (entry.bodyHost) this.setHidden(entry.bodyHost, true);
    this.renderer.setAttribute(shell, 'role', 'dialog');
    this.renderer.setAttribute(shell, 'aria-label', container.label.trim() || container.key);
    if (backdrop?.viewport && backdrop.blockOutsideClick)
      this.renderer.setAttribute(shell, 'aria-modal', 'true');
    const vertical = { top: 'start', center: 'center', bottom: 'end' } as const;
    const set = (property: string, value: string) =>
      this.domWriter.setStyle(layer, property, value);
    set('position', parent ? 'absolute' : 'fixed');
    set('justify-items', position.horizontal ?? 'center');
    set('align-items', vertical[position.vertical ?? 'center']);
    this.setFloatingMargin(layer, position.margin ?? '1rem');
    set('--split-dialog-width', size ?? this.config.bodySize);
    set('--split-dialog-height', position.height ?? 'auto');
    this.renderer.appendChild(target, layer);
    moveNode(layer, shell, null, this.renderer);
  }

  private setFloatingMargin(
    layer: HTMLElement,
    margin: NonNullable<SplitContainerPosition['margin']>,
  ): void {
    const length = (value: string | number) => (typeof value === 'number' ? `${value}px` : value);
    if (typeof margin === 'object') {
      for (const side of ['top', 'right', 'bottom', 'left'] as const) {
        this.domWriter.setStyle(layer, `padding-${side}`, length(margin[side] ?? 0));
      }
    } else {
      this.domWriter.setStyle(layer, 'padding', length(margin));
    }
  }

  private detachDialog(entry: SplitShellEntry): void {
    if (!entry.dialogLayer) return;
    this.detach(entry.dialogLayer);
    entry.dialogLayer = undefined;
    entry.releaseDialogParent?.();
    entry.releaseDialogParent = undefined;
    for (const attribute of ['role', 'aria-modal', 'aria-label']) {
      this.renderer.removeAttribute(entry.shell, attribute);
    }
  }

  private panelAnchor(entry: SplitShellEntry): HTMLElement | null {
    const parent = entry.home.parentElement;
    return entry.ownedHost && !entry.bodyHost ? (parent?.parentElement ?? parent) : parent;
  }

  private anchorParent(parent: HTMLElement): () => void {
    let anchor = this.positionedParents.get(parent);
    if (!anchor) {
      const styles = new SplitStyleStash(this.domWriter);
      const position = this.document.defaultView?.getComputedStyle(parent).position;
      if (!position || position === 'static') styles.set(parent, 'position', 'relative');
      anchor = { users: 0, styles };
      this.positionedParents.set(parent, anchor);
    }
    const entry = anchor;
    entry.users++;
    return () => {
      if (--entry.users) return;
      entry.styles.restore();
      this.positionedParents.delete(parent);
    };
  }

  protected elements(entry: SplitShellEntry): SplitContainerElements {
    const { resolved } = entry.display;
    let pushTarget: HTMLElement | null = null;
    if (resolved.kind === 'body' && resolved.layout === 'push') {
      const target = resolved.pushTarget;
      pushTarget =
        typeof target === 'string'
          ? this.document.querySelector<HTMLElement>(target)
          : (target ?? null);
      if (!pushTarget) {
        if (target) console.warn(`[split-window] pushTarget not found: ${String(target)}`);
        pushTarget = this.document.body;
      }
    }
    return {
      shell: entry.shell,
      host: entry.home,
      backdrop: resolved.backdrop?.visible ? entry.backdrop : null,
      pushTarget,
    };
  }

  /** Applies the open layout of the mode. */
  protected applyLayout(entry: SplitShellEntry, container: ContainerState<HTMLElement>): void {
    const { resolved } = entry.display;
    const ctx: SplitModeContext = {
      container,
      kind: resolved.kind,
      layout: resolved.layout,
      side: resolved.side,
      size: resolved.size,
      elements: this.elements(entry),
      document: this.document,
      body: this.document.body,
      documentRoot: this.document.documentElement,
      measure: (el) => el.getBoundingClientRect(),
      computedStyle: (el, property) =>
        this.document.defaultView?.getComputedStyle(el).getPropertyValue(property).trim() ?? '',
      styles: entry.layout,
      data: {},
    };
    entry.modeCtx = ctx;
    entry.layout.addClass(entry.home, 'split-host--open');
    resolved.mode.open(ctx);
    this.syncScrollLock(entry, container);
    if (entry.backdrop && !entry.dialogLayer && !entry.bodyHost) {
      const { home, layout } = entry;
      const position = this.document.defaultView?.getComputedStyle(home).position;
      if (!position || position === 'static') layout.set(home, 'position', 'relative');
      if (resolved.layout === 'overlay') layout.set(entry.shell, 'z-index', 'auto');
    }
    if (entry.dialogLayer && resolved.backdrop?.viewport && resolved.backdrop.blockOutsideClick) {
      const active = this.document.activeElement;
      const previous =
        active instanceof HTMLElement && !entry.shell.contains(active) ? active : null;
      const trap = this.focusTraps.create(entry.shell);
      entry.dialogFocus = { trap, previous };
      entry.shell.focus({ preventScroll: true });
    }
  }

  private syncScrollLock(entry: SplitShellEntry, container?: ContainerState<HTMLElement>): void {
    const target = container
      ? scrollLockTarget(this.document, container.host, entry.display.resolved.scrollLock)
      : null;
    const previous = entry.scrollLock;
    if (target === (previous?.target ?? null)) return;
    entry.scrollLock = target ? { target, release: lockScroll(target, this.domWriter) } : undefined;
    previous?.release();
  }

  /** Removes the open layout of the mode. */
  protected removeLayout(entry: SplitShellEntry): void {
    const ctx = entry.modeCtx;
    if (!ctx) return;
    try {
      entry.display.resolved.mode.close(ctx);
    } finally {
      entry.layout.restore();
      entry.modeCtx = null;
      const focus = entry.dialogFocus;
      entry.dialogFocus = undefined;
      if (focus) {
        if (focus.announcer) this.detach(focus.announcer);
        focus.trap.destroy();
        this.activeToastAnnouncer();
        focus.previous?.focus({ preventScroll: true });
      }
    }
  }

  private setVisible(entry: SplitShellEntry, visible: boolean): void {
    this.setHidden(entry.shell, !visible);
    if (entry.bodyHost) this.setHidden(entry.bodyHost, !visible || !!entry.dialogLayer);
    if (entry.display.resolved.layout === 'toast') this.setHidden(entry.home, !visible);
    if (entry.dialogLayer) this.setHidden(entry.dialogLayer, !visible);
    if (entry.backdrop) this.setHidden(entry.backdrop, !visible);
  }

  // ------------------------------------------------------------ transition hooks

  override setContainerOpen(
    container: ContainerState<HTMLElement>,
    open: boolean,
  ): void | Promise<void> {
    const entry = this.shells.get(container.key);
    if (!open || entry?.display.resolved.layout !== 'toast' || !entry.display.resolved.animated)
      return super.setContainerOpen(container, open);

    // Toast height comes from the Content, which the manager renders in the same turn.
    return Promise.resolve()
      .then(() => {
        if (container.open && this.shells.get(container.key) === entry)
          return super.setContainerOpen(container, true);
      })
      .catch((error: unknown) => this.reportError(error));
  }

  protected isMounted(container: ContainerState<HTMLElement>): boolean {
    return this.shells.has(container.key);
  }

  protected isEntered(container: ContainerState<HTMLElement>): boolean {
    return !!this.shells.get(container.key)?.modeCtx;
  }

  protected enter(container: ContainerState<HTMLElement>): void {
    const entry = this.shells.get(container.key);
    if (!entry) return;
    const layer = entry.dialogLayer ?? entry.bodyHost;
    if (layer?.parentElement) {
      moveNode(layer.parentElement, layer, null, this.renderer);
      if (entry.backdrop?.parentElement === layer.parentElement) {
        moveNode(layer.parentElement, entry.backdrop, layer, this.renderer);
      }
    }
    this.opened.delete(container.key);
    this.opened.set(container.key, entry);
    this.setVisible(entry, true);
    this.applyLayout(entry, container);
    this.updateBackdropStack();
    if (entry.display.resolved.layout === 'toast') {
      this.scrollToastStack(entry.display.resolved.position.vertical);
      this.announceToast(container.key);
    }
  }

  protected leave(container: ContainerState<HTMLElement>): void {
    const entry = this.shells.get(container.key);
    if (!entry) return;
    const ctx = entry.modeCtx;
    this.opened.delete(container.key);
    try {
      this.removeLayout(entry);
    } finally {
      this.setVisible(entry, false);
      this.syncScrollLock(entry);
      this.updateBackdropStack();
    }
    if (ctx) entry.display.resolved.mode.hidden(ctx);
  }

  protected override beforeTransition(container: ContainerState<HTMLElement>): void {
    this.applyContainerOptions(container);
  }

  /** Keeps the last tab and the strip on screen, without interaction, while hiding. */
  protected override setLeaving(container: ContainerState<HTMLElement>, leaving: boolean): void {
    const entry = this.shells.get(container.key);
    if (!entry) return;
    this.toggleClass(entry.shell, 'split-container--leaving', leaving);
    if (leaving) {
      entry.componentRef.instance.freeze();
      this.renderer.setAttribute(entry.shell, 'inert', '');
    } else {
      this.renderer.removeAttribute(entry.shell, 'inert');
      entry.componentRef.instance.unfreeze();
    }
  }

  protected override setAnimating(container: ContainerState<HTMLElement>, on: boolean): void {
    const shell = this.shells.get(container.key)?.shell;
    if (shell) this.toggleClass(shell, 'split-animating', on);
  }

  protected override afterShown(container: ContainerState<HTMLElement>): void {
    const ctx = this.shells.get(container.key)?.modeCtx;
    if (ctx) this.shells.get(container.key)!.display.resolved.mode.shown(ctx);
  }

  protected override prefersReducedMotion(): boolean {
    return !!this.document.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  }

  protected transitionPlan(
    container: ContainerState<HTMLElement>,
    phase: 'show' | 'hide',
  ): SplitTransitionPlan<HTMLElement> | null {
    const entry = this.shells.get(container.key);
    const ctx = entry?.modeCtx;
    if (!entry || !ctx) return null;
    const { resolved } = entry.display;
    if (phase === 'hide') {
      this.cancelPanelGesture(container.key);
      this.gestureSettles.get(entry.shell)?.cancel();
    }
    const gesture = phase === 'hide' ? this.gestureExit.get(container.key) : undefined;
    this.gestureExit.delete(container.key);
    const motion = this.phaseAnimation(resolved, phase);
    if (!motion) return null;
    const { from, to } = resolved.mode.frames(ctx, phase);
    const push = resolved.layout === 'push';
    return {
      engine: motion.engine,
      descriptor: motion.descriptor,
      context: {
        layout: resolved.layout,
        side: resolved.side,
        size: resolved.size,
        elements: ctx.elements,
        from,
        to,
        properties: {
          host: push && resolved.kind === 'custom' ? axisOf(resolved.side) : null,
          push: push && resolved.kind === 'body' ? `padding-${resolved.side}` : null,
        },
        options: motion.options,
        gesture,
      },
    };
  }

  protected override attentionPlan(
    container: ContainerState<HTMLElement>,
  ): SplitTransitionPlan<HTMLElement> | null {
    const entry = this.shells.get(container.key);
    const ctx = entry?.modeCtx;
    if (!entry || !ctx) return null;
    const { resolved } = entry.display;
    const motion = this.phaseAnimation(resolved, 'attention');
    if (!motion) return null;
    const frame = resolved.mode.frames(ctx, 'show').to;
    return {
      engine: motion.engine,
      descriptor: motion.descriptor,
      context: {
        layout: resolved.layout,
        side: resolved.side,
        size: resolved.size,
        elements: { ...ctx.elements, backdrop: null, pushTarget: null },
        from: frame,
        to: frame,
        properties: { host: null, push: null },
        options: motion.options,
      },
    };
  }

  private phaseAnimation(resolved: SplitResolvedMode, phase: 'show' | 'hide' | 'attention') {
    if (!resolved.animated || resolved.animation === false) return null;
    const input = resolved.animation;
    const name = typeof input === 'string' ? input : undefined;
    const definition = typeof input === 'string' ? this.animationDescriptors.get(input) : input;
    const descriptor = animationPhase(definition, phase);
    if (definition && !descriptor) return null;
    const engine = this.animationEngineFor(resolved);
    if (!engine) return null;

    if (name && !definition && !engine.hasPreset?.(name, phase)) {
      // Engine-local presets can define only some phases; skip phases they do not support.
      if (
        phase === 'attention' ||
        engine.hasPreset?.(name, 'show') ||
        engine.hasPreset?.(name, 'hide')
      )
        return null;
      this.reportError(
        new SplitInvalidOptionError('animation', name, 'nome de uma animação registrada'),
      );
      return null;
    }
    if (
      !input &&
      (phase === 'attention' ||
        !(engine.hasNativeMotion?.() ?? typeof engine.animate === 'function'))
    )
      return null;

    return {
      engine,
      descriptor,
      options: {
        preset: name ?? descriptor?.name ?? 'custom',
        origin: resolved.side,
        distance: '100%',
        scale: 0.9,
        ...descriptor?.timing,
        respectReducedMotion: descriptor?.timing?.respectReducedMotion ?? true,
      },
    };
  }

  /**
   * Engine of a transition, resolved now: engines registered after the container was set up
   * count. `null` when the container does not animate. An unknown engine name is reported
   * and the transition uses the noop engine.
   */
  protected animationEngineFor(
    resolved: SplitResolvedMode,
  ): SplitAnimationEngine<HTMLElement> | null {
    if (!resolved.animated) return null;
    try {
      return this.animationEngines.resolve(resolved.engine);
    } catch (error) {
      this.reportError(error);
      return this.animationEngines.resolve('none');
    }
  }

  protected destroyTab(handle: unknown): void {
    const h = handle as AngularTabHandle;
    h.appearanceEffect?.destroy();
    this.detach(h.panel);
    h.view?.destroy(); // also detaches it from the ApplicationRef
    h.containerKey = null;
  }

  detachTab(handle: unknown): void | Promise<void> {
    const h = handle as AngularTabHandle;
    return this.afterExit(handle, () => {
      this.deactivate(handle);
      this.detach(h.panel);
      h.containerKey = null;
      h.active.sync();
    });
  }

  initializeTab(handle: unknown): void {
    const { cd, view, ref } = handle as AngularTabHandle;
    if (!cd || !view) return;
    cd.reattach();
    try {
      view.detectChanges();
    } finally {
      if (!ref.isActive) cd.detach();
    }
  }

  protected containerOfTab(handle: unknown): string | null {
    return (handle as AngularTabHandle).containerKey;
  }

  // ------------------------------------------------------------ tabs

  createTab(
    content: SplitContent,
    tab: TabState,
    ref: SplitWindowRef,
    options: SplitWindowOptions | undefined,
  ): AngularTabHandle {
    const active = new SplitActiveContentRef(ref);
    const panel = this.createElement('div', 'split-tab-panel');
    this.renderer.setAttribute(panel, 'id', `${tab.id}-panel`);
    this.renderer.setAttribute(panel, 'data-split-part', 'tab-content');
    this.renderer.setAttribute(panel, 'data-split-content-id', tab.id);
    this.renderer.setAttribute(panel, 'role', 'tabpanel');
    this.renderer.setAttribute(panel, 'aria-labelledby', `${tab.id}-tab`);
    this.setHidden(panel, true);
    const handle: AngularTabHandle = {
      ref,
      panel,
      view: null,
      componentRef: null,
      cd: null,
      active,
      containerKey: null,
      announceTitle: options?.title !== undefined,
    };
    if (!this.isBrowser) return handle;

    const parent = options?.injector ?? this.environmentInjector;
    const environmentInjector = parent.get(EnvironmentInjector, this.environmentInjector);
    const panelRef = new SplitActivePanelRef(active);
    const containerRef = new SplitActiveContainerRef(active);
    const elementInjector = Injector.create({
      providers: [
        { provide: SplitActiveContentRef, useValue: active },
        { provide: SplitActivePanelRef, useValue: panelRef },
        { provide: SplitActiveContainerRef, useValue: containerRef },
      ],
      parent,
    });
    if (content instanceof TemplateRef) {
      const context: SplitTemplateContext = {
        $implicit: active,
        window: active,
        content: active,
        panel: panelRef,
        container: containerRef,
      };
      const view: EmbeddedViewRef<SplitTemplateContext> = content.createEmbeddedView(
        context,
        elementInjector,
      );
      for (const node of view.rootNodes) this.renderer.appendChild(panel, node);
      handle.view = view;
      handle.cd = view;
    } else {
      const componentRef = createComponent(content, { environmentInjector, elementInjector });
      for (const [name, value] of Object.entries(options?.inputs ?? {}))
        componentRef.setInput(name, value);
      this.renderer.appendChild(panel, componentRef.location.nativeElement);
      handle.componentRef = componentRef;
      handle.view = componentRef.hostView;
      handle.cd = componentRef.injector.get(ChangeDetectorRef);
      ref._setComponentInstance(componentRef.instance);
    }
    this.appRef.attachView(handle.view);
    const resolvedAppearance = computed(() => this.appearances.at({ tabId: tab.id }));
    handle.appearanceEffect = effect(
      (cleanup) => {
        const appearance = resolvedAppearance();
        const stash = new SplitStyleStash(this.domWriter);
        stash.addClass(panel, ...toClassList(appearance.className));
        for (const [name, value] of Object.entries(appearance.variables ?? {})) {
          if (typeof value === 'string') stash.set(panel, name, value);
        }
        cleanup(() => stash.restore());
      },
      { injector: this.environmentInjector },
    );
    // Inactive until the core activates it.
    handle.cd.detach();
    return handle;
  }

  attach(handle: unknown, container: ContainerState<HTMLElement>): void {
    const h = handle as AngularTabHandle;
    h.containerKey = container.key;
    const content = this.contentElement(container.key);
    if (content) this.renderer.appendChild(content, h.panel);
    h.active.sync();
  }

  move(handle: unknown, to: ContainerState<HTMLElement>): void {
    const h = handle as AngularTabHandle;
    h.containerKey = to.key;
    const content = this.contentElement(to.key);
    if (content) moveNode(content, h.panel, null, this.renderer);
    h.active.sync();
  }

  activate(handle: unknown): void {
    const h = handle as AngularTabHandle;
    this.setHidden(h.panel, false);
    if (!h.cd || !h.view) return;
    h.cd.reattach();
    h.cd.markForCheck();
    try {
      // The host owns the component's lifecycle hooks and checks the template in order.
      h.view.detectChanges();
    } catch (error) {
      console.error('[split-window] erro ao renderizar a aba', error);
    }
    const entry = h.containerKey ? this.shells.get(h.containerKey) : undefined;
    if (entry?.modeCtx?.layout === 'toast')
      this.scrollToastStack(entry.display.resolved.position.vertical);
  }

  private scrollToastStack(vertical: SplitContainerPosition['vertical']): void {
    const stack = this.toasts?.stack;
    if (stack) stack.scrollTop = vertical === 'bottom' ? stack.scrollHeight : 0;
  }

  deactivate(handle: unknown): void {
    const h = handle as AngularTabHandle;
    this.setHidden(h.panel, true);
    h.cd?.detach();
  }

  /**
   * `SplitWindowRef.setInputData`: `setInput` for each input the component declares. An
   * inactive tab gets the values when it is activated again.
   */
  setInputs(handle: unknown, inputs: Readonly<Record<string, unknown>>): void {
    const { componentRef } = handle as AngularTabHandle;
    if (!componentRef) return; // template or server
    for (const [name, value] of this.resolveInputParams(inputs, componentRef.componentType)) {
      componentRef.setInput(name, value);
    }
  }

  /**
   * Entries of `data` that are inputs of `componentType`, skipping `undefined` values. Keys
   * may be the property or the template name (alias); the yielded name is always the
   * template name, the one `ComponentRef.setInput` expects.
   */
  protected *resolveInputParams(
    data: Readonly<Record<string, unknown>>,
    componentType: Type<unknown>,
  ): Generator<[name: string, value: unknown]> {
    const names = new Map<string, string>();
    for (const { propName, templateName } of reflectComponentType(componentType)?.inputs ?? []) {
      names.set(propName, templateName);
      names.set(templateName, templateName);
    }
    for (const [key, value] of Object.entries(data)) {
      const name = names.get(key);
      if (value !== undefined && name !== undefined) yield [name, value];
    }
  }

  // ------------------------------------------------------------ full screen

  setExpanded(container: ContainerState<HTMLElement>, expanded: boolean): void {
    const entry = this.shells.get(container.key);
    if (!entry) return;
    entry.expandCleanup?.();
    entry.expandCleanup = null;
    if (expanded) entry.expandCleanup = this.expand(container, entry);
  }

  protected expand(container: ContainerState<HTMLElement>, entry: SplitShellEntry): () => void {
    const win = this.document.defaultView!;
    const options = container.options.expand === false ? {} : (container.options.expand ?? {});
    const { shell } = entry;
    const originalParent = shell.parentElement ?? entry.home;
    const originalNext = shell.nextSibling;
    let movedToLayer = false;
    const appearance = new SplitStyleStash(this.domWriter);

    const boundsRect = (): SplitRect => {
      const viewport = { x: 0, y: 0, width: win.innerWidth, height: win.innerHeight };
      const bounds = options.bounds ?? 'viewport';
      if (bounds === 'viewport') return viewport;
      if (typeof bounds === 'function') return toRect(bounds());
      const element = typeof bounds === 'string' ? this.document.querySelector(bounds) : bounds;
      return element ? toRect(element.getBoundingClientRect()) : viewport;
    };
    const apply = () => {
      const area = boundsRect();
      const viewport = { width: win.innerWidth, height: win.innerHeight };
      const rect = computeExpandedRect(area, {
        maxWidth: resolveLength(options.maxWidth, 'x', viewport, area),
        maxHeight: resolveLength(options.maxHeight, 'y', viewport, area),
        margin: options.margin,
        align: options.align,
      });
      const styles: Record<string, string> = {
        position: 'fixed',
        left: `${rect.x}px`,
        top: `${rect.y}px`,
        width: `${rect.width}px`,
        height: `${rect.height}px`,
      };
      for (const [prop, value] of Object.entries(styles)) {
        this.renderer.setStyle(shell, prop, value, RendererStyleFlags2.DashCase);
      }
      // An ancestor with transform/filter/contain/... makes `fixed` relative to it.
      if (!movedToLayer && !rectsMatch(toRect(shell.getBoundingClientRect()), rect)) {
        const layer = this.getExpandLayer();
        const variables = scopedAppearanceTokens(originalParent, layer);
        moveNode(layer, shell, null, this.renderer);
        for (const [name, value] of Object.entries(variables)) appearance.set(layer, name, value);
        movedToLayer = true;
      }
    };

    this.renderer.addClass(shell, 'split-container--expanded');
    this.renderer.addClass(entry.home, 'split-host--expanded');
    apply();
    if (!shell.contains(this.document.activeElement)) shell.focus({ preventScroll: true });

    const onResize = () => apply();
    const unlistenResize = this.renderer.listen('window', 'resize', onResize);
    const bounds = options.bounds;
    const boundsElement =
      typeof bounds === 'string' && bounds !== 'viewport'
        ? this.document.querySelector(bounds)
        : bounds instanceof HTMLElement
          ? bounds
          : null;
    const observer =
      boundsElement && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    if (boundsElement) observer?.observe(boundsElement);

    return () => {
      unlistenResize();
      observer?.disconnect();
      appearance.restore();
      this.renderer.removeClass(shell, 'split-container--expanded');
      this.renderer.removeClass(entry.home, 'split-host--expanded');
      for (const prop of ['position', 'left', 'top', 'width', 'height']) {
        this.renderer.removeStyle(shell, prop, RendererStyleFlags2.DashCase);
      }
      if (movedToLayer) {
        moveNode(
          originalParent,
          shell,
          originalNext && originalNext.parentNode === originalParent ? originalNext : null,
          this.renderer,
        );
      }
    };
  }

  private getExpandLayer(): HTMLElement {
    if (!this.expandLayer) {
      this.expandLayer = this.createElement('div', 'split-expand-layer');
      this.renderer.appendChild(this.document.body, this.expandLayer);
    }
    return this.expandLayer;
  }

  // ------------------------------------------------------------ drag and drop

  /**
   * Called from `cdkDragStarted`, which the CDK emits before measuring connected lists:
   * shows the floating zones and connects the source strip to the valid targets.
   */
  startDrag(ref: SplitWindowRef, sourceList: CdkDropList<SplitDropListData>): void {
    const manager = this.manager;
    manager.beginDrag(ref);
    if (manager.getExpandedContainer() !== null) {
      sourceList.connectedTo = [];
      return;
    }
    const targets = manager.getDropTargets(ref);
    const source = this.shells.get(sourceList.data?.key ?? ref.containerKey ?? '');
    const backdrop = source?.display.resolved.backdrop;
    const zones = targets
      .filter((t) => !t.container.open)
      .map((t) => this.floatingZone(t.container))
      .filter((z): z is SplitFloatingZone => z !== null);
    if (backdrop?.viewport && backdrop.blockOutsideClick) {
      const view = this.document.defaultView!;
      const covered = targets.filter((t) => t.container.open);
      const width = Math.min(240, view.innerWidth - 32);
      const height = Math.min(48, (view.innerHeight - 32) / Math.max(1, covered.length));
      covered.forEach((t, index) =>
        zones.push({
          key: t.key,
          label: t.container.name ?? t.container.label,
          rect: { x: view.innerWidth - width - 16, y: 16 + index * height, width, height },
        }),
      );
    }
    this.floatingZones.set(zones);
    this.layerRef?.changeDetectorRef.detectChanges();

    const ids: string[] = [];
    for (const t of targets) {
      if (!t.container.open || !this.shells.has(t.key)) continue;
      ids.push(stripListId(t.key), contentListId(t.key));
    }
    for (const zone of zones) ids.push(floatListId(zone.key));
    sourceList.connectedTo = ids;
  }

  /** Handles a drop on any list of the library and ends the drag. */
  handleDrop(event: CdkDragDrop<SplitDropListData, SplitDropListData, SplitWindowRef>): void {
    const manager = this.manager;
    const ref = event.item.data;
    const target = event.container.data;
    let moved = false;
    if (event.isPointerOverContainer && ref.isOpen) {
      if (target.kind === 'strip') {
        moved = manager.moveTab(ref, target.key, event.currentIndex, 'drag');
      } else if (target.registration || target.key !== event.previousContainer.data.key) {
        const registration =
          target.registration && manager.registry.hasContainer(target.key)
            ? manager.registry.assertExists(target.key)
            : undefined;
        moved = manager.moveTab(ref, target.key, undefined, 'drag', registration);
      }
    }
    manager.endDrag(ref, moved);
    this.floatingZones.set([]);
  }

  cancelDrag(): void {
    if (!this.isBrowser) return;
    // Synthetic pointer-up events have no Renderer2 equivalent: dispatched on the document.
    const init = { bubbles: true, cancelable: true, clientX: -10000, clientY: -10000 };
    this.document.dispatchEvent(new MouseEvent('mouseup', init));
    try {
      const touch = new Touch({
        identifier: 0,
        target: this.document.body,
        clientX: -10000,
        clientY: -10000,
      });
      this.document.dispatchEvent(
        new TouchEvent('touchend', { bubbles: true, changedTouches: [touch] }),
      );
    } catch {
      // Touch events are not constructible in this browser
    }
  }

  private floatingZone(container: ContainerState<HTMLElement>): SplitFloatingZone | null {
    const config = this.config;
    const win = this.document.defaultView!;
    const size = {
      width: container.options.closedDropZone?.width ?? config.closedDropZone.width,
      height: container.options.closedDropZone?.height ?? config.closedDropZone.height,
    };
    const host = container.host;
    let hostInfo: { rect: SplitRect; displayed: boolean } | null = null;
    if (host && host.isConnected) {
      const rect = toRect(host.getBoundingClientRect());
      // A collapsed host (push/overlay layouts) counts as not displayed.
      const displayed = host.getClientRects().length > 0 && rect.width > 0 && rect.height > 0;
      if (displayed) this.remember(host);
      hostInfo = { rect, displayed };
    }
    const anchor = container.options.closedDropZoneAnchor;
    const rect =
      container.kind === 'body' && container.side === null
        ? { x: (win.innerWidth - size.width) / 2, y: win.innerHeight - size.height - 12, ...size }
        : computeClosedDropZoneRect({
            size,
            viewport: { x: 0, y: 0, width: win.innerWidth, height: win.innerHeight },
            bodySide: container.side,
            host: hostInfo,
            lastKnownRect: host ? (this.lastKnownRects.get(host) ?? null) : null,
            anchorRect: anchor?.isConnected ? toRect(anchor.getBoundingClientRect()) : null,
          });
    return rect
      ? { key: container.key, label: container.label, rect, registration: !container.panelKey }
      : null;
  }

  private remember(host: HTMLElement): void {
    if (!host.isConnected || host.getClientRects().length === 0) return;
    const rect = host.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return; // collapsed host
    this.lastKnownRects.set(host, toRect(rect));
  }
}

export const stripListId = (key: string) => `split-strip-${key}`;
export const contentListId = (key: string) => `split-content-${key}`;
export const floatListId = (key: string) => `split-float-${key}`;
