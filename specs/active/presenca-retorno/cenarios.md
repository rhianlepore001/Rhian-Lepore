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

## Resultado da implementação em 23/12/2026

No Início, a leitura é exclusiva do dono e independe da agenda operacional. A prévia não cria espaço durante a consulta. O banco deriva a empresa da sessão e exige site liberado e publicado. Exibe no máximo dois números positivos, na ordem aberturas consentidas, atendimentos concluídos via link e cliques por tipo. Se houver limite atingido aparece o aviso de dados parciais. A ausência do cartão pode significar falta de sinal ou indisponibilidade. O dono continua tendo o diagnóstico em Ajustes → Meu site → Divulgar.

O chevron mantém cabeçalho, período e Detalhes. A preferência de interface é salva somente ao acionar o botão, por usuário e empresa no navegador do painel. Se o navegador bloquear o armazenamento, funciona até sair da tela. O resumo revalida ao recuperar o foco. Detalhes abre a aba Divulgar, recolhe a prévia e leva o foco ao relatório. Se o rascunho remoto falhar, o editor exige nova leitura antes de permitir gravação. O botão de teste leva ao site em modo de simulação. O link de divulgação permanece separado, com opção de seleção manual se a área de transferência estiver bloqueada.

O bloco Atividade aceita 7 ou 30 dias móveis, desde o minuto do início, por relógio do servidor. A interface verifica a duração e a soma das origens. Mostra a hora da consulta e pede atualização depois de 15 minutos de diferença com o relógio do dispositivo. Essa hora não garante disponibilidade contínua da coleta. O Core mantém 30 dias e pode ser consultado mesmo se a atividade falhar. Cada tipo de ação conta uma vez por abertura autorizada e usa o instante do clique. Pode haver clique cuja abertura ocorreu antes da janela. O limite de uma hora também pode excluir cliques tardios. Um toque que só rola até Localização fica fora.

### Visitante e limites

- O aviso é por página e pode ser recusado ou revogado. Recarregar ou abrir um serviço pode iniciar outra escolha. Uma nova autorização pode acrescentar uma abertura. Sem estatísticas em demo, teste, prévia, sessão interna, sinal de privacidade GPC ou DNT reconhecido, nem sem fonte segura de aleatoriedade. Uma pessoa pode abrir várias vezes. Uma visita recusada pode levar a uma reserva real.
- O pedido à RPC do projeto usa a chave pública, sem cookies, token de sessão ou referenciador. Leva slug público da casa, código aleatório de uso curto, tipo de evento e uma marca permitida. A medição não grava identificadores no navegador. A marca da reserva é um dado separado do Core e pode acompanhar a reserva mesmo sem consentimento estatístico. A marca declarada pelo cliente ou profissional permanece separada. O modo de teste impede abrir reserva, assinatura ou contato real.
- Uma marca de link é editável. Duplicatas e valores desconhecidos ficam sem canal. No HTML e no fallback só são propagados os parâmetros permitidos. As opções Google, Instagram, QR e outro são rótulos do endereço. Sem referência conhecida não significa necessariamente acesso direto. A contagem não identifica pessoas e não demonstra venda incremental. O banco não atesta consentimento humano, identidade ou legitimidade de origem de quem chama diretamente uma RPC pública.
- A escolha opcional de estatísticas tem finalidade separada da política de marketing. Logs de transporte, cópias de segurança, subprocessadores, prazos efetivos, papéis de controlador e operador e textos legais ainda exigem revisão antes de qualquer piloto. Mapa externo só abre por ação no site público. Não se afirma conformidade jurídica nem se presume que todo o serviço opere sem dados pessoais.

### Operação, retenção e reversão

