import {
  SPLIT_CONTAINER_LAYOUTS,
  type ContainerState,
  type SplitBackdropOptions,
  type SplitBodySide,
  type SplitContainerLayout,
  type SplitScrollLock,
  type SplitWindowConfig,
  type SplitPanelGestures,
} from '../model/types.js';
import { validateContainerOptions } from '../model/validation.js';
import { SplitInvalidOptionError } from '../errors/errors.js';
import type {
  SplitAnimationEngineInput,
  SplitAnimationInput,
} from '../animation/animation-engine.js';
import { toClassList, type SplitStyledElement } from '../utils/dom.js';
import {
  SplitContainerMode,
  DefinedSplitContainerMode,
  DialogSplitContainerMode,
  ToastSplitContainerMode,
  InlineSplitContainerMode,
  OverlaySplitContainerMode,
  PushSplitContainerMode,
  mergeModeSettings,
  pickModeSettings,
  type SplitContainerPosition,
  type SplitModeDefinition,
  type SplitModeInput,
  type SplitModeClass,
  type SplitModeResolveContext,
  type SplitModeSettings,
} from './container-mode.js';

export interface SplitModeDefaults<
  T extends SplitStyledElement = any,
  D = any,
> extends SplitModeSettings<T> {
  mode?: SplitModeInput<T, D>;
}

/** Container defaults shared by all registrations, with optional per-kind overrides. */
export interface SplitContainerDefaultsConfig<
  T extends SplitStyledElement = any,
  D = any,
> extends SplitModeDefaults<T, D> {
  custom?: SplitModeDefaults<T, D>;
  body?: SplitModeDefaults<T, D>;
}

interface SelectedMode<T extends SplitStyledElement, D> {
  mode: SplitContainerMode<T, D>;
  settings: SplitModeSettings<T>;
}

type ResolvedBackdrop = SplitBackdropOptions &
  Required<Omit<SplitBackdropOptions, 'color' | 'opacity'>>;

/** Everything the engine needs to render a container in its mode. */
export interface SplitResolvedMode<T extends SplitStyledElement = any, D = any> {
  readonly mode: SplitContainerMode<T, D>;
  readonly kind: 'custom' | 'body';
  readonly layout: SplitContainerLayout;
  readonly position: SplitContainerPosition;
  readonly backdrop: ResolvedBackdrop | null;
  readonly scrollLock: SplitScrollLock;
  /** Whether Escape inside the panel dismisses the active content. */
  readonly closeOnEscape?: boolean;
  readonly gestures?: SplitPanelGestures;
  readonly side: SplitBodySide;
  readonly size: string | null;
  readonly width?: string;
  readonly height?: string;
  readonly pushTarget: T | string | null;
  readonly hostClass: string[];
  readonly panelClass: string[];
  readonly backdropClass: string[];
  /** Whether the container animates its transitions. */
  readonly animated: boolean;
  /**
   * Chosen animation engine (a name, an instance, a class or a function), or `undefined`
   * for the first registered one. Resolved by `SplitAnimationEngineRegistry` on each
   * transition, so engines registered later count.
   */
  readonly engine: SplitAnimationEngineInput<T> | undefined;
  /** Registered name or descriptor selection evaluated for each phase. */
  readonly animation: SplitAnimationInput<T> | undefined;
}

const isLayout = (value: unknown): value is SplitContainerLayout =>
  (SPLIT_CONTAINER_LAYOUTS as readonly unknown[]).includes(value);

/**
 * @internal Resolves modes and animations: built-in layouts, registered names, objects,
 * classes (created with DI), instances and functions, merged with the global defaults.
 * The animation engine is only chosen here; `SplitAnimationEngineRegistry` resolves it.
 */
