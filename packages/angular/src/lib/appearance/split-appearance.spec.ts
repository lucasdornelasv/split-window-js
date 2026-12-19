import { Component, getDebugNode, signal, type DebugElement } from '@angular/core';
import { CdkDragPreview } from '@angular/cdk/drag-drop';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
  provideSplitWindows,
  SplitAppearanceActionDirective,
  SplitAppearanceDirective,
  SplitAppearanceRegistry,
  SplitContainerDirective,
  SplitPanelTemplateDirective,
  SplitTabTemplateDirective,
  SplitWindowManager,
} from '../../public-api';

@Component({ selector: 'split-appearance-test-content', template: '<input />' })
class TestContent {}

@Component({
  imports: [
    SplitContainerDirective,
    SplitAppearanceDirective,
    SplitPanelTemplateDirective,
    SplitTabTemplateDirective,
    SplitAppearanceActionDirective,
  ],
  template: `
    <div splitContainer="origem" [splitAppearance]="origin()">
      <ng-template splitTabTemplate="label" let-tab="tab" let-container="container">
        {{ container?.key }}: {{ tab?.label }}
      </ng-template>
      <ng-template splitPanelTemplate="closeAllButton" let-action="action" let-panel="panel">
        <button [splitAppearanceAction]="action" data-custom-close>Fechar {{ panel?.key }}</button>
      </ng-template>
      <ng-template splitPanelTemplate="gestureButton" let-action="action">
        <button [splitAppearanceAction]="action" data-custom-gesture>Arrastar</button>
      </ng-template>
      <ng-template splitTabTemplate="preview" let-label="label">{{ label }}</ng-template>
    </div>
    <div splitContainer="destino" [splitAppearance]="destination"></div>
  `,
})
class TestHost {
  readonly origin = signal({ variables: { '--split-bg': '#123456' }, actions: { expand: false } });
  readonly destination = { variables: { '--split-bg': '#456789' } };
}

