# @split-window/css-animation

O motor CSS do SplitWindow gera regras `@keyframes` a partir dos planos resolvidos. O player espera o `animationend` dos alvos e remove as regras temporárias quando é descartado. Presets locais de `addPreset()` também podem usar classes de estado e transições CSS.

```ts
import { CssSplitAnimationEngine } from '@split-window/css-animation';

provideSplitWindows({ animationEngines: { css: new CssSplitAnimationEngine() } });
// ou, numa instância: new CssSplitAnimationEngine({ classes: { show: 'aberto' }, injectStyles: false })

// presets próprios, escolhidos por nome como os prontos (addPreset devolve o motor)
new CssSplitAnimationEngine().addPreset('pop', {
  variables: { '--pop-scale': '0.92' },
  styles: `[data-split-animation='pop']:is(.split-enter-from, .split-hiding) {
    opacity: 0; transform: scale(var(--pop-scale)); } /* + a transição nas classes de estado */`,
});
// ou: new CssSplitAnimationEngine({ presets: { pop: { ... } } })

{ animation: { engine: 'css', preset: 'pop', duration: 300 } }
```

- Os presets nativos vêm do core. Registre descriptors compartilhados em `provideSplitWindows({ animations })`. Cada fase usa seu próprio preset, marcado no shell como `data-split-animation`.
- Presets próprios (`addPreset(nome, preset)` ou `presets` no construtor): `styles` (CSS do preset, injetado uma vez por documento logo depois dos estilos do motor, no primeiro uso), `variables` (variáveis CSS no shell, fixas ou `(ctx) => ({...})`) e `sizes` (anima o host e o padding da página, como `slide`). Os nomes dos prontos são reservados.
- `slide` usa `origin` e `distance` (`--split-slide`); `scale` usa `scale` e `origin` (`--split-scale`, `--split-transform-origin`).
- `collapse` é uma cortina: o painel fica parado no lugar final e é revelado a partir da borda do lado do conteúdo, com uma transição inline no shell (`clip-path`, ou `transform` no push custom, em que o host corta o painel), no mesmo ritmo do tamanho do host ou do padding da página (`collapseReveal`).
- Com `fade` e `scale`, os tamanhos do layout (host em `push`, padding da página) não são animados: mudam no início da abertura e no fim do fechamento (`animatesSizes(ctx)`, sobrescrevível).
- Easings (`cubicBezier([...])`, `spring()`, `SPLIT_EASINGS.*`...) são traduzidos para CSS por `translateEasing(easing, ctx)`, que você sobrescreve para tipos próprios.
- Variáveis: `--split-animation-duration`, `--split-animation-easing` (abertura, desacelera), `--split-animation-easing-hide` (fechamento, acelera), `--split-animation-delay`; a opção `easing` da fase define as duas curvas; durante a transição, também `--split-from-*`/`--split-to-*` no shell.
- Tamanho do host (`push` custom) e padding do `pushTarget` (`push` no body) animados com transições inline entre os frames.
- `injectStyles: false` desativa a injeção dos estilos compartilhados. Os quadros de um plano resolvido continuam gerando as próprias regras CSS.
- Para personalizar a execução, estenda a classe e sobrescreva `play`, `classesFor`, `duration`, `easing` ou `translateEasing`. `flipTargets` e `waitFor` são utilizados pelos presets CSS locais.

Passa por todos os cenários do contrato dos motores (`splitAnimationEngineScenarios`, em `@split-window/core/testing`), os mesmos do outro motor pronto.

Veja o guia [Modos e animação](../../docs/guides/modos-e-animacao.md).

O backdrop visível recebe fade com a duração e o delay de entrada ou saída do painel. Em CSS, presets de atenção próprios podem usar a classe `split-attention`.
