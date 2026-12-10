# Modos e animação

Todo container tem um **layout**, que diz como ele ocupa espaço:

| Layout    | Containers custom (diretiva / `registerContainer`)                                                                                                             | Containers do body                                                                                                  |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `inline`  | **Padrão.** O painel preenche o host, como sempre foi.                                                                                                         | Inválido (`SplitInvalidOptionError`).                                                                               |
| `push`    | O host ocupa espaço no fluxo e fica com tamanho 0 enquanto o container está fechado. Ao abrir, cresce até `size` (ou o tamanho natural) e empurra os vizinhos. | Soma `size` ao padding do `pushTarget` (padrão: `document.body`) e define `--split-body-offset-<lado>` no `<html>`. |
| `overlay` | O host vira uma âncora sem tamanho, e o painel flutua sobre o conteúdo encostado na borda `side` do host.                                                      | **Padrão.** Painel `fixed` na borda da janela.                                                                      |
| `dialog`  | Painel flutuante na viewport ou dentro do pai do host.                                                                                                         | Painel flutuante na viewport ou no `body`.                                                                          |

`side` (`left`, `right`, `top`, `bottom`) é a borda em que o painel encosta. No body ele vem da chave (`body-right`…); nos containers custom o padrão é `'right'`. `size` é a largura (left/right) ou a altura (top/bottom).

Um **modo** junta o layout com classes, animação e ganchos. Ele pode ser informado de cinco formas:

```ts
// 1. layout pronto
{ mode: 'push', side: 'left', size: '320px' }

// 2. global, registrado por nome
provideSplitWindows({
  modes: { drawer: { extends: 'overlay', size: '300px', panelClass: 'drawer', animation: 'slide' } },
});
{ mode: 'drawer' }

// 3. objeto local, inclusive sobre outro modo
{ mode: { extends: 'drawer', side: 'left', hostClass: 'menu', onShown: (ctx) => {} } }

// 4. classe que estende um modo pronto (criada com DI, pode usar inject())
class CompactPushMode extends PushSplitContainerMode {
  override settings() { return { size: '240px', panelClass: 'compact' }; }
}
{ mode: CompactPushMode }

// 5. função, resolvida ao registrar ou reconfigurar o container
{ mode: (ctx) => (ctx.kind === 'body' ? 'push' : 'overlay') }
```

As classes de todas as camadas se somam. As propriedades de `position` podem ser sobrescritas individualmente, e a animação segue as regras de composição por fase descritas abaixo.

As classes de modo e o registro de modos fazem parte de `@split-window/core`. O Angular continua exportando as classes e fornece a injeção de dependências. `provideSplitWindows({ modes })` chama `registry.registerMode()` antes de configurar os Containers do body. Use o mesmo método para registrar modos em runtime.

```ts
registry.registerMode(
  'dialogo-amplo',
  { extends: 'dialog', size: '80vw' },
  { name: 'Diálogo amplo' },
);
registry.registerContainer('detalhes', host, { mode: 'dialogo-amplo' });
```

`registry.getModeName('dialogo-amplo')` retorna o nome de exibição. Se ele for omitido, retorna a chave. Registrar novamente uma chave customizada substitui sua definição para registros e reconfigurações posteriores de Containers. As chaves `inline`, `push`, `overlay` e `dialog` são reservadas.

## Modos disponíveis no Painel

O menu de três pontos muda o modo de apresentação do Painel. A chave do Container, a chave do Painel e as instâncias dos Contents são preservadas. Cada opção pode ser um modo registrado pelo nome ou uma definição local com `key`, `name` e `mode`.

```ts
registry.useBodyContainers({
  right: {
    mode: 'push',
    allowedModes: [
      'dialogo-amplo',
      { key: 'lateral', name: 'Sobre a página', mode: { extends: 'overlay', size: '30rem' } },
    ],
  },
});
```

O menu inclui **Padrão do Container**. `manager.setPanelMode(panelKey, modeKey)` escolhe uma opção por código. Passe `null` para voltar ao padrão. As regras de abas e empilhamento continuam vindo do Container.

