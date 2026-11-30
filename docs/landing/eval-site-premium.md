# Eval — landing pública, princípios de site premium

Critério de recusa do vídeo (Gustavo Campelo, “A Psicologia de um Site Premium”): se o hero ou a página inteira pender para o lado **Vértice** (UX correto, sem vida, cara de IA/template), é recusa — não ajuste cosmético. O lado **Henrietta Said** vale como coerência de marca, não como estilo a copiar (nada de cartoon, pastel, cursor custom ou marquee).

Posicionamento: *o serviço que faz o seu salão crescer.* Cliente: dono de barbearia, cabeleireiro, manicure, dono de salão.

## Estado em 30 Nov 2026

Bob recusou a rodada noite/latão (nota dele ~6,5) com prints reais. O Rhian manteve este PR como base e trocou a cor. A página agora usa a paleta neutra que estava na `main`: branco, texto `#202833`, cinza `#475569`, destaque `#536174` / `#3c4b5d`, superfície `#f3f5f7`, linha `#dbe1e7`. Latão e fundo noturno saíram. Dourado e roxo só aparecem dentro das telas do app e do site de exemplo.

**Isto não é aceite.** Aguarda revisão do Bob e OK do Rhian.

Na implementação, Claude Sonnet 5.5 high não iniciou (cota esgotada). Um Grok 4.7 high separado leu os prints: primeiro 7/10, recusa, halo 390 não; depois do celular inteiro acima do aviso, 9/10, lado identidade, halo 1280 e 390 sim.

Confirmação pedida pelo Rhian, só com Grok 4.7 high, sem Composer e sem Sonnet:

- Testes (`bc-b4d54f80`): Vitest da landing, da rota raiz e do MarketingConsent, 3 arquivos, 20 testes, exit 0.
- Validador (`bc-43ffee4c`): typecheck e lint exit 0; Playwright site-v2 da landing, 8/8; nenhum `#d4b07a`, `#14110e` ou `#e2c28d` no CSS da landing.
- Crítico de UI (`bc-6d1dc3b2`): leitura 9/10, lado identidade, halo 1280 sim, halo 390 sim. A faixa branca entre o hero e a demonstração continua na ressalva.

Nenhuma dessas leituras é aceite. O Bob reviu o head `8df1fef0` e manteve a paleta, o título por nicho, o aviso e a lista; pediu só a coluna do hero, o texto da demonstração no topo e a seta da lista como link de verdade. Isso foi corrigido e continua sem aceite. Aguarda revisão do Bob e OK do Rhian.

## Visão de identidade (antes de implementar)

**Nome da visão:** ofício em crescimento.

O AgendiX não é um painel SaaS genérico. É a ferramenta do estabelecimento que quer crescer com clareza — o mesmo profissionalismo de um salão bem cuidado, sem jargão técnico.

| Camada | Decisão |
|---|---|
| Sentimento em 50 ms | Confiança, ofício, crescimento. Não “app de gestão”. |
| Paleta | Noite quente (`#14110e`), papel creme (`#f4eee4`), latão (`#d4b07a`). Nada de ardósia/azul SaaS. |
| Tipo | Chivo em escala grande e apertada no título; Inter só no miolo curto. Sem fonte de CDN. |
| Imagem | Foto de ofício no hero (barbearia cinematográfica / salão editorial), produto (celular) como ponto focal único. |
| Ritmo | Escuro (hero + demo + presença + fecho) / papel (produto + história + passos + FAQ). Poucos blocos grandes. |
| Detalhe de marca | Filete de latão e botão de latão — o equivalente “que continuaria fazendo sentido no Instagram”. Sem cursor custom. |
| O que se corta | Textão, grade de cards pequenos, seções que competem, slogan abstrato (“Cresça com clareza”). |

## Critérios de aceite (escritos antes do código)

