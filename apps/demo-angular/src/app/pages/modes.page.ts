import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  type OnDestroy,
  type TemplateRef,
} from '@angular/core';
import {
  SplitContainerDirective,
  SplitContainerRegistry,
  PushSplitContainerMode,
  SplitWindowManager,
  type SplitAnimationContext,
  type SplitBodyContainerOptions,
  type SplitContainerOptions,
  type SplitModeSettings,
  type SplitTemplateContext,
  type SplitWindowRef,
} from '@split-window/angular';
import { fadeAnim, fadeOnHideAnim } from '@split-window/core/animations/fade';
import { scaleOnShowAnim } from '@split-window/core/animations/scale';
import { slideComGiroOnAttentionAnim } from '../shared/attention-slide';
import { CssSplitAnimationEngine } from '@split-window/css-animation';
import { DemoExampleComponent } from '../shared/demo-example.component';
import { NoteTabComponent } from '../shared/tabs';
import { Code, literal } from '../shared/example-code';

/** A mode by class: extends the built-in push and adds its own settings. */
export class CompactPushMode extends PushSplitContainerMode {
  override settings(): SplitModeSettings {
    return { size: '240px', panelClass: 'demo-compact', animation: 'collapse' };
  }
}

/** An engine by class: the CSS engine with a slower duration. */
export class SlowCssEngine extends CssSplitAnimationEngine {
  protected override duration(): string {
    return '700ms';
  }
}

/** An engine by function: reveals the panel with a clip-path. */
function clipEngine(ctx: SplitAnimationContext): Promise<void> | void {
  const { shell } = ctx.elements;
  if (typeof shell.animate !== 'function') return;
  ctx.started();
  const frames = [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }];
  const animation = shell.animate(ctx.phase === 'show' ? frames : frames.reverse(), {
    duration: 320,
    easing: 'ease-out',
    fill: 'both',
  });
  ctx.signal.addEventListener('abort', () => animation.cancel());
  return animation.finished.then(
    () => animation.cancel(),
    () => undefined,
  );
}

const BOTTOM_SHEET: SplitBodyContainerOptions = {
  mode: 'overlay',
  size: '55vh',
  tabs: { enabled: false },
  gestures: { dismiss: true, snapPoints: ['25vh', '55vh', '85vh'] },
  animation: 'slide',
};

const TOAST: SplitBodyContainerOptions = {
  position: { vertical: 'center', horizontal: 'center', margin: 16 },
  panel: { defaultSize: { width: 360 } },
  stack: { max: 4, onReject: 'cancel' },
  animation: 'fade',
};

const BOTTOM_SHEET_CODE = `registry.useBodyContainers({
  right: true,
  dialog: true,
  bottom: {
    mode: 'overlay',
    size: '55vh',
    tabs: { enabled: false },
    gestures: { dismiss: true, snapPoints: ['25vh', '55vh', '85vh'] },
    animation: 'slide',
  },
  default: 'right',
});
manager.open(NoteTabComponent, { containerKey: 'body-bottom' });`;

