import { Subject } from 'rxjs';
import {
  SplitContainerNotFoundError,
  SplitDuplicateContainerError,
  SplitInvalidOptionError,
  SplitNoDefaultContainerError,
  SplitReservedContainerKeyError,
} from '../errors/errors.js';
import {
  SPLIT_BODY_SIDES,
  bodyContainerKey,
  bodySideOf,
  type ContainerState,
  type SplitBodyContainerOptions,
  type SplitBodyContainersConfig,
  type SplitBodySide,
  type SplitBodyPlacement,
  type SplitTabsOptions,
  type SplitStackOptions,
  type SplitContainerOptions,
  type SplitPanelSize,
} from '../model/types.js';
import {
  validateContainerKey,
  validateContainerOptions,
  validateToastPosition,
} from '../model/validation.js';
import { SplitContainerRef, SplitPanelRef } from '../manager/split-hierarchy-refs.js';
import { SplitContainerStack } from '../stack/split-container-stack.js';
import { SplitModeResolver } from '../modes/mode-resolver.js';
import {
  mergeModeSettings,
  pickModeSettings,
  type SplitModeInput,
} from '../modes/container-mode.js';

const BODY_PLACEMENTS: readonly SplitBodyPlacement[] = [...SPLIT_BODY_SIDES, 'dialog', 'toast'];

type AnyContainerOptions<THost> = SplitContainerOptions<THost> & SplitBodyContainerOptions<THost>;

/**
 * Record of a container: its configuration, kept by the registry. The runtime fields
 * (`open`, `expanded`, `mounted`, `stack`) are written only by the manager. The engine
 * sees it as a read-only `ContainerState`.
 */
export class ContainerRecord<THost = unknown> implements ContainerState<THost> {
  /** @internal Written by the manager. */
  open = false;
  /** @internal Written by the manager. */
  expanded = false;
  /** @internal Written by the manager. */
  mounted = false;
  /** @internal Created by the manager on the first tab opened or moved to the container. */
  stack: SplitContainerStack | null = null;

  constructor(
    readonly key: string,
    private readonly kindValue: 'custom' | 'body',
    private readonly sideValue: SplitBodySide | null,
    private readonly hostValue: THost | null,
    private ownOptions: Readonly<AnyContainerOptions<THost>>,
    readonly panelKey?: string,
  ) {}

  /** @internal Registration that owns this panel, when it is a mounted or mountable panel. */
  registration?: ContainerRecord<THost>;
  /** @internal An outgoing panel continues to occupy its slot until its hide completes. */
  closingPanel = false;
  /** @internal */
  retireWhenClosed = false;
  panelModeKey: string | null = null;
  panelMode?: SplitModeInput;
  panelSize?: SplitPanelSize;
  panelRevision = 0;
  private retainedTabs?: SplitTabsOptions;

  get containerKey(): string {
    return this.registration?.key ?? this.key;
  }
  get kind(): 'custom' | 'body' {
    return this.registration?.kind ?? this.kindValue;
  }
  get side(): SplitBodySide | null {
    return this.registration ? this.registration.side : this.sideValue;
  }
  get host(): THost | null {
    return this.registration ? this.registration.host : this.hostValue;
  }
  get options(): Readonly<AnyContainerOptions<THost>> {
    return this.registration?.options ?? this.ownOptions;
  }
  set options(value: Readonly<AnyContainerOptions<THost>>) {
    this.ownOptions = value;
  }
  get name(): string {
    return this.options.name?.trim() || this.containerKey;
  }

  get stackOptions(): SplitStackOptions {
    return { enabled: this.options.mode === 'dialog', ...this.options.stack };
  }

  get stackEnabled(): boolean {
    return this.stackOptions.enabled === true;
  }

  get tabOptions(): SplitTabsOptions {
    const { tabs, maxTabs, onFull, onReject, mode } = this.options;
    return (
      this.retainedTabs ?? {
        enabled: mode !== 'dialog',
        max: maxTabs,
        onFull,
        onReject,
        ...tabs,
      }
    );
  }

