# Presença • da descoberta ao atendimento

Esta é a avaliação do primeiro ciclo. Para as alterações posteriores à versão 45eeafa2, consulte [atividade, privacidade e prévia do Dashboard](cenarios.md).

Base 55bd64a0. Diagnóstico pré-implementação, hipóteses e contrato de aceite (TLC).

O mapa Graphify está em 6af8a006. Conferimos os caminhos no código atual. O PRD ainda debate SEO e rotas já entregues em api/site-seo, site-boot e publish-establishment-site. /s/slug e serviço levam ao site, com fallback para book. SiteEditor e establishmentSite separam rascunho, liberação e publicação. sharing já gera QR e URLs marcadas. SiteView conserva origem na sessão e abre o booking real, mas todos os CTAs presumem reserva. A migração v2 já propaga referral_source. O CRM identifica cadastro, não descoberta. O checkout pode usar preço previsto e gerar registro sem método. Agenda oferece convite individual em detalhes de concluído, inclusive presencial. A migration 20261121083646 permite vários tokens por visita. PublicReview publica avaliação sem identificar o cliente. Não há painel de atribuição, vínculo com Google nem medição de tráfego comprovada.

Hipótese a refutar com donos em 30 dias, sem alterar oferta ou trial do Core. No dia 1, um dono leigo consegue publicar o caminho adequado à casa, conferir e copiar para Site no Google, sem segunda agenda. Na semana 1 reconhece atendimento via link mesmo com pesquisa ignorada. No dia 30 explica quantos vieram por link ou declaração e o que falta, e decide se manteria. Sem distribuição ou pouco volume, não concluir superioridade, incremento ou demanda. Zero clientes ativos declarados. Sem evidência humana. Parecer comercial inicial 4/10 (distribuição, ação, resultado, pós-visita e decisão, 0 ausente, 1 parcial, 2 demonstrado).

## Execução e testes a falhar primeiro

- [x] R1. Persistir ação e URL segura de avaliação em SiteConfig. Reutilizar Maps em contato. Validar host, formato, query e caminho. Descartar entradas inválidas. Preservar edição, prévia, SEO, URLs antigas. Testar presencial sem falso botão no detalhe, topo, lista, equipe, compartilhamento e SEO. WhatsApp só com destino. Sem catálogo, usar alternativa disponível.
- [x] R2. Guardar resposta opcional numa tabela privada RLS por visita, atômica e sem PII. Revalidar conclusão no token. Equipe ativa vinculada ou dono na sessão. Declaração de origem só na primeira visita, sem substituir informação. Histórico de atendimento anterior da mesma pessoa prevalece na classificação. Desconhecido sem evidência. Testar SQL com dois tenants e tokens reais do harness local, rollback.
- [x] R3. No convite, Google disponível com zero, uma ou cinco estrelas, sem referer, incentivo, redirecionamento automático ou pesquisa obrigatória. Canal AgendiX separado. Equipe pode registrar sem perguntar de novo. Compartilhamento só manual.
- [x] R4. Painel do dono, 30 dias, deduplicar grupo na reserva e serviços na visita individual. Sem cancelamentos ou faltas. Separar marca de link, declaração e registros financeiros com método explícito, valor e status verificáveis, cobrindo ausentes e conflitos. Sem soma entre conjuntos, sem contabilizar cliques. Estado vazio acionável.
- [x] R5. Validar jornadas sintéticas em Chromium 360, 390 e desktop, Barber e Beauty, sessões e modos suportados. Reprovar por vazamento, CTA falso, gating ou dados inflados. Rodar typecheck, lint, build, Vitest e avaliação independente. Sem publicação, ativação, mudança remota, automação ou agenda paralela.

## Resultado técnico

A página pública conserva slug, serviço, prévia, identidade e o agendamento embutido. A ação usa o Core quando há catálogo elegível, equipe e agenda habilitada. Sem isso, usa localização ou WhatsApp disponível. Um salão com agenda externa pode divulgar visita ou contato e manter a agenda que usa. Não há sincronização com terceiros. Não estimamos disponibilidade.

