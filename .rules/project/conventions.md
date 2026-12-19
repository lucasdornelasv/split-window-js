# Convenções do Split Window

## Nomes e ferramentas

- Siga as [boas práticas de nomenclatura](../best-practices/naming.md). Em arquivos Angular, mantenha os sufixos usados para papéis equivalentes na área alterada, como `.component.ts`, `.directive.ts`, `.service.ts` e `.page.ts`. Use `.spec.ts` também nos testes do core, dos motores e de ponta a ponta. Aplique a convenção a arquivos novos e preserve os nomes públicos existentes.
- Na biblioteca Angular, use seletores de elemento em `kebab-case` com prefixo `split` e seletores de diretiva por atributo em `camelCase` com prefixo `split`. Na demo, use seletores de elemento em `kebab-case` com prefixo `demo`. A configuração atual do lint permite classes de componentes com ou sem sufixo `Component`. [Configuração do ESLint](../../eslint.config.mjs)
- Siga o Prettier e o TypeScript estrito configurados no repositório, incluindo a checagem estrita dos templates Angular. O lint de TypeScript trata variáveis sem uso como erro e aceita parâmetros intencionalmente ignorados com prefixo `_`. Aplique também os critérios de [qualidade de código](../best-practices/code-quality.md) na revisão. [Prettier](../../.prettierrc) · [TypeScript](../../tsconfig.json) · [ESLint](../../eslint.config.mjs)

## Contratos e documentação

- Preserve os contratos dos consumidores, incluindo os exports e subcaminhos publicados, os seletores e as opções. Para dados novos de tipo desconhecido, prefira `unknown` e valide na fronteira. Preserve a compatibilidade estabelecida de `result` e `reason` com a API que segue ng-bootstrap. [Exports do core](../../packages/core/package.json) · [API Angular](../../packages/angular/src/public-api.ts) · [Configuração do ESLint](../../eslint.config.mjs)
- Documente novas APIs públicas com TSDoc. Para alterações observáveis pelos consumidores, atualize o guia e a demonstração correspondentes, quando afetados, e registre a mudança no changelog. Mantenha os pacotes na mesma versão durante o processo de publicação. [Critérios do projeto](../../split-window-plano.md#critérios-de-pronto-de-toda-fase) · [Script de versionamento](../../scripts/set-version.mjs)
