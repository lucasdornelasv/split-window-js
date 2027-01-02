# Playground

A seção **Aparência e templates** aplica receitas ou variáveis por aplicação, Container, Painel ou Aba. Abra um Content no Container selecionado para editar os escopos de Painel e Aba. Troque ícones ou botões, adicione um badge e copie o CSS ou os templates Angular. **Restaurar aparência** limpa apenas o escopo selecionado. Veja o [catálogo e os contratos de aparência](aparencia.md).

O playground monta, numa tela só, qualquer combinação de containers e de opções. Ele tem nove containers de exemplo:

- três da página: `esquerdo`, `direito` e `inferior`, em hosts ao lado e abaixo de um "conteúdo da página", para experimentar `push`, `overlay` e `dialog`;
- os seis do body: `body-left`, `body-right`, `body-top`, `body-bottom`, `body-dialog` e `body-toast`.

Escolha um **Cenário inicial** para carregar uma configuração, como diálogo com blur, push lateral, pilha de toasts ou Painel inferior com gestos. Os links **Editar no Playground** do catálogo preenchem esse seletor. Use **Configuração livre** para começar do padrão.

A barra de ações fica acima da área de demonstração. Abra **Código** junto da demonstração para inspecionar ou copiar a configuração. O editor agrupa os ajustes por Container, posição, Painéis e abas, animação, backdrop e abertura.

Cada container pode ser ativado ou desativado, escolhido como padrão e editado individualmente. As mudanças valem na hora:

- os containers do body são reconfigurados com `useBodyContainers()`, e as abas abertas neles continuam;
- os containers da página são atualizados com `updateContainerOptions()`, que preserva as abas abertas. Desativar um container o desregistra e encerra suas abas;
- o padrão é aplicado com `setDefaultContainer()`. "Automático" volta ao padrão automático, o primeiro container configurado, e a tela mostra o padrão em vigor.

As opções de abertura valem para o próximo `open()`. A tela mostra o código equivalente, pronto para copiar, com só as opções diferentes do padrão da biblioteca. Os erros (`SplitInvalidOptionError`, `SplitContainerFullError`...) aparecem na própria página.

As opções globais do `provideSplitWindows()` (`labels`, `bodySize`, `containerDefaults`, `animationEngines`, `modes`...) só valem na inicialização. Por isso o código mostra a configuração do app de demonstração, que registra os motores `css` e `keyframes` e o modo `drawer`. O gerador importa as fábricas usadas em cada fase. Ao selecionar `dialogo-demo` num container ativo, o código também inclui a definição desse modo.

## Exemplo

Com os valores iniciais (`esquerdo`, `body-right` e `body-dialog` ativos), o código gerado é:

```ts
import { provideSplitWindows } from '@split-window/angular';
import { CssSplitAnimationEngine } from '@split-window/css-animation';
import { KeyframesSplitAnimationEngine } from '@split-window/keyframes-animation';
import { slideAnim } from '@split-window/core/animations/slide';

// app.config.ts of the demo (global options are set at startup)
provideSplitWindows({
  bodyContainers: true,
  animationEngines: {
    css: new CssSplitAnimationEngine(),
    keyframes: new KeyframesSplitAnimationEngine(),
  },
  modes: {
    drawer: {
      extends: 'overlay',
      size: '300px',
      panelClass: 'demo-drawer',
      animation: slideAnim({ show: { duration: 260 }, hide: { duration: 260 } }),
    },
  },
});

// body containers (sides not given are disabled)
registry.useBodyContainers({
  right: true,
  dialog: true,
});

// containers of the page
registry.registerContainer('esquerdo', hostEsquerdo, {
  label: 'Esquerdo',
  side: 'left',
});

// no explicit default: the first configured container is the default

const ref = manager.open(NoteTabComponent);
```

Ativando `body-left` em `push` e como padrão, e abrindo com título e confirmação, a parte do body e da abertura muda para:

