import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import {
  SplitActiveContainerRef,
  SplitActiveContentRef,
  SplitActivePanelRef,
  SplitContainerDirective,
  SplitWindowManager,
  type SplitWindowRef,
} from '@split-window/angular';
import { DemoExampleComponent } from './demo-example.component';
import { NoteTabComponent } from './tabs';

@Component({
  selector: 'demo-content-refs',
  imports: [NoteTabComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dl class="scope">
      <dt>Container</dt>
      <dd>{{ container.key() ?? 'Sem vínculo' }}</dd>
      <dt>Painel</dt>
      <dd>{{ panel.key() ?? 'Sem vínculo' }}</dd>
      <dt>Aba visível</dt>
      <dd>{{ content.isTab() ? 'Sim' : 'Não' }}</dd>
    </dl>
    <demo-note-tab />
  `,
  styles: `
    .scope {
      margin: 0.7rem 0.7rem 0;
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      gap: 0.25rem 0.6rem;
      font:
        0.8rem ui-monospace,
        monospace;
    }
    dd {
      margin: 0;
      overflow-wrap: anywhere;
    }
  `,
})
export class ContentRefsComponent {
  readonly content = inject(SplitActiveContentRef);
  readonly panel = inject(SplitActivePanelRef);
  readonly container = inject(SplitActiveContainerRef);
}

const LIFECYCLE_CODE = `const ref = manager.create(ContentRefsComponent, {
  containerKey: 'ciclo-content',
  persist: true,
});

ref.attached.subscribe(({ panelKey }) => console.log('attached', panelKey));
ref.detached.subscribe(({ panelKey }) => console.log('detached', panelKey));
ref.destroyed.subscribe(() => console.log('destroyed'));

ref.open();
await ref.dismiss(); // Os dados do Content permanecem em memória.
ref.open();
await ref.destroy();`;

const HIERARCHY_CODE = `// No componente aberto pelo SplitWindowManager:
readonly content = inject(SplitActiveContentRef);
readonly panel = inject(SplitActivePanelRef);
readonly container = inject(SplitActiveContainerRef);

// Observe content.panel(), content.container() e content.tab().
content.panelChanged.subscribe(({ current }) => console.log(current?.key));
content.containerChanged.subscribe(({ current }) => console.log(current?.key));
content.tabChanged.subscribe(({ current }) => console.log(current?.title));

content.moveToPanel('refs-destino');`;

@Component({
  selector: 'demo-content-lifecycle',
  imports: [DemoExampleComponent, SplitContainerDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <demo-example
      name="content-persistido"
      heading="Preparar, fechar e reabrir o mesmo Content"
      [code]="lifecycleCode"
      [resettable]="true"
      (restart)="reset()"
    >
      <p>
        Crie o Content, abra e digite algo. Feche e reabra para conferir o texto. Destrua para
        encerrar o ciclo.
      </p>
      <div class="demo-actions">
        <button type="button" class="demo-button" [disabled]="!!prepared()" (click)="create()">
          Criar
        </button>
        <button
          type="button"
          class="demo-button primary"
          [disabled]="!prepared() || opened()"
          (click)="openPrepared()"
        >
          Abrir ou reabrir
        </button>
        <button
          type="button"
          class="demo-button"
          [disabled]="!opened()"
          (click)="dismissPrepared()"
        >
          Fechar
        </button>
        <button
          type="button"
          class="demo-button"
          [disabled]="!prepared()"
          (click)="destroyPrepared()"
        >
          Destruir
        </button>
      </div>
      <div
        class="demo-host"
        splitContainer="ciclo-content"
        [splitContainerOptions]="{ closeWhenEmpty: true }"
      ></div>
      <pre class="demo-log" data-log="lifecycle">{{ lifecycle().join('\\n') }}</pre>
    </demo-example>
    <demo-example
      name="refs-da-hierarquia"
      heading="Refs injetáveis e mudança de pais"
      [code]="hierarchyCode"
      [resettable]="true"
      (restart)="resetHierarchy()"
    >
      <p>
        Abra um segundo Content para revelar as abas. Depois mova o Content observado e veja as
        referências atualizarem.
      </p>
      <div class="demo-actions">
        <button
          type="button"
          class="demo-button primary"
          [disabled]="!!observed()"
          (click)="observe()"
        >
          Abrir Content observado
        </button>
        <button
          type="button"
          class="demo-button"
          [disabled]="observed()?.containerKey !== 'refs-origem'"
          (click)="addSibling()"
        >
          Abrir segundo Content
        </button>
        <button
          type="button"
          class="demo-button"
          [disabled]="observed()?.containerKey !== 'refs-origem'"
          (click)="moveObserved()"
        >
          Mover para o destino
        </button>
      </div>
      <div class="demo-grid">
        <div
          class="demo-host"
          splitContainer="refs-origem"
          [splitContainerOptions]="{ tabs: { showWhenMultiple: true } }"
        ></div>
        <div
          class="demo-host"
          splitContainer="refs-destino"
          [splitContainerOptions]="{ tabs: { showWhenMultiple: true } }"
        ></div>
      </div>
      <pre class="demo-log" data-log="hierarchy">{{ hierarchy().join('\\n') }}</pre>
    </demo-example>
  `,
})
export class ContentLifecycleComponent {
  private readonly manager = inject(SplitWindowManager);
  readonly lifecycleCode = LIFECYCLE_CODE;
  readonly hierarchyCode = HIERARCHY_CODE;
  readonly lifecycle = signal<string[]>([]);
  readonly hierarchy = signal<string[]>([]);
  readonly prepared = signal<SplitWindowRef | null>(null);
  readonly observed = signal<SplitWindowRef | null>(null);
  readonly opened = signal(false);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.destroyPrepared());
  }

  create(): void {
    const ref = this.manager.create(ContentRefsComponent, {
      containerKey: 'ciclo-content',
      persist: true,
    });
    this.prepared.set(ref);
    this.lifecycle.update((log) => [...log, 'create: preparado']);
    ref.attached.subscribe(({ panelKey }) => {
      this.opened.set(true);
      this.lifecycle.update((log) => [...log, 'attached: ' + panelKey]);
    });
    ref.detached.subscribe(({ panelKey }) => {
      this.opened.set(false);
      this.lifecycle.update((log) => [...log, 'detached: ' + panelKey]);
    });
    ref.destroyed.subscribe(() => {
      this.prepared.set(null);
      this.lifecycle.update((log) => [...log, 'destroyed']);
    });
  }

  openPrepared(): void {
    this.prepared()?.open();
  }

  dismissPrepared(): void {
    void this.prepared()?.dismiss();
  }

  destroyPrepared(): void {
    void this.prepared()?.destroy();
  }

  async reset(): Promise<void> {
    await this.prepared()?.destroy();
    this.lifecycle.set([]);
  }

  observe(): void {
    const ref = this.manager.create(ContentRefsComponent, { containerKey: 'refs-origem' });
    this.observed.set(ref);
    ref.panelChanged.subscribe(({ current }) =>
      this.hierarchy.update((log) => [...log, 'panelChanged: ' + (current?.key ?? '—')]),
    );
    ref.containerRefChanged.subscribe(({ current }) =>
      this.hierarchy.update((log) => [...log, 'containerChanged: ' + (current?.key ?? '—')]),
    );
    ref.tabChanged.subscribe(({ current }) =>
      this.hierarchy.update((log) => [
        ...log,
        'tabChanged: ' + (current ? 'aba visível' : 'sem aba'),
      ]),
    );
    ref.destroyed.subscribe(() => this.observed.set(null));
    ref.open();
  }

  addSibling(): void {
    this.manager.open(NoteTabComponent, { containerKey: 'refs-origem', title: 'Segunda aba' });
  }

  moveObserved(): void {
    this.observed()?.moveToPanel('refs-destino');
  }

  async resetHierarchy(): Promise<void> {
    await this.manager.dismissAll({ containerKey: 'refs-origem', force: true });
    await this.manager.dismissAll({ containerKey: 'refs-destino', force: true });
    this.hierarchy.set([]);
  }
}
