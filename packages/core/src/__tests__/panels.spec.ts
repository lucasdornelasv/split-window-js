import { describe, expect, it } from 'vitest';
import { flush, host, setup } from './helpers.js';

describe('panels', () => {
  it('opens one panel per toast and counts it until the exit releases its slot', async () => {
    const { registry, controller, open } = setup();
    registry.useBodyContainers({ right: true, toast: { stack: { max: 2, onReject: 'cancel' } } });
    const first = open({ containerKey: 'body-toast' });
    const second = open({ containerKey: 'body-toast' });
    expect(controller.getPanelKeys('body-toast')).toEqual([first.panelKey, second.panelKey]);
    expect(controller.getContainerView(first.panelKey!)?.showTabs).toBe(false);
    expect(open({ containerKey: 'body-toast' }).rejected).toBe(true);
    const closing = first.dismiss();
    expect(open({ containerKey: 'body-toast' }).rejected).toBe(true);
    await closing;
    expect(open({ containerKey: 'body-toast' }).isOpen).toBe(true);
    expect(second.isOpen).toBe(true);
  });

  it('resolves toast positioning and reserves the layout for body-toast', () => {
    const { registry, controller, open } = setup();
    expect(() => open({ containerKey: 'body-toast' })).toThrow(/não está habilitado/);
    expect(() => registry.useBodyContainers({ right: { mode: 'toast' } })).toThrow(/body-toast/);
    expect(() => registry.registerContainer('notice', host(), { allowedModes: ['toast'] })).toThrow(
      /body-toast/,
    );
    expect(() => registry.useBodyContainers({ toast: { mode: 'overlay' } })).toThrow(/toast.mode/);
    expect(() => registry.useBodyContainers({ toast: { position: { viewport: false } } })).toThrow(
      /toast.position.viewport/,
    );

    registry.useBodyContainers({
      right: true,
      toast: { mode: { extends: 'toast' }, position: { vertical: 'center', horizontal: 'center' } },
    });
    const toast = open({ containerKey: 'body-toast' });
    const panelKey = toast.panelKey!;
    const normal = open({ containerKey: 'body-right' });
    expect(registry.modeResolver.resolve(registry._panel(panelKey)!)).toMatchObject({
      layout: 'toast',
      position: { vertical: 'center', horizontal: 'center' },
      backdrop: null,
    });
    expect(() => open({ containerKey: 'body-toast', openMode: 'tab' })).toThrow(/openMode/);
    expect(() => open({ panelKey })).toThrow(/panelKey/);
    expect(toast.moveToPanel('body-right')).toBe(false);
    expect(normal.moveToPanel('body-toast')).toBe(false);
    expect(controller.movePanel(panelKey, 'body-right')).toBe(false);
    controller.expandContainer(panelKey);
    expect(controller.isContainerExpanded(panelKey)).toBe(false);
  });

  it('tries the opening preference before falling back and applies guards in both paths', () => {
    const { registry, controller, open } = setup();
    registry.registerContainer('results', host(), {
      openPreference: 'painel',
      stack: { enabled: true, max: 2 },
      tabs: { max: 2, canOpen: ({ incoming }) => incoming.title !== 'blocked' },
    });
    expect(() => open({ containerKey: 'results', openMode: 'tab' })).toThrow();
    const first = open({ containerKey: 'results' });
    const second = open({ containerKey: 'results' });
    const third = open({ containerKey: 'results' });
    expect(controller.getPanelKeys('results')).toEqual([first.panelKey, second.panelKey]);
    expect(third.panelKey).toBe(first.panelKey);
    expect(open({ containerKey: 'results', openMode: 'tab' }).panelKey).toBe(second.panelKey);
    expect(() => open({ containerKey: 'results', openMode: 'painel' })).toThrow();
    expect(() => open({ panelKey: first.panelKey!, title: 'blocked' })).toThrow();
  });

  it('validates panel options and resolves a stack rejection only after exhausting its path', () => {
    const { registry, open } = setup();
    for (const invalid of [
      { openPreference: 'auto' },
      { tabs: null },
      { stack: { max: 0 } },
      { stack: { enabled: 'true' } },
      { tabs: { showWhenMultiple: 1 } },
      { stack: { canOpen: false } },
      { stack: { onFull: 'replace-oldest' } },
      { tabs: { onReject: 'unknown' } },
    ]) {
      expect(() => registry.registerContainer('invalid', host(), invalid as never)).toThrow();
    }
    expect(() => open({ openMode: 'unsupported' } as never)).toThrow(/openMode/);
    expect(() => open({ panelKey: 'absent' })).toThrow(/absent/);
    expect(() => open({ panelKey: 'absent', openMode: 'painel' })).toThrow(/panelKey/);

    let full = 0;
    registry.registerContainer('limited', host(), {
      stack: {
        enabled: true,
        max: ({ panels }) => panels.length >= 1,
        canOpen: ({ incoming }) => incoming.title !== 'blocked',
        onFull: () => {
          full++;
          return { action: 'reject' };
        },
        onReject: 'cancel',
      },
      openPreference: 'painel',
    });
    expect(open({ containerKey: 'limited', title: 'blocked', openMode: 'painel' }).rejected).toBe(
      true,
    );
    const first = open({ containerKey: 'limited', openMode: 'painel' });
    expect(open({ containerKey: 'limited', openMode: 'painel' }).rejected).toBe(true);
    expect(open({ containerKey: 'limited' }).panelKey).toBe(first.panelKey);
    expect(full).toBe(2);
    expect(() => open({ containerKey: 'wrong', panelKey: first.panelKey! })).toThrow(/panelKey/);
  });

  it('moves the same content between panels and removes a closed panel after its exit', async () => {
    const { registry, controller, engine, open } = setup();
    registry.registerContainer('results', host(), {
      stack: { enabled: true },
      tabs: { max: 2, showWhenMultiple: true },
      closeWhenEmpty: true,
    });
    const first = open({ containerKey: 'results' });
    const second = open({ containerKey: 'results', openMode: 'painel' });
    const firstPanel = first.panelKey!;
    const secondPanel = second.panelKey!;
    const handle = engine.tabs.get(first.id);
    expect(controller.getContainerView(secondPanel)?.showTabs).toBe(false);
    expect(first.moveTo(secondPanel)).toBe(true);
    expect(first.panelKey).toBe(secondPanel);
    expect(engine.tabs.get(first.id)).toBe(handle);
    expect(controller.getContainerView(secondPanel)?.showTabs).toBe(true);
    await flush();
    expect(registry._panel(firstPanel)).toBeUndefined();
    await second.close();
    expect(controller.getContainerView(secondPanel)?.showTabs).toBe(false);
  });

  it('keeps the panel open when a custom replacement swaps its only content', () => {
    const { registry, engine, open } = setup();
    registry.registerContainer('replace', host(), {
      stack: { enabled: true },
      tabs: { max: 1, onFull: ({ tabs }) => ({ action: 'replace', ref: tabs[0] }) },
      closeWhenEmpty: true,
    });
    const first = open({ containerKey: 'replace' });
    const panelKey = first.panelKey!;
    engine.reset();
    const next = open({ panelKey });
    expect(first.isOpen).toBe(false);
    expect(next.panelKey).toBe(panelKey);
    expect(engine.callsOf('setContainerOpen')).toEqual([]);
  });

  it('transfers a panel intact and applies the destination stack guard', () => {
    const { registry, controller, engine, open } = setup();
    registry.registerContainer('source', host());
    registry.registerContainer('locked', host(), { stack: { canOpen: () => false } });
    registry.useBodyContainers();
    expect(registry.getDefaultContainer()).toBe('body-right');
    expect(registry.getContainerKeys()).toContain('body-dialog');
    const first = open({ containerKey: 'source' });
    const second = open({ containerKey: 'source' });
    const panel = first.panelKey!;
    engine.reset();
    expect(controller.movePanel(panel, 'locked')).toBe(false);
    expect(controller.movePanel(panel, 'body-dialog')).toBe(true);
    expect(first.containerKey).toBe('body-dialog');
    expect(first.panelKey).toBe(panel);
    expect(controller.getTabs(panel)).toEqual([first, second]);
    expect(controller.getContainerView(panel)?.showTabs).toBe(true);
    expect(controller.getTabs('source')).toEqual([]);
    expect(engine.sequence()).toEqual(['movePanel']);
    expect(open({ containerKey: 'source' }).panelKey).not.toBe(panel);
  });
});

