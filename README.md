# Circuit-Viewer

# Logisim · CMOS Visualizer

Aplicação CAD web interativa para importar ficheiros **`.circ` do Logisim** e explorar circuitos digitais desde o nível de blocos até aos **transístores MOSFET (PMOS / NMOS)** em tempo real, construída com **Three.js**, **ELKjs**, **Vite** e **Tailwind CSS**.

<!-- Substitui o link abaixo por um GIF gravado a mostrar a transição: Vista Simples -> Vista Detalhada (CMOS) -> Vista Completa -->
![Demo Logisim CMOS](./docs/demo_gif.gif)

---

## Funcionalidades Principais

* **Importação nativa de `.circ` (Logisim):** Suporte a circuitos individuais, sub-circuitos internos e bibliotecas `.circ` externas (arrastar e largar múltiplos ficheiros em simultâneo), com deteção automática de pinos e dimensões.
* **Hierarquia de 3 Vistas:**
  * **Vista Simples (`1`):** Esquema limpo em portas lógicas e blocos de sub-circuitos.
  * **Vista Detalhada (`2`):** Expande portas elementares para o respetivo esquema interno CMOS (`VDD`/`GND`, PMOS e NMOS) e expande sub-circuitos para o seu circuito interno.
  * **Vista Completa (`3`):** Expande toda a hierarquia até ao nível de transístores (ou portas lógicas) com roteamento ortogonal automático via **Eclipse Layout Kernel (`elkjs`)**.
* **Simulação Interativa & Câmara Lenta:** Alterna entradas, usa blocos **Clock** com Play/Pause e frequência ajustável no próprio canvas, acompanha ondas de propagação passo-a-passo ($1\Delta$) e analisa sinais no **Osciloscópio Digital**.
* **Métricas de Engenharia & Guia de Física:** Calcula automaticamente contagem PMOS/NMOS, profundidade lógica (caminho crítico $\Delta$), atraso estimado ($t_{pd}$), frequência máxima teórica e tabela de verdade interativa.
* **Temas & Exportação:** Modo Claro (*Technical Paper*) e Modo Escuro (*YouTube Dark*) persistidos em `localStorage`, com exportação em alta resolução (**PNG 1×–3×** e **SVG**).

---

## Como Correr Localmente

```bash
# 1. Instalar dependências
npm install

# 2. Iniciar servidor de desenvolvimento (Vite)
npm run dev

# 3. Compilar para produção
npm run build
```

---

## Stack Tecnológica

* **Renderização 2D/3D:** Three.js (Câmara Ortográfica 2D pura + Perspetiva 3D)
* **Layout Ortogonal:** `elkjs` (Eclipse Layout Kernel)
* **Build & Estilo:** Vite + Tailwind CSS

======================================================================================


# What to add next:

- ## Settings place with: DONE
    - > Background theme (dark or light)
    - > Change between (Resistor Transistor Logic Gates & CMOS logic gates)

