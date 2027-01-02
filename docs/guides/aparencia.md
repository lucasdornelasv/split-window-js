# Aparência do Split Window

A [galeria de aparência](http://localhost:4200/#/aparencia) usa CSS da aplicação para os exemplos Dark, Azul, Ciano, Vermelho arredondado, Flat, Compacto e Alto contraste. A seção **Aparência e templates** do [Playground](playground.md) permite ajustar cada receita com o Container aberto e copiar o CSS e a configuração Angular.

## Estilo com CSS

Defina os padrões gerais no CSS da aplicação. Os padrões da biblioteca ficam em `:where(:root)` e as variáveis novas de cada parte recorrem à paleta anterior quando estão ausentes.

```css
/* Paleta da aplicação */
:root {
  --split-tab-active-indicator: #0e7490;
  --split-focus-ring: #0e7490;
}

/* Aparência dos Painéis de um Container */
[data-split-part='panel'][data-container-key='editor'] {
  --split-panel-radius: 16px;
  --split-toolbar-bg: #cffafe;
  --split-button-size: 32px;
}
```

### Catálogo de variáveis CSS

Os 23 padrões originais e os valores de fallback estão na [referência do pacote Angular](../../packages/angular/README.md#tema-css-custom-properties). O [catálogo de tokens](../../packages/angular/src/lib/appearance/split-appearance-tokens.ts) lista os nomes públicos usados pelo Playground.

| Parte                   | Exemplos de ajuste                                                                                                                                                                                                                                                           |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Superfície e conteúdo   | `--split-panel-bg`, `--split-panel-fg`, `--split-panel-border-width`, `--split-panel-radius`, `--split-panel-shadow`, `--split-body-radius`, `--split-dialog-radius`, `--split-content-bg`, `--split-content-padding`, `--split-empty-fg`, `--split-color-scheme`            |
| Barra e abas            | `--split-strip-bg`, `--split-strip-padding`, `--split-tabs-gap`, `--split-tab-radius`, `--split-tab-label-padding`, `--split-tab-font-size`, `--split-tab-fg`, `--split-tab-hover-fg`, `--split-tab-active-fg`, `--split-tab-indicator-width`                                |
| Toolbar, botões e alças | `--split-toolbar-bg`, `--split-toolbar-padding`, `--split-toolbar-gap`, `--split-button-size`, `--split-button-radius`, `--split-button-icon-size`, `--split-button-hover-bg`, `--split-button-disabled-opacity`, `--split-focus-ring-width`, `--split-gesture-handle-color` |
| Menu                    | `--split-menu-bg`, `--split-menu-radius`, `--split-menu-padding`, `--split-menu-shadow`, `--split-menu-item-hover-bg`                                                                                                                                                        |
| Arraste e backdrop      | `--split-drag-preview-bg`, `--split-drag-preview-radius`, `--split-drag-placeholder-opacity`, `--split-drop-zone-bg`, `--split-drop-zone-border-color`, `--split-backdrop-bg`, `--split-backdrop-color`, `--split-backdrop-color-opacity`, `--split-backdrop-filter`         |

Para seletores próprios, use `data-split-part` para identificar a parte e `data-container-key`, `data-panel-key`, `data-tab-id` ou `data-split-content-id` quando aplicáveis. Para camadas empilhadas, use as partes `body-host`, `dialog-layer` e `backdrop`. A zona de soltura identifica o Container dono em `data-split-owner-key`.

O toast expõe `toast-layer`, `toast-stack`, `toast-item` e `toast-close`. Defina `--split-toast-z-index` para a camada fixa e `--split-toast-gap` para o espaçamento entre os itens na pilha.

Posicionamento, tamanhos calculados e permissões continuam configurados nas APIs de layout e comportamento. Use as opções de `backdrop` para clique fora, bloqueio e blur. Consulte a [referência de animação CSS](../../packages/css-animation/README.md) para duração, delay e easing do motor CSS.

## Escopos Angular

Use `provideSplitWindows({ appearance })` para padrões globais e `splitAppearance` junto de `splitContainer` para um Container. Use `splitAppearanceFor` com `'application'`, `{ containerKey }`, `{ panelKey }` ou `{ tabId }` quando a diretiva não estiver no host do Container. Isso também cobre os Containers do `body`.

A aparência usa a ordem aplicação, Container, Painel e Aba. O escopo mais específico prevalece para cada variável, ação ou template que configurar. Classes são combinadas. Uma configuração por chave do Painel ou por ID de Aba acompanha sua identidade ao mover, e as regras herdadas passam a vir do destino. A diretiva retira sua inscrição ao sair da árvore. Para uso programático, injete `SplitAppearanceRegistry` e use `set(alvo, config)` ou `register(alvo, config)`, que devolve uma função de limpeza.

O shell aplica as variáveis a si próprio, e a engine leva a aparência aos elementos que monta em outro ramo do DOM. Para alterações dinâmicas de escopo, use a configuração de aparência. A herança de CSS do host também é considerada quando a engine cria ou move uma superfície flutuante.

## Templates Angular

Importe `SplitAppearanceDirective`, `SplitPanelTemplateDirective`, `SplitTabTemplateDirective` e `SplitAppearanceActionDirective` junto de `SplitContainerDirective`, conforme os slots usados.

```html
<div splitContainer="editor" [splitAppearance]="{ actions: { expand: false } }">
  <ng-template splitTabTemplate="label" let-label="label">
    <strong>{{ label }}</strong>
  </ng-template>
  <ng-template splitTabTemplate="closeIcon">
    <span aria-hidden="true">−</span>
  </ng-template>
  <ng-template splitPanelTemplate="closeAllButton" let-action="action" let-panel="panel">
    <button [splitAppearanceAction]="action" class="meu-botao">Limpar {{ panel?.key }}</button>
  </ng-template>
</div>
```

| Diretiva             | Slots                                                                                                                                                                       |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `splitPanelTemplate` | `toolbarStart`, `toolbarEnd`, `expandIcon`, `expandButton`, `closeAllIcon`, `closeAllButton`, `menuIcon`, `menuButton`, `gestureIcon`, `gestureButton`, `empty`, `dropZone` |
| `splitTabTemplate`   | `label`, `closeIcon`, `closeButton`, `moveIcon`, `moveButton`, `preview`                                                                                                    |

Os templates de Painel recebem `container` e `panel`. Os templates de Aba também recebem `tab` e `label`. Uma zona de soltura pode ainda não ter um Painel, e um Content apresentado sem abas pode não ter uma ref de Aba. Slots associados a um controle recebem `action`.

Use `splitAppearanceAction` em um botão nativo para manter o nome acessível, o estado e o acionamento padrão. O shell continua gerenciando a ativação da Aba, o foco, o teclado e a ligação com o conteúdo. Use o slot `label` para conteúdo visual, como texto, ícones e badges, e os slots de ação para controles interativos.

Para ocultar um controle, use `actions` com `expand`, `closeAll`, `menu`, `gesture`, `closeTab` ou `move`. Essa opção controla a apresentação. As permissões de fechar e mover continuam definidas pelas opções e pelos guards do manager. `closeAll` solicita o fechamento das abas do Painel atual pelas regras existentes.
