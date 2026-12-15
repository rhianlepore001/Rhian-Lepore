# Evals UI/UX da Landing AgendiX ("A Bancada Viva")

Branch: `feat/landing-living-craft-ux`  
Foco principal: experiência **mobile-first** (390px e 320px), sem abandono de desktop (1440px) e tablet (768px), respeitando integralmente o Cofre do AgendiX (`PRODUCT.md` e `DESIGN.md`).

---

## 1. Direção de design implementada

- **Identidade do Cofre AgendiX nos dois universos**:
  - **Barbearia**: palco escuro em obsidiana quente (`#12100E` / `#1A1816` / `#21201C`), destaque ouro nobre (`#CFA848`), superfícies claras intercaladas em areia aquecida (`#F6F4EF` / `#FFFFFF`).
  - **Salão de Beleza**: palco escuro em ameixa profunda (`#17132A` / `#221F35` / `#2A2740`), destaque lilás luminoso (`#C09FF8`), seções claras em seda lavanda (`#F6F4FB` / `#FFFFFF`).
- **Tipografia proprietária local** (`styles/landing-fonts.css`, zero Google Fonts):
  - `Agendix Chivo` nos títulos e números tabulares;
  - `Agendix Inter` na leitura e controles;
  - `Agendix Editorial` (`Fraunces` itálica) nos destaques de seção (`#landing-product-title`, `#landing-presenca-title`, `#landing-demo-title`, `#landing-close-title`) e na citação da história.
- **Anti-bagunça e foco mobile-first**:
  - Ritmo alternado escuro (Hero + Header) -> claro aquecido (Bento Grid) -> escuro (Site Presença) -> branco/claro (Simulação + História + Passos + FAQ) -> escuro (Fecho + Rodapé).
  - Seletor de universo consolidado: no celular (`<= 899px`), apenas o seletor do Hero permanece visível (os toggles concorrentes em `#presenca` e `#demonstracao` foram eliminados); no desktop, `#presenca` também usa apenas o selo passivo (`Corte Fino · Dados fictícios` / `Studio Aurora · Dados fictícios`) deixando a troca no Hero e na pílula persistente da barra superior ao rolar (`data-scrolled="true"`).
  - Menu mobile (`.landing-links.is-open`) em largura total (`100%`) com scrim escuro semitransparente e foco retornado ao botão ao pressionar `Escape`.
  - Alvos de toque confortáveis (`min-height: 44px`) nos chips de serviço de `#hora`, botão `Chamar próximo` de `#fila`, chips `WhatsApp` de `#clientes`, toggle `Financeiro / Comissões` de `#gestao`, botões de capítulo/viewport de `#presenca` e abas horizontais com fade suave em `#demonstracao`.
- **Animações 60fps e respeito a `prefers-reduced-motion`**:
  - Todas as keyframes e transições usam exclusivamente `transform` e `opacity` (curvas `--lp-ease`, `--lp-spring-ios`, `--lp-spring-push`, `--lp-spring-press`), validadas via inspeção computada de CSS (`document.styleSheets`) em Playwright.
- **Honestidade de dados e Zero-CLS**:
  - Remoção definitiva do vídeo/poster legado do card `#site`, substituído pela mini-vitrine factual `.agx-site-preview` (sem `4,9`, sem `214/128 avaliações` e sem percentuais inventados).
  - Substituição da oferta percentual de barbearia na prévia de `#presenca` por texto configurável neutro (`Benefício de boas-vindas configurável no painel`).
  - Rótulo explícito `Exemplo ilustrativo · Dados fictícios` em `#hora`, `#site`, `#fila`, `#clientes`, `#gestao`, `#presenca` e `#demonstracao`.
  - Preservação integral da dobra estática (`#landing-shell`) em `index.html` + `LandingShellBridge.tsx` com shift <= 1px e zero vazamento de atributos HTML ao navegar para fora da landing.

---

## 2. Evals programáticos (`e2e/site-v2/landing-ux-eval.spec.ts` + `site.spec.ts` + `landing.test.tsx`)