O dono reutiliza o endereço e Maps existentes e informa o link direto de avaliação em Textos. São aceitos apenas HTTPS em g.page/r/…/review ou search.google.com/local/writereview com placeid. A validação limita o destino, mas o dono precisa conferir a empresa correta. O link marcado de divulgação é para o campo Site do Google. O botão de reserva do perfil exige um caminho próprio que conclua o agendamento. Nenhum perfil é editado automaticamente.

Descoberta e atendimento são sinais separados. O Core já guarda a marca da sessão por slug e a transfere quando a assinatura da RPC suporta a origem. Ela pode ter sido compartilhada. A versão antiga da RPC continua aceitando reserva e pode perder a marca. “Site sem canal” identifica o caminho do site, sem atribuir um canal externo. O primeiro ciclo não tinha contagem de acessos ou cliques. O ciclo seguinte acrescentou contagem opcional por abertura e tipo de clique. Ranking, ROI e avaliações publicadas no Google continuam fora do relatório.

Na Agenda, o profissional responsável ou o dono abre um concluído. A Agenda filtra atendimentos da fila, então o Histórico da fila também oferece o convite em comandas encerradas com atendimento vinculado. A RPC valida de novo a empresa, o profissional e a conclusão. O convite do Core segue disponível sem Presença. A extensão exige módulo habilitado e site publicado. O compartilhamento é manual. Google aparece antes ou depois da avaliação do AgendiX, sem depender de resposta ou nota. No canal do AgendiX, nota e comentário podem aparecer publicamente. A declaração de origem fica em tabela privada com RLS, sem nome ou telefone adicional.

Há uma resposta por reserva individual ou atendimento avulso. A equipe pode registrar primeira visita sem origem. O cliente pode completar a origem ausente, ou marcar “Não informado” e encerrar a pergunta. Outra resposta não é substituída. O histórico anterior pela mesma empresa, cliente e dependente prevalece na classificação e o painel exibe divergências. Sem histórico nem declaração, o estado é desconhecido. Criar um cadastro não comprova primeira visita.

A janela móvel de 30 dias conta reservas identificadas pela data marcada já passada. Cada grupo conta uma vez e pelo menos uma pessoa atendida basta para o grupo ter atendimento. Para visitas conta a pessoa da reserva, com serviços concluídos, e cada avulso pela própria chave. A referência é a conclusão ou a data marcada se o registro antigo não tiver conclusão. Avulsos sem chave comum podem representar a mesma ida à casa. Não há união por telefone ou proximidade de horário.

O valor é a soma dos lançamentos de serviços vinculados, pagos e com meio explícito compatível em todos os serviços. Só entram parcelas do período. Excluímos produtos, pendências e duplicidades. Não usamos o preço de catálogo como substituto. Não há conciliação com o banco. O valor não mede o que teria acontecido sem o site.

## Avaliação independente

Revisões por agentes, sem pesquisa humana. Mapeamento econômico com Luna. Pareceres críticos com Astra High. Mesma escala de 0 a 2 por critério, com 0 ausente, 1 parcial e 2 demonstrado no material avaliado.

| Frente | Antes | Parecer mais recente | Fundamentação |
| --- | --- | --- | --- |
| Produto | 4/10 | 8/10 | Distribuição 2, ação 2, resultado 1, pós-visita 2, decisão 1. Faltava ver quantas primeiras visitas tinham link e encurtar o acesso aos resultados. |
| UX | 6/10 | 8/10 | Ação 2, convite 2, equipe 1, números 2, configuração 1. A equipe podia esquecer o registro. Faltava acesso ao link de avaliação no estado vazio. |
| Integridade | Bloqueado | Sem bloqueador no ambiente sintético revisado | Corrigidos histórico sem data de conclusão, valores fora da janela e detalhe de erro que podia devolver identificadores. |
| Engenharia | Ressalvas | Sem nota numérica | Contrato legado sem URL, ação com agenda desligada, oferta sem serviço e página sem HTML receberam correções e testes. |