1. Em banco local descartável, rodar `psql -X -v ON_ERROR_STOP=1 -f supabase/tests/presence_return.local.sql` com a conexão apontada ao banco vazio isolado. O arquivo cria o esquema sintético, executa as migrações selecionadas, passa pelos testes de permissão, volume e reversão. O índice de pagamentos é concorrente, em migração de uma única instrução, fora de bloco transacional.
2. Por empresa e minuto, o servidor limita a 120 eventos aceitos, serializa a atualização, descarta duplicatas dentro da janela técnica e sinaliza saturação. Retries usam o mesmo código de abertura. O limite protege o volume aceito e pode excluir tráfego legítimo. Não limita todas as requisições recebidas. Não usar para cobrança ou inferir qualidade de um canal.
3. O hash por empresa vale por até uma hora. Guardam-se contagens por minuto dos últimos 30 dias. Se pg_cron estiver instalado, a migração agenda a função privada de limpeza no minuto 7 de cada hora. Até a primeira execução e depois de duas horas sem limpeza bem-sucedida, o banco recusa captura e devolve leitura indisponível. A exclusão física ocorre na próxima limpeza e pode atrasar indefinidamente durante indisponibilidade. Há também descarte oportunista por empresa. Antes de qualquer ativação, confirmar agendador, histórico de execuções, expurgo de casas inativas e recuperação de falhas numa homologação autorizada. Sem agendador verificado, manter inativo.
4. Para desfazer em banco descartável, usar `presence_payment_lookup.rollback.sql` e `presence_traffic.rollback.sql`, nessa ordem, após retirar a chamada dos clientes. Essa reversão apaga apenas os dados de atividade e o índice novo. O teste confirma que o resumo anterior continua disponível. Não aplicar o script de testes a um banco real.
5. No PostgreSQL 17.12 isolado, a carga sintética por empresa em duas empresas continha 6 mil reservas, 12 mil serviços, 12 mil pagamentos e 43.200 minutos com 172.800 aberturas representadas em agregados. Em quatro execuções locais aquecidas, o resumo levou 28,9–33,1 ms, a atividade de 30 dias 13,1–14,0 ms e a de sete 3,1–17,6 ms. O relatório Core antes do índice levou 5,69–6,22 s em duas execuções e depois 38,1–40,1 ms em quatro. A medição é do plano local sem rede e não é SLA. O CLI aplicou as duas migrações na instância local sem TCP. O advisor sinalizou search_path na função de reserva simulada pelo harness. Não houve inspeção de produção.

### Referências de desenho

