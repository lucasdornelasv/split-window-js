# Changelog

Os pacotes `@split-window/core`, `@split-window/css-animation`, `@split-window/keyframes-animation` e `@split-window/angular` saem juntos, com a mesma versão (semver em lockstep).

## 0.13.0 — 2027-01-02

- O modo `toast` registra `body-toast` com nove posições de viewport, pilha de Painéis independentes e acesso pelas referências existentes de Content.

## 0.12.0 — 2027-01-01

- Novos presets `shake`, `slideFade` e `scaleFade` com opções para as fases de entrada, saída e atenção. O Playground oferece os três nos motores CSS e Keyframes.
- Novos presets `tilt`, `flip`, `iris`, `blurFade`, `lift`, `stretch`, `outlinePulse` e `highlightSweep`, com configurações por fase no Playground e suporte aos motores CSS e Keyframes.

## 0.11.1 — 2026-12-31

- Componentes Angular de modais e drawers executam a inicialização antes da primeira atualização do template. Formulários preenchidos em `ngOnInit` ou em `effect` já aparecem preenchidos ao abrir.
- A alça de mover e o estado de arraste permanecem estáveis durante a animação de saída de modais e drawers.

## 0.11.0 — 2026-12-31

- Cliques em overlays acima do backdrop chegam ao alvo sem dispensar o Painel. O fechamento pelo backdrop continua disponível com ou sem bloqueio de cliques na página.
- A opção de Container `closeOnEscape` controla se Esc dispensa o conteúdo ativo quando o foco está dentro do Painel. O padrão continua habilitado no modo `dialog`.

## 0.10.1 — 2026-12-24

- O preset `explode` usa Canvas a partir de 400 fragmentos para evitar o custo de animar centenas de cópias do painel.

## 0.10.0 — 2026-12-19

- A biblioteca Angular expõe variáveis CSS de aparência para painel, toolbar, abas, botões, menu, conteúdo e arraste, e permite aplicá-las por aplicação, Container, Painel ou Aba.
- Diretivas de aparência permitem ocultar controles, trocar ícones e renderizar templates tipados de ações e abas, com integração às operações existentes do manager.
- A demo e o Playground incluem receitas de tema, exemplos de templates e código copiável.
- O preset de animação `explode` reconstrói o painel na entrada e o fragmenta na saída, com configuração por fase no Playground. O preset `pulse` permite configurar a quantidade de pulsadas por fase.

## 0.9.0 — 2026-12-10

- O core passa a publicar `SplitWindowManager` como o serviço de abertura, movimentação e fechamento. A classe Angular estende o Manager do core. A opção `manager` em `provideSplitWindows()` substitui `controller`.
- `open(content, options?)` e `create(content, options?)` recebem as opções do adaptador junto das opções comuns. O Angular mantém a tipagem da instância do componente e o evento `backdropClick`.
- O core aplica a precedência de `containerDefaults`, opções de modo e opções locais. Os lados do body preservam os presets de tamanho herdados. Modos alternativos usam a mesma resolução na validação e na troca do Painel.
- Os presets nativos usam descriptors no core. `provideSplitWindows({ animations })` registra animações compartilhadas pelos motores CSS e Keyframes. Cada execução tem um player para conclusão, cancelamento e limpeza.

## 0.8.0 — 2026-12-10

- Os modos de Container e o registro de modos passaram para o core. Use `provideSplitWindows({ modes })` na inicialização ou `registry.registerMode()` em runtime. O Angular continua exportando as classes de modo.
- O menu do Painel usa `allowedModes` para mudar sua apresentação no mesmo Container, preservando a chave do Painel e os Contents. `manager.movePanel()` continua disponível.
- `create()`, `ref.open()`, `ref.destroy()` e `persist` permitem inicializar um Content em memória, removê-lo do Painel ao fechar e reutilizar a mesma instância. `attached`, `detached` e `destroyed` expõem o vínculo com o Painel e a vida da instância.
- `ref.result` passou a ser um Observable por abertura. Use `subscribe()` ou `firstValueFrom()` para consumir o resultado. `asRequest()` continua completando sem valor no cancelamento.
- `panel.sizes`, `panel.defaultSize` e `panel.size` definem tamanhos por Painel. Os presets de `canMove` e as opções `canMoveContent` e `canMovePanel` controlam a movimentação.
- `gestures` habilita arraste, paradas de tamanho e recolhimento de Painéis de borda. A saída respeita os guards e usa a animação configurada.

