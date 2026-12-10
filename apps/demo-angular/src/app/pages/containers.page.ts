import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  signal,
  viewChild,
  type AfterViewInit,
  type OnDestroy,
} from '@angular/core';
import {
  SplitContainerDirective,
  SplitContainerRegistry,
  SplitWindowManager,
} from '@split-window/angular';
import { DemoExampleComponent } from '../shared/demo-example.component';
import { NoteTabComponent } from '../shared/tabs';

const DIRECTIVE_CODE = `<div splitContainer="esquerdo"></div>
<div splitContainer="direito" [splitContainerOptions]="{ label: 'Painel direito' }"></div>

// Abra em um dos Containers pelo nome.
manager.open(NoteTabComponent, { containerKey: 'esquerdo', title: 'esquerdo' });`;
const REGISTRY_CODE = `registry.registerContainer('programatico', hostElement, { maxTabs: 4 });
manager.open(NoteTabComponent, { containerKey: 'programatico', title: 'programatico' });
// No fim da vida do host:
registry.unregisterContainer('programatico');`;
const DEFAULT_CODE = `registry.setDefaultContainer('direito');
manager.open(NoteTabComponent, { title: 'Padrão' });`;

@Component({
  imports: [DemoExampleComponent, SplitContainerDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Containers</h1>
    <p>Containers são divs da aplicação registradas por chave, em qualquer posição da página.</p>
    <demo-example name="containers" heading="Registrar por diretiva" [code]="directiveCode">
      <div class="demo-actions">
        <button
          type="button"
          class="demo-button"
          data-action="open-left"
          (click)="open('esquerdo')"
        >
          Abrir no esquerdo
        </button>
        <button
          type="button"
          class="demo-button"
          data-action="open-right"
          (click)="open('direito')"
        >
          Abrir no direito
        </button>
      </div>
      <div class="demo-grid">
        <div class="demo-host" data-host="esquerdo" splitContainer="esquerdo"></div>
        <div
          class="demo-host"
          data-host="direito"
          splitContainer="direito"
          [splitContainerOptions]="{ label: 'Painel direito' }"
        ></div>
      </div>
    </demo-example>
    <demo-example name="registro-programatico" heading="Registrar por código" [code]="registryCode">
      <button
        type="button"
        class="demo-button"
        data-action="open-code"
        (click)="open('programatico')"
      >
        Abrir no programático
      </button>
      <div class="demo-host" data-host="programatico" #programatico></div>
    </demo-example>
    <demo-example
      name="container-padrao"
      heading="Escolher o Container padrão"
      [code]="defaultCode()"
    >
      <div class="demo-actions">
        <label class="demo-field">
          Container padrão
          <select data-field="default" (change)="setDefault($any($event.target).value)">
            @for (key of keys(); track key) {
              <option [value]="key" [selected]="key === defaultKey()">{{ key }}</option>
            }
          </select>
        </label>
        <button type="button" class="demo-button" data-action="open-default" (click)="open()">
          Abrir no padrão
        </button>
      </div>
      <p role="status">
        Destino atual: <code>{{ defaultKey() }}</code>
      </p>
    </demo-example>
  `,
})
export default class ContainersPage implements AfterViewInit, OnDestroy {
  private readonly manager = inject(SplitWindowManager);
  private readonly registry = inject(SplitContainerRegistry);
  private readonly host = viewChild.required<ElementRef<HTMLElement>>('programatico');
  readonly directiveCode = DIRECTIVE_CODE;
  readonly registryCode = REGISTRY_CODE;
  defaultCode(): string {
    return DEFAULT_CODE.replace("'direito'", JSON.stringify(this.defaultKey() ?? 'direito'));
  }
  readonly keys = signal<string[]>([]);
  readonly defaultKey = signal<string | null>(null);
  private previousDefault: string | null = null;

  ngAfterViewInit(): void {
    this.registry.registerContainer('programatico', this.host().nativeElement, { maxTabs: 4 });
    this.previousDefault = this.registry.getDefaultContainer();
    this.refresh();
  }

  ngOnDestroy(): void {
    this.registry.unregisterContainer('programatico');
    if (this.previousDefault && this.registry.hasContainer(this.previousDefault)) {
      this.registry.setDefaultContainer(this.previousDefault);
    }
  }

  open(containerKey?: string): void {
    this.manager.open(NoteTabComponent, { containerKey, title: containerKey ?? 'Padrão' });
  }

  setDefault(key: string): void {
    this.registry.setDefaultContainer(key);
    this.refresh();
  }

  private refresh(): void {
    this.keys.set(this.registry.getContainerKeys());
    this.defaultKey.set(this.registry.getDefaultContainer());
  }
}