const ENGINE_SETUP: Record<string, string> = {
  'preset-css': `import { CssSplitAnimationEngine } from '@split-window/css-animation';
import { POP_CSS_PRESET } from './pop-preset';
provideSplitWindows({
  animationEngines: { css: new CssSplitAnimationEngine().addPreset('pop', POP_CSS_PRESET) },
});`,
  'preset-keyframes': `import { KeyframesSplitAnimationEngine } from '@split-window/keyframes-animation';
import { POP_KEYFRAMES_PRESET } from './pop-preset';
provideSplitWindows({
  animationEngines: { keyframes: new KeyframesSplitAnimationEngine().addPreset('pop', POP_KEYFRAMES_PRESET) },
});`,
  'motor-nome': `import { fadeAnim } from '@split-window/core/animations/fade';
import { KeyframesSplitAnimationEngine } from '@split-window/keyframes-animation';
provideSplitWindows({ animationEngines: { keyframes: new KeyframesSplitAnimationEngine() } });`,
  'motor-classe': `import { CssSplitAnimationEngine } from '@split-window/css-animation';
class SlowCssEngine extends CssSplitAnimationEngine {
  protected override duration() { return '700ms'; }
}`,
  'motor-funcao': `function clipEngine(ctx: SplitAnimationContext): Promise<void> {
  const frames = [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }];
  const animation = ctx.elements.shell.animate(
    ctx.phase === 'show' ? frames : frames.reverse(),
    { duration: 320, easing: 'ease-out', fill: 'both' },
  );
  ctx.started();
  ctx.signal.addEventListener('abort', () => animation.cancel());
  return animation.finished.then(() => animation.cancel(), () => undefined);
}`,
};
const MODE_SETUP: Record<string, string> = {
  'modo-drawer': `import { slideAnim } from '@split-window/core/animations/slide';
provideSplitWindows({
  modes: { drawer: {
    extends: 'overlay', size: '300px', panelClass: 'demo-drawer',
    animation: slideAnim({ show: { duration: 260 }, hide: { duration: 260 } }),
  } },
});`,
  'modo-classe': `class CompactPushMode extends PushSplitContainerMode {
  override settings(): SplitModeSettings {
    return { size: '240px', panelClass: 'demo-compact', animation: 'collapse' };
  }
}`,
  'modo-esquerda': `import { slideAnim } from '@split-window/core/animations/slide';
provideSplitWindows({
  modes: { drawer: { extends: 'overlay', size: '300px', animation: slideAnim({ show: { duration: 260 }, hide: { duration: 260 } }) } },
});`,
};

const ATTENTION_SETUP = `import { scaleOnShowAnim } from '@split-window/core/animations/scale';
import { fadeOnHideAnim } from '@split-window/core/animations/fade';
import { slideTransform, type AnimationDescriptor } from '@split-window/angular';

function slideComGiroOnAttentionAnim(): AnimationDescriptor<'attention'> {
  return {
    phase: 'attention',
    timing: { duration: 420 },
    describe: () => {
      const rest = slideTransform('left', 0) + ' rotate(0deg)';
      const out = slideTransform('left', '100%') + ' rotate(360deg)';
    return [{ target: 'shell', frames: [
      { offset: 0, transform: rest },
      { offset: 0.5, transform: out },
      { offset: 1, transform: rest },
    ] }];
    },
  };
}`;

const BODY_PUSH_CODE = `registry.useBodyContainers({
  right: { mode: 'push', size: '360px', animation: 'slide', allowedModes: ['dialog'] },
  dialog: true,
  default: 'right',
});
manager.open(NoteTabComponent, { containerKey: 'body-right' });
const [panelKey] = manager.getPanelKeys('body-right');
manager.setPanelMode(panelKey, 'dialog');`;

const DIALOG_CODE = `import { scaleOnShowAnim } from '@split-window/core/animations/scale';
import { fadeOnHideAnim } from '@split-window/core/animations/fade';
import { pulseOnAttentionAnim } from '@split-window/core/animations/pulse';
import { provideSplitWindows, type SplitContainerOptions } from '@split-window/angular';

provideSplitWindows({
  modes: {
    'dialogo-demo': {
      extends: 'dialog',
      maxTabs: 1,
      tabs: { enabled: true },
      stack: { enabled: false },
      onReject: 'cancel',
      size: '24rem',
      animation: { show: scaleOnShowAnim(), hide: fadeOnHideAnim(), attention: pulseOnAttentionAnim() },
    },
  },
});`;

