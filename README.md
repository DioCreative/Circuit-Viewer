# Circuit-Viewer

What to add next:
- Settings place with:
    - Background theme (dark or light)
    - Change between (Resistor Transistor Logic Gates & CMOS logic gates)

- Fix the logic of detecting ports of the gates (and rearange the layout of cables inside of the smaller circuits) being
 able to create multiplexers automatically with NOT and AND gates
 Seguindo o site (https://exclusivearchitecture.com/03-technical-articles-IC-02-04-register-transfer-level.html)

- Teoria ligada ao circuito em tempo real: Em vez de teres apenas texto estático no guia, aproveita o motor que já
 construíste. Por exemplo, ao inspecionar uma porta ou um transístor, destacar visualmente o caminho elétrico fechado
(de VDD até à saída ou da saída até GND) e mostrar a expressão booleana da porta torna a teoria muito mais intuitiva de
estudar.

- Mais componentes nativos do Logisim: Para aguentar circuitos sequenciais e aritméticos mais ambiciosos, os próximos
 blocos que fazem mais diferença são um Clock automático (com Play/Pause e frequência ajustável)
    - Multiplexadores (MUX) e Flip-Flops (D, JK, T) podem ser criados com os gates menores

- Métricas de engenharia no painel Sistema: Como já tens o grafo do circuito montado, é simples calcular e mostrar a
 profundidade lógica (caminho crítico em número de portas), o que liga diretamente à teoria de atraso de propagação
  (propagation delay), e talvez um botão para abrir um painel com mais teoria a explicar as demoras (relativas á
   velocidade da luz e assim)

- Atalhos de teclado e apresentação no GitHub: Atalhos simples (1, 2, 3 para mudar de vista, Espaço para avançar passo
 na câmara lenta, C para centrar) dão logo outra fluidez ao uso diário.
 E um README.md no repositório com um GIF curto a mostrar a transição de Vista Simples → CMOS → Completa valoriza imenso
  o projeto como peça de portfólio.