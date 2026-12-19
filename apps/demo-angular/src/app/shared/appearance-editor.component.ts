import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
  TemplateRef,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import {
  SPLIT_APPEARANCE_TOKENS,
  SplitAppearanceActionDirective,
  SplitAppearanceRegistry,
  SplitPanelTemplateDirective,
  SplitTabTemplateDirective,
  SplitWindowManager,
  type SplitAppearanceTarget,
  type SplitCssVariables,
  type SplitPanelAppearanceContext,
  type SplitTabAppearanceContext,
} from '@split-window/angular';
import { APPEARANCE_RECIPES, appearanceCss } from './appearance-recipes';

const GROUPS = {
  palette: 'Paleta base',
  surface: 'Painel e conteúdo',
  tabs: 'Barra e abas',
  controls: 'Botões e toolbar',
  menu: 'Menu',
  drag: 'Arraste e soltura',
  backdrop: 'Backdrop',
  layers: 'Camadas',
} as const;

type TokenGroup = keyof typeof GROUPS;
type Scope = 'application' | 'container' | 'panel' | 'tab';
type CloseStyle = 'default' | 'icon' | 'button';

function scopeDepth(target: SplitAppearanceTarget): number {
  if (target === 'application') return 0;
  if ('containerKey' in target) return 1;
  return 'panelKey' in target ? 2 : 3;
}

interface AppearanceDraft {
  readonly target: SplitAppearanceTarget;
  readonly recipe: string;
  readonly variables: SplitCssVariables;
  readonly hideExpand: boolean;
  readonly hideCloseAll: boolean;
  readonly closeStyle: CloseStyle;
  readonly badge: boolean;
}

function selector(target: SplitAppearanceTarget): string {
  if (target === 'application') return ':root';
  if ('containerKey' in target) {
    const owner = JSON.stringify(target.containerKey);
    return [
      `[data-split-part="panel"][data-container-key=${owner}]`,
      `[data-split-part="backdrop"][data-container-key=${owner}]`,
      `[data-split-part="drop-zone"][data-split-owner-key=${owner}]`,
    ].join(',\n');
  }
  if ('panelKey' in target) {
    const panel = JSON.stringify(target.panelKey);
    return [
      `[data-split-part="panel"][data-panel-key=${panel}]`,
      `[data-split-part="backdrop"][data-panel-key=${panel}]`,
      `[data-split-part="drop-zone"][data-panel-key=${panel}]`,
    ].join(',\n');
  }
  const tab = JSON.stringify(target.tabId);
  return `[data-split-part="tab"][data-tab-id=${tab}],\n[data-split-content-id=${tab}]`;
}