describe('Panel options and movement policies', () => {
  it('resolves the default and opening preset, then merges explicit dimensions on the same Panel', () => {
    const { registry, open } = setup();
    registry.registerContainer('sized', host(), {
      mode: 'overlay',
      tabs: { max: 4 },
      panel: {
        defaultSize: 'small',
        sizes: { small: { width: 210 }, tall: { width: '500px', height: '70%' } },
      },
    });
    const first = open({ containerKey: 'sized' });
    const panel = registry._panel(first.panelKey!)!;
    const resolve = () => registry.modeResolver.resolve(panel);
    expect(resolve().width).toBe('210px');
    expect(() => open({ panelKey: first.panelKey!, panel: { size: 'missing' } })).toThrow(
      /panel.size/,
    );
    expect(resolve().width).toBe('210px');
    expect(open({ panelKey: first.panelKey!, panel: { size: 'tall' } }).panelKey).toBe(
      first.panelKey,
    );
    expect(resolve()).toMatchObject({ width: '500px', height: '70%' });
    open({ panelKey: first.panelKey!, panel: { size: { height: 170 } } });
    expect(resolve()).toMatchObject({ width: '500px', height: '170px' });
    open({ panelKey: first.panelKey!, panel: { size: 'small' } });
    expect(resolve()).toMatchObject({ width: '210px', height: undefined });
    expect(() => open({ panelKey: first.panelKey!, panel: { size: { width: 99 } } })).toThrow();
    expect(resolve().width).toBe('210px');
  });

  it('uses the requested size only after admission and rolls back a failed initialization', () => {
    const { registry, open, engine } = setup();
    registry.registerContainer('fresh', host(), { panel: { defaultSize: { width: 200 } } });
    engine.failNextCreate = new Error('invalid content');
    expect(() => open({ containerKey: 'fresh', panel: { size: { height: 400 } } })).toThrow(
      'invalid content',
    );
    const first = open({ containerKey: 'fresh', panel: { size: { height: 280 } } });
    const panel = registry._panel(first.panelKey!)!;
    expect(registry.modeResolver.resolve(panel)).toMatchObject({ width: '200px', height: '280px' });
    engine.failNextCreate = new Error('invalid second content');
    expect(() => open({ panelKey: first.panelKey!, panel: { size: { height: 180 } } })).toThrow();
    expect(registry.modeResolver.resolve(panel).height).toBe('280px');
  });

  it('changes a Panel layout and preserves registration, Content identity and tab policy', () => {
    const { registry, controller, engine, open } = setup();
    registry.registerMode(
      'popup',
      { extends: 'dialog', animation: 'scale', size: '380px' },
      { name: 'Pop-up' },
    );
    registry.registerContainer('main', host(), {
      mode: { extends: 'push', size: '240px', backdrop: true },
      allowedModes: [
        'popup',
        { key: 'overlay-small', mode: { extends: 'overlay', size: '180px' } },
      ],
    });
    const a = open({ containerKey: 'main' });
    const b = open({ containerKey: 'main' });
    const id = a.panelKey!;
    const attachment = a.detached.subscribe(() => {
      throw new Error('unexpected detach');
    });
    const panel = registry._panel(id)!;
    const tab = engine.tabs.get(a.id);
    expect(controller.getPanelModes(id)).toEqual([
      { key: null, name: 'Padrão do Container', selected: true },
      { key: 'popup', name: 'Pop-up', selected: false },
      { key: 'overlay-small', name: 'overlay-small', selected: false },
    ]);
    expect(controller.setPanelMode(id, 'missing')).toBe(false);
    expect(controller.setPanelMode(id, null)).toBe(false);
    expect(controller.setPanelMode(id, 'popup')).toBe(true);
    expect(registry.modeResolver.resolve(panel)).toMatchObject({ layout: 'dialog', size: '380px' });
    expect(controller.getPanelModes(id)[1]?.selected).toBe(true);
    expect(a.containerKey).toBe('main');
    expect(b.panelKey).toBe(id);
    expect(engine.tabs.get(a.id)).toBe(tab);
    expect(controller.setPanelMode(id, null)).toBe(true);
    expect(registry.modeResolver.resolve(panel)).toMatchObject({ layout: 'push', size: '240px' });
    controller.setPanelMode(id, 'overlay-small');
    registry.updateContainerOptions('main', { mode: 'inline' });
    expect(registry.modeResolver.resolve(panel).layout).toBe('inline');
    expect(controller.getPanelModes(id)).toEqual([]);
    attachment.unsubscribe();
  });

  it('snapshots drag eligibility and reflects policy changes in the next view', () => {
    const { registry, controller, open } = setup();
    registry.registerContainer('a', host());
    const ref = open({ containerKey: 'a' });
    const snapshot = controller.getContainerView(ref.panelKey!);
    expect(snapshot?.tabs[0].canDrag).toBe(true);

    ref.setCanMove(false);
    expect(controller.getContainerView(ref.panelKey!)?.tabs[0].canDrag).toBe(false);
    expect(snapshot?.tabs[0].canDrag).toBe(true);
  });

  it('enforces movement presets for reordering, between Panels and across registrations', () => {
    const { registry, controller, open } = setup();
    registry.registerContainer('a', host(), { stack: { enabled: true } });
    registry.registerContainer('b', host());
    registry.registerContainer('blocked', host(), { canMoveContent: false, canMovePanel: false });
    const first = open({ containerKey: 'a', canMove: false });
    const pinned = open({ containerKey: 'a', canMove: 'same-panel' });
    const local = open({ containerKey: 'a', canMove: 'same-container', openMode: 'painel' });
    const free = open({ containerKey: 'b', canMove: 'any-container' });
    const blocked = open({ containerKey: 'blocked' });
    const id = first.panelKey!;
    expect(controller.canDragContent(first)).toBe(false);
    expect(first.moveTo(id, 1)).toBe(false);
    expect(controller.canDragContent(pinned)).toBe(true);
    expect(pinned.moveTo(id, 0)).toBe(true);
    expect(pinned.moveTo(local.panelKey!)).toBe(false);
    expect(local.moveTo('b')).toBe(false);
    expect(local.moveTo(id)).toBe(true);
    expect(free.moveTo('blocked')).toBe(false);
    expect(blocked.moveTo(id)).toBe(false);
    expect(controller.canDragContent(blocked)).toBe(false);
    expect(controller.movePanel(id, 'b')).toBe(false);
    expect(controller.movePanel(blocked.panelKey!, 'b')).toBe(false);
    const attached: string[] = [];
    free.attached.subscribe(({ panelKey, reason }) =>
      attached.push(`attach:${panelKey}:${reason}`),
    );
    const old = free.panelKey!;
    free.detached.subscribe(({ panelKey, reason }) =>
      attached.push(`detach:${panelKey}:${reason}`),
    );
    expect(free.moveTo(id)).toBe(true);
    expect(attached).toEqual([`detach:${old}:move`, `attach:${id}:move`]);
  });

  it('checks the gesture guards as a group and applies the snapped size only to the given Panel', async () => {
    const { registry, controller, open } = setup();
    registry.registerContainer('a', host(), {
      stack: { enabled: true },
      mode: 'overlay',
      side: 'bottom',
    });
    const yes = open({ containerKey: 'a', canClose: () => true });
    const no = open({ containerKey: 'a', canClose: () => Promise.resolve(false) });
    const other = open({ containerKey: 'a', openMode: 'painel', closable: false });
    const key = yes.panelKey!;
    const events: string[] = [];
    no.closePrevented.subscribe(({ trigger }) => events.push(trigger));
    const accepted = () => events.push('exit');
    expect(await controller.dismissPanelByGesture('unknown', accepted)).toBe(false);
    expect(await controller.dismissPanelByGesture(other.panelKey!, accepted)).toBe(false);
    expect(await controller.dismissPanelByGesture(key, accepted)).toBe(false);
    expect(yes.isOpen).toBe(true);
    expect(no.isOpen).toBe(true);
    expect(events).toEqual(['gesture']);
    expect(controller.snapPanel('unknown', 'height', 160)).toBe(false);
    expect(controller.snapPanel(key, 'height', Infinity)).toBe(false);
    expect(controller.snapPanel(key, 'height', -1)).toBe(false);
    expect(controller.snapPanel(key, 'height', 160)).toBe(true);
    expect(registry.modeResolver.resolve(registry._panel(key)!).size).toBe('160px');
    expect(registry.modeResolver.resolve(registry._panel(other.panelKey!)!).size).toBe('420px');
    no.setCanClose(null);
    expect(await controller.dismissPanelByGesture(key, accepted)).toBe(true);
    expect(events).toEqual(['gesture', 'exit']);
    expect(yes.isOpen).toBe(false);
    expect(no.isOpen).toBe(false);
    expect(other.isOpen).toBe(true);
  });

  it('abandons a gesture if the Panel membership changes while the guard runs', async () => {
    const { registry, controller, open } = setup();
    registry.registerContainer('a', host());
    let accept!: (value: boolean) => void;
    const current = open({
      canClose: () =>
        new Promise<boolean>((resolve) => {
          accept = resolve;
        }),
    });
    const key = current.panelKey!;
    const pending = controller.dismissPanelByGesture(key, () => {
      throw new Error('unexpected acceptance');
    });
    expect(await controller.dismissPanelByGesture(key, () => {})).toBe(false);
    const incoming = open({ panelKey: key });
    accept(true);
    expect(await pending).toBe(false);
    expect(incoming.isOpen).toBe(true);
    expect(current.isOpen).toBe(true);
  });

  it.each([
    [{ allowedModes: 'dialog' }, 'allowedModes'],
    [{ allowedModes: [false] }, 'allowedModes'],
    [{ allowedModes: ['dialog', 'dialog'] }, 'allowedModes.key'],
    [{ allowedModes: [{ key: 'x', name: '', mode: 'dialog' }] }, 'allowedModes.name'],
    [{ allowedModes: [{ key: '', mode: 'dialog' }] }, 'allowedModes.key'],
    [{ allowedModes: ['unknown'] }, 'unknown'],
    [{ panel: null }, 'panel'],
    [{ panel: [] }, 'panel'],
    [{ panel: { sizes: null } }, 'panel.sizes'],
    [{ panel: { sizes: [] } }, 'panel.sizes'],
    [{ panel: { sizes: { '': { width: 200 } } } }, 'panel.sizes.key'],
    [{ panel: { sizes: { broken: [] } } }, 'panel.sizes.broken'],
    [{ panel: { sizes: { broken: {} } } }, 'panel.sizes.broken'],
    [{ panel: { sizes: { broken: { height: '' } } } }, 'panel.sizes.broken.height'],
    [{ panel: { defaultSize: 'missing' } }, 'panel.defaultSize'],
    [{ gestures: true }, 'gestures'],
    [{ gestures: null }, 'gestures'],
    [{ gestures: [] }, 'gestures'],
    [{ gestures: { dismiss: 'true' } }, 'gestures.dismiss'],
    [{ gestures: { snapPoints: [] } }, 'gestures.snapPoints'],
    [{ gestures: { snapPoints: '100px' } }, 'gestures.snapPoints'],
    [{ gestures: { snapPoints: ['100em'] } }, 'gestures.snapPoints'],
    [{ canMovePanel: 'false' }, 'canMovePanel'],
    [{ canMoveContent: 'false' }, 'canMoveContent'],
  ])('rejects invalid configuration %#', (options, path) => {
    const { registry } = setup();
    expect(() => registry.registerContainer('x', host(), options as never)).toThrow(path);
  });

  it.each([
    [{ persist: 'true' }, 'persist'],
    [{ canMove: true }, 'canMove'],
    [{ canMove: 'invalid' }, 'canMove'],
    [{ panel: null }, 'panel'],
    [{ panel: [] }, 'panel'],
    [{ panel: { size: null } }, 'panel.size'],
    [{ panel: { size: 12 } }, 'panel.size'],
    [{ panel: { size: { width: -1 } } }, 'panel.size.width'],
  ])('rejects invalid opening options %#', (options, path) => {
    const { open } = setup();
    expect(() => open(options as never)).toThrow(path);
  });
});
