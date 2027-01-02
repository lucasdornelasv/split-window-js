import {
  ApplicationRef,
  RendererStyleFlags2,
  type Renderer2,
  Component,
  Injectable,
  InjectionToken,
  inject,
  provideCheckNoChangesConfig,
  type OnDestroy,
  type EnvironmentProviders,
  type Provider,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  SplitActiveWindow,
  SplitAppearanceRegistry,
  SplitContainerRegistry,
  SplitInvalidOptionError,
  OverlaySplitContainerMode,
  PushSplitContainerMode,
  SplitWindowManager,
  provideSplitAnimationEngines,
  SplitAnimationEngineRegistry,
  splitAnimationEngineRegistryFactory,
  spring,
  type ContainerState,
  provideSplitWindows,
  type SplitAnimationContext,
  type SplitContent,
  type SplitWindowOptions,
  type SplitContainerTransitionEvent,
  type SplitModeContext,
  type SplitWindowAngularConfig,
} from '../public-api';
import { SplitAnimationEngine, SplitContainerMode } from '@split-window/core';
import { withPresets } from '@split-window/core/animations/presets';
import { fadeAnim, fadeOnShowAnim } from '@split-window/core/animations/fade';
import { slideAnim, slideOnHideAnim } from '@split-window/core/animations/slide';
import { scaleOnShowAnim } from '@split-window/core/animations/scale';
import {
  CssSplitAnimationEngine,
  type SplitCssAnimationClasses,
} from '@split-window/css-animation';
import { KeyframesSplitAnimationEngine } from '@split-window/keyframes-animation';
import { AngularSplitEngine } from './engine/angular-split-engine';

@Component({
  selector: 'split-mode-tab',
  template: `<p class="tab-content">{{ window.title() }}</p>`,
})
class Tab implements OnDestroy {
  readonly window = inject(SplitActiveWindow);
  static destroyed = 0;
  ngOnDestroy(): void {
    Tab.destroyed++;
  }
}

const MODE_CLASS = new InjectionToken<string>('MODE_CLASS');

class TokenMode extends PushSplitContainerMode {
  private readonly cls = inject(MODE_CLASS);
  override settings() {
    return { panelClass: this.cls, size: '123px' };
  }
}

class CustomToastMode extends SplitContainerMode {
  readonly layout = 'toast' as const;
}

class MyCssEngine extends CssSplitAnimationEngine {
  protected override classesFor(ctx: SplitAnimationContext): SplitCssAnimationClasses {
    return { ...super.classesFor(ctx), showing: 'my-showing' };
  }
}

class Named extends SplitAnimationEngine<HTMLElement> {
  static used: string[] = [];
  override animate(ctx: SplitAnimationContext): void {
    Named.used.push(`${this.constructor.name}:${ctx.container.key}`);
  }
}
class First extends Named {}
class Second extends Named {}

@Injectable()
class MarkingEngine extends AngularSplitEngine {
  protected override enter(container: ContainerState<HTMLElement>): void {
    super.enter(container);
    this.shellElement(container.key)?.classList.add('entered-by-subclass');
  }
}

@Injectable()
class CountingManager extends SplitWindowManager {
  opened = 0;
  override open<T = any>(content: SplitContent<T>, options?: SplitWindowOptions) {
    this.opened++;
    return super.open(content, options);
  }
}

const ENGINE_NAME = new InjectionToken<string>('ENGINE_NAME');

class NamedBy extends SplitAnimationEngine<HTMLElement> {
  constructor(private readonly name: string) {
    super();
  }
  override animate(ctx: SplitAnimationContext): void {
    Named.used.push(`${this.name}:${ctx.container.key}`);
  }
}

class InjectingEngine extends NamedBy {
  constructor() {
    super(inject(ENGINE_NAME));
  }
}

/** Engine controlled by the test: each transition waits for `finish()`. */
function controlledEngine() {
  const calls: SplitAnimationContext[] = [];
  const pending: (() => void)[] = [];
  const fn = (ctx: SplitAnimationContext) => {
    calls.push(ctx);
    ctx.started();
    return new Promise<void>((resolve) => {
      pending.push(resolve);
      ctx.signal.addEventListener('abort', () => resolve());
    });
  };
  const finish = async () => {
    pending.splice(0).forEach((resolve) => resolve());
    await settle();
  };
  return { calls, fn, finish };
}

async function settle() {
  for (let i = 0; i < 20; i++) await Promise.resolve();
}

