import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  ViewEncapsulation,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import {
  CdkDrag,
  CdkDragHandle,
  CdkDragPlaceholder,
  CdkDragPreview,
  CdkDropList,
  type CdkDragDrop,
  type CdkDragStart,
} from '@angular/cdk/drag-drop';
import { CdkMenu, CdkMenuItem } from '@angular/cdk/menu';
import type { SplitContainerView, SplitTabView, SplitWindowRef } from '@split-window/core';
import { SplitAppearanceActionDirective } from '../appearance/split-appearance-action.directive';
import { SplitAppearanceRegistry } from '../appearance/split-appearance-registry';
import { readAppearanceTokens } from '../appearance/split-appearance-tokens';
import type {
  SplitAppearanceAction,
  SplitCssVariables,
  SplitPanelSlot,
  SplitTabAppearanceContext,
} from '../appearance/split-appearance';
import { stripListId, type SplitDropListData } from '../engine/angular-split-engine';
import { SplitWindowManager } from '../manager/split-window-manager';
import { AngularSplitEngine } from '../engine/angular-split-engine';
import { SPLIT_WINDOW_CONFIG } from '../tokens';
import { SPLIT_TAB_STRIP_STYLES } from './split-styles';

/** Tab strip of a container: tabs, close buttons, full screen and close all. */
@Component({
  selector: 'split-tab-strip',
  imports: [
    CdkDropList,
    CdkDrag,
    CdkDragHandle,
    CdkDragPlaceholder,
    CdkDragPreview,
    CdkMenu,
    CdkMenuItem,
    NgTemplateOutlet,
    SplitAppearanceActionDirective,
  ],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [SPLIT_TAB_STRIP_STYLES],
  host: { class: 'split-strip-row', 'data-split-part': 'strip' },
  template: `
    @if (view().showTabs !== false) {
      <div
        class="split-strip"
        data-split-part="tab-list"
        role="tablist"
        [attr.aria-label]="labels.tabList + ': ' + view().container.label"
        cdkDropList
        cdkDropListOrientation="horizontal"
        [id]="listId()"
        [cdkDropListData]="listData()"
        [cdkDropListEnterPredicate]="enterPredicate"
        (cdkDropListDropped)="onDrop($event)"
      >
        @for (tab of view().tabs; track tab.id) {
          @let presentation = tabPresentations().get(tab.id)!;
          <div
            class="split-tab"
            data-split-part="tab"
            [class]="presentation.local.className"
            [style]="presentation.local.variables"
            cdkDrag
            [cdkDragData]="tab.ref"
            [cdkDragDisabled]="!canDragTab(tab)"
            cdkDragPreviewClass="split-drag-preview"
            (cdkDragStarted)="onDragStarted($event, presentation.local.variables)"
            [attr.data-tab-id]="tab.id"
            [class.split-tab--active]="tab.active"
          >
            <div
              class="split-tab__label"
              data-split-part="tab-label"
              role="tab"
              cdkDragHandle
              [id]="tab.id + '-tab'"
              [attr.aria-selected]="tab.active"
              [attr.aria-controls]="tab.id + '-panel'"
              [attr.aria-keyshortcuts]="tab.closable ? 'Delete' : null"
              [attr.tabindex]="tab.active ? 0 : -1"
              [attr.title]="tab.label"
              (click)="activate(tab)"
              (keydown)="onTabKeydown($event, tab)"
            >
              @if (presentation.templates.label; as template) {
                <ng-container
                  [ngTemplateOutlet]="template"
                  [ngTemplateOutletContext]="presentation.context"
                />
              } @else {
                {{ tab.label }}
              }
            </div>
            @if (tab.closable && presentation.closeVisible) {
              <!-- Not a nested control of the tab: hidden from assistive technology, which closes with Delete. -->
              @if (presentation.templates.closeButton; as template) {
                <ng-container
                  [ngTemplateOutlet]="template"
                  [ngTemplateOutletContext]="presentation.closeContext"
                />
              } @else {
                <button
                  class="split-icon-button split-tab__close"
                  data-split-part="tab-close"
                  [splitAppearanceAction]="presentation.closeContext.action"
                >
                  @if (presentation.templates.closeIcon; as template) {
                    <ng-container
                      [ngTemplateOutlet]="template"
                      [ngTemplateOutletContext]="presentation.closeContext"
                    />
                  } @else {
                    ×
                  }
                </button>
              }
            }
            <div
              *cdkDragPlaceholder
              class="split-tab cdk-drag-placeholder"
              data-split-part="tab"
              data-split-drag-placeholder
              [attr.data-tab-id]="tab.id"
              [class]="presentation.local.className"
              [style]="presentation.local.variables"
            >
              <span class="split-tab__label">{{ tab.label }}</span>
            </div>
            @if (presentation.templates.preview; as template) {
              <ng-template cdkDragPreview [matchSize]="true">
                <div
                  [attr.data-tab-id]="tab.id"
                  data-split-part="drag-preview"
                  [class]="presentation.local.className"
                >
                  <ng-container
                    [ngTemplateOutlet]="template"
                    [ngTemplateOutletContext]="presentation.context"
                  />
                </div>
              </ng-template>
            }
          </div>
        }
      </div>
    } @else {
      <div
        class="split-single-content"
        cdkDropList
        cdkDropListSortingDisabled
        [id]="listId()"
        [cdkDropListData]="listData()"
        [cdkDropListEnterPredicate]="enterPredicate"
        (cdkDropListDropped)="onDrop($event)"
      >
        @if (activeTab(); as tab) {
          @let presentation = tabPresentations().get(tab.id)!;
          @if (canDragTab(tab) && presentation.moveVisible) {
            <div
              cdkDrag
              data-split-part="tab"
              [cdkDragData]="tab.ref"
              [cdkDragDisabled]="!canDragTab(tab)"
              cdkDragPreviewClass="split-drag-preview"
              (cdkDragStarted)="onDragStarted($event, presentation.local.variables)"
              [attr.data-tab-id]="tab.id"
              [class]="presentation.local.className"
              [style]="presentation.local.variables"
            >
              @if (presentation.templates.moveButton; as template) {
                <div cdkDragHandle>
                  <ng-container
                    [ngTemplateOutlet]="template"
                    [ngTemplateOutletContext]="presentation.moveContext"
                  />
                </div>
              } @else {
                <button
                  cdkDragHandle
                  class="split-icon-button"
                  data-split-part="move-content"
                  [splitAppearanceAction]="presentation.moveContext.action"
                >
                  @if (presentation.templates.moveIcon; as template) {
                    <ng-container
                      [ngTemplateOutlet]="template"
                      [ngTemplateOutletContext]="presentation.moveContext"
                    />
                  } @else {
                    ⋮⋮
                  }
                </button>
              }
              @if (presentation.templates.preview; as template) {
                <ng-template cdkDragPreview [matchSize]="true">
                  <div
                    [attr.data-tab-id]="tab.id"
                    data-split-part="drag-preview"
                    [class]="presentation.local.className"
                  >
                    <ng-container
                      [ngTemplateOutlet]="template"
                      [ngTemplateOutletContext]="presentation.context"
                    />
                  </div>
                </ng-template>
              }
            </div>
          }
        }
      </div>
    }
    <ng-template #panelButton let-button>
      @if (button.replacement) {
        <ng-container
          [ngTemplateOutlet]="button.replacement"
          [ngTemplateOutletContext]="button.context"
        />
      } @else {
        <button
          class="split-icon-button"
          [class]="button.className"
          [attr.data-split-part]="button.part"
          [splitAppearanceAction]="button.context.action"
        >
          @if (button.icon) {
            <ng-container
              [ngTemplateOutlet]="button.icon"
              [ngTemplateOutletContext]="button.context"
            />
          } @else if (button.context.action.gestureAxis) {
            <span aria-hidden="true" data-split-part="gesture-indicator"></span>
          } @else {
            {{ button.glyph }}
          }
        </button>
      }
    </ng-template>
    @let buttons = panelButtons();
    @if (
      buttons.gesture ||
      buttons.menu ||
      buttons.expand ||
      buttons.closeAll ||
      appearance().panelTemplates?.toolbarStart ||
      appearance().panelTemplates?.toolbarEnd
    ) {
      <div class="split-actions" data-split-part="toolbar">
        <ng-container
          [ngTemplateOutlet]="appearance().panelTemplates?.toolbarStart ?? null"
          [ngTemplateOutletContext]="panelContext()"
        />
        @if (buttons.gesture) {
          <ng-container
            [ngTemplateOutlet]="panelButton"
            [ngTemplateOutletContext]="{ $implicit: buttons.gesture }"
          />
        }
        @if (buttons.menu) {
          <ng-container
            [ngTemplateOutlet]="panelButton"
            [ngTemplateOutletContext]="{ $implicit: buttons.menu }"
          />
          <div
            #panelMenu
            popover="auto"
            tabindex="-1"
            class="split-panel-menu"
            data-split-part="menu"
            cdkMenu
            aria-label="Modo do Painel"
            (toggle)="menuOpen.set(panelMenu.matches(':popover-open'))"
            (keydown.escape)="closeMenu($event, panelMenu)"
          >
            <div class="split-panel-menu-title">Modo do Painel</div>
            @for (mode of modes(); track mode.key) {
              <button
                type="button"
                cdkMenuItem
                [attr.data-panel-mode]="mode.key ?? 'default'"
                [cdkMenuItemDisabled]="mode.selected"
                (cdkMenuItemTriggered)="selectMode(panelMenu, mode.key)"
              >
                {{ mode.name }}
              </button>
            }
          </div>
        }
        @if (buttons.expand) {
          <ng-container
            [ngTemplateOutlet]="panelButton"
            [ngTemplateOutletContext]="{ $implicit: buttons.expand }"
          />
        }
        @if (buttons.closeAll) {
          <ng-container
            [ngTemplateOutlet]="panelButton"
            [ngTemplateOutletContext]="{ $implicit: buttons.closeAll }"
          />
        }
        <ng-container
          [ngTemplateOutlet]="appearance().panelTemplates?.toolbarEnd ?? null"
          [ngTemplateOutletContext]="panelContext()"
        />
      </div>
    }
  `,
})
export class SplitTabStripComponent {
  protected readonly manager = inject(SplitWindowManager);
  protected readonly engine = inject(AngularSplitEngine);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly appearances = inject(SplitAppearanceRegistry);
  readonly labels = inject(SPLIT_WINDOW_CONFIG).labels;