## Gestos nas bordas

`gestures.dismiss: true` ativa a alça de recolhimento para `push`, `overlay` e diálogos ancorados em uma borda. O arraste acompanha o dedo ou o mouse. Ao soltar, o Painel recolhe com a animação de saída configurada ou volta à posição quando o gesto é curto ou um Content recusa o fechamento. As setas do teclado também operam a alça.

```ts
registry.useBodyContainers({
  bottom: {
    mode: 'overlay',
    size: '55vh',
    gestures: { dismiss: true, snapPoints: ['25vh', '55vh', '85vh'] },
    animation: { show: 'slide', hide: 'slide' },
  },
});
```

O botão **Abrir painel inferior** na tela Modos e animação permite experimentar os gestos por toque ou com o mouse. Os pontos de parada são opcionais e aceitam pixels, `vw`, `vh` e porcentagens da área de referência. Em um Painel com pontos de parada, o arraste muda o tamanho antes de iniciar o recolhimento. `gestures: false` desativa uma configuração herdada.

## Padrões de comportamento por modo

As opções seguem esta ordem de precedência, da menor para a maior: `containerDefaults`, padrões por tipo (`custom` ou `body`), modo, opções do container. Para o body, `useBodyContainers().defaults` e as opções do lado são as opções locais, com prioridade para o lado.

Um modo definido por objeto pode declarar `maxTabs`, `onFull`, `onReject`, `closeWhenEmpty`, `label`, `closedDropZone`, `expand` e `backdrop`. Modos definidos por classe retornam os mesmos padrões em `settings()`. `closedDropZoneAnchor` vale para containers custom.

## Dialog

Use `mode: 'dialog'`, estenda `DialogSplitContainerMode` ou registre um modo nomeado. No exemplo da tela **Modos e animação**, os dois containers usam `dialogo-demo`. Cada botão tenta abrir duas abas. O diálogo central herda `maxTabs: 1` e mantém a primeira aba. A segunda é recusada e recebe uma referência com `rejected: true` por causa de `onReject: 'cancel'`. O diálogo ancorado sobrescreve `maxTabs` para manter as duas.

```ts
import { provideSplitWindows, type SplitContainerOptions } from '@split-window/angular';

provideSplitWindows({
  modes: {
    'dialogo-demo': {
      extends: 'dialog',
      maxTabs: 1,
      onReject: 'cancel',
      size: '24rem',
      animation: { show: 'scale', hide: 'fade', attention: 'pulse' },
    },
  },
});

const dialogViewport: SplitContainerOptions = { mode: 'dialogo-demo' };
const dialogParent: SplitContainerOptions = {
  mode: 'dialogo-demo',
  maxTabs: 2,
  backdrop: { viewport: false, blockOutsideClick: false },
  position: {
    viewport: false,
    horizontal: 'right',
    vertical: 'bottom',
    margin: { right: 16, bottom: '1rem' },
  },
};
```

No template, passe `dialogViewport` e `dialogParent` no input `splitContainerOptions` dos respectivos hosts.

O diálogo começa centralizado na viewport (`position.viewport: true`). Use `position.viewport: false` para posicioná-lo dentro do pai do host. As opções `horizontal` (`left`, `center`, `right`) e `vertical` (`top`, `center`, `bottom`) são independentes, permitindo combinar bordas e cantos. A margem aceita pixels, valores CSS ou um objeto por borda. `size` define a largura e `position.height` pode fixar a altura. Caso contrário, a altura é determinada pelo conteúdo até o limite do espaço disponível.

O diálogo usa o `label` do container como nome acessível, com a chave como fallback. Esse mesmo `label` identifica a zona de soltura nos demais modos. O `title` informado em `open()` é o título da aba.

O diálogo tem um backdrop por padrão. O foco fica contido no diálogo quando o backdrop global bloqueia cliques. O diálogo fecha ao ficar vazio por padrão. `Escape` solicita o fechamento da aba ativa se ela for fechável e respeita `canClose`. É possível atualizar o posicionamento com o painel aberto substituindo as opções locais com `registry.updateContainerOptions(key, options)` ou alterando o input `splitContainerOptions`. No body, atualize o lado com `useBodyContainers()`.