- [Supabase, funções](https://supabase.com/docs/guides/database/functions), [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [Cron](https://supabase.com/docs/guides/cron) e [mudanças](https://supabase.com/changelog).
- [LGPD](https://www2.camara.leg.br/legin/fed/lei/2018/lei-13709-14-agosto-2018-787077-normaatualizada-pl.html), [orientação da ANPD](https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/anonimizado___guia_de_cookies.pdf), [RGPD](https://eur-lex.europa.eu/eli/reg/2016/679/oj?locale=pt) e [nota da CNPD](https://www.cnpd.pt/media/x2zdus50/nota-informativa-cnpd_cookies_20210625.pdf).

## Avaliação e evidências

A especificação e os primeiros testes de gestão estão no commit 8c4d38d6. Os demais testes foram executados antes das respectivas correções e integrados no mesmo lote de implementação. A linha de base visual usa a versão 45eeafa2 sem as alterações do segundo ciclo. No Início e no site há uma entrada de referência por tema e largura. Na gestão há nove estados de referência por tema em 390 px. Antes da coleta, cenários distintos de atividade podiam produzir imagens idênticas.

| Frente | RED observado | GREEN verificado |
| --- | --- | --- |
| Gestão | 10 falhas de atividade e estados. A versão anterior não distinguia zero de falha. Falha posterior no período incorreto e no histórico escondido | 12 testes de componente. 12 jornadas de gestão e repetição Beauty escuro a 390 px com histórico depois da mudança de ação |
| Início | 17 falhas no contrato do componente, 12 em navegação. Em nova prova o título não estava visível ao abrir Detalhes. Outra falha ao retornar de uma despublicação | 26 testes de componente. 15 cenários de ocultação e 15 de navegação e segregação. Confirmada a posição da agenda sem cartão |
| Site | 16 testes iniciais falharam. Mapa carregava antecipadamente. Recorte de capa em desktop baixo e sobreposição no celular | 55 testes de SiteView. 27 casos distintos no navegador, dos quais 14 repetidos após ajuste de capa móvel |
| Entrada e salvamento | Parâmetros duplicados, teste perdido no fallback, edição antes de leitura segura. Falha ao simular navegador sem URLSearchParams.size | Casos do HTML e da resposta 302, proteção do editor, recuperação e teste de compatibilidade em VM. Não equivale a aparelho antigo |
| Banco | Função de resumo ausente e captura aceita antes da primeira limpeza | PostgreSQL local, dados sintéticos, papéis simulados, concorrência, cota, expiração, consultabilidade, medição e reversão. Sem teste da infraestrutura hospedada |

### Revisores independentes

Escala de cada item com zero para ausente ou incorreto, um para parcial e dois para evidência suficiente no escopo local. As notas são avaliações de agentes independentes com Astra High. Não representam aprovação humana, de mercado ou jurídica. Nenhuma nota autoriza publicação.

| Perspectiva | Primeira revisão | Reavaliação | Critérios na reavaliação e ressalva |
| --- | --- | --- | --- |
| Produto e UX | 7/10 | 9/10 | Clareza 2, orientação 1, Dashboard 2, navegação 2, acessibilidade 2. Depois do parecer, o total por link passou a aparecer mesmo no modo presencial, com novo teste e captura |
| Engenharia e privacidade | 7/10 | 9/10 | Sessão 2, consentimento 2, entrada 1, recuperação 2, cobertura 2. Depois do parecer, protegida a propagação de teste em navegadores sem a propriedade size |
| Segurança e dados | 8/10 | 9/10 | Isolamento 2, minimização 2, deduplicação e cota 2, integridade 2, retenção e custo 1. Ainda falta comprovar o agendador em homologação |

### Reproduzir no desenvolvimento

Usar dados sintéticos e Chromium instalado. Executar uma configuração Playwright por vez com `npx playwright test --config e2e/establishment/NOME.config.ts`, substituindo NOME por `dashboard-presenca`, `atividade`, `atividade-publica` e `retorno`. Os três primeiros exercícios entram pela rota do produto com RPCs interceptadas, sem contato real. As capturas vão para `artifacts/visual-critique`. As configurações aceitam `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` para Chromium do sistema. Os testes de navegador e banco estão separados. O resultado de um não demonstra integração com PostgREST, Auth, CDN ou Maps reais.

A mudança de CTA mantém o histórico e altera a orientação. A casa sem agenda online continua podendo direcionar a visita ou conversa para o canal que já usa. Quem não responde à pesquisa não bloqueia o convite ou as ações. Aberturas não reconciliam grupos, clientes ou pagamentos. O teste de 30 dias proposto no primeiro ciclo ainda precisa acontecer. Verificar se o dono consegue divulgar, reconhecer uma contagem incompleta e explicar o que decidiu com ela, inclusive em semanas sem movimento. Não houve divulgação efetiva ou coleta de mercado.

### Fechamento do ciclo

- No código a97212c0, passaram typecheck, lint, build e a execução completa de `npm test -- --run --pool=threads --maxWorkers=2 --minWorkers=1`, com 3.159 testes em 393 arquivos. A primeira execução durante a edição falhou no cenário recém-adicionado de histórico. A execução limpa e os 129 testes dos cinco arquivos diretamente afetados passaram. O build avisou sobre o chunk vazio de Supabase e a importação estática e dinâmica de useStaffPerformance. O Graphify foi atualizado em cópia isolada para evitar alterações incidentais no repositório.
- As configurações de Início, gestão e site somaram 69 combinações de cenário e largura. Em regressão a 390 px, nove de dez casos do ciclo anterior passaram de primeira. O cenário Beauty perdeu o contexto de navegação durante uma captura e passou na repetição, junto com o teste do link Google. Também passaram as verificações adicionais de mapa, catálogo e larguras de 320 a 768 px.
- Em complemento, o roteiro de grupo adaptado de `e2e/group-booking.spec.ts` entrou pelo site com marca Google, recusou estatísticas e confirmou duas pessoas com profissionais diferentes em uma só chamada simulada e dois tokens. Nenhum evento estatístico foi observado. Uma primeira rodada com recarga de desenvolvimento perdeu a tela de horários. Com recarga desativada passaram Barber e Beauty em 390 px. As imagens da reserva mostram preços de serviços, sem inferência de pagamento.
- A entrega visual contém apenas amostras sintéticas. Os totais e datas dos cenários são independentes. Os testes locais não alteraram o Supabase remoto, empresas, perfis do Google, clientes ou campanhas.