  readonly view = input.required<SplitContainerView<HTMLElement>>();
  readonly dropList = viewChild.required(CdkDropList);

  readonly listId = computed(() => stripListId(this.view().key));
  readonly listData = computed<SplitDropListData>(() => ({ key: this.view().key, kind: 'strip' }));
  readonly gestureAxis = computed(() => this.engine.panelGestureAxis(this.view().key));
  readonly expanded = computed(() => this.view().container.expanded);
  readonly activeTab = computed(() => this.view().tabs.find((tab) => tab.active));
  readonly menuOpen = signal(false);
  private readonly panelMenu = viewChild<ElementRef<HTMLElement>>('panelMenu');
  readonly modes = computed(() => {
    const key = this.view().container.panelKey;
    return key ? this.manager.getPanelModes(key) : [];
  });
  private menuTrigger?: HTMLElement;
  readonly hasClosableTabs = computed(() => this.view().tabs.some((t) => t.closable));
  private readonly ownerKey = computed(() => this.view().container.containerKey ?? this.view().key);
  protected readonly appearance = computed(() =>
    this.appearances.resolve(this.ownerKey(), this.view().container.panelKey),
  );
  protected readonly panelContext = computed(() => {
    const key = this.view().container.panelKey;
    return {
      container: this.manager.registry.getContainerRef(this.ownerKey()),
      panel: key ? this.manager.registry.getPanelRef(key) : null,
    };
  });

