# TDD e verificação no Split Window

Use TDD em toda funcionalidade nova, mudança de comportamento ou correção de bug. Siga também as [boas práticas de testes](../best-practices/testing/README.md).

1. **Vermelho.** Escreva ou ajuste o teste antes de alterar o código de produção. Execute o caso e confirme que a falha corresponde ao comportamento ausente ou ao bug reproduzido.
2. **Verde.** Faça a menor alteração de produção que satisfaça o contrato. Execute novamente o caso e a suíte afetada.
3. **Refatoração.** Melhore código e testes preservando o comportamento coberto. Execute os testes afetados novamente. Repita o ciclo para cada incremento.

Em uma refatoração que preserva o comportamento, execute antes os testes existentes e acrescente testes de caracterização para contratos afetados que ainda precisem de cobertura.

## Suítes e cobertura

- Use Vitest para o core e os motores de animação. Ajuste ou amplie os testes de contrato quando houver mudanças no comportamento compartilhado dos motores.
- Teste a integração do adaptador Angular em modo zoneless e com `zone.js` quando afetada. Use Playwright para fluxos de usuário e comportamentos que dependam do navegador, em Chromium, Firefox e WebKit.
- Em testes da demo, use papéis acessíveis e atributos `data-*` estáveis para manter os cenários reutilizáveis por outros adaptadores. Cubra teclado e foco quando a interação mudar e use axe nos cenários de acessibilidade pertinentes. [Configuração do Playwright](../../e2e/playwright.config.ts) · [Testes de acessibilidade](../../e2e/tests/a11y.spec.ts)
- Confira o relatório de cobertura do core com `npm run test:core:coverage`. Preserve o mínimo configurado de 90% de cobertura de ramos e use o relatório para encontrar caminhos afetados que ainda precisem de testes.
- Antes de concluir uma mudança de código, execute localmente `npm run lint`, `npm run build:core`, `npm run typecheck` e `npm test`, nessa ordem. Rode também `npm run e2e` quando a mudança afetar fluxos de usuário ou comportamento no navegador. Use `npm run format:check` para verificar a formatação. [Comandos do repositório](../../package.json)
- Em pull requests e pushes de tags de versão, a CI executa lint, build do core, checagem de tipos e testes. Em seguida executa `npm run build:angular` e `npm run build:demo`. Depois dessas verificações, o job de Playwright executa `npm run e2e` nos três navegadores. [Configuração da CI](../../.github/workflows/ci.yml)
- Confira os orçamentos de produção da demo com `npm run build:demo`. O bundle inicial tem aviso em 800 kB e erro em 1,5 MB. O estilo por componente tem aviso em 8 kB e erro em 16 kB. [Configuração Angular](../../angular.json)
- Na entrega, informe os testes executados, os resultados e os cenários relevantes sem cobertura ou execução, com o motivo. Para funcionalidades novas, mudanças de comportamento e correções, inclua a falha esperada observada antes da implementação.
