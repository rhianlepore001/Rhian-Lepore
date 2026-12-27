# Presença — Pré-renderização estática, `/s/:slug` e `sitemap.xml`

## Arquitetura
1. No momento de publicar ou despublicar em **Ajustes → Meu site**, `publishOwnerSite` / `unpublishOwnerSite` ([services/establishmentSite.ts](../../services/establishmentSite.ts)) invocam a Edge Function `publish-establishment-site` (`verify_jwt = true` em [supabase/config.toml](../../supabase/config.toml)).
2. A Edge Function gera HTML estático completo (título, descrição, `canonical`, Open Graph, Twitter Cards, Instagram, JSON-LD `HairSalon`/`LocalBusiness` e resumo semântico sem nenhuma menção ao AgendiX) e grava no bucket público `published-sites` (`sites/<slug>.html` e `sites/<slug>/servico/<id>.html`), além de atualizar `sitemap.xml` via `public.list_published_site_slugs()`.
3. Navegadores humanos recebem o boot leve `/presenca/site-boot.js` (compatível com CSP `script-src 'self'`, sem script inline) que redireciona imediatamente para `/#/site/<slug>` preservando `?origem=`. Rastreadores (Google, WhatsApp, Instagram) leem diretamente as meta tags, links e JSON-LD da resposta HTTP 200.
4. Como o domínio `supabase.co` converte respostas HTML/XML em `text/plain`, a entrega pública é feita pela função serverless da Vercel [`api/site-seo.ts`](../../api/site-seo.ts) (via [`api/_lib/siteSeo.ts`](../../api/_lib/siteSeo.ts)), roteada por [vercel.json](../../vercel.json):
   - `/sitemap.xml` → `/api/site-seo?kind=sitemap` (`Content-Type: application/xml; charset=utf-8`)
   - `/s/:slug` → `/api/site-seo?kind=site&slug=:slug` (`Content-Type: text/html; charset=utf-8`)
   - `/s/:slug/servico/:serviceId` → `/api/site-seo?kind=service&slug=:slug&serviceId=:serviceId` (`Content-Type: text/html; charset=utf-8`)
   - Todo o restante fora de `/assets/` e `/api/` continua indo para `/index.html` (SPA intacto).
5. Sem HTML no bucket, a função da Vercel consulta `get_public_establishment_site` com a chave pública. Para site publicado, ou se a consulta estiver indisponível, usa um `302` com `Cache-Control: no-store` para `/#/site/<slug>` ou `/#/site/<slug>/servico/<id>`. Assim o cliente encontra a ação da casa durante a geração do HTML. Se a consulta confirmar ausência de publicação, o destino legado continua em `/#/book/<slug>`. Os dois caminhos preservam `?origem=` válido. Slugs reservados ou malformados retornam `404`.
6. A Edge Function opcional `serve-establishment-site` tem `verify_jwt = false` em [supabase/config.toml](../../supabase/config.toml). Ela conserva o redirecionamento legado direto para a reserva quando falta HTML. A rota de produção definida em `vercel.json` utiliza a função do item 4.
7. No Perfil da Empresa, o endereço de divulgação marcado com `?origem=google` vai no campo **Site**. Use **Agendamento** somente para um destino que permita concluir uma reserva diretamente. Alterações na ação e no link de avaliação passam a valer na publicação. O link de avaliação é entregue pelo convite de atendimento concluído. Não aparece no HTML de descoberta. Metadados personalizados já escritos pelo dono precisam de conferência quando a modalidade muda.

## Ambientes e falha fechada

A arquitetura de HTML público acima vale para produção. O build do Vite e a função Node usam a mesma decisão em `scripts/presenceDeployment.ts`. Configurar explicitamente o contexto de implantação da Vercel no build e na execução. Conferir as duas origens e o projeto da chave no gerenciador protegido, sem registrar valores. Chaves publicáveis opacas não identificam o projeto pelo formato. Confirmar o vínculo separadamente antes da homologação.

| Contexto | Destino e condição | Comportamento |
|---|---|---|
| Produção | `VERCEL_ENV=production`, destino padrão ou production, domínio agendixstudio.com com ou sem www, projeto oficial | HTML e XML públicos. Sem arquivo, consulta o estado. Se a leitura falhar, usa a página relativa do site. |
| Preview | `VERCEL_ENV=preview`, destino padrão, preview ou staging. A API só admite o host vercel.app do deployment ou alias da branch informado pela plataforma e o projeto de staging | Sem leitura de HTML compartilhado. Sitemap vazio, noindex e no-store. Consulta o estado no staging e redireciona para a SPA local. Falha de consulta retorna 503. |
| Dados ausentes ou contraditórios | URL do navegador ausente, outro projeto, conflito com a URL do servidor, porta, caminho, chave inválida ou ambiente incorreto | Bloquear o build gerenciado ou responder 503 sem consultar o Supabase. Não usar o host da requisição para escolher o banco. |

A entrada direta via hash verifica a compatibilidade do host com o projeto antes de inicializar a aplicação. O navegador recusa imagens do outro projeto no Presença. Os links locais de teste do editor usam a origem local. A função de publicação só gera arquivos no par oficial de projeto e domínio. Um salvamento no banco de staging pode ter sucesso com `sharePageSynced=false`. Manter imagens de teste relativas até validar a regra SQL do Storage de homologação. Exercitar a geração de HTML e sitemap em laboratório privado, sem bucket compartilhado.

O teste de isolamento está em `test/api/presenceIsolation.test.ts`. Antes de implantar, verificar também o host recebido após o rewrite real, a identidade do artefato carregado inclusive com service worker, a proteção da Vercel e a ausência de integrações de produção nos dois lados. Um build de produção entregue sob vercel.app fica bloqueado. Não usar esse alias para testes com escrita.