## 0.7.0 — 2026-12-09

- Um Container pode montar vários Painéis com identidade própria e Contents preservados. `tabs`, `stack`, `openMode` e `openPreference` controlam a admissão e a apresentação.
- O menu do Painel permite transferi-lo entre Containers, usando `name` ou a chave para identificar os destinos. `useBodyContainers()` habilita `body-dialog` junto de `body-right`, que segue como padrão.
- Modos podem fornecer padrões como `tabs`, `stack`, `openPreference` e `closeWhenEmpty`. Cada Container pode sobrescrever esses valores. `maxTabs`, `onFull` e `onReject` continuam disponíveis como aliases das opções de abas.
- Novo modo `dialog`, centralizado na viewport por padrão, com ancoragem no pai via `position.viewport: false`, alinhamento e margens em `position`, e backdrop configurável. O diálogo reutiliza o `label` do container como nome acessível.
- `backdrop` disponível em todos os modos e containers, com alcance local ou global, aparência, bloqueio e fechamento por clique fora configuráveis. Clique interceptado é emitido em `manager.backdropClick`.
- `animation.attention` e preset `pulse` nos motores CSS e Keyframes. O backdrop usa fade sincronizado com a entrada e a saída. Os presets dos motores deixam de aceitar animações próprias para o backdrop.
- `updateContainerOptions()` e mudanças no input `splitContainerOptions` atualizam containers da página preservando as abas abertas.
- A tela **Modos e animação** e o playground demonstram o diálogo e a sobrescrita de padrões.

## 0.6.0 — 2026-11-22

### Mudanças que quebram compatibilidade

- Classes de implementação renomeadas para o padrão qualificador + nome da base:
  - motores: `SplitCssAnimationEngine` → `CssSplitAnimationEngine` (e `SplitCssAnimationEngineOptions` → `CssSplitAnimationEngineOptions`), `SplitKeyframesAnimationEngine` → `KeyframesSplitAnimationEngine`, `SplitFunctionAnimationEngine` → `FunctionSplitAnimationEngine` (como o `NoopSplitAnimationEngine`);
  - modos: `SplitInlineMode` → `InlineSplitContainerMode`, `SplitOverlayMode` → `OverlaySplitContainerMode`, `SplitPushMode` → `PushSplitContainerMode`, `SplitDefinedMode` → `DefinedSplitContainerMode`.
- O construtor do `KeyframesSplitAnimationEngine` não recebe mais `show`/`hide`/`host`/`push`/`backdrop` soltos (o tipo `SplitKeyframesConfig` saiu): eles vão num preset nomeado, `new KeyframesSplitAnimationEngine().addPreset('meu', { show, hide, ... })` ou `{ presets: { meu: { ... } } }`, escolhido com `preset: 'meu'`.

- `SPLIT_DEFAULT_EASING` e `defaultEasing(phase)` devolvem um objeto de easing (`SPLIT_EASINGS.decelerate`), não mais um texto CSS. Use `easingToCss(SPLIT_DEFAULT_EASING)` para o texto.
- `SplitAnimationSettings` (o `ctx.options` dos motores) traz as opções de uma fase e ganha `origin`, `distance` e `scale`; `easing` passa a ser `SplitEasingInput`. `SplitResolvedMode.animation` agora é `{ show, hide }`.
- O preset `slide` do motor de keyframes passa a mover por `origin`/`distance` (`translateX(100%)`...) em vez dos píxeis medidos nos frames; o resultado padrão é o mesmo.
- As opções de animação passam a ser validadas no registro (`animation.duration`, `animation.show.scale`...); `animation` em texto é o nome de um preset (vazio lança `SplitInvalidOptionError`).

### Novidades

