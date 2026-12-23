# Presença • cobertura por cenário

## Regra de desenvolvimento

Na especificação TLC, mapear primeiro quem entra, a permissão, o estado anterior, o evento, o que foi realmente observado e a ação segura seguinte. Para cada linha, exercitar ausência, resultado, falha e retorno. Registrar evidência RED antes da implementação e GREEN após a correção. Validar isoladamente o contrato de dados e o que uma pessoa entende no celular. Não deduzir identidade, disponibilidade, aquisição ou pagamento de sinal indireto.

Base 45eeafa2 do PR 284. Em App.tsx o dono entra em / e em /configuracoes/meu-site. A aba Divulgar do SiteEditor só tem o resumo de atendimentos do Core de 30 dias. Ausência de atendimentos deixa em aberto se alguém viu o site. O visitante chega por /s/slug, HTML e boot ou diretamente por /#/site/slug e serviço. O editor tem prévia separada. SiteView retinha a origem da reserva na sessão. O consentimento de MarketingConsent tem finalidade e rotas próprias. A declaração no convite e a marca de uma reserva já são medidas separadamente. O Dashboard não tem sinal do Presença.

## Contrato e ordem de trabalho

1. T1 em paralelo com T2 e T3. Capturar o estado inicial e falhar nos contratos UI e SQL. T1 cria coleta pública opcional, T2 protege e agrega no banco e T3 cria prévia do dono.
2. T4 desenvolve o gerenciamento e a entrada direta pela prévia. T5 integra os contratos com dados sintéticos, repete os cenários e mede custos e reversão local.
3. T6 exige crítica independente de produto, UX, segurança e dados. Corrigir bloqueadores, registrar notas, limitações e testes pendentes de homologação. Manter o rascunho.

| Cenário | Critério observável | Verificação |
| --- | --- | --- |
| Dono aguarda liberação ou não publicou | Indicar o estado e oferecer prévia ou publicação apropriada. Não mostrar estatísticas ou convite a divulgar endereço inativo | Tela, ausência de RPC |
| Publicado agora ou zero medido | Mostrar o que foi contado, explicar que recusa e bloqueio podem esconder atividade, orientar a testar e copiar para o campo Site do Google | Tela, copiar e fallback |
| Dados indisponíveis, atrasados ou limitados | Sem zero inventado. Última atualização e tentativa manual. Falha de uma fonte mantém a outra utilizável | Relógio sintético, falha e retorno |
| Poucas aberturas, nenhum clique ou reserva | Próxima ação compatível com o estado, sem classificar canal ou calcular taxa | Tela parcial |
| Google, Instagram, QR, outro ou sem marca | Rótulo do link observado. Parâmetro editável não autentica origem. Descartar conteúdo arbitrário | Testes de entrada e SQL |
| Visitante sem sessão, escolha pendente, recusa ou revogação | Nenhuma medição antes de permissão específica e livre. Sem identificador persistente, impressão digital ou pixel. CTA funciona mesmo sem medição | Navegador e contrato de rede |
| Reabertura, navegação a serviço, repetição e retry | Uma abertura autorizada por exibição, um clique por tipo por abertura, mesmo identificador aleatório no retry. Recarregar pode contar novamente | StrictMode, banco e navegador |
| Prévia, demo, sessão interna e teste do dono | Não incrementar contadores. Evitar gerar uma reserva real no teste, separar o link de divulgação | CTA e rede |
| Agendar, WhatsApp e rota | Clique observado no botão habilitado. Abrir a seção de localização não é sair para a rota | Navegador |
| Presencial, agenda externa, mudança de ação | Mudar orientação pelo modo publicado. Não esconder eventos passados, prometer sincronização ou chamar contato de atendimento | Tela e banco |
| Cancelamento, falta, grupo, vários serviços, pagamento parcial | Manter contrato do Core, deduplicar reservas e serviços e excluir valores sem comprovação. Não somar a cliques | Harness PostgreSQL |
| Filtro 7 ou 30 dias | Aplicar apenas ao bloco de atividade. Core e Dashboard permanecem com 30 dias explicitados. Não misturar períodos ou exibir resposta anterior | Limites de data e corrida de respostas |
| Dashboard sem evidência | Com erro, loading, site desligado, sem permissão ou tudo zerado, sem cartão e sem espaço reservado | Rota /, troca de sessão e erro |
| Dashboard com sinal confirmado | Cabeçalho compacto no início, botão com chevron e teclado, preferência por usuário e empresa, detalhes em /configuracoes/meu-site?aba=presenca | Rota / e teclado |
| Empresas diferentes, leitura anônima e tentativas inválidas | RLS e funções de escopo fixo. Slug resolve só site ativo, leitura só do dono. Restringir volume no servidor, bloquear duplicação, nunca influenciar receita | Papéis sintéticos e volume |
| Retenção e custo | Limitar registro técnico, expiração e limpeza documentadas, verificar consulta com volume e rollback | PostgreSQL local |
| Barber e Beauty, claro e escuro | Conteúdo legível, sem rolagem lateral, CTA acessível em 360, 390 e desktop | Capturas antes e depois |

## Decisões iniciais de desenho

Coleta de primeira parte com consentimento específico por abertura, separada de marketing, sem armazenar identificador no dispositivo. Só slug, nonce aleatório efêmero e enums de ação e marca. O custo é subcontagem. Usar contagens agregadas por empresa, janela e tipo. Um limite por empresa evita reter IP para controle de volume e pode descartar tráfego legítimo. Sinalizar o corte. A presença de eventos não garante que sejam de humanos. Um contador aberto jamais é prova para cobrança. Sem novos serviços pagos. O teste do dono fica identificado e não deve ser usado para divulgação.
