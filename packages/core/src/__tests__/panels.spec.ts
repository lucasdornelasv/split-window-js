import { describe, expect, it } from 'vitest';
import { flush, host, setup } from './helpers.js';

describe('panels', () => {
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