  /** @internal Retain the transferred panel's contents and tab policy. */
  transferTo(registration: ContainerRecord<THost>): void {
    this.retainedTabs = this.tabOptions;
    this.registration = registration;
    this.retireWhenClosed = true;
  }

  get label(): string {
    return this.options.label ?? this.containerKey;
  }

  get closeWhenEmpty(): boolean {
    return this.options.closeWhenEmpty ?? this.kind === 'body';
  }
}

/** @internal Events the manager listens to. */
export type RegistryEvent<THost> =
  | { type: 'registered'; record: ContainerRecord<THost> }
  | { type: 'removing'; record: ContainerRecord<THost> }
  | { type: 'updated'; record: ContainerRecord<THost> };

/**
 * Configuration of the containers: registered containers, body containers and the default
 * container. It only stores; opening, closing and expanding are done by the manager.
 * The registry is independent of the manager.
 */
export class SplitContainerRegistry<THost = unknown> {
  private readonly containers = new Map<string, ContainerRecord<THost>>();
  private defaultKey: string | null = null;
  private readonly panels = new Map<string, ContainerRecord<THost>>();
  private readonly panelsByKey = new Map<string, ContainerRecord<THost>>();
  private readonly containerRefs = new WeakMap<ContainerRecord<THost>, SplitContainerRef<THost>>();
  private readonly panelRefs = new WeakMap<ContainerRecord<THost>, SplitPanelRef<THost>>();
  private readonly registeredSubject = new Subject<SplitContainerRef<THost>>();
  private readonly unregisteredSubject = new Subject<SplitContainerRef<THost>>();
  readonly containerRegistered = this.registeredSubject.asObservable();
  readonly containerUnregistered = this.unregisteredSubject.asObservable();
  private nextPanel = 0;

  /** @internal */
  readonly _events = new Subject<RegistryEvent<THost>>();

  constructor(readonly modeResolver = new SplitModeResolver()) {
    modeResolver.validateDefaults();
  }

  /** Registers or replaces a custom mode in the catalog shared by this registry. */
  registerMode(key: string, mode: SplitModeInput, options?: { name?: string }): void {
    this.modeResolver.registerMode(key, mode, options?.name);
  }

  /** Display name of a mode, by default its key. */
  getModeName(key: string): string | undefined {
    return this.modeResolver.getModeName(key);
  }

  /** @internal */
  _modeChoices(registration: ContainerRecord<THost>) {
    return (registration.options.allowedModes ?? []).map((item) =>
      typeof item === 'string'
        ? { key: item, name: this.getModeName(item) ?? item, mode: item as SplitModeInput }
        : { ...item, name: item.name ?? item.key },
    );
  }

  protected validatePanelDefaults(
    key: string,
    kind: 'custom' | 'body',
    side: SplitBodySide | null,
    options: AnyContainerOptions<THost>,
    local: AnyContainerOptions<THost>,
  ): void {
    const size = options.panel?.defaultSize;
    if (typeof size === 'string' && !Object.hasOwn(options.panel?.sizes ?? {}, size))
      throw new SplitInvalidOptionError(
        'panel.defaultSize',
        size,
        'nome de um preset do Container',
      );
    const keys = new Set<string>();
    for (const item of options.allowedModes ?? []) {
      if (typeof item !== 'string' && (!item || typeof item !== 'object' || !item.mode))
        throw new SplitInvalidOptionError('allowedModes', item, 'nome ou definição de modo');
      const modeKey = typeof item === 'string' ? item : item.key;
      validateContainerKey(modeKey, 'allowedModes.key');
      if (keys.has(modeKey))
        throw new SplitInvalidOptionError('allowedModes.key', modeKey, 'chave única');
      keys.add(modeKey);
      if (
        typeof item !== 'string' &&
        item.name !== undefined &&
        (typeof item.name !== 'string' || !item.name.trim())
      )
        throw new SplitInvalidOptionError('allowedModes.name', item.name, 'texto não vazio');
      const input = typeof item === 'string' ? item : item.mode;
      const selection = this.modeResolver.select({
        key,
        kind,
        side,
        options: { ...local, mode: input },
      });
      const { backdrop, closeOnEscape } = this.modeResolver.settingsFor(kind, selection, local);
      validateContainerOptions({ backdrop, closeOnEscape }, `allowedModes.${modeKey}.`);
      this.modeResolver.rememberAlternative(options, input, selection);
    }
  }

