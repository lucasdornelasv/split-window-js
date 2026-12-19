import { ChangeDetectionStrategy, Component } from '@angular/core';
import { PanelExampleComponent, type PanelExample } from '../shared/panel-example.component';
import { ThemeGalleryComponent } from '../shared/theme-gallery.component';

const examples: readonly PanelExample[] = [
  {
    id: 'cor-e-opacidade',
    title: 'Cor do tema com opacidade própria',
    description: 'A cor usa uma variável CSS. A opacidade só controla a camada de cor.',
    options: {
      mode: 'dialog',
      position: { viewport: false },
      backdrop: { color: 'var(--demo-accent)', opacity: 0.32, blur: 3 },
    },
    actions: [{ label: 'Abrir com cor e blur' }],
  },
  {
    id: 'blur-sem-escurecimento',
    title: 'Blur sem escurecimento',
    description: 'Com opacidade zero, o conteúdo atrás do Painel fica desfocado sem receber cor.',
    preset: 'dialogo-blur',
    options: { mode: 'dialog', position: { viewport: false }, backdrop: { opacity: 0, blur: 8 } },
    actions: [{ label: 'Abrir só com blur' }],
  },
  {
    id: 'clique-atravessa-backdrop',
    title: 'Fechar ao clicar fora sem bloquear a página',
    description: 'Clique na área de conteúdo ao redor do diálogo para solicitar o fechamento.',
    options: {
      mode: 'dialog',
      position: { viewport: false },
      backdrop: { blockOutsideClick: false, closeOnOutsideClick: true },
    },
    actions: [{ label: 'Abrir diálogo' }],
  },
  {
    id: 'travar-rolagem',
    title: 'Travar o ancestral rolável',
    description:
      'A área de demonstração fica travada enquanto o Painel está aberto. A página continua rolável.',
    options: {
      mode: 'dialog',
      position: { viewport: false },
      backdrop: false,
      scrollLock: 'parent',
    },
    actions: [{ label: 'Abrir e travar a rolagem' }],
    scrollable: true,
  },
  {
    id: 'gesto-lateral',
    title: 'Recolher um Painel lateral por gesto',
    description: 'Abra o Painel e arraste a alça para o lado direito para recolher.',
    options: {
      mode: 'overlay',
      side: 'right',
      size: '260px',
      closeWhenEmpty: true,
      tabs: { enabled: false },
      gestures: { dismiss: true, snapPoints: ['180px', '260px'] },
      animation: 'slide',
    },
    actions: [{ label: 'Abrir Painel lateral' }],
  },
];

@Component({
  imports: [PanelExampleComponent, ThemeGalleryComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Aparência, backdrop e gestos</h1>
    <demo-theme-gallery />
    <h2>Backdrop e gestos</h2>
    <p>Compare os efeitos visuais, o comportamento do clique fora e as interações nas bordas.</p>
    @for (example of examples; track example.id) {
      <demo-panel-example [example]="example" />
    }
  `,
})
export default class AppearancePage {
  readonly examples = examples;
}
