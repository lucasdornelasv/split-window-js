# Front-end

## Componentes e acessibilidade

- Dê ao componente uma responsabilidade e uma API clara de entradas, eventos e conteúdo. Reutilize componentes ou comportamentos quando compartilham o mesmo contrato. Use composição para pontos de variação e mantenha estado transitório na camada de UI que o controla. [MDN sobre componentes encapsulados](https://developer.mozilla.org/en-US/docs/Web/API/Web_components) · [Angular sobre projeção de conteúdo](https://angular.dev/guide/components/content-projection)
- Use semântica HTML nativa quando ela atender à interação. Para abas e outros controles compostos, implemente navegação por teclado, foco visível e ordem de foco coerente. Teste o foco após abrir, trocar ou fechar um painel conforme o padrão da interação. [W3C sobre ordem de foco](https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html) · [W3C sobre o padrão de abas](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/)

## Performance

- Em drag, resize e animações, agrupe leituras de geometria antes das escritas no DOM. Quando enviar atualizações visuais frequentes ao navegador, consolide-as por quadro com `requestAnimationFrame` e cancele atualizações pendentes no descarte. [web.dev sobre layout](https://web.dev/articles/avoid-large-complex-layouts-and-layout-thrashing) · [MDN sobre requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame)
- Prefira transformar posição com `transform` e opacidade com `opacity` quando esses efeitos atenderem à interação. Teste o estado final com `prefers-reduced-motion` e meça interações frequentes em um cenário representativo. [web.dev sobre animações](https://web.dev/articles/animations-guide) · [MDN sobre movimento reduzido](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion)

## Segurança

- Insira conteúdo externo como texto com APIs como `textContent`. Quando HTML rico for necessário, use sanitização apropriada ao contexto. Valide esquemas e origens de URLs quando o destino estiver sujeito a restrições e mantenha segredos fora dos bundles do navegador. [OWASP sobre prevenção de XSS no DOM](https://cheatsheetseries.owasp.org/cheatsheets/DOM_based_XSS_Prevention_Cheat_Sheet.html)