  /** Registers a container on a host. Throws for reserved, duplicate or invalid keys. */
  registerContainer(key: string, host: THost, options?: SplitContainerOptions<THost>): void {
    validateContainerKey(key, 'key');
    if (key.startsWith('body-')) throw new SplitReservedContainerKeyError(key);
    if (this.containers.has(key) || this.panelsByKey.has(key))
      throw new SplitDuplicateContainerError(key);
    if (host === null || host === undefined) {
      throw new SplitInvalidOptionError('host', host, 'o elemento host do container');
    }
    validateContainerOptions(options);
    const configured = this.configureOptions(key, 'custom', null, { ...options });
    const record = new ContainerRecord(key, 'custom', null, host, configured);
    this.register(record);
  }

  /** Replaces the options of a custom container, preserving its open tabs. */
  updateContainerOptions(key: string, options?: SplitContainerOptions<THost>): void {
    const record = this.assertExists(key);
    if (record.kind === 'body') throw new SplitReservedContainerKeyError(key);
    validateContainerOptions(options);
    record.options = this.configureOptions(key, 'custom', null, { ...options });
    this._events.next({ type: 'updated', record });
    this._syncContainerRef(record);
  }

  /** Unregisters a container. Its tabs receive `dismiss('container-removed')`, without `canClose`. */
  unregisterContainer(key: string): void {
    const record = this.containers.get(key);
    if (!record) return;
    if (record.kind === 'body') {
      throw new SplitReservedContainerKeyError(key);
    }
    this.remove(record);
  }

  /**
   * Enables body containers. Without arguments: `{ right: true, dialog: true, default: 'right' }`.
   * A new call replaces the previous config: sides not given are disabled.
   */
  useBodyContainers(config?: SplitBodyContainersConfig<THost>): void {
    const cfg: SplitBodyContainersConfig<THost> = config ?? {
      right: true,
      dialog: true,
      default: 'right',
    };
    if (cfg === null || typeof cfg !== 'object') {
      throw new SplitInvalidOptionError('useBodyContainers', cfg, 'objeto');
    }
    validateContainerOptions(cfg.defaults, 'defaults.', 'body');
    this.modeResolver.validate(cfg.defaults?.mode, 'body', 'defaults.mode');
    const enabled = new Map<SplitBodyPlacement, AnyContainerOptions<THost>>();
    for (const side of BODY_PLACEMENTS) {
      const value = cfg[side];
      if (value === undefined || value === false) continue;
      if (value !== true && (value === null || typeof value !== 'object')) {
        throw new SplitInvalidOptionError(side, value, 'boolean ou objeto de opções');
      }
      const own = value === true ? {} : value;
      const key = bodyContainerKey(side);
      validateContainerOptions(own, `${side}.`, 'body');
      this.modeResolver.validate(own.mode, 'body', `${side}.mode`);
      if (side === 'toast') validateToastPosition(own.position);
      const options = this.configureOptions(key, 'body', bodySideOf(key), {
        ...cfg.defaults,
        ...((side === 'dialog' || side === 'toast') && { mode: side }),
        ...own,
        ...mergeModeSettings<THost>(
          pickModeSettings<THost>(cfg.defaults),
          pickModeSettings<THost>(own),
        ),
      });
      enabled.set(side, options);
    }
    if (cfg.default !== undefined) {
      if (!BODY_PLACEMENTS.includes(cfg.default)) {
        throw new SplitInvalidOptionError('default', cfg.default, BODY_PLACEMENTS.join(' | '));
      }
      if (!enabled.has(cfg.default)) {
        throw new SplitContainerNotFoundError(bodyContainerKey(cfg.default), this.keys(), true);
      }
    }

    for (const side of BODY_PLACEMENTS) {
      const key = bodyContainerKey(side);
      const existing = this.containers.get(key);
      const options = enabled.get(side);
      if (existing && !options) {
        this.remove(existing);
      } else if (existing && options) {
        existing.options = options;
        this._events.next({ type: 'updated', record: existing });
        this._syncContainerRef(existing);
      } else if (options) {
        const record = new ContainerRecord<THost>(key, 'body', bodySideOf(key), null, options);
        this.register(record);
      }
    }
    if (cfg.default) this.defaultKey = bodyContainerKey(cfg.default);
  }