1. **Halo 50 ms, desktop 1280 e mobile 390.** O hero comunica, num olhar: é agenda; é para barbearia/salão; faz o negócio crescer. Título curto. Um ponto focal. CTA de criar conta óbvio.
2. **Clareza.** Visual > textão. Sem grade densa de cards pequenos. Sem blocos explicando cada opção. A perfeição é quando não há mais nada a tirar.
3. **Identidade vs. Vértice.** Paleta, tipo, imagem e ritmo coerentes ponta a ponta. Se parecer template/IA/SaaS morto, recusa.
4. **Conversão.** `Crie sua conta grátis` / `Criar conta` visíveis; `href` real para `/#/register` (com `type=` se o nicho foi escolhido). Termo de teste sem cartão, sem prazo inventado.
5. **Tracking.** Preservar `data-meta-section` (`hero`, `demo`, `presenca`, `feature_*`, `offer`, `faq`, `cta_final`), ids `#demonstracao` `#produto` `#presenca` `#historia` `#landing-main`, `trackLandingCta`, `useMetaLandingEngagement`, `useMetaSectionViews`, `useMetaDemoBridge`. Nicho no hero (`Seu tipo de negócio`).
6. **Site Presença.** Continua com 4 capítulos, troca de segmento, viewport, links reais, sem iframe.
7. **Acessibilidade.** Contraste do texto e do CTA; `:focus-visible`; skip link; `prefers-reduced-motion` desliga animação; um único `h1`.
8. **Copy.** pt-BR, fatos verdadeiros, sem números/depoimentos inventados, sem “Meta” / “Conversions API” na face.
9. **Escopo.** Só landing + CSS/assets/testes dela. Login, Register, onboarding, Stripe, banco, `api/` intocados (hash SHA de Login/Register).
10. **Consentimento.** `MarketingConsent` intacto; CI “Meta consent (393px and 1280px)” continua verde.

## Como o eval foi rodado

O pedido pedia **claude-sonnet-5.5 com raciocínio high**. A cota desse modelo (e do medium da mesma família) estava esgotada neste ambiente. O crítico independente rodou então em **Grok 4.7 high**, com os mesmos critérios, prints reais (1280 e 390) e recusa obrigatória se pendesse a Vértice.

## Rodadas

### Rodada 0 — critérios (antes do código)