describe('modes and animations', () => {
  let manager: SplitWindowManager;
  let registry: SplitContainerRegistry;
  let engine: AngularSplitEngine;
  let created: HTMLElement[] = [];

  function setup(
    config?: SplitWindowAngularConfig,
    providers: (Provider | EnvironmentProviders)[] = [],
  ) {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideSplitWindows({ animations: withPresets(), ...config }), ...providers],
    });
    manager = TestBed.inject(SplitWindowManager);
    registry = TestBed.inject(SplitContainerRegistry);
    engine = TestBed.inject(AngularSplitEngine);
  }

  function hostEl(id?: string): HTMLElement {
    const el = document.createElement('div');
    if (id) el.id = id;
    document.body.appendChild(el);
    created.push(el);
    return el;
  }

  const tick = () => TestBed.inject(ApplicationRef).tick();
  const shell = (key: string) => engine.shellElement(key)!;

  beforeEach(() => {
    Tab.destroyed = 0;
    created = [];
    setup();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    created.forEach((el) => el.remove());
    document.body.removeAttribute('style');
    document.documentElement.removeAttribute('style');
    document
      .querySelectorAll('.split-body-host, .split-body-backdrop')
      .forEach((el) => el.remove());
  });

  describe('scroll lock and backdrop appearance', () => {
    const scrollingElement = () =>
      (document.scrollingElement as HTMLElement | null) ?? document.documentElement;

    it('inherits the mode options and can override both on an open panel', () => {
      setup({
        modes: {
          modal: {
            extends: 'dialog',
            scrollLock: 'window',
            backdrop: { blur: 8, color: 'var(--modal-tint)', opacity: 0.6 },
          },
        },
      });
      registry.registerContainer('a', hostEl(), { mode: 'modal' });
      const ref = manager.open(Tab);
      const backdrop = () => document.querySelector<HTMLElement>('.split-container-backdrop')!;
      expect(backdrop().style.getPropertyValue('--split-backdrop-tint')).toBe('var(--modal-tint)');
      expect(backdrop().style.getPropertyValue('--split-backdrop-tint-opacity')).toBe('0.6');
      expect(backdrop().style.getPropertyValue('--split-backdrop-filter')).toBe('blur(8px)');
      expect(scrollingElement().style.overflowY).toBe('hidden');

      registry.updateContainerOptions('a', { mode: 'modal', backdrop: { opacity: 0 } });
      expect(backdrop().style.getPropertyValue('--split-backdrop-tint')).toBe('var(--modal-tint)');
      expect(backdrop().style.getPropertyValue('--split-backdrop-tint-opacity')).toBe('0');
      expect(backdrop().style.getPropertyValue('--split-backdrop-filter')).toBe('blur(8px)');

      registry.updateContainerOptions('a', {
        mode: 'modal',
        scrollLock: false,
        backdrop: true,
      });
      expect(ref.isOpen).toBe(true);
      expect(backdrop().style.getPropertyValue('--split-backdrop-filter')).toBe('');
      expect(backdrop().classList.contains('split-container-backdrop--tinted')).toBe(false);
      expect(scrollingElement().style.overflowY).toBe('');
    });

    it('holds the window lock until the last stacked panel finishes hiding', async () => {
      const { fn, finish } = controlledEngine();
      const root = scrollingElement();
      root.style.setProperty('overflow-x', 'auto');
      root.style.setProperty('overflow-y', 'scroll', 'important');
      registry.registerContainer('a', hostEl(), {
        mode: 'dialog',
        animationEngine: fn,
        scrollLock: 'window',
      });
      const oldest = manager.open(Tab);
      const newest = manager.open(Tab);
      expect(oldest.panelKey).not.toBe(newest.panelKey);
      await finish();

      await oldest.close();
      await finish();
      expect(root.style.overflowY).toBe('hidden');
      await newest.close();
      expect(root.style.overflowY).toBe('hidden');

      await finish();
      expect(root.style.overflowX).toBe('auto');
      expect(root.style.overflowY).toBe('scroll');
      expect(root.style.getPropertyPriority('overflow-y')).toBe('important');
    });

    it('moves one lock to the destination and keeps the ancestor locked for the other panel', () => {
      const outer = hostEl();
      outer.style.overflowY = 'auto';
      Object.defineProperty(outer, 'scrollHeight', { value: 500 });
      const wrapper = hostEl();
      const host = hostEl();
      outer.appendChild(wrapper);
      wrapper.appendChild(host);
      registry.registerContainer('a', host, { mode: 'dialog', scrollLock: 'parent' });
      registry.registerContainer('b', hostEl(), { mode: 'dialog', scrollLock: 'window' });
      const ref = manager.open(Tab, { containerKey: 'a' });
      const other = manager.open(Tab, { containerKey: 'a' });
      expect(ref.panelKey).not.toBe(other.panelKey);
      expect(outer.style.overflowY).toBe('hidden');
      expect(wrapper.style.overflowY).toBe('');
      expect(scrollingElement().style.overflowY).toBe('');

      expect(manager.movePanel(ref.panelKey!, 'b')).toBe(true);
      expect(outer.style.overflowY).toBe('hidden');
      expect(scrollingElement().style.overflowY).toBe('hidden');

      registry.unregisterContainer('a');
      expect(outer.style.overflowY).toBe('auto');
      registry.unregisterContainer('b');
      expect(scrollingElement().style.overflowY).toBe('');
    });
  });

  describe('toasts', () => {
    const stack = () => document.querySelector<HTMLElement>('[data-split-part="toast-stack"]')!;
    const order = () =>
      Array.from(stack().querySelectorAll('split-container'), (item) =>
        item.getAttribute('data-panel-key'),
      );

    it('uses bottom ordering when a custom toast mode supplies no position', () => {
      registry.useBodyContainers({ toast: { mode: CustomToastMode } });
      const older = manager.open(Tab, { containerKey: 'body-toast' });
      const newer = manager.open(Tab, { containerKey: 'body-toast' });
      tick();
      expect(stack().dataset['placement']).toBe('bottom-right');
      expect(order()).toEqual([older.panelKey, newer.panelKey]);
    });

    it('applies the layer tokens from the Container and application appearance', () => {
      const appearances = TestBed.inject(SplitAppearanceRegistry);
      appearances.set('application', { variables: { '--split-toast-gap': '12px' } });
      const container = { containerKey: 'body-toast' };
      appearances.set(container, {
        variables: { '--split-toast-gap': '20px', '--split-toast-z-index': '1150' },
      });
      registry.useBodyContainers({ toast: true });
      manager.open(Tab, container);
      tick();
      const layer = stack().parentElement!;
      expect(layer.style.getPropertyValue('--split-toast-gap')).toBe('20px');
      expect(layer.style.getPropertyValue('--split-toast-z-index')).toBe('1150');

      appearances.set(container);
      tick();
      expect(layer.style.getPropertyValue('--split-toast-gap')).toBe('12px');
      expect(layer.style.getPropertyValue('--split-toast-z-index')).toBe('');
    });

    it('measures the opening frame after rendering the toast content', async () => {
      let height = 0;
      class MeasuredToast extends CustomToastMode {
        override open({ elements }: SplitModeContext): void {
          const shell = elements.shell;
          shell.getBoundingClientRect = () => {
            const content = shell.querySelector('.split-tab-panel:not([hidden]) .tab-content');
            return new DOMRect(0, 0, 300, content ? 90 : 22);
          };
        }
      }
      registry.useBodyContainers({
        toast: {
          mode: MeasuredToast,
          animationEngine: (context) => {
            height = context.to.rect.height;
          },
        },
      });
      manager.open(Tab, { containerKey: 'body-toast' });
      await settle();
      expect(height).toBe(90);

      height = 0;
      const cancelled = manager.open(Tab, { containerKey: 'body-toast' });
      await cancelled.dismiss();
      expect(height).toBe(0);
    });

    it('announces the current toast when another was removed before its announcement', async () => {
      registry.useBodyContainers({ toast: true, dialog: true });
      manager.open(Tab, { containerKey: 'body-toast', title: 'Removido' });
      registry.useBodyContainers({ dialog: true });
      const dialog = manager.open(Tab, { containerKey: 'body-dialog' });
      registry.useBodyContainers({ toast: true, dialog: true });
      manager.open(Tab, { containerKey: 'body-toast', title: 'Atual' });
      const modal = shell(dialog.panelKey!);
      await expect
        .poll(() => modal.querySelector('[aria-live="polite"]')?.textContent)
        .toBe('Atual');
    });

    it('keeps the opening order when a pending animation overlaps a position change', async () => {
      registry.useBodyContainers({ toast: { position: { vertical: 'top' } } });
      const older = manager.open(Tab, { containerKey: 'body-toast' });
      registry.useBodyContainers({ toast: { position: { vertical: 'top' }, animation: 'fade' } });
      const newer = manager.open(Tab, { containerKey: 'body-toast' });
      registry.useBodyContainers({ toast: { position: { vertical: 'bottom' } } });
      await settle();
      tick();
      expect(order()).toEqual([older.panelKey, newer.panelKey]);
    });

    it('stacks in DOM order at the configured position and repositions the existing panels', async () => {
      registry.useBodyContainers({ toast: { position: { vertical: 'top', horizontal: 'left' } } });
      const first = manager.open(Tab, { containerKey: 'body-toast' });
      const second = manager.open(Tab, { containerKey: 'body-toast' });
      const third = manager.open(Tab, { containerKey: 'body-toast' });
      tick();
      const firstShell = shell(first.panelKey!);
      expect(stack().dataset['placement']).toBe('top-left');
      expect(order()).toEqual([third.panelKey, second.panelKey, first.panelKey]);

      await second.dismiss();
      expect(order()).toEqual([third.panelKey, first.panelKey]);

      registry.useBodyContainers({
        toast: { position: { vertical: 'bottom', horizontal: 'center' } },
      });
      expect(stack().dataset['placement']).toBe('bottom-center');
      expect(order()).toEqual([first.panelKey, third.panelKey]);
      expect(shell(first.panelKey!)).toBe(firstShell);

      registry.useBodyContainers({
        toast: { position: { vertical: 'center', horizontal: 'center' } },
      });
      expect(stack().dataset['placement']).toBe('center-center');
      expect(order()).toEqual([third.panelKey, first.panelKey]);
    });

    it('opens without stealing focus and makes toast actions inert during a modal', async () => {
      registry.useBodyContainers({ toast: true, dialog: true });
      const button = document.createElement('button');
      hostEl().appendChild(button);
      button.focus();
      const toast = manager.open(Tab, {
        containerKey: 'body-toast',
        title: 'Salvo',
        canClose: () => false,
      });
      tick();
      expect(document.activeElement).toBe(button);
      expect(stack().dataset['placement']).toBe('bottom-right');
      const close = shell(toast.panelKey!).querySelector<HTMLButtonElement>(
        '[data-split-part="toast-close"]',
      )!;
      close.click();
      expect(toast.isOpen).toBe(true);

      const dialog = manager.open(Tab, { containerKey: 'body-dialog' });
      tick();
      expect(stack().hasAttribute('inert')).toBe(true);
      const modal = shell(dialog.panelKey!);
      expect(modal.contains(document.activeElement)).toBe(true);
      manager.open(Tab, { containerKey: 'body-toast', title: 'Novo aviso' });
      expect(modal.querySelector('[aria-live="polite"]')).not.toBeNull();
      await expect
        .poll(() => modal.querySelector('[aria-live="polite"]')?.textContent)
        .toContain('Novo aviso');
      await dialog.dismiss();
      expect(stack().hasAttribute('inert')).toBe(false);

      toast.setCanClose(null);
      close.click();
      expect(toast.isOpen).toBe(false);
    });
  });

  describe('layouts', () => {
    it('body containers overlay by default and do not touch the page', () => {
      registry.useBodyContainers();
      manager.open(Tab);
      expect(shell('body-right').classList).toContain('split-layout--overlay');
      expect(document.body.style.paddingRight).toBe('');
    });

    it('a body container in push adds its size to the body padding while open', async () => {
      registry.useBodyContainers({ right: { mode: 'push', size: '300px' }, default: 'right' });
      const ref = manager.open(Tab);
      expect(document.body.style.paddingRight).toContain('300px');
      expect(document.documentElement.style.getPropertyValue('--split-body-offset-right')).toBe(
        '300px',
      );
      expect(shell('body-right').classList).toContain('split-layout--push');
      await ref.close();
      expect(document.body.style.paddingRight).toBe('');
      expect(document.documentElement.style.getPropertyValue('--split-body-offset-right')).toBe('');
    });

    it('pushTarget moves the push to another element', async () => {
      const app = hostEl('app-shell');
      registry.useBodyContainers({
        left: { mode: 'push', size: '200px', pushTarget: '#app-shell' },
        default: 'left',
      });
      const ref = manager.open(Tab);
      expect(app.style.paddingLeft).toContain('200px');
      expect(document.body.style.paddingLeft).toBe('');
      await ref.close();
      expect(app.style.paddingLeft).toBe('');
    });

    it('a custom container in push collapses its host until it opens', async () => {
      const host = hostEl();
      registry.registerContainer('p', host, {
        mode: 'push',
        side: 'left',
        size: '250px',
        closeWhenEmpty: true,
      });
      // Classes and the collapsed size are on the host from the registration on.
      expect([...host.classList]).toEqual(
        expect.arrayContaining(['split-host', 'split-layout--push', 'split-side--left']),
      );
      expect(host.style.width).toBe('0px');
      expect(host.style.flex).toBe('0 0 auto');
      const ref = manager.open(Tab, { containerKey: 'p' });
      expect(host.classList).toContain('split-host--open');
      expect(host.style.width).toBe('250px');
      expect(shell('p').style.getPropertyValue('--split-size')).toBe('250px');
      expect(shell('p').style.getPropertyValue('--split-inset')).toBe('0 0 0 auto');
      await ref.close();
      expect(host.classList).not.toContain('split-host--open');
      expect(host.style.width).toBe('0px');
      registry.unregisterContainer('p');
      expect(host.classList).not.toContain('split-layout--push');
      expect(host.style.width).toBe('');
    });

    it('a custom container in overlay floats from its host with the default size', () => {
      const host = hostEl();
      registry.registerContainer('o', host, { mode: 'overlay' });
      manager.open(Tab, { containerKey: 'o' });
      const el = shell('o');
      expect([...el.classList]).toEqual(
        expect.arrayContaining([
          'split-container--custom',
          'split-layout--overlay',
          'split-side--right',
        ]),
      );
      expect(el.style.getPropertyValue('--split-size')).toBe('420px');
    });

    it('custom containers stay inline by default', () => {
      const host = hostEl();
      registry.registerContainer('i', host);
      manager.open(Tab, { containerKey: 'i' });
      expect(shell('i').classList).toContain('split-layout--inline');
      expect(host.classList).toContain('split-layout--inline');
    });

    it('rejects unknown mode names and inline on the body', () => {
      expect(() => registry.registerContainer('x', hostEl(), { mode: 'drawer' })).toThrow(
        SplitInvalidOptionError,
      );
      expect(() => registry.useBodyContainers({ right: { mode: 'inline' } })).toThrow(/right.mode/);
      expect(() =>
        registry.useBodyContainers({ defaults: { mode: { layout: 'inline' } }, right: true }),
      ).toThrow(/defaults.mode/);
    });

    it('a reconfiguration swaps the layout of an open body container', () => {
      registry.useBodyContainers({ right: { mode: 'push', size: '200px' }, default: 'right' });
      manager.open(Tab);
      expect(document.body.style.paddingRight).toContain('200px');
      registry.useBodyContainers({ right: { mode: 'overlay', panelClass: 'new' } });
      expect(document.body.style.paddingRight).toBe('');
      expect(shell('body-right').classList).toContain('split-layout--overlay');
      expect(shell('body-right').classList).not.toContain('split-layout--push');
      expect(shell('body-right').classList).toContain('new');
    });
  });

  describe('modes', () => {
    it('global named modes, extends and custom classes', () => {
      setup({
        modes: {
          drawer: { extends: 'overlay', panelClass: 'drawer', hostClass: ['h1'], size: '360px' },
          wide: { extends: 'drawer', panelClass: 'wide', size: '50vw' },
        },
      });
      const a = hostEl();
      registry.registerContainer('a', a, { mode: 'wide', backdropClass: 'ignored' });
      manager.open(Tab, { containerKey: 'a' });
      const el = shell('a');
      expect(el.classList).toContain('drawer');
      expect(el.classList).toContain('wide');
      expect(el.classList).toContain('split-layout--overlay');
      expect(el.style.getPropertyValue('--split-size')).toBe('50vw');
      expect(a.classList).toContain('h1');
    });

    it('registers modes; local options win over the mode', () => {
      registry.registerMode('side', { extends: 'push', side: 'top', size: '10px' });
      const host = hostEl();
      registry.registerContainer('s', host, { mode: 'side', size: '99px' });
      manager.open(Tab, { containerKey: 's' });
      expect(host.classList).toContain('split-side--top');
      expect(host.style.height).toBe('99px');
    });

    it('registers provider modes through the registry before configuring the body', () => {
      const registerMode = vi.spyOn(SplitContainerRegistry.prototype, 'registerMode');
      try {
        const drawer = { extends: 'base', panelClass: 'drawer-panel' };
        setup({
          modes: { drawer, base: 'overlay' },
          bodyContainers: { right: { mode: 'drawer' } },
        });
        expect(registerMode).toHaveBeenCalledWith('drawer', drawer);
        expect(registerMode).toHaveBeenCalledWith('base', 'overlay');
        expect(registry.getModeName('drawer')).toBe('drawer');
        manager.open(Tab, { containerKey: 'body-right' });
        expect(shell('body-right').classList).toContain('drawer-panel');
        expect(shell('body-right').classList).toContain('split-layout--overlay');
      } finally {
        registerMode.mockRestore();
      }
    });

    it('registers a mode with a display name and permits local extensions', () => {
      registry.registerMode(
        'detalhes',
        { extends: 'overlay', size: '320px' },
        { name: 'Detalhes' },
      );
      registry.registerContainer('a', hostEl(), {
        mode: { extends: 'detalhes', size: '400px', panelClass: 'local' },
      });
      manager.open(Tab, { containerKey: 'a' });
      expect(registry.getModeName('detalhes')).toBe('Detalhes');
      expect(registry.getModeName('dialog')).toBe('dialog');
      expect(registry.getModeName('unknown')).toBeUndefined();
      expect(shell('a').classList).toContain('local');
      expect(shell('a').style.getPropertyValue('--split-size')).toBe('400px');
    });

    it('reserves built-in mode keys', () => {
      expect(() => registry.registerMode('dialog', 'overlay')).toThrow(/mode\.key/);
    });

    it('a mode class is created with dependency injection', () => {
      setup(undefined, [{ provide: MODE_CLASS, useValue: 'from-token' }]);
      const host = hostEl();
      registry.registerContainer('t', host, { mode: TokenMode });
      manager.open(Tab, { containerKey: 't' });
      expect(shell('t').classList).toContain('from-token');
      expect(shell('t').classList).toContain('split-layout--push');
      expect(host.style.width).toBe('123px');
    });

    it('a mode instance, a function and hooks', () => {
      const events: string[] = [];
      const host = hostEl();
      registry.registerContainer('fn', host, {
        mode: (ctx) =>
          ctx.key === 'fn'
            ? {
                extends: new OverlaySplitContainerMode(),
                onOpen: () => events.push('open'),
                onShown: () => events.push('shown'),
                onClose: () => events.push('close'),
                onHidden: () => events.push('hidden'),
              }
            : 'inline',
        closeWhenEmpty: true,
      });
      const ref = manager.open(Tab, { containerKey: 'fn' });
      expect(shell('fn').classList).toContain('split-layout--overlay');
      void ref.close();
      expect(events).toEqual(['open', 'shown', 'close', 'hidden']);
    });

    it('containerDefaults apply to all containers, then per kind', () => {
      setup({ containerDefaults: { panelClass: 'all', custom: { mode: 'push', size: '1px' } } });
      registry.useBodyContainers();
      registry.registerContainer('c', hostEl());
      manager.open(Tab);
      manager.open(Tab, { containerKey: 'c' });
      expect(shell('body-right').classList).toContain('all');
      expect(shell('body-right').classList).toContain('split-layout--overlay');
      expect(shell('c').classList).toContain('all');
      expect(shell('c').classList).toContain('split-layout--push');
    });
  });

  describe('mode defaults and dialogs', () => {
    it('applies inherited mode limits before opening the first tab and honors local overrides', () => {
      setup({
        containerDefaults: { maxTabs: 4 },
        modes: {
          limited: {
            extends: 'dialog',
            tabs: { enabled: true },
            stack: { enabled: false },
            maxTabs: 1,
          },
          named: { extends: 'limited', label: 'Named' },
        },
      });
      registry.registerContainer('strict', hostEl(), { mode: 'named' });
      registry.registerContainer('relaxed', hostEl(), { mode: 'named', maxTabs: 2 });
      registry.useBodyContainers({
        defaults: { mode: 'named' },
        right: { maxTabs: 2 },
        left: true,
      });

      for (const key of ['strict', 'body-left']) {
        manager.open(Tab, { containerKey: key });
        expect(() => manager.open(Tab, { containerKey: key })).toThrow();
      }
      for (const key of ['relaxed', 'body-right']) {
        manager.open(Tab, { containerKey: key });
        manager.open(Tab, { containerKey: key });
        expect(() => manager.open(Tab, { containerKey: key })).toThrow();
      }
    });

    it.each([
      { mode: 'overlay', closeOnEscape: true, open: false },
      { mode: 'overlay', closeOnEscape: undefined, open: true },
      { mode: 'dialog', closeOnEscape: false, open: true },
      { mode: 'dialog', closeOnEscape: undefined, open: false },
    ] as const)('handles Escape in $mode with closeOnEscape=$closeOnEscape', async (options) => {
      const { mode, closeOnEscape, open } = options;
      const containerOptions = { mode, closeOnEscape };
      registry.registerContainer('panel', hostEl(), containerOptions);
      const ref = manager.open(Tab, { containerKey: 'panel' });
      const event = new KeyboardEvent('keydown', {
        key: 'Escape',
        bubbles: true,
        cancelable: true,
      });
      shell(mode === 'dialog' ? ref.panelKey! : 'panel').dispatchEvent(event);
      await settle();
      expect(ref.isOpen).toBe(open);
      expect(event.defaultPrevented).toBe(!open);
    });

    it('lets a click on an external overlay reach its target above a blocking backdrop', async () => {
      registry.useBodyContainers({ right: { backdrop: { closeOnOutsideClick: true } } });
      const ref = manager.open(Tab, { containerKey: 'body-right' });
      const backdrop = document.querySelector<HTMLElement>('.split-body-backdrop')!;
      vi.spyOn(backdrop, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 100));
      const option = hostEl();
      const select = vi.fn();
      option.addEventListener('click', select);
      const click = new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        detail: 1,
        clientX: 50,
        clientY: 50,
      });
      option.dispatchEvent(click);
      await settle();
      expect(select).toHaveBeenCalledOnce();
      expect(click.defaultPrevented).toBe(false);
      expect(ref.isOpen).toBe(true);
    });

    it('dismisses when a local backdrop in a shadow root receives a click', async () => {
      const root = hostEl().attachShadow({ mode: 'open' });
      const anchor = document.createElement('div');
      const host = document.createElement('div');
      root.append(anchor);
      anchor.append(host);
      registry.registerContainer('panel', host, {
        backdrop: { viewport: false, closeOnOutsideClick: true },
      });
      const ref = manager.open(Tab, { containerKey: 'panel' });
      const backdrop = root.querySelector<HTMLElement>('.split-container-backdrop')!;
      backdrop.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
      await settle();
      expect(ref.isOpen).toBe(false);
    });

    it('emits blocked clicks and honors tab guards for backdrop dismissal', async () => {
      const parent = hostEl();
      const host = document.createElement('div');
      parent.append(host);
      const options = {
        backdrop: { viewport: false, visible: false, closeOnOutsideClick: true },
      };
      registry.registerContainer('panel', host, options);
      const guarded = manager.open(Tab, { containerKey: 'panel', canClose: () => false });
      const clicks: string[] = [];
      manager.backdropClick.subscribe(({ key }) => clicks.push(key));
      const backdrop = parent.querySelector<HTMLElement>('.split-container-backdrop')!;
      expect(backdrop.classList.contains('split-container-backdrop--visible')).toBe(false);
      expect(backdrop.style.position).toBe('absolute');

      const click = new MouseEvent('click', { bubbles: true, cancelable: true });
      backdrop.dispatchEvent(click);
      await settle();
      expect(click.defaultPrevented).toBe(true);
      expect(clicks).toEqual(['panel']);
      expect(guarded.isOpen).toBe(true);
      expect(backdrop.hidden).toBe(false);

      await guarded.dismiss(undefined, { force: true });
      const next = manager.open(Tab, { containerKey: 'panel' });
      backdrop.click();
      await settle();
      expect(next.isOpen).toBe(false);
      expect(backdrop.hidden).toBe(true);
    });

    it('centers in the viewport and repositions in the parent without replacing the tab', async () => {
      const parent = hostEl();
      const host = document.createElement('div');
      parent.append(host);
      registry.registerContainer('dialog', host, { mode: 'dialog' });

      const tab = manager.open(Tab, { containerKey: 'dialog' });
      const panel = shell(tab.panelKey!);
      const initial = panel.parentElement!;
      expect(initial.parentElement).toBe(document.body);
      expect(initial.style.position).toBe('fixed');
      expect(initial.style.justifyItems).toBe('center');
      expect(initial.style.alignItems).toBe('center');
      expect(panel.getAttribute('role')).toBe('dialog');
      expect(panel.getAttribute('aria-modal')).toBe('true');
      expect(panel.getAttribute('aria-label')).toBe('dialog');

      registry.updateContainerOptions('dialog', {
        mode: {
          extends: 'dialog',
          position: { vertical: 'top' },
          label: 'Nome do modo',
          backdrop: true,
        },
        label: 'Detalhes',
        backdrop: false,
        position: {
          viewport: false,
          horizontal: 'right',
          margin: { right: 16, top: '2rem' },
        },
      });

      expect(initial.isConnected).toBe(false);
      expect(shell(tab.panelKey!)).toBe(panel);
      expect(tab.isOpen).toBe(true);
      const layer = panel.parentElement!;
      expect(layer.parentElement).toBe(parent);
      expect(parent.style.position).toBe('relative');
      expect(layer.style.position).toBe('absolute');
      expect(layer.style.justifyItems).toBe('right');
      expect(layer.style.alignItems).toBe('start');
      expect(layer.style.paddingRight).toBe('16px');
      expect(layer.style.paddingTop).toBe('2rem');
      expect(panel.hasAttribute('aria-modal')).toBe(false);
      expect(panel.getAttribute('aria-label')).toBe('Detalhes');

      await tab.close();
      expect(layer.hidden).toBe(true);
      registry.unregisterContainer('dialog');
      expect(layer.isConnected).toBe(false);
      expect(parent.style.position).toBe('');
    });
  });

  describe('animation engines', () => {
    it('a custom engine receives elements, frames and a signal, and controls the end', async () => {
      const { calls, fn, finish } = controlledEngine();
      const events: SplitContainerTransitionEvent[] = [];
      manager.containerTransitions.subscribe((e) => events.push(e));
      const host = hostEl();
      registry.registerContainer('a', host, {
        mode: 'push',
        size: '200px',
        animationEngine: fn,
      });
      manager.open(Tab, { containerKey: 'a' });
      expect(calls).toHaveLength(1);
      const ctx = calls[0];
      expect(ctx.phase).toBe('show');
      expect(ctx.elements.shell).toBe(shell('a'));
      expect(ctx.elements.host).toBe(host);
      expect(ctx.from.hostSize).toBe('0px');
      expect(ctx.to.hostSize).toBe('200px');
      expect(ctx.properties).toEqual({ host: 'width', push: null });
      expect(ctx.signal.aborted).toBe(false);
      expect(shell('a').classList).toContain('split-animating');
      expect(engine.isTransitioning('a')).toBe(true);
      await finish();
      expect(engine.isTransitioning('a')).toBe(false);
      expect(shell('a').classList).not.toContain('split-animating');
      expect(events.map((e) => `${e.phase}:${e.state}`)).toEqual([
        'show:start',
        'show:running',
        'show:done',
      ]);
    });

    it('gives each descriptor its own timing and replaces defaults', async () => {
      setup({
        containerDefaults: { animation: fadeAnim({ show: { duration: 90 } }) },
      });
      const { calls, fn, finish } = controlledEngine();
      registry.registerContainer('a', hostEl(), {
        mode: 'overlay',
        side: 'left',
        closeWhenEmpty: true,
        animationEngine: fn,
        animation: {
          show: scaleOnShowAnim({ from: 1.1, duration: 100, easing: spring() }),
          hide: slideOnHideAnim({ origin: 'bottom', distance: 24, duration: 160 }),
        },
      });
      const ref = manager.open(Tab, { containerKey: 'a' });
      expect(calls[0].options).toMatchObject({ preset: 'scale', duration: 100, easing: spring() });
      await finish();
      void ref.close();
      expect(calls[1].phase).toBe('hide');
      expect(calls[1].options).toMatchObject({ preset: 'slide', duration: 160 });
      await finish();
    });

    it('the default origin of a slide is the container side', () => {
      const { calls, fn } = controlledEngine();
      registry.registerContainer('a', hostEl(), {
        mode: 'overlay',
        side: 'top',
        animation: 'slide',
        animationEngine: fn,
      });
      manager.open(Tab, { containerKey: 'a' });
      expect(calls[0].options).toMatchObject({ preset: 'slide', origin: 'top' });
    });

    it('invalid animation options throw on registration', () => {
      expect(() =>
        registry.registerContainer('a', hostEl(), { animation: { show: { scale: 0 } } as never }),
      ).toThrow(SplitInvalidOptionError);
      expect(() =>
        registry.registerContainer('b', hostEl(), { animation: { origin: 'middle' } as never }),
      ).toThrow(/animation\.origin/);
    });

    it('animation: false ends transitions synchronously', () => {
      const host = hostEl();
      registry.registerContainer('a', host, { mode: 'overlay', animation: false });
      manager.open(Tab, { containerKey: 'a' });
      expect(engine.isTransitioning('a')).toBe(false);
    });

    it('reduced motion skips the engine unless respectReducedMotion is false', () => {
      const original = window.matchMedia;
      window.matchMedia = (() => ({ matches: true })) as never;
      try {
        const { calls, fn } = controlledEngine();
        registry.registerContainer('a', hostEl(), { animationEngine: fn });
        manager.open(Tab, { containerKey: 'a' });
        expect(calls).toHaveLength(0);
        registry.registerContainer('b', hostEl(), {
          animationEngine: fn,
          animation: fadeOnShowAnim({ respectReducedMotion: false }),
        });
        manager.open(Tab, { containerKey: 'b' });
        expect(calls).toHaveLength(1);
        expect(calls[0].reducedMotion).toBe(true);
      } finally {
        window.matchMedia = original;
      }
    });

    it('the CSS engine toggles the state classes and waits for its generated animation', async () => {
      setup({ animationEngines: { css: () => new CssSplitAnimationEngine() } });
      const host = hostEl();
      registry.registerContainer('a', host, {
        mode: 'overlay',
        animation: slideAnim({ show: { duration: 5000 }, hide: { duration: 5000 } }),
        closeWhenEmpty: true,
      });
      const ref = manager.open(Tab, { containerKey: 'a' });
      const el = shell('a');
      const finish = () => {
        const event = new Event('animationend');
        Object.defineProperty(event, 'animationName', { value: el.style.animationName });
        el.dispatchEvent(event);
      };
      expect(el.getAttribute('data-split-animation')).toBe('slide');
      expect(el.classList).toContain('split-showing');
      finish();
      await settle();
      expect(el.classList).toContain('split-show');
      expect(el.classList).not.toContain('split-showing');
      void ref.close();
      expect(el.classList).toContain('split-hiding');
      expect(el.hidden).toBe(false);
      finish();
      await settle();
      expect(el.hidden).toBe(true);
      expect(el.classList).not.toContain('split-hiding');
      expect(el.classList).not.toContain('split-show');
    });

    it('the CSS engine ends at once with zero duration', () => {
      setup({ animationEngines: { css: () => new CssSplitAnimationEngine() } });
      registry.registerContainer('a', hostEl(), {
        animationEngine: 'css',
        animation: fadeOnShowAnim({ duration: 0 }),
      });
      manager.open(Tab, { containerKey: 'a' });
      expect(engine.isTransitioning('a')).toBe(false);
      expect(shell('a').classList).toContain('split-show');
    });

    it('an extended engine class can change the classes', () => {
      registry.registerContainer('a', hostEl(), {
        mode: {
          onOpen: (ctx) => ctx.styles.set(ctx.elements.shell, 'transition-duration', '5000ms'),
        },
        animationEngine: MyCssEngine,
        animation: 'slide',
      });
      manager.open(Tab, { containerKey: 'a' });
      expect(shell('a').classList).toContain('my-showing');
    });

    it('the keyframes engine animates the shell and the host size', async () => {
      setup({ animationEngines: { keyframes: new KeyframesSplitAnimationEngine() } });
      const animations: { el: Element; keyframes: Keyframe[]; cancel: ReturnType<typeof vi.fn> }[] =
        [];
      let resolveAll!: () => void;
      const finished = new Promise<void>((resolve) => (resolveAll = resolve));
      const proto = HTMLElement.prototype as unknown as { animate?: unknown };
      const original = proto.animate;
      proto.animate = function (this: Element, keyframes: Keyframe[]) {
        const cancel = vi.fn();
        animations.push({ el: this, keyframes, cancel });
        return { finished, cancel } as unknown as Animation;
      };
      try {
        const host = hostEl();
        registry.registerContainer('a', host, {
          mode: 'push',
          size: '200px',
          animationEngine: 'keyframes',
          animation: slideAnim({ show: { duration: 50 } }),
        });
        manager.open(Tab, { containerKey: 'a' });
        expect(animations.map((a) => a.el)).toEqual([shell('a'), host]);
        expect(animations[0].keyframes[0]).toHaveProperty('transform');
        expect(animations[1].keyframes).toEqual([{ width: '0px' }, { width: '200px' }]);
        expect(engine.isTransitioning('a')).toBe(true);
        resolveAll();
        await settle();
        expect(engine.isTransitioning('a')).toBe(false);
        expect(animations.every((a) => a.cancel.mock.calls.length === 1)).toBe(true);
      } finally {
        proto.animate = original;
      }
    });
  });

  describe('closing with closeWhenEmpty', () => {
    it.each([
      { mode: 'dialog', tabs: false },
      { mode: 'overlay', tabs: false },
      { mode: 'overlay', tabs: true },
    ] as const)(
      'keeps drag controls stable during exit in $mode with tabs=$tabs',
      async ({ mode, tabs }) => {
        setup(undefined, [provideCheckNoChangesConfig({ exhaustive: true })]);
        const { fn, finish } = controlledEngine();
        registry.registerContainer('a', hostEl(), {
          mode,
          tabs: { enabled: tabs },
          animationEngine: fn,
          closeWhenEmpty: true,
        });
        const ref = manager.open(Tab, { containerKey: 'a' });
        await finish();
        tick();

        const el = shell(mode === 'dialog' ? ref.panelKey! : 'a');
        const selector = tabs ? '[role="tab"]' : '[data-split-part="move-content"]';
        const control = el.querySelector(selector);
        expect(control).not.toBeNull();
        expect(control?.closest('.cdk-drag')?.classList.contains('cdk-drag-disabled')).toBe(false);

        expect(await ref.close()).toBe(true);
        expect(manager.canDragContent(ref)).toBe(false);
        expect(el.hidden).toBe(false);
        expect(el.hasAttribute('inert')).toBe(true);
        expect(() => tick()).not.toThrow();
        expect(el.querySelector(selector)).toBe(control);
        expect(control?.closest('.cdk-drag')?.classList.contains('cdk-drag-disabled')).toBe(false);

        await finish();
        tick();
        expect(el.hidden).toBe(true);
        expect(el.isConnected && el.querySelector(selector)).toBeFalsy();
      },
    );

    it('the last tab stays visible while the container hides, then is destroyed', async () => {
      const { fn, finish } = controlledEngine();
      registry.registerContainer('a', hostEl(), {
        mode: 'overlay',
        animationEngine: fn,
        closeWhenEmpty: true,
      });
      const first = manager.open(Tab, { containerKey: 'a', title: 'First' });
      const last = manager.open(Tab, { containerKey: 'a', title: 'Last' });
      await finish();
      tick();

      await first.close();
      expect(Tab.destroyed).toBe(1);
      expect(engine.isTransitioning('a')).toBe(false);

      const hidden = vi.fn();
      last.hidden.subscribe(hidden);
      expect(await last.close()).toBe(true);
      tick();
      const el = shell('a');
      expect(last.isOpen).toBe(false);
      expect(manager.isContainerOpen('a')).toBe(false);
      expect(engine.isTransitioning('a')).toBe(true);
      expect(el.hidden).toBe(false);
      expect(el.hasAttribute('inert')).toBe(true);
      expect(el.querySelector('.tab-content')).not.toBeNull();
      expect([...el.querySelectorAll('[role="tab"]')].map((t) => t.textContent!.trim())).toEqual(
        expect.arrayContaining([expect.stringContaining('Last')]),
      );
      expect(Tab.destroyed).toBe(1);
      expect(hidden).not.toHaveBeenCalled();

      await finish();
      tick();
      expect(el.hidden).toBe(true);
      expect(el.hasAttribute('inert')).toBe(false);
      expect(el.querySelector('.tab-content')).toBeNull();
      expect(Tab.destroyed).toBe(2);
      expect(hidden).toHaveBeenCalledTimes(1);
    });

    it('opening a tab while the container hides cancels the hide and drops the closed tab', async () => {
      const { calls, fn, finish } = controlledEngine();
      const events: string[] = [];
      manager.containerTransitions.subscribe((e) => events.push(`${e.phase}:${e.state}`));
      registry.registerContainer('a', hostEl(), { animationEngine: fn, closeWhenEmpty: true });
      const first = manager.open(Tab, { containerKey: 'a' });
      await finish();
      void first.close();
      expect(engine.isTransitioning('a')).toBe(true);
      manager.open(Tab, { containerKey: 'a' });
      expect(Tab.destroyed).toBe(1);
      expect(calls.map((c) => c.phase)).toEqual(['show', 'hide', 'show']);
      expect(calls[1].signal.aborted).toBe(true);
      expect(events).toContain('hide:cancelled');
      expect(shell('a').hidden).toBe(false);
      await finish();
      expect(engine.isTransitioning('a')).toBe(false);
    });

    it('unregistering during a hide destroys the deferred tab', async () => {
      const { fn, finish } = controlledEngine();
      registry.registerContainer('a', hostEl(), { animationEngine: fn, closeWhenEmpty: true });
      const ref = manager.open(Tab, { containerKey: 'a' });
      await finish();
      void ref.close();
      registry.unregisterContainer('a');
      expect(Tab.destroyed).toBe(1);
    });
  });
  describe('registered animation engines', () => {
    beforeEach(() => (Named.used = []));

    it('uses the first registered engine, a chosen one, or noop with none', () => {
      setup({ animationEngines: { first: new First(), second: () => new Second() } });
      registry.registerContainer('a', hostEl(), { animation: 'slide' });
      registry.registerContainer('b', hostEl(), { animationEngine: 'second' });
      registry.registerContainer('c', hostEl(), { animationEngine: 'none' });
      manager.open(Tab, { containerKey: 'a' });
      manager.open(Tab, { containerKey: 'b' });
      manager.open(Tab, { containerKey: 'c' });
      expect(Named.used).toEqual(['First:a', 'Second:b']);
    });

    it('engines registered later through the injected registry count from the next transition', async () => {
      const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      try {
        const engines = TestBed.inject(SplitAnimationEngineRegistry);
        expect(engines.names()).toEqual([]);
        // Names are not checked on registration: the engine may come later.
        registry.registerContainer('a', hostEl(), {
          animationEngine: 'later',
          closeWhenEmpty: true,
        });
        registry.registerContainer('b', hostEl(), { animation: 'slide', closeWhenEmpty: true });
        const a1 = manager.open(Tab, { containerKey: 'a' });
        const b1 = manager.open(Tab, { containerKey: 'b' });
        expect(Named.used).toEqual([]);
        expect(errors).toHaveBeenCalledTimes(1); // unknown 'later': noop instead
        expect(errors.mock.calls[0][1]).toBeInstanceOf(SplitInvalidOptionError);
        await a1.close();
        await b1.close();

        engines.register('later', new Second());
        engines.register('first', new First());
        manager.open(Tab, { containerKey: 'a' });
        manager.open(Tab, { containerKey: 'b' });
        // 'a' uses the named engine; 'b' the first registered ('later' -> Second).
        expect(Named.used).toEqual(['Second:a', 'Second:b']);
      } finally {
        errors.mockRestore();
      }
    });

    it('the registry is the core one, from a factory provider that can be replaced', () => {
      setup({ animationEngines: { second: new Second() } }, [
        {
          provide: SplitAnimationEngineRegistry,
          useFactory: () => {
            const engines = splitAnimationEngineRegistryFactory();
            engines.register('first', new First());
            return engines;
          },
        },
      ]);
      const engines = TestBed.inject(SplitAnimationEngineRegistry);
      expect(engines).toBeInstanceOf(SplitAnimationEngineRegistry);
      expect(engines.names()).toEqual(['second', 'first']);
      registry.registerContainer('a', hostEl(), { animation: 'slide' });
      manager.open(Tab, { containerKey: 'a' });
      expect(Named.used).toEqual(['Second:a']);
    });

    it('factory entries run once, in an injection context', () => {
      let runs = 0;
      setup(
        {
          animationEngines: {
            named: () => {
              runs++;
              return new NamedBy(inject(ENGINE_NAME));
            },
          },
        },
        [{ provide: ENGINE_NAME, useValue: 'from-di' }],
      );
      registry.registerContainer('a', hostEl(), { animation: 'slide' });
      registry.registerContainer('b', hostEl(), { animationEngine: 'named' });
      manager.open(Tab, { containerKey: 'a' });
      manager.open(Tab, { containerKey: 'b' });
      expect(runs).toBe(1);
      expect(Named.used).toEqual(['from-di:a', 'from-di:b']);
    });

    it('an engine class given as animationEngine is created in an injection context', () => {
      setup(undefined, [{ provide: ENGINE_NAME, useValue: 'class-di' }]);
      registry.registerContainer('a', hostEl(), { animationEngine: InjectingEngine });
      manager.open(Tab, { containerKey: 'a' });
      expect(Named.used).toEqual(['class-di:a']);
    });

    it('a global engine in containerDefaults, and provideSplitAnimationEngines adds after', () => {
      setup(
        {
          animationEngines: { first: new First() },
          containerDefaults: { animationEngine: 'second' },
        },
        [provideSplitAnimationEngines({ second: () => new Second() })],
      );
      registry.registerContainer('a', hostEl());
      manager.open(Tab, { containerKey: 'a' });
      expect(Named.used).toEqual(['Second:a']);
    });

    it('the noop engine emits every step synchronously', () => {
      const events: string[] = [];
      manager.containerTransitions.subscribe((e) =>
        events.push(`${e.phase}:${e.state}${e.progress === undefined ? '' : ':' + e.progress}`),
      );
      registry.registerContainer('a', hostEl(), { animation: 'slide' }); // nothing registered
      manager.open(Tab, { containerKey: 'a' });
      expect(engine.isTransitioning('a')).toBe(false);
      expect(events).toEqual(['show:start', 'show:running', 'show:running:1', 'show:done']);
      expect(manager.isContainerOpen('a')).toBe(true);
    });
  });

  describe('dependency injection', () => {
    it('provideSplitWindows replaces the engine and the manager with subclasses', () => {
      setup({ engine: MarkingEngine, manager: CountingManager });
      expect(engine).toBeInstanceOf(MarkingEngine);
      const customManager = TestBed.inject(SplitWindowManager) as CountingManager;
      expect(customManager).toBe(manager);
      expect(customManager).toBeInstanceOf(CountingManager);
      expect(customManager.engine).toBe(engine);
      registry.registerContainer('a', hostEl());
      manager.open(Tab, { containerKey: 'a' });
      expect(customManager.opened).toBe(1);
      expect(shell('a').classList).toContain('entered-by-subclass');
    });

    it('the engine writes to the DOM through Renderer2', () => {
      const renderer = (engine as unknown as { renderer: Renderer2 }).renderer;
      const addClass = vi.spyOn(renderer, 'addClass');
      const setStyle = vi.spyOn(renderer, 'setStyle');
      const appendChild = vi.spyOn(renderer, 'appendChild');
      const listen = vi.spyOn(renderer, 'listen');
      try {
        const host = hostEl();
        registry.registerContainer('a', host, { mode: 'push', size: '200px' });
        manager.open(Tab, { containerKey: 'a' });
        manager.expandContainer('a');
        const flags = RendererStyleFlags2.DashCase;
        expect(addClass).toHaveBeenCalledWith(host, 'split-layout--push');
        expect(setStyle).toHaveBeenCalledWith(host, 'width', '0px', flags);
        expect(setStyle).toHaveBeenCalledWith(host, 'width', '200px', flags);
        expect(setStyle).toHaveBeenCalledWith(shell('a'), '--split-size', '200px', flags);
        expect(setStyle).toHaveBeenCalledWith(shell('a'), 'position', 'fixed', flags);
        expect(appendChild).toHaveBeenCalledWith(host, shell('a'));
        expect(listen).toHaveBeenCalledWith('window', 'resize', expect.any(Function));
      } finally {
        vi.restoreAllMocks();
      }
    });

    it('full screen goes through the manager and the controller', () => {
      registry.registerContainer('a', hostEl());
      manager.open(Tab, { containerKey: 'a' });
      const states: unknown[] = [];
      manager.containerStateChanged.subscribe((st) => states.push(st));
      manager.expandContainer('a');
      expect(manager.isContainerExpanded('a')).toBe(true);
      expect(manager.getExpandedContainer()).toBe('a');
      expect(shell('a').classList).toContain('split-container--expanded');
      manager.restoreContainer('a');
      expect(states).toMatchObject([
        { key: 'a', open: true, expanded: true },
        { key: 'a', open: true, expanded: false },
      ]);
    });
  });
});
