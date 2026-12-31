import { SplitWindowManager } from '../manager/split-window-manager.js';
import { SplitModeResolver } from '../modes/mode-resolver.js';
import type { SplitModeResolveContext } from '../modes/container-mode.js';
import { FakeSplitEngine } from '../testing/fake-engine.js';
import { describe, expect, it, vi } from 'vitest';
import {
  SplitContainerNotFoundError,
  SplitDuplicateContainerError,
  SplitInvalidOptionError,
  SplitNoDefaultContainerError,
  SplitReservedContainerKeyError,
} from '../errors/errors.js';
import { SplitContainerRegistry } from '../registry/split-container-registry.js';
import { host, setup, type Host } from './helpers.js';

describe('SplitContainerRegistry', () => {
  it('has no container and no default by default', () => {
    const r = new SplitContainerRegistry<Host>();
    expect(r.getContainerKeys()).toEqual([]);
    expect(r.getDefaultContainer()).toBeNull();
    expect(() => r.resolveKey()).toThrow(SplitNoDefaultContainerError);
  });

  it('registers and unregisters containers', () => {
    const r = new SplitContainerRegistry<Host>();
    r.registerContainer('a', host());
    expect(r.hasContainer('a')).toBe(true);
    r.unregisterContainer('a');
    expect(r.hasContainer('a')).toBe(false);
    r.unregisterContainer('missing'); // no-op
  });

  it('rejects reserved, duplicate, empty keys and missing hosts', () => {
    const r = new SplitContainerRegistry<Host>();
    expect(() => r.registerContainer('body-left', host())).toThrow(SplitReservedContainerKeyError);
    r.registerContainer('a', host());
    expect(() => r.registerContainer('a', host())).toThrow(SplitDuplicateContainerError);
    expect(() => r.registerContainer('', host())).toThrow(SplitInvalidOptionError);
    expect(() => r.registerContainer('b', null as unknown as Host)).toThrow(
      SplitInvalidOptionError,
    );
  });

  it('cannot unregister a body container directly', () => {
    const r = new SplitContainerRegistry<Host>();
    r.useBodyContainers();
    expect(() => r.unregisterContainer('body-right')).toThrow(SplitReservedContainerKeyError);
  });

  it('validates container options', () => {
    const r = new SplitContainerRegistry<Host>();
    expect(() => r.registerContainer('a', host(), { maxTabs: 0 })).toThrow(/maxTabs/);
    expect(() => r.registerContainer('a', host(), { maxTabs: 1.5 })).toThrow(/maxTabs/);
    expect(() => r.registerContainer('a', host(), { onFull: 'x' as never })).toThrow(/onFull/);
    expect(() => r.registerContainer('a', host(), { onReject: 'x' as never })).toThrow(/onReject/);
    expect(() => r.registerContainer('a', host(), { closedDropZone: { width: -1 } })).toThrow(
      /closedDropZone.width/,
    );
    expect(() => r.registerContainer('a', host(), { expand: { align: 'x' as never } })).toThrow(
      /expand.align/,
    );
    expect(() => r.registerContainer('a', host(), { expand: { maxWidth: '90em' } })).toThrow(
      /expand.maxWidth/,
    );
    for (const field of ['visible', 'viewport', 'blockOutsideClick', 'closeOnOutsideClick']) {
      expect(() => r.registerContainer('a', host(), { backdrop: { [field]: 'yes' } })).toThrow(
        `backdrop.${field}`,
      );
    }
    expect(() => r.registerContainer('a', host(), { backdrop: [] as never })).toThrow(/backdrop/);
    for (const blur of [-1, Infinity, NaN, '4px', null]) {
      expect(() => r.registerContainer('a', host(), { backdrop: { blur: blur as never } })).toThrow(
        /backdrop\.blur/,
      );
    }
    for (const opacity of [-0.1, 1.1, NaN, Infinity, '0.5', null]) {
      expect(() =>
        r.registerContainer('a', host(), { backdrop: { opacity: opacity as never } }),
      ).toThrow(/backdrop\.opacity/);
    }
    expect(() => r.registerContainer('a', host(), { backdrop: { color: ' ' } })).toThrow(
      /backdrop\.color/,
    );
    expect(() =>
      r.registerContainer('a', host(), {
        allowedModes: [{ key: 'dim', mode: { extends: 'overlay', backdrop: { opacity: 2 } } }],
      }),
    ).toThrow(/allowedModes\.dim\.backdrop\.opacity/);
    expect(() =>
      r.registerContainer('a', host(), {
        allowedModes: [
          { key: 'drawer', mode: { extends: 'overlay', closeOnEscape: 'false' as never } },
        ],
      }),
    ).toThrow(/allowedModes\.drawer\.closeOnEscape/);
    expect(() => r.registerContainer('a', host(), { scrollLock: true as never })).toThrow(
      /scrollLock/,
    );
    expect(() => r.useBodyContainers({ right: { backdrop: { blur: -1 } } })).toThrow(
      /right\.backdrop\.blur/,
    );
    expect(() => r.useBodyContainers({ right: { size: '' } })).toThrow(/right.size/);
    expect(() => r.useBodyContainers({ right: 5 as never })).toThrow(/right/);
    expect(() => r.useBodyContainers({ defaults: { maxTabs: -1 } })).toThrow(/defaults.maxTabs/);
  });

  it('validates layout options: side, size, pushTarget, mode and animation', () => {
    const r = new SplitContainerRegistry<Host>();
    expect(() => r.registerContainer('a', host(), { side: 'middle' as never })).toThrow(/side/);
    expect(() => r.registerContainer('a', host(), { size: ' ' })).toThrow(/size/);
    expect(() => r.registerContainer('a', host(), { pushTarget: '' })).toThrow(/pushTarget/);
    expect(() => r.registerContainer('a', host(), { mode: '' })).toThrow(/mode/);
    expect(() => r.registerContainer('a', host(), { mode: 5 as never })).toThrow(/mode/);
    expect(() => r.registerContainer('a', host(), { animation: 0 as never })).toThrow(/animation/);
    expect(() => r.useBodyContainers({ right: { side: 'left' } as never })).toThrow(/right.side/);
    expect(() => r.useBodyContainers({ defaults: { side: 'left' } as never, right: true })).toThrow(
      /defaults.side/,
    );
    r.registerContainer('ok', host(), {
      mode: 'push',
      side: 'left',
      size: '30vw',
      pushTarget: '#app',
      animation: 'slide',
    });
    r.registerContainer('fn', host(), { mode: () => 'overlay', animation: false });
    r.useBodyContainers({ right: { mode: { layout: 'push' }, animation: 'slide' } });
    expect(r.getContainerKeys()).toEqual(['ok', 'fn', 'body-right']);
  });

  describe('default container', () => {
    it('setDefaultContainer requires an existing key; null goes back to the automatic one', () => {
      const r = new SplitContainerRegistry<Host>();
      expect(() => r.setDefaultContainer('a')).toThrow(SplitContainerNotFoundError);
      r.registerContainer('a', host());
      r.registerContainer('b', host());
      r.setDefaultContainer('b');
      expect(r.resolveKey()).toBe('b');
      expect(r.hasExplicitDefaultContainer()).toBe(true);
      r.setDefaultContainer(null);
      expect(r.getDefaultContainer()).toBe('a');
      expect(r.hasExplicitDefaultContainer()).toBe(false);
    });

    it('without an explicit default, the first configured container is the default', () => {
      const r = new SplitContainerRegistry<Host>();
      expect(r.getDefaultContainer()).toBeNull();
      r.registerContainer('a', host());
      r.useBodyContainers({ right: true });
      expect(r.getDefaultContainer()).toBe('a');
      expect(r.resolveKey()).toBe('a');
      r.unregisterContainer('a');
      expect(r.getDefaultContainer()).toBe('body-right');
      r.useBodyContainers({ left: true, right: true });
      expect(r.getDefaultContainer()).toBe('body-right'); // keeps its registration position
      r.registerContainer('c', host());
      r.setDefaultContainer('c');
      expect(r.resolveKey()).toBe('c');
    });

    it('a disabled body side cannot be the default', () => {
      const r = new SplitContainerRegistry<Host>();
      try {
        r.setDefaultContainer('body-left');
        expect.unreachable();
      } catch (e) {
        expect(e).toBeInstanceOf(SplitContainerNotFoundError);
        expect((e as Error).message).toContain('useBodyContainers()');
      }
    });

    it('unregistering the default falls back to the first remaining container', () => {
      const r = new SplitContainerRegistry<Host>();
      r.registerContainer('a', host());
      r.registerContainer('b', host());
      r.setDefaultContainer('b');
      r.unregisterContainer('b');
      expect(r.getDefaultContainer()).toBe('a');
      expect(r.hasExplicitDefaultContainer()).toBe(false);
      r.unregisterContainer('a');
      expect(r.getDefaultContainer()).toBeNull();
    });
  });

  describe('resolution errors', () => {
    it('unknown key lists the available keys', () => {
      const r = new SplitContainerRegistry<Host>();
      r.useBodyContainers();
      r.registerContainer('painel-esquerdo', host());
      try {
        r.resolveKey('contratos');
        expect.unreachable();
      } catch (e) {
        const err = e as SplitContainerNotFoundError;
        expect(err).toBeInstanceOf(SplitContainerNotFoundError);
        expect(err.containerKey).toBe('contratos');
        expect(err.availableKeys).toEqual(['body-right', 'body-dialog', 'painel-esquerdo']);
        expect(err.message).toBe(
          "Nenhum container configurado com a chave 'contratos'. Containers disponíveis: body-right, body-dialog, painel-esquerdo.",
        );
      }
    });

    it('unknown key with nothing configured', () => {
      const r = new SplitContainerRegistry<Host>();
      expect(() => r.resolveKey('x')).toThrow('Nenhum container configurado.');
    });

    it('disabled body side', () => {
      const r = new SplitContainerRegistry<Host>();
      expect(() => r.resolveKey('body-left')).toThrow(
        "O container 'body-left' não está habilitado. Habilite-o com useBodyContainers().",
      );
    });

    it('no default: only while no container is configured', () => {
      const r = new SplitContainerRegistry<Host>();
      try {
        r.resolveKey();
        expect.unreachable();
      } catch (e) {
        expect(e).toBeInstanceOf(SplitNoDefaultContainerError);
        expect((e as SplitNoDefaultContainerError).availableKeys).toEqual([]);
        expect((e as Error).message).toContain('useBodyContainers()');
      }
    });
  });

  describe('useBodyContainers', () => {
    it('without arguments enables body-right and body-dialog, with right as default', () => {
      const r = new SplitContainerRegistry<Host>();
      r.useBodyContainers();
      expect(r.getContainerKeys()).toEqual(['body-right', 'body-dialog']);
      expect(r.getDefaultContainer()).toBe('body-right');
      expect(r._get('body-right')!.options.maxTabs).toBeUndefined();
      expect(r._get('body-right')!.closeWhenEmpty).toBe(true);
    });

    it('with an object enables only the given sides, applying defaults and overrides', () => {
      const r = new SplitContainerRegistry<Host>();
      r.useBodyContainers({
        defaults: { maxTabs: 8, onFull: 'replace-lru' },
        left: { size: '360px' },
        right: true,
        bottom: { size: '35vh', maxTabs: 4, onFull: 'reject', onReject: 'redirect-default' },
        default: 'left',
      });
      expect(r.getContainerKeys()).toEqual(['body-left', 'body-right', 'body-bottom']);
      expect(r.getDefaultContainer()).toBe('body-left');
      expect(r._get('body-left')!.options).toMatchObject({
        maxTabs: 8,
        onFull: 'replace-lru',
        size: '360px',
      });
      expect(r._get('body-right')!.options).toMatchObject({ maxTabs: 8, onFull: 'replace-lru' });
      expect(r._get('body-bottom')!.options).toMatchObject({
        maxTabs: 4,
        onFull: 'reject',
        size: '35vh',
      });
      expect(r._get('body-left')!.side).toBe('left');
      expect(r._get('body-left')!.kind).toBe('body');
      expect(r._get('body-left')!.host).toBeNull();
    });

    it('an object without default keeps the current default', () => {
      const r = new SplitContainerRegistry<Host>();
      r.registerContainer('a', host());
      r.setDefaultContainer('a');
      r.useBodyContainers({ right: true });
      expect(r.getDefaultContainer()).toBe('a');
    });

    it('default must be an enabled side', () => {
      const r = new SplitContainerRegistry<Host>();
      expect(() => r.useBodyContainers({ right: true, default: 'left' })).toThrow(
        SplitContainerNotFoundError,
      );
      expect(() => r.useBodyContainers({ right: true, default: 'x' as never })).toThrow(
        SplitInvalidOptionError,
      );
      expect(() => r.useBodyContainers(5 as never)).toThrow(SplitInvalidOptionError);
    });

    it('reconfiguration disables missing sides, dismissing their tabs, and keeps the others', async () => {
      const { registry, open, controller } = setup();
      registry.useBodyContainers({ left: true, right: true, default: 'right' });
      const onLeft = open({ containerKey: 'body-left' });
      const onRight = open();
      const reasons: unknown[] = [];
      onLeft.result.subscribe({ error: (r) => reasons.push(r) });
      registry.useBodyContainers({ right: { maxTabs: 1 } });
      await Promise.resolve();
      expect(onLeft.isOpen).toBe(false);
      expect(reasons).toEqual(['container-removed']);
      expect(onRight.isOpen).toBe(true);
      expect(registry.hasContainer('body-left')).toBe(false);
      expect(registry.getDefaultContainer()).toBe('body-right');
      // A lower limit only applies to the next arrivals.
      expect(controller.getTabs('body-right')).toHaveLength(1);
    });

    it('disabling the default side falls back to the first enabled one', () => {
      const r = new SplitContainerRegistry<Host>();
      r.useBodyContainers();
      r.useBodyContainers({ left: true });
      expect(r.getDefaultContainer()).toBe('body-left');
      expect(r.hasExplicitDefaultContainer()).toBe(false);
    });
  });

  it('emits registered for new containers and destroy completes the events', () => {
    const r = new SplitContainerRegistry<Host>();
    const events: string[] = [];
    r._events.subscribe({
      next: (e) => events.push(`${e.type}:${e.record.key}`),
      complete: () => events.push('complete'),
    });
    r.registerContainer('a', host());
    r.useBodyContainers({ right: true });
    r.useBodyContainers({ right: { label: 'R' } });
    r.unregisterContainer('a');
    r.destroy();
    expect(events).toEqual([
      'registered:a',
      'registered:body-right',
      'updated:body-right',
      'removing:a',
      'complete',
    ]);
  });
});