No [playground](playground.md), selecione `dialog` ou `dialogo-demo` para experimentar as opções e ver o código gerado. Para reposicionar um diálogo aberto pelo formulário, desative o backdrop ou seu bloqueio de cliques antes de abrir.

## Backdrop

`backdrop` é uma opção do modo e do container. `false` o desativa, `true` usa os padrões e um objeto permite sobrescrever cada opção. O diálogo tem backdrop por padrão. Os demais layouts exibem o backdrop quando habilitado.

| Opção                 | Comportamento                                                                                                                                                                      |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `visible`             | Exibe o fundo. Padrão `true` quando habilitado.                                                                                                                                    |
| `color`               | Cor CSS do backdrop. Aceita valores como `#123456` e `var(--dialog-tint, #000)`.                                                                                                   |
| `opacity`             | Opacidade da camada de cor, de `0` a `1`. Com `0`, a camada fica transparente e o desfoque continua ativo.                                                                         |
| `blur`                | Desfoca a área atrás do backdrop visível. `true` usa `4px`. Um número define o raio em pixels. `false` ou `0` desativa o efeito e `false` é o padrão.                              |
| `viewport`            | `true` cobre a janela. `false` cobre o pai do host. Se omitido, o diálogo usa a mesma referência de `position`, containers do body cobrem a janela e os custom usam o pai do host. |
| `blockOutsideClick`   | Impede que o clique chegue ao conteúdo atrás do backdrop. Padrão `true`, mesmo com `visible: false`.                                                                               |
| `closeOnOutsideClick` | Solicita o fechamento do container respeitando `closable` e `canClose`. Padrão `false`. Com `blockOutsideClick: false`, o clique também chega ao conteúdo atrás.                   |

`manager.backdropClick` emite a chave e o evento original quando um clique é interceptado. Se o painel continuar aberto e `animation.attention` estiver configurada, o motor pode animar o painel. O backdrop visível usa fade com a duração e o delay da entrada ou da saída. Com as animações desativadas, a visibilidade muda imediatamente.

Ao definir `color` ou `opacity`, os valores CSS usados para o outro campo são `--split-backdrop-color` (preto por padrão) e `--split-backdrop-color-opacity` (`0.32` por padrão). Se os dois campos estiverem ausentes, o fundo usa `--split-backdrop-bg`. Para backdrops globais, defina as variáveis da cor em `:root` ou em uma classe aplicada ao próprio backdrop.

Use `backdrop: { opacity: 0, blur: 8 }` para deixar apenas o desfoque. O fade de entrada e saída afeta todo o backdrop durante a transição. O conteúdo do Painel fica nítido.

## Animação

A animação passa pela engine (`BaseSplitWindowEngine`, no core). Cada transição de abrir/fechar recebe um **motor de animação**, que ganha os elementos, os frames de início e fim (`from`/`to`: retângulo do shell, tamanho do host, valor do push) e avisa a lib com `started()`, `progress()` e o fim da `Promise`.

Os motores ficam em pacotes próprios e são registrados por nome:

```ts
import { CssSplitAnimationEngine } from '@split-window/css-animation';
import { KeyframesSplitAnimationEngine } from '@split-window/keyframes-animation';

provideSplitWindows({
  animationEngines: {
    css: new CssSplitAnimationEngine(),
    keyframes: () => new KeyframesSplitAnimationEngine(),
  },
  containerDefaults: { animation: true }, // global: anima todos com o primeiro motor (css)
});

{ animation: true }                                // primeiro motor registrado
{ animation: { engine: 'keyframes', preset: 'fade', duration: 250 } } // por nome
{ animation: { engine: 'none' } }                  // noop
{ animation: new KeyframesSplitAnimationEngine() } // instância
{ animation: MinhaEngine }                         // classe (criada num contexto de injeção)
{ animation: (ctx) => ctx.elements.shell.animate(...).finished } // função
```

