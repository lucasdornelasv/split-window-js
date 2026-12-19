# JavaScript e TypeScript

## Reuso

- Procure funções, tipos e contratos existentes antes de criar novos. Compartilhe a mesma regra de negócio quando os pontos de uso precisarem evoluir juntos. Preserve os contratos que os consumidores usam.
- Mantenha funções coesas e entradas e resultados explícitos. Separe cálculos e transições de estado de efeitos como DOM, relógio e rede para facilitar o reuso e os testes. [MDN sobre funções reutilizáveis](https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Scripting/Functions)

## Performance

- Escolha estruturas de dados pelo padrão de acesso. Em buscas repetidas por identificador ou por presença, considere `Map` ou `Set` e avalie os custos de manter o índice.
- Meça o fluxo que motivou a otimização antes e depois, com entradas representativas. Quando um perfil indicar tarefas longas na thread principal, reduza o trabalho ou divida-o em etapas que devolvam o controle ao navegador. [web.dev sobre tarefas longas](https://web.dev/articles/optimize-long-tasks)
- Encerre tarefas, listeners e temporizadores quando perderem a utilidade. Em operações assíncronas que podem ser substituídas, cancele a operação anterior quando a API suportar cancelamento e impeça resultados obsoletos de sobrescrever o estado atual. [MDN sobre AbortController](https://developer.mozilla.org/en-US/docs/Web/API/AbortController)

## Segurança

- Trate entradas externas como `unknown` em TypeScript até validar formato, tipo e limites em runtime. Use verificações explícitas para estreitar os tipos. Validações no cliente melhoram a interação. Se houver backend, ele deve validar os dados e aplicar autorização. [TypeScript sobre narrowing](https://www.typescriptlang.org/docs/handbook/2/narrowing.html) · [OWASP sobre validação de entrada](https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html)
- Trate dados externos como dados. Preserve a separação entre dados e código executável. Para renderização, siga as regras de [segurança no DOM](../frontend/README.md#segurança).
