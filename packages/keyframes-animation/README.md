# @split-window/keyframes-animation

Motor de animação do SplitWindow com a Web Animations API (`element.animate`).

```ts
import { KeyframesSplitAnimationEngine } from '@split-window/keyframes-animation';

provideSplitWindows({ animationEngines: { keyframes: new KeyframesSplitAnimationEngine() } });

// presets próprios, escolhidos por nome como os prontos (addPreset devolve o motor)
new KeyframesSplitAnimationEngine()
  .addPreset('pop', {
    show: [{ opacity: 0, transform: 'scale(.95)' }, { opacity: 1, transform: 'none' }],
  })
  .addPreset('sumir', { hide: (ctx) => [{ opacity: 1 }, { opacity: 0 }] });
// ou: new KeyframesSplitAnimationEngine({ presets: { pop: { ... } } })

{ animation: { engine: 'keyframes', show: 'pop', hide: 'sumir', duration: 250 } }
```

- Num preset, `show`/`hide` animam o shell (sem um deles, o outro toca ao contrário); `attention` anima apenas o painel. `host` e `push` animam o tamanho do host e o padding do push, com arrays invertidos no `hide`. O backdrop visível recebe fade com a duração e o delay do painel. `sizes: true` anima o host e o padding pelos frames, como `slide`. Os nomes dos presets prontos são reservados.
- Os presets nativos e os descriptors de `provideSplitWindows({ animations })` são resolvidos pelo core. O motor repassa os quadros e o timing para `element.animate()`.
- Duração, easing e delay vêm das opções da fase (padrão 200 ms). Sem `easing`, a abertura desacelera e o fechamento acelera (`defaultEasing(phase)`). Easings (`cubicBezier([...])`, `spring()`...) viram easings CSS em `translateEasing(easing, ctx)`, que você sobrescreve para tipos próprios.
- Para personalizar a execução, estenda a classe e sobrescreva `play`, `timing` ou `translateEasing`. Defina quadros e mudanças de layout em um `AnimationDescriptor`.

Passa por todos os cenários do contrato dos motores (`splitAnimationEngineScenarios`, em `@split-window/core/testing`), os mesmos do outro motor pronto.

Veja o guia [Modos e animação](../../docs/guides/modos-e-animacao.md).
