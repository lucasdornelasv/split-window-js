# Modos e animação

Todo container tem um **layout**, que diz como ele ocupa espaço:

| Layout    | Containers custom (diretiva / `registerContainer`)                                                                                                             | Containers do body                                                                                                  |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `inline`  | **Padrão.** O painel preenche o host, como sempre foi.                                                                                                         | Inválido (`SplitInvalidOptionError`).                                                                               |
| `push`    | O host ocupa espaço no fluxo e fica com tamanho 0 enquanto o container está fechado. Ao abrir, cresce até `size` (ou o tamanho natural) e empurra os vizinhos. | Soma `size` ao padding do `pushTarget` (padrão: `document.body`) e define `--split-body-offset-<lado>` no `<html>`. |
| `overlay` | O host vira uma âncora sem tamanho, e o painel flutua sobre o conteúdo encostado na borda `side` do host.                                                      | **Padrão.** Painel `fixed` na borda da janela.                                                                      |
| `dialog`  | Painel flutuante na viewport ou dentro do pai do host.                                                                                                         | Painel flutuante na viewport ou no `body`.                                                                          |
| `toast`   | Disponível via `body-toast`.                                                                                                                                   | Pilha de Painéis independentes em uma posição da viewport. Veja [Toast](containers-do-body.md#toast).               |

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

`registry.getModeName('dialogo-amplo')` retorna o nome de exibição. Se ele for omitido, retorna a chave. Registrar novamente uma chave customizada substitui sua definição para registros e reconfigurações posteriores de Containers. As chaves `inline`, `push`, `overlay`, `dialog` e `toast` são reservadas.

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
import { slideAnim } from '@split-window/core/animations/slide';

registry.useBodyContainers({
  bottom: {
    mode: 'overlay',
    size: '55vh',
    gestures: { dismiss: true, snapPoints: ['25vh', '55vh', '85vh'] },
    animation: slideAnim(),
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
import { scaleOnShowAnim } from '@split-window/core/animations/scale';
import { fadeOnHideAnim } from '@split-window/core/animations/fade';
import { pulseOnAttentionAnim } from '@split-window/core/animations/pulse';

provideSplitWindows({
  modes: {
    'dialogo-demo': {
      extends: 'dialog',
      maxTabs: 1,
      onReject: 'cancel',
      size: '24rem',
      animation: {
        show: scaleOnShowAnim(),
        hide: fadeOnHideAnim(),
        attention: pulseOnAttentionAnim(),
      },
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

Cliques em elementos sobrepostos ao backdrop, como menus e modais externos, chegam normalmente a esses elementos.

Com o foco dentro do painel, `closeOnEscape: true` permite dispensar o conteúdo ativo com Esc. O padrão é `true` no layout `dialog` e `false` nos demais. O fechamento respeita `closable` e `canClose`.

`manager.backdropClick` emite a chave e o evento original quando um clique é interceptado. Se o painel continuar aberto e `animation.attention` estiver configurada, o motor pode animar o painel. O backdrop visível usa fade com a duração e o delay da entrada ou da saída. Com as animações desativadas, a visibilidade muda imediatamente.

Ao definir `color` ou `opacity`, os valores CSS usados para o outro campo são `--split-backdrop-color` (preto por padrão) e `--split-backdrop-color-opacity` (`0.32` por padrão). Se os dois campos estiverem ausentes, o fundo usa `--split-backdrop-bg`. Para backdrops globais, defina as variáveis da cor em `:root` ou em uma classe aplicada ao próprio backdrop.

Use `backdrop: { opacity: 0, blur: 8 }` para deixar apenas o desfoque. O fade de entrada e saída afeta todo o backdrop durante a transição. O conteúdo do Painel fica nítido.

## Animação

A configuração separa o que anima (`animation`) de como o movimento é executado (`animationEngine`). O Core resolve cada fase com as medidas do Painel e entrega ao motor os elementos, os quadros e o timing.

### Registro opcional de presets e motores

```ts
import { provideSplitWindows } from '@split-window/angular';
import { withPresets } from '@split-window/core/animations/presets';
import { slideAnim } from '@split-window/core/animations/slide';
import { fadeAnim } from '@split-window/core/animations/fade';
import { CssSplitAnimationEngine } from '@split-window/css-animation';
import { KeyframesSplitAnimationEngine } from '@split-window/keyframes-animation';

provideSplitWindows({
  animationEngines: {
    css: new CssSplitAnimationEngine(),
    keyframes: () => new KeyframesSplitAnimationEngine(),
  },
  animations: {
    ...withPresets({ pulse: { attention: { peakScale: 1.08, count: 3, duration: 900 } } }),
    slideCustom: slideAnim({
      show: { distance: '2rem', duration: 300 },
      hide: { distance: '2rem', duration: 180 },
    }),
    fadeCustom: fadeAnim({ show: { from: 0.2, duration: 250 } }),
  },
  containerDefaults: { animation: 'fadeCustom' },
});

registry.registerContainer('right', host, {
  mode: 'overlay',
  animation: 'slideCustom',
  animationEngine: 'keyframes',
});
```

O registro de animações começa vazio. `withPresets()` carrega o catálogo de presets e devolve um mapa pronto para `animations`. Cada chave do mapa pode receber sua própria configuração em `withPresets({ ... })`. Importe apenas o subcaminho do preset se precisar de um subconjunto, por exemplo `@split-window/core/animations/slide`.

### Outras animações de painel

Cada preset também oferece as três fases configuráveis. Use o nome da tabela em `withPresets()` ou importe a função de conjunto ou de fase no subcaminho indicado. As opções de tempo, easing e movimento reduzido são as mesmas dos outros presets.

| Preset           | Subcaminho em `@split-window/core/animations/` | Controles                                                                                                                          |
| ---------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `tilt`           | `tilt`                                         | Eixo X, Y ou Z, origem, ângulos de início, pico e retorno, e quantidade de balanços na atenção.                                    |
| `flip`           | `flip`                                         | Eixo X ou Y, perspectiva em pixels, origem, ângulos e balanços na atenção.                                                         |
| `iris`           | `iris`                                         | Centro da máscara e raios inicial, final e de retorno. Use números em pixels ou comprimentos CSS para os raios.                    |
| `blurFade`       | `blur-fade`                                    | Desfoque em pixels e opacidade no início, no fim e no retorno da atenção.                                                          |
| `lift`           | `lift`                                         | Elevação em pixels, desfoque e cor da sombra.                                                                                      |
| `stretch`        | `stretch`                                      | Eixo X ou Y, origem e fatores de escala inicial, final e de retorno.                                                               |
| `outlinePulse`   | `outline-pulse`                                | Cor, espessura e afastamento do contorno. O conteúdo fica no lugar.                                                                |
| `highlightSweep` | `highlight-sweep`                              | Cor, largura da faixa, direção e posições inicial e final. A faixa usa o fundo do painel durante a animação, por trás do conteúdo. |

As opções de retorno são usadas na atenção. Ao finalizar uma fase, o motor remove os estilos temporários. Se o painel tiver um `background-image` próprio, o `highlightSweep` o substitui apenas enquanto a faixa passa.

### Shake, Slide Fade e Scale Fade

Os três presets incluem `show`, `hide` e `attention` por padrão. Configure cada fase separadamente ou passe `false` para desativá-la. Todos aceitam `duration`, `delay`, `easing`, `respectReducedMotion`, `fromOpacity` e `toOpacity`. A preferência por movimento reduzido é respeitada por padrão.

| Preset      | Opções específicas                                                                                                                                                                                                                                                                                                     |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `shake`     | `level` é o primeiro deslocamento em pixels (padrão 8). `direction` pode ser `horizontal`, `vertical`, `left`, `right`, `top` ou `bottom`. Os lados também definem o sentido inicial. `count` controla o número de oscilações e `damping` determina a redução da amplitude, de 0 a 1.                                  |
| `slideFade` | `origin` e `distance` controlam a direção e o deslocamento. A entrada e a saída usam 16 px por padrão e a atenção usa 8 px. `animateLayout` controla a animação do espaço ocupado. Na saída, `continueGesture` controla se o efeito usa as coordenadas do gesto. Na atenção, `returnOpacity` ajusta a opacidade final. |
| `scaleFade` | `origin`, `fromScale` e `toScale` controlam a escala e sua origem. Na atenção, `returnScale` e `returnOpacity` ajustam os valores ao fim do efeito.                                                                                                                                                                    |

```ts
import { spring } from '@split-window/core';
import { slideFadeOnShowAnim } from '@split-window/core/animations/slide-fade';
import { scaleFadeOnHideAnim } from '@split-window/core/animations/scale-fade';
import { shakeOnAttentionAnim } from '@split-window/core/animations/shake';

const options = {
  animation: {
    show: slideFadeOnShowAnim({
      origin: 'bottom',
      distance: '1rem',
      duration: 280,
      easing: spring({ stiffness: 200, damping: 22 }),
    }),
    hide: scaleFadeOnHideAnim({ toScale: 0.96, duration: 160 }),
    attention: shakeOnAttentionAnim({ level: 12, direction: 'left', count: 3, duration: 380 }),
  },
};
```

Use `shakeAnim()`, `slideFadeAnim()` ou `scaleFadeAnim()` para configurar as três fases de um preset de uma vez. O Playground permite experimentar cada fase nos motores CSS e Keyframes.

`animationEngine` aceita o nome registrado, uma instância, uma classe ou uma função. Sem essa opção o primeiro motor registrado é utilizado. `animationEngine: 'none'` e a ausência de motores registrados usam o motor síncrono. As factories dos motores e as classes escolhidas diretamente recebem o contexto de injeção do Angular. É possível registrar novos motores e animações com `SplitAnimationEngineRegistry.register()` e `SplitAnimationDescriptorRegistry.register()`. O próximo uso já consulta o registro atualizado.

### Abertura, fechamento e atenção

Cada `AnimationDescriptor` descreve uma única fase (`show`, `hide` ou `attention`). As funções de fase, como `slideOnHideAnim()`, devolvem esse descriptor. As funções de grupo, como `slideAnim()`, devolvem um `AnimationPhasesDescriptor` com as fases. Um objeto de fases escrito diretamente permite combinar efeitos.

```ts
import { fadeOnShowAnim } from '@split-window/core/animations/fade';
import { slideOnHideAnim, slideOnAttentionAnim } from '@split-window/core/animations/slide';

registry.registerContainer('painel', host, {
  mode: 'dialog',
  animation: {
    show: fadeOnShowAnim({ duration: 220 }),
    hide: slideOnHideAnim({ origin: 'bottom', distance: 40, duration: 180 }),
    attention: slideOnAttentionAnim({ origin: 'left', distance: 32, duration: 320 }),
  },
});
```

Uma fase ausente termina imediatamente. As funções de grupo incluem `show` e `hide` por padrão e aceitam `false` para omitir cada uma. Para incluir atenção, passe `attention: true` ou as opções da fase. `animation` também aceita um descriptor de fase avulso ou `false` para desativar a animação herdada. O valor configurado no Container substitui toda a definição de animação herdada do modo e de `containerDefaults`.

Cada fase aceita `duration`, `delay`, `easing` e `respectReducedMotion`. A duração padrão é 200 ms. A redução de movimento solicitada pelo sistema é respeitada por padrão. O backdrop acompanha a duração e o delay da entrada e da saída do Painel. A atenção aplica o movimento apenas no Painel, com `easeInOut` por padrão.

| Módulo     | Opções da fase                                                                                                   |
| ---------- | ---------------------------------------------------------------------------------------------------------------- |
| `slide`    | `origin`, `distance`; `animateLayout` na entrada e na saída; `continueGesture` na saída.                         |
| `fade`     | Opacidades `from` e `to` (0–1); `returnTo` na atenção.                                                           |
| `scale`    | `origin`, fatores de escala `from` e `to`; `returnTo` na atenção.                                                |
| `collapse` | `origin`, frações visíveis `from` e `to` (0–1); `animateLayout` na entrada e na saída; `returnTo` na atenção.    |
| `pulse`    | `count` (1 a 100 pulsadas na duração total, padrão 1), `origin`, `fromScale`, `peakScale`, `peakAt` e `toScale`. |
| `none`     | Fases instantâneas. O grupo aceita `show`, `hide` e `attention` como booleanos.                                  |

O preset `explode` reconstrói o painel na entrada e o dispersa em 16 fragmentos por padrão na saída. Nas três fases, `rows` e `columns` definem a grade (1 a 100 por eixo, padrão 4). A partir de 400 fragmentos, um canvas desenha até 10.000 recortes de uma imagem do painel. Imagens externas, fontes e pseudoelementos podem aparecer diferentes durante a animação. Prefira grades menores para conteúdo complexo. Use `distance` em pixels e `rotation` em graus para fixar o deslocamento e a rotação. Ambos aceitam zero. Quando omitidos, os valores variam por fragmento. Em `attention`, os fragmentos se dispersam e voltam ao lugar sem fechar o painel. Cada fase dura 520 ms por padrão. Em `explodeOnAttentionAnim`, `count` define quantos ciclos completos cabem na duração total (1 a 100, padrão 1). Para ajustar os tempos, use o preset diretamente na configuração do Container.

```ts
import { explodeAnim } from '@split-window/core/animations/explode';

const animation = explodeAnim({
  show: { duration: 600 },
  hide: { duration: 420 },
  attention: { duration: 1600, count: 2, rows: 3, columns: 6, distance: 200, rotation: 360 },
});
```

Com menos de 400 fragmentos, os motores CSS e Keyframes criam cópias temporárias do painel. Para evitar duplicar mídia ou conteúdo incorporado, painéis com `video`, `audio`, `canvas`, `iframe`, `object` ou `embed` usam uma transição de opacidade.

`slide` e `collapse` usam o lado do Container por padrão e podem animar o tamanho do host e o padding do `push`. `scale` e `pulse` usam o centro como âncora padrão. Nas fases de atenção com ida e volta, `duration` cobre o movimento completo.

### Descriptors próprios

Defina `phase`, `timing` e `describe(context)`. A função recebe o contexto medido e devolve trilhas. Use `shell` para o Painel e, na entrada e na saída, `host` e `pushTarget` para o layout.

```ts
import { slideTransform, type AnimationDescriptor } from '@split-window/core';

const slideComGiro: AnimationDescriptor<'attention', HTMLElement> = {
  phase: 'attention',
  timing: { duration: 420 },
  describe: ({ side }) => [
    {
      target: 'shell',
      frames: [
        { transform: 'none' },
        { transform: slideTransform(side, 48) + ' rotate(360deg)' },
        { transform: 'none' },
      ],
    },
  ],
};

provideSplitWindows({ animations: { 'slide-com-giro': slideComGiro } });
registry.registerContainer('dialog', host, { mode: 'dialog', animation: 'slide-com-giro' });
```

Para integrar outro motor, estenda `SplitAnimationEngine` e implemente `play(plan)`. O plano fornece elementos, quadros e timing. O `AnimationPlayer` devolvido oferece `finished`, `cancel()` e `dispose()`, coordenados pelo ciclo do Painel.

### Presets locais de um motor

Use `addPreset()` quando o efeito depende do motor, como uma folha CSS com seletores próprios. Registre o motor com o preset e selecione o nome usando `animation: 'pop'` junto com `animationEngine: 'css'`. Os presets locais usam as opções e os hooks do próprio motor. Um descriptor registrado no Core com o mesmo nome tem prioridade.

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

Usa a Web Animations API para reproduzir as trilhas do descriptor. Os presets locais registrados no construtor ou por `addPreset()` aceitam arrays de quadros ou funções que recebem o contexto. Estenda a classe e sobrescreva `play`, `timing` ou `translateEasing` para personalizar a execução.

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
