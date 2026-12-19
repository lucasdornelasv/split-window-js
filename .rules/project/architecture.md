# Arquitetura do Split Window

## Responsabilidades

| Camada | Responsabilidade |
| --- | --- |
| Manager do core | Coordena abrir, fechar, mover e expandir. Aplica políticas e validações do core, altera o estado e aciona operações pelo contrato `SplitWindowEngine`. |
| Registry, stacks e refs do core | O registry mantém a configuração, resolve o container padrão e indexa containers e painéis. Os stacks organizam as abas e as refs expõem operações, estado e eventos de ciclo de vida. O manager atualiza o estado de abertura, montagem e expansão dos registros. |
| Modelo, políticas e geometria do core | Concentram tipos, validações, erros, regras de capacidade e numeração, e cálculos independentes de renderização. |
| Modos de apresentação do core | Resolvem e aplicam layouts compartilhados, como `push`, `overlay` e `dialog`, por um contexto que o adaptador fornece para medir elementos e aplicar estilos. |
| Manager e engine do adaptador Angular | O manager liga o core à injeção de dependências e aos tipos do Angular. A engine traduz interações do CDK, executa o ciclo de vida dos componentes e aplica a apresentação usando as decisões do core. |
| Shell e componentes | Renderizam o estado, recebem entradas da UI, tratam foco e teclado e encaminham comandos ao manager ou à engine. |
| Motores de animação CSS e Keyframes | Executam as transições pelo contrato `SplitAnimationEngine`. Use a suíte compartilhada do core para manter o comportamento comum dos motores. |

## Dependências e pontos de mudança

- Mantenha o core independente de Angular, CDK e da demo. O adaptador depende dos contratos do core. O core aciona o adaptador pelo contrato `SplitWindowEngine`. Mantenha os motores de animação independentes do adaptador Angular. A demo consome as APIs públicas dos pacotes.
- Mantenha as decisões de domínio no core. As integrações com o navegador ficam nos adaptadores ou em utilitários de apresentação isolados, como o Canvas das animações compartilhadas. Preserve os cálculos de geometria como funções independentes de renderização. Para alterar um modo padrão, reutilize a implementação e o contexto em `packages/core/src/modes/`. O adaptador Angular especializa esse contexto para o DOM.
- Em arraste, a engine traduz o destino do CDK, o manager aplica as políticas de movimentação e a engine move o conteúdo preservando a instância. Para uma mudança de capacidade ou permissão, comece em políticas e testes do core. Para foco, teclado ou apresentação, comece no shell ou na integração Angular. Para execução de uma transição, comece no motor de animação ou na base compartilhada, conforme o contrato afetado.

[Pacotes e desenvolvimento](../../README.md) · [Plano v1](../../split-window-plano.md) · [Contrato da engine](../../packages/core/src/engine/split-window-engine.ts) · [Contrato dos motores de animação](../../packages/core/src/animation/animation-engine.ts)
