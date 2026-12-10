import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
  signal,
  type OnInit,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ExampleIndex } from './example-index';

@Component({
  selector: 'demo-example',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[attr.data-example]': 'name()',
    '[attr.id]': "'exemplo-' + name()",
  },
  template: `
    <section class="example" [attr.aria-labelledby]="'titulo-' + name()">
      <header class="example-header">
        <div>
          <h2 [id]="'titulo-' + name()" tabindex="-1">{{ heading() }}</h2>
          @if (description()) {
            <p>{{ description() }}</p>
          }
        </div>
        <div class="example-links">
          @if (preset()) {
            <a
              class="demo-text-link"
              routerLink="/playground"
              [queryParams]="{ cenario: preset() }"
            >
              Editar no Playground
            </a>
          }
          <a
            class="demo-text-link"
            [routerLink]="[]"
            [relativeTo]="route"
            queryParamsHandling="merge"
            [queryParams]="{ exemplo: name() }"
            [attr.aria-label]="'Link para ' + heading()"
            >Link direto</a
          >
        </div>
      </header>
      <ng-content select="[demo-toolbar]" />
      <div class="body" [class.workbench]="workbench()">
        <div class="result">
          <div class="pane-heading">
            <h3>{{ workbench() ? 'Configuração' : 'Demonstração' }}</h3>
            @if (resettable()) {
              <button type="button" class="demo-button" (click)="restart.emit()">Reiniciar</button>
            }
          </div>
          <ng-content />
        </div>
        <div class="side">
          <ng-content select="[demo-preview]" />
          <details class="source" [open]="!workbench()">
            <summary>Código</summary>
            <div class="source-content">
              <div class="source-actions">
                <button type="button" class="demo-button" (click)="copy()">Copiar código</button>
                <span role="status">{{ copyStatus() }}</span>
              </div>
              <pre
                class="code"
                tabindex="0"
                [attr.aria-label]="'Código de ' + heading()"
              ><code>{{ code() }}</code></pre>
            </div>
          </details>
        </div>
      </div>
    </section>
  `,
  styles: `
    :host {
      display: block;
      scroll-margin-top: 5.5rem;
      min-width: 0;
    }
    .example {
      background: var(--demo-bg);
      border: 1px solid var(--demo-border);
      border-radius: 14px;
      margin-block: 1.25rem;
      min-width: 0;
    }
    .example-header,
    .body {
      padding: clamp(0.85rem, 2vw, 1.25rem);
    }
    .example-header {
      border-bottom: 1px solid var(--demo-border);
      display: flex;
      justify-content: space-between;
      align-items: start;
      flex-wrap: wrap;
      gap: 0.55rem 1rem;
    }
    .example-header h2 {
      margin: 0;
    }
    .example-header p {
      margin: 0.45rem 0 0;
      color: var(--demo-muted);
    }
    .example-links {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem 1rem;
    }
    .body {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      align-items: start;
      gap: 1rem;
    }
    .result,
    .side {
      min-width: 0;
    }
    .pane-heading {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin-bottom: 0.65rem;
    }
    .pane-heading h3 {
      margin: 0;
    }
    .source {
      min-width: 0;
      background: var(--demo-code-bg);
      color: var(--demo-code-fg);
      border-radius: 9px;
    }
    .source summary {
      cursor: pointer;
      padding: 0.7rem 0.85rem;
      font-size: 0.9rem;
      font-weight: 650;
    }
    .source-content {
      border-top: 1px solid #344158;
    }
    .source-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      align-items: center;
      padding: 0.5rem 0.7rem 0;
      font-size: 0.8rem;
    }
    .code {
      margin: 0;
      padding: 0.8rem;
      font:
        0.83rem/1.55 ui-monospace,
        SFMono-Regular,
        Consolas,
        monospace;
      overflow: auto;
      max-height: min(48vh, 29rem);
      tab-size: 2;
    }
    .workbench {
      grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.05fr);
    }
    .workbench .side {
      align-self: start;
      position: sticky;
      top: 0.8rem;
    }
    .workbench .source {
      margin-top: 0.8rem;
    }
    @media (max-width: 1040px) {
      .body,
      .workbench {
        grid-template-columns: minmax(0, 1fr);
      }
      .workbench .side {
        grid-row: 1;
        position: static;
      }
    }
    @media (min-width: 721px) {
      :host {
        scroll-margin-top: 1rem;
      }
    }
  `,
})
export class DemoExampleComponent implements OnInit {
  readonly name = input.required<string>();
  readonly heading = input.required<string>();
  readonly description = input('');
  readonly code = input.required<string>();
  readonly preset = input<string>();
  readonly workbench = input(false);
  readonly resettable = input(false);
  readonly restart = output<void>();
  readonly copyStatus = signal('');
  protected readonly route = inject(ActivatedRoute);
  private readonly examples = inject(ExampleIndex);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);

  ngOnInit(): void {
    this.destroyRef.onDestroy(
      this.examples.add({
        id: this.name(),
        title: this.heading(),
        element: this.host.nativeElement,
      }),
    );
  }

  async copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.code());
      this.copyStatus.set('Código copiado.');
    } catch {
      this.copyStatus.set('Selecione o código para copiar.');
    }
  }
}