- ## Fix 1: DONE
 > Fix the logic of detecting ports of the gates (and rearange the layout of cables inside of the smaller circuits) being
 > able to create multiplexers automatically with NOT and AND gates
 > Seguindo o site (https://exclusivearchitecture.com/03-technical-articles-IC-02-04-register-transfer-level.html)

- ## Teoria ligada ao circuito em tempo real:
 Em vez de teres apenas texto estático no guia, aproveita o motor que já
 construíste. Por exemplo, ao inspecionar uma porta ou um transístor, destacar visualmente o caminho elétrico fechado
 (de VDD até à saída ou da saída até GND) e mostrar a expressão booleana da porta torna a teoria muito mais intuitiva de
 estudar.

- ## Mais componentes nativos do Logisim: DONE
 > Para aguentar circuitos sequenciais e aritméticos mais ambiciosos, os próximos
 > blocos que fazem mais diferença são um Clock automático (com Play/Pause e frequência ajustável)
 >   - Multiplexadores (MUX) e Flip-Flops (D, JK, T) podem ser criados com os gates menores

- ## Métricas de engenharia no painel Sistema: DONE
 > Como já tens o grafo do circuito montado, é simples calcular e mostrar a
 > profundidade lógica (caminho crítico em número de portas), o que liga diretamente à teoria de atraso de propagação
 > (propagation delay), e talvez um botão para abrir um painel com mais teoria a explicar as demoras (relativas á
 > velocidade da luz e assim)

- ## Atalhos de teclado e apresentação no GitHub: DONE
 > Atalhos simples (1, 2, 3 para mudar de vista, Espaço para avançar passo
 > na câmara lenta, C para centrar) dão logo outra fluidez ao uso diário.
 > E um README.md no repositório com um GIF curto a mostrar a transição de Vista Simples → CMOS → Completa valoriza imenso
 > o projeto como peça de portfólio.

- ## Consumo Estático vs. Dinâmico (ao alternar RTL ↔ CMOS):
 Já que vais ter os dois modos nas definições, podes mostrar um indicador simples de corrente/potência. No modo RTL,
 vê-se logo que existe dissipação contínua de energia na resistência sempre que o transístor conduz (consumo estático);
 no modo CMOS, o consumo em repouso é praticamente zero e só dispara no momento exato da comutação. É a melhor forma
 visual de perceber porque é que o CMOS domina os processadores modernos.

- ## Deteção de Glitches (Hazards) no Osciloscópio: DONE
 > Como já tens Câmara Lenta e Osciloscópio Digital, quando duas entradas chegam a uma porta com profundidades lógicas
 > diferentes (por exemplo, uma direta e outra após um NOT), pode surgir um pulso falso momentâneo antes de o circuito
 > estabilizar. Assinalar esse pico a amarelo no osciloscópio liga diretamente à tua secção de propagation delay.

- ## Expressão Booleana e Mapa de Karnaugh (K-Map): DONE
 > Como o simulador já calcula automaticamente a Tabela de Verdade completa, estás a um passo de gerar também a equação
 > booleana do circuito e o Mapa de Karnaugh (para circuitos combinatórios até 4 entradas) no painel lateral.
 > (Adicionar um botão que mostra um painel com todos esses novos dados, mapa de Karnaugh e circuito booleano, para
 > permitir ser apenas uma resposta se alguêm quiser calcular no papel primeiro)

- ## Persistência em localStorage nas Definições: DONE
 > Quando criares o menu de Settings (tema claro/escuro, RTL/CMOS, velocidade da câmara lenta), guarda as escolhas em
 > localStorage para a aplicação abrir sempre exatamente como a deixaste.

- ## Fix 2:
 Organizar melhor o menu de teorias (Física e Componentes). Em vez desse botão, colocar um botão de (Teoria) ou algo
 assim e lá dentro ter a aba de "Física e Componentes", onde tem as páginas já existentes, e depois ter outras abas com
 outras páginas com outras informações importantes para aprender

- ## Adicionar 2:
 Adicionar dados num dos cantos da tela (canto inferior esquerdo por exemplo), métricas como (energia gasta se for RTL
 por exemplo), e mais 2 ou 3 dados assim, importantes

- ## Adicionar 3:
 Fazer uma pequena sequência tipo gif ou passagem de slides para mostrar o que acontece dentro dos transistores tipo n e
 tipo p. Mostrando o movimento dos eletrões e como o caminho se forma.

- ## Fix 3:
 Melhorar a exposição de informação no painel lateral, separando em blocos que deêm para minimizar (apenas os
 necessários de minimizar, os restantes mantém-se abertos)



# === Futura Versão 2.0: ===

- ## Suporte a Barramentos Multi-bit (Splitter) do Logisim:
 Se o objetivo é avançar para o nível Register Transfer Level (como no artigo que guardaste — registos, somadores de
 4/8 bits ou uma pequena ALU), suportar fios com largura maior que 1 bit e o componente Splitter do Logisim é o que vai
 permitir importar esses circuitos sem erro.