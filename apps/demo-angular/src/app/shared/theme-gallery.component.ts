import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import {
  SplitAppearanceActionDirective,
  SplitAppearanceDirective,
  SplitContainerDirective,
  SplitPanelTemplateDirective,
  SplitTabTemplateDirective,
  SplitWindowManager,
  type SplitContainerOptions,
  type SplitWindowRef,
} from '@split-window/angular';
import { APPEARANCE_RECIPES, appearanceCss } from './appearance-recipes';
import { DemoExampleComponent } from './demo-example.component';

@Component({
  selector: 'demo-theme-content',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="content">
      <label>Rascunho <input placeholder="Escreva e mova a aba" /></label>
    </div>
  `,
  styles: `
    .content {
      padding: 0.75rem;
    }
    label {
      display: grid;
      gap: 0.35rem;
    }
    input {
      padding: 0.4rem;
      border: 1px solid var(--split-border);
      border-radius: var(--split-radius);
      background: var(--split-bg);
      color: inherit;
      font: inherit;
    }
    input:focus-visible {
      outline: 2px solid var(--split-focus-ring);
    }
  `,
})
class ThemeContentComponent {}

@Component({
  selector: 'demo-theme-gallery',
  imports: [
    DemoExampleComponent,
    SplitContainerDirective,
    SplitAppearanceDirective,
    SplitPanelTemplateDirective,
    SplitTabTemplateDirective,
    SplitAppearanceActionDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <demo-example name="temas" heading="Temas CSS" [code]="themeCode">
      <div class="theme-grid">
        @for (recipe of recipes; track recipe.id) {
          <article class="theme-card">
            <h3>{{ recipe.name }}</h3>
            <div
              class="theme-host"
              [splitContainer]="'tema-' + recipe.id"
              [splitContainerOptions]="options"
              [style]="recipe.variables"
            ></div>
          </article>
        }
      </div>
      <div class="demo-actions body-actions">
        <button type="button" class="demo-button" (click)="open('body-right', 'Ciano no body')">
          Abrir painel ciano
        </button>
        <button type="button" class="demo-button" (click)="open('body-dialog', 'Diálogo Dark')">
          Abrir diálogo Dark
        </button>
      </div>
      <ng-container
        [splitAppearance]="{ variables: cyan }"
        [splitAppearanceFor]="{ containerKey: 'body-right' }"
      />
      <ng-container
        [splitAppearance]="{ variables: dark }"
        [splitAppearanceFor]="{ containerKey: 'body-dialog' }"
      />
    </demo-example>

    <demo-example
      name="templates-angular"
      heading="Abas e botões com templates Angular"
      [code]="templateCode"
    >
      <div class="demo-actions">
        <button type="button" class="demo-button" (click)="seedTemplates()">
          Abrir abas de exemplo
        </button>
        <button type="button" class="demo-button" (click)="movePriority()">
          Mover aba prioritária
        </button>
      </div>
      <div class="theme-grid">
        <div>
          <h3>Container com templates</h3>
          <div
            class="theme-host"
            splitContainer="tema-templates"
            [splitAppearance]="templateAppearance"
          >
            <ng-template splitTabTemplate="label" let-label="label">
              <span class="tab-label">{{ label }}</span>
            </ng-template>
            <ng-template splitTabTemplate="closeIcon"
              ><span aria-hidden="true">−</span></ng-template
            >
            <ng-template splitPanelTemplate="closeAllButton" let-action="action">
              <button class="split-icon-button custom-close" [splitAppearanceAction]="action">
                Limpar
              </button>
            </ng-template>
          </div>
        </div>
        <div>
          <h3>Container de destino</h3>
          <div
            class="theme-host"
            splitContainer="tema-destino"
            [splitAppearance]="{ variables: cyan }"
          ></div>
        </div>
      </div>
      @if (priority(); as ref) {
        <ng-container
          [splitAppearance]="priorityAppearance"
          [splitAppearanceFor]="{ tabId: ref.id }"
        >
          <ng-template splitTabTemplate="label" let-label="label">
            {{ label }} <span class="tab-badge">Prioritária</span>
          </ng-template>
        </ng-container>
      }
    </demo-example>
  `,
  styles: `
    .theme-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr));
      gap: 1rem;
    }
    .theme-grid h3 {
      margin: 0 0 0.5rem;
      font-size: 0.95rem;
    }
    .theme-host {
      min-width: 0;
      height: 8.5rem;
      --demo-priority-preview: #fde68a;
    }
    .body-actions,
    .theme-grid {
      margin-block-start: 0.75rem;
    }
    .custom-close {
      width: auto;
      padding: 0 0.55rem;
    }
    .tab-label {
      font-weight: 600;
    }
    .tab-badge {
      border-radius: 999px;
      background: #fef3c7;
      color: #78350f;
      padding: 0.08rem 0.4rem;
      font-size: 0.75em;
    }
  `,
})
export class ThemeGalleryComponent {
  private readonly manager = inject(SplitWindowManager);
  private readonly contents = new Set<SplitWindowRef>();
  protected readonly recipes = APPEARANCE_RECIPES;
  protected readonly dark = APPEARANCE_RECIPES.find((recipe) => recipe.id === 'dark')!.variables;
  protected readonly cyan = APPEARANCE_RECIPES.find((recipe) => recipe.id === 'ciano')!.variables;
  protected readonly options: SplitContainerOptions = { closeWhenEmpty: false };
  protected readonly templateAppearance = { actions: { expand: false } };
  protected readonly priorityAppearance = {
    variables: {
      '--split-tab-active-indicator': '#b45309',
      '--split-drag-preview-bg': 'var(--demo-priority-preview, #fffbeb)',
    },
  };
  protected readonly priority = signal<SplitWindowRef | null>(null);
  protected readonly themeCode = this.recipes
    .map((recipe) =>
      appearanceCss(`split-container[data-container-key="tema-${recipe.id}"]`, recipe.variables),
    )
    .join('\n\n');
  protected readonly templateCode = `<!-- Imports: SplitContainerDirective, SplitAppearanceDirective,
     SplitTabTemplateDirective, SplitPanelTemplateDirective, SplitAppearanceActionDirective -->
<div splitContainer="editor" [splitAppearance]="{ actions: { expand: false } }">
  <ng-template splitTabTemplate="label" let-label="label">
    <strong>{{ label }}</strong>
  </ng-template>
  <ng-template splitTabTemplate="closeIcon">
    <span aria-hidden="true">−</span>
  </ng-template>
  <ng-template splitPanelTemplate="closeAllButton" let-action="action">
    <button type="button" [splitAppearanceAction]="action">Limpar</button>
  </ng-template>
</div>`;