  /** Produces the options used by the manager and remembers the selected presentation. */
  protected configureOptions(
    key: string,
    kind: 'custom' | 'body',
    side: SplitBodySide | null,
    local: AnyContainerOptions<THost>,
  ): AnyContainerOptions<THost> {
    const prefix = kind === 'body' ? `${key.slice('body-'.length)}.` : '';
    this.modeResolver.validate(local.mode, kind, `${prefix}mode`);
    const selected = this.modeResolver.select({ key, kind, side, options: { ...local } });
    const settings = this.modeResolver.settingsFor(kind, selected, local);
    const configured = { ...local, ...settings };
    if (kind === 'body') {
      delete configured.side;
      delete configured.closedDropZoneAnchor;
    }
    validateContainerOptions(configured, prefix, kind);
    if (selected.mode.layout === 'toast') {
      validateToastPosition(configured.position);
      if (configured.allowedModes?.length) {
        throw new SplitInvalidOptionError(
          'toast.allowedModes',
          configured.allowedModes,
          'lista vazia',
        );
      }
    }
    this.validatePanelDefaults(key, kind, side, configured, local);
    this.modeResolver.remember(configured, selected, local);
    return configured;
  }

  /**
   * Sets the default container. `null` removes the explicit choice and goes back to the
   * automatic default (the first configured container).
   */
  setDefaultContainer(key: string | null): void {
    if (key !== null) this.assertExists(key);
    this.defaultKey = key;
  }

  /**
   * The default container: the one set with `setDefaultContainer()` (or `default` of
   * `useBodyContainers`), otherwise the first configured container, in registration order.
   * `null` only while no container is configured.
   */
  getDefaultContainer(): string | null {
    return this.defaultKey ?? this.containers.keys().next().value ?? null;
  }

  /** Whether the default was chosen explicitly (`false` when it is the automatic one). */
  hasExplicitDefaultContainer(): boolean {
    return this.defaultKey !== null;
  }

  hasContainer(key: string): boolean {
    return this.containers.has(key);
  }

  /** Keys of all configured containers, in registration order. */
  getContainerKeys(): string[] {
    return this.keys();
  }

  /** The current registration for a key. */
  getContainerRef(key: string): SplitContainerRef<THost> | null {
    const record = this.containers.get(key);
    return record ? (this.containerRefs.get(record) ?? null) : null;
  }

  /** A Panel reference remains the same when moved to another registration. */
  getPanelRef(key: string): SplitPanelRef<THost> | null {
    const panel = this._panel(key);
    return panel ? (this.panelRefs.get(panel) ?? null) : null;
  }

  /**
   * Resolves the container of an `open()`: `containerKey ?? default`, with explicit errors.
   * Without a key and without any configured container, throws `SplitNoDefaultContainerError`.
   */
  resolveKey(containerKey?: string): string {
    if (containerKey !== undefined) return this.assertExists(containerKey).key;
    const key = this.getDefaultContainer();
    if (key === null) throw new SplitNoDefaultContainerError(this.keys());
    return key;
  }