  protected readonly tabPresentations = computed(() => {
    const appearance = this.appearance();
    return new Map(
      this.view().tabs.map((tab) => {
        const local = this.appearances.at({ tabId: tab.id });
        const context: SplitTabAppearanceContext = {
          ...this.panelContext(),
          tab: tab.ref.tab(),
          label: tab.label,
        };
        const closeContext: SplitTabAppearanceContext = {
          ...context,
          action: {
            label: `${this.labels.closeTab}: ${tab.label}`,
            ariaHidden: true,
            tabIndex: -1,
            stopDrag: true,
            run: (event) => this.closeTab(event, tab),
          },
        };
        const moveContext: SplitTabAppearanceContext = {
          ...context,
          action: { label: 'Mover conteúdo' },
        };
        return [
          tab.id,
          {
            local,
            context,
            templates: { ...appearance.tabTemplates, ...local.tabTemplates },
            closeVisible: (local.actions?.closeTab ?? appearance.actions?.closeTab) !== false,
            moveVisible: (local.actions?.move ?? appearance.actions?.move) !== false,
            closeContext,
            moveContext,
          },
        ];
      }),
    );
  });

  protected readonly panelButtons = computed(() => {
    const actions = this.appearance().actions;
    const expanded = this.expanded();
    const gesture = this.gestureAxis();
    return {
      gesture:
        gesture && !expanded && actions?.gesture !== false
          ? this.panelButton(
              'gestureIcon',
              'gestureButton',
              'gesture',
              'split-gesture-handle',
              '',
              {
                label: 'Arrastar ou usar as setas para ajustar o painel',
                gestureAxis: gesture.axis,
                pointerdown: (event) => this.engine.startPanelGesture(this.view().key, event),
                pointermove: (event) => this.engine.updatePanelGesture(event),
                pointerup: (event) => this.engine.finishPanelGesture(event),
                pointercancel: (event) => this.engine.cancelPanelPointer(event),
                keydown: (event) => this.engine.handlePanelGestureKey(this.view().key, event),
              },
            )
          : null,
      menu:
        this.modes().length && actions?.menu !== false
          ? this.panelButton(
              'menuIcon',
              'menuButton',
              'menu-trigger',
              'split-panel-menu-button',
              '⋯',
              {
                label: 'Opções do painel',
                popup: 'menu',
                expanded: this.menuOpen(),
                run: (event) => {
                  const menu = this.panelMenu()?.nativeElement;
                  if (menu) this.toggleMenu(event, menu);
                },
              },
            )
          : null,
      expand:
        this.view().canExpand && actions?.expand !== false
          ? this.panelButton(
              'expandIcon',
              'expandButton',
              'expand',
              'split-expand-button',
              expanded ? '⤡' : '⤢',
              {
                label: expanded ? this.labels.restore : this.labels.expand,
                pressed: expanded,
                disabled: this.view().dragging,
                run: () => this.toggleExpand(),
              },
            )
          : null,
      closeAll:
        actions?.closeAll !== false
          ? this.panelButton(
              'closeAllIcon',
              'closeAllButton',
              'close-all',
              'split-close-all-button',
              '⨯',
              {
                label: this.labels.closeAll,
                disabled: this.view().closingAll || !this.hasClosableTabs(),
                run: () => this.closeAll(),
              },
            )
          : null,
    };
  });

