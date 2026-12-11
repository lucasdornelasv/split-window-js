import { ChangeDetectionStrategy, Component, inject, signal, type OnDestroy } from '@angular/core';
import {
  SplitContainerRegistry,
  SplitWindowManager,
  type SplitBodyContainersConfig,
  type SplitBodyPlacement,
  type SplitWindowRef,
} from '@split-window/angular';
import { DemoExampleComponent } from '../shared/demo-example.component';
import { NoteTabComponent } from '../shared/tabs';

const CONFIGS: Record<string, { label: string; config?: SplitBodyContainersConfig; code: string }> =
  {
    minimal: {
      label: 'Configuração mínima e diálogo global',
      code: `registry.useBodyContainers();
manager.open(NoteTabComponent); // body-right
manager.open(NoteTabComponent, { containerKey: 'body-dialog' });`,
    },
    full: {
      label: 'Quatro lados',
      config: {
        defaults: { maxTabs: 8, onFull: 'replace-lru' },
        left: { size: '320px' },
        right: true,
        top: { size: '30vh' },
        bottom: { size: '35vh', maxTabs: 4, onFull: 'reject', onReject: 'redirect-default' },
        default: 'left',
      },
      code: `registry.useBodyContainers({
  defaults: { maxTabs: 8, onFull: 'replace-lru' },
  left: { size: '320px' },
  right: true,
  top: { size: '30vh' },
  bottom: { size: '35vh', maxTabs: 4, onFull: 'reject', onReject: 'redirect-default' },
  default: 'left',
});`,
    },
    backdrop: {
      label: 'Direita com backdrop',
      config: { right: { size: '40vw', backdrop: true }, default: 'right' },
      code: `registry.useBodyContainers({
  right: { size: '40vw', backdrop: true },
  default: 'right',
});`,
    },
    tint: {
      label: 'Diálogo com blur e sem escurecimento',
      config: { dialog: { backdrop: { opacity: 0, blur: 8 } }, default: 'dialog' },
      code: `registry.useBodyContainers({
  dialog: { backdrop: { opacity: 0, blur: 8 } },
  default: 'dialog',
});
manager.open(NoteTabComponent);`,
    },
    push: {
      label: 'Direita empurrando',
      config: { right: { size: '360px', mode: 'push', animation: 'slide' }, default: 'right' },
      code: `registry.useBodyContainers({
  // push: the page gets padding-right while the panel is open; animated
  right: { size: '360px', mode: 'push', animation: 'slide' },
  default: 'right',
});`,
    },
  };

@Component({
  imports: [DemoExampleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Containers do body</h1>
    <p>
      Os Containers do body ficam nas bordas da janela ou no diálogo global. Cada configuração
      substitui a anterior.
    </p>
    @for (entry of configs; track entry[0]) {
      <demo-example
        [name]="'body-' + entry[0]"
        [heading]="entry[1].label"
        [code]="entry[1].code"
        [resettable]="current() === entry[0]"
        (restart)="resetActive()"
      >
        <button
          type="button"
          class="demo-button"
          [class.primary]="current() !== entry[0]"
          [attr.data-config]="entry[0]"
          [attr.aria-pressed]="current() === entry[0]"
          (click)="apply(entry[0])"
        >
          {{ current() === entry[0] ? 'Cenário ativo' : 'Ativar cenário' }}
        </button>
        @if (current() === entry[0]) {
          <div class="demo-actions">
            @for (side of sides; track side) {
              <button
                type="button"
                class="demo-button"
                [attr.data-open-side]="side"
                [disabled]="!enabled(side)"
                (click)="open(side)"
              >
                {{ side === 'dialog' ? 'Abrir diálogo global' : 'Abrir em body-' + side }}
              </button>
            }
          </div>
          <p>
            Padrão atual: <code data-field="default">{{ defaultKey() ?? 'nenhum' }}</code>
          </p>
        }
      </demo-example>
    }
  `,
})
export default class BodyPage implements OnDestroy {
  private readonly manager = inject(SplitWindowManager);
  private readonly registry = inject(SplitContainerRegistry);
  readonly configs = Object.entries(CONFIGS);
  readonly sides: SplitBodyPlacement[] = ['left', 'right', 'top', 'bottom', 'dialog'];
  readonly current = signal('minimal');
  readonly defaultKey = signal(this.registry.getDefaultContainer());
  private readonly version = signal(0);
  private readonly contents = new Set<SplitWindowRef>();

  enabled(side: SplitBodyPlacement): boolean {
    this.version();
    return this.registry.hasContainer(`body-${side}`);
  }

  apply(name: string): void {
    const entry = CONFIGS[name]!;
    this.registry.useBodyContainers(entry.config);
    this.current.set(name);
    this.defaultKey.set(this.registry.getDefaultContainer());
    this.version.update((v) => v + 1);
  }

  open(side: SplitBodyPlacement): void {
    const ref = this.manager.open(NoteTabComponent, {
      containerKey: `body-${side}`,
      title: `Aba ${side}`,
    });
    if (ref.rejected) return;
    this.contents.add(ref);
    ref.destroyed.subscribe(() => this.contents.delete(ref));
  }

  async resetActive(): Promise<void> {
    for (const side of this.sides) {
      if (this.enabled(side)) {
        await this.manager.dismissAll({ containerKey: `body-${side}`, force: true });
      }
    }
  }

  ngOnDestroy(): void {
    for (const ref of this.contents) void ref.destroy();
    // Back to the app configuration.
    if (this.current() !== 'minimal') this.registry.useBodyContainers();
  }
}
