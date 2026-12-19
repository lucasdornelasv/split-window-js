# Revisão de código com contexto limpo

Depois da implementação e das verificações, solicite uma revisão a um agente de IA separado que tenha acesso ao diff a entregar. Use uma sessão nova sem herdar a conversa, a análise ou as conclusões do agente que implementou. Passe apenas o pedido, os critérios de aceitação, a localização do repositório e do diff, a referência ao `AGENTS.md` e as evidências das verificações.

1. O revisor lê as regras aplicáveis e inspeciona todas as mudanças da entrega, incluindo alterações preparadas para commit, alterações ainda não preparadas e arquivos novos ainda não rastreados. Se a entrega já tiver commits, o revisor compara as alterações com a revisão de base. Ele verifica os testes, os contratos afetados, a aderência ao pedido, a evidência de TDD, a cobertura de casos, regressões, segurança, performance, reuso e acessibilidade quando aplicável.
2. O revisor devolve os achados por gravidade, com arquivo e linha, impacto e evidência. Também relata verificações pendentes ou confirma que não encontrou problemas. A sessão de revisão é somente leitura.
3. O agente que implementou avalia os achados, usa TDD para corrigir regressões de comportamento apontadas, roda novamente as verificações afetadas e solicita nova revisão do diff se houver correções.
4. Na entrega, informe o resultado da revisão e eventuais pendências. Se não for possível iniciar uma sessão separada, informe o bloqueio e deixe a revisão registrada como pendente.