@Component({
  selector: 'demo-appearance-editor',
  imports: [
    FormsModule,
    SplitAppearanceActionDirective,
    SplitPanelTemplateDirective,
    SplitTabTemplateDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'data-testid': 'playground-appearance' },
  template: `
    <fieldset>
      <legend>Aparência e templates</legend>
      <div class="appearance-fields">
        <label
          >Escopo
          <select [ngModel]="scope()" (ngModelChange)="scope.set($event)">
            <option value="application">Aplicação</option>
            <option value="container">Container selecionado</option>
            <option value="panel">Painel</option>
            <option value="tab">Aba</option>
          </select>
        </label>
        @if (scope() === 'panel') {
          <label
            >Painel
            <select [ngModel]="activePanel()" (ngModelChange)="panel.set($event)">
              @for (key of panels(); track key) {
                <option [value]="key">{{ key }}</option>
              }
            </select>
          </label>
        }
        @if (scope() === 'tab') {
          <label
            >Aba
            <select [ngModel]="activeTab()" (ngModelChange)="tab.set($event)">
              @for (ref of tabs(); track ref.id) {
                <option [value]="ref.id">{{ ref.label }}</option>
              }
            </select>
          </label>
        }
      </div>
      @if (target()) {
        <div class="appearance-fields">
          <label
            >Receita de aparência
            <select [ngModel]="draft()?.recipe ?? ''" (ngModelChange)="selectRecipe($event)">
              <option value="">Padrão</option>
              @for (recipe of recipes; track recipe.id) {
                <option [value]="recipe.id">{{ recipe.name }}</option>
              }
            </select>
          </label>
          <label
            >Grupo de variáveis
            <select [ngModel]="group()" (ngModelChange)="group.set($event)">
              @for (entry of groups; track entry.key) {
                <option [value]="entry.key">{{ entry.label }}</option>
              }
            </select>
          </label>
          @for (token of tokens(); track token) {
            <label>
              {{ token }}
              <input
                [ngModel]="draft()?.variables?.[token] ?? ''"
                (ngModelChange)="setVariable(token, $event)"
                placeholder="Herdar"
              />
            </label>
          }
        </div>
        <details>
          <summary>Ações e templates Angular</summary>
          <div class="appearance-fields">
            @if (scope() !== 'tab') {
              <label
                ><input
                  type="checkbox"
                  [ngModel]="draft()?.hideExpand ?? false"
                  (ngModelChange)="edit({ hideExpand: $event })"
                />
                Ocultar tela cheia</label
              >
              <label
                ><input
                  type="checkbox"
                  [ngModel]="draft()?.hideCloseAll ?? false"
                  (ngModelChange)="edit({ hideCloseAll: $event })"
                />
                Ocultar fechar abas do painel</label
              >
              <label
                >Botão de fechar abas do painel
                <select
                  [ngModel]="draft()?.closeStyle ?? 'default'"
                  (ngModelChange)="edit({ closeStyle: $event })"
                >
                  <option value="default">Padrão</option>
                  <option value="icon">Trocar ícone</option>
                  <option value="button">Trocar botão</option>
                </select>
              </label>
            }
            <label
              ><input
                type="checkbox"
                [ngModel]="draft()?.badge ?? false"
                (ngModelChange)="edit({ badge: $event })"
              />
              Adicionar badge à aba</label
            >
          </div>
        </details>
        <button type="button" class="demo-button" (click)="reset()">Restaurar aparência</button>
      } @else {
        <p>Abra um Content no container selecionado para editar esse escopo.</p>
      }
      <details [open]="!!css()">
        <summary>CSS da aparência</summary>
        <textarea aria-label="CSS gerado" [value]="css()" readonly rows="7"></textarea>
        <button type="button" class="demo-button" [disabled]="!css()" (click)="copy(css())">
          Copiar CSS
        </button>
      </details>
      @if (angularCode(); as snippet) {
        <details>
          <summary>Templates e configuração Angular</summary>
          <textarea
            aria-label="Código Angular gerado"
            [value]="snippet"
            readonly
            rows="12"
          ></textarea>
          <button type="button" class="demo-button" (click)="copy(snippet)">
            Copiar código Angular
          </button>
        </details>
      }
      <output role="status">{{ status() }}</output>
    </fieldset>
    <ng-template #closeIcon splitPanelTemplate="closeAllIcon"
      ><span aria-hidden="true">−</span></ng-template
    >
    <ng-template #closeButton splitPanelTemplate="closeAllButton" let-action="action">
      <button class="split-icon-button example-close" [splitAppearanceAction]="action">
        Limpar
      </button>
    </ng-template>
    <ng-template #tabLabel splitTabTemplate="label" let-label="label">
      {{ label }} <span class="badge">Exemplo</span>
    </ng-template>
  `,
  styles: `
    :host {
      display: block;
      margin-block: 0.75rem;
    }
    fieldset {
      min-width: 0;
    }
    .appearance-fields {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 13rem), 1fr));
      gap: 0.5rem;
      margin-block: 0.5rem;
    }
    .appearance-fields label {
      display: grid;
      gap: 0.2rem;
      font-size: 0.85rem;
      min-width: 0;
    }
    .appearance-fields label:has(input[type='checkbox']) {
      display: flex;
      align-items: center;
    }
    textarea {
      display: block;
      width: 100%;
      box-sizing: border-box;
      font: 0.8rem monospace;
    }
    details {
      margin-block: 0.55rem;
    }
    .badge {
      border: 1px solid currentColor;
      border-radius: 9px;
      padding: 0 0.3em;
      font-size: 0.75em;
    }
    .example-close {
      width: auto;
      padding: 0 0.55rem;
    }
  `,
})
export class AppearanceEditorComponent {
  readonly containerKey = input.required<string>();
  private readonly manager = inject(SplitWindowManager);
  private readonly appearance = inject(SplitAppearanceRegistry);
  private readonly changes = signal(0);
  private readonly drafts = signal<Readonly<Record<string, AppearanceDraft>>>({});
  private readonly registeredDrafts = new Map<
    string,
    { draft: AppearanceDraft; release: () => void }
  >();
  private readonly closeIcon = viewChild<TemplateRef<SplitPanelAppearanceContext>>('closeIcon');
  private readonly closeButton = viewChild<TemplateRef<SplitPanelAppearanceContext>>('closeButton');
  private readonly tabLabel = viewChild<TemplateRef<SplitTabAppearanceContext>>('tabLabel');
  protected readonly status = signal('');
  protected readonly recipes = APPEARANCE_RECIPES;
  protected readonly scope = signal<Scope>('container');
  protected readonly panel = signal('');
  protected readonly tab = signal('');
  protected readonly group = signal<TokenGroup>('palette');
  protected readonly groups = Object.entries(GROUPS).map(([key, label]) => ({ key, label }));
  protected readonly tokens = computed(() => SPLIT_APPEARANCE_TOKENS[this.group()]);
  protected readonly panels = computed(() => {
    this.changes();
    return this.manager.getPanelKeys(this.containerKey());
  });
  protected readonly tabs = computed(() => {
    this.changes();
    return this.manager.getTabs(this.containerKey());
  });
  protected readonly activePanel = computed(() =>
    this.panels().includes(this.panel()) ? this.panel() : this.panels()[0],
  );
  protected readonly activeTab = computed(() =>
    this.tabs().some((ref) => ref.id === this.tab()) ? this.tab() : this.tabs()[0]?.id,
  );
  protected readonly target = computed<SplitAppearanceTarget | null>(() => {
    switch (this.scope()) {
      case 'application':
        return 'application';
      case 'container':
        return { containerKey: this.containerKey() };
      case 'panel': {
        const panelKey = this.activePanel();
        return panelKey ? { panelKey } : null;
      }
      case 'tab': {
        const tabId = this.activeTab();
        return tabId ? { tabId } : null;
      }
    }
  });
  protected readonly draft = computed(() => this.drafts()[JSON.stringify(this.target())]);
  protected readonly css = computed(() =>
    Object.values(this.drafts())
      .sort((first, second) => scopeDepth(first.target) - scopeDepth(second.target))
      .map((draft) => appearanceCss(selector(draft.target), draft.variables))
      .filter(Boolean)
      .join('\n\n'),
  );
  protected readonly angularCode = computed(() => {
    const draft = this.draft();
    if (
      !draft ||
      !(
        Object.keys(draft.variables).length ||
        draft.closeStyle !== 'default' ||
        draft.badge ||
        draft.hideExpand ||
        draft.hideCloseAll
      )
    )
      return '';
    const templates = [
      draft.closeStyle === 'icon' &&
        '  <ng-template splitPanelTemplate="closeAllIcon"><span aria-hidden="true">−</span></ng-template>',
      draft.closeStyle === 'button' &&
        '  <ng-template splitPanelTemplate="closeAllButton" let-action="action">\n    <button class="split-icon-button example-close" [splitAppearanceAction]="action">Limpar</button>\n  </ng-template>',
      draft.badge &&
        '  <ng-template splitTabTemplate="label" let-label="label">{{ label }} <span class="badge">Exemplo</span></ng-template>',
    ]
      .filter(Boolean)
      .join('\n');
    const directives = [
      'SplitAppearanceDirective',
      draft.closeStyle !== 'default' && 'SplitPanelTemplateDirective',
      draft.closeStyle === 'button' && 'SplitAppearanceActionDirective',
      draft.badge && 'SplitTabTemplateDirective',
    ]
      .filter(Boolean)
      .join(', ');
    const styles = [
      draft.closeStyle === 'button' && '.example-close { width: auto; padding: 0 0.55rem; }',
      draft.badge &&
        '.badge { border: 1px solid currentColor; border-radius: 9px; padding: 0 0.3em; font-size: 0.75em; }',
    ]
      .filter(Boolean)
      .join('\n');
    return `<!-- Template Angular -->
<ng-container [splitAppearanceFor]="appearanceTarget" [splitAppearance]="appearance">
${templates}
</ng-container>

// Adicione as diretivas aos imports do componente standalone
import { ${directives}, type SplitAppearanceTarget, type SplitAppearance } from '@split-window/angular';

// Campos no componente. Obtenha panelKey e tabId das refs da sua sessão.
readonly appearanceTarget: SplitAppearanceTarget = ${JSON.stringify(draft.target)};
readonly appearance: SplitAppearance = ${JSON.stringify(
      {
        variables: draft.variables,
        actions: {
          ...(draft.hideExpand ? { expand: false } : {}),
          ...(draft.hideCloseAll ? { closeAll: false } : {}),
        },
      },
      null,
      2,
    )};${styles ? `\n\n/* CSS do componente */\n${styles}` : ''}`;
  });