- Animação separada por fase: `animation.show` (abertura) e `animation.hide` (fechamento) sobrescrevem as opções do topo, com um preset ou um objeto: `{ show: 'fade', hide: { preset: 'slide', origin: 'bottom' } }`.
- `origin` e `distance`: lado de onde o `slide` vem e para onde vai (padrão: o lado do container) e quanto ele anda (px ou comprimento CSS; padrão `'100%'`).
- Preset `scale`, com a opção `scale` (padrão `0.9`): abaixo de 1 o painel cresce até o tamanho final, acima de 1 encolhe até ele; `origin` ancora a escala numa borda ou no centro.
- Easing como descrição traduzida por cada motor: `cubicBezier([0.2, 0, 0, 1])`, `linear([...])`, `steps(n, posição)`, `spring({ stiffness, damping, mass, velocity })`, `customEasing(fn)` e `SPLIT_EASINGS` (`linear`, `ease`, `easeIn`, `easeOut`, `easeInOut`, `decelerate`, `accelerate`). `easingToCss` traduz para CSS e Web Animations (molas e funções viram `linear()` amostrado) e `toEasingFunction` devolve a curva como função. Os motores CSS e keyframes ganham `translateEasing(easing, ctx)` para tipos próprios.
- Core: `resolveAnimation`, `normalizeAnimationPhase`, `validateAnimation`, `slideTransform`, `scaleTransformOrigin`, `presetAnimatesSizes`, `SPLIT_ANIMATION_PRESETS`, `SPLIT_DEFAULT_ANIMATION_SCALE` e `SPLIT_DEFAULT_ANIMATION_DISTANCE` (todos reexportados pelo Angular, junto com os easings).
- Presets próprios nos dois motores, escolhidos por nome em `preset`, `show` e `hide` como os prontos, em qualquer camada: `addPreset(nome, preset)` (devolve o motor, para encadear) ou `presets` no construtor. No CSS, `CssSplitAnimationPreset` com `styles` (injetado uma vez por documento), `variables`, `backdrop` e `sizes`; no keyframes, `KeyframesSplitAnimationPreset` com `show`/`hide` (um vale pelo outro ao contrário), `host`, `push`, `backdrop` e `sizes`. `preset` passa a aceitar qualquer nome; os dos prontos são reservados, e um nome que o motor não conhece gera erro na transição. Novos `SplitBuiltInAnimationPreset` e `isBuiltInAnimationPreset` no core, e `injectPresetStyles`/`SPLIT_CSS_PRESET_STYLE_ATTRIBUTE` no CSS.
- Contrato dos motores de animação em `@split-window/core/testing` (`splitAnimationEngineScenarios` e `SplitAnimationEngineDriver`): os mesmos cenários para todo motor. Os motores CSS e keyframes rodam o contrato inteiro, e um motor próprio pode rodar também.
- Playground: opções de `show` e `hide` por container (preset, duração, delay, easing, origin, distance, scale), com o código gerado juntando no topo o que é igual nas duas fases.

### Correções

- Preset `collapse` passa a ser uma cortina em todos os layouts: o painel fica parado no lugar final e é revelado a partir da borda do lado do conteúdo. Antes, no push do body o painel aparecia inteiro na hora (só a página se mexia), no overlay e no inline nada se mexia, e no push custom o painel parecia deslizar junto com o host. Agora a revelação anda no mesmo ritmo do padding da página (push do body) ou do host (push custom). Novo `collapseReveal(ctx)` no core, usado pelos motores CSS e keyframes.
- Preset `fade` no `push`: os motores CSS e keyframes não animam mais o tamanho do host nem o padding da página com `fade` (só com `slide` e `collapse`). Ao abrir, o conteúdo encolhe na hora e o painel aparece com fade; ao fechar, o conteúdo volta ao tamanho normal só depois do fim do fade. Novo método protegido `animatesSizes(ctx)` nos dois motores.
- Easing padrão por fase: a abertura continua desacelerando (`SPLIT_DEFAULT_EASING`) e o fechamento passa a acelerar (`SPLIT_DEFAULT_HIDE_EASING`, `cubic-bezier(0.4, 0, 1, 1)`). Com a curva antiga, o painel parecia sumido bem antes do fim e a página voltando no `push` parecia atrasada. Novos `defaultEasing(phase)` (core, reexportado pelo Angular) e variável CSS `--split-animation-easing-hide`. A opção `easing` continua valendo para as duas fases.
- Motor de keyframes alinhado ao CSS: chama `started()` em toda transição (também com `none` e sem `element.animate`) e termina na hora com duração 0, sem criar animações.
- O `NoopSplitAnimationEngine` do `SplitAnimationEngineRegistry` e do `BaseSplitWindowEngine` é criado só no primeiro uso (`'none'`, nenhum motor registrado ou movimento reduzido) e reaproveitado depois.

