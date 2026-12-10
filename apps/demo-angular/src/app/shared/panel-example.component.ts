import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import {
  SplitContainerDirective,
  SplitWindowManager,
  type SplitContainerOptions,
  type SplitWindowOptions,
} from '@split-window/angular';
import { literal } from './example-code';
import { demoErrorText } from './demo-error';
import { DemoExampleComponent } from './demo-example.component';
import { NoteTabComponent } from './tabs';

interface OpenAction {
  label: string;
  options?: SplitWindowOptions;
}

export interface PanelExample {
  id: string;
  title: string;
  description: string;
  options: SplitContainerOptions;
  codeOptions?: unknown;
  actions: readonly OpenAction[];
  preset?: string;
  scrollable?: boolean;
}

@Component({
  selector: 'demo-panel-example',
  imports: [DemoExampleComponent, SplitContainerDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <demo-example
      [name]="example().id"
      [heading]="example().title"
      [description]="example().description"
      [code]="code()"
      [preset]="example().preset"
      [resettable]="true"
      (restart)="reset()"
    >
      <div class="demo-actions">
        @for (action of example().actions; track action.label) {
          <button type="button" class="demo-button" (click)="open(action)">
            {{ action.label }}
          </button>
        }
      </div>
      <div class="stage" [class.scrollable]="example().scrollable">
        <div class="stage-content">
          <p>Conteúdo da página</p>
          @if (example().scrollable) {
            <p>Role esta área com o Painel aberto e depois de fechá-lo.</p>
          }
        </div>
        <div [splitContainer]="example().id" [splitContainerOptions]="example().options"></div>
      </div>
      <p class="demo-status" role="status">{{ status() }}</p>
    </demo-example>
  `,
  styles: `
    .stage {
      position: relative;
      display: flex;
      min-height: 230px;
      border: 1px dashed var(--demo-border);
      border-radius: 8px;
      overflow: hidden;
    }
    .stage-content {
      padding: 0.8rem;
      flex: 1;
      min-width: 0;
      background: repeating-linear-gradient(125deg, #f7fbff 0 36px, #eaf3fd 36px 72px);
    }
    .stage-content p {
      margin: 0 0 0.5rem;
    }
    .stage.scrollable {
      height: 250px;
      overflow: auto;
    }
    .scrollable .stage-content {
      min-height: 420px;
    }
    .demo-status:empty {
      display: none;
    }
  `,
})
export class PanelExampleComponent {
  private readonly manager = inject(SplitWindowManager);
  readonly example = input.required<PanelExample>();
  readonly status = signal('');
  readonly code = computed(() => {
    const { id, options, codeOptions, actions } = this.example();
    const opens = actions.map(
      ({ label, options }) =>
        `// ${label}\nmanager.open(NoteTabComponent, ${literal({ containerKey: id, ...options })});`,
    );
    return `<div splitContainer="${id}" [splitContainerOptions]="options"></div>

// Opções no componente Angular
readonly options = ${literal(codeOptions ?? options)};

${opens.join('\n\n')}`;
  });

  open(action: OpenAction): void {
    try {
      const ref = this.manager.open(NoteTabComponent, {
        containerKey: this.example().id,
        ...action.options,
      });
      this.status.set(
        ref.rejected ? 'A abertura foi recusada.' : `${ref.label} abriu em ${ref.panelKey}.`,
      );
    } catch (error) {
      this.status.set(demoErrorText(error));
    }
  }

  reset(): void {
    this.status.set('');
    void this.manager.dismissAll({ containerKey: this.example().id, force: true });
  }
}