```ts
registry.useBodyContainers({
  left: {
    mode: 'push',
    size: '300px',
  },
  right: true,
});

// ...

registry.setDefaultContainer('body-left');

const ref = manager.open(NoteTabComponent, {
  title: 'Pedido',
  canClose: () => confirm('Fechar esta aba?'),
});
```

Ligando a animação do `body-right` com o motor `css`, 300 ms nas duas fases, abertura com `fade` e `spring()`, e fechamento com `slide` descendo 40px, o código do body fica assim (com o import dos easings no topo):

```ts
import { provideSplitWindows, spring } from '@split-window/angular';
import { fadeOnShowAnim } from '@split-window/core/animations/fade';
import { slideAnim, slideOnHideAnim } from '@split-window/core/animations/slide';

// ...

registry.useBodyContainers({
  right: {
    animation: {
      show: fadeOnShowAnim({
        duration: 300,
        easing: spring(),
      }),
      hide: slideOnHideAnim({
        duration: 300,
        origin: 'bottom',
        distance: 40,
      }),
    },
    animationEngine: 'css',
  },
  dialog: true,
});
```

## Diálogo com posição editável

1. Selecione `dialogo-demo` no campo **mode** do container `esquerdo`. Deixe **maxTabs** em branco para herdar o limite de uma aba do modo, ou informe outro limite.
2. Selecione **Desativado** em **backdrop** e abra uma aba com o **containerKey** em `esquerdo`.
3. Desmarque **position.viewport**, selecione `right` em **position.horizontal** e `bottom` em **position.vertical**. O painel muda de posição e a aba continua aberta.
4. Experimente a margem CSS `1rem 24px`. O código gerado inclui os ajustes escolhidos.

Para testar atenção, habilite **animation** e **animation.attention**, selecione **Configurar** em **backdrop** e mantenha o bloqueio de clique fora. O clique no fundo deixa o painel aberto e executa o preset de atenção. Para ver o movimento de ida e volta, escolha `slide`, `origin: left` e `distance: 32`.

Em **backdrop**, selecione **Configurar** para ajustar a cor, a opacidade e o raio do desfoque. A cor aceita uma variável CSS, como `var(--split-tab-active-indicator)`. Digite `0` em **Opacidade da cor** e ative o desfoque para ver o fundo sem escurecimento.

Para testar `scrollLock: 'parent'` em um Container da página, selecione **Ancestral rolável** e abra o Painel. A área de demonstração fica com a rolagem bloqueada enquanto o Painel estiver aberto.

## Configuração de painéis

Habilite `stack.enabled` em um Container e use `stack.max` para limitar o número de Painéis. Para abrir primeiro no Painel novo e só depois tentar reaproveitar os existentes, selecione `openPreference: 'painel'` e deixe `openMode` em `auto`. A opção `tabs.showWhenMultiple` mostra a barra a partir do segundo Content por Painel.

O campo `name` define como o destino aparece no menu de três pontos. O menu transfere o Painel com seus Contents para o Container selecionado.

## Campos