export class SplitModeResolver<T extends SplitStyledElement = any, D = any> {
  constructor(
    private readonly config: Pick<SplitWindowConfig, 'bodySize'> = { bodySize: '420px' },
    private readonly defaults: SplitContainerDefaultsConfig<T, D> = {},
    private readonly createMode: (type: SplitModeClass<T, D>) => SplitContainerMode<T, D> = (
      type,
    ) => new type(),
  ) {}
  private readonly named = new Map<string, { input: SplitModeInput<T, D>; name: string }>();
  private readonly selections = new WeakMap<object, SelectedMode<T, D>>();
  private readonly alternatives = new WeakMap<
    object,
    Map<SplitModeInput<T, D>, SelectedMode<T, D>>
  >();
  private readonly localSettings = new WeakMap<object, object>();
  private readonly instances = new Map<SplitModeClass<T, D>, SplitContainerMode<T, D>>();
  private readonly builtins: Record<SplitContainerLayout, SplitContainerMode<T, D>> = {
    inline: new InlineSplitContainerMode(),
    push: new PushSplitContainerMode(),
    overlay: new OverlaySplitContainerMode(),
    dialog: new DialogSplitContainerMode(),
    toast: new ToastSplitContainerMode(),
  };

  registerMode(key: string, input: SplitModeInput<T, D>, name = key): void {
    if (typeof key !== 'string' || key.trim() === '' || isLayout(key)) {
      throw new SplitInvalidOptionError('mode.key', key, 'chave não vazia de um modo customizado');
    }
    const validInput =
      (typeof input === 'string' && input.trim() !== '') ||
      typeof input === 'function' ||
      (typeof input === 'object' && input !== null && !Array.isArray(input));
    if (!validInput) {
      throw new SplitInvalidOptionError(
        `modes.${key}`,
        input,
        'nome de modo, objeto, classe ou função',
      );
    }
    if (typeof name !== 'string' || name.trim() === '') {
      throw new SplitInvalidOptionError(`modes.${key}.name`, name, 'texto não vazio');
    }
    this.named.set(key, { input, name });
  }

  getModeName(key: string): string | undefined {
    return isLayout(key) ? key : this.named.get(key)?.name;
  }

  /** Names that `mode` accepts. */
  modeNames(): string[] {
    return [...SPLIT_CONTAINER_LAYOUTS, ...this.named.keys()];
  }

  /**
   * Early check of a container's mode, done on registration: unknown names and `inline`
   * on the body. Functions are only checked when they run.
   */
  validate(mode: unknown, kind: 'custom' | 'body', option: string): void {
    if (mode === undefined) return;
    if (typeof mode === 'string') {
      if (!isLayout(mode) && !this.named.has(mode)) this.unknown(option, mode);
      if (kind === 'body' && mode === 'inline') this.inlineOnBody(option);
    } else if (typeof mode === 'object' && mode !== null && !(mode instanceof SplitContainerMode)) {
      const layout = (mode as SplitModeDefinition<T, D>).layout;
      if (layout !== undefined && !isLayout(layout)) {
        throw new SplitInvalidOptionError(
          `${option}.layout`,
          layout,
          SPLIT_CONTAINER_LAYOUTS.join(' | '),
        );
      }
      if (kind === 'body' && layout === 'inline') this.inlineOnBody(option);
    }
  }

  /** Checks defaults before registrations exist. Named modes are resolved at registration. */
  validateDefaults(): void {
    validateContainerOptions(this.defaults, 'containerDefaults.');
    validateContainerOptions(this.defaults.custom, 'containerDefaults.custom.');
    validateContainerOptions(this.defaults.body, 'containerDefaults.body.', 'body');
  }

  /** Resolves a mode, including the same defaults for factories at registration and at selection. */
  select(ctx: SplitModeResolveContext): SelectedMode<T, D> {
    const { key, kind, options } = ctx;
    const defaults = this.defaultsFor(kind);
    const input =
      (options['mode'] as SplitModeInput<T, D> | undefined) ??
      defaults.mode ??
      (kind === 'body' ? 'overlay' : 'inline');
    const mode = this.resolveMode(
      input,
      {
        ...ctx,
        options: {
          ...defaults,
          ...options,
          ...mergeModeSettings(defaults, pickModeSettings<T>(options)),
        },
      },
      new Set(),
    );
    if (kind === 'body' && mode.layout === 'inline') this.inlineOnBody(`${key}.mode`);
    if (key === 'body-dialog' && mode.layout !== 'dialog') {
      throw new SplitInvalidOptionError('dialog.mode', input, 'modo com layout dialog');
    }
    if (key === 'body-toast' && mode.layout !== 'toast') {
      throw new SplitInvalidOptionError('toast.mode', input, 'modo com layout toast');
    }
    if (mode.layout === 'toast' && key !== 'body-toast') {
      throw new SplitInvalidOptionError(
        `${key}.mode`,
        input,
        'layout toast exclusivo de body-toast',
      );
    }
    return { mode, settings: mode.settings() };
  }

