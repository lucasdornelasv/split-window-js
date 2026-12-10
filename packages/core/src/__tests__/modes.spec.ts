import { describe, expect, it, vi } from 'vitest';
import {
  InlineSplitContainerMode,
  OverlaySplitContainerMode,
  PushSplitContainerMode,
  SplitModeResolver,
  SplitStyleStash,
  axisOf,
  mergeModeSettings,
  offsetRect,
  pickModeSettings,
  type ContainerState,
  type SplitContainerOptions,
  type SplitModeClass,
  type SplitModeContext,
  type SplitModeInput,
} from '../index.js';
import { host, setup } from './helpers.js';

function element() {
  const styles = new Map<string, { value: string; priority: string }>();
  return {
    style: {
      getPropertyValue: (name: string) => styles.get(name)?.value ?? '',
      getPropertyPriority: (name: string) => styles.get(name)?.priority ?? '',
      setProperty: (name: string, value: string, priority = '') =>
        styles.set(name, { value, priority }),
      removeProperty: (name: string) => styles.delete(name),
    },
  };
}

const bounds = { x: 12, y: 24, width: 160, height: 180 };
function context(overrides: Partial<SplitModeContext> = {}): SplitModeContext {
  const shell = element();
  return {
    container: {} as ContainerState,
    kind: 'custom',
    side: 'right',
    layout: 'push',
    size: null,
    elements: { shell, host: element(), backdrop: null, pushTarget: null },
    document: null,
    body: element(),
    documentRoot: element(),
    measure: () => bounds,
    computedStyle: () => '',
    styles: new SplitStyleStash(),
    data: {},
    ...overrides,
  };
}

