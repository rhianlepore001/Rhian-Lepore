# MEMORY.md — Estado do Projeto (memória compartilhada)

> Memória de projeto compartilhada entre máquinas/sessões do Claude Code (local + VPS).
> Mantenha-o atualizado conforme o trabalho avança. Datas em formato absoluto.
>
> ⚠️ **Repo PÚBLICO.** NUNCA coloque aqui segredos, chaves, tokens, connection strings,
> nem detalhes exploráveis de segurança (vetores de RLS, vulnerabilidades específicas).
> Detalhes sensíveis ficam fora do versionamento.

---

## Landing — reformulação mobile-first "A Bancada Viva" e estabilização de testes no CI (15 Dez 2026)

- **Redesign UI/UX mobile-first (Cofre AgendiX preservado)**: landing (`/`, `/#/landing`, `/#/demo`) refatorada mantendo `design-system/tokens.css`, tipografia `Sora` + `Inter`, paleta e alternância de segmento `barber` / `beauty` sem overflow horizontal entre `320px` e `1440px` (avaliação crítica `9.59/10`, zero achados P0/P1).
- **Componentes e interatividade**: hero com bancada viva interativa, showcase bento de módulos do app, comparador visual Antes/Depois, simulador de ganhos e FAQ/história preservando integrações com `MarketingConsent`, Meta Pixel e rotas de autenticação (`Login.tsx` e `Register.tsx` intactos).
- **Estabilidade temporal no CI**: `test/components/ClientBookingCard.test.tsx` e `test/components/AgendaBlockForm.test.tsx` passaram a congelar apenas `Date` via `vi.useFakeTimers({ toFake: ['Date'] })` para evitar falhas por avanço de data em fixtures fixas, levando a suíte Vitest completa a 100%.

## Landing — redesign tipográfico e visual (Sora + Inter, neutros aquecidos, navbar clara e correção de cookies) (3 Dez 2026)

Tipografia da landing migrada de `Chivo + Plus Jakarta Sans` para `Sora 600` (`/presenca/fonts/sora.woff2`) + `Inter` (`/landing/fonts/inter-latin-variable.woff2`), sem Google Fonts externo (`styles/landing-fonts.css`, `index.html`). Paleta fria ardósia substituída por neutros aquecidos (`#ffffff`, `#f6f4ef`, `#141413`, `#57534e`, `#e7e5e0`) com micro-acento contextual por nicho (`#8b6914` Barbearia / `#6d28d9` Salão, todos os pares >= WCAG AA). Navbar simplificada em faixa clara translúcida (`68px`, símbolo `/img/logo-agendix-light-256.webp` + wordmark `AgendiX`, 4 links desktop e `"Criar conta para salão"` preservado no menu mobile). Hero balanceado verticalmente com palco suave `#f6f4ef` exibindo o aparelho inteiro sem corte da barra inferior; corrigidos bugs de especificidade em `.landing-offer-line`/`.landing-text-link`, tamanho da citação em `Nossa história` (layout editorial em 2 colunas sem monograma `RL`), grade 3×2 sem aba órfã na Demonstração, cards limpos em `#produto` (sem `border-left` documentação), sombra suave em `#presenca` e estilização do botão compacto `Preferências de cookies` em `styles/cookie-compact.css` sem faixa branca sob o rodapé escuro (`components/MarketingConsent.tsx`). Verificações: `typecheck`, `lint` (`check-design-debt` ok), `build` (`check-bundle-strings` ok), Vitest completo (**376/376 arquivos · 2.941/2.941 testes**) e Playwright `e2e/site-v2/site.spec.ts` (**25/25**). `pages/Login.tsx`, `pages/Register.tsx`, onboarding, Stripe, banco e `api/` intocados. `graphify` não está instalado neste ambiente.

## Landing — Início na dobra, Hora de cadeira principal, Clientes inativos, vídeo do site demo e demo sem erro de lembretes (2 Dez 2026)

Branch `feat/landing-inicio-hora-site-demo` (publicação em produção via PR para `main`). Na dobra inicial da landing (`index.html`, `pages/Landing.tsx`, `components/landing/LandingShellBridge.tsx`), a prévia trocou Agenda por **Início** (`phone-{barber,beauty}-dashboard.webp` + `phone-barber-dashboard-lcp.webp` 600×1222 com `srcset` 990w) com `Próximo atendimento` e horários em `Depois` sempre preenchidos nos dois nichos (`lib/demo/seed.ts` mantém os últimos 3 horários do dia como `Confirmed`, e `pages/Dashboard.tsx` suprime o alerta noturno na demo). Na seção «A cadeira, o caixa e a equipe.» (`components/landing/FeaturesShowcase.tsx`, `styles/landing.css`), **Hora de cadeira** (`Hora de atendimento` no Salão) virou a opção principal, **Agenda** saiu da lista de gestão e **Financeiro** ficou ao lado (`Hora de cadeira → Financeiro → Comissões`), com abas em linha única em 390 px nos dois nichos e remoção da duplicação mobile. Em «Quem sumiu, você chama de volta.», os prints exibem `clientes?filter=Inativo` (`pages/Clients.tsx` sincroniza o query param e `pages/Demo.tsx` preserva `location.search` ao alternar nicho). Em «Seu site, com o agendamento incluído.», o vídeo e o pôster mostram o site público das demos (`/#/site/demo-corte-fino` e `/#/site/demo-studio-aurora`, `demo-site-{barber,beauty}.mp4` + `phone-{barber,beauty}-site.webp`, sem CTA duplicado na capa e com `gap: 5px` corrigido no `figcaption` em `styles/establishment.css`), substituindo `demo-book-{barber,beauty}.mp4` e `phone-barber-agenda-lcp.webp`. Na simulação (`lib/demo/client.ts`, `services/tomorrowReminders.ts`), implementados os RPCs e tabelas faltantes para eliminar completamente o erro de lembretes na Agenda e no agendamento online. Todas as 16 telas do app foram recapturadas em 390×794 @3x → 990×2016 (relógio fixo 18 Dez 2026 12:40 BRT). Eval crítico independente de design (Rodada 3): **APROVADO com 9,8/10** (todas as 6 dimensões entre 9,7 e 9,9; 0 P0/P1). Verificações: `typecheck`, `lint`, `build`, Vitest (376 arquivos / 2.941 testes) e Playwright `e2e/site-v2/site.spec.ts` (25/25). `pages/Login.tsx`, `pages/Register.tsx`, onboarding, Stripe, banco e `api/` intocados. `graphify` não está instalado neste ambiente.

## Presença — redesign r3 no site público (2 Dez 2026, rascunho)

Branch `cursor/presenca-redesign-r3-a493`, PR #271 em rascunho contra `main`, sem merge e sem deploy. O site público (`SiteView` + `styles/establishment.css`) ganha carrossel de serviços com foto grande e botão que abre o agendamento já com o serviço, carrossel de avaliações, fileira compacta da equipe e mosaico com lightbox em tela cheia. Movimento só com `transform`/`opacity`; `prefers-reduced-motion` volta para rolagem nativa. Selos de demonstração, barra «Agendar agora» e fotos/logos que já estavam no repo ficam. Serviço sem foto começa pelo nome, sem a faixa de 192 px. A «Barba» da demo usa a foto da navalha (`galeria-05.webp`); o retrato fica só no André. No celular, a seção de avaliações reserva 69 px acima da barra fixa. Login, cadastro, onboarding, Stripe, `api/`, banco, migrations e RLS intocados. `graphify` não está instalado neste ambiente.

## Landing no ar e corte da Presença no celular (2 Dez 2026)

O PR #269 entrou na `main` em `ab69b6211d34ffa021a93311bb6ea39117e9a78b` (2 Dez 2026, 07:42:57, Lisboa) e o deploy de produção `dpl_3t8q3oRy5JiqD5Zwy7G8z9uGU2YB` ficou pronto às 07:43:42. A correção do corte no celular está na branch `cursor/presenca-mobile-overflow-0d55`, sem merge. Em 412 px a grelha de «Seu site, com o agendamento incluído.» crescia para 456 px porque as abas «Ver tela de…» impunham a largura mínima da coluna; o `overflow-x: clip` escondia a rolagem, o parágrafo passava da direita e o telemóvel, centrado nessa coluna, saía do ecrã. A coluna passou a `minmax(0, 1fr)` e o telemóvel a `min(100%, 366px)`. Login, cadastro, onboarding, Stripe, banco e `api/` intocados. `graphify` não está instalado neste ambiente.

## Landing bare, rodada 4 (2 Dez 2026, publicada)

Branch `cursor/landing-bare-r3-0d55`, mesmo PR #269. No desktop a demonstração volta ao telemóvel de 390×794: em 1440×900 e 1920×1080 o quadro mede 390×794 e `aspect-ratio` 390/794. O texto fica sticky; o vão abaixo dele é 280 px no 1440 e 312 px no 1920, menor que o bloco de texto (482 px). No 390 o quadro fica 350×713, na mesma proporção. Convidado em `/` e `/#/` monta a landing direto e não pede o chunk do app nem Google Fonts. Sessão salva continua abrindo o app. Os ícones da landing não entram no pacote de 582 kB: a rede pede `landing-icons` (8 kB) e `lucide-core` (2 kB). Lighthouse mobile simulado no preview local, 3 corridas em `/`: desempenho 99, 99 e 99; LCP 1,96 s, 1,96 s e 1,96 s; CLS 0. Em `/#/`: 100, 99 e 100; LCP 1,81 s, 1,96 s e 1,81 s; CLS 0. O elemento de LCP continua `img#landing-lcp`. Login, cadastro, onboarding, Stripe, banco e `api/` intocados. `graphify` não está instalado neste ambiente.

## Landing bare, rodada 3 (1 Dez 2026, draft)

Branch `cursor/landing-bare-r3-0d55`. A landing em `/#/landing` mostra o app sem moldura (cantos, borda `#DBE1E7`, sombra leve). `?phone=frame` ainda desenha a moldura. Telas recapturadas a 330 CSS px @3x nos dois nichos, inclusive comissões e resultados por hora. Vídeos mudos da demo real, cerca de 11,6 s: barbearia 136 KB, salão 140 KB. Corpo em Plus Jakarta Sans auto-hospedada; títulos em Chivo. O aviso de cookies da landing é o `MarketingConsent` compacto. A dobra (título, subtítulo, CTA e a agenda de 14 KB) fica no HTML e o React a conserva no mesmo lugar. A landing é um chunk separado; a rota não baixa o bundle do app. No preview local de 2 Dez 2026, Lighthouse mobile simulado, 3 corridas: desempenho 99, 100 e 99; acessibilidade 100; LCP 1,96 s, 1,81 s e 1,96 s (mediana 1,96 s); CLS 0; o elemento de LCP é a imagem da agenda. No 390 o celular tem 316 px. Com o aviso aberto, a parte visível do celular é 33% em 320×640, 36% em 360×740 e 57% em 390×844. Em 1440×900 ficam 714 px de altura visível. O menor texto da captura (11 px no app) rende cerca de 10,5 px no 390 e 13,4 px no 1440. Login, cadastro, onboarding, Stripe, banco e `api/` intocados. A nota visual fica com o Bob. Na revisão de 8,5 (1 Dez 2026), o texto dos botões voltou ao branco sobre `#202833` (o `a` herdava o cinza), o primeiro frame da landing ficou branco, a landing não pede Google Fonts, os capítulos da Presença cabem em 320/390, o H2 do fecho subiu para 24 px no celular e 32 px no desktop, e a nota “4,9 · 214 avaliações” do site de exemplo virou “Nota de exemplo”. Na revisão de 8,8 (2 Dez 2026) o H2 «O site, aberto.» fica no tamanho dos outros títulos de seção, o H1 cabe em duas linhas no 360 e no 768, o aparelho aparece mais no 320×568 com o aviso aberto, o contraste dos índices e das legendas sobe, o vão da Presença e da demonstração no 1440 aperta, as partículas saem da landing, o tema volta a `#121212` fora dela e a seta de «WhatsApp» não fica numa linha só. `graphify` não está instalado neste ambiente.

## Landing — quatro ofertas (1 Dez 2026)

Branch `cursor/landing-quatro-propostas-264c`. A landing conta site com agendamento, fila, clientes e gestão, na paleta já publicada (branco, `#202833`, `#475569`, `#536174` / `#3c4b5d`, `#f3f5f7`, `#dbe1e7`). O primeiro viewport mostra o agendamento do cliente sobre a foto de ofício e a linha “Site com agenda. Fila. Clientes. A gestão do dia.” O menu desktop aponta para essas quatro cenas. A fila fica na faixa de tinta; clientes no papel; gestão na foto da equipe com os atalhos de agenda, financeiro, comissões e resultados por hora. A demonstração e o fechamento ficaram claros. Login, cadastro, onboarding, Stripe, banco e `api/` intocados. Em 320×568 o banner de cookies ainda cobre a base do celular; o título da tela de agendamento continua visível. Avaliação de acabamento: 9,5, veredito aceitar. Typecheck, lint, build, 2.914 testes e 17 Playwright de `e2e/site-v2` passaram. `graphify update .` não foi rodado neste ambiente.

## Lembretes de amanhã no WhatsApp (1 Dez 2026, draft)

Branch `cursor/lembretes-amanha-whatsapp-8a87`, PR #267. Cartão na Agenda, só no dia de hoje e recolhido, para avisar um a um quem vem no dia seguinte. Abre o WhatsApp com o texto pronto (modelo "Lembrete de amanhã"). Remarcar o horário tira a marca de lembrado e o último envio da lista; trocar só o profissional mantém. Modelo desligado: o dono vê "Desativado em Ajustes" e o atalho; o profissional não vê o cartão. Não envia sozinho e não usa a API da Meta. A migration `supabase/migrations/20261201164734_appointment_whatsapp_reminders.sql` foi aplicada em produção como versão `20261201164734`. O rollback em `docs/rollbacks/` não foi executado. O rollback apaga textos personalizados desse modelo novo. A função já está no banco; o cartão aparece no site depois do deploy. Login, cadastro, onboarding, Stripe e `api/` intocados. Publicação aprovada pelo Rhian.

## Landing pública — paleta neutra (30 Nov 2026)

