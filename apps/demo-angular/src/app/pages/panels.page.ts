import { ChangeDetectionStrategy, Component } from '@angular/core';
import { PanelExampleComponent, type PanelExample } from '../shared/panel-example.component';
import { Code } from '../shared/example-code';

const openModes: PanelExample = {
  id: 'modo-de-abertura',
  title: 'Abrir como aba ou como Painel',
  description:
    'Com a preferência por Painel, auto tenta abrir um novo até atingir o limite. Tab usa um Painel existente. Painel exige um novo.',
  preset: 'pilha',
  options: {
    stack: { enabled: true, max: 2, onReject: 'cancel' },
    tabs: { enabled: true, max: 2, showWhenMultiple: true, onReject: 'cancel' },
    openPreference: 'painel',
    closeWhenEmpty: true,
  },
  actions: [
    { label: 'Abrir no modo auto', options: { openMode: 'auto' } },
    { label: 'Abrir como aba', options: { openMode: 'tab' } },
    { label: 'Abrir em novo Painel', options: { openMode: 'painel' } },
  ],
};

const sizes: PanelExample = {
  id: 'tamanhos-de-painel',
  title: 'Tamanho padrão, preset e tamanho personalizado',
  description:
    'O preset compacto é o padrão. Abra outro Content no mesmo Painel para que o tamanho solicitado passe a valer nele.',
  options: {
    mode: 'overlay',
    closeWhenEmpty: true,
    panel: {
      defaultSize: 'compacto',
      sizes: { compacto: { width: 220 }, amplo: { width: 360 } },
    },
  },
  actions: [
    { label: 'Abrir com o padrão' },
    { label: 'Abrir com o preset amplo', options: { panel: { size: 'amplo' } } },
    { label: 'Abrir com 280 px', options: { panel: { size: { width: 280 } } } },
  ],
};

const admission: PanelExample = {
  id: 'admissao-de-paineis',
  title: 'Decidir se a aba ou o Painel pode abrir',
  description:
    'Abra um Painel primeiro. Depois experimente o título bloqueado como aba e tente criar outro Painel.',
  options: {
    stack: { enabled: true, canOpen: ({ panels }) => panels.length === 0, onReject: 'cancel' },
    tabs: {
      enabled: true,
      canOpen: ({ incoming }) => incoming.title !== 'Bloqueado',
      onReject: 'cancel',
    },
    closeWhenEmpty: true,
  },
  actions: [
    { label: 'Abrir um Painel', options: { openMode: 'painel' } },
    { label: 'Abrir aba permitida', options: { openMode: 'tab', title: 'Permitido' } },
    { label: 'Tentar aba bloqueada', options: { openMode: 'tab', title: 'Bloqueado' } },
  ],
};
admission.codeOptions = {
  ...admission.options,
  stack: { ...admission.options.stack, canOpen: new Code('({ panels }) => panels.length === 0') },
  tabs: {
    ...admission.options.tabs,
    canOpen: new Code("({ incoming }) => incoming.title !== 'Bloqueado'"),
  },
};

@Component({
  imports: [PanelExampleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Painéis</h1>
    <p>Experimente a abertura, o tamanho e as regras de admissão de um Painel.</p>
    @for (example of examples; track example.id) {
      <demo-panel-example [example]="example" />
    }
  `,
})
export default class PanelsPage {
  readonly examples = [openModes, sizes, admission];
}