- Cada entrada de `animationEngines` (e de `provideSplitAnimationEngines`) é o próprio motor ou uma factory que o devolve. A factory roda uma vez, num contexto de injeção, quando o registro é criado, então pode usar `inject()`: `pop: () => new PopEngine(inject(POP_CONFIG))`.
- O registro é o `SplitAnimationEngineRegistry` do core, fornecido pela injeção de dependências com a factory `splitAnimationEngineRegistryFactory`. Para registrar depois, em qualquer momento: `inject(SplitAnimationEngineRegistry).register('pop', new PopEngine())`. O motor é resolvido a cada transição, então o registro vale a partir da próxima abertura ou fechamento, inclusive para containers já montados. Para personalizar o registro, forneça o seu provider partindo da factory padrão:

  ```ts
  {
    provide: SplitAnimationEngineRegistry,
    useFactory: () => {
      const registry = splitAnimationEngineRegistryFactory();
      registry.register('pop', new PopEngine());
      return registry;
    },
  }
  ```

- Uma classe usada direto em `animation.engine` (ou em `animation`) é criada num contexto de injeção, então também pode usar `inject()`.
- Sem motor escolhido, vale o **primeiro registrado**. O `NoopSplitAnimationEngine` só é usado quando nenhum motor foi registrado ou quando `'none'` é escolhido. Mesmo sem mover nada, ele passa por `started()` e `progress(1)` de forma síncrona, e os eventos de `containerTransitions` saem do mesmo jeito.
- Com `prefers-reduced-motion: reduce`, o motor é trocado pelo noop (desligue com `respectReducedMotion: false`).
- O padrão é sem animação; `animation: true` (no container ou em `containerDefaults`) liga.

### Abertura, fechamento e atenção

As opções no topo de `animation` servem de padrão para as fases. `show`, `hide` e `attention` podem sobrescrever as opções de abertura, fechamento e atenção, respectivamente. O `preset` do topo vale para abertura e fechamento.

A fase opcional `attention` usa o mesmo motor. O preset padrão é `pulse`. Nos presets prontos, `duration` cobre a ida e a volta e `delay` vale uma vez antes de começar. O easing padrão é `easeInOut`, aplicado entre os quadros. A atenção anima somente o painel. O backdrop continua visível e cliques fora deixam a transição em curso terminar.

```ts
animation: {
  duration: 250,
  show: 'fade', // abre com fade
  hide: { preset: 'slide', origin: 'bottom', distance: 40 }, // sai descendo 40px
  attention: { preset: 'slide', origin: 'left', distance: 32 }, // vai 32 px à esquerda e volta
}
```

- Na mesma camada, `show`/`hide` vencem as opções do topo. Entre camadas (`containerDefaults` < modo < container), uma opção do topo de uma camada mais alta também substitui a mesma opção de fase de uma camada mais baixa: `animation: 'slide'` no container vence `containerDefaults.animation: { hide: 'fade' }`.
- O motor recebe em `ctx.options` as opções já resolvidas da fase (`ctx.phase`).

### Presets

| Preset     | Efeito                                                                                    | Opções               |
| ---------- | ----------------------------------------------------------------------------------------- | -------------------- |
| `slide`    | entra vindo de `origin` e sai na direção dele                                             | `origin`, `distance` |
| `scale`    | vai de `scale` ao tamanho natural na abertura e volta no fechamento, ancorado em `origin` | `scale`, `origin`    |
| `fade`     | só a opacidade                                                                            |                      |
| `collapse` | cortina a partir da borda escolhida                                                       | `origin`             |
| `pulse`    | cresce ligeiramente e volta ao tamanho original                                           | `origin`             |
| `none`     | nada se mexe naquela fase                                                                 |                      |

