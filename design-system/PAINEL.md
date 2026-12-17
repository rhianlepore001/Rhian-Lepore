# Painel operacional do AgendiX

Decisão local sobre a revisão `d8190487`. Aplica-se ao conteúdo do `Layout` do painel e aos seus diálogos. A landing, o Site Presença, as páginas de identidade e a reserva pública continuam com seus próprios contratos. As regras de segurança, de isolamento entre empresas, de autorização e financeiras permanecem em vigor.

## Uma base comum e dois acentos

| Alternativa | Avaliação |
|---|---|
| Dois sistemas visuais | Descartada. Na base, o mesmo conteúdo em Beauty começava 4 px mais abaixo no celular e 8 px mais abaixo no desktop. A divergência entre nome acessível e texto aparecia em todos os cartões avaliados nos dois nichos, tanto nos 13 da demo quanto nos 6 da amostra interna. Duas implementações repetiriam o trabalho de corrigir o mesmo problema. |
| Um tema único | Descartada. Unifica a manutenção, mas abre mão de identificadores já presentes no produto. Trocar a cor do destaque não exige duplicar o fluxo e o contraste medido permite preservar as duas identidades. |
| Componentes, fluxo, densidade e tipografia compartilhados | Adotada. O mesmo calendário, assistente e controles funcionam nas quatro combinações. Os níveis de superfície e o destaque variam com o tema. |

### Contrato visual

Manter `data-theme` e `data-mode`. Os padrões gerais vêm de `design-system/tokens.css` e de `styles/tailwind.css`. O contexto do painel em `hooks/useBrutalTheme.ts` usa a mesma escala de espaçamentos e raios nos dois nichos. `styles/panel.css` especializa as variáveis enquanto o Layout está montado, inclusive nos portais. Usar as classes de ação e foco dos componentes `ui`, Chivo para títulos e Inter para texto, com fontes de reserva do sistema. Restringir o monoespaçado a dados que ganham com alinhamento. Conter brilho e sombras e desligar o efeito decorativo de fundo do painel.

| Tema | Fundo | Cartão | Superfície | Ação | Texto na ação | Contraste medido |
|---|---|---|---|---|---|---|
| Barber claro | #F7F5F0 | #FFFFFF | #EFEAE0 | #805B0E | #FFFFFF | 6,14:1 |
| Barber escuro | #11100E | #1B1916 | #28241F | #D4AC54 | #11100E | 8,90:1 |
| Beauty claro | #F9F8FB | #FFFFFF | #EFEDF5 | #6D28D9 | #FFFFFF | 7,10:1 |
| Beauty escuro | #13111C | #1E1B2A | #282536 | #B79AFD | #13111C | 8,05:1 |

Usar 44 × 44 px como meta do produto para ações essenciais. O foco do mês mediu ao menos 5,63:1. Manter foco visível, ordem de Tab curta no calendário, setas entre dias e retorno ao fechar diálogos. Para horários, combinar texto e ícone. O nome acessível do cartão inclui a hora e o estado. Verificar fundos compostos separadamente.

## Uso e recuperação

- Expor uma ação primária na Agenda. Com a equipe vazia, orientar o dono a adicionar um profissional. Mostrar a criação de reservas quando houver equipe disponível e, no perfil profissional, vínculo com a equipe. O horário livre abre o assistente com hora e profissional. Bloquear fica nas opções ou como ação secundária no assistente, quando permitido. As reticências também dão acesso ao histórico, ao link e à lista de agendamentos.
- Tratar o dia como data civil no fuso do negócio, com limite final exclusivo. Distinguir carregamento, atualização, ausência de reservas e falha. Uma busca com erro não pode liberar a grade. A prévia de ocupação auxilia a escolha e a confirmação continua sujeita à validação existente.
- No primeiro uso, explicar o cadastro do próprio profissional. Distinguir falha de indicadores de um zero confirmado. Manter seleção no CRM e atalhos de teclado em Clientes. Em Fechamento, associar a mensagem ao campo e focar o primeiro erro. Diferenciar compartilhar de copiar e explicitar quando uma alteração ainda depende de salvar.

## Leitura dos documentos existentes

Manter tokens, componentes e as verificações de dívida. Revisar a diferenciação de densidade, rótulos e raios por nicho descrita em MASTER, DESIGN e documentos de travamento visual para este escopo. Tratar os JSON de tokens, propostas HTML, auditorias anteriores, materiais de pesquisa, `docs/impeccable-sweep` e `docs/ux-pro` como histórico e hipóteses. Descartar a obrigação de reproduzir brilho, partículas ou densidades diferentes no painel. Preservar a camada de compatibilidade de `index.html` até conferir os consumidores individualmente.

A referência salva do verificador é de 438 ocorrências em 77 arquivos. A varredura da revisão de partida já tinha duas sombras a menos em ClientArea. O contador cobre padrões textuais específicos em TSX. Não equivale a uma medição de acessibilidade.

## Primeiro acesso

Na etapa de equipe, mostrar as opções “Sou eu quem atende” e “Tenho uma equipe” sem repetir a pergunta do cabeçalho. Usar a superfície do tema e texto principal para manter contraste em ambos os modos. Indicar “Fechado” por texto e pelo estado do controle, sem reduzir a opacidade da linha inteira. O assistente tem seus próprios componentes e fica fora de Layout.

## Como conferir

Priorizar a plataforma. Usar a configuração Vite de `e2e/journey-15d`, um endereço de teste em loopback, respostas de rede sintéticas em memória e bloqueio das outras origens. Entrar por `/#/login` e abrir `/#/agenda` com perfis de proprietário e profissional. Verificar a navegação pelo menu e a grade sem a barra da simulação. Para o primeiro acesso, começar sem progresso, serviços, equipe, clientes ou reservas. Percorrer `/#/onboarding-wizard` até o painel. Testar também o estabelecimento sem equipe após essa etapa.

Com seis reservas fictícias, três profissionais e uma solicitação online, a grade interna passou a ocupar 282 de 574 px em 360 × 640, 486 de 778 px em 390 × 844 e 460 de 800 px em 1280 × 800. A medida vai do início do cabeçalho da grade até a barra inferior fixa ou o fim da tela. Conferir os quatro temas no mesmo horário. Registrar limites do axe em fundos compostos e elementos com ARIA.

A demo em `/#/demo/barber/agenda` ou `/#/demo/beauty/agenda` tem uma barra adicional e dados próprios. Manter as capturas e métricas separadas. A validação com pessoas, dispositivos Safari reais e homologação autorizada continua necessária.
