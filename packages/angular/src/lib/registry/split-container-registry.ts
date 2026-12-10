import { Injectable, inject, type OnDestroy } from '@angular/core';
import {
  SPLIT_BODY_SIDES,
  SplitInvalidOptionError,
  mergeBackdrop,
  mergeModeSettings,
  type SplitBackdropInput,
  type SplitBodySide,
  SplitContainerRegistry as CoreSplitContainerRegistry,
  validateContainerOptions,
} from '@split-window/core';
import { SplitModeResolver } from '../modes/mode-resolver';
import { SPLIT_BODY_CONTAINERS, SPLIT_CONTAINER_DEFAULTS, SPLIT_WINDOW_MODES } from '../tokens';
import type {
  SplitBodyContainerOptions,
  SplitBodyContainersConfig,
  SplitContainerOptions,
} from '../types';

/** Options of `containerDefaults` copied into the containers when they are registered. */
const BEHAVIOR_KEYS = [
  'maxTabs',
  'onFull',
  'onReject',
  'closeWhenEmpty',
  'closedDropZone',
  'expand',
  'label',
  'name',
  'openPreference',
  'scrollLock',
  'panel',
  'canMovePanel',
  'canMoveContent',
  'gestures',
] as const;

function pickBehavior(source: object | undefined, extra: readonly string[] = []) {
  const result: Record<string, unknown> = {};
  if (!source) return result;
  for (const key of [...BEHAVIOR_KEYS, ...extra]) {
    const value = (source as Record<string, unknown>)[key];
    if (value !== undefined) result[key] = value;
  }
  return result;
}

/**
 * Configuration of the containers: registered containers, body containers and the default
 * container. It only stores: opening, closing and full screen are done by the controller
 * (`SplitWindowManager`). Injectable on its own, for example in a `provideAppInitializer`.
 *
 * Behavior options are resolved before the core stores each container. Global and
 * per-kind defaults are applied first, followed by mode settings and local options.
 * The engine resolves display settings separately.
 *
 * Registered only by `provideSplitWindows()`.
 */
@Injectable()
export class SplitContainerRegistry
  extends CoreSplitContainerRegistry<HTMLElement>
  implements OnDestroy
{
  private readonly resolver = inject(SplitModeResolver);
  /** Behavior defaults of custom containers (`containerDefaults` + `containerDefaults.custom`). */
  private readonly customDefaults: SplitContainerOptions;
  /** Behavior defaults of body containers (`containerDefaults` + `containerDefaults.body`). */
  private readonly bodyDefaults: SplitContainerOptions;

  constructor() {
    super(inject(SplitModeResolver));
    for (const modes of inject(SPLIT_WINDOW_MODES, { optional: true }) ?? []) {
      for (const [key, mode] of Object.entries(modes)) this.registerMode(key, mode);
    }
    const defaults = inject(SPLIT_CONTAINER_DEFAULTS);
    this.customDefaults = {
      ...pickBehavior(defaults),
      ...pickBehavior(defaults.custom, ['closedDropZoneAnchor']),
      ...this.backdropDefaults(defaults.backdrop, defaults.custom?.backdrop),
      ...this.panelDefaults(defaults, defaults.custom),
    };
    this.bodyDefaults = {
      ...pickBehavior(defaults),
      ...pickBehavior(defaults.body),
      ...this.backdropDefaults(defaults.backdrop, defaults.body?.backdrop),
      ...this.panelDefaults(defaults, defaults.body),
    };
    validateContainerOptions(this.customDefaults, 'containerDefaults.');
    validateContainerOptions(this.bodyDefaults, 'containerDefaults.body.', 'body');
    // provideSplitWindows({ bodyContainers }): the controller prepares containers that
    // already exist when it is created, so enabling them here is enough.
    const body = inject(SPLIT_BODY_CONTAINERS);
    if (body === true) this.useBodyContainers();
    else if (body) this.useBodyContainers(body);
  }

  override registerContainer(
    key: string,
    host: HTMLElement,
    options?: SplitContainerOptions,
  ): void {
    super.registerContainer(key, host, options);
  }

  override updateContainerOptions(key: string, options?: SplitContainerOptions): void {
    super.updateContainerOptions(key, options);
  }

  protected override configureOptions(
    key: string,
    kind: 'custom' | 'body',
    side: SplitBodySide | null,
    options: SplitContainerOptions & SplitBodyContainerOptions,
  ): SplitContainerOptions & SplitBodyContainerOptions {
    const defaults =
      kind === 'body' ? { closeWhenEmpty: true, ...this.bodyDefaults } : this.customDefaults;
    const prefix = side ? `${side}.` : '';
    this.resolver.validate(options.mode, kind, `${prefix}mode`);
    const mode = this.resolver.select({ key, kind, side, options: { ...defaults, ...options } });
    if (key === 'body-dialog' && mode.mode.layout !== 'dialog') {
      throw new SplitInvalidOptionError('dialog.mode', options.mode, 'modo com layout dialog');
    }
    const modeDefaults =
      mode.mode.layout === 'dialog'
        ? {
            tabs: { enabled: false },
            stack: { enabled: true },
          }
        : undefined;
    const configured = {
      ...defaults,
      ...pickBehavior(mode.settings, kind === 'custom' ? ['closedDropZoneAnchor'] : []),
      ...options,
      ...this.panelDefaults(defaults, modeDefaults, mode.settings, options),
      ...this.backdropDefaults(
        mergeBackdrop(defaults.backdrop, mode.settings.backdrop),
        options.backdrop,
      ),
    };
    validateContainerOptions(configured, prefix, kind);
    this.validatePanelDefaults(key, kind, side, configured);
    this.resolver.remember(configured, mode, options);
    return configured;
  }

  private panelDefaults(...layers: (SplitContainerOptions | undefined)[]): SplitContainerOptions {
    const result: SplitContainerOptions = {};
    if (layers.some((layer) => layer?.tabs)) {
      result.tabs = Object.assign(
        {},
        ...layers.map((layer) => ({
          ...(layer?.maxTabs !== undefined && { max: layer.maxTabs }),
          ...(layer?.onFull !== undefined && { onFull: layer.onFull }),
          ...(layer?.onReject !== undefined && { onReject: layer.onReject }),
          ...layer?.tabs,
        })),
      );
    }
    if (layers.some((layer) => layer?.stack)) {
      result.stack = Object.assign({}, ...layers.map((layer) => layer?.stack));
    }
    const { panel } = mergeModeSettings(...layers.map((layer) => ({ panel: layer?.panel })));
    if (panel !== undefined) result.panel = panel;
    return result;
  }

  private backdropDefaults(defaults?: SplitBackdropInput, own?: SplitBackdropInput) {
    const backdrop = mergeBackdrop(defaults, own);
    return backdrop === undefined ? {} : { backdrop };
  }

  override useBodyContainers(config?: SplitBodyContainersConfig): void {
    if (config && typeof config === 'object') {
      this.resolver.validate(config.defaults?.mode, 'body', 'defaults.mode');
      for (const side of [...SPLIT_BODY_SIDES, 'dialog'] as const) {
        const options = config[side];
        if (options && typeof options === 'object') {
          this.resolver.validate(options.mode, 'body', `${side}.mode`);
        }
      }
    }
    super.useBodyContainers(config);
  }

  ngOnDestroy(): void {
    this.destroy();
  }
}