  constructor() {
    afterNextRender(() => {
      for (const recipe of this.recipes) {
        this.open(`tema-${recipe.id}`, 'Resumo');
        this.open(`tema-${recipe.id}`, 'Detalhes', false);
      }
      this.seedTemplates();
    });
    inject(DestroyRef).onDestroy(() => {
      for (const ref of this.contents) void ref.destroy();
    });
  }

  protected open(key: string, title: string, activate = true): SplitWindowRef {
    const ref = this.manager.open(ThemeContentComponent, { containerKey: key, title, activate });
    this.contents.add(ref);
    ref.destroyed.subscribe(() => this.contents.delete(ref));
    return ref;
  }

  protected seedTemplates(): void {
    if (!this.manager.getTabs('tema-templates').length) {
      this.open('tema-templates', 'Resumo');
      this.priority.set(this.open('tema-templates', 'Detalhes', false));
    }
    if (!this.manager.getTabs('tema-destino').length) this.open('tema-destino', 'Destino');
  }

  protected movePriority(): void {
    const ref = this.priority();
    if (!ref?.isOpen) return;
    const key = ref.containerKey === 'tema-destino' ? 'tema-templates' : 'tema-destino';
    const panel = this.manager.getPanelKeys(key)[0];
    if (panel) ref.moveTo(panel);
  }
}