  /** Applies the same precedence when registering and when rendering a Panel. */
  settingsFor(
    kind: 'custom' | 'body',
    selection: SelectedMode<T, D>,
    local: object,
  ): SplitModeSettings<T> {
    const dialog = selection.mode.layout === 'dialog';
    const toast = selection.mode.layout === 'toast';
    return mergeModeSettings(
      kind === 'body' ? { closeWhenEmpty: true } : {},
      this.defaultsFor(kind),
      dialog ? { tabs: { enabled: false }, stack: { enabled: true } } : {},
      selection.settings,
      pickModeSettings<T>(local),
      toast
        ? {
            tabs: { enabled: false },
            stack: { enabled: true },
            openPreference: 'painel',
            closeWhenEmpty: true,
            backdrop: false,
            scrollLock: false,
            expand: false,
            canMovePanel: false,
            canMoveContent: false,
            gestures: false,
          }
        : {},
    );
  }

  private defaultsFor(kind: 'custom' | 'body'): SplitModeDefaults<T, D> {
    const defaults = mergeDefaults(this.defaults, this.defaults[kind]);
    if (kind === 'custom') return defaults;
    const { side: _side, closedDropZoneAnchor: _anchor, ...body } = defaults;
    void _side;
    void _anchor;
    return body;
  }

  remember(options: object, selection: SelectedMode<T, D>, local = options): void {
    this.selections.set(options, selection);
    this.localSettings.set(options, local);
  }

  /** Keeps the validated alternative so mounting a Panel uses exactly that selection. */
  rememberAlternative(
    options: object,
    input: SplitModeInput<T, D>,
    selection: SelectedMode<T, D>,
  ): void {
    let entries = this.alternatives.get(options);
    if (!entries) this.alternatives.set(options, (entries = new Map()));
    entries.set(input, selection);
  }

  /** The current mode, without evaluating animation or display options. */
  modeFor(container: ContainerState<T>): SplitContainerMode<T, D> {
    return this.selectionFor(container).mode;
  }

  private selectionFor(container: ContainerState<T>): SelectedMode<T, D> {
    const options = container.options as Record<string, unknown>;
    const { kind, side: bodySide } = container;
    const key = container.containerKey ?? container.key;
    const local = this.localSettings.get(options) ?? options;
    return container.panelMode !== undefined
      ? (this.alternatives.get(options)?.get(container.panelMode) ??
          this.select({
            key,
            kind,
            side: bodySide,
            options: { ...local, mode: container.panelMode },
          }))
      : (this.selections.get(options) ?? this.select({ key, kind, side: bodySide, options }));
  }

  /** Resolves settings and animation for the mode selected by the registry. */
  resolve(container: ContainerState<T>): SplitResolvedMode<T, D> {
    const { kind, side: bodySide, options } = container;
    const local = this.localSettings.get(options) ?? options;
    const selected = this.selectionFor(container);
    const { mode } = selected;
    const layout = mode.layout;
    const settings = this.settingsFor(kind, selected, local);
    const side: SplitBodySide = bodySide ?? settings.side ?? 'right';
    const panelDefaults = settings.panel;
    const defaultSize = panelDefaults?.defaultSize;
    const dimensions =
      container.panelSize ??
      (typeof defaultSize === 'string' ? panelDefaults?.sizes?.[defaultSize] : defaultSize);
    const cssLength = (length: number | string | undefined) =>
      typeof length === 'number' ? `${length}px` : length;
    const width = cssLength(dimensions?.width);
    const height = cssLength(dimensions?.height);
    const floating = layout === 'dialog' || layout === 'toast';
    const position = { ...settings.position, ...(floating && height && { height }) };
    if (layout === 'toast') {
      position.horizontal ??= 'right';
      position.vertical ??= 'bottom';
    }
    let size: string | null =
      (floating || side === 'left' || side === 'right' ? width : height) ?? settings.size ?? null;
    if (kind === 'body' || layout === 'overlay' || floating) size ??= this.config.bodySize;
    if (layout === 'inline' && kind === 'custom') size = null;
    const { animation, animationEngine } = settings;
    const input = settings.backdrop ?? layout === 'dialog';
    const backdrop =
      input === false
        ? null
        : {
            viewport:
              kind === 'body' || (layout === 'dialog' && settings.position?.viewport !== false),
            visible: true,
            blur: false,
            blockOutsideClick: true,
            closeOnOutsideClick: false,
            ...(input === true ? {} : input),
          };
    return {
      mode,
      kind,
      layout,
      position,
      backdrop,
      scrollLock: settings.scrollLock ?? false,
      closeOnEscape: settings.closeOnEscape ?? layout === 'dialog',
      gestures: settings.gestures || undefined,
      side,
      size,
      width,
      height,
      pushTarget: settings.pushTarget ?? null,
      hostClass: toClassList(settings.hostClass),
      panelClass: toClassList(settings.panelClass),
      backdropClass: toClassList(settings.backdropClass),
      animated: animation !== false && (animation !== undefined || animationEngine !== undefined),
      engine: animationEngine,
      animation,
    };
  }