describe('Aparência Angular', () => {
  it('resolve os escopos por propriedade e restaura a configuração ao remover um override', async () => {
    TestBed.configureTestingModule({
      providers: [provideSplitWindows({ appearance: { variables: { '--split-bg': 'navy' } } })],
    });
    const registry = TestBed.inject(SplitAppearanceRegistry);
    registry.set(
      { containerKey: 'editor' },
      { variables: { '--split-bg': 'teal', '--split-fg': 'white' } },
    );
    registry.set({ panelKey: 'panel' }, { variables: { '--split-bg': 'purple' } });
    const remove = registry.register(
      { tabId: 'tab' },
      {
        variables: { '--split-bg': 'maroon' },
        actions: { closeTab: false },
      },
    );
    expect(registry.resolve('editor', 'panel', 'tab').variables).toEqual({
      '--split-bg': 'maroon',
      '--split-fg': 'white',
    });
    expect(registry.resolve('editor', 'panel', 'tab').actions?.closeTab).toBe(false);
    remove();
    expect(registry.resolve('editor', 'panel', 'tab').variables?.['--split-bg']).toBe('purple');
    expect(registry.resolve('outro').variables?.['--split-bg']).toBe('navy');
  });

  it('mantém configuração e instância da aba ao mover e atualiza seus contextos', async () => {
    TestBed.configureTestingModule({ providers: [provideSplitWindows()] });
    const fixture = TestBed.createComponent(TestHost);
    fixture.detectChanges();
    await fixture.whenStable();
    const manager = TestBed.inject(SplitWindowManager);
    const appearance = TestBed.inject(SplitAppearanceRegistry);
    const tab = manager.open(TestContent, { containerKey: 'origem', title: 'Aba' });
    const destination = manager.open(TestContent, { containerKey: 'destino', title: 'Outra' });
    appearance.set({ tabId: tab.id }, { variables: { '--split-tab-radius': '12px' } });
    fixture.detectChanges();
    await fixture.whenStable();

    const shell = document.querySelector<HTMLElement>(
      'split-container[data-container-key="origem"]',
    )!;
    expect(shell.style.getPropertyValue('--split-bg')).toBe('#123456');
    expect(shell.querySelector('[role="tab"]')?.textContent?.trim()).toBe('origem: Aba');
    expect(shell.querySelector('.split-expand-button')).toBeNull();
    expect(shell.querySelector('[data-custom-close]')?.textContent?.trim()).toContain(tab.panelKey);
    const originalInput = shell.querySelector('input');

    expect(tab.moveTo(destination.panelKey!)).toBe(true);
    fixture.detectChanges();
    await fixture.whenStable();
    const target = document.querySelector<HTMLElement>(
      'split-container[data-container-key="destino"]',
    )!;
    expect(target.style.getPropertyValue('--split-bg')).toBe('#456789');
    const moved = target.querySelector<HTMLElement>(`[data-tab-id="${tab.id}"]`)!;
    expect(moved.style.getPropertyValue('--split-tab-radius')).toBe('12px');
    expect(moved.querySelector('[role="tab"]')?.textContent?.trim()).toBe('Aba');
    expect(target.querySelector(`#${tab.id}-panel input`)).toBe(originalInput);
  });

  it('fecha pelo botão customizado respeitando o guard e o nome acessível', async () => {
    TestBed.configureTestingModule({ providers: [provideSplitWindows()] });
    const fixture = TestBed.createComponent(TestHost);
    fixture.detectChanges();
    await fixture.whenStable();
    const manager = TestBed.inject(SplitWindowManager);
    const guard = vi.fn(() => false);
    const tab = manager.open(TestContent, { containerKey: 'origem', canClose: guard });
    fixture.detectChanges();
    await fixture.whenStable();
    const button = document.querySelector<HTMLButtonElement>('[data-custom-close]')!;
    expect(button.getAttribute('aria-label')).toBe('Fechar todas as abas');
    button.click();
    await fixture.whenStable();
    expect(guard).toHaveBeenCalledOnce();
    expect(tab.isOpen).toBe(true);
  });

  it('aplica o escopo do painel ao diálogo e ao backdrop do viewport', async () => {
    TestBed.configureTestingModule({ providers: [provideSplitWindows()] });
    const fixture = TestBed.createComponent(TestHost);
    fixture.detectChanges();
    await fixture.whenStable();
    const manager = TestBed.inject(SplitWindowManager);
    const appearance = TestBed.inject(SplitAppearanceRegistry);
    manager.registry.updateContainerOptions('origem', { mode: 'dialog', backdrop: true });
    const tab = manager.open(TestContent, { containerKey: 'origem' });
    appearance.set(
      { panelKey: tab.panelKey! },
      {
        variables: { '--split-bg': '#202838', '--split-backdrop-bg': 'rgb(15 23 42 / 45%)' },
      },
    );
    fixture.detectChanges();
    await fixture.whenStable();
    const shell = document.querySelector<HTMLElement>('split-container[role="dialog"]')!;
    const backdrop = document.querySelector<HTMLElement>('[data-split-part="backdrop"]')!;
    expect(shell.style.getPropertyValue('--split-bg')).toBe('#202838');
    expect(backdrop.style.getPropertyValue('--split-backdrop-bg')).toBe('rgb(15 23 42 / 45%)');
    expect(backdrop.dataset['containerKey']).toBe('origem');
    expect(backdrop.dataset['panelKey']).toBe(tab.panelKey);
  });

  it('preserva o gesto no botão fornecido pela aplicação e o preview sem barra de abas', async () => {
    TestBed.configureTestingModule({ providers: [provideSplitWindows()] });
    const fixture = TestBed.createComponent(TestHost);
    fixture.detectChanges();
    await fixture.whenStable();
    const manager = TestBed.inject(SplitWindowManager);
    manager.registry.updateContainerOptions('origem', {
      mode: 'overlay',
      size: '260px',
      tabs: { enabled: false },
      gestures: { dismiss: true },
    });
    const tab = manager.open(TestContent, { containerKey: 'origem' });
    fixture.detectChanges();
    await fixture.whenStable();
    const shell = document.querySelector<HTMLElement>(
      'split-container[data-container-key="origem"]',
    )!;
    const gesture = shell.querySelector<HTMLButtonElement>('[data-custom-gesture]')!;
    expect(gesture.style.touchAction).toBe('none');
    expect(gesture.dataset['gestureAxis']).toBe('width');
    // The shell is created dynamically and is attached outside the test host's view.
    expect(manager.getContainerView(tab.panelKey!)?.showTabs).toBe(false);
    expect(
      (getDebugNode(shell) as DebugElement).queryAllNodes(By.directive(CdkDragPreview)),
    ).toHaveLength(1);
  });
});