- Avaliado: estado da `main` `5e764bb7` (PR #265 já mesclado).
- Veredito: **não aprovado para permanecer**. Hero slate-on-white, Inter + Chivo em layout SaaS, seletor + celular + dois CTAs competindo, slogan abstrato. Pende para Vértice.
- O que muda a seguir: identidade quente, título de crescimento, hero enxuto, paleta ponta a ponta.

### Rodada 1 — primeira implementação

- Avaliado: hero noite/latão, Chivo enorme, foto de ofício, celular, seções ainda catálogo.
- Veredito: **RECUSA**. Lado **Vértice**. Halo 1280 SIM / 390 NÃO. Nota **6**.
- Motivo: paleta nova, miolo ainda folheto de funcionalidades; véu comia o ofício no 390; celular cortado; pilares 01–04 e lista creme competiam.
- O que mudou depois: véu mais aberto; celular mostra o painel; copy das listas cortada; pilares ocultos; passos só com título.

### Rodada 2 — cortes (prints parcialmente inválidos)

- Um full-page saiu em 390 px por captura em paralelo. O crítico leu o arquivo errado como hero 1280.
- Veredito: **RECUSA**. Lado **Vértice**. Nota **6**. Parte da recusa era artefato de print.
- O que mudou depois: lista única de 7 nomes; capítoles do Presença como abas-texto; foto da história = corte real; label do celular some no 390; prints sequenciais.

### Rodada 3 — prints corretos

- Veredito: **RECUSA**. Lado **IDENTIDADE** (primeira vez). Halo 1280 SIM / 390 SIM. Nota **6**.
- Motivo: CTA “Testar demonstração” quebrava no 390; seletor de nicho no vão sob o celular; abas do Presença abaixo do mock; hero e história com a mesma foto.
- O que mudou depois: seletor no bloco do título; abas do Presença acima do site; foto da história = ofício de salão (secador); CTA mobile em coluna única.

### Rodada 4 — noite/latão, depois recusada pelo Bob

A leitura do crítico nesta rodada foi identidade, 9/10. Bob recusou em seguida (~6,5) com prints reais. O bloco abaixo é o registro daquela leitura, não o estado atual.

- Avaliado: `r4-hero-1280.png`, `r4-hero-390.png`, `r4-full-1280.png`, `r4-presenca-1280.png`.
- Leitura daquele crítico, depois recusada pelo Bob: lado identidade, 9/10. Não vale como aceite.

Declaração obrigatória (Campelo, “como aplicar”, ~14:40–14:54):

- O hero, em 50 ms no **desktop 1280**, comunica **agenda que faz o salão/barbearia crescer**? **SIM.** Tesoura na barba, “Faça o seu salão crescer.”, botão latão e o celular com o dia (horário, receita, agenda).
- O hero, em 50 ms no **mobile 390**, comunica a mesma coisa? **SIM.** A mesma frase, o quíquer “Agenda para barbearias e salões”, CTA latão na linha inteira, celular com “Olá, Rafael” e “Agendar”.
- A página inteira pende para o lado **Vértice** (UX correto, sem vida, cara de IA/template) ou para o lado **identidade** (paleta própria, tipo grande, detalhe de marca coerente)? **IDENTIDADE.** Se fosse Vértice, seria recusa.

Não é cópia de Henrietta Said, Apple, Nike, Deadly Ponies, Second Ride ou Lando Norris: o ofício (noite, creme, latão, foto de barbearia/salão) é o da AgendiX. Sem cartoon, pastel, cursor custom ou marquee.

### Rodada 5 — paleta neutra (30 Nov 2026)

- O que mudou: fundo branco e destaque cinza-azulado no lugar de noite/latão; título segue o nicho (“Faça a sua barbearia crescer.” / “Faça o seu salão crescer.”); fotos de ofício por nicho, sem o salão vazio em P&B; cada item do produto diz o que faz; abas da demo numa linha no desktop e em grade 3×2 no celular, sem segundo seletor de nicho; o aviso de cookies (o que já existia) fica abaixo do botão e do celular no 1280 e no 390.
- Crítico: Sonnet 5.5 high sem cota. Grok 4.7 high, agente separado. Primeira leitura 7/10, recusa. Segunda leitura, depois do celular inteiro acima do aviso: 9/10, lado identidade, halo 1280 sim, halo 390 sim.
- Estado: aguarda revisão do Bob e OK do Rhian. A leitura do crítico não é aceite.
- Confirmação seguinte, só Grok 4.7 high: testes 20/20, validador com typecheck, lint e site-v2 8/8, crítico de novo em 9/10, lado identidade, halo 1280 e 390 sim. Continua sem aceite.

Ressalvas da leitura (não são aceite): no desktop, ao rolar, há uma faixa branca entre o hero e a demonstração, do tamanho do aviso, para o cartão não cortar o título seguinte. No 320 o aviso ainda cobre a base do celular; o cumprimento e o botão Agendar ficam visíveis.

## Checklist de aceite

| # | Critério | Resultado |
|---|---|---|
| 1 | Halo 50 ms 1280 e 390 | Leitura do crítico desta rodada: sim nos dois. Aguarda Bob e Rhian |
| 2 | Clareza / corte de catálogo | Atendido com ressalva da demo (6 abas obrigatórias) |
| 3 | Identidade, não Vértice | Atendido |
| 4 | CTA criar conta óbvio | Atendido |
| 5 | Tracking e âncoras | Atendido (ids e `data-meta-section` preservados) |
| 6 | Showcase Presença | Atendido (4 capítulos, nicho, viewport, sem iframe) |
| 7 | Acessibilidade | Atendido no CSS (`:focus-visible`, reduced-motion, 1 h1) |
| 8 | Copy verdadeira | Atendido |
| 9 | Escopo (sem login/signup/banco) | Atendido |
| 10 | MarketingConsent intacto | Atendido |