| Grupo      | Campo                                                               | Opção                                                                        |
| ---------- | ------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Containers | Ativo                                                               | `useBodyContainers({ <lado>: ... })` ou `registerContainer(key, …)`          |
| Containers | Padrão                                                              | `setDefaultContainer(key)`, ou automático                                    |
| Opções     | label                                                               | `label`                                                                      |
| Opções     | mode                                                                | `inline` (só página), `push`, `overlay`, `dialog`, `drawer` e `dialogo-demo` |
| Dialog     | position.viewport, horizontal, vertical                             | `position.viewport` (marcado para a viewport) e os dois eixos de alinhamento |
| Dialog     | position.margin, position.height                                    | Margem CSS e altura                                                          |
| Opções     | side                                                                | `side` (só página; no body vem da chave)                                     |
| Opções     | size                                                                | `size`                                                                       |
| Opções     | maxTabs, onFull, onReject                                           | `maxTabs`, `onFull`, `onReject` (estratégias pré-definidas)                  |
| Opções     | closeWhenEmpty                                                      | `closeWhenEmpty` (padrão `true` no body e em `dialog`)                       |
| Opções     | animation, animationEngine                                          | `animation` com as fases e `animationEngine` com a escolha do motor          |
| Opções     | animation.show / animation.hide: preset, duration, delay            | Uma chamada de fábrica por fase (`show` e `hide`)                            |
| Opções     | easing (por fase)                                                   | `SPLIT_EASINGS.*`, `spring()`, `cubicBezier([...])`                          |
| Opções     | origin, distance (slide), scale (scale)                             | `origin`, `distance` e os fatores `from`/`to` de `scale`                     |
| Opções     | panelClass                                                          | `panelClass` (ex.: `demo-drawer`)                                            |
| Opções     | backdrop, visible, viewport, blockOutsideClick, closeOnOutsideClick | `backdrop` (todos os modos)                                                  |
| Opções     | expand, expand.maxWidth, expand.margin, expand.align                | `expand: false` ou `{ maxWidth, margin, align }`                             |
| Opções     | closedDropZone.width / height                                       | `closedDropZone`                                                             |
| Abertura   | containerKey                                                        | `containerKey` (vazio: o padrão)                                             |
| Abertura   | title, groupKey                                                     | `title`, `groupKey`                                                          |
| Abertura   | inputs.text                                                         | `inputs: { text }` do `NoteTabComponent`                                     |
| Abertura   | activate, closable                                                  | `activate`, `closable`                                                       |
| Abertura   | canClose com confirm() / canMove só no container de origem          | `canClose`, `canMove`                                                        |
| Ações      | open(), Abrir 3, dismissAll(), Restaurar padrões                    | `manager.open()`, `manager.dismissAll()`                                     |

## Regras

- O estado e as funções que geram as opções e o código ficam em [playground.model.ts](../../apps/demo-angular/src/app/pages/playground.model.ts): `containerOptions(key, config)`, `bodyConfig(state)`, `openOptions(state)` e `playgroundCode(state)`.
- `mode: 'inline'` fica desabilitado nos containers do body, que não aceitam esse layout.
- Desativar o container padrão faz o padrão voltar ao automático.
- O campo `preset` traz os prontos e o `pop`, descriptor próprio do demo que roda nos dois motores.
- Cada fase tem o seu bloco (`animation.show`, `animation.hide` e `animation.attention`). O playground mostra `origin` para `slide`, `scale`, `pulse`, `collapse` e `pop`, inclusive quando o modo fornece o preset. Em `push` da página, `collapse` usa a borda do host por padrão. `distance` aparece apenas para `slide` e `scale` apenas para `scale`. Pontos inválidos em `cubicBezier([...])` mostram o `SplitInvalidOptionError` de `<preset>.<fase>.easing`.
- `expand.maxWidth` aceita só dígitos (vira número em px) ou texto em `px`, `vw`, `vh` ou `%`. Outro valor mostra o `SplitInvalidOptionError`. Se o container já estiver registrado, ele mantém a configuração anterior.
- Com `maxTabs` e `onReject: 'throw'`, abrir além do limite mostra o `SplitContainerFullError`. Com `'cancel'`, a tela avisa que a aba foi cancelada (`ref.rejected`).
- As funções `onFull`/`onReject` customizadas não estão no playground; veja o guia [Limite de abas](limite-de-abas.md).
- Sair da tela desregistra os containers da página e volta os do body à configuração do app (`body-right` como padrão).

## Links

- Tela de demonstração: [`#/playground`](http://localhost:4200/#/playground)
- Fonte: [playground.page.ts](../../apps/demo-angular/src/app/pages/playground.page.ts) e [playground.model.ts](../../apps/demo-angular/src/app/pages/playground.model.ts)