- Padrão por layout: `slide` no overlay e no push do body, `collapse` no push custom e `fade` no inline.
- `collapse` é uma cortina: o painel não se move, fica no lugar final e vai aparecendo a partir da borda do lado do conteúdo (num container à direita, da esquerda para a direita do painel, até a borda da janela). No fechamento, o inverso.
  - **overlay** e **inline**: só a revelação (`clip-path` no shell), por cima do conteúdo.
  - **push do body**: o padding da página cresce e a revelação anda no mesmo ritmo (mesma duração, easing e delay), então a parte que aparece é sempre o espaço que a página cedeu.
  - **push custom**: na abertura e no fechamento, a cortina segue a borda do host. O host cresce de 0 até o `size` e um `transform` mantém o painel parado no lugar final enquanto o host o revela.
  - **atenção**: a cortina cobre parte do painel e volta, com o layout aberto.
  - O descriptor do core calcula os quadros e os dois motores os executam.
- `origin` define a direção de `slide` e a borda de `collapse`. O padrão para esses presets é o lado do Container, inclusive quando se escolhe `center`. Em `scale` e `pulse`, define a âncora, com `center` por padrão.
- `distance` (`slide`): número em px ou comprimento CSS; porcentagem é do tamanho do painel. Padrão: `'100%'` (sai por inteiro).
- `scale` (`scale`): menor que 1, o painel cresce até o tamanho final; maior que 1, ele encolhe até ele. Padrão: `0.9`.
- Só `slide` e `collapse` animam os tamanhos do layout (o host custom em `push` e o padding da página no push do body). Com `fade` e `scale`, ao abrir a página já encolhe no início, e ao fechar ela só volta ao tamanho normal depois do fim da animação. Cada fase segue o seu preset: abrir com `fade` e fechar com `slide` anima o padding só no fechamento.

### Animações compartilhadas entre motores

Registre um `AnimationDescriptor` em `provideSplitWindows({ animations })`. Cada fase recebe o contexto do Painel e devolve quadros para `shell`, `host` ou `pushTarget`. O descriptor pode ser usado tanto com CSS quanto com Keyframes.

```ts
const slideComGiro: AnimationDescriptor<HTMLElement> = {
  attention: ({ options }) => {
    const distance =
      typeof options.distance === 'number' ? `${options.distance}px` : options.distance;
    const rest = 'translateX(0px) rotate(0deg)';
    return [
      {
        target: 'shell',
        frames: [
          { offset: 0, transform: rest },
          { offset: 0.5, transform: `translateX(${distance}) rotate(360deg)` },
          { offset: 1, transform: rest },
        ],
      },
    ];
  },
};

provideSplitWindows({
  animations: { 'slide-com-giro': slideComGiro },
  animationEngines: {
    css: new CssSplitAnimationEngine(),
    keyframes: new KeyframesSplitAnimationEngine(),
  },
  bodyContainers: {
    right: true,
    default: 'right',
    dialog: {
      animation: {
        engine: 'css',
        attention: { preset: 'slide-com-giro', distance: 48, duration: 800 },
      },
    },
  },
});
```

Abra um Content em `body-dialog` e clique no backdrop para disparar a atenção. Troque `engine` para `'keyframes'` para reproduzir o mesmo movimento com Web Animations. O playground inclui **slide-com-giro** na fase `attention`.

O CSS gera regras `@keyframes` a partir do plano. Keyframes passa os quadros para `element.animate()`. Cada execução tem seu próprio `AnimationPlayer`. Uma fase omitida termina imediatamente. Nas fases de abertura e saída, o core acrescenta o fade do backdrop com o timing da fase. Use `animateLayout: true` no descriptor para acompanhar as mudanças de tamanho do layout `push`.

Também é possível registrar um descriptor em runtime com `SplitAnimationDescriptorRegistry.register(name, descriptor)`. Para integrar outro motor, estenda `SplitAnimationEngine` e implemente `play(plan)`. O plano fornece elementos, quadros e timing. O player oferece `finished`, `cancel()` e `dispose()`, chamados pelo ciclo do Painel.

### Presets específicos de um motor (`addPreset`)

Use `addPreset()` quando a definição depende do motor, como uma folha CSS com seletores próprios. Os presets locais também podem ser escolhidos em `preset`, `show`, `hide` e `attention`. `addPreset(nome, preset)` devolve o próprio motor, para encadear, e os mesmos presets também podem ir no construtor (`{ presets: { pop: ... } }`). Os nomes dos prontos são reservados, e um nome que o motor não conhece gera um erro na transição, que termina sem animação.