## 0.5.0 — 2026-11-21

- `provideSplitWindows({ bodyContainers })`: liga os containers do body na criação do registry, sem `provideAppInitializer`. `true` equivale a `useBodyContainers()` (só `body-right`, como padrão) e um objeto é repassado como está. Novo token `SPLIT_BODY_CONTAINERS`.

## 0.4.0 — 2026-11-21

- Container padrão automático: sem um padrão explícito (`setDefaultContainer`, `splitContainerDefault` ou `default` de `useBodyContainers`), o `open()` sem `containerKey` usa o primeiro container configurado. Desregistrar o padrão ou `setDefaultContainer(null)` voltam a esse padrão automático, e `SplitNoDefaultContainerError` só acontece sem nenhum container. `getDefaultContainer()` devolve o padrão em vigor; novo `hasExplicitDefaultContainer()`.
- `provideSplitWindows({ containerDefaults })` pré-configura os containers: `maxTabs`, `onFull`, `onReject`, `closeWhenEmpty`, `closedDropZone` e `expand` (e `backdrop` no body) entram nas opções de cada container ao registrar, abaixo das opções dele, com `containerDefaults.custom`/`.body` por tipo. Valores inválidos lançam `SplitInvalidOptionError` com o prefixo `containerDefaults.`.
- `provideSplitWindows({ labels })` aceita um objeto ou uma factory executada uma vez num contexto de injeção (`labels: () => ({ defaultTitle: inject(Traducoes).novaAba })`). Novo tipo `SplitLabelsInput`.

## 0.3.0 — 2026-11-21

### Mudanças que quebram compatibilidade

- `@split-window/angular` não tem mais a classe `SplitAnimationEngineRegistry` própria: o token é o `SplitAnimationEngineRegistry` do core (reexportado pelo pacote), fornecido por factory (`splitAnimationEngineRegistryFactory`). `inject(SplitAnimationEngineRegistry)` continua funcionando.
- Removida a opção `provideSplitWindows({ animationEngineRegistry })`. Para personalizar o registro, forneça `{ provide: SplitAnimationEngineRegistry, useFactory }` partindo de `splitAnimationEngineRegistryFactory()`.
- `SplitAnimationEngineEntry` (entradas de `animationEngines` e `provideSplitAnimationEngines`) passa a ser o próprio motor ou uma factory executada uma vez num contexto de injeção, no lugar de uma classe. Troque `{ css: SplitCssAnimationEngine }` por `{ css: new SplitCssAnimationEngine() }` ou `{ css: () => new SplitCssAnimationEngine() }`.
- Classes usadas direto em `animation.engine` são criadas num contexto de injeção (`inject()` funciona sem `@Injectable`).

## 0.2.0 — 2026-11-21

- `SplitWindowRef.setInputData(data)`: atualiza os inputs do conteúdo de uma aba aberta. No Angular, chama `setInput` só nos inputs que o componente declara (nome da propriedade ou alias), ignorando chaves desconhecidas e valores `undefined`. Novo membro opcional `setInputs` no contrato `SplitWindowEngine`.
- `SplitWindowRef.attachTo(subscription)`: liga a aba a uma `Subscription` do RxJS nos dois sentidos (`dismiss` ou `hidden` encerram a subscription; encerrar a subscription com a aba aberta faz `dismiss`) e devolve o vínculo, que pode ser desfeito.
- `SplitWindowRef.asRequest()`: a aba como uma requisição. Emite o resultado do `close` e completa, completa sem valor no `dismiss` ou se a abertura foi rejeitada, e cancelar a inscrição antes faz `dismiss` da aba. Emite no `asapScheduler`.

## 0.1.0 — 2026-11-21

Primeira versão, implementando a Parte 1 do plano (`split-window-plano.md`).

### Modos, animação e arquitetura