  constructor() {
    this.manager.changes
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.changes.update((n) => n + 1));
    effect(() => {
      const drafts = this.drafts();
      const closeIcon = this.closeIcon();
      const closeButton = this.closeButton();
      const tabLabel = this.tabLabel();
      for (const [key, registration] of this.registeredDrafts) {
        if (drafts[key] === registration.draft) continue;
        registration.release();
        this.registeredDrafts.delete(key);
      }
      for (const [key, draft] of Object.entries(drafts)) {
        if (this.registeredDrafts.has(key)) continue;
        const release = this.appearance.register(draft.target, {
          variables: draft.variables,
          actions: {
            ...(draft.hideExpand ? { expand: false } : {}),
            ...(draft.hideCloseAll ? { closeAll: false } : {}),
          },
          panelTemplates: {
            ...(draft.closeStyle === 'icon' ? { closeAllIcon: closeIcon } : {}),
            ...(draft.closeStyle === 'button' ? { closeAllButton: closeButton } : {}),
          },
          tabTemplates: draft.badge ? { label: tabLabel } : {},
        });
        this.registeredDrafts.set(key, { draft, release });
      }
    });
    inject(DestroyRef).onDestroy(() => {
      for (const registration of this.registeredDrafts.values()) registration.release();
    });
  }

  protected edit(patch: Partial<Omit<AppearanceDraft, 'target'>>): void {
    const target = this.target();
    if (!target) return;
    const key = JSON.stringify(target);
    const current = this.drafts()[key] ?? {
      target,
      recipe: '',
      variables: {},
      hideExpand: false,
      hideCloseAll: false,
      closeStyle: 'default' as const,
      badge: false,
    };
    this.drafts.update((values) => ({ ...values, [key]: { ...current, ...patch } }));
  }

  protected selectRecipe(recipe: string): void {
    this.edit({
      recipe,
      variables: this.recipes.find((entry) => entry.id === recipe)?.variables ?? {},
    });
  }

  protected setVariable(name: `--${string}`, value: string): void {
    if (/[;{}]/.test(value)) return;
    const variables = { ...this.draft()?.variables };
    if (value.trim()) variables[name] = value.trim();
    else delete variables[name];
    this.edit({ recipe: '', variables });
  }

  protected reset(): void {
    const key = JSON.stringify(this.target());
    this.drafts.update((drafts) => {
      const next = { ...drafts };
      delete next[key];
      return next;
    });
  }

  protected async copy(value: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(value);
      this.status.set('Copiado');
    } catch {
      this.status.set('Selecione o código para copiar.');
    }
  }
}
