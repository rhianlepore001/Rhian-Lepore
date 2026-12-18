# Landing pública do AgendiX

Esta revisão parte de `5c1e9b65`. Os relatórios anteriores em `eval-living-craft.md` e `eval-site-premium.md` registram versões específicas. Suas notas e medidas não valem como aprovação da versão atual.

## Decisões visuais

- **Manter a identidade de cada segmento.** As duas versões usam a mesma estrutura, Chivo para títulos, Inter para leitura e o itálico editorial no segmento. Dourado e lilás acompanham o negócio selecionado. Os botões de escolha também indicam o estado por `aria-pressed`.
- **Dar prioridade ao cadastro.** A primeira tela mostra uma única ação de cadastro em destaque. A demo pode ser aberta sem cadastro. O botão de cadastro no cabeçalho aparece após a saída da ação principal. O menu inclui acesso direto às dúvidas sobre o teste.
- **Mostrar o ambiente e uma prévia do produto.** No desktop, combinar as fotos locais de 720 px com a prévia completa do painel e a identificação dos dados fictícios. No celular, priorizar a tela do produto e dispensar a foto na primeira seção. A versão de desktop tem um custo adicional de imagem. Medir a transferência antes de acrescentar novas mídias. A tela de Salão deve evitar o download antecipado da tela de Barbearia.
- **Revisar a regra de cor.** O dourado anterior nos números dos passos teve contraste de 4,32 para 1 no celular. Em superfícies claras, usar `#805B0E` para o destaque Barber. Conferir os pares com as cores de fundo efetivas.
- **Retirar a barra financeira fixa.** Ela repetia a proporção 56/44 para valores diferentes. Os exemplos de gestão mostram valores identificados como ilustrativos. Preços e prazos dependem da oferta. Não inventar condições, depoimentos ou ganhos.

## Contratos de navegação

Manter a primeira tela em `index.html` coerente com `pages/Landing.tsx` e `components/landing/LandingShellBridge.tsx`. Testar com uma janela sem sessão em `/` e em `/#/landing?tipo=beauty`. O fluxo público usa fragmentos de URL e compartilha a opção `useTransitions={false}` do HashRouter com o aplicativo.

A marca leva ao conteúdo principal sem apagar o segmento escolhido. Um link com `tela` válida deve abrir a seção correspondente da demonstração. Ao passar de desktop para celular, o iframe deve ser desmontado e o link de tela cheia deve manter o destino. O conteúdo da simulação é temporário.

## Verificação antes de publicar

1. Conferir as duas versões em 360 × 640, 390 × 844 e 1280 × 800 antes e depois de responder ao aviso de cookies. Verificar os pontos de quebra intermediários.
2. Conferir navegação por Tab, Escape, foco após abrir ou fechar o menu e acesso à FAQ. Medir alvos de 44 px nos controles principais e verificar links no texto separadamente.
3. Conferir os destinos de login, cadastro, demo e de cada prévia. Preservar os identificadores de eventos, o consentimento e o isolamento da demo. Usar apenas dados fictícios e integrações simuladas.
4. Rodar os testes de landing, privacidade e navegação, além de typecheck, lint, build e suíte completa. Validar o pacote de produção. Tratar resultados inconclusivos do axe separadamente.
5. Validar em Safari físico e com clientes em ambiente autorizado antes de concluir sobre usabilidade ou conversão. Capturas e testes automatizados não demonstram ganho comercial.
