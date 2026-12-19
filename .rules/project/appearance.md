# Aparência da biblioteca

- Preserve os nomes, valores padrão e fallbacks dos tokens públicos. Exponha estilos em CSS custom properties ou em partes estáveis da UI. Mantenha as receitas de temas na demo e no Playground.
- Resolva a aparência da aplicação até o escopo mais específico, na ordem Container, Painel e Aba. Ao mover, preserve os overrides da identidade movida e herde os padrões do destino. Leve a aparência aos elementos montados fora do host.
- No Angular, mantenha os templates tipados e limitados ao contexto da parte. O shell controla semântica, foco, teclado e arraste. A diretiva de ação conecta botões personalizados ao manager para preservar as regras de negócio.
- Teste os padrões, a precedência, a movimentação, o fechamento com guards e a acessibilidade. Atualize o [guia de aparência](../../docs/guides/aparencia.md) e o Playground ao alterar o contrato público.