- Layouts `inline`, `push` e `overlay` para qualquer container, com `side`, `size` e `pushTarget`. Modos globais (`modes`, `provideSplitModes`), locais (objeto com `extends` e ganchos), por classe (`SplitContainerMode` e subclasses, criadas com DI) e por função. Classes custom com `hostClass`, `panelClass` e `backdropClass`; `containerDefaults` global e por tipo.
- Contrato de animação no core (`SplitAnimationEngine`, `SplitAnimationContext`, `SplitAnimationEngineRegistry`, `NoopSplitAnimationEngine`) e `BaseSplitWindowEngine`, que aplica as transições pela engine. Motores registrados por nome (`animationEngines`, `provideSplitAnimationEngines`): sem escolha, vale o primeiro; o noop só sem motores ou com `'none'`, emitindo os eventos de forma síncrona.
- Novos pacotes `@split-window/css-animation` (classes de estado e `transitionend`, presets injetados) e `@split-window/keyframes-animation` (Web Animations).
- Com `closeWhenEmpty`, a última aba fica na tela enquanto o container sai e é destruída no fim; `hidden` espera, `closed`/`dismissed` não.
- O registry passa a guardar só configuração: `expandContainer`, `restoreContainer`, `isContainerOpen`, `isContainerExpanded`, `getExpandedContainer` e `containerStateChanged` ficam no controller e no `SplitWindowManager`. Novo evento `containerTransitions`.
- Angular: `SplitWindowController` injetável, engine e controller substituíveis por subclasses (`provideSplitWindows({ engine, controller })`); `SplitWindowRuntime` removido.
- `SplitAnimationEngineRegistry` injetável (substituível com `provideSplitWindows({ animationEngineRegistry })`): motores podem ser registrados a qualquer momento e são resolvidos a cada transição.
- `AngularSplitEngine` escreve no DOM pelo `Renderer2` (criação, inserção e remoção de elementos, classes, atributos, estilos, `hidden` e o listener de resize da tela cheia). O `SplitStyleStash` recebe um `SplitDomWriter` plugável; o Angular usa `rendererDomWriter`, então os estilos dos modos (`ctx.styles`) também passam pelo renderer.
- Utilitários compartilhados no core (`isPromiseLike`, `SplitStyleStash`, `toClassList`, `maxCssTime`, `transitionTimeMs`, `reflow`).

### @split-window/core

- `SplitContainerRegistry`: configuração dos containers (registrados, do body com `useBodyContainers`, container padrão).
- `SplitWindowController`: abertura com resolução de container e erros explícitos, numeração por grupo + título, políticas de limite (`maxTabs`, `onFull`, `onReject`), `canClose` com `boolean`/`Promise`/`Observable`, `force`, fechar tudo sequencial, movimentação sem destruir (`moveTab`, `canDrop`), restrição de arraste com container expandido e eventos.
- `SplitWindowRef` com `close`, `dismiss`, `activate`, `moveTo`, `setTitle`, `setClosable`, `setCanClose`, `setCanMove` e os eventos de ciclo de vida e de movimentação.
- Contrato `SplitWindowEngine` e engine falsa em `@split-window/core/testing`.
- Funções puras de geometria: retângulo da tela cheia e posição do painel flutuante.
- Validação das opções com `SplitInvalidOptionError`.

### @split-window/angular

- `provideSplitWindows`, `SplitWindowManager`, `SplitContainerRegistry`, `SplitActiveWindow` e a diretiva `splitContainer`.
- `AngularSplitEngine`: componentes e templates anexados ao `ApplicationRef`, change detection desligado nas abas inativas, movimentação com `moveBefore()` e fallback.
- Shell com barra de abas (roles WAI-ARIA, teclado), botões de fechar, tela cheia e fechar tudo; containers do body com `size` e `backdrop`.
- Drag and drop com o Angular CDK: reordenar, mover entre containers, área de conteúdo como zona de soltura e painéis flutuantes para containers fechados.
- Tela cheia com `bounds`, `maxWidth`, `maxHeight`, `margin`, `align`, Esc no shell e camada no body quando um ancestral quebra o `position: fixed`.
- Estilos com variáveis CSS e textos traduzíveis pelo `SplitWindowConfig`.
- Funciona com e sem zone.js, e no servidor (SSR) sem tocar em APIs do navegador.