describe('container state (controller)', () => {
  it('expands only open containers that allow it, one at a time', () => {
    const { registry, open, controller } = setup();
    registry.registerContainer('a', host());
    registry.registerContainer('b', host());
    registry.registerContainer('c', host(), { expand: false });
    const states: unknown[] = [];
    controller.containerStateChanged.subscribe((s) => states.push(s));

    controller.expandContainer('a'); // closed: ignored
    expect(controller.isContainerExpanded('a')).toBe(false);

    open({ containerKey: 'a' });
    open({ containerKey: 'b' });
    open({ containerKey: 'c' });
    controller.expandContainer('c'); // expand: false
    expect(controller.isContainerExpanded('c')).toBe(false);

    controller.expandContainer('a');
    controller.expandContainer('a'); // already expanded
    controller.expandContainer('b');
    expect(controller.isContainerExpanded('a')).toBe(false);
    expect(controller.getExpandedContainer()).toBe('b');
    controller.restoreContainer('b');
    controller.restoreContainer('b');
    expect(controller.getExpandedContainer()).toBeNull();
    expect(states).toMatchObject([
      { key: 'a', open: true, expanded: false },
      { key: 'b', open: true, expanded: false },
      { key: 'c', open: true, expanded: false },
      { key: 'a', open: true, expanded: true },
      { key: 'a', open: true, expanded: false },
      { key: 'b', open: true, expanded: true },
      { key: 'b', open: true, expanded: false },
    ]);
  });

  it('unknown keys throw on expand/restore', () => {
    const { controller } = setup();
    expect(() => controller.expandContainer('x')).toThrow(SplitContainerNotFoundError);
    expect(() => controller.restoreContainer('x')).toThrow(SplitContainerNotFoundError);
    expect(controller.isContainerExpanded('x')).toBe(false);
    expect(controller.isContainerOpen('x')).toBe(false);
  });

  it('unregistering an open expanded container emits a final state', () => {
    const { registry, open, controller } = setup();
    registry.registerContainer('a', host());
    open({ containerKey: 'a' });
    controller.expandContainer('a');
    const states: unknown[] = [];
    controller.containerStateChanged.subscribe((s) => states.push(s));
    registry.unregisterContainer('a');
    expect(states.at(-1)).toMatchObject({
      key: 'a',
      open: false,
      expanded: false,
      containerKey: 'a',
    });
  });

  it('destroy completes the observables and disconnects the engine', () => {
    const { controller, engine } = setup();
    let completed = false;
    controller.containerStateChanged.subscribe({ complete: () => (completed = true) });
    controller.destroy();
    expect(completed).toBe(true);
    expect(engine.connected).toBe(false);
  });

  it('connects the engine and prepares registered containers', () => {
    const { registry, engine, controller } = setup();
    expect(engine.connected).toBe(true);
    expect(engine.manager).toBe(controller);
    registry.registerContainer('a', host());
    expect(engine.prepared).toEqual(['a']);
    registry.unregisterContainer('a');
    expect(engine.released).toEqual(['a']);
  });
});

