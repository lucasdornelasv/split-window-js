import { describe, expect, it, vi } from 'vitest';
import { SplitContentRef } from '../index.js';
import { flush, host, setup } from './helpers.js';

describe('Content, Panel and Container refs', () => {
  it('publishes tab presentation on both Contents when the strip appears and disappears', async () => {
    const { registry, controller } = setup();
    registry.registerContainer('main', host(), {
      tabs: { showWhenMultiple: true },
    });
    const first = controller.create('first', { persist: true });
    const presentations = vi.fn();
    const panels = vi.fn();
    first.tabChanged.subscribe(presentations);
    first.panelChanged.subscribe(panels);

    expect(first).toBeInstanceOf(SplitContentRef);
    expect(first.open()).toBe(true);
    const panel = first.panel()!;
    expect(first.tab()).toBeNull();
    expect(first.container()).toBe(panel.container());
    expect(panels).toHaveBeenCalledExactlyOnceWith({ previous: null, current: panel });

    const second = controller.open('second');
    const tab = first.tab()!;
    expect(tab.content).toBe(first);
    expect(tab.index).toBe(0);
    expect(presentations).toHaveBeenLastCalledWith({ previous: null, current: tab });
    expect(second.tab()?.index).toBe(1);
    expect(panel.activeContent()).toBe(second);
    tab.setTitle('renamed');
    tab.activate();
    expect(tab.label).toBe('renamed');
    expect(panel.activeContent()).toBe(first);

    await second.close();
    expect(first.tab()).toBeNull();
    expect(presentations).toHaveBeenLastCalledWith({ previous: tab, current: null });
    expect(presentations).toHaveBeenCalledTimes(2);

    await first.close();
    expect(first.panel()).toBeNull();
    expect(first.container()).toBeNull();
    expect(panels).toHaveBeenLastCalledWith({ previous: panel, current: null });
    expect(first.open()).toBe(true);
    expect(first.panel()).toBe(panel);
    expect(controller.open('third').panel()).toBe(panel);
    expect(first.tab()).toBe(tab);
  });

  it('keeps parent identities and publishes committed membership when moving Content or a Panel', async () => {
    const { registry, controller } = setup();
    registry.registerContainer('main', host(), {
      closeWhenEmpty: true,
      stack: { enabled: true, max: 2 },
    });
    registry.registerContainer('side', host());
    const main = registry.getContainerRef('main')!;
    const side = registry.getContainerRef('side')!;
    const ref = controller.open('one');
    const withTab = ref.tab();
    const original = ref.panel()!;
    const panelChanges = vi.fn();
    const containerChanges = vi.fn(({ current }) => {
      expect(ref.container()).toBe(current);
      expect(ref.panel()?.container() ?? null).toBe(current);
    });
    const mainPanels = vi.fn();
    const sidePanels = vi.fn();
    const presentationChanges = vi.fn();
    ref.panelChanged.subscribe(panelChanges);
    ref.containerRefChanged.subscribe(containerChanges);
    ref.tabChanged.subscribe(presentationChanges);
    main.panelsChanged.subscribe(mainPanels);
    side.panelsChanged.subscribe(sidePanels);

    const another = controller.open('two', { containerKey: 'main', openMode: 'painel' });
    const second = another.panel()!;
    expect(ref.moveToPanel()).toBe(false);
    expect(ref.moveToTab(second.key)).toBe(true);
    const panelContainerChanges = vi.fn();
    second.containerChanged.subscribe(panelContainerChanges);
    expect(panelChanges).toHaveBeenCalledExactlyOnceWith({ previous: original, current: second });
    expect(containerChanges).not.toHaveBeenCalled();
    expect(presentationChanges).not.toHaveBeenCalled();
    expect(ref.tab()).toBe(withTab);
    expect(second.contents()).toEqual([another, ref]);

    await flush();
    expect(main.panels().map(({ key }) => key)).toEqual([second.key]);
    expect(controller.movePanel(second.key, 'side')).toBe(true);
    expect(ref.panel()).toBe(second);
    expect(registry.getPanelRef(second.key)).toBe(second);
    expect(containerChanges).toHaveBeenCalledExactlyOnceWith({ previous: main, current: side });
    expect(panelContainerChanges).toHaveBeenCalledExactlyOnceWith({
      previous: main,
      current: side,
    });
    expect(panelChanges).toHaveBeenCalledTimes(1);
    expect(mainPanels).toHaveBeenLastCalledWith({ previous: [second], current: [] });
    expect(sidePanels).toHaveBeenLastCalledWith({ previous: [], current: [second] });
  });

  it('keeps the surviving tab during replacement and publishes the final presentation on failure', () => {
    const { registry, controller, engine } = setup();
    registry.registerContainer('main', host(), {
      tabs: { showWhenMultiple: true, max: 2, onFull: 'replace-oldest' },
    });
    controller.open('oldest');
    const survivor = controller.open('survivor');
    const presentation = vi.fn();
    survivor.tabChanged.subscribe(presentation);
    const third = controller.open('replacement');
    expect(presentation).not.toHaveBeenCalled();

    // The active replacement is kept when creating the next Content fails.
    const remaining = third.tab()!;
    const remainingPresentation = vi.fn();
    third.tabChanged.subscribe(remainingPresentation);
    engine.failNextCreate = new Error('failed to create Content');
    expect(() => controller.open('failed replacement')).toThrow('failed to create Content');
    expect(third.tab()).toBeNull();
    expect(remainingPresentation).toHaveBeenCalledExactlyOnceWith({
      previous: remaining,
      current: null,
    });
  });

  it('emits mode, size and lifetime changes on the canonical refs', async () => {
    const { registry, controller } = setup();
    const registered = vi.fn();
    registry.containerRegistered.subscribe(registered);
    registry.registerContainer('main', host(), {
      allowedModes: ['overlay'],
      closeWhenEmpty: true,
      stack: { enabled: true, max: 2 },
    });
    const container = registry.getContainerRef('main')!;
    expect(registered).toHaveBeenCalledExactlyOnceWith(container);
    const content = controller.open('first');
    const panel = content.panel()!;
    const mode = vi.fn();
    const size = vi.fn();
    const destroyed = vi.fn();
    const completed = vi.fn();
    const unregistered = vi.fn();
    const options = vi.fn();
    panel.modeChanged.subscribe(mode);
    panel.sizeChanged.subscribe(size);
    panel.destroyed.subscribe(destroyed);
    panel.changes.subscribe({ complete: completed });
    container.optionsChanged.subscribe(options);
    container.unregistered.subscribe(unregistered);

    expect(controller.setPanelMode(panel.key, 'overlay')).toBe(true);
    expect(mode).toHaveBeenCalledWith(
      expect.objectContaining({ current: expect.objectContaining({ layout: 'overlay' }) }),
    );
    expect(controller.snapPanel(panel.key, 'width', 300)).toBe(true);
    expect(size).toHaveBeenCalledWith(
      expect.objectContaining({ current: expect.objectContaining({ width: 300 }) }),
    );
    expect(content.moveToPanel()).toBe(true);
    expect(content.panel()).not.toBe(panel);
    await flush();
    expect(destroyed).toHaveBeenCalledExactlyOnceWith({ previous: false, current: true });
    expect(completed).toHaveBeenCalledOnce();

    registry.updateContainerOptions('main', { name: 'Updated' });
    expect(options).toHaveBeenCalledOnce();
    expect(container.name).toBe('Updated');
    registry.unregisterContainer('main');
    expect(unregistered).toHaveBeenCalledExactlyOnceWith({ previous: true, current: false });
    registry.registerContainer('main', host());
    expect(registry.getContainerRef('main')).not.toBe(container);
  });
});