  private panelButton(
    icon: SplitPanelSlot,
    replacement: SplitPanelSlot,
    part: string,
    className: string,
    glyph: string,
    action: SplitAppearanceAction,
  ) {
    const templates = this.appearance().panelTemplates;
    return {
      icon: templates?.[icon],
      replacement: templates?.[replacement],
      part,
      className,
      glyph,
      context: { ...this.panelContext(), action },
    };
  }

  readonly enterPredicate = (drag: CdkDrag<SplitWindowRef>): boolean =>
    this.manager.canDrop(drag.data, this.view().key);

  toggleMenu(event: MouseEvent, menu: HTMLElement): void {
    if (menu.matches(':popover-open')) {
      menu.hidePopover();
      return;
    }
    const key = this.view().container.panelKey;
    if (!key) return;
    this.menuTrigger = event.currentTarget as HTMLElement;
    const rect = this.menuTrigger.getBoundingClientRect();
    menu.showPopover();
    const bounds = menu.getBoundingClientRect();
    const viewport = menu.ownerDocument.documentElement;
    menu.style.left = `${Math.max(8, Math.min(rect.right - bounds.width, viewport.clientWidth - bounds.width - 8))}px`;
    menu.style.top = `${
      rect.bottom + bounds.height + 8 <= viewport.clientHeight
        ? rect.bottom
        : Math.max(8, rect.top - bounds.height)
    }px`;
    afterNextRender(
      () => {
        if (menu.matches(':popover-open'))
          menu.querySelector<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])')?.focus();
      },
      { injector: this.injector },
    );
  }

  closeMenu(event: Event, menu: HTMLElement): void {
    event.preventDefault();
    event.stopPropagation();
    if (menu.matches(':popover-open')) menu.hidePopover();
    this.menuTrigger?.focus();
  }

  selectMode(menu: HTMLElement, modeKey: string | null): void {
    const key = this.view().container.panelKey;
    if (menu.matches(':popover-open')) menu.hidePopover();
    if (key) this.manager.setPanelMode(key, modeKey);
    this.menuTrigger?.focus({ preventScroll: true });
  }

  protected canDragTab(tab: SplitTabView): boolean {
    return tab.canDrag ?? this.manager.canDragContent(tab.ref);
  }

  activate(tab: SplitTabView): void {
    tab.ref.activate();
  }

  closeTab(event: Event, tab: SplitTabView): void {
    event.stopPropagation();
    void this.manager.requestTabClose(tab.ref);
  }

  toggleExpand(): void {
    const { manager } = this;
    const key = this.view().key;
    if (manager.isContainerExpanded(key)) manager.restoreContainer(key);
    else manager.expandContainer(key);
  }

  closeAll(): void {
    void this.manager.dismissAll({
      panelKey: this.view().container.panelKey,
      reason: 'close-all',
    });
  }

  onDragStarted(event: CdkDragStart<SplitWindowRef>, variables?: SplitCssVariables): void {
    const ref = event.source.data;
    const placeholder = event.source.getPlaceholderElement();
    const root = placeholder.getRootNode() as Document | ShadowRoot;
    const preview = [...root.querySelectorAll<HTMLElement>('.split-drag-preview')].find(
      (element) => element.dataset['tabId'] === ref.id,
    );
    if (preview) {
      preview.setAttribute('data-split-part', 'drag-preview');
      const values = { ...variables, ...readAppearanceTokens(placeholder) };
      for (const [name, value] of Object.entries(values)) {
        if (typeof value === 'string') preview.style.setProperty(name, value);
      }
    }
    this.engine.startDrag(ref, this.dropList());
  }

  onDrop(event: CdkDragDrop<SplitDropListData, SplitDropListData, SplitWindowRef>): void {
    this.engine.handleDrop(event);
  }

  /**
   * WAI-ARIA tabs pattern with automatic activation: arrows, Home and End move between
   * tabs; Delete closes; Ctrl+Shift+arrows reorder.
   */
  onTabKeydown(event: KeyboardEvent, tab: SplitTabView): void {
    const tabs = this.view().tabs;
    const index = tabs.findIndex((t) => t.id === tab.id);
    let target: number | null = null;
    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowLeft': {
        const step = event.key === 'ArrowRight' ? 1 : -1;
        if (event.ctrlKey && event.shiftKey) {
          tab.ref.moveTo(this.view().key, Math.max(0, index + step));
          this.focusTab(tab.id);
          event.preventDefault();
          return;
        }
        target = (index + step + tabs.length) % tabs.length;
        break;
      }
      case 'Home':
        target = 0;
        break;
      case 'End':
        target = tabs.length - 1;
        break;
      case 'Delete':
        if (tab.closable) void this.manager.requestTabClose(tab.ref);
        event.preventDefault();
        return;
      case 'Enter':
      case ' ':
        tab.ref.activate();
        event.preventDefault();
        return;
      default:
        return;
    }
    event.preventDefault();
    const next = tabs[target];
    if (next) {
      next.ref.activate();
      this.focusTab(next.id);
    }
  }

  /** Focuses a tab after the strip re-renders (a reorder moves the element and drops focus). */
  private focusTab(id: string): void {
    const focus = () =>
      (
        this.element.nativeElement.querySelector(
          `[data-tab-id="${id}"] [role="tab"]`,
        ) as HTMLElement | null
      )?.focus();
    focus();
    afterNextRender(focus, { injector: this.injector });
  }
}
