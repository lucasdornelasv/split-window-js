# Angular

## Componentes e reuso

- Mantenha componentes e diretivas focados em apresentação e interação. Coloque regras compartilhadas na camada de domínio ou serviço adequada, reaproveitando as APIs existentes. Mantenha caminhos de importação públicos estáveis quando fizer alterações internas. [Guia de estilo do Angular](https://angular.dev/style-guide)
- Use entradas e saídas tipadas para a API do componente, diretivas para comportamentos reutilizáveis e projeção de conteúdo quando o consumidor precisar fornecer marcação. [Angular sobre projeção de conteúdo](https://angular.dev/guide/components/content-projection)

## Reatividade e performance

- Use `computed` para estado derivado de signals e mantenha cálculos caros fora de expressões reavaliadas a cada detecção. Em listas dinâmicas com `@for`, use uma identidade estável no `track` para preservar elementos e seu estado. [Angular sobre signals](https://angular.dev/guide/signals) · [Angular sobre fluxo de controle](https://angular.dev/guide/templates/control-flow)
- Garanta que mudanças assíncronas relevantes notifiquem a detecção de mudanças, inclusive em modo zoneless. Prefira o ciclo de vida gerenciado por `AsyncPipe` ou `takeUntilDestroyed` para assinaturas vinculadas ao componente. Use o profiler do Angular para investigar atualizações caras. [Angular sobre zoneless](https://angular.dev/guide/zoneless) · [Angular sobre takeUntilDestroyed](https://angular.dev/api/core/rxjs-interop/takeUntilDestroyed) · [Angular sobre performance](https://angular.dev/best-practices/runtime-performance)

## Segurança

- Prefira interpolação para texto e bindings do Angular para os contextos suportados. Preserve a sanitização do framework. Use as APIs `bypassSecurityTrust*` apenas quando a origem e o contexto do valor forem comprovadamente confiáveis e revisados. Trate templates como código de aplicação. [Guia de segurança do Angular](https://angular.dev/best-practices/security)
