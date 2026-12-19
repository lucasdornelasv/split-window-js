# Testes

## TDD e cobertura

- Trabalhe em ciclos curtos de vermelho, verde e refatoração, com um comportamento observável por incremento. Uma correção começa pelo teste que reproduz a regressão. [Martin Fowler sobre TDD](https://martinfowler.com/bliki/TestDrivenDevelopment.html)
- Cubra o máximo possível dos comportamentos afetados. Inclua fluxos principais e alternativos, valores padrão, limites, entradas inválidas, falhas, recuperação e regressões. Quando aplicável, cubra cancelamento, operações fora de ordem, descarte de recursos, foco e teclado.
- Use a camada mais simples que exercite o contrato real. Testes unitários cobrem cálculos e regras. Testes de integração cobrem a colaboração entre camadas e a renderização. Testes de ponta a ponta cobrem fluxos no navegador. Use o relatório de cobertura para identificar ramos sem verificação. [Vitest sobre cobertura](https://vitest.dev/guide/coverage.html) · [Angular sobre testes de componentes](https://angular.dev/guide/testing/components-basics)

## Escrita de testes

- Dê ao caso um nome que descreva a condição e o resultado esperado. Deixe a preparação, a ação e a verificação reconhecíveis. Verifique retornos, efeitos, eventos ou estado observável pelo contrato público. Use casos parametrizados quando várias entradas exercitarem o mesmo comportamento. [Vitest sobre escrita de testes](https://vitest.dev/guide/learn/writing-tests)
- Isole dados e estado por teste. Controle tempo e dependências externas quando necessário, restaure mocks e recursos e espere pelo estado esperado. Prefira asserções com espera automática a pausas fixas. [Playwright sobre isolamento e asserções](https://playwright.dev/docs/best-practices)
- No navegador, prefira seletores por papel e nome acessível quando representarem a interação. Use identificadores de teste estáveis quando a semântica não distinguir o alvo. Em Angular, exercite inputs, eventos e o DOM renderizado quando o comportamento depender do template. Em testes zoneless, permita que as notificações reais agendem a renderização e aguarde a estabilização do componente. [Playwright sobre seletores](https://playwright.dev/docs/best-practices#use-locators) · [Angular sobre testes zoneless](https://angular.dev/guide/zoneless)