| Eval / Suíte | Escopo verificado | Resultado |
| --- | --- | --- |
| **Eval 1 & 2** | Superfícies escuras (`rgb(18, 16, 14)` barber / `rgb(23, 19, 42)` beauty), quentes (`rgb(246, 244, 239)` / `rgb(246, 244, 251)`), halo do hero e pílula persistente da navbar ao rolar (`opacity > 0.9`) | Passou (Barber + Beauty) |
| **Eval 3** | Matriz WCAG AA/AAA computada via luminância relativa entre cor de texto/CTA e fundo herdado nos pares críticos das seções | Passou (>= 4.5 textos, >= 7.0 CTAs) |
| **Eval 4** | Varredura de `CSSRule.KEYFRAMES_RULE` garantindo zero propriedades de layout (`width`, `height`, `top`, `left`, `margin`, `padding`) e anulação total sob `prefers-reduced-motion: reduce` | Passou |
| **Eval 5** | Interatividade real: troca de serviço em `#hora` (`R$ 85,00` -> `R$ 140,00` / `R$ 28,67 / hora`), avanço de fila em `#fila` (`Chamar próximo`: `Caio Martins` -> `Leonardo Dias`), alternância `Financeiro <-> Comissões` em `#gestao` (`R$ 2.595,00` <-> `R$ 1.440,00`) e sincronismo completo `Barbearia -> Salão de beleza` | Passou |
| **Eval 6** | Zero overflow horizontal (`<= 1px`) em 10 larguras (`320`, `360`, `375`, `390`, `412`, `768`, `1024`, `1280`, `1440`, `1920`) e área mínima do CTA no hero mobile `390x844` (`height >= 44px`, `width >= 200px`) | Passou |
| **`e2e/site-v2/site.spec.ts`** | Alinhamento de colunas, Zero-CLS na hidratação do shell, isolamento da demo sem integrações externas, visibilidade do celular com banner de cookies em `360x740` (>= 40%), contraste AAA nos botões, centralização em `320px–430px` e navegação por teclado | 30/30 testes Playwright aprovados |
| **`test/demo/landing.test.tsx`** | 15 testes unitários cobrindo CTAs, ausência de termos proibidos (`Teste grátis`, `4,9`, `214`, `15%`), troca de universo, `#site`, `#hora`, `#gestao`, `#presenca` e simulação sob demanda | 15/15 testes aprovados |
| **`test/demo/rootRoute.test.tsx` + `useMetaEngagement`** | Roteamento raiz/landing com e sem sessão autenticada e tracking Meta | 100% aprovados |
| **Suíte Vitest completa (`--shard=1/2` e `2/2`)** | Execução integral das 377 suítes do repositório | 375/377 arquivos aprovados (2 falhas pré-existentes da `main` em `ClientBookingCard.test.tsx` e `AgendaBlockForm.test.tsx` por fixtures com datas fixas anteriores a `2026-12-15T18:10Z`) |

---

## 3. Histórico de evals visuais críticas (`agendix-landing-eval-critic`)

Rubrica de 7 dimensões (escala 0.0–10.0). Gate obrigatório: média geral `>= 9.5`, todas as 7 dimensões `>= 9.3`, zero defeitos `P0` e zero defeitos `P1`.

| Dimensão | R1 (Desktop) | R2 (Desktop) | R3 (Mobile 390) | R4 (Mobile 390) | R5 (Mobile + Desktop) | R6 Final (Mobile + Desktop) |
| --- | --- | --- | --- | --- | --- | --- |
| 1. Halo 50ms | 8.6 | 8.8 | 9.2 | 9.3 | 9.4 | **9.7** |
| 2. Fidelidade ao Cofre AgendiX | 8.8 | 9.0 | 9.2 | 9.3 | 8.6 | **9.6** |
| 3. Eliminação da Bagunça & Ritmo | 8.3 | 8.9 | 9.0 | 9.1 | 9.2 | **9.6** |
| 4. Animações & Interatividade Viva | 8.0 | 8.5 | 8.4 | 9.0 | 9.6 | **9.6** |
| 5. Copy & Conversão | 8.7 | 8.9 | 9.1 | 9.3 | 9.5 | **9.5** |
| 6. Mobile-First Craft | 8.8 | 9.0 | 8.9 | 9.3 | 9.4 | **9.5** |
| 7. Acessibilidade & Zero-CLS | 8.6 | 8.9 | 8.8 | 9.3 | 9.5 | **9.6** |
| **Média Geral** | **8.50** | **8.85** | **8.90** | **9.19** | **9.31** | **9.59** |
| **Veredito** | Reprovado | Reprovado | Reprovado | Reprovado | Reprovado (1 P1) | **APROVADO (0 P0, 0 P1)** |