  /** Resolves any mode input to an instance. */
  resolveMode(
    input: SplitModeInput<T, D>,
    ctx: SplitModeResolveContext,
    seen: Set<unknown>,
  ): SplitContainerMode<T, D> {
    if (seen.has(input)) {
      throw new SplitInvalidOptionError('mode', input, 'um modo sem referência circular');
    }
    seen.add(input);
    if (typeof input === 'string') {
      if (isLayout(input)) return this.builtins[input]; // built-in names cannot be replaced
      const named = this.named.get(input);
      if (named === undefined) this.unknown('mode', input);
      return this.resolveMode(named.input, ctx, seen);
    }
    if (input instanceof SplitContainerMode) return input;
    if (typeof input === 'function') {
      if (input.prototype instanceof SplitContainerMode) {
        return this.instantiate(input as SplitModeClass<T, D>);
      }
      return this.resolveMode(
        (input as (c: SplitModeResolveContext) => SplitModeInput<T, D>)(ctx),
        ctx,
        seen,
      );
    }
    if (typeof input === 'object' && input !== null) {
      const definition = input as SplitModeDefinition<T, D>;
      if (definition.layout !== undefined && !isLayout(definition.layout)) {
        throw new SplitInvalidOptionError(
          'mode.layout',
          definition.layout,
          SPLIT_CONTAINER_LAYOUTS.join(' | '),
        );
      }
      const base =
        definition.extends !== undefined
          ? this.resolveMode(definition.extends, ctx, seen)
          : this.builtins[definition.layout ?? (ctx.kind === 'body' ? 'overlay' : 'inline')];
      const delegate =
        definition.layout && definition.layout !== base.layout
          ? this.builtins[definition.layout]
          : base;
      return new DefinedSplitContainerMode(base, delegate, definition);
    }
    throw new SplitInvalidOptionError('mode', input, 'nome de modo, objeto, classe ou função');
  }

  /** Constructs the mode once through the adapter's class factory. */
  private instantiate(type: SplitModeClass<T, D>): SplitContainerMode<T, D> {
    let mode = this.instances.get(type);
    if (!mode) {
      mode = this.createMode(type);
      this.instances.set(type, mode);
    }
    return mode;
  }

  private unknown(option: string, name: string): never {
    throw new SplitInvalidOptionError(option, name, this.modeNames().join(' | '));
  }

  private inlineOnBody(option: string): never {
    throw new SplitInvalidOptionError(
      option,
      'inline',
      "'push', 'overlay' ou 'dialog' (inline não vale no body)",
    );
  }
}

function mergeDefaults<T extends SplitStyledElement, D>(
  base: SplitModeDefaults<T, D>,
  own: SplitModeDefaults<T, D> | undefined,
): SplitModeDefaults<T, D> {
  if (!own) return base;
  const merged = mergeModeSettings(pickModeSettings<T>(base), pickModeSettings<T>(own));
  return { ...merged, mode: own.mode ?? base.mode };
}