@Component({
  imports: [DemoExampleComponent, SplitContainerDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Modos e animação</h1>
    <p>
      Containers da página usam <code>inline</code> por padrão. Os do body usam
      <code>overlay</code>. Ambos também aceitam <code>push</code> e <code>dialog</code>. Com
      <code>closeWhenEmpty</code> e animação, a última aba continua na tela enquanto o container sai
      e só é destruída no fim.
    </p>

    <demo-example
      name="layout-inline"
      heading="Inline no fluxo da página"
      [code]="inlineCode"
      [resettable]="true"
      (restart)="clear('modo-inline')"
    >
      <button type="button" class="demo-button primary" (click)="open('modo-inline')">
        Abrir no inline
      </button>
      <div class="modes-row">
        <div class="modes-content">O Painel ocupa seu próprio espaço no layout.</div>
        <div splitContainer="modo-inline" [splitContainerOptions]="inline"></div>
      </div>
    </demo-example>

    <demo-example
      name="layout-push"
      heading="Push desloca o conteúdo"
      [code]="pushCode"
      preset="painel-lateral"
      [resettable]="true"
      (restart)="clear('modo-push')"
    >
      <button
        type="button"
        class="demo-button primary"
        data-action="open-push"
        (click)="open('modo-push')"
      >
        Abrir no push
      </button>
      <div class="modes-row">
        <div class="modes-content">A área de conteúdo encolhe quando o Painel abre.</div>
        <div data-host="modo-push" splitContainer="modo-push" [splitContainerOptions]="push"></div>
      </div>
    </demo-example>

    <demo-example
      name="layout-overlay"
      heading="Overlay cobre o conteúdo"
      [code]="overlayCode"
      [resettable]="true"
      (restart)="clear('modo-overlay')"
    >
      <button
        type="button"
        class="demo-button primary"
        data-action="open-overlay"
        (click)="open('modo-overlay')"
      >
        Abrir no overlay
      </button>
      <div class="modes-row">
        <div class="modes-content">A área continua do mesmo tamanho sob o Painel.</div>
        <div
          data-host="modo-overlay"
          splitContainer="modo-overlay"
          [splitContainerOptions]="overlay"
        ></div>
      </div>
    </demo-example>

    <demo-example
      name="body-push-dialog"
      heading="Trocar um Painel de push para diálogo"
      [code]="bodyPushCode"
      preset="push-no-body"
      [resettable]="true"
      (restart)="clear('body-right')"
    >
      <p>
        Abra o Painel e altere a apresentação pelo menu de três pontos. O texto digitado no Content
        é preservado.
      </p>
      <button
        type="button"
        class="demo-button primary"
        data-action="body-push"
        (click)="bodyPush()"
      >
        Abrir na borda direita
      </button>
    </demo-example>

    <demo-example
      name="dialogo-central"
      heading="Diálogo central e padrões do modo"
      [code]="dialogViewportCode"
      [resettable]="true"
      (restart)="clear('dialog-viewport')"
    >
      <p>O modo registrado permite uma aba, então a segunda abertura é cancelada.</p>
      <button
        type="button"
        class="demo-button primary"
        data-action="dialog-viewport"
        (click)="openPair('dialog-viewport')"
      >
        Tentar abrir duas abas
      </button>
      <div splitContainer="dialog-viewport" [splitContainerOptions]="dialogViewport"></div>
    </demo-example>

    <demo-example
      name="dialogo-ancorado"
      heading="Diálogo ancorado no pai"
      [code]="dialogParentCode"
      preset="dialogo-ancorado"
      [resettable]="true"
      (restart)="clear('dialog-parent')"
    >
      <p>
        O Container sobrescreve o limite do modo e ancora o diálogo no canto inferior direito do
        pai.
      </p>
      <button
        type="button"
        class="demo-button primary"
        data-action="dialog-parent"
        (click)="openPair('dialog-parent')"
      >
        Abrir duas abas
      </button>
      <div class="modes-row modes-dialog-area" data-dialog-area>
        <div class="modes-content">Área de referência do diálogo ancorado</div>
        <div splitContainer="dialog-parent" [splitContainerOptions]="dialogParent"></div>
      </div>
    </demo-example>

    <demo-example
      name="modes-gestures"
      heading="Painel inferior com gestos"
      [code]="bottomSheetCode"
      preset="bottom-sheet"
      [resettable]="true"
      (restart)="clear('body-bottom')"
    >
      <p>
        Arraste a alça para ajustar a altura. Arraste para baixo além da menor parada para recolher.
      </p>
      <button
        type="button"
        class="demo-button"
        data-action="open-bottom-sheet"
        (click)="openBottomSheet()"
      >
        Abrir painel inferior
      </button>
    </demo-example>

    <demo-example
      name="pilha-inline"
      heading="Empilhar Painéis inline"
      [code]="stackCode"
      preset="pilha"
      [resettable]="true"
      (restart)="clear('pilha-inline')"
    >
      <p>
        Abra três Contents. Os dois primeiros recebem Painéis próprios e o terceiro abre como aba em
        um Painel existente.
      </p>
      <button
        type="button"
        class="demo-button primary"
        data-action="open-stack-inline"
        (click)="open('pilha-inline')"
      >
        Abrir em Resultados
      </button>
      <div
        data-host="pilha-inline"
        splitContainer="pilha-inline"
        [splitContainerOptions]="inlineStack"
      ></div>
    </demo-example>
    <demo-example
      name="pilha-dialogo"
      heading="Abrir diálogos independentes"
      [code]="stackDialogCode"
      [resettable]="true"
      (restart)="clear('body-dialog')"
    >
      <button
        type="button"
        class="demo-button primary"
        data-action="open-stack-dialog"
        (click)="open('body-dialog')"
      >
        Abrir diálogo
      </button>
    </demo-example>

    <demo-example
      name="pilha-toast"
      heading="Empilhar toasts"
      [code]="toastCode"
      preset="pilha-toast"
      [resettable]="true"
      (restart)="clear('body-toast')"
    >
      <button type="button" class="demo-button primary" (click)="openToast(toastContent)">
        Abrir toast
      </button>
      <ng-template #toastContent let-toast>
        <p class="toast-message">{{ toast.title() }}</p>
      </ng-template>
    </demo-example>

    @for (example of engineExamples; track example.key) {
      <demo-example
        [name]="example.key"
        [heading]="example.title"
        [code]="example.code"
        [resettable]="true"
        (restart)="clear(example.key)"
      >
        <button
          type="button"
          class="demo-button primary"
          [attr.data-open]="example.key"
          (click)="open(example.key)"
        >
          Abrir Painel animado
        </button>
        <div class="modes-row">
          <div class="modes-content">Feche o Painel para experimentar a saída.</div>
          <div
            [attr.data-host]="example.key"
            [splitContainer]="example.key"
            [splitContainerOptions]="example.options"
          ></div>
        </div>
      </demo-example>
    }
    @for (example of modeExamples; track example.key) {
      <demo-example
        [name]="example.key"
        [heading]="example.title"
        [code]="example.code"
        [resettable]="true"
        (restart)="clear(example.key)"
      >
        <button
          type="button"
          class="demo-button primary"
          [attr.data-open]="example.key"
          (click)="open(example.key)"
        >
          Abrir Painel
        </button>
        <div class="modes-row" [class.modes-reversed]="example.key === 'modo-esquerda'">
          <div class="modes-content">Conteúdo da página</div>
          <div
            [attr.data-host]="example.key"
            [splitContainer]="example.key"
            [splitContainerOptions]="example.options"
          ></div>
        </div>
      </demo-example>
    }
    <demo-example
      name="transicoes"
      heading="Eventos de transição e clique fora"
      [code]="transitionCode()"
      preset="atencao-customizada"
      [resettable]="true"
      (restart)="resetTransitions()"
    >
      <p>Abra, clique fora para chamar a atenção e feche o diálogo para ver a sequência.</p>
      <button type="button" class="demo-button primary" (click)="open('animacao-atencao')">
        Abrir diálogo animado
      </button>
      <label class="demo-field">
        Motor do mesmo descriptor
        <select [value]="attentionEngine()" (change)="selectAttentionEngine($event)">
          <option value="css">CSS</option>
          <option value="keyframes">Keyframes</option>
        </select>
      </label>
      <div splitContainer="animacao-atencao" [splitContainerOptions]="attentionOptions()"></div>
      <pre class="demo-log" data-log="transitions">{{ log().join('\\n') }}</pre>
    </demo-example>
  `,
  styles: `
    .modes-row {
      display: flex;
      height: 200px;
      margin: 0 0 12px;
      border: 1px dashed var(--demo-border);
      border-radius: 6px;
      overflow: hidden;
    }
    .modes-reversed {
      flex-direction: row-reverse;
    }
    .modes-dialog-area {
      min-height: 300px;
    }
    .modes-content {
      flex: 1 1 auto;
      min-width: 0;
      padding: 12px;
      color: var(--demo-muted);
    }
    .toast-message {
      margin: 0;
      padding: 0 1rem 1rem;
    }
  `,
})
export default class ModesPage implements OnDestroy {
  private readonly manager = inject(SplitWindowManager);
  private readonly registry = inject(SplitContainerRegistry);
  private bodyChanged = false;
  private toastSequence = 0;
  private readonly bodyContents = new Set<SplitWindowRef>();
  readonly inlineStack: SplitContainerOptions = {
    name: 'Resultados',
    stack: { enabled: true, max: 2 },
    tabs: { showWhenMultiple: true, max: 3 },
    openPreference: 'painel',
    closeWhenEmpty: true,
  };
  readonly stackCode = `registry.registerContainer('pilha-inline', host, {
  name: 'Resultados',
  stack: { enabled: true, max: 2 },
  tabs: { showWhenMultiple: true, max: 3 },
  openPreference: 'painel',
  closeWhenEmpty: true,
});

manager.open(NoteTabComponent, { containerKey: 'pilha-inline', openMode: 'auto' });`;
  readonly stackDialogCode = `registry.useBodyContainers();
manager.open(NoteTabComponent, { containerKey: 'body-dialog' }); // Cada chamada abre um diálogo.`;
  readonly toastCode = `registry.useBodyContainers({
  right: true,
  dialog: true,
  default: 'right',
  toast: ${literal(TOAST)},
});

manager.open(toastContent, { containerKey: 'body-toast', title: 'Alterações salvas' });`;
  readonly bodyPushCode = BODY_PUSH_CODE;
  readonly bottomSheetCode = BOTTOM_SHEET_CODE;
  readonly dialogViewport: SplitContainerOptions = { mode: 'dialogo-demo' };
  readonly dialogParent: SplitContainerOptions = {
    mode: 'dialogo-demo',
    maxTabs: 2,
    backdrop: { viewport: false, blockOutsideClick: false },
    position: {
      viewport: false,
      horizontal: 'right',
      vertical: 'bottom',
      margin: { right: 16, bottom: '1rem' },
    },
  };
  readonly dialogViewportCode =
    DIALOG_CODE + '\n\n' + this.layoutCode('dialog-viewport', this.dialogViewport);
  readonly dialogParentCode =
    DIALOG_CODE + '\n\n' + this.layoutCode('dialog-parent', this.dialogParent);
  readonly inline: SplitContainerOptions = { mode: 'inline', tabs: { max: 2 } };
  readonly inlineCode = this.layoutCode('modo-inline', this.inline);
  readonly attentionEngine = signal<'css' | 'keyframes'>('css');
  readonly attentionOptions = computed<SplitContainerOptions>(() => ({
    mode: 'dialog',
    animationEngine: this.attentionEngine(),
    animation: {
      show: scaleOnShowAnim(),
      hide: fadeOnHideAnim(),
      attention: slideComGiroOnAttentionAnim({ origin: 'left', duration: 420 }),
    },
  }));
  readonly transitionCode = computed(
    () =>
      ATTENTION_SETUP +
      '\n\n' +
      this.layoutCode('animacao-atencao', {
        ...this.attentionOptions(),
        animation: {
          show: new Code('scaleOnShowAnim()'),
          hide: new Code('fadeOnHideAnim()'),
          attention: new Code('slideComGiroOnAttentionAnim()'),
        },
      }) +
      `

manager.containerTransitions.subscribe(({ containerKey, key, phase, state, panelKey }) =>
  console.log(containerKey ?? key, phase, state, panelKey),
);
manager.backdropClick.subscribe(({ key }) => console.log(key));`,
  );

  selectAttentionEngine(event: Event): void {
    this.attentionEngine.set(
      (event.target as HTMLSelectElement).value === 'keyframes' ? 'keyframes' : 'css',
    );
  }
  readonly log = signal<string[]>([]);

  readonly push: SplitContainerOptions = {
    mode: 'push',
    side: 'right',
    size: '320px',
    closeWhenEmpty: true,
    animation: 'collapse',
    label: 'Push',
  };
  readonly overlay: SplitContainerOptions = {
    mode: 'overlay',
    side: 'right',
    size: '320px',
    closeWhenEmpty: true,
    animation: 'slide',
    label: 'Overlay',
  };

  readonly pushCode = this.layoutCode('modo-push', this.push);
  readonly overlayCode = this.layoutCode('modo-overlay', this.overlay);

  readonly engineKeys = [
    'preset-css',
    'preset-keyframes',
    'motor-nome',
    'motor-classe',
    'motor-funcao',
  ] as const;
  readonly engines: Record<string, SplitContainerOptions> = {
    // The "pop" preset added to both engines in app.config.ts.
    'preset-css': {
      mode: 'overlay',
      size: '300px',
      closeWhenEmpty: true,
      animation: 'pop',
      animationEngine: 'css',
    },
    'preset-keyframes': {
      mode: 'overlay',
      size: '300px',
      closeWhenEmpty: true,
      animation: 'pop',
      animationEngine: 'keyframes',
    },
    'motor-nome': {
      mode: 'overlay',
      size: '300px',
      closeWhenEmpty: true,
      animation: fadeAnim({ show: { duration: 250 }, hide: { duration: 250 } }),
      animationEngine: 'keyframes',
    },
    'motor-classe': {
      mode: 'overlay',
      size: '300px',
      closeWhenEmpty: true,
      animation: 'slide',
      animationEngine: SlowCssEngine,
    },
    'motor-funcao': {
      mode: 'overlay',
      size: '300px',
      closeWhenEmpty: true,
      animationEngine: clipEngine,
    },
  };

  readonly modeKeys = ['modo-drawer', 'modo-classe', 'modo-esquerda'] as const;
  readonly modes: Record<string, SplitContainerOptions> = {
    'modo-drawer': { mode: 'drawer', closeWhenEmpty: true },
    'modo-classe': { mode: CompactPushMode, closeWhenEmpty: true },
    'modo-esquerda': {
      mode: { extends: 'drawer', side: 'left', hostClass: 'demo-left' },
      closeWhenEmpty: true,
    },
  };

  readonly engineExamples = this.engineKeys.map((key, index) => {
    const options = this.engines[key]!;
    const titles = [
      'Preset no motor CSS',
      'Preset no motor Keyframes',
      'Escolher motor por nome',
      'Motor por classe',
      'Motor por função',
    ];
    const engine = key === 'motor-classe' ? new Code('SlowCssEngine') : new Code('clipEngine');
    const codeOptions =
      key === 'motor-classe' || key === 'motor-funcao'
        ? { ...options, animationEngine: engine }
        : key === 'motor-nome'
          ? {
              ...options,
              animation: new Code('fadeAnim({ show: { duration: 250 }, hide: { duration: 250 } })'),
            }
          : options;
    return {
      key,
      title: titles[index]!,
      options,
      code: ENGINE_SETUP[key] + '\n\n' + this.layoutCode(key, codeOptions),
    };
  });

  readonly modeExamples = this.modeKeys.map((key, index) => {
    const options = this.modes[key]!;
    const titles = ['Modo global', 'Modo por classe com injeção', 'Estender um modo no Container'];
    return {
      key,
      title: titles[index]!,
      options,
      code:
        MODE_SETUP[key] +
        '\n\n' +
        this.layoutCode(
          key,
          key === 'modo-classe' ? { ...options, mode: new Code('CompactPushMode') } : options,
        ),
    };
  });

  private layoutCode(key: string, options: unknown): string {
    return `<div splitContainer="${key}" [splitContainerOptions]="options"></div>

// Opções e abertura no componente Angular
readonly options = ${literal(options)};
manager.open(NoteTabComponent, { containerKey: '${key}' });`;
  }

  clear(key: string): void {
    if (this.registry.hasContainer(key))
      void this.manager.dismissAll({ containerKey: key, force: true });
  }

  resetTransitions(): void {
    this.clear('animacao-atencao');
    this.log.set([]);
  }

  private readonly subscription = this.manager.containerTransitions.subscribe((e) => {
    if (e.state === 'running' && e.progress === undefined) return;
    const container = e.containerKey ?? e.key;
    const panel = e.panelKey && e.panelKey !== container ? ` (${e.panelKey})` : '';
    this.appendLog(`${container}: ${e.phase} ${e.state}${panel}`);
  });

  constructor() {
    this.subscription.add(
      this.manager.backdropClick.subscribe(({ key }) => {
        this.appendLog(`${key}: backdropClick`);
      }),
    );
  }

  private appendLog(message: string): void {
    this.log.update((events) => [...events.slice(-11), message]);
  }

  open(key: string): void {
    const count = this.manager.getTabs(key).length + 1;
    const ref = this.manager.open(NoteTabComponent, { containerKey: key, title: `Aba ${count}` });
    if (key.startsWith('body-')) this.trackBody(ref);
  }

  openPair(key: string): void {
    this.open(key);
    this.open(key);
  }

  bodyPush(): void {
    this.registry.useBodyContainers({
      right: { mode: 'push', size: '360px', animation: 'slide', allowedModes: ['dialog'] },
      dialog: true,
      default: 'right',
    });
    this.bodyChanged = true;
    this.trackBody(
      this.manager.open(NoteTabComponent, { containerKey: 'body-right', title: 'Body push' }),
    );
  }

  openBottomSheet(): void {
    if (this.manager.isContainerOpen('body-bottom')) return;
    this.registry.useBodyContainers({
      right: true,
      dialog: true,
      bottom: BOTTOM_SHEET,
      default: 'right',
    });
    this.bodyChanged = true;
    this.trackBody(
      this.manager.open(NoteTabComponent, {
        containerKey: 'body-bottom',
        title: 'Painel inferior',
      }),
    );
  }

  openToast(content: TemplateRef<SplitTemplateContext>): void {
    if (!this.registry.hasContainer('body-toast')) {
      this.registry.useBodyContainers({
        right: true,
        dialog: true,
        default: 'right',
        toast: TOAST,
      });
      this.bodyChanged = true;
    }
    this.trackBody(
      this.manager.open(content, {
        containerKey: 'body-toast',
        title: `Aviso ${++this.toastSequence}`,
      }),
    );
  }

  private trackBody(ref: SplitWindowRef): void {
    if (ref.rejected) return;
    this.bodyContents.add(ref);
    ref.destroyed.subscribe(() => this.bodyContents.delete(ref));
  }

  ngOnDestroy(): void {
    this.subscription.unsubscribe();
    for (const ref of this.bodyContents) void ref.destroy();
    // Back to the app configuration.
    if (this.bodyChanged) this.registry.useBodyContainers();
  }
}
