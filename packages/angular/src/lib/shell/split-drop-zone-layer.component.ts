import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  computed,
  inject,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { CdkDropList, type CdkDrag, type CdkDragDrop } from '@angular/cdk/drag-drop';
import type { SplitRect, SplitWindowRef } from '@split-window/core';
import { SplitAppearanceRegistry } from '../appearance/split-appearance-registry';
import { scopedAppearanceTokens } from '../appearance/split-appearance-tokens';
import { SplitWindowManager } from '../manager/split-window-manager';
import {
  AngularSplitEngine,
  floatListId,
  type SplitDropListData,
} from '../engine/angular-split-engine';
import { SPLIT_DROP_ZONE_STYLES } from './split-styles';

/** A floating drop zone of a closed container. */
export interface SplitFloatingZone {
  key: string;
  label: string;
  rect: SplitRect;
  registration?: boolean;
}

/**
 * Layer in the body with the floating drop zones of closed containers, shown during a drag.
 * The engine renders it synchronously in `cdkDragStarted`, before the CDK measures lists.
 */
@Component({
  selector: 'split-drop-zone-layer',
  imports: [CdkDropList, NgTemplateOutlet],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [SPLIT_DROP_ZONE_STYLES],
  template: `
    @for (zone of zones(); track zone.key) {
      @let presentation = presentations().get(zone.key)!;
      <div
        class="split-drop-zone"
        data-split-part="drop-zone"
        [class]="presentation.appearance.className"
        [style]="presentation.variables"
        cdkDropList
        cdkDropListSortingDisabled
        [id]="id(zone.key)"
        [cdkDropListData]="data(zone)"
        [cdkDropListEnterPredicate]="predicate(zone)"
        (cdkDropListDropped)="onDrop($event)"
        [attr.data-container-key]="zone.key"
        [attr.data-split-owner-key]="presentation.containerKey"
        [attr.data-panel-key]="presentation.context.panel?.key"
        [style.left.px]="zone.rect.x"
        [style.top.px]="zone.rect.y"
        [style.width.px]="zone.rect.width"
        [style.height.px]="zone.rect.height"
      >
        @if (presentation.appearance.panelTemplates?.dropZone; as template) {
          <ng-container
            [ngTemplateOutlet]="template"
            [ngTemplateOutletContext]="presentation.context"
          />
        } @else {
          <span class="split-drop-zone__label">{{ zone.label }}</span>
        }
      </div>
    }
  `,
})
export class SplitDropZoneLayerComponent {
  private readonly manager = inject(SplitWindowManager);
  private readonly engine = inject(AngularSplitEngine);
  private readonly appearances = inject(SplitAppearanceRegistry);
  readonly zones = this.engine.floatingZones;
  private readonly predicates = new Map<string, (drag: CdkDrag<SplitWindowRef>) => boolean>();

  private readonly dataCache = new Map<string, SplitDropListData>();

  protected readonly presentations = computed(
    () =>
      new Map(
        this.zones().map((zone) => {
          const registry = this.manager.registry;
          const panel = registry.getPanelRef(zone.key);
          const container = panel?.container() ?? registry.getContainerRef(zone.key);
          const containerKey = container?.key ?? zone.key;
          const host = registry._get(containerKey)?.host;
          const appearance = this.appearances.resolve(containerKey, panel?.key);
          const inherited = host ? scopedAppearanceTokens(host, host.ownerDocument.body) : {};
          return [
            zone.key,
            {
              containerKey,
              context: { container, panel },
              appearance,
              variables: { ...inherited, ...appearance.variables },
            },
          ];
        }),
      ),
  );

  id(key: string): string {
    return floatListId(key);
  }

  data(zone: SplitFloatingZone): SplitDropListData {
    const key = this.cacheKey(zone);
    let data = this.dataCache.get(key);
    if (!data) {
      data = { key: zone.key, kind: 'float', registration: zone.registration };
      this.dataCache.set(key, data);
    }
    return data;
  }

  predicate(zone: SplitFloatingZone): (drag: CdkDrag<SplitWindowRef>) => boolean {
    const key = this.cacheKey(zone);
    let fn = this.predicates.get(key);
    if (!fn) {
      fn = (drag) => {
        const record =
          zone.registration && this.manager.registry.hasContainer(zone.key)
            ? this.manager.registry.assertExists(zone.key)
            : undefined;
        return this.manager.canDrop(drag.data, zone.key, undefined, 'drag', record);
      };
      this.predicates.set(key, fn);
    }
    return fn;
  }

  private cacheKey(zone: SplitFloatingZone): string {
    return `${zone.registration ? 'container' : 'panel'}:${zone.key}`;
  }

  onDrop(event: CdkDragDrop<SplitDropListData, SplitDropListData, SplitWindowRef>): void {
    this.engine.handleDrop(event);
  }
}