describe('shared container defaults', () => {
  it('applies the same defaults when admitting Contents and resolving a Panel', () => {
    const resolver = new SplitModeResolver(undefined, {
      tabs: { max: 1, onReject: 'cancel' },
      openPreference: 'painel',
      custom: { scrollLock: 'parent', panel: { defaultSize: { width: 240 } } },
    });
    const registry = new SplitContainerRegistry<ReturnType<typeof host>>(resolver);
    const manager = new SplitWindowManager(registry, new FakeSplitEngine());
    registry.registerContainer('side', host());
    registry.setDefaultContainer('side');
    const first = manager.open('first');
    expect(manager.open('second', { openMode: 'tab' }).rejected).toBe(true);
    const panel = registry._panel(first.panelKey!)!;
    expect(panel.options.openPreference).toBe('painel');
    expect(panel.tabOptions.max).toBe(1);
    expect(resolver.resolve(panel)).toMatchObject({ width: '240px', scrollLock: 'parent' });
  });

  it('keeps presets and options from each body layer with the documented precedence', () => {
    const resolver = new SplitModeResolver(undefined, {
      panel: { sizes: { universal: { width: 200 } }, defaultSize: 'universal' },
      backdrop: { blur: 3 },
      body: {
        tabs: { max: 2 },
        backdrop: { visible: true },
        panel: { sizes: { corpo: { width: 260 } } },
      },
    });
    const registry = new SplitContainerRegistry(resolver);
    registry.registerMode('lateral', {
      extends: 'overlay',
      tabs: { max: 3 },
      panel: { sizes: { modo: { width: 300 } } },
      backdrop: { blur: 5 },
    });
    registry.useBodyContainers({
      defaults: {
        mode: 'lateral',
        tabs: { max: 4 },
        panel: { sizes: { compacto: { width: 320 } }, defaultSize: 'compacto' },
      },
      right: {
        maxTabs: 5,
        panel: { sizes: { amplo: { width: 480 } } },
        backdrop: { viewport: true },
      },
    });
    const right = registry.assertExists('body-right');
    expect(right.tabOptions.max).toBe(5);
    expect(right.options.panel).toMatchObject({
      defaultSize: 'compacto',
      sizes: {
        universal: { width: 200 },
        corpo: { width: 260 },
        modo: { width: 300 },
        compacto: { width: 320 },
        amplo: { width: 480 },
      },
    });
    expect(resolver.resolve(right)).toMatchObject({
      width: '320px',
      backdrop: { blur: 5, visible: true, viewport: true },
    });
  });

  it('uses the validated result of an alternative mode factory when a Panel switches', () => {
    const resolver = new SplitModeResolver(undefined, { name: 'Application' });
    const registry = new SplitContainerRegistry(resolver);
    const manager = new SplitWindowManager(registry, new FakeSplitEngine());
    registry.registerMode('initial', { extends: 'dialog', label: 'From the initial mode' });
    const alternative = vi.fn(({ options }: SplitModeResolveContext) =>
      options.name === 'Application' && options.label === undefined
        ? ('dialog' as const)
        : ('overlay' as const),
    );
    registry.useBodyContainers({
      dialog: { mode: 'initial', allowedModes: [{ key: 'alternate', mode: alternative }] },
    });
    const ref = manager.open('content');
    const panel = registry._panel(ref.panelKey!)!;
    expect(manager.setPanelMode(panel.panelKey!, 'alternate')).toBe(true);
    expect(resolver.resolve(panel).layout).toBe('dialog');
    expect(resolver.resolve(panel).layout).toBe('dialog');
    expect(alternative).toHaveBeenCalledOnce();
    expect(() =>
      registry.useBodyContainers({ dialog: { mode: 'initial', allowedModes: ['overlay'] } }),
    ).toThrow(/dialog.mode/);
    expect(ref.isOpen).toBe(true);
    expect(resolver.resolve(panel).layout).toBe('dialog');
  });
});