Branch `cursor/landing-site-premium-785f` (PR #266), ainda em `origin/main` `5e764bb7`. Bob recusou a rodada noite/latão. O Rhian manteve a estrutura e trocou a cor: a página fica branca, texto `#202833`, cinza `#475569`, destaque `#536174` / `#3c4b5d`, superfície `#f3f5f7`, linha `#dbe1e7`. Barbearia e Salão mudam título, foto e a tela do app, não a cor da página. O aviso de cookies existente não cobre o botão de criar conta nem o celular no desktop 1280 nem no 390. Login, cadastro, onboarding, Stripe, banco e `api/` intocados. Eval em `docs/landing/eval-site-premium.md`. O hero usa a mesma coluna das outras seções, o texto da demonstração encosta no topo do celular e a seta da lista abre a aba correspondente. Confirmação só com Grok 4.7 high, sem Composer e sem Sonnet. Aguarda revisão do Bob e OK do Rhian.

## Presença — visita pública em torno da foto da casa (27 Nov 2026)

Branch `cursor/presenca-experiencia-casa-634c`. Só o site público (`SiteView` + `styles/establishment.css`). A foto fica limpa no topo; nome, bairro, um Agendar e a oferta ficam na faixa sólida embaixo. Serviço com foto e preço, equipe em retrato cheio no celular, avaliação com a frase em destaque. O aviso de demonstração foi para o rodapé. Uma animação na foto do topo, parada com `prefers-reduced-motion`. Login, cadastro, Stripe, banco e o fluxo de agendamento ficaram intocados. Verificações: typecheck, lint, build, Vitest (371 arquivos / 2.872 testes) e Playwright do estabelecimento (28/28).

## Presença — localização exata com mini mapa, autosave e Passo 4 acionável (26 Nov 2026, draft)

Branch `feat/presenca-mapa-autosave-ux` (a partir da `main` `20adeec9`), novo PR em **draft**:
- **Localização exata no editor + mini mapa público (`lib/establishment/location.ts`, `SiteEditor`, `SiteView`, `prerender.ts`, `publish-establishment-site`):** em "Contato e endereço", o gestor edita o endereço completo (sincronizado ao cadastro na publicação, nunca no rascunho), ponto de referência e link/coordenadas opcionais do Google Maps com parser tolerante e cartão de confirmação. No site público e em `/s/:slug`, exibe mini mapa em `<iframe>` seguro gerado exclusivamente por coordenadas/endereço sanitizados (inicia bloqueado contra scroll trap, com alternância `Explorar mapa` / `Bloquear mapa`), ponto de referência e botão `Como chegar`. `vercel.json` inclui `https://www.google.com` em `frame-src` apenas dentro de `Content-Security-Policy-Report-Only`.
- **Autosave automático em rascunho (`SiteEditor`):** salvamento automático com debounce + single-flight + flush ao trocar de passo, ocultar aba (`visibilitychange`/`pagehide`) e desmontar, com pílula discreta de status (`Salvando rascunho…`, `Salvo automaticamente`, ou erro com `Tentar novamente`). Proteção de saída armada somente quando há envio em andamento ou erro, respeitando cancelamento e descarte explícito (`Sair sem salvar`).
- **Passo 4 acionável com liberação pendente:** substitui botões desabilitados por orientação clara de que o rascunho já está salvo automaticamente e oferece CTA direto `Solicitar liberação no WhatsApp` (linguagem direta e sem termos técnicos) ao lado de `Ver prévia em tela cheia`.
- **Banco (SQL v3 + rollback):** nova migration aditiva `supabase/migrations/20261126120000_establishment_sites_v3_location.sql` + rollback `docs/rollbacks/20261126120000_establishment_sites_v3_location.rollback.sql`, testados em PostgreSQL 17 local (**não aplicada em produção**).
- **Verificações e revisões independentes:** `typecheck`, `lint` (`check-design-debt` ok), Vitest (**370 arquivos / 2.863 testes**), `build` (`check-bundle-strings` ok), PostgreSQL 17 (v1+v2+v3 + rollback 2x + reaplicação), `deno check` e Playwright (**26/26** em 390px/1280px, cobrindo também 320px/768px). Validação crítica, segurança, eficiência (0 P0/P1) e crítica visual (**9,7/10** geral, superfícies entre **9,6 e 9,8/10**) aprovadas. Login, cadastro, onboarding, Stripe e migrations v1/v2 intocados.

## Presença — entrega final pós-revisão do PR #258 (26 Nov 2026, draft)

Branch `feat/presenca-site-completo`, PR #258 (draft). Fechamento completo da revisão técnica e visual:
- **SEO/OG via Vercel (`api/site-seo.ts` + `vercel.json` autorizados nesta branch) e `supabase/config.toml`:** rewrites `/sitemap.xml`, `/s/:slug` e `/s/:slug/servico/:serviceId` servem o HTML/XML pré-renderizado com `Content-Type`, cache e headers de segurança preservando o SPA fallback `/((?!assets/)(?!api/).*)`. `instagram_handle` adicionado ao pré-renderizado; JWT explicitado em `supabase/config.toml` (`publish-establishment-site` com JWT; `serve-establishment-site` sem JWT).
- **Segurança de mídia, Storage e rascunho:** validação travada exclusivamente no projeto `lcqwrngscsziysyfhpfj.supabase.co` e buckets reais (`galleries`, `membership_plan_photos`); limpeza segura de logos substituídos/removidos também ao salvar rascunho (protegendo eventual logo publicado até nova publicação) e aviso de alterações não salvas na navegação interna dentro do `<HashRouter>`.
- **Polimento UX e fotos demo:** nova hero da barbearia sem letreiro deformado e pares antes/depois coerentes com a mesma pessoa em cada nicho (`public/presenca/rhian/*`); Passo 1 unificado em "Estilo e fundo do site", prévia clara do logo sobre o fundo real do topo e Passo 4 focado em publicar, link, QR Code e Google.
- **Auditoria e notas finais:** auditoria de segurança **APROVADA** (0 P0/P1); eval visual independente (Rodada 7) **APROVADO** com **9,64/10** de média (Barber **9,7**, Beauty **9,7**, Cadastro Mínimo **9,6**, Agendamento **9,6**, Painel "Meu site" **9,6**). Migration v2 não aplicada em produção; `20261124133813_establishment_sites.sql`, `SettingsLayout.tsx`, login, cadastro, onboarding e Stripe intocados.

## Presença — revisão pós-PR #258 e pré-render SEO `/s/:slug` (26 Nov 2026, draft)

Branch `feat/presenca-site-completo`, PR #258 (draft). Rodada de correções sobre os 13 itens da revisão independente:
- **Banco e Storage:** `20261124133813_establishment_sites.sql` e `components/SettingsLayout.tsx` restaurados exatamente como na `main`. Nova migration `20261125180000_establishment_sites_v2.sql` (+ rollback e testes SQL no PG17 local, **não aplicada em produção**): `get_public_establishment_site` completa, lista estendida de slugs reservados (`admin`, `app`, `www`, `blog` etc.), validação para uploads próprios no Storage (URL externa removida do editor; remoção segura de logos antigos após publicação), gravação da origem (`?origem=`) no agendamento online e RPC de sitemap.
- **SEO pré-renderizado `/s/:slug`:** `lib/establishment/prerender.ts`, Edge Functions `publish-establishment-site` e `serve-establishment-site`, `public/presenca/site-boot.js` e canonical/compartilhamento em `/s/:slug`; `vercel.json` **não** foi alterado (proposta documentada em `docs/presenca/seo-prerender.md` aguardando OK explícito do Rhian). Guia operacional de liberação manual em `docs/presenca/ativacao-manual.md`.
- **UI/UX e fotos demo:** fotos demo em `public/presenca/rhian/` convertidas para WebP (54–144 KB); barbearia com identidade urbana escura própria; antes/depois com fotos distintas; editor simplificado em 4 passos (`1. Visual`, `2. Textos`, `3. Fotos`, `4. Divulgar`), aviso de alterações não salvas e apenas 1 estilo marcado `Recomendada` por nicho; prévia ao vivo estabilizada com `transform: scale`.
- **Auditoria e notas finais:** auditoria independente de segurança **APROVADA**; eval visual independente (Rodada 6, mobile 390/320 e desktop 1280, claro/escuro) **APROVADO** com **9,58/10** de média (**9,6/10** nas 4 superfícies públicas/agendamento e **9,5/10** no Painel "Meu site"). Login, cadastro, onboarding e Stripe permaneceram intocados.

## Presença — site público completo e editor para leigos (25 Nov 2026, draft)

Branch `feat/presenca-site-completo` (a partir da `main` `2563a7a5`). Entrega completa do módulo Presença alinhada ao PRD:
- **Site público desconectado do AgendiX:** zero menções à marca no site, metadados e avisos legais próprios em diálogo nativo; suporte a **logo** (`Logo + nome`, `Só o logo`, fallback em erro e monograma sem logo), 3 presets independentes do nicho (`urban`, `editorial`, `salon`), filtro de categorias, lightbox na galeria, seção Clube com detalhes do plano, ponto de referência e cartão cartográfico de localização com link de rota (preservando CSP global em `vercel.json`) e embed de agendamento com paleta por preset/serviço.
- **Painel Ajustes → Meu site para donos leigos:** gerenciador de **logo** (`LogoPicker` + `uploadSiteLogo` no bucket `logos` até 5 MB/512 px), prévia ao vivo celular/desktop/tela cheia sem travar o scroll mobile, checklist de completude, edição simplificada sem códigos técnicos expostos, prévia do Google, canais de compartilhamento e QR Code para baixar ou imprimir plaquinha.
- **Qualidade e verificações:** revisões independentes de eficiência, segurança e eval visual aprovado com **9,6/10** em todas as 5 superfícies (320/390/768/1280, barber e beauty, claro e escuro); `typecheck`, `lint`, Vitest (365 arquivos / 2819 testes), `build`, Playwright E2E (26/26) e teste SQL em PostgreSQL 17 aprovados.
- **Pendências para aprovação do Rhian:** aplicar migration `20261124133813_establishment_sites.sql` no ambiente remoto após revisão; decidir sobre Edge Function de SEO/meta tags para bots em `/s/:slug` e domínio próprio. Login, cadastro, onboarding e Stripe permaneceram intocados.

## Presença — mescla com Site-Agendix (24 Nov 2026, draft)

Branch `feat/site-estabelecimento`, PR #256. O fundador publicou uma direção melhor em `rhianlepore001/Site-Agendix`. O template mescla essa direção com o modelo configurável, demos, painel Meu site e iframe AgendiX. Sem Gemini, sem `server.ts`, sem chaves.

Rodada Bob: hero/Serviços alinhados ao header no desktop; oferta do salão sem repetir título+condição (`offerDisplay`); faixa de demo discreta (eval a ignora); CTA do header oculto no celular quando a barra fixa existe; wordmark numa linha com presença; dobra mobile mostra indício de Serviços. Prints em `/opt/cursor/artifacts/presenca/comparacao/`. Eval 9,5/10 (faixa de demo desconsiderada).

Rodada Rhian 17:24: primeira versão aprovada. Painel Meu site ganhou cor de fundo (recomendadas AgendiX + personalizada, contraste avisado/ajustado) e prévia ao vivo com celular/computador, sem perder os controles no telefone. Prints em `/opt/cursor/artifacts/presenca/painel/`. Eval do painel 9,6/10.

Rodada Rhian 18:49: prévia no celular do dono maior (headline + lede visíveis, não mais faixa de ~150 px) e botão Ver em tela cheia com Voltar ao editor. Desktop intacto. Eval 9,6/10. E2E 24/24. Migration **não aplicada**. Login/cadastro/onboarding/Stripe/tracking intocados.

## Meta Pixel — engajamento da landing (23 Nov 2026, draft)

Branch `cursor/meta-landing-engajamento-a592`. Amplia remarketing em `/#/landing`: SectionView, Scroll25/50/75/90, TimeOnPage15/30/60/120s, DemoStart/ScreenView/Complete (iframe via postMessage), NichoSwitch, FAQOpen, WhatsAppClick, CTAClick com `cta_position`. Edge `meta-capi` atualizada na allow-list (sem deploy neste PR). Cadastro: StartRegistration + Lead + CompleteRegistration já existentes; sem StartTrial. Verificações: typecheck/lint/build + testes Meta + e2e meta-pixel. Docs: `docs/meta-pixel.md`.

## Acesso à vitrine do agendamento (21 Nov 2026)

A aba Produtos tem link direto para visitantes e clientes com sessão. A busca da aba é independente da busca de serviços. Em Configurações → Agendamento, a vitrine publicada tem um atalho para conferir o que o cliente vê. A configuração de visibilidade e a disponibilidade em estoque controlam os itens exibidos.

## Fotos do espaço e avaliações verificadas (21 Nov 2026)

A galeria do agendamento abre expandida. A média, a contagem e os comentários do cabeçalho vêm das avaliações do Agendix. O cliente pode avaliar uma vez após o atendimento concluído no Histórico quando fez a reserva no mesmo navegador. A Agenda permite compartilhar um convite individual para atendimentos elegíveis, inclusive os anteriores à mudança. O formulário aceita nota de 1 a 5 e comentário opcional, com publicação sem nome ou telefone do cadastro. Migração de avaliações incluída em `20261121083646_verified_booking_reviews.sql`. A avaliação independente de UX deu 9,6/10. O validador técnico aprovou 57 verificações no banco isolado.

## Agendamento online e Minha Área (21 Nov 2026)

O cliente tem acesso ao catálogo de produtos nas duas telas, e o Clube ganha destaque quando há planos ativos. A versão de produção preserva a vitrine de consulta com fotos e descrições de produtos. Em Configurações → Clube, o dono pode adicionar, trocar ou remover a foto de um plano. A revisão independente aprovou a UX com 9,5/10 após verificar 24 estados de tela. A migration `20261121080445_membership_plan_photos.sql` passou em 18 verificações locais de SQL e RLS. A migração de fotos integra a mesma publicação das avaliações.

## Landing mobile 2.0 (17 Nov 2026)

Prévias das seis telas do AgendiX em molduras de celular, com capturas reais de Barber escuro e Beauty claro e dados fictícios. Azul ardósia na landing e nas molduras. A demo abre em tela cheia em telas estreitas e carrega sob demanda dentro da moldura em telas largas. A incorporação usa `/demo-preview` com `SAMEORIGIN` e mantém a mesma simulação isolada. A landing usa `/landing` e `/#/landing`, com login na raiz para visitantes. Ver `docs/site-v2.md`.

## Imagens próprias da landing (17 Nov 2026)

As duas fotografias de banco visíveis na landing foram substituídas, a pedido do usuário, por imagens geradas com imagegen para a gestão em barbearia e a colaboração no salão. WebP responsivo em duas larguras por cena; originais preservados fora do repositório e procedência registrada em `public/landing/ASSETS.md`. Legendas de banco e crédito público Unsplash removidos da landing; capas antigas da demo e avisos de dados fictícios preservados. Conferência no navegador em 320/390/768/1440px: imagens carregadas, sem overflow horizontal e raiz no login. Revisão visual independente das imagens: 9,1/10, sem bloqueadores. Verificações: typecheck, lint, build e 2.527 testes em 333 arquivos aprovados. `graphify update .` continua indisponível no ambiente.

## História da landing aprovada (17 Nov 2026)

Aplicada a narrativa aprovada pelo usuário sobre a vivência de Rhian Lepore em ambiente familiar da beleza e a dificuldade de transformar movimento financeiro em gestão. Relato dos pais em primeira pessoa, atribuído ao criador; removidas as referências anteriores a terceiros. Slogan: “Você cresce. O AgendiX acompanha você e ajuda seu negócio a ir além.” Landing segue em `/landing` / `/#/landing`; raiz segue no login. Publicação da revisão autorizada no pedido do usuário. Typecheck/lint/build e 2.527 testes aprovados; texto e responsividade conferidos em 320/390/1440px.


## Entrada do domínio — login e landing separada (17 Nov 2026)

Usuário pediu retirar a landing da entrada principal após teste em produção, preservando o serviço. `/` e `/#/` voltam ao login para visitantes; usuários com sessão mantêm o Dashboard. A landing fica em `/#/landing`; o endereço `/landing` redireciona temporariamente para ela na Vercel. Logo da landing e retorno da demo apontam para a rota de testes. Nenhum serviço, domínio, arquivo da landing ou fluxo real de autenticação foi removido. Publicação desta alteração foi autorizada no mesmo pedido. Verificações: typecheck/lint/build, 2.527 testes e 13 E2E aprovados.


## Landing AgendiX — refinamento profissional (17 Nov 2026, release do site oficial)

Base sincronizada com `main` em `fd3c490` (PR #211). Landing oficial em `pages/Landing.tsx` e `styles/landing.css`: logo horizontal fornecida pelo usuário no cabeçalho, fontes locais, seleção antecipada de segmento, demonstração por tarefa e convite ao cadastro após a experiência. Mobile abre a demo em tela cheia; desktop carrega iframe sob demanda. Dez capturas próprias do Studio Aurora completam as prévias do salão. Login/Register preservados pela guarda SHA-256.

Demo: nome do negócio legível no booking; eventos da agenda opacos; “Saldo do período” com indicação de comissões pendentes apenas na simulação. Troca de segmento mantém a tela. O provider de alertas aguarda usuário/empresa/autenticação antes de abrir canais, corrigindo tentativas de conexão de visitantes da landing.

Benchmark oficial: Trinks, Booksy, Fresha e SQUIRE. Revisão independente final **9,2/10**, sem bloqueadores; todos os critérios pelo menos 9. Oito combinações de segmento/largura sem violações automáticas axe ou overflow. Os 11 E2E passaram no build de produção local; typecheck/lint/build, 44 regressões direcionadas e a suíte completa (333 arquivos / 2.525 testes) passaram. Documentação e limites: `docs/site-v2.md`; provas locais em `artifacts/site-v2/review-2026-11-17/` (gitignored). O aviso anterior de import estático/dinâmico no build permanece; `graphify` não está instalado. Publicação autorizada pelo usuário; entrega pela integração GitHub (`main`) → Vercel.

## Horas de atendimento v2 — revisão Bob (16 Nov 2026, NÃO merge)

Dois drafts empilhados. Não merge. Não aplicar migration em produção.

- PR1 `cursor/resultados-hora-tela-wizard-23c9` (#208) — tela `/#/resultados-por-hora`, wizard de 4 blocos, deep link `?bloco=` no HashRouter, acordeão (um bloco aberto), empty ligado ao progresso real, aviso de margem separado do custo.
- PR2 `cursor/materiais-persistidos-recalculo-23c9` (#209, stack no #208) — catálogo `materials` + `service_material_uses`, recálculo do total. SQL arredonda só o total, apaga `service_costs` sem usos, linha incompleta = null, backup/restore no rollback. Teste só em Postgres 17 isolado (`scripts/test-sql-reusable-materials.sh --rollback`).
- UX (Sonnet 5.5 high, 4 rodadas): D5–D8 = 9; D9 = 8,5 com nits de scroll pós-load, aviso e erro do wizard aplicados na 4ª.
- Prints: `/opt/cursor/artifacts/hourly-results-v2/` (não versionados).

## Finance PR-C — gráfico Entradas e saídas + fuso do mês (4 Out 2026, draft)

Branch `cursor/fin-c-cashflow-chart-e4e7`. Só frontend. SVG próprio (sem recharts na rota Financeiro); semanas no mobile / dias no desktop; intervalo `[start,end)` ISO no fuso do negócio; react-query paralelo; histórico só na aba Histórico. Prints em `/opt/cursor/artifacts/screenshots/fin-c/`.

## Comissões — histórico + PDF (4 Out 2026, draft)

Branch `cursor/comissoes-relatorio-pdf-mobile-57c7`, PR #129. Front-end only. Review: `commission_paid_at` eq usa string crua (microsegundos); intervalo do histórico no fuso do negócio; PDF jspdf-autotable; padding 16px no relatório 390. Prints em `/opt/cursor/artifacts/screenshots/comissoes/`.

## Finance PR-B — Performance da equipe / Meus resultados (4 Out 2026, NÃO merge)

Branch `cursor/fin-b-performance-clara-6a1f`, draft https://github.com/rhianlepore001/Rhian-Lepore/pull/128. Só frontend. Grade desktop sem órfão (hero + comparação; resto 3/4 colunas). Meus resultados: título sem travessão, período compacto, dinheiro sem quebra. Prefetch RPC; in-app ~46 ms. Sem banco/prod. Prints em `/opt/cursor/artifacts/screenshots/fin-b/`.

## PR-A Finance — exclusão de transação (4 Out 2026, em prod)

Branch `cursor/finance-delete-transaction-9a2a`. RPC nova `delete_finance_transaction` (não existia em prod). Dono só; venda de produto não apaga o atendimento; bloqueia comissão paga e despesa ligada a `commission_payments`. Aplicado em prod como migration 20261004115121. Prints em `/opt/cursor/artifacts/screenshots/fin-a/`.

## PR-7 overhaul booking — sino de pedido + aceite/recusa (4 Out 2026, NÃO merge)

Branch `cursor/overhaul-pr7-booking-notifications-0c8e`. Trigger em `public_bookings` gera notificação in-app (dono + profissional atribuído; “qualquer profissional” só o dono). Escopo #96 `all` libera Aceitar/Recusar para a equipe; senão só dono e o profissional do pedido. Banco recusa com `not_allowed_for_booking`. Pedido de alteração notifica na hora (profissional antigo e novo se trocar). Sino existente: marcar lida / “Marcar todas como lidas”. Não aplicar em prod. Prints em `/opt/cursor/artifacts/screenshots/pr7/`.

## PR-6 overhaul booking — pedido de alteração (4 Out 2026, NÃO merge)

Branch `cursor/overhaul-pr6-edit-request-01d7`. Edit pending = `status='pending' AND is_edit` (prod tem confirmed+is_edit stale). Cancel v2 de edit-pending aplica cutoff no original. Conflito de pedido sempre exclui linked do próprio booking. Accept recusa Completed/NoShow/original passado. Não aplicar em prod. Prints em `/opt/cursor/artifacts/screenshots/pr6/`.

## PR-5 overhaul booking — prazo de cancelamento (4 Out 2026, NÃO merge)

Branch `cursor/overhaul-pr5-cancel-cutoff-494b`. `client_cancel_cutoff_hours` (0/1/2/6/12/24/48, default 2) + `client_cancel_note`. RPC `cancel_public_booking_by_client_v2`; v1 (`cancel_public_booking_by_client`) só encaminha para v2. Política gerada da regra real. Não aplicar em prod. Prints em `/opt/cursor/artifacts/screenshots/pr5/`.

## PR-4 overhaul booking — Finalizado / Não compareceu (3 Out 2026, NÃO merge)

Branch `feat/overhaul-pr4-completed-noshow`. Status `no_show` na constraint de `public_bookings`; trigger appointments→pedido para Completed/NoShow/undo (só a partir de completed/no_show; cancelled não ressuscita); RPC `get_client_bookings_history_v2` infere na leitura (v1 intacta; listagem por dígitos, não last-8). Fila grava `appointments.status = 'Completed'`. Copy do Clube: membro ativo = frases factuais; senão convite à aba Clube. Não aplicar em prod neste PR.

## PR-3 overhaul booking — status ao vivo (3 Out 2026, NÃO merge)

Branch `feat/overhaul-pr3-realtime-status`. Broadcast `booking:<id>` (payload id/status/appointment_time/op/at) + publication de `public_bookings` para o dono. Fallback 30s + refetch em visibility/online/erro de canal. Não aplicar em prod neste PR. Prints em `/opt/cursor/artifacts/screenshots/pr3-realtime/`.

## PR-1 overhaul booking — copy/cards (3 Out 2026, NÃO merge)

Branch `feat/overhaul-pr1-copy-cards`, draft https://github.com/rhianlepore001/Rhian-Lepore/pull/119. Revisão 2: sem caixa «Cancelado.» duplicada, ícone Calendar nos 4 Agendar de novo, toggle alinhado ao row de e-mail, aviso pending com substantivo do negócio + plural, data minúscula no WhatsApp. Pendência PR-6: RPCs devem aplicar `enable_self_rescheduling` no servidor. Não rebasear (#120/#121). Prints em `/opt/cursor/artifacts/pr1/`.

## Bloqueio de agenda — correção do #117 (3 Out 2026)

Branch `cursor/agenda-blocks-acceptance-followup-e54d`. #115 (fila/Completed) não foi alterado.
Dia inteiro começando hoje pede confirmação e passa a valer a partir de agora (formulário e `create_agenda_block`). `agenda_any_professional_busy` ganhou limite inferior de 1 dia. Ack sem lista de conflitos não cria. Aumentar duração dentro do bloqueio volta a ser recusado. Bloqueios podem se sobrepor. Insert direto de pedido sem profissional atribui o primeiro livre. Rollback confere md5 de 8 funções.

## 🎨 Design System v1.1 — F0–F4 CONCLUÍDAS (12 Jul 2026, branch `design/ds-v1.1-polish`)

Auditoria de design (`design-audit.md` + `dashboard-proposal.html` + `components-showcase.html`) implementada em 4 commits (F0–F3):
- **F0:** `design-system/tokens.css` é FONTE ÚNICA (bloco duplicado do `index.html` removido); `text-muted` recalibrado p/ WCAG AA nas 4 combinações; token `info` novo; `--elevation-0..3`; escalas sand/orchid/gold/violet 50–950.
- **F1:** `components/Modal` legado virou adapter deprecado sobre `ui/Modal` (casco único); a11y (FocusTrap/aria/ESC) nos 7 modais quebrados (Paywall, AIOSStrategy, Agenda history, ClientCRM edit, PublicBooking ×2, Profile); z-index sempre `var(--z-modal)`; `ui/Modal` sincroniza `setModalOpen` via `useOptionalUI`.
- **F2:** 8 famílias de card fora do DS migradas p/ tokens (GoalHistory, TeamMemberCard, SmartRebooking, PlanCard, SubscriptionSettings, ClientCRM KPIs, SetupCopilot, Dashboard Clube); cores de status cruas → tokens em Agenda/Finance/Dashboard/QueueManagement; sombras de auth → `--elevation-3`.
- **F3:** settings/* + Finance/Reports tokenizados; **ClientArea agora seta `data-theme`/`data-mode` (beauty=light, barber=dark) e consome tokens** — área pública do cliente saiu do stone/zinc hardcoded.
- **F4 (fator uau):** Dashboard hero c/ sparkline 7d + meta do dia + mini-KPIs clicáveis; Sidebar agrupada (Operação/Crescimento/Sistema); Finance icon-chips + **fix gráfico entradas/saídas** (RPC devolvia contrato incompatível — agora agrega transações por dia client-side); card ocupação c/ mapa hora a hora do expediente; Reports/Insights tokenizado (status tokens + Recharts em CSS vars); empty states unificados via `ui/EmptyState` c/ variante `bordered` (fila, CRM); `ui/SettingsRow` criado (label+ajuda+controle) e aplicado em PublicBookingSettings; shell de Ajustes sem `shadow-promax-glass`.
- Gates verdes em todo commit: typecheck, lint (+ ratchet `check-design-debt` apertado), 352 testes, build.
- **Pendências (F5, pós-launch):** remover bridge `!important` do index.html, paleta legada do `styles/tailwind.css`, `useChartColors()` p/ Recharts, migrar ~300 `neutral-*` restantes em components/, aplicar `SettingsRow` nas demais páginas de settings. Falta validação visual manual nas 4 combinações (switcher + Chrome Android) antes do merge.
- **🔴 Bug aberto:** usuário reporta sidebar de desktop aparecendo no mobile (Dashboard/páginas gerais, regressão recente); inspeção não achou causa no código (aside idêntico à main, CSS compilado ok) — suspeita de PWA/service worker cacheado; aguardando print + modo de acesso do usuário.

## 🔧 Sprints da Auditoria 360° — CONCLUÍDAS (6 Jul 2026)

Auditoria 360° (5 agentes, `agendix-e2e-test/04-bugs-e-achados/consolidado.md`) implementada em 3 sprints, tudo na `main` local (`15e5b7a`, `827decb`, `6cbae57`):
- **Sprint 1 (P0s):** RPC atômica `delete_finance_transaction`, guard em `/configuracoes/servicos`, interpolações Tailwind → `theme-accent` (página pública `/book` renderiza marca), `alert()` → `showToast`, `is_owner` nas comissões, constraint onboarding 1→6, trial padronizado 10 dias.
- **Sprint 2 (P1s):** staff órfão → `canceled`, `markTutorialCompleted` retorna erro, páginas `/termos` e `/privacidade` (LGPD), UNIQUE parcial na fila (race condition), tenant no `complete_appointment(uuid)`, copy padronizada (agendamento/Dar baixa/Receita-mês).
- **Sprint 3:** LoadingFull com tokens, wizard legado `/onboarding` → redirect pro ativo, Dashboard usa `companyId`, `text-[8px]` → `text-xs`.
- **⚠️ Pendências:** aplicar as 2 migrations novas (`20260706000001/2`) no Supabase de produção; validar no banco vivo a FK `onboarding_progress→companies` (R-09) e as policies de `queue_entries`; decisão de produto no_show vs waiting (C3); backlog estrutural (tokens únicos, z-index scale, migração isBeauty→tokens, consolidação BrutalCard).
- Gates verdes em todos os commits: typecheck, lint, test 337/337, build.

## 📊 Status atual (atualizado 26 Jun 2026)

- **Primeiro deploy de produção CONCLUÍDO.** Branch `main` em produção.
- **Produção:** Vercel, projeto `rhian-lepore`. Deploy automático via integração GitHub no push para `main`.
  - Aliases confirmados pela Vercel em 27 Jun 2026: https://agendixstudio.com, https://www.agendixstudio.com, https://rhian-lepore.vercel.app.
- **Vercel env vars configuradas** (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) em production + preview + development. Próximos deploys já sobem corretos.
  - ⚠️ Lição: o código exige essas `VITE_*` (não há mais fallback hardcoded). Qualquer ambiente novo precisa delas configuradas, senão `lib/supabase.ts` lança erro e dá tela preta.
- **Banco de produção (Supabase) alinhado ao código:** migrations do release aplicadas; dos RPCs chamados pelo app, todos os críticos existem em produção. (As 2 funções de auditoria `create_audit_log`/`get_audit_logs` não existem em prod, mas a tela `settings/AuditLogs.tsx` trata o erro e mostra lista vazia — não quebra.)
- **Verificações verdes:** `npm run typecheck`, `npm run lint`, `npm run build`, `npm test` (**263 testes**).

## 🧱 Arquitetura (resumo — detalhes em CLAUDE.md)

- React 19 + TypeScript + Vite + Tailwind + Supabase (Auth + Postgres) + Vercel (PWA).
- **Multi-tenant** isolado por `user_id` (TEXT) como chave de tenant, via RLS no banco. Tabela financeira é `finance_records`. Produtos usam `company_id` (UUID).
- HashRouter (`/#/rota`); páginas com `React.lazy()` dentro de `<Suspense>`.
- IA via OpenRouter (`VITE_OPENROUTER_API_KEY`) — opcional/pós-MVP; ausência degrada sem quebrar.

## 🧪 Seed demo para prints da landing (15 Set 2026)

Script isolado em `scripts/demo-seed/` + doc `docs/demo-seed.md`. Dois tenants fictícios (`DEMO · Barbearia Corte Fino` e `DEMO · Studio Aurora`), e-mails `agendix.demo.barber|beauty@example.com`. Dry-run por padrão; `--apply` exige frase de confirmação; banco remoto exige `--allow-remote` + env. O seed **não** foi executado em produção por este agente (sem service role / senha no workspace). Não muda trial nem landing.

## 🛠️ Trabalho recente

- **PR-2 antecedência mínima (3 Out 2026, mergeada em `main` `94ea09c`, aplicada em prod como versão `20261003152759`):** PR #121. Trigger isenta dono (`auth.uid()::text = NEW.business_id`) ou `team_members` ativo (`staff_user_id`, `deleted_at IS NULL`); ex-staff cai em `lead_time_violation`. Recusa: alerta inline. Toast com portal próprio (placement top/bottom). Migration `supabase/migrations/20261003152759_public_booking_lead_time.sql`. Rollback: `docs/rollbacks/20261003152759_public_booking_lead_time_rollback.sql`. Agenda da equipe e encaixe #101 não entram no trigger.

- **Remarcar horário / PR C (3 Out 2026, NÃO merge / NÃO apply em prod):** branch `feat/remarcar-horario`, PR #120, round-4 UI. Atual fica no centro da grade ao abrir e ao mudar data/profissional; clique do usuário usa scroll nearest. Coluna esquerda no desktop mais justa. Sem mudança de SQL (`20261003165644` md5 `9509841c2ad42e39dd5e3bed34c051f5`). Não aplicar em prod.

- **Performance dos colaboradores (3 Out 2026, NÃO merge / NÃO apply em prod):** stack rebaseada na `main` `9926787`. #106 migration `20261003103000`; #109 `pay_commission_v1` preenche colunas NOT NULL de prod (`payment_date`, `barber_name`, `net_amount`, `description`, `commission_paid_at`) e filtra `COALESCE(commission_paid,false)=false`. Harness usa md5 de prod `b8a54fe3` / `1588d011`. PRs #106 #109 #114 #116.

- **Follow-up do bloqueio (3 Out 2026, não aplicado no live):** migration `20261003120000_agenda_blocks_acceptance_followup` cobre B-18/19/20/25, revalidação ao mover horário (B-35/38/46), trava por empresa (B-54..56), “qualquer profissional” (B-44/51) e M1/M2/M3. Rollback em `docs/rollbacks/`. Harness: `scripts/test-sql-agenda-blocks-followup.sh`.

- **Hotfix fila × bloqueio (3 Out 2026):** `settle_queue_ticket` grava `Completed` em `now()` e o trigger de `agenda_blocks` recusava. Migration aditiva `20261003090000_agenda_blocks_allow_queue_completed` deixa `Completed` passar e impede reabrir `Completed` → `Confirmed` dentro do bloqueio. Rollback em `docs/rollbacks/`. **Não aplicada no live** neste PR. Harness: `scripts/test-sql-agenda-blocks-queue.sh`.

- **Bloqueio de agenda por colaborador (2 Out 2026):** branch `cursor/agenda-bloqueio-colaborador-fafc`. Trava rígida: `agenda_blocks` (profissional + starts_at + ends_at, sem justificativa), RPCs `create_agenda_block`/`delete_agenda_block`, helper `agenda_interval_blocked` em slots/booking/trigger. Flag `staff_can_block_agenda` default true (staff só a própria coluna; dono qualquer um). UI: + da Agenda com escolha, faixa `agenda-block-band`, card Bloqueios na Equipe, wizard/edição omitem o horário. Booking público herda `get_available_slots`. Review de produção: triggers `SECURITY DEFINER` (helper revogado de authenticated — senão insert/update direto da Agenda quebra); skip de UPDATE só se o row já ocupava o intervalo; rollback restaura `create_secure_booking` + slots; migration NÃO toca `get_full_dates` (live retorna `date[]` e já delega a `get_available_slots`) nem `get_first_available_professional` (live diverge do repo; "qualquer profissional" passa por `public_booking_slot_busy`). **Aplicada no live em 2 Out 2026** (pós-apply: md5 das 3 funções = local, `get_full_dates`/`get_first` intactas, amostra de slots idêntica, smoke test transacional ok). Critério usado: md5 de `pg_get_functiondef` de `get_available_slots` / `public_booking_slot_busy` / `create_secure_booking` no remoto = `20260925160000`; tabela/coluna ausentes. TDD em `scripts/test-sql-agenda-blocks.sh` (baseline = live, apply 2x, rollback volta ao md5 do live, regressão NoShow). Rollback transacional em `docs/rollbacks/`. Pendência P2: ambientes recriados só do repo têm `get_full_dates` antigo (calendário pode mostrar dia bloqueado como livre; slots já omitem); ocupação/insights contam bloqueio como vazio. Teste ClientMembershipPanel voltou a datas relativas (main).

- **Preços do plano AgendiX (18–20 Set 2026):** Solo R$ 19,99 / € 5,99 e Equipe/Ilimitado R$ 28,99 / € 9,99. Constantes + Price IDs de teste em `utils/planPricing.ts` (Stripe testmode). Em produção Vercel, preferir envs `VITE_STRIPE_PRICE_*` com IDs **live**. Landing de marketing não tem preços no repo.
- **P0 booking público (18–20 Set 2026):** #87 mergeada. Staff da empresa vê/aceita/recusa solicitações online no tenant; tela pública não diz “confirmado” enquanto pending; criação pública atômica; cancelar na Minha Área com prova de telefone. Migration `20260918190000` no live.
- **P0 tenant guard em RPCs autenticadas de financeiro/dashboard (18 Set 2026):** #85 mergeada. Núcleo útil do #79 (fechado), sem identity lock. Migration `20260918220000` no remoto. Booking público não foi alterado por esta PR.
- **P0 reconvite dirty (18 Set 2026):** após #78, `release_staff_email_for_reinvite` só aceitava o dono. Authz novo: dono **ou** órfão com prova de e-mail+convite unbound. Anon sem EXECUTE. Auto-purge do órfão só via GUC da RPC. Migration `20260918200000`.

- **P0 hardening de RPCs públicos (18 Set 2026):** #80 mergeado em `main`. Patch live-apply: sem `ALTER DEFAULT PRIVILEGES` de `supabase_admin`; catálogo de serviços sem `display_order`; team catalog filtra `deleted_at`. Harden (180100) aplicar no remoto via MCP. OTP da Minha Área e chave de IA no frontend ficam em PRs separados.

- **Convite da equipe — e-mail duplicado, scroll, exclusão, spinner e Agenda órfã (18 Set 2026):**
  - Cadastro (owner e convite) mostra “Este e-mail já tem conta” — sem `#useralre`.
  - Reconvite dirty: se o Auth órfão ainda existe, tenta login com a senha do form e vincula o member novo; se a senha não bate, `release_staff_email_for_reinvite` + signUp.
  - Banner de erro em login/cadastro/recuperar/nova senha rola para o centro da tela no mobile.
  - Excluir colaborador faz soft-delete em `team_members` e remove a conta Auth (não o dono), liberando o e-mail. Convite novo tenta limpar órfão antigo (`release_staff_email_for_reinvite`).
  - Campo “Link Personalizado (Slug)” saiu do formulário Novo Profissional; slug continua gerado automaticamente.
  - Cadastro de colaborador não chama mais UPDATE em `team_members` (RLS do dono); usa RPC `complete_staff_invite`. Login tenta `relink_staff_if_unbound` se a Agenda estiver órfã.
  - `onAuthStateChange` adia o fetch do perfil (evita deadlock do `signUp` → spinner infinito). Submit do cadastro sempre libera o loading.
  - Gateway de login: card de cima “Barbearias”; card de baixo “Salão de Beleza” (não duplica BARBEARIAS).
  - Migrations `20260918000001_purge_staff_auth_on_delete.sql` e `20260918000002_complete_staff_invite.sql` aplicadas no remoto BARBER/Beauty OS.
  - Gates: typecheck, lint, build, 625 testes.
  - Regressão: excluir colaborador (`delete_staff_collaborator`) e cadastrar o mesmo e-mail no `member_id` do convite novo — não no row excluído.
  - **Hotfix 18 Set 2026:** `purge_staff_auth_user` falhava com `#42883` (`text = uuid`) porque `profiles.id` é TEXT. Cast `p_staff_user_id::text` no SELECT/DELETE. Espelhado na 00001 (envs novos) + `20260918070000_fix_purge_staff_auth_uuid_text_cast.sql` (prod que já rodou a 00001). `purge` continua sem EXECUTE para anon/authenticated.



- **Backup pré-landing infra (15 Set 2026):**
  - Tag anotada e branch `backup/pre-landing-infra-20260915` apontam para `77baa9fa37b8c16a263fb4e3b41e47bdc369741a` (`main` antes de #69/#71/#72).
  - Seed demo **não** aplicado neste run (sem `SUPABASE_SERVICE_ROLE_KEY` / `DEMO_SEED_PASSWORD` no ambiente).
- **Crítica visual Playwright (15 Set 2026):**
  - `npm run visual:critique` captura PNGs em 1280×800 e 390×844 em `artifacts/visual-critique/` (gitignored).
  - Docs: `e2e/visual-critique/README.md` + `CRITIQUE.template.md`. Sem secrets; auth via env/storageState; landing `/` pulada se for só redirect.
  - Não constrói landing de marketing.
- **Trial do produto: 10 → 20 dias (15 Set 2026):**
  - Constante única `TRIAL_DAYS` em `constants.ts`; cadastro grava `trial_ends_at` com 20 dias.
  - Copy de Login, Termos e paywall alinhada a 20 dias. Stripe checkout não define `trial_period_days` (trial é local).
  - Contas já existentes não são estendidas.

- **Fila — modal sem forma de pagamento (14 Set 2026):**
  - PR #67 → `main`. Deploy Vercel no push `main`.
  - “Adicionar cliente à fila” não pede pagamento: a cobrança fica no checkout ao finalizar o atendimento.
  - Entrada manual envia `payment_method` nulo (status `unpaid`) em vez de default `cash`.
  - Gates: typecheck, lint, build, 602 testes. CI verde no PR.

- **Fila — lista de clientes + link de acompanhamento (11 Set 2026):**
  - Branch `cursor/fila-manual-add-share-37be` · PR #66.
  - Modal Adicionar à fila: **Da minha lista** (CRM) ou **Sem cadastro** (walk-in). No sucesso, link `/#/minha-area/{slug}?tab=fila` para copiar/WhatsApp.
  - Cliente sem Minha Área: o mesmo WhatsApp da senha cria a sessão pública, sem formulário extra. Falha de consulta não vira cadastro novo.
  - Eval: APROVAR COM RESSALVAS (7,4). Validator: ENTREGUE. Playwright 3/3. Gates: typecheck, lint, build, 601 testes.

- **Equipe no menu + exclusão de profissional (10 Set 2026):**
  - PR #63 → `main`. Item **Equipe** no sidebar desktop e no menu mobile (Mais), apontando para `/#/configuracoes/equipe`.
  - Excluir profissional não fazia nada quando havia agendamento/financeiro vinculado (FK sem `ON DELETE`). Agora usa exclusão lógica (`deleted_at` + `active=false`); o dono não pode ser removido.
  - Gates: typecheck, lint, build, 586 testes. Deploy Vercel no push `main`.

- **Fila digital — polish pagamento, prazo, histórico e agenda (10 Set 2026):**
  - PR #62 → `main`. Pix/MB WAY: mostra número/chave da casa e o botão **Já paguei** (não entra na fila no mesmo toque).
  - Chamada com prazo esgotado: título e alerta no cartão, não só no rodapé.
  - `settle_queue_ticket` grava `professional_id` na senha e `appointments.origin='queue'` para não aparecer na grade/histórico da Agenda.
  - Pós-atendimento no cliente: só **Iniciar agendamento** (sem pegar outra senha).
  - Checkout: rótulo **Adicionar serviço extra**.
  - Migration `20260910190000_queue_settle_origin_professional.sql`.
  - Deploy Vercel no push `main`.

- **Fila digital — histórico, chamada instantânea, dashboard/financeiro (10 Set 2026):**
  - Broadcast `queue:<business_id>` (trigger + policy em `realtime.messages`) para o cliente ver o **Chamar** na hora, com som/vibração. Poll continua como fallback.
  - Painel do cliente: tempo **estimado** (soma de quem está à frente, não a duração do próprio serviço).
  - Histórico em `/#/fila/historico`. Financeiro: KPI **clientes atendidos na fila digital**. Dashboard: “Nenhum agendamento hoje” + card Fila com contador e “Ir para a fila”.
  - Migration `20260910120000_queue_realtime_broadcast.sql` aplicada no remoto BARBER/Beauty OS.

- **Fila do cliente vazia com gestor vendo a senha (6 Set 2026):**
  - Causa: RPC `find_active_queue_entry_by_phone` comparava `business_id` TEXT com UUID e falhava só no painel público.
  - Correção aplicada no banco + senha persistida no dispositivo para permanecer na fila sem reentrar.
  - Board público agora conta só senhas de hoje (igual ao gestor). Senha do cliente alinhada aos cards da Minha Área.

- **Fila Digital v2 — MERGED → produção (6 Set 2026):**
  - PR #57 → `main`. Migration `queue_v2` aplicada no BARBER/Beauty OS **antes** do merge.
  - Validação remota: `queue_payments` criada, RPC `join_queue_entry` ativa, policy `Public can join queue` removida, **13** entries históricas intactas (`payment_status=unpaid`, `ticket_status=none`).
  - Deploy Vercel no push `main`.
  - Follow-up UI/bugs (6 Set): minutos de atraso apagáveis; Continuar da identidade com erro visível + loading; cards da fila alinhados ao booking/dashboard.

- **Assinaturas no agendamento público — MERGED → produção (5 Set 2026):**
  - Branch `cursor/booking-assinaturas-fd13` · PR #53 → `main`.
  - Passo 1 de `/book/:slug` lista os planos do clube abaixo dos serviços por categoria.
  - CTA **Quero assinar** abre `/clube/:slug`. Some sem planos ativos e na aba Produtos.
  - Padding extra para o Continuar não cobrir o CTA; tema do estabelecimento restaurado ao voltar do clube.
  - Gates: typecheck, lint, build, 504 testes. Produção: deploy Vercel no push `main`.

- **Agenda: copiar link público — MERGED → produção (5 Set 2026):**
  - Branch `cursor/agenda-copy-public-link-ee84` · PR #54 → `main`.
  - Botão de ação no header da Agenda, entre Histórico e Todos Agendamentos (ícone no mobile, “Copiar link” no desktop).
  - Dono sem slug vê Configurar; agendamento desativado vê Ativar. Staff só vê o atalho quando o link já existe.
  - Gates: typecheck, lint, build, testes e preview Vercel verdes. Produção: deploy Vercel no push `main`.

- **Agenda grade + Financeiro compacto — MERGED → produção (5 Set 2026):**
  - Branch `cursor/agenda-finance-ui-polish-c772` · PR #51 → `main`.
  - Grade da Agenda: slots de altura fixa; cards em overlay (não distorcem as linhas das colunas).
  - Financeiro: margem alinhada à Agenda/Dashboard; KPIs compactos; transações em linhas (sem card verde cheio).
  - Toque no lançamento abre modal de detalhes (igual ao info da Agenda). Excluir/dar baixa no rodapé.
  - Gates: typecheck, lint, build, 496 testes. Produção: deploy Vercel no push `main`.

- **Clube Pix BR + MB WAY PT — MERGED → produção (5 Set 2026):**
  - Branch `cursor/clube-pix-mbway-cbdd` · PR #52 → `main`.
  - QR Pix quebrava (cores CSS var na lib qrcode) e o fluxo criava membership pending antes de gerar o Pix — o cliente via “já assinou” sem pagar.
  - Copia e cola é a ação principal no celular; QR fica opcional (não dá para escanear a própria tela).
  - Pix só em contas Brasil; MB WAY só em contas Portugal/euro. Dono cadastra o método da região em Ajustes > Clube.
  - Pending na área do cliente deixa claro que o pagamento ainda não valeu.
  - Migration de MB WAY + retry de pending aplicada no banco de produção. Deploy Vercel automático no push `main`.

- **Clube UI/UX + área do cliente — MERGED → produção (5 Set 2026):**
  - Branch `cursor/clube-ui-ux-client-area-cbdd` · PR #49 → `main`.
  - RPC `get_public_membership_plans` aplicada em produção — a aba pública não listava os planos já criados.
  - Cards do dono compactos, sem gradient; editar/excluir visíveis no toque.
  - Área do cliente remasterizada (sem overflow, botões em grade, clube com planos na própria aba).
  - Cliente logado no link `/book/:slug` abre `/minha-area/:slug`; `?agendar=1` segue para o agendamento.

- **Agenda — tema claro + solicitações públicas — MERGED → produção (5 Set 2026):**
  - Branch `cursor/agenda-light-public-ux-cbdd` · PR #48 → `main`.
  - Botões Aceitar/Faturar/Recusar no modo light usam verde/vermelho sólidos (sem tint + brightness que virava verde apagado).
  - Cards da grade: sem `shadow-lite-glass` no tema white; nome/serviço quebram em vez de cortar.
  - Lista do agendamento online compacta, sem `max-h-[30vh]`, com observação visível.

- **Clube — menu do dono + área do cliente — MERGED → produção (5 Set 2026):**
  - PRs #46 (menu/planos/Pix) e #44 (área do cliente + RPCs). Deploy Vercel automático no push `main`.
  - Dono: item **Clube** em Ajustes e no menu; **Plano AgendiX** separado; abas Planos / Pix / Assinantes.
  - Cliente: plano, validade, incluso e usos em `/#/minha-area/:slug`; cancelar; rota `/#/clube/:slug`.
  - RPCs `get_public_client_membership` e `cancel_public_client_membership` já no banco de produção.
  - Fora deste release: teto de usos no checkout, financeiro da mensalidade, badge CRM.

- **UI/UX mobile + moeda do tenant — MERGED → produção (5 Set 2026):**
  - Branch `cursor/ui-ux-layout-audit-b5e9` · PR #43 → `main`.
  - Print do Financeiro → Comissões: botões esmagados, saldo desalinhado, título do header quebrando; FAB cobrindo a nav.
  - Card de comissão empilha ações no mobile; CTA **Pagar comissão**; valores via `formatMoney` (locale do tenant, sem `R$` + `toFixed`).
  - Moeda vem de `profiles.region` (BR→R$, PT→€). Ajustes → Geral tem seletor Brasil/Portugal; staff herda a região do dono.
  - Header: nome do negócio em 1 linha com truncate real; toggle de tema sem fundo de card.
  - FAB da nav inferior sai do fluxo (absolute) para não cobrir Clientes/Financeiro.
  - Gates: typecheck, lint, build, 444 testes + coverage; merge de `main` (#39/#40/#41) resolvido. Produção: deploy Vercel automático no push `main`.

- **Agenda: gutter Todos/horários mais estreito — MERGED → produção (5 Set 2026):**
  - Branch `cursor/agenda-gutter-narrow-6516` · PR #45 → `main`. CI (lint/typecheck/testes/coverage) + Vercel preview verdes.
  - Coluna sticky `w-16` (64px) → `w-12` (48px); avatar Todos compacto (`w-7`).
  - Colunas de profissional com `px-2.5` no cabeçalho e no card — nome/horário não colam na borda.
  - Produção: deploy Vercel automático no push `main`.

- **Agenda: scroll horizontal lento puxava de volta — MERGED → produção (5 Set 2026):**
  - Branch `cursor/agenda-horizontal-scroll-6516` · PR #41 → `main`. CI (lint/typecheck/testes/coverage) + Vercel preview verdes.
  - Causa: snap JS (debounce 90ms em `scroll` + `scrollend`) alinhava a coluna no meio do gesto lento; `scrollLeft` voltava à origem.
  - Correção: scroll horizontal nativo na grade (`AgendaResourceGrid`); sem snap no meio do gesto.
  - E2E: `e2e/agenda-horizontal-scroll.spec.ts` (viewport mobile, gesto lento sem snap-back).
  - Produção: deploy Vercel automático no push `main`.

- **Reportar problema: print da tela — MERGED → produção (5 Set 2026):**
  - Branch `cursor/bug-report-screenshot-5f3b` · PR #39 → `main`.
  - Causa: `html2canvas` 1.4.1 não parseia `oklch()` do Tailwind 4 → captura virava `null` e o modal mostrava "Não foi possível capturar a tela."
  - Motor: `html2canvas-pro`. Pipeline único `capturePageForBugReport()`: esconde chrome do reporter → espera o paint → fotografia o **viewport** → abre o sheet.
  - Se a captura falhar, o usuário pode **Anexar print**. Envio sem imagem continua válido.
  - Gates: typecheck, lint, build, 442 testes; CI GitHub + Vercel Preview verdes. Produção: deploy Vercel automático no push `main`.
  - Spec: `specs/active/bug-report-screenshot/spec.md`.

- **SetupCopilot: passo do link público travado em 5/6 — MERGED → produção (5 Set 2026):**
  - Branch `cursor/setup-copilot-booking-link-c3d3` · PR #40 → `main`.
  - O card "Configure seu espaço" ficava em 83% mesmo depois de usar o agendamento público: o passo só fechava com `profiles.business_slug` ou clique no checklist (localStorage).
  - Agora o passo completa com slug **ou** reservas em `public_bookings`; copiar/compartilhar o link também marca feito (localStorage + `onboarding_progress.step_data`). Query do slug isolada de `activation_completed`.
  - Com todos os passos concluídos (ou `activation_completed`), o card some sozinho — não exige fechar no X.
  - Gates: typecheck, lint, build, 434 testes; CI GitHub verde. Produção: deploy Vercel automático no push `main`.

- **Login gateway: tema da sessão vazava no index após logout — MERGED → produção (4 Set 2026):**
  - Branch `cursor/login-gateway-theme-logout-2343` · PR #38 → `main` · CI + Vercel success.
  - Após Sair em modo claro (white) ou nos outros 3 combos (barber/beauty × dark/light — “park”), o `#/login` herdava `data-mode`/`data-theme` e os cards BARBEARIAS/STUDIOS ficavam com texto escuro no overlay.
  - Reset barber+dark no logout, no mount do gateway e no anti-FOUC de `/login|/register|/forgot-password`. Preferência `agendix_color_mode` no localStorage é preservada.
  - E2E: `e2e/login-gateway-theme.spec.ts`. Produção: https://www.agendixstudio.com (deploy Vercel automático).

- **Copy beauty/barber + i18n pt-BR — MERGED → produção (4 Set 2026):**
  - Branch `cursor/copy-beauty-barber-i18n-2504` · PR #37 → `main` (`dc12e2b`) · CI + Vercel success.
  - `businessCopy` / `useBusinessCopy` centralizam vocabulário por segmento; nav renomeada (Início, Clientes, Análises).
  - Moeda via `useTenantLocale` em notificações, Pix, planos do clube, upsell, etc.
  - `AIOSStrategyModal` removido; ErrorBoundary herda `data-theme`.
  - Feriados de barbeiro filtrados para salões beauty no calendário de conteúdo.
  - Produção: https://www.agendixstudio.com (deploy Vercel automático no push `main`).

- **Agenda: scroll da página + grade alta + legenda no fim — MERGED → produção (4 Set 2026):**
  - Branch `cursor/agenda-page-scroll-d080` · PR #34 → `main` (`b513988`) · deploy Vercel automático.
  - O card da grade **cresce para baixo** (06:00→23:30 no documento). Scroll vertical é da **página**, não de uma caixa interna.
  - Legenda de status volta **só no final do scroll**, minimalista, sem sticky/fixed.

- **Agenda full-height, sem legenda no canvas — MERGED → produção (4 Set 2026):**
  - Branch `cursor/agenda-fullheight-footer-d080` · PR #32 → `main` (`f7765d8`) · deploy Vercel automático.
  - Grade preenche o viewport (sem `max-h`); scroll só dentro da grade.
  - Legenda de cores removida do canvas; status vive nos cards e no modal de detalhes.

- **Agenda chrome (inset / header / nav) — MERGED → produção (3 Set 2026):**
  - Branch `cursor/agenda-chrome-inset-d080` · PR #29 → `main` (`85fbce7`) · deploy Vercel automático.
  - Grade e dias no mesmo inset do Layout (sem full-bleed no bezel; desktop respira).
  - Header mobile 56px, nome 1 linha; nav inferior flush no footer; Sair pinado na base da sidebar.
  - Day scroller: sem padding 50%; snap-start para âncora no início/fim.

- **Agenda UX (scroll / filtro real / full-bleed) — MERGED → produção (3 Set 2026):**
  - Branch `cursor/agenda-ux-scroll-filtro-d080` · PR #27 → `main` (`f0f6abd`) · deploy Vercel automático.
  - Snap lateral: `scroll-padding-left: 4rem` + alinhamento JS no `scroll`/`scrollend` (CSS mandatory lutava com gutter sticky).
  - Filtro real: selecionar colaborador isola a coluna; botão **Mais** adiciona outros; `members={displayedMembers}`.
  - Full-bleed: `density.pageBleedX` cancela o `pagePadding` do Layout na grade.
  - E2E: `agenda-ux-audit` + `staff-agenda-filter` verdes.

- **Agenda coluna por colaborador (mobile + desktop) — MERGED → produção (2 Set 2026):**
  - Branch `cursor/agenda-colunas-espacamento-d080` · PR #24 → `main` (`0fa10a7`) · CI + Vercel success.
  - Chrome compacto; `AgendaResourceGrid` (Todos no canto + 1 coluna/colaborador, sem faixa duplicada); slots com `+` centrado.
  - Spec: `specs/active/agenda-colunas-espacamento/`. E2E `staff-agenda-filter` cobre colunas/filtro/wizard.
  - Produção: https://agendixstudio.com (deploy Vercel automático).
  - **3 Set 2026:** redeploy forçado (`agendix-build=agenda-colunas-2026-09-03`) — bundle de produção já continha `agenda-resource-grid`; se o telemóvel não atualizar, limpar dados do site/PWA (service worker).

- **Agenda day scroller (arraste, sem setas) — MERGED → produção (5 Ago 2026):**
  - Branch `cursor/agenda-day-drag-scroll-6eec` · PR #21 → `main` (`be656d0`) · deploy Vercel automático.
  - `AgendaDayScroller`: remove ChevronLeft/Right da faixa de dias; scroll horizontal com snap, drag (mouse) e swipe (touch).
  - Contas E2E: `.env` local (gitignored) + instruções em `.Agent/playwright-test-accounts.md`.
  - Auditoria Playwright: `scripts/agenda-day-scroller-audit.mjs` — verdict PASS (mobile + desktop).
- **Comissões 446 vs 33 + unificação Equipe/Comissões — MERGED → produção (5 Ago 2026):**
  - Branch `cursor/fix-commissions-unify-team-876f` · PR #22 → `main` · deploy Vercel automático.
  - Causa do 446: alerta do dashboard somava `is_owner` (413 do dono + 33 equipe). Fix em `AlertsContext` + moeda via `formatMoney`.
  - Conta dos prints do bug = Barbearia Silva (PT/€); conta Bob.teste não reproduz o saldo (0).
  - UX: menu único Equipe e Comissões; redirect `/configuracoes/comissoes`; campo % removido do Editar Profissional; frequências semanal/quinzenal/mensal no card.
  - Gates: typecheck, lint, build, 403 testes; CI verde no merge.
- **Varredura Impeccable + Playwright — MERGED → produção (5 Ago 2026):**
  - Branch `cursor/impeccable-e2e-sweep-4706` · PR #20 → `main` (`47413db`) · deploy Vercel automático.
  - Chrome mobile (FAB/Button/tabs/header); toast/ConfirmModal; Login/Register/Queue tokenizados; Finance ErrorState; Agenda 44px.
  - Relatório: `docs/impeccable-sweep/`. Residual: accentColor legado em Agenda/Finance/onboarding + HC fora do escopo.
  - Gates: typecheck, lint, build, 400 testes; CI verde no merge.
- **Clientes/CRM v2 — MERGED → produção (4 Ago 2026):**
  - Branch `cursor/discovery-clientes-crm-68c9` · PR #19 → `main` (`4d02e07`) · deploy Vercel automático.
  - Spec/design/tasks: `specs/active/clientes-crm-v2/`.
  - Lista: visitas + última visita relativa; filtros VIP (top 10 LTV), Novos (30d/sem visita), Inativo (≥35d); gasto só no CRM.
  - Modal create sem Origem; `birth_date` opcional + indicador 7d; migrations `20260804000001/2` aplicadas no remoto.
  - CRM enxuto: sem IA/rating/membro-desde/predição; histórico compacto + observações.
  - Staff: `OwnerRouteGuard` + RLS SELECT+INSERT only; `get_client_profile` sem EXECUTE para `anon`.
  - Residual P1: staff ainda pode SELECT notes/birth_date via API (Postgres RLS é row-level); coluna restrita fica para follow-up.
  - Gates: typecheck, lint, build, 400 testes; security review + advisors.
- **Cores hardcoded + overflow comissões (4 Ago 2026) — MERGED → produção:**
  - Modais/cards tokenizados (`beauty-dark`/`beauty-neon` → tokens): Comissões, Nova Transação, Ações Rápidas + afins.
  - Cards de comissão no mobile: layout empilhado, CTA “Editar comissão”, sem overflow.
  - PR #17 merged em `main` (`de95e46`) → deploy Vercel automático.
- **Dashboard Cockpit Fase 1 (3 Ago 2026) — MERGED → produção:**
  - Início reestruturado: próximo atendimento → KPIs do dia → agenda + inbox/oportunidades.
  - Dual persona: owner vê receita/fila/saúde; staff vê turno/comissões (sem receita da loja).
  - Preview `/#/dashboard-cockpit-demo` + prints live tester.
  - PR #15 merged em `main` (`c61e52e`) → deploy Vercel automático.
- **Agenda staff — filtro Todos (2 Ago 2026):**
  - Colaborador entra na Agenda com **Todos** (igual gestor); pode filtrar só o próprio.
  - Branch: `cursor/staff-agenda-all-professionals-da7a`.
- **Convite de colaborador — domínio do gestor (2 Ago 2026):**
  - Removido card genérico "Convide sua Equipe" de `/configuracoes/equipe`.
  - Após criar profissional (não-dono), modal **Convite pronto** com link `?company=&member=`.
  - Cadastro staff: nome travado (não é input); e-mail/Gmail + nascimento + senha.
  - **Meu Perfil:** staff também não edita nome (só foto) — domínio do gestor.
  - Copy do convite (modal + WhatsApp) humanizada.
  - Migration `20260802000007` (`birth_date` + RPC `get_team_member_for_invite`) aplicada no remoto.
  - Branch/PR: `cursor/staff-invite-after-create-da7a` · PR #13 **merged** → produção.
- **Meus Insights (colaborador) — polish UX + histórico (2 Ago 2026):**
  - `/meus-insights` redesenhado: KPIs (atendimentos, clientes, comissões, produtos), todos os serviços do período, produtos vendidos (agregado + últimas vendas), próximos de hoje.
  - Navegação de meses anteriores via `MonthYearSelector` + chips Hoje/Semana/Mês.
  - **Privacidade:** só quantidade + comissão — sem preço/receita bruta de serviço ou produto (validado Playwright).
  - Service `services/staffInsights.ts` + hook `useStaffInsights` — sempre filtra `professional_id` + tenant do session.
  - Branch: `cursor/staff-insights-polish-da7a` · PR #12.
- **UX-pro sweep — em produção via `main` (2 Ago 2026):**
  - Merge `186fdaf` (sweep + booking/produtos/fila) + hotfix `48a8bf3` (`createFinanceRecord` created_at opcional).
  - Gate A–E shipped com ressalva: percepção evaluator 6,5 (REPROVAR) — não bloqueou. Delta forense: contraste −60%, alvos&lt;44 −31%.
  - Relatório: `docs/ux-pro/RELATORIO-FINAL.md`. Backlog: Fase F / chrome mobile (header 390, Agenda 1 CTA, Dashboard microcopy).
  - Deploy: push `main` → Vercel automático. Confirmar smoke pós-deploy.
- **Nav SPA / rolatividade — fix (2 Ago 2026):**
  - Sintoma: URL mudava (ex. `#/financeiro`) mas o conteúdo ficava na página anterior até F5.
  - Causa: React Router 7 `HashRouter` usa `startTransition` por padrão; em rotas pesadas (Agenda) a transição “starvava” e o Outlet não trocava.
  - Fix: `<HashRouter unstable_useTransitions={false}>` + sidebar `navigate` antes de `closeSidebar`. Spec: `e2e/nav-spa-rotation.spec.ts` (passou).
- **Produtos v2 — regras de negócio (2 Ago 2026):**
  - Discovery/PRD: `.pipeline/discovery-notes-products-v2.md` + RF-PRD-06..09.
  - Migration `20260802000001_products_v2.sql`: `commission_percent`, `show_in_public`, `appointment_product_lines`, `public_bookings.product_lines`, `business_settings.public_products_enabled`, RPC `sell_product` com comissão/cliente/vendedor, `get_public_products_catalog`, `copy_booking_products_to_appointment`.
  - UI: venda avulsa com vendedor + cliente opcional; produtos no wizard/edit/checkout; toggle + aba Produtos no booking público; comissão no CommissionsManagement.
  - **Migration aplicada no remoto (2 Ago 2026)** via `scripts/apply_migration_remote.mjs` (project `lcqwrngscsziysyfhpfj`).
  - Gates: typecheck, lint, 367 testes, build OK.
- **Financeiro — produto no checkout (2 Ago 2026):**
  - Gap: ao finalizar agendamento com produto, só o serviço aparecia no Financeiro.
  - Causa: `get_finance_stats` ignorava `finance_records` com `appointment_id` (anti-duplicação do serviço); vendas de produto no checkout caíam nesse filtro.
  - Fix: migration `20260802000002_finance_include_product_sales.sql` — inclui revenue/transações ligadas a `product_sales`; `sell_product` grava `payment_method` + `client_name`. Checkout passa `paymentMethod` na venda.
  - **Migration aplicada no remoto (2 Ago 2026).** Vendas antigas já linkadas a `product_sales` passam a aparecer sem backfill.
- **Financeiro — preço do produto virava preço do serviço (2 Ago 2026):**
  - Gap: produto aparecia no Financeiro com valor do serviço (ex. R$ 80 em vez de R$ 20).
  - Causa: checkout chama `sell_product` antes de `complete_appointment`; a RPC via `appointment_id` existente e fazia `UPDATE finance_records SET revenue = preco_servico`, sobrescrevendo a venda.
  - Fix: migration `20260802000003_fix_complete_appointment_product_overwrite.sql` — idempotency/UPDATE ignoram registros de `product_sales`; backfill restaura `revenue` a partir de `product_sales.total_revenue`.
- **Comissões vazias no Financeiro (2 Ago 2026):**
  - Gap: aba Comissões mostrava "Tudo em dia" sem profissionais.
  - Causa: app chama `get_commissions_due()` sem args; remoto ainda exigia `p_user_id text` → RPC falhava em silêncio.
  - Fix: migration `20260802000004_fix_get_commissions_due_auth.sql` — overload sem args, tenant via auth, colunas rate/total_paid; empty state + toast de erro no UI.
- **Comissões — UX + taxa no histórico (2 Ago 2026):**
  - Visual `opacity-40/50` removido (lista “apagada”).
  - Detalhe do colaborador: datas locais (sem shift UTC); ignora `finance_records` de produto; taxa exibida = taxa do lançamento.
  - Editor de taxa padrão no histórico (+ clique no % do card); `recalculate_pending_commissions` / `update_commission_record` seguros e sem tocar vendas de produto (`20260802000005`).
- **Comissões — serviços + produtos (2 Ago 2026):**
  - `get_commissions_due` passa a devolver `services_month`, `products_sold_month`, `services_pending`, `products_pending` (`20260802000006`).
  - Card do colaborador mostra Serviços e Produtos; painel lista ambos com filtro Tudo/Serviços/Produtos.
- **Insights do gestor (2 Ago 2026):**
  - `/insights` redesenhado: 4 KPIs, rankings Serviços/Produtos (top 5), equipe compacta, gráfico PT, clientes + agenda.
  - Removidos blocos repetidos (Fidelização / Campeões / 6 KPIs). Eixo do gráfico: meses PT + tooltip "Novos clientes".
  - `services/insights.ts` + `RankingList`; mês filtra performance; export CSV/PDF.
- **Mobile — texto cortado header/dashboard (2 Ago 2026):**
  - Header: nome com `line-clamp-2`, tracking menor no mobile, ações mais compactas, flex `min-w-0`.
  - `PageHeader`: removeu `truncate` agressivo; subtítulo quebra em linhas.
  - Occupancy/Cancellation/CriticalEmptySlots: layout empilha no mobile; label "livres".
  - Removido padding duplo Dashboard/Finance vs Layout.
  - Audit Playwright: `scripts/audit-mobile-truncate.mjs` (360px; Dashboard/Insights/Financeiro sem clip).
- **Ajustes UX shell (2 Ago 2026):**
  - Desktop: conteúdo `max-w-6xl`/`7xl` (fim do vão à direita); páginas sem `max-w-4xl` local.
  - Mobile: drawer vertical removido; chips horizontais sticky + auto-scroll do ativo; atalho voltar.
- **Agenda — clique na célula vazia → novo agendamento (2 Ago 2026):**
  - Célula vazia desktop: hover com "+" animado (`AgendaEmptySlotCell`); clique abre wizard com profissional + horário pré-preenchidos.
  - `WizardProps`: `initialProfessionalId` / `initialTime`.
- **Agenda — grade 06h–00h + criação manual livre (1 Ago 2026):**
  - Grade gestora padrão: `06:00`→`23:30` (até meia-noite). Horários `00:00`–`05:59` só aparecem se houver agendamento, **no topo** antes das 06h.
  - Novo util `utils/agendaTimeSlots.ts` (+ testes). Wizard interno / edição usam slots do dia inteiro — **não** chamam mais `get_available_slots` (expediente).
  - Booking online (`PublicBooking` + RPC) permanece limitado ao horário de funcionamento.
  - Gates: typecheck, lint, 367 testes, build OK.
- **E2E ciclo de receita — FECHAMENTO (8 Jul 2026, tarde, branch `test/e2e-ciclo-receita`):**
  - **✅ PRONTO:** spec `e2e/ciclo-de-receita.spec.ts` revisado por júri multi-agente (3 jurados + evaluator; pareceres em `/tmp/jury/` da VPS) e os 3 P1 corrigidos no commit `87a441f`: try/finally no contexto do João; verificação de fuso UTC→BRT no modal de detalhes ("Data e Hora" — o card da grade NÃO exibe horário); aceite filtrado pelo cliente do run (não aprova mais solicitações alheias da conta compartilhada).
  - **✅ MIGRATIONS APLICADAS pelo Rhian no SQL Editor (8 Jul):** `20260413_checkout_fields.sql` e `20260417_checkout_comanda_fields.sql`. Cada uma destravou um erro 42703 do checkout (`received_by`, depois `completed_at`).
  - **✅ RESOLVIDO (12 Jul 2026):** migration `20260218_add_updated_at_column.sql` aplicada em produção via MCP (`add_updated_at_column_appointments`) — coluna `appointments.updated_at` + trigger `update_appointments_updated_at` criados. Era a causa do erro "não foi possível confirmar o agendamento" no checkout (`complete_appointment` falhava 42703 em `updated_at = NOW()`). Verificado: coluna+trigger presentes; demais colunas tocadas pela RPC (finance_records: commission_base/machine_fee_amount/payment_method; team_members: commission_percent) já existiam — sem próximo 42703 na fila.
  - **🟡 FALTA (recomendação):** o drift vem desde fev/2026 — fazer `supabase db diff` completo (requer `npx supabase login`) e reconciliar repo × banco de uma vez.
  - Estado do teste no último run: steps 1–3 verdes (booking, aceite, grade, fuso ok); step 4 (checkout) barrado só pelo `updated_at`.
  - Rodar: `E2E_BASE_URL=http://localhost:3001 E2E_OWNER_EMAIL=<email da conta de teste> E2E_OWNER_PASS=<senha> npx playwright test e2e/ciclo-de-receita.spec.ts --project=chromium-legacy`.
  - Veredito do júri: branch `fix/audit-p1-modal-theme-beauty` APROVADA para merge (8.4/10); esta branch aprovada com os P1 já corrigidos (P2 restantes documentados no relatório: Esc do modal via onKeyDown local vs listener global do `Modal.tsx`; falta CTA no Dashboard para os cards movidos; `R$ 45,00` hardcoded no step 5; sleeps fixos; e-mail de teste em comentário).
- **E2E ciclo de receita (8 Jul 2026, manhã, branch `test/e2e-ciclo-receita`):** spec Playwright `e2e/ciclo-de-receita.spec.ts` cobre link público → booking anônimo → aceite do dono → checkout → Financeiro (credenciais via `E2E_OWNER_EMAIL`/`E2E_OWNER_PASS`). Achados:
  - **🔴 BLOQUEIO DE PRODUÇÃO (RESOLVIDO EM PARTE — ver fechamento acima):** migration `supabase/migrations/20260413_checkout_fields.sql` nunca foi aplicada no banco remoto, mas a versão nova de `complete_appointment` (que usa `received_by`) foi → **todo checkout falha com 42703** ("column received_by does not exist"). Nenhuma cobrança/faturamento funciona até aplicar o SQL (idempotente) no SQL Editor.
  - **🔴 Domínio de produção suspenso (8 Jul 2026):** agendixstudio.com/www exibem página "domain suspended" da Hostinger (verificação de e-mail ICANN pendente). O deploy Vercel continua no ar em https://rhian-lepore.vercel.app. Resolver: verificar e-mail do registro na Hostinger.
  - Fix P0 commitado (`ca7d286`): modal de detalhes da Agenda fechava no mesmo clique (FocusTrap `onDeactivate` × StrictMode); padrão correto é o de `components/ui/Modal.tsx`.
  - P1 aberto: deep-link com boot frio (ex. `goto /#/agenda` logado) cai no wizard de onboarding (corrida no gate). Workaround nos testes: boot via `/#/` e navegar pelo menu.
  - RPCs ausentes no banco (fluxo funciona por fallback): `get_public_client_by_phone`, `get_first_available_professional`, `upsert_public_client`, `get_aios_diagnostic`; `get_public_booking_by_id` responde 400.
  - UX (persona cliente): slug não é criado no onboarding (dono fica sem link até achar Ajustes→Agendamento); tela final diz "AGENDAMENTO CONFIRMADO" mas ainda depende de aprovação do dono; chips de categoria duplicados no booking público.
  - `e2e/.auth/` agora está no `.gitignore` (storageState contém tokens; repo é público).
- **Fases 0–8:** migração da camada de dados para TanStack Query (services/hooks/types) — team, settings, dashboard, fila, agendamento, finanças.
- **Auditoria UX writing + visual:** cores (roxo/dourado/modais), correção de textos, mojibake, links mortos.
- **Go-live hardening (20 Jun 2026):** validação completa, correções de release, blindagem multi-tenant, aplicação de migrations pendentes em produção e verificação no banco vivo.
- **Migration `edited_at` aplicada em produção (24 Jun 2026):** coluna `appointments.edited_at` (badge "Editado" da Agenda v2) criada no banco vivo via MCP/SQL Editor; status `NoShow` documentado.
- **Agenda v2 redesign (24 Jun 2026):**
  - **Mobile:** grade multi-coluna virou **lista cronológica do dia** (acaba o scroll lateral; cada linha: hora · cliente · serviço · preço · profissional · status).
  - **Desktop:** grade com **alturas de linha uniformes** (corrige espaçamento irregular).
  - **Faixa de datas:** vira **semana fixa** (clicar num dia seleciona sem "deslizar"; setas mudam de semana) + **empty state** "Nenhum agendamento neste dia".
  - **Bug "clico no agendamento e nada abre" — corrigido (2 causas):** (1) célula vazia transbordada sobrepunha o card e roubava o clique → alturas uniformes; (2) `FocusTrap` com `clickOutsideDeactivates: true` fechava o modal no mesmo clique que o abria → trocado para `false` + fechar pelo fundo/Esc.
  - **Colaborador (staff):** ganhou ações **"Confirmar e cobrar"** (abre o checkout) e **"Faltou"**; "Editar"/excluir seguem só do dono.
  - Verde em `typecheck`/`lint`/**263 testes**.
- **Fix tema dark/light quebrado + refatoração (26 Jun 2026):**
  - **Causa raiz:** `useBrutalTheme` lia `data-mode` do DOM em `getMode()` estático, então componentes não re-renderizavam no toggle; `ThemeContext` e `useBrutalTheme` duplicavam o `MutationObserver`.
  - **Solução:** extraído `hooks/useColorMode.ts` (fonte única com `getModeSnapshot`/`subscribeMode`/`useColorMode` via `useSyncExternalStore`); `ThemeContext` e `useBrutalTheme` agora delegam. Toggle reflete em **todos** os componentes sem precisar refresh.
  - **Cores hardcoded substituídas por tokens** do design system em: `MoreOptionsDrawer` (menu mobile), `AppointmentEditModal`, `Header`, `BottomMobileNav`, `DashboardHero`, `AIOSDiagnosticCard`, `SaveFooter`, `CalendarPicker`, `SmartNotifications`, `AIAssistantChat`, `CommissionsManagement`, `BookingModeToggle`, `Finance`, `ClientCRM`, `Agenda`, `ServiceSettings`, modais do dashboard.
  - **Opacidade:** `bg-neutral-900/80` → `bg-[color-mix(in_srgb,var(--color-card)_80%,transparent)]` (Tailwind v3 CDN perdia `/80` sobre `var()`).
  - **Token semântico:** `bg-[var(--color-text-muted)]` → `bg-[var(--color-divider)]` no handle do `MoreOptionsDrawer`.
  - **Mojibake do euro:** `pages/Agenda.tsx:147` tinha string literal `'â¬'` (UTF-8 lido como Latin-1) → `'€'`.
  - **Textos em pt-BR corrigidos:** "Email" → "E-mail" (Login, Register, Clients, ClientArea, `mapError`); acentuação completa em `services/crm`, `services/queue`, `services/finance`, `pages/settings/UiPreview`.
  - **Testes ajustados:** Login.test, crm.test, queue.test para refletir textos corretos.
  - **4 commits atômicos** no `main`: `d66a2bd` (fix tema+textos), `d9aa67c` (refactor useColorMode), `1c69583` (foundation bug-reporter), `afef118` (UI bug-reporter).
- **Bug Reporter in-app — Sprint 1 (26 Jun 2026):**
  - **Botão "?" no header** (entre `Bell` e avatar), visível para todo user autenticado. Ícone `HelpCircle` do Lucide, aria-label="Ajuda e reportar problema".
  - **Click → mini-dropdown** com 3 opções: Reportar problema, Sugerir melhoria, Falar com suporte. Cada opção é um card com token do design system (cores/hover funcionam em dark/light + barber/beauty).
  - **Modal simples** (bottom-sheet mobile, centralizado desktop): print auto via `html2canvas` (import dinâmico), textarea opcional, resumo do contexto técnico (rota, viewport, userAgent, tema, console errors, build SHA). Submit faz upload do screenshot pro bucket `bug-screenshots` e insert na tabela `bug_reports`.
  - **Console error buffer:** singleton IIFE que envolve `console.error` e guarda últimos 10 com stack. Incluído no `BugContext` automaticamente.
  - **Supabase:** tabela `bug_reports` com RLS via `get_auth_company_id()` (mesmo padrão do projeto), bucket `bug-screenshots` com policies isolando por pasta `(storage.foldername(name))[1] = get_auth_company_id()`. Migration: `supabase/migrations/20260626000001_bug_reports.sql`.
  - **Multi-tenant:** `company_id` (TEXT) sempre exigido; INSERT só passa com `auth.uid()` correto. Modo avançado (com anotações, crop, network errors) e botão flutuante DEV ficam pra **Sprint 2**. Pipeline cron Bob pra triagem/fix/PR fica pra **Sprint 3**.
- **Bug Reporter — Captura automática + Triagem 1-5 (27 Jun 2026):**
  - **Fix de schema mismatch (latente do Sprint 1):** `lib/bugReport.ts` mandava `status:'open'` (banco só aceita `'new'`), sem `title` (NOT NULL), `screenshot_path` (coluna é `screenshot_url`), category inválida e bucket `bug-reports` (correto: `bug-screenshots`). Tudo alinhado ao schema. `createBugReport` agora deriva `title`/`category` da rota (`buildTitle`/`categoryFromRoute`) e `source='manual'`.
  - **Captura automática (`lib/autoBugCapture.ts`):** listeners `window.error`/`unhandledrejection` + hook no `ErrorBoundary.componentDidCatch` → cria bug sozinho (`source='auto'`). Init em `index.tsx`. **Anti-spam 3 camadas:** dedup_key (normaliza números/hex), cooldown 1h no localStorage, teto 20/sessão; + RPC server-side incrementa `occurrences` em vez de duplicar. Só registra com sessão ativa.
  - **Migration `20260626000002_bug_reports_triage.sql`:** colunas `level (1-5)`, `source`, `dedup_key`, `occurrences`, `last_seen_at`, `triage_summary`, `triage_plan`, `triaged_at` + RPC `upsert_auto_bug_report` (SECURITY DEFINER, tenant via `get_auth_company_id()`). `level` NULL = não triado.
  - **Níveis 1-5 (oficial):** 1=cosmético · 2=componente quebrado · 3=erro de dados/banco · 4=fluxo interrompido · 5=crítico. Doc da ponte do agente: `docs/features/bug-triage-agent.md` (taxonomia + contrato SQL da fila + UPDATE de triagem + esqueleto do prompt).
  - **Decisão do agente:** só **triagem + plano** (não corrige/PR). *Onde roda* (cron nuvem `/schedule` vs. lionclaw) = **Parte B, a decidir.**
  - Verde: `typecheck`/`lint`/**275 testes** (+12)/`build`.
- **Bug Reporter — Print fix + Modo admin de marcação (27 Jun 2026):**
  - **Fix do print (todos):** o screenshot era capturado DEPOIS do modal abrir → saía com o modal/menu na frente. Agora `BugReportButton` fecha o menu, captura a tela limpa (2x `requestAnimationFrame`) e passa o print pronto via prop pro `BugReportModal` (que só recaptura se `capturedContext===undefined`). Botão "?" mostra spinner durante a captura.
  - **Modo admin (`is_dev`, mode='advanced'):** `DevBugButton` (flutuante vermelho, só `isDev`, atalho `Ctrl+Shift+B`) esconde o próprio botão antes de fotografar e abre `BugAnnotateModal` → desenhar **retângulos** (frações 0..1, pointer events, touch-none) destacando o problema + comentário. Submit "queima" os retângulos no PNG via canvas (`burnAnnotations`, strokeStyle `#ef4444`) e grava com `mode='advanced'`, `is_dev=true`. Montado em `App.tsx`.
  - `createBugReport` agora aceita `mode` + `isDev`. Sem migration (colunas `mode`/`is_dev` já existiam).
  - **Decisões de produto:** admin só dev · marcação **destaca** (não recorta) · só **retângulo + comentário** · abre por **botão flutuante + atalho**.
  - **Pra Sprint 2+ (futuro):** caneta livre, texto NA imagem, recorte por área, network errors, performance metrics, component stack.
  - Verde: `typecheck`/`lint`/**275 testes**/`build`.
- **Deploy produção Bug Reporter Parte A/B parcial (27 Jun 2026):**
  - Commit `5b3938c` (`adiciona captura automatica e triagem de bugs`) enviado para `origin/main`.
  - Vercel criou deploy de produção `dpl_8TKZJFGcxLRKyKbV4xb1eAj9ZBRZ`, URL `https://rhian-lepore-eej98tewq-rhians-projects-df168429.vercel.app`, status `Ready`, criado em 27 Jun 2026 18:26:50 BST.
  - Verificações locais antes do push: `npm run typecheck`, `npm run lint`, `npm run build`, `npm test -- --run` (275 testes) e `graphify update .`.
- **Sprint 0 — Claude Code sênior (27 Jun 2026):** setup de "desenvolvedor sênior" via skills procedurais + MCPs do stack + hooks. Não toca código de runtime.
  - **3 skills AgendiX criadas** em `.claude/skills/`:
    - `agendix-component-standards` (8.9kb) — padrões React/Tailwind/a11y/lazy/multi-tenant, 12 anti-patterns, ref canônica `components/ui/Modal.tsx`
    - `agendix-supabase-patterns` (12.8kb) — migrations/RLS/auth.uid()/4 políticas, 8 anti-patterns, ref canônica `supabase/migrations/20260626000001_bug_reports.sql`
    - `agendix-workflow-lionclaw` (17.5kb) — playbook operacional completo (backup branch, gate, commit sob pedido, PR via gh, 12 proibições reforçadas, ASCII art do loop)
  - **`CLAUDE.md` atualizado** com seção "Sistema de agentes" (mapa das skills + subagentes futuros + regra de ouro)
  - **`.claude/settings.json` reescrito:** removido TestSprite (key vazia), 5 MCPs novos (github, supabase remote, vercel, filesystem, playwright headless), permissions allow/ask/deny explícitas, 1 hook PreToolUse bloqueando `rm -rf`/`--force`/`--no-verify` (exit 2).
  - **Backup branch** `backup/sprint0-claude-senior-2026-06-27` contém estado pré-mudança. Branch de trabalho `feature/sprint0-claude-senior`.
  - **Pendente:** Fase 2 (4 subagentes) + Fase 3 (skill `agendix-review-loop` + sprint real de validação). Aguardando Rhian validar ganho da Fase 1.
  - **Tokens necessários pra MCPs funcionarem:** `GITHUB_TOKEN`, `SUPABASE_ACCESS_TOKEN`, `VERCEL_TOKEN` no shell. Sem eles, MCPs aparecem como "configured" mas falham na 1ª chamada.
- **Bug Reporter — ajuste de captura + ferramenta de demarcação (28 Jun 2026):**
  - `captureScreenshot()` agora captura o **viewport atual** (`window.scrollX/Y`, `innerWidth/Height`) em vez de `document.body` inteiro, respeitando a posição de scroll da câmera.
  - Detecção automática de modal/card aberto (`[role="dialog"]`, `[data-modal]`, `[data-sheet]`, `.modal-container`, `.sheet-container`) com maior z-index; captura a área do elemento + padding de 16px, centralizando o foco no componente em primeiro plano.
  - Modal do próprio bug reporter é ignorado (`data-bug-report-dialog`) para não fotografar ele mesmo.
  - Preview no `BugReportModal` usa `object-contain object-center`, garantindo que a imagem apareça centralizada dentro do container.
  - Nova ferramenta de demarcação: `components/ScreenshotAnnotator.tsx` com lápis freehand, 6 cores, 4 espessuras, desfazer e limpar. As anotações são mescladas ao screenshot no submit.
  - 263 testes continuam verdes; `typecheck`, `lint`, `build` OK.
- **Bug Reporter — testes Playwright + fix do annotator (28 Jun 2026):**
  - Configuração do Playwright (`playwright.config.ts`) com projetos desktop e mobile (chromium).
  - Página de demo `pages/PlaywrightBugReporterDemo.tsx` + rota `/#/playwright-bug-reporter-demo` para testar o modal sem autenticação.
  - Testes E2E em `e2e/bug-reporter-demo.spec.ts`: abertura do modal, screenshot do viewport centralizado, ferramenta de lápis e desenho sobre o print (validado via pixels no canvas).
  - Teste de fluxo real com login em `e2e/bug-reporter.spec.ts` (depende de credenciais de teste; falha se senha incorreta).
  - Fix no `ScreenshotAnnotator`: uso de refs durante o desenho (`isDrawingRef`, `currentStrokeRef`) para evitar perda de traços em eventos rápidos / não sincronizados com React.
  - Ajuste em `captureScreenshot()`: agora usa `ignoreElements` do html2canvas para descartar qualquer elemento dentro de `[data-bug-report-dialog]`, garantindo que o próprio modal de report não apareça no print.
  - Screenshots gerados em `e2e/screenshots/` para evidência visual.
  - 263 testes unitários verdes; `typecheck`, `lint`, `build` OK.
  - **Pendente de validação visual:** Rhian vai testar em desktop; fluxo de login real com Playwright depende de credenciais de teste válidas.

- **Auditoria UI/UX → execução Sprints 1-3 (04 Jul 2026, branch `feature/ux-audit-fixes`, 17 commits, não pushed):**
  - **Clube multi-tenant (P0):** JoinClub usava hooks autenticados — deslogado não via planos; logado de outro tenant via os próprios planos/Pix. Agora 4 RPCs `SECURITY DEFINER` escopados por `business_id` (migration `20260704000001_public_club_rpcs.sql`) + hooks públicos. Tema do estabelecimento forçado via override.
  - **Números honestos:** badge "% vs ontem" mostra queda real (era `Math.max(...,0)` sempre verde); banner de não-confirmados usava data UTC (nunca disparava após 21h BRT); atendimento coberto pelo clube grava `payment_method='membership'` (era pix R$ 0); confirmação de assinatura pergunta o método real.
  - **Staff mobile:** ~20 `alert()`/`confirm()` da Agenda viraram ConfirmModal/Toast; footer do modal de detalhes com primário full-width; "Sair da Fila" implementado (RPC `cancel_queue_entry_public`, migration `20260703000001`); som da fila via Web Audio (sem CDN externo).
  - **Sistemático:** sweep `text-[9/10/11px]`→`text-xs` (250× em 68 arquivos); `buildWhatsAppLink` com DDI por região (mata `wa.me/55` fixo); moeda por região em todo o clube; bottom nav `${colors.bg}/40`→`color-mix`.
  - ⚠️ **2 migrations novas precisam ir pra produção:** `20260703000001_cancel_queue_entry_public.sql` e `20260704000001_public_club_rpcs.sql` (além das 2 do clube já pendentes).
  - **Sprint 4 concluído (04 Jul 2026):** QueueManagement, Reports, MembersList, JoinClub e settings frias (RecycleBin/Security/Subscription) no shell PageHeader + tokens (light mode funcional); modais custom da fila e do form de planos migrados pra ui/Modal; dourado do clube unificado com o accent do tema.
  - **Sprint 5.1 concluído:** `scripts/check-design-debt.mjs` (ratchet) plugado no `npm run lint` — falha em violação NOVA de anti-padrão do MASTER.md §13; baseline commitado é o mapa da dívida restante (ClientCRM, ClientArea, ClubDemo, PublicBooking concentram o grosso). Reduziu dívida? `--update` pra apertar.
  - **Sprint 5 completo (04 Jul 2026, branch `feature/ux-audit-sprint5`, contém toda a branch anterior):** `useTenantLocale`/`usePublicTenantLocale` (ponto único região→moeda/DDI, adotado em 5 telas); `ui/Modal` vira bottom sheet abaixo de `md`; dieta de animação no PublicBooking (sem stagger/grayscale/rotate, feedback 200-300ms); **116 `hover:${}` interpolados eliminados em 43 arquivos** (inclusive `hover:hover:` quebrado); **MIGRAÇÃO TAILWIND CDN→BUILD FEITA** (`@tailwindcss/vite`, `styles/tailwind.css` com @theme/@theme inline, CDN e config inline removidos do index.html).
  - ⚠️ **A migração do Tailwind exige validação visual nos 4 temas (barber/beauty × dark/light) ANTES do merge** — build compilar não garante paridade visual com o CDN v3. Pontos de atenção: borders sem cor explícita (compat aplicado), escala de shadows genéricos do v4, `text-text-*` (agora utilities explícitas pra não colidir com vars do tokens.css).

- **Tema — fix cores hardcoded Agenda/wizard (18 Jul 2026, branch `feature/theme-hardcoded-fixes`, commit `75b1108`, pushed):** wizard "Novo Atendimento" completo (AppointmentWizard + components/appointment/* + SearchableSelect) e `pages/Agenda.tsx` migrados para tokens (`text-theme-*`, `var(--color-*)`). Corrige cards pretos ilegíveis no modo light (bug reportado pelo Rhian com print). Gates verdes (typecheck/lint/build/337 testes). Prints antes/depois nos 4 temas entregues no chat. **Mapa completo da dívida restante (~653 ocorrências em ~75 arquivos, priorizado por fluxo) entregue ao Rhian — correção em massa aguarda aprovação da tabela.** `ProfessionalSelector.tsx` aparenta ser dead code (avaliar remoção em vez de corrigir).

## 📋 Pendências / próximos passos

- [ ] **Smoke test manual em produção:** agendar → checkout → fila → confirmar isolamento entre barbearias.
- [ ] **Validar ao vivo a Agenda v2 (clique real):** abrir o modal de detalhes e testar o fluxo staff **"Confirmar e cobrar"**. ⚠️ O staff fechar atendimento depende de permissão de banco — se der erro ao concluir/registrar financeiro como staff, ajustar a policy. (Não foi possível validar via automação: a sessão do navegador caiu durante o teste.)
- [ ] **Hardening pós-deploy** (não bloqueante; detalhes nas notas privadas): checkout transacional único (atendimento + produtos), RLS role-based para staff, rate-limit/captcha em endpoints públicos.
- [ ] **Tela de Auditoria** (`settings/AuditLogs.tsx`): depende de uma migration de sistema de auditoria corrigida. A migration antiga `20260214_audit_system.sql` tem bugs e **NÃO deve ser aplicada como está** (referencia tabela inexistente `financial_records`, trigger com `action='INSERT'` que viola CHECK, join de tipos incompatíveis).
- [ ] **Bug Reporter — Sprint 2 (parcialmente iniciado):** modal avançado — anotações/caneta já implementadas; falta crop por área, network errors, performance metrics, component stack e botão flutuante DEV (`isDev=true`, atalho `Ctrl+Shift+B`).
- [ ] **Bug Reporter — Sprint 3:** pipeline cron Bob (lê `bug_reports` WHERE status='new', triagem Lionclaw, plano de fix, branch por sprint, PR, atualização de status). Skills em `~/.hermes/skills/agendix/bug-report-flow.md` e `lionclaw-sprint.md`.
- [x] **Migrations do Bug Reporter APLICADAS em produção (27 Jun 2026, via MCP):** tabela `bug_reports`, bucket `bug-screenshots`, colunas de triagem 1-5, RPC `upsert_auto_bug_report` (EXECUTE só `authenticated` — revogado de anon/public após advisor). ⚠️ Descoberta: `update_updated_at_column()` **não existia** no banco vivo (migration 20260218 nunca aplicada) — criada junto na migration 1 (arquivo do repo atualizado pra criá-la de forma idempotente).
- [ ] **Bug Reporter — Parte B (cron de triagem):** decidir onde roda — agente agendado na nuvem (`/schedule`) ou plugar no lionclaw. Contrato pronto em `docs/features/bug-triage-agent.md` (fila `status='new' AND level IS NULL`; agente grava `level`+`triage_summary`+`triage_plan`+`status='triaged'`). Agente usa service role.
- [ ] **Sprint 0 — Claude Code sênior Fase 2:** após validar Fase 1, criar 4 subagentes (`agendix-react-builder`, `agendix-supabase-builder`, `agendix-ui-reviewer`, `bob-bug-triage`) em `.claude/agents/`.
- [ ] **Sprint 0 — Claude Code sênior Fase 3:** skill `agendix-review-loop` (2-pass critical review: spec → quality, max 3 iterações) + 1 sprint real ponta-a-ponta de validação.
- [ ] **Setar env vars dos MCPs:** `export GITHUB_TOKEN=...`, `export SUPABASE_ACCESS_TOKEN=...`, `export VERCEL_TOKEN=...` no shell antes de testar os 3 MCPs remotos.
- [ ] **Aplicar migration `20260626000001_bug_reports.sql` no Supabase de produção** + criar bucket `bug-screenshots` via service role (a migration tem DO block com instrução).
- [ ] **Preencher WhatsApp/email de suporte** no `BugReportButton.tsx` (atualmente placeholder `#`).
- [ ] **Dívida técnica (registrada por Claude Code review):** comentário em `useBrutalTheme.ts` diz "NUNCA use interpolação dinâmica — Tailwind não processa". Hoje funciona por causa do CDN (`cdn.tailwindcss.com` no `index.html`). Se migrarem para o build estático do Vite (Tailwind v4 no `package.json`), dezenas de `hover:${...}` espalhados pelo código quebram. Vai precisar de tokens `*Hover` no design system antes da migração.

## 🔑 Comandos essenciais

```bash
npm run dev          # dev server → localhost:3000
npm run build        # build produção
npm run lint         # ESLint (strict — falha em warnings)
npm run typecheck    # TypeScript check
npm test             # Vitest
```

## 🚀 Deploy / Vercel

- Push em `main` → deploy de produção automático.
- Env vars `VITE_*` são embutidas em **build-time** → mudança de env exige **redeploy**.
- Rollback seguro: Vercel Dashboard → Deployments → deploy anterior → Promote/Instant Rollback.
- CLI: `vercel ls rhian-lepore`, `vercel env ls`, `vercel redeploy <url>`.
- **`VITE_DEV_EMAIL` (obrigatória p/ modo admin):** desde `221d5f6` (9 Jul 2026) o e-mail hardcoded saiu do código. Sem essa env na Vercel (Production + Preview), **Auditoria / Lixeira / Preview UI** somem do menu Ajustes e `DevRouteGuard` redireciona. Definir com o e-mail da conta admin e **redeploy**. Local: `.env.local`. Helper: `utils/devAccess.ts` (`resolveIsDev`); setado também no `initSession` (boot frio).
- **Deploy 31 Jul 2026:** PR #10 merged em `main` (`c9c18a7`) — fix financeiro PGRST204 + modo admin no boot + CI placeholders. Vercel production Ready: `https://vercel.com/rhians-projects-df168429/rhian-lepore/86QAcftYS7FRrX8b4po72Qyu7Zwc`. **Pendente humano:** setar `VITE_DEV_EMAIL` na Vercel e redeploy para a Auditoria voltar na conta admin.
- **Fix onboarding travado (31 Jul 2026) — EM PRODUÇÃO:**
  - **Causa:** RPC `upsert_onboarding_progress` 403 quando `get_auth_company_id()` era NULL (race pós-cadastro); UI engolia o erro; "Fazer depois" chamava o mesmo `onNext` em vez de skip.
  - **Banco (MCP):** `COALESCE(get_auth_company_id(), auth.uid()::TEXT)` — migration `20260731120000_fix_onboarding_upsert_auth_fallback.sql`.
  - **App:** `tenantId = companyId || user.id`; register hidrata `companyId` na hora; skip real + toasts; `completeOnboardingProgress` via RPC + `is_completed`; owner synca `profiles.tutorial_completed`.
  - **Deploy:** `main` `d39dd09` — Vercel Production Ready (`https://rhian-lepore-mpnzb9k6h-rhians-projects-df168429.vercel.app`); CI verde. Branch `cursor/fix-onboarding-travado-fda3`.
  - Gates: typecheck/lint/build/**364 testes**.

---

*Para detalhes de segurança/auditoria sensíveis, consultar as notas privadas (fora do repo). Este arquivo é público.*

- **Site oficial v2 + demo isolada (16 Nov 2026, PR rascunho #211):** branch nova `feat/site-oficial-v2`, base `ca252dea`; não continua #75. Raiz deslogada recebe landing, raiz autenticada preserva Dashboard/Layout. `/demo` usa facade Supabase em memória, dois tenants, sessão fictícia e páginas reais; cliente público também em memória. Login/Register intactos; callback de recuperação preservado; nenhuma migration/banco/produção. Verificações locais: typecheck, lint, build e pós-build passaram; 2.513 testes Vitest e 5 Playwright passaram. Revisão visual independente **reprovada**: landing 7,5/10, demo 8/10; Taste Gate FAIL 34. PR deve continuar rascunho até nova rodada visual autorizada. Arquitetura e limites em `docs/site-v2.md`; artefatos em `/workspace/artifacts/site-v2/`. PR: https://github.com/rhianlepore001/Rhian-Lepore/pull/211. O Git original está somente leitura, portanto os commits ficam na cópia `/workspace/artifacts/site-v2/git-submit`; os fontes permanecem em `/workspace/wt-site-v2`. Job E2E adicional de CI ficou em patch externo, pois a credencial OAuth não tem escopo workflow. `graphify update .` indisponível no ambiente.
# Site do estabelecimento — Presença, rodada 1 (24 Nov 2026)

MVP local na branch `feat/site-estabelecimento`, sem push, PR, deploy ou aplicação remota de migration. Demos fictícias: `/#/site/demo-corte-fino` (escuro), `/#/site/demo-studio-aurora` (claro); editor demonstrativo em `/#/site-demo/editor/barber` ou `beauty`. Ajustes → Meu site em `/#/configuracoes/meu-site`, somente dono. Site público com serviços detalhados e agendamento existente embutido; painel com prévia real, rascunho separado de publicação, fotos, oferta, seções, SEO e QR. Entitlement começa desativado; fallback local de rascunho permite conferir antes de aplicar SQL.

Migration `20261124133813_establishment_sites.sql`, rollback e verify testados em PostgreSQL 17 isolado, incluindo RLS e allowlist pública. Não aplicar sem aprovação. SEO entregue no cliente e caminho isolado `/s/:slug`; HTML para crawler, OG no servidor, sitemap e provisionamento do Presença ainda exigem decisão. Documentação: `docs/presenca-site.md`. Typecheck/lint/build, 2.769 Vitest e 22 Playwright passaram; avaliação visual independente: 9,0 nas capturas. Limites: sem medição 4G real ou validação com fotos de celular muito ruins. Prints/relatório fora do repo em `/workspace/presenca-site/`. `graphify update .` indisponível neste ambiente.

## Meu site: sugestão por imagens, estilos de letras e cores finas (4 Dez 2026)
Editor Presença ganhou Sugestão do AgendiX (tom das imagens + posicionamento, versões clara/escura), 5 estilos de letras com fontes locais, cor das letras e dos botões em gaveta opcional com proteção de contraste, e herança no agendamento embutido. Migration `20261204120000_establishment_sites_v4_typography_colors.sql` (RPC `get_public_establishment_site` com allowlist de `fontPairing` e cores `#RRGGBB`); rollback em `docs/rollbacks/`. Sem a migration em produção o site público ignora as novas opções (degrada para o visual anterior). Typecheck/lint/build, 2.972 Vitest, SQL PG17 e 8 E2E aprovados; `graphify` indisponível.
