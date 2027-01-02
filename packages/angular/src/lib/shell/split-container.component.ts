import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  ViewEncapsulation,
  computed,
  inject,
  input,
  signal,
  viewChild,
  type OnInit,
} from '@angular/core';
import { CdkDropList, type CdkDrag, type CdkDragDrop } from '@angular/cdk/drag-drop';
import { NgTemplateOutlet } from '@angular/common';
import { filter } from 'rxjs';
import type { SplitContainerView, SplitWindowRef } from '@split-window/core';
import { SplitAppearanceRegistry } from '../appearance/split-appearance-registry';
import { contentListId, type SplitDropListData } from '../engine/angular-split-engine';
import { SplitWindowManager } from '../manager/split-window-manager';
import { AngularSplitEngine } from '../engine/angular-split-engine';
import { SPLIT_WINDOW_CONFIG } from '../tokens';
import { SplitTabStripComponent } from './split-tab-strip.component';
import { SPLIT_CONTAINER_STYLES } from './split-styles';

/**
 * Visual shell of a container: tab strip and content area. Created by the engine in
 * `mountContainer`; tab panels are appended to the content area by the engine.
 */
@Component({
  selector: 'split-container',
  imports: [SplitTabStripComponent, CdkDropList, NgTemplateOutlet],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [SPLIT_CONTAINER_STYLES],
  host: {
    tabindex: '-1',
    'data-split-part': 'panel',
    '[class]': 'appearance().className',
    '[style]': 'appearance().variables',
    '[attr.data-container-key]': 'view()?.container?.containerKey ?? containerKey()',
    '[attr.data-panel-key]': 'view()?.container?.panelKey ?? null',
    '[class.split-container--empty]': '!view()?.tabs?.length',
    '[class.split-drop-target]': 'highlight()',
    '(keydown)': 'onKeydown($event)',
  },
  template: `
    @if (view(); as v) {
      @if (ownerKey() === 'body-toast') {
        @if (v.tabs[0]; as toast) {
          @if (toast.closable) {
            <button
              type="button"
              class="split-toast-close"
              data-split-part="toast-close"
              [attr.aria-label]="labels.closeTab + ': ' + toast.title"
              (click)="closeToast(toast.ref)"
            >
              ×
            </button>
          }
        }
      } @else {
        <split-tab-strip [view]="v" />
      }
      <div
        #content
        class="split-content"
        data-split-part="content"
        cdkDropList
        cdkDropListSortingDisabled
        [id]="contentId()"
        [cdkDropListData]="contentData()"
        [cdkDropListEnterPredicate]="enterPredicate"
        (cdkDropListDropped)="onDrop($event)"
        (cdkDropListEntered)="highlight.set(true)"
        (cdkDropListExited)="highlight.set(false)"
        [attr.data-empty-label]="appearance().panelTemplates?.empty ? null : emptyLabel"
      >
        @if (v.tabs.length === 0) {
          @if (appearance().panelTemplates?.empty; as empty) {
            <div class="split-empty" data-split-part="empty">
              <ng-container [ngTemplateOutlet]="empty" [ngTemplateOutletContext]="emptyContext()" />
            </div>
          }
        }
      </div>
    }
  `,
})
export class SplitContainerComponent implements OnInit {
  private readonly manager = inject(SplitWindowManager);
  private readonly engine = inject(AngularSplitEngine);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly appearances = inject(SplitAppearanceRegistry);

  readonly containerKey = input.required<string>();
  readonly view = signal<SplitContainerView<HTMLElement> | null>(null);
  readonly highlight = signal(false);
  protected readonly labels = inject(SPLIT_WINDOW_CONFIG).labels;
  readonly emptyLabel = this.labels.emptyContainer;
  protected readonly ownerKey = computed(
    () => this.view()?.container.containerKey ?? this.containerKey(),
  );
  protected readonly appearance = computed(() =>
    this.appearances.resolve(this.ownerKey(), this.view()?.container.panelKey),
  );
  protected readonly emptyContext = computed(() => {
    const panelKey = this.view()?.container.panelKey;
    return {
      container: this.manager.registry.getContainerRef(this.ownerKey()),
      panel: panelKey ? this.manager.registry.getPanelRef(panelKey) : null,
    };
  });
  private readonly content = viewChild<ElementRef<HTMLElement>>('content');
  private frozen = false;

  readonly contentId = computed(() => contentListId(this.containerKey()));
  readonly contentData = computed<SplitDropListData>(() => ({
    key: this.containerKey(),
    kind: 'content',
  }));

  readonly enterPredicate = (drag: CdkDrag<SplitWindowRef>): boolean =>
    drag.data.panelKey !== this.view()?.container.panelKey &&
    this.manager.canDrop(drag.data, this.containerKey());

  ngOnInit(): void {
    const key = this.containerKey();
    const { manager, engine } = this;
    this.refresh();
    const subscription = manager.changes.pipe(filter((k) => k === key)).subscribe(() => {
      if (!this.frozen) {
        this.refresh();
        const view = this.view();
        if (view) engine.syncContentAccessibility(key, view.showTabs !== false, view.tabs);
      }
      const container = manager.registry._get(key);
      if (container) engine.applyContainerOptions(container);
    });
    this.destroyRef.onDestroy(() => subscription.unsubscribe());
  }

  /** Element that receives the tab panels. */
  contentElement(): HTMLElement | null {
    return this.content()?.nativeElement ?? null;
  }

  onDrop(event: CdkDragDrop<SplitDropListData, SplitDropListData, SplitWindowRef>): void {
    this.highlight.set(false);
    this.engine.handleDrop(event);
  }

  protected closeToast(ref: SplitWindowRef): void {
    void this.manager.requestTabClose(ref);
  }

  onKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    const view = this.view();
    const expand = view?.container.options.expand;
    if (!view) return;
    if (view.container.expanded) {
      if (expand && expand.restoreOnEscape === false) return;
      event.preventDefault();
      this.manager.restoreContainer(view.key);
      this.host.nativeElement.focus({ preventScroll: true });
      return;
    }
    const mode = this.engine.resolvedMode(view.key);
    if (!(mode?.closeOnEscape ?? mode?.layout === 'dialog')) return;
    const tab = view.tabs.find((item) => item.active);
    if (!tab?.closable) return;
    event.preventDefault();
    void tab.ref.dismiss('escape');
  }

  /**
   * Stops following the container state, keeping what is on screen (used while the
   * container animates out, so its last tab does not disappear first).
   */
  freeze(): void {
    this.frozen = true;
  }

  /** Follows the container state again. */
  unfreeze(): void {
    if (!this.frozen) return;
    this.frozen = false;
    this.refresh();
  }

  private refresh(): void {
    this.view.set(this.manager.getContainerView(this.containerKey()));
  }
}