describe('core container modes', () => {
  it.each([
    ['left', 'width', -148, 24],
    ['right', 'width', 172, 24],
    ['top', 'height', 12, -156],
    ['bottom', 'height', 12, 204],
  ] as const)('calculates %s motion geometry', (side, axis, x, y) => {
    const ctx = context({ side });
    const mode = new OverlaySplitContainerMode();
    expect(axisOf(side)).toBe(axis);
    expect(offsetRect(bounds, side)).toEqual({ ...bounds, x, y });
    expect(mode.frames(ctx, 'hide').to.rect).toEqual({ ...bounds, x, y });
    expect(mode.frames(ctx, 'show').to.rect).toEqual(bounds);
    expect(new InlineSplitContainerMode().frames(ctx, 'show').from.opacity).toBe(0);
  });

  it.each(['right', 'bottom'] as const)('uses the natural size of a custom push on %s', (side) => {
    const mode = new PushSplitContainerMode();
    const ctx = context({ side });
    const axis = axisOf(side);
    const el = ctx.elements.host;
    el.style.setProperty(axis, '0px', 'important');
    el.style.setProperty('flex', 'none');
    expect(mode.frames(ctx, 'show').to.hostSize).toBeNull();
    mode.open(ctx);
    expect(el.style.getPropertyValue(axis)).toBe(`${bounds[axis]}px`);
    expect(mode.frames(ctx, 'show').from.hostSize).toBe('0px');
    expect(mode.frames(ctx, 'show').to.hostSize).toBe(`${bounds[axis]}px`);
    mode.close(ctx);
    ctx.styles.restore();
    expect(el.style.getPropertyValue(axis)).toBe('0px');
    expect(el.style.getPropertyPriority(axis)).toBe('important');
  });

  it('sums body push contributions and restores the original padding', () => {
    const mode = new PushSplitContainerMode();
    const ctx = context({ kind: 'body', size: '200px' });
    const other = context({
      kind: 'body',
      size: '40vw',
      elements: { ...ctx.elements, pushTarget: ctx.body },
      body: ctx.body,
      documentRoot: ctx.documentRoot,
      computedStyle: () => '10px',
    });
    expect(mode.frames(ctx, 'hide').to.push).toBe('0px');
    mode.open(other);
    mode.open(ctx);
    expect(ctx.body.style.getPropertyValue('padding-right')).toBe('calc(10px + 40vw + 200px)');
    expect(mode.frames(ctx, 'hide').to.push).toBe('calc(10px + 40vw)');
    mode.close(other);
    expect(ctx.documentRoot.style.getPropertyValue('--split-body-offset-right')).toBe('200px');
    mode.close(ctx);
    expect(ctx.body.style.getPropertyValue('padding-right')).toBe('');
    expect(ctx.documentRoot.style.getPropertyValue('--split-body-offset-right')).toBe('');
    const empty = context({ kind: 'body' });
    mode.open(empty);
    expect(mode.frames(empty, 'hide').to.push).toBe('0px');
    mode.close(empty);
  });

  it('resolves modes by name, class, instance or function using the adapter factory', () => {
    const factory = vi.fn((type: SplitModeClass) => new type());
    const resolver = new SplitModeResolver({ bodySize: '50vw' }, {}, factory);
    const select = (mode: SplitModeInput, kind: 'custom' | 'body' = 'custom') =>
      resolver.select({ key: 'test', side: null, kind, options: { mode } });
    const events = vi.fn();
    resolver.registerMode(
      'aberto',
      {
        extends: PushSplitContainerMode,
        layout: 'dialog',
        onOpen: events,
        onClose: events,
        onShown: events,
        onHidden: events,
      },
      'Amplo',
    );
    expect(resolver.getModeName('aberto')).toBe('Amplo');
    expect(resolver.getModeName('inline')).toBe('inline');
    expect(resolver.getModeName('ausente')).toBeUndefined();
    const { mode } = select(() => 'aberto');
    expect(mode.layout).toBe('dialog');
    const ctx = context({ size: '200px' });
    mode.open(ctx);
    mode.shown(ctx);
    mode.close(ctx);
    mode.hidden(ctx);
    expect(mode.frames(ctx, 'hide').to.opacity).toBe(0);
    expect(events).toHaveBeenCalledTimes(4);
    expect(select(PushSplitContainerMode).mode).toBe(select(PushSplitContainerMode).mode);
    expect(factory).toHaveBeenCalledOnce();
    expect(select(new InlineSplitContainerMode()).mode.layout).toBe('inline');
    expect(select({}).mode.layout).toBe('inline');
    expect(select({}, 'body').mode.layout).toBe('overlay');
    const plain = select({ extends: 'overlay' }).mode;
    plain.open(ctx);
    plain.close(ctx);
    plain.shown(ctx);
    plain.hidden(ctx);
  });

  it('rejects invalid and circular definitions with the offending option', () => {
    const resolver = new SplitModeResolver();
    expect(() => resolver.registerMode('push', {})).toThrow(/mode.key/);
    expect(() => resolver.registerMode(' ', {})).toThrow(/mode.key/);
    expect(() => resolver.registerMode(undefined as never, {})).toThrow(/mode.key/);
    expect(() => resolver.registerMode('test', ' ')).toThrow(/modes.test/);
    expect(() => resolver.registerMode('test', [] as never)).toThrow(/modes.test/);
    expect(() => resolver.registerMode('test', null as never)).toThrow(/modes.test/);
    expect(() => resolver.registerMode('test', {}, '')).toThrow(/mode.*name/);
    expect(() => resolver.registerMode('test', {}, 1 as never)).toThrow(/mode.*name/);
    resolver.registerMode('loop', { extends: 'loop' });
    const select = (mode: unknown, kind: 'custom' | 'body' = 'custom') =>
      resolver.select({ key: 'test', side: null, kind, options: { mode } });
    expect(() => select('loop')).toThrow();
    expect(() => select('unknown')).toThrow(/unknown/);
    expect(() => select({ layout: 'unknown' })).toThrow(/mode.layout/);
    expect(() => select(false)).toThrow(/mode/);
    expect(() => select('inline', 'body')).toThrow(/inline/);
    resolver.validate(undefined, 'custom', 'mode');
    resolver.validate('push', 'body', 'mode');
    resolver.validate(new PushSplitContainerMode(), 'custom', 'mode');
    resolver.validate(null, 'custom', 'mode');
    resolver.validate({}, 'custom', 'mode');
    expect(() => resolver.validate('unknown', 'custom', 'mode')).toThrow(/unknown/);
    expect(() => resolver.validate('inline', 'body', 'mode')).toThrow(/inline/);
    expect(() => resolver.validate({ layout: 'inline' }, 'body', 'mode')).toThrow(/inline/);
    expect(() => resolver.validate({ layout: 'unknown' }, 'custom', 'mode')).toThrow(/mode.layout/);
  });

  it('combines overrides and resolves body, inline and dialog dimensions and backdrops', () => {
    const resolver = new SplitModeResolver(
      { bodySize: '480px' },
      {
        mode: 'push',
        hostClass: 'global',
        body: { mode: 'overlay', hostClass: ['body'], position: { viewport: false } },
        custom: { animation: true, side: 'left' },
      },
    );
    const state = (options: SplitContainerOptions, body = false): ContainerState<any> =>
      ({
        key: body ? 'body-bottom' : 'test',
        side: body ? 'bottom' : null,
        options,
        kind: body ? 'body' : 'custom',
        open: false,
        expanded: false,
        label: '',
      }) as ContainerState<any>;
    expect(resolver.resolve(state({}))).toMatchObject({
      side: 'left',
      layout: 'push',
      size: null,
      animated: true,
      backdrop: null,
    });
    expect(resolver.resolve(state({ backdrop: true }, true))).toMatchObject({
      size: '480px',
      side: 'bottom',
      hostClass: ['global', 'body'],
      backdrop: { viewport: true },
    });
    expect(
      resolver.resolve(state({ panel: { defaultSize: { width: 600, height: '40vh' } } }, true)),
    ).toMatchObject({
      size: '40vh',
      width: '600px',
      height: '40vh',
    });
    expect(
      resolver.resolve(state({ mode: 'inline', size: '90px', backdrop: false })),
    ).toMatchObject({
      size: null,
      backdrop: null,
    });
    const dialog = state({
      mode: 'dialog',
      panel: { defaultSize: 'big', sizes: { big: { width: '500px', height: 200 } } },
      position: { viewport: false },
      scrollLock: 'parent',
      gestures: { dismiss: true },
      backdrop: { blockOutsideClick: false },
    });
    expect(resolver.resolve(dialog)).toMatchObject({
      size: '500px',
      position: { viewport: false, height: '200px' },
      backdrop: { viewport: false, blockOutsideClick: false },
      scrollLock: 'parent',
      gestures: { dismiss: true },
    });
    expect(resolver.resolve({ ...dialog, panelSize: { width: 140 } }).width).toBe('140px');
    expect(resolver.resolve(state({ mode: 'dialog' })).backdrop?.viewport).toBe(true);
    const standalone = new SplitModeResolver();
    expect(standalone.resolve(state({})).layout).toBe('inline');
    expect(standalone.resolve(state({}, true)).layout).toBe('overlay');
  });

  it('inherits classes, backdrop, position, tabs, stack, and animation field by field', () => {
    expect(pickModeSettings(null)).toEqual({});
    expect(
      mergeModeSettings(
        {
          hostClass: 'base',
          panelClass: ['one'],
          position: { horizontal: 'left' },
          backdrop: true,
          tabs: { enabled: true },
          stack: { enabled: true },
          animation: { show: 'fade' },
        },
        {
          hostClass: ['host'],
          backdropClass: 'shade',
          panelClass: 'two',
          position: { vertical: 'top' },
          backdrop: { blur: 8 },
          maxTabs: 3,
          onFull: 'replace-oldest',
          onReject: 'cancel',
          stack: { max: 2 },
          animation: { hide: 'slide' },
        },
      ),
    ).toMatchObject({
      hostClass: ['base', 'host'],
      panelClass: ['one', 'two'],
      backdropClass: ['shade'],
      position: { horizontal: 'left', vertical: 'top' },
      backdrop: { blur: 8 },
      tabs: { enabled: true, max: 3, onFull: 'replace-oldest', onReject: 'cancel' },
      stack: { enabled: true, max: 2 },
      animation: { show: { preset: 'fade' }, hide: { preset: 'slide' } },
    });
  });

  it('applies selected mode defaults before placing Content in core', () => {
    const { registry, open } = setup();
    registry.registerMode('single', { extends: 'dialog', tabs: { max: 1 }, stack: { max: 2 } });
    registry.registerContainer('dialog', host(), { mode: 'single', tabs: { enabled: true } });
    const first = open({ containerKey: 'dialog' });
    const second = open({ containerKey: 'dialog' });
    expect(first.panelKey).not.toBe(second.panelKey);
    expect(() => open({ containerKey: 'dialog' })).toThrow();
    expect(() => registry.useBodyContainers({ dialog: { mode: 'overlay' } })).toThrow(
      /dialog.mode/,
    );
  });
});