### Principais evoluções entre rodadas
- **R1 -> R2**: eliminação do vazio superior no card `#hora` e alinhamento de topo (`align-items: start`) no cabeçalho de `#presenca`.
- **R3 -> R4**: transição para auditoria mobile-first (`390x844 @2x`), elevação dos chips e toggles a `>= 44px`, botões em largura total na simulação e primeira prova antes/depois em `#hora`.
- **R4 -> R5**: adição do botão interativo `Chamar próximo` em `#fila`, remoção dos seletores duplicados de universo no mobile, correção do menu mobile para `100%` com scrim, Fraunces itálica em todos os H2 de seção, fade nas abas de `#demonstracao` e reforço de contraste no FAQ e tema escuro.
- **R5 -> R6 (Aprovação)**: eliminação da última violação de honestidade (P1 em `#site` com vídeo legado contendo `4,9` / `214 avaliações` e oferta `15%` em `#presenca`), adição de `Exemplo ilustrativo · Dados fictícios` em `#fila` e `#clientes`, reposicionamento do toast inferior no hero `1440px` para fora do aparelho, remoção do seletor duplicado em `#presenca` também no desktop e elevação da opacidade da navbar fixa para `0.98`.

Polimento opcional registrado em R6 (não bloqueante): leve truncamento de texto (`Barbearia ...` / `Studio Aur...`) ao lado do pill `Agendamento online` no cabeçalho da mini-vitrine `#site`.

---

## 4. Validação ao vivo com Computer Use (`browser`, viewport `390x844`)

Executada sobre `http://127.0.0.1:3000/#/landing` em `390x844`:
1. Carregamento inicial sem erros JS de runtime e sem overflow horizontal (`Sua barbearia cheia.` visível).
2. Troca `Barbearia -> Salão de beleza -> Barbearia` alternando paleta (`#17132A`), títulos e parâmetros de URL.
3. Menu mobile abrindo em largura total (`390px`) e fechando corretamente.
4. Card `#hora`: toque em `Corte masculino` recalculou de `60 min · R$ 85,00` (`R$ 23,00 / hora`) para `40 min · R$ 50,00` (`R$ 18,00 / hora`).
5. Card `#fila`: toque em `Chamar próximo` moveu `Leonardo Dias` para `01 · Na cadeira`.
6. Card `#gestao`: toque em `Comissões` alternou para `O que pagar a cada profissional.` (`R$ 1.440,00`, `Lucas · R$ 764,00`).
7. Seção `#presenca`: capítulo `03 Antes e depois` exibiu o comparador interativo `Antes / Depois`.
8. Seção `#demonstracao`: aba `Agenda` atualizou tarefa, legenda e destino (`#/demo/barber/agenda`).
9. Seção `.landing-faq`: toque na primeira pergunta expandiu a resposta completa.

Observação técnica do ambiente: dentro do proxy sandbox do subagente `browser`, requisições a arquivos estáticos em `/landing/` e `/presenca/` retornaram HTTP 403; fora desse proxy (curl direto no Vite `http://127.0.0.1:3000`, suíte Playwright e bateria de 43 prints no Google Chrome headless), todos os ativos responderam HTTP 200 com `naturalWidth > 0`.

---

## 5. Imagens geradas e ativos visuais

Foram geradas 11 imagens conceituais e editoriais via `generate_image` e auditadas em 3 rodadas pelo subagente `agendix-image-art-critic`. Cinco peças atingiram o gate editorial (`>= 9.2/10`) e estão registradas em `public/landing/ASSETS.md`:
- `concept_hero_barber_v2` (9.50) e `concept_hero_beauty_v3` (9.45) — referências de direção visual do hero escuro;
- `concept_bento_system_v2` (9.60) — referência de direção visual do Bento Grid modular;
- `editorial_barber_craft_v2` (9.65) e `editorial_beauty_craft_v2` (9.45) — convertidas e otimizadas para `public/landing/editorial-{barber,beauty}-{800,1600}.webp` e aplicadas na página em `#historia` e na mini-vitrine `#site`.

---

## 6. Inventário de prints finais (`docs/landing/prints/`)

- **Mobile (`390x844 @2x` e `320x700 @2x`, 34 prints em `docs/landing/prints/mobile/`)**: hero inicial, menu aberto com scrim, Hora de cadeira antes/depois, Seu site factual, Fila antes/depois, Clientes, Gestão Financeiro/Comissões, Presença Capa/Antes e depois, Simulação, História, FAQ aberto, Fecho/Rodapé e `320px` (nos dois universos).
- **Desktop e Tablet (`1440x900` e `768x1024`, 9 prints em `docs/landing/prints/desktop/`)**: hero Barber/Beauty, Bento Grid, Presença, Simulação, Fecho, página inteira Barber/Beauty e Tablet `768px`.