  /** Returns the record of a key, or throws `SplitContainerNotFoundError`. */
  assertExists(key: string): ContainerRecord<THost> {
    const record = this.containers.get(key);
    if (!record) {
      throw new SplitContainerNotFoundError(
        key,
        this.keys(),
        BODY_PLACEMENTS.some((placement) => bodyContainerKey(placement) === key),
      );
    }
    return record;
  }

  /** @internal */
  _get(key: string): ContainerRecord<THost> | undefined {
    return this.panels.get(key) ?? this.panelsByKey.get(key) ?? this.containers.get(key);
  }

  /** @internal */
  _panel(key: string): ContainerRecord<THost> | undefined {
    return this.panelsByKey.get(key) ?? this.panels.get(key);
  }

  /** @internal */
  _panels(containerKey?: string): ContainerRecord<THost>[] {
    return [...this.panels.values()].filter(
      (panel) => containerKey === undefined || panel.containerKey === containerKey,
    );
  }

  /** @internal */
  _createPanel(registration: ContainerRecord<THost>): ContainerRecord<THost> {
    let panelKey: string;
    do {
      panelKey = `panel-${++this.nextPanel}`;
    } while (this.containers.has(panelKey) || this.panelsByKey.has(panelKey));
    const key =
      !registration.stackEnabled && !this.panels.has(registration.key)
        ? registration.key
        : panelKey;
    const panel = new ContainerRecord<THost>(
      key,
      registration.kind,
      registration.side,
      registration.host,
      registration.options,
      panelKey,
    );
    panel.registration = registration;
    panel.retireWhenClosed = registration.stackEnabled;
    this.panels.set(key, panel);
    this.panelsByKey.set(panelKey, panel);
    this.panelRefs.set(
      panel,
      new SplitPanelRef(
        panel,
        () => this.containerRefs.get(panel.registration!) ?? null,
        () => this.modeResolver.modeFor(panel),
      ),
    );
    return panel;
  }

  /** @internal */
  _releasePanel(panel: ContainerRecord<THost>): void {
    this.panels.delete(panel.key);
    if (panel.panelKey) this.panelsByKey.delete(panel.panelKey);
    this.panelRefs.get(panel)?._release();
    if (panel.registration) this._syncContainerRef(panel.registration);
  }

  /** @internal */
  _syncPanelRef(panel: ContainerRecord<THost>): void {
    this.panelRefs.get(panel)?._sync();
    if (panel.registration) this._syncContainerRef(panel.registration);
  }

  /** @internal */
  _syncContainerRef(record: ContainerRecord<THost>): void {
    this.containerRefs.get(record)?._sync();
  }

  /** @internal */
  _all(): ContainerRecord<THost>[] {
    return [...this.containers.values()];
  }

  /** Completes the observables. */
  destroy(): void {
    this._events.complete();
    for (const panel of this.panels.values()) this.panelRefs.get(panel)?._release();
    for (const record of this.containers.values()) this.containerRefs.get(record)?._unregister();
    this.registeredSubject.complete();
    this.unregisteredSubject.complete();
  }

  private register(record: ContainerRecord<THost>): void {
    this.containers.set(record.key, record);
    const ref = new SplitContainerRef(record, () =>
      this._panels(record.key).map((panel) => this.panelRefs.get(panel)!),
    );
    this.containerRefs.set(record, ref);
    this._events.next({ type: 'registered', record });
    this.registeredSubject.next(ref);
  }

  private remove(record: ContainerRecord<THost>): void {
    // The manager closes the tabs while the record still exists.
    this._events.next({ type: 'removing', record });
    this.containers.delete(record.key);
    if (this.defaultKey === record.key) this.defaultKey = null;
    const ref = this.containerRefs.get(record)!;
    ref._unregister();
    this.unregisteredSubject.next(ref);
  }

  private keys(): string[] {
    return [...this.containers.keys()];
  }
}
