======================================================================================


# What to add next:

- ## Settings place with: DONE
    - > Background theme (dark or light)
    - > Change between (Resistor Transistor Logic Gates & CMOS logic gates)

- ## Fix 1: DONE
 > Fix the logic of detecting ports of the gates (and rearange the layout of cables inside of the smaller circuits) being
 > able to create multiplexers automatically with NOT and AND gates
 > Seguindo o site (https://exclusivearchitecture.com/03-technical-articles-IC-02-04-register-transfer-level.html)

- ## Teoria ligada ao circuito em tempo real: DONE
 > Em vez de teres apenas texto estático no guia, aproveita o motor que já
 > construíste. Por exemplo, ao inspecionar uma porta ou um transístor, destacar visualmente o caminho elétrico fechado
 > (de VDD até à saída ou da saída até GND) e mostrar a expressão booleana da porta torna a teoria muito mais intuitiva de
 > estudar.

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

- ## Fix 2: DONE
 > Organizar melhor o menu de teorias (Física e Componentes). Em vez desse botão, colocar um botão de (Teoria) ou algo
 > assim e lá dentro ter a aba de "Física e Componentes", onde tem as páginas já existentes, e depois ter outras abas com
 > outras páginas com outras informações importantes para aprender

- ## Adicionar 2: DONE
 > Adicionar dados num dos cantos da tela (canto inferior esquerdo por exemplo), métricas como (energia gasta se for RTL
 > por exemplo), e mais 2 ou 3 dados assim, importantes

- ## Adicionar 3: DONE
 > Fazer uma pequena sequência tipo gif ou passagem de slides para mostrar o que acontece dentro dos transistores tipo n e
 > tipo p. Mostrando o movimento dos eletrões e como o caminho se forma.

- ## Fix 3: DONE
 > Melhorar a exposição de informação no painel lateral, separando em blocos que deêm para minimizar (apenas os
 > necessários de minimizar, os restantes mantém-se abertos)

- ## Pesquisa / filtro rápido no Centro de Teoria: DONE
 > Com 3 abas e 13 tópicos, um campo simples de filtragem poupa cliques quando queres rever um conceito específico (como
 > De Morgan, setup time ou Latch D).

- ## Validação leve na distribuição de conteúdos: DONE
 > Em theoryModal.js, garantir que cada topic.id declarado em THEORY_TABS tem correspondência em TOPIC_HTML (com um aviso
 > discreto na consola se faltar algum) evita páginas vazias ao editar o ficheiro de textos.

- ## Ligação bidirecional com o circuito ativo: DONE
 > No cartão Teoria em Tempo Real do Inspetor, poder saltar diretamente para o tópico correspondente do Centro de Teoria
 > (por exemplo, abrir Portas Lógicas ao inspecionar uma NAND, ou Glitches & Hazards quando o osciloscópio deteta um pico).

- ## Revisão de consistência terminológica: DONE
 > Manter a mesma convenção em todo o theoryContent.js (por exemplo, Gate vs Porta, notação de negação e unidades de
 > tensão) facilita futuras traduções ou exportações.

- ## Resumo de hazards / glitches na sessão: Done
 > Além do destaque no osciloscópio, um contador discreto de quantos picos ocorreram desde o último Clear ajuda a validar
 > correções no circuito.

- ## Estado vazio e mensagens de erro legíveis: Done
 > Verificar o que acontece ao carregar um .circ inválido, sem pinos ou com sub-circuitos em falta, para que o utilizador
 > saiba sempre o que corrigir.


# === Futura Versão 2.0: ===

- ## Suporte a Barramentos Multi-bit (Splitter) do Logisim:
 Se o objetivo é avançar para o nível Register Transfer Level (como no artigo que guardaste — registos, somadores de
 4/8 bits ou uma pequena ALU), suportar fios com largura maior que 1 bit e o componente Splitter do Logisim é o que vai
 permitir importar esses circuitos sem erro.

- ## Respeito a prefers-reduced-motion na animação:
 Na animação dos transístores, começar em pausa ou reduzir o ritmo automático quando o sistema pede movimento reduzido
 melhora a acessibilidade.

- ## Criar o modo RTL:
 Criar o outro modo de apresentação dos gates com RTL.

- ## Consumo Estático vs. Dinâmico (ao alternar RTL ↔ CMOS):
 Já que vais ter os dois modos nas definições, podes mostrar um indicador simples de corrente/potência. No modo RTL,
 vê-se logo que existe dissipação contínua de energia na resistência sempre que o transístor conduz (consumo estático);
 no modo CMOS, o consumo em repouso é praticamente zero e só dispara no momento exato da comutação. É a melhor forma
 visual de perceber porque é que o CMOS domina os processadores modernos.

- ## Aviso claro de limitação no modo RTL:
 Como o simulador de base é orientado a lógica/CMOS, indicar no indicador de potência/HUD quando uma métrica é estimada
 (ex.: dissipação estática na resistência de pull-up / pull-down e picos dinâmicos na comutação) evita confundir
 estimativa didática com simulação SPICE.