```ts
provideSplitWindows({
  animationEngines: {
    css: new CssSplitAnimationEngine().addPreset('pop', {
      variables: { '--pop-scale': '0.92' }, // no shell durante a transição (ou (ctx) => ({ ... }))
      styles: `
        [data-split-animation='pop']:is(.split-showing, .split-hiding) {
          transition-property: opacity, transform;
          transition-duration: var(--split-animation-duration);
          transition-timing-function: var(--split-animation-easing);
        }
        [data-split-animation='pop'].split-hiding {
          transition-timing-function: var(--split-animation-easing-hide);
        }
        [data-split-animation='pop']:is(.split-enter-from, .split-hiding) {
          opacity: 0;
          transform: scale(var(--pop-scale));
        }`,
    }),
    keyframes: new KeyframesSplitAnimationEngine().addPreset('pop', {
      show: [{ opacity: 0, transform: 'scale(0.92)' }, { opacity: 1, transform: 'none' }],
      // sem hide: o show tocado ao contrário
    }),
  },
});

{ animation: { preset: 'pop', duration: 300 } }
{ animation: { engine: 'keyframes', show: 'pop', hide: 'slide' } }
```

| Opção     | CSS                                                                       | Keyframes                                                                         |
| --------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| visual    | `styles`: CSS injetado uma vez por documento, no primeiro uso             | `show`/`hide`: keyframes ou função do contexto (um vale pelo outro, ao contrário) |
| variáveis | `variables`: variáveis CSS no shell, fixas ou função do contexto          | (nas funções de keyframes)                                                        |
| tamanhos  | `sizes: true`: anima o host em `push` e o padding da página, como `slide` | `sizes: true`, ou keyframes próprios em `host` e `push`                           |

- Sem `sizes`, o preset próprio se comporta como `fade` e `scale` em relação ao layout: o espaço abre de uma vez no início da abertura e volta no fim do fechamento.
- No CSS, o shell recebe `data-split-animation="<nome>"` e as classes de estado (`split-enter-from`, `split-showing`, `split-show`, `split-hiding`), e o motor espera o `transitionend` das regras do preset. Duração, easing e delay das opções chegam pelas variáveis `--split-animation-*`.
- No keyframes, duração, easing e delay das opções valem para os keyframes do preset.

### Easing

O `easing` é uma descrição que cada motor traduz para o que ele toca. Funções prontas, cada uma com as suas configurações:

```ts
import {
  SPLIT_EASINGS,
  cubicBezier,
  customEasing,
  linear,
  spring,
  steps,
} from '@split-window/angular';

{
  easing: cubicBezier([0.2, 0, 0, 1]);
} // CSS: cubic-bezier(0.2, 0, 0, 1)
{
  easing: SPLIT_EASINGS.easeOut;
} // linear, ease, easeIn, easeOut, easeInOut, decelerate, accelerate
{
  easing: spring({ stiffness: 200, damping: 12 });
} // mola com quique; CSS: linear(...) amostrado
{
  easing: steps(4, 'jump-end');
} // CSS: steps(4, jump-end)
{
  easing: linear([0, [0.8, 0.5], 1]);
} // CSS: linear(0, 0.8 50%, 1)
{
  easing: customEasing((t) => t * t);
} // qualquer curva; CSS: linear(...) amostrado
{
  easing: 'ease-in-out';
} // texto CSS, usado como está
```

