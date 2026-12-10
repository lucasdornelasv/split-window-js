import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import {
  SplitContainerDirective,
  SplitWindowManager,
  type SplitContainerOptions,
} from '@split-window/angular';
import { DemoExampleComponent } from '../shared/demo-example.component';
import { NoteTabComponent } from '../shared/tabs';

const WINDOW_CODE = `<div splitContainer="janela"></div>

manager.open(NoteTabComponent, { containerKey: 'janela' });
manager.expandContainer('janela');
manager.restoreContainer('janela');`;
const BOUNDS_CODE = `<div id="area-referencia"></div>
<div splitContainer="area" [splitContainerOptions]="{
  expand: { bounds: '#area-referencia', maxWidth: 640, maxHeight: '80%', margin: 16, align: 'start' }
}"></div>`;
const DISABLED_CODE = `<div splitContainer="sem-expandir" [splitContainerOptions]="{ expand: false }"></div>`;
const TRANSFORMED_CODE = `<div style="transform: translateZ(0)">
  <div splitContainer="transformado"></div>
</div>

manager.open(NoteTabComponent, { containerKey: 'transformado' });
manager.expandContainer('transformado');`;

@Component({
  imports: [DemoExampleComponent, SplitContainerDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Tela cheia</h1>
    <p>
      O botão ⤢ expande o container sobre a página; Esc, o botão de novo ou
      <code>restoreContainer</code> restauram. Só um container fica expandido por vez, e enquanto
      isso o arraste só reordena dentro dele. O último container está dentro de um ancestral com
      <code>transform</code>: a engine detecta e usa uma camada no body.
    </p>
    <button type="button" class="demo-button" data-action="seed" (click)="seed()">
      Abrir abas em todas as seções
    </button>
    <demo-example name="fullscreen" heading="Expandir na janela" [code]="windowCode">
      <div class="demo-actions">
        <button type="button" class="demo-button primary" (click)="open('janela')">
          Abrir na janela
        </button>
        <button
          type="button"
          class="demo-button"
          data-action="expand-api"
          (click)="manager.expandContainer('janela')"
        >
          Expandir pela API
        </button>
      </div>
      <div class="demo-host" data-host="janela" splitContainer="janela"></div>
    </demo-example>
    <demo-example name="expandir-area" heading="Expandir dentro de uma área" [code]="boundsCode">
      <button type="button" class="demo-button primary" (click)="open('area')">
        Abrir com limites
      </button>
      <div id="area-referencia" class="reference" data-host="area-referencia">
        Área de referência
      </div>
      <div
        class="demo-host"
        data-host="area"
        splitContainer="area"
        [splitContainerOptions]="areaOptions"
      ></div>
    </demo-example>
    <demo-example
      name="sem-expandir"
      heading="Desativar o controle de expansão"
      [code]="disabledCode"
    >
      <button type="button" class="demo-button primary" (click)="open('sem-expandir')">
        Abrir sem expansão
      </button>
      <div
        class="demo-host"
        data-host="sem-expandir"
        splitContainer="sem-expandir"
        [splitContainerOptions]="{ expand: false }"
      ></div>
    </demo-example>
    <demo-example
      name="expandir-transformado"
      heading="Expandir sob um ancestral transformado"
      [code]="transformedCode"
    >
      <button type="button" class="demo-button primary" (click)="open('transformado')">
        Abrir no ancestral transformado
      </button>
      <div class="transformed">
        <div class="demo-host" data-host="transformado" splitContainer="transformado"></div>
      </div>
    </demo-example>
  `,
  styles: `
    .reference {
      height: 220px;
      margin-bottom: 12px;
      border: 2px dashed var(--demo-border);
      border-radius: 8px;
      display: flex;
      align-items: flex-end;
      padding: 8px;
      color: var(--demo-muted);
    }
    .transformed {
      transform: translateZ(0);
    }
  `,
})
export default class FullscreenPage {
  readonly manager = inject(SplitWindowManager);
  readonly windowCode = WINDOW_CODE;
  readonly boundsCode = BOUNDS_CODE;
  readonly disabledCode = DISABLED_CODE;
  readonly transformedCode = TRANSFORMED_CODE;
  readonly areaOptions: SplitContainerOptions = {
    expand: {
      bounds: '#area-referencia',
      maxWidth: 640,
      maxHeight: '80%',
      margin: 16,
      align: 'start',
    },
  };

  seed(): void {
    for (const key of ['janela', 'area', 'sem-expandir', 'transformado']) {
      this.open(key);
    }
  }
  open(key: string): void {
    this.manager.open(NoteTabComponent, { containerKey: key, title: key });
    this.manager.open(NoteTabComponent, { containerKey: key, title: key });
  }
}
