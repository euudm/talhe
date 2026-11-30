# Talhe · ateliê de lapidação (fictício)

Site imersivo de uma joalheria fictícia, feito como peça de portfólio. A ideia em uma frase: **a pedra é lapidada enquanto você rola a página e termina no anel que você mesmo monta.**

Toda a rolagem conta uma história só, e o objeto 3D nunca sai da tela:

| Etapa | O que acontece |
|---|---|
| I · bruta | Uma pedra fosca e cinza, deformada por ruído, gira devagar. |
| II · desbaste | A pedra encolhe até o contorno redondo. O peso cai de 2,10 ct para 1,02 ct. |
| III · facetas | Cada faceta é cortada na ordem real (mesa, coroa, pavilhão). O contador vai de 0 a 57, e um traço de cobre acende na faceta do momento. |
| IV · polimento | As facetas viram espelho e aparece o fogo: luz que se abre em cor dentro da pedra e respinga na parede. Mouse ou dedo giram a luz. |
| V · engaste | O aro sobe e as 4 garras dobram sobre a coroa. |
| VI · coleção | Solitário, três pedras e aparador, trocados na mesma cena. |
| VII · monte o seu | Modelo, metal (ouro branco, amarelo ou rosé) e pedra (diamante, esmeralda, safira ou rubi). O botão abre o WhatsApp com a mensagem pronta. |
| VIII · visita | O ateliê (endereço inventado) e o rodapé. |

## Técnica

- **Pedra 100% em código.**
  - As 57 facetas do brilhante redondo são geradas num Web Worker, junto com a pré-forma e a pedra bruta.
  - O vertex shader faz a transição entre as três formas, faceta por faceta, usando a ordem de corte gravada em cada vértice.
- **Fogo físico, não pintado.**
  - O fragment shader traça o raio dentro da pedra contra os 73 planos das facetas, com até 5 reflexões internas e reflexão total.
  - Na saída, cada cor usa um índice de refração diferente (2,395, 2,42 e 2,445).
  - Esmeralda, safira e rubi mudam o índice e a absorção ao longo do caminho da luz.
- **Estúdio calculado.**
  - Softboxes, réguas de luz, cartões pretos e um cartão cobre são funções no shader, sem cubemap e sem PMREM.
  - O metal do anel reflete o mesmo estúdio.
- **Parede de luz.**
  - Os feixes e as lascas de arco-íris atrás da pedra são calculados em meia resolução numa textura e só copiados para a tela.
- **Anel procedural.**
  - O aro é um torno com perfil "comfort fit".
  - As garras são tubos que dobram no vertex shader em volta de um pivô.
- **Desempenho.**
  - Os shaders são compilados durante o loader (`compileAsync`).
  - A resolução se adapta sozinha quando a pedra polida pesa.
  - O loop pausa quando a aba fica escondida.
  - O Lenis só roda no desktop.
  - Os textos sobre o 3D mexem apenas em `transform` e `opacity`.
- **Acessibilidade e fallback.**
  - `?lite=1`, ou um aparelho sem WebGL, mostra uma imagem do anel renderizado pelo próprio site.
  - O site respeita `prefers-reduced-motion` e tem um link para pular a lapidação.

Stack: Vite, Three.js, GSAP ScrollTrigger e Lenis. Fontes: Instrument Serif, Geologica e Azeret Mono.

## Rodar

```bash
npm install
npm run dev      # http://localhost:5215
npm run build
npm run preview  # http://localhost:5216
```

Parâmetros de teste: `?lite=1` (sem 3D) e `?semparede` (sem a parede de luz).

## Observações

- Marca, textos, endereço e medidas são inventados. O contato usa `wa.me/?text=` sem número.
- O projeto não tem testes automáticos. A validação foi visual, com Playwright, em 1440x900, 1280x720, 390x844 e 375x667.

Site por Allaska, 2026.