- `spring()` toca na `duration` configurada: a curva é o movimento da mola até parar, escalado para a duração. Padrões: `stiffness: 170`, `damping: 26` (sem quique), `mass: 1`, `velocity: 0`.
- Os motores CSS e keyframes traduzem com `easingToCss(easing)`. Um motor que calcula os quadros sozinho usa `toEasingFunction(easing)`, que devolve `(progresso) => valor`.
- Um tipo próprio (`{ type: 'elastic', ... }`) é aceito na validação; o motor traduz sobrescrevendo `translateEasing(easing, ctx)` (CSS e keyframes). Sem tradução, a transição relata o erro.
- Sem `easing`, a abertura desacelera (`SPLIT_DEFAULT_EASING` = `SPLIT_EASINGS.decelerate`) e o fechamento acelera (`SPLIT_DEFAULT_HIDE_EASING` = `SPLIT_EASINGS.accelerate`). Assim o painel só some de vez no fim da duração, junto com o que vem depois (a página voltando ao tamanho no `push`).
- `duration`, `easing` e `delay` valem para todos os motores. O motor CSS também lê `--split-animation-duration`, `--split-animation-easing` (abertura), `--split-animation-easing-hide` (fechamento) e `--split-animation-delay`.

### Motor CSS (`@split-window/css-animation`)

No estilo do `ngbRunTransition`: adiciona `split-enter-from` → `split-showing` → `split-show` ao abrir e `split-hiding` ao fechar, no shell e no backdrop, e espera o `transitionend`/`animationend` (com timeout pela duração computada). Sem duração, termina na hora. Os presets são injetados uma vez no `<head>`, como a primeira folha de estilo, para que o CSS da app vença. Cada fase marca o shell com o seu preset (`data-split-animation`) e grava `--split-slide`, `--split-scale` e `--split-transform-origin`. Para um visual próprio, use `panelClass` e escreva regras para as classes de estado, ou estenda a classe (`classesFor`, `prepare`, `flipTargets`, `waitFor`, `finish`, `duration`, `easing`, `translateEasing`, `animatesSizes`).

### Motor de keyframes (`@split-window/keyframes-animation`)

Usa a Web Animations API. Os keyframes vêm do construtor (`show`, `hide`, `attention`, `host`, `push`; arrays ou funções que recebem o contexto) ou do preset da fase. Estenda e sobrescreva `keyframes`, `shellKeyframes`, `timing`, `translateEasing` ou `animatesSizes`.

## Fechamento com `closeWhenEmpty`

Com duas abas, fechar uma faz ela sumir na hora. Ao fechar a **última**, o container começa a sair primeiro: a aba continua na tela (a barra fica congelada e o shell recebe `inert`), e só é destruída quando a animação termina. `closed`/`dismissed` são imediatos; `hidden` espera o fim. Se uma aba for aberta durante a saída, a saída é cancelada e a aba fechada é destruída na hora.

## Eventos

```ts
manager.containerTransitions.subscribe(({ key, phase, state, progress }) => ...);
// phase: 'show' | 'hide' | 'attention'; state: 'start' | 'running' | 'done' | 'cancelled'
```

## Engine e Manager customizados

O provider aceita subclasses da engine e do Manager.

```ts
@Injectable()
class MinhaEngine extends AngularSplitEngine {
  protected override enter(container: ContainerState<HTMLElement>) {
    super.enter(container);
    // ...
  }
}

@Injectable()
class MeuManager extends SplitWindowManager {}

provideSplitWindows({ engine: MinhaEngine, manager: MeuManager });
```

## Regras

- `inline` no body lança `SplitInvalidOptionError`, e nomes de modo desconhecidos lançam no registro do container. Nomes de motor não: o motor pode ser registrado depois. Se o nome ainda não existir na hora da transição, o erro vai para o console e a transição usa o noop.
- O host de um container `push`/`overlay` é estilizado (tamanho 0, `flex: 0 0 auto`, `position: relative` se estático) assim que o Manager existe. Os estilos são desfeitos ao desregistrar.
- No `push` do body, layouts com filhos em `height: 100vh` não encolhem com o padding: aponte `pushTarget` para o shell da app ou use `var(--split-body-offset-right)` nos elementos `fixed`.
- Tela cheia funciona em qualquer layout: os estilos inline da expansão prevalecem e são removidos ao restaurar.

## Links

- Tela de demonstração: [`#/modos`](http://localhost:4200/#/modos)
- Fonte: [apps/demo-angular/src/app/pages/modes.page.ts](../../apps/demo-angular/src/app/pages/modes.page.ts)
