# Regras para agentes de IA

Este arquivo é o ponto de entrada das regras do repositório. Antes de alterar código ou propor uma regra, leia os dois índices e percorra os documentos aplicáveis à tarefa.

- [Boas práticas](.rules/best-practices/README.md) em `.rules/best-practices/` são a base para nomenclatura, qualidade de código, JavaScript e TypeScript, front-end, Angular e testes.
- [Decisões do projeto](.rules/project/README.md) em `.rules/project/` registram arquitetura, convenções do Split Window, verificações e revisão.

## Fluxo obrigatório

1. Aplique as boas práticas junto com as decisões de projeto. Uma decisão só prevalece em caso de conflito se o responsável pelo projeto aprovar expressamente a exceção, dentro do escopo registrado. Aponte o conflito antes de registrar ou aplicar a regra e aguarde a decisão.
2. Implemente funcionalidades, mudanças de comportamento e correções com [TDD](.rules/project/tdd.md). Escreva os testes primeiro, confirme a falha esperada, implemente, refatore e execute as verificações do projeto.
3. Antes de concluir uma implementação, solicite a [revisão de código com contexto limpo](.rules/project/code-review.md) a outro agente de IA.