Depois desses pareceres foram acrescentados o cruzamento de primeira visita informada com link, atalhos, a recusa explícita, a cobertura da fila e cenários adicionais de regressão. Não houve nova pontuação. Não existe aprovação humana ou evidência comercial. O teste de 30 dias acima é uma proposta, sem alteração de plano, preço ou campanhas.

## Evidências e reprodução

O commit 01939086 documentou a hipótese e os primeiros testes antes do código. Na base, falharam 6 casos unitários de 38, os 4 casos iniciais de navegador em 390 px e a asserção SQL da ação pública. A etapa seguinte reproduziu falhas de compatibilidade do convite antigo, de histórico e de serviço inválido. O histórico da fila também falhou antes do ajuste. No recorte final passaram 65 testes em seis arquivos. Os testes SQL cobrem tokens distintos, dono de outra empresa, anônimo, funcionário ativo e inativo, nota 1, recusa, falta, cancelamento, produtos e pagamentos ambíguos.

- Executar `npm run typecheck`, `npm run lint`, `npm run build` e `npm test -- --run --maxWorkers=2 --minWorkers=1`.
- Com Chromium instalado, executar `npx playwright test --config e2e/establishment/retorno.config.ts`. O navegador usa respostas sintéticas, incluindo Google e mapa, e abre o agendamento até o seletor de serviços. Os testes do dono simulam as respostas de publicação. Nenhuma reserva ou mensagem é enviada para serviços reais.
- Para o banco, usar somente instância PostgreSQL descartável vazia com autorização para criar papéis. Rodar `psql -X -f supabase/tests/presence_return.local.sql`. O script cria papéis e tabelas de teste e desfaz a migração no final. Jamais utilizar o rollback de teste em instância com dados. A execução aqui usou PostgreSQL 17.12 em socket local sem TCP e PGlite 0.6.4 em memória na mesma ordem, incluindo as migrações reais de convites, sites v1 a v4 e Presença. A função básica de criar horário é simulada, as funções que vinculam origem e convite são as do repositório. A autorização é simulada por papéis e contexto local. No PostgreSQL nativo, dois registros concorrentes em serviços da mesma reserva geraram apenas uma resposta e uma primeira visita. Não equivale à pilha Supabase completa com PostgREST, Auth e Edge Functions.
- As capturas ficam em `artifacts/visual-critique/presenca/retorno`. O conjunto visual inicial foi capturado separadamente em 390 px. As amostras exibidas no navegador não são uma consulta ao banco do teste SQL.

Os 30 cenários Chromium passaram em 360, 390 e 1280 px. O dono foi exercitado em Barber escuro e Beauty claro. No site público foram exercitados os dois modos em cada nicho. Os seis cenários de contato foram repetidos com verificação da cor computada do fundo. Em separado, passaram oito regressões em 390 e 1280 px, cobrindo oferta e profissional, RPC pública e privacidade, fallback legado e autosave por empresa com liberação pendente. Uma tentativa anterior foi interrompida por recarga do servidor local no meio da edição. As capturas finais são de execuções verdes.

## Referências de implementação

As decisões de acesso seguem a documentação de [funções no Supabase](https://supabase.com/docs/guides/database/functions) e [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security). Para a experiência do cliente consultamos as orientações do Google sobre [pedidos de avaliação](https://support.google.com/business/answer/3474122) e [links do Perfil da Empresa](https://support.google.com/business/answer/13769188).

## Fechamento local

Typecheck, lint com limite zero de avisos, verificação de dívida visual, build e inspeção de strings passaram. Vitest passou com 3.094 testes em 391 arquivos. O build ainda registra avisos do Rollup sobre anotações do Zod, chunk vazio e uso misto de importações. Há avisos do React na suíte geral. Não foram alteradas dependências do projeto. O ESLint adicional dos dois arquivos de navegador com `--no-ignore` passou. A atualização local do Graphify com suporte a SQL usou uma cópia isolada do código da branch. O grafo gerado de todo o repositório ficou fora do diff funcional.

Antes de liberar, validar o contrato contra a pilha completa de homologação e o catálogo real de permissões, conferir a atualização dos metadados existentes e medir o custo da consulta com volume representativo. A revisão não autoriza implantação, envio de mensagens ou mudança em contas.
