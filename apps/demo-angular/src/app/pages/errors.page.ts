import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { SplitContainerRegistry, SplitWindowManager } from '@split-window/angular';
import { SplitContainerRegistry as CoreSplitContainerRegistry } from '@split-window/core';
import { demoError } from '../shared/demo-error';
import { DemoExampleComponent } from '../shared/demo-example.component';
import { NoteTabComponent } from '../shared/tabs';

interface Scenario {
  id: string;
  label: string;
  heading: string;
  code: string;
  run: () => unknown;
}

@Component({
  imports: [DemoExampleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Erros</h1>
    <p>
      Cada erro de resolução tem uma mensagem que diz o que configurar e expõe os dados como
      propriedades.
    </p>
    @for (scenario of scenarios; track scenario.id) {
      <demo-example [name]="scenario.id" [heading]="scenario.heading" [code]="scenario.code">
        <div class="demo-actions">
          <button
            type="button"
            class="demo-button primary"
            [attr.data-error]="scenario.id"
            (click)="run(scenario)"
          >
            {{ scenario.label }}
          </button>
        </div>
        @if (selected() === scenario.id) {
          @if (result(); as r) {
            <p role="alert" data-field="error-name">
              <strong>{{ r.name }}</strong>
            </p>
            <p data-field="error-message">{{ r.message }}</p>
          }
        }
      </demo-example>
    }
  `,
})
export default class ErrorsPage {
  private readonly manager = inject(SplitWindowManager);
  private readonly registry = inject(SplitContainerRegistry);
  readonly selected = signal('');
  readonly result = signal<{ name: string; message: string } | null>(null);

  readonly scenarios: Scenario[] = [
    {
      id: 'not-found',
      heading: 'Container desconhecido',
      code: `manager.open(NoteTabComponent, { containerKey: 'contratos' });`,
      label: "containerKey: 'contratos'",
      run: () => this.manager.open(NoteTabComponent, { containerKey: 'contratos' }),
    },
    {
      id: 'body-disabled',
      heading: 'Container do body desabilitado',
      code: `manager.open(NoteTabComponent, { containerKey: 'body-left' });`,
      label: "containerKey: 'body-left'",
      run: () => this.manager.open(NoteTabComponent, { containerKey: 'body-left' }),
    },
    {
      id: 'no-default',
      heading: 'Nenhum Container configurado',
      code: `import { SplitContainerRegistry } from '@split-window/core';
new SplitContainerRegistry().resolveKey();`,
      label: 'Nenhum container configurado',
      // The first configured container is the automatic default, so this error only
      // happens with no container at all: an empty registry of the core shows it.
      run: () => new CoreSplitContainerRegistry<HTMLElement>().resolveKey(),
    },
    {
      id: 'reserved',
      heading: 'Chave reservada do body',
      code: `registry.registerContainer('body-top', document.body);`,
      label: "registerContainer('body-top')",
      run: () => this.registry.registerContainer('body-top', document.body),
    },
    {
      id: 'invalid',
      heading: 'Opção inválida',
      code: `registry.registerContainer('invalido', document.body, { maxTabs: 0 });`,
      label: 'maxTabs: 0',
      run: () => this.registry.registerContainer('invalido', document.body, { maxTabs: 0 }),
    },
  ];

  run(scenario: Scenario): void {
    this.selected.set(scenario.id);
    try {
      scenario.run();
      this.result.set({ name: 'Sem erro', message: '' });
    } catch (e) {
      this.result.set(demoError(e));
    }
  }
}
