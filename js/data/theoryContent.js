/**
 * ============================================================================
 * CENTRO DE CONTEÚDOS DE TEORIA (Ficheiro Único de Edição)
 * ============================================================================
 * Edita aqui TODOS os textos educativos da aplicação sem precisares de mexer
 * na lógica ou no código de interface.
 *
 * Onde é distribuído automaticamente:
 *  1. THEORY_TABS & TOPIC_HTML       -> Modal "Teoria" (js/ui/theoryModal.js)
 *  2. TRANSISTOR_ANIM_STAGES         -> Slides da animação NMOS/PMOS (js/ui/transistorAnim.js)
 *  3. LIVE_THEORY_TEXTS              -> Cartão "Teoria em Tempo Real" no Inspetor (js/ui/liveTheory.js)
 *
 * Como adicionar uma nova página ao Centro de Teoria:
 *  1. Adiciona { id: 'minha_pagina', title: '4. Novo Tópico' } numa aba de THEORY_TABS.
 *  2. Adiciona a chave minha_pagina: `...HTML...` em TOPIC_HTML.
 * Convenções: terminal físico = Gate | elemento lógico = porta lógica | tensões = 0 V / +3.3 V | negação = sobretraço em expressões booleanas.
 * ============================================================================
 */

export const THEORY_TABS = [
    {
        id: 'physics',
        label: 'Física e Componentes',
        subtitle: 'Dos semicondutores de silício às portas lógicas, memória e atrasos físicos',
        topics: [
            { id: 'nmos',        title: '1. Transístor NMOS' },
            { id: 'pmos',        title: '2. Transístor PMOS' },
            { id: 'cmos',        title: '3. Tecnologia CMOS' },
            { id: 'gates',       title: '4. Portas Lógicas' },
            { id: 'memory',      title: '5. Tensão e Latch D' },
            { id: 'hierarchy',   title: '6. Sub-circuitos' },
            { id: 'propagation', title: '7. Atraso & Velocidade da Luz' }
        ]
    },
    {
        id: 'algebra',
        label: 'Lógica & Álgebra',
        subtitle: 'Álgebra booleana, simplificação com Mapas de Karnaugh e sistemas sequenciais',
        topics: [
            { id: 'boolean', title: '1. Álgebra Booleana & De Morgan' },
            { id: 'kmap',    title: '2. Mapas de Karnaugh (K-Map)' },
            { id: 'combseq', title: '3. Combinatórios vs Sequenciais' }
        ]
    },
    {
        id: 'timing',
        label: 'Sinais & Temporização',
        subtitle: 'Glitches (hazards), relógios digitais e consumo de potência em chips modernos',
        topics: [
            { id: 'glitches', title: '1. Glitches & Hazards' },
            { id: 'clock',    title: '2. Relógio (Clock) & Frequência' },
            { id: 'power',    title: '3. Consumo & Potência CMOS' }
        ]
    }
];

export const TOPIC_HTML = {
    // ------------------------------------------------------------------------
    // ABA 1: FÍSICA E COMPONENTES
    // ------------------------------------------------------------------------
    nmos: `
        <h3 class="text-base font-bold text-gray-900">1. Transístor NMOS (Canal N)</h3>
        <p>O <strong>NMOS</strong> (<em>N-channel Metal-Oxide-Semiconductor</em>) é um transístor de efeito de campo construído sobre um substrato de silício dopado do <strong>tipo-P</strong> (rico em lacunas positivas), com duas regiões fortemente dopadas do <strong>tipo-N+</strong> que formam a <strong>Fonte (Source)</strong> e o <strong>Dreno (Drain)</strong>.</p>

        <div id="transistor-anim-mount"></div>

        <h4 class="text-xs font-bold text-gray-900 pt-1">Física do Efeito de Campo</h4>
        <p>Entre a Gate (metal ou polissilício) e o substrato existe uma fina camada isolante de <strong>dióxido de silício (SiO₂)</strong> — representada pelo espaço vazio no símbolo esquemático. Por isso, não passa corrente contínua para dentro da Gate; o controlo é puramente elétrico (campo elétrico).</p>
        <ul class="list-disc pl-5 space-y-1.5">
            <li><strong>Estado de Corte (OFF, Gate = 0 V):</strong> Sem tensão positiva na Gate, as junções N+/P bloqueiam a passagem de corrente entre Fonte e Dreno. O canal não existe.</li>
            <li><strong>Estado de Condução (ON, Gate = +3.3 V):</strong> Quando a tensão Porta-Fonte supera a tensão de limiar (<code>VGS &gt; Vth</code>), o campo elétrico repele as lacunas positivas do substrato e atrai eletrões livres para debaixo do óxido, formando uma <strong>camada de inversão (canal N)</strong> que liga eletricamente a Fonte ao Dreno.</li>
            <li><strong>Papel na Rede Pull-Down:</strong> Os NMOS são excelentes a transmitir o nível lógico <code>0</code> (GND), sendo colocados na metade inferior das portas CMOS.</li>
        </ul>
    `,

    pmos: `
        <h3 class="text-base font-bold text-gray-900">2. Transístor PMOS (Canal P)</h3>
        <p>O <strong>PMOS</strong> (<em>P-channel Metal-Oxide-Semiconductor</em>) é o complemento exato do NMOS. É fabricado num poço de silício do <strong>tipo-N</strong> (rico em eletrões), com regiões de Fonte e Dreno fortemente dopadas do <strong>tipo-P+</strong>.</p>

        <div id="transistor-anim-mount"></div>

        <h4 class="text-xs font-bold text-gray-900 pt-1">Porque é que o símbolo tem uma "bolha" na Gate?</h4>
        <p>A pequena circunferência (bolha) na Gate do PMOS indica que este componente é <strong>ativo a nível baixo (0 V)</strong> — ou seja, conduz exatamente ao contrário do NMOS:</p>
        <ul class="list-disc pl-5 space-y-1.5">
            <li><strong>Estado de Corte (OFF, Gate = +3.3 V):</strong> Com a Porta ao mesmo potencial da Fonte (<code>VDD = +3.3 V</code>), não há campo elétrico atrativo e o canal permanece fechado.</li>
            <li><strong>Estado de Condução (ON, Gate = 0 V):</strong> Quando a Porta desce para 0 V, o campo elétrico repele os eletrões do poço N e atrai <strong>lacunas positivas (h⁺)</strong> para debaixo do óxido, formando o <strong>canal P</strong>.</li>
            <li><strong>Papel na Rede Pull-Up:</strong> Os PMOS transmitem com perfeição o nível lógico <code>1</code> (VDD +3.3 V), ocupando sempre a metade superior das portas CMOS.</li>
        </ul>
    `,

    cmos: `
        <h3 class="text-base font-bold text-gray-900">3. Tecnologia CMOS (Complementary MOS)</h3>
        <p>A revolução dos microprocessadores modernos deve-se à combinação complementar de transístores <strong>PMOS (Pull-Up, ligados a VDD)</strong> e <strong>NMOS (Pull-Down, ligados a GND)</strong> na mesma porta lógica.</p>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 my-2">
            <div class="border border-gray-200 rounded p-3 bg-gray-50 space-y-1">
                <div class="font-semibold text-gray-900">Rede Pull-Up (PMOS)</div>
                <p class="text-[11px] text-gray-600">Liga a saída a <strong>VDD (+3.3 V)</strong> quando a função lógica exige saída <code>1</code>. Em portas NAND ficam em paralelo; em portas NOR ficam em série.</p>
            </div>
            <div class="border border-gray-200 rounded p-3 bg-gray-50 space-y-1">
                <div class="font-semibold text-gray-900">Rede Pull-Down (NMOS)</div>
                <p class="text-[11px] text-gray-600">Liga a saída a <strong>GND (0 V)</strong> quando a função lógica exige saída <code>0</code>. Tem sempre a topologia dual da rede Pull-Up (série ↔ paralelo).</p>
            </div>
        </div>
        <p>Como em estado estacionário <strong>apenas uma das duas redes está a conduzir</strong>, nunca existe um caminho direto de curto-circuito entre VDD e GND. O consumo de energia em repouso é praticamente zero.</p>
    `,

    gates: `
        <h3 class="text-base font-bold text-gray-900">4. Portas Lógicas em CMOS</h3>
        <p>Em silício CMOS, as portas inversoras (<code>NOT</code>, <code>NAND</code>, <code>NOR</code>) são as mais económicas porque exigem apenas um estágio. Portas não-inversoras (<code>AND</code>, <code>OR</code>) são construídas ligando uma <code>NAND</code> ou <code>NOR</code> a um inversor <code>NOT</code> na saída.</p>
        <div class="border border-gray-200 rounded overflow-hidden">
            <table class="w-full text-left text-[11px] font-mono-code">
                <thead class="bg-gray-50 border-b border-gray-200 text-gray-600">
                    <tr>
                        <th class="px-3 py-2">Porta</th>
                        <th class="px-3 py-2">PMOS / NMOS</th>
                        <th class="px-3 py-2">Total</th>
                        <th class="px-3 py-2">Topologia CMOS</th>
                    </tr>
                </thead>
                <tbody class="divide-y divide-gray-200 bg-white">
                    <tr><td class="px-3 py-1.5 font-semibold">NOT</td><td class="px-3 py-1.5">1 / 1</td><td class="px-3 py-1.5">2</td><td class="px-3 py-1.5 font-sans">1 PMOS + 1 NMOS</td></tr>
                    <tr><td class="px-3 py-1.5 font-semibold">NAND (2 ent.)</td><td class="px-3 py-1.5">2 / 2</td><td class="px-3 py-1.5">4</td><td class="px-3 py-1.5 font-sans">PMOS paralelo · NMOS série</td></tr>
                    <tr><td class="px-3 py-1.5 font-semibold">NOR (2 ent.)</td><td class="px-3 py-1.5">2 / 2</td><td class="px-3 py-1.5">4</td><td class="px-3 py-1.5 font-sans">PMOS série · NMOS paralelo</td></tr>
                    <tr><td class="px-3 py-1.5 font-semibold">AND (2 ent.)</td><td class="px-3 py-1.5">3 / 3</td><td class="px-3 py-1.5">6</td><td class="px-3 py-1.5 font-sans">NAND + Inversor NOT</td></tr>
                    <tr><td class="px-3 py-1.5 font-semibold">OR (2 ent.)</td><td class="px-3 py-1.5">3 / 3</td><td class="px-3 py-1.5">6</td><td class="px-3 py-1.5 font-sans">NOR + Inversor NOT</td></tr>
                    <tr><td class="px-3 py-1.5 font-semibold">XOR (2 ent.)</td><td class="px-3 py-1.5">6 / 6</td><td class="px-3 py-1.5">12</td><td class="px-3 py-1.5 font-sans">CMOS estático complementar</td></tr>
                </tbody>
            </table>
        </div>
    `,

    memory: `
        <h3 class="text-base font-bold text-gray-900">5. Tensão Digital e Memória (Latch D)</h3>
        <p>Nos circuitos digitais, os bits <code>0</code> e <code>1</code> correspondem a níveis físicos de tensão: <strong>0 V (GND)</strong> para <code>0</code> e <strong>+3.3 V (VDD)</strong> para <code>1</code>.</p>
        <p>Um <strong>Latch D</strong> guarda 1 bit de memória através de <strong>realimentação cruzada</strong> entre duas portas <code>NAND</code>: a saída <code>Q</code> alimenta a entrada da porta de <code><span class="inline-block border-t border-current leading-none pt-[1px]">Q</span></code> e vice-versa.</p>
        <ul class="list-disc pl-5 space-y-1.5">
            <li><strong>Escrita (<code>W = 1</code>):</strong> O Latch fica "transparente" — o valor presente em <code>D</code> passa imediatamente para a saída <code>Q</code>.</li>
            <li><strong>Retenção / Memória (<code>W = 0</code>):</strong> As portas de entrada ficam bloqueadas e o par cruzado mantém preso o último valor de <code>Q</code> (<code>Q_old</code>) enquanto houver alimentação elétrica.</li>
        </ul>
    `,

    hierarchy: `
        <h3 class="text-base font-bold text-gray-900">6. Sub-circuitos e Hierarquia Modular</h3>
        <p>Um processador moderno contém milhares de milhões de transístores — é impossível desenhá-los num único plano. A engenharia digital resolve isto por <strong>abstração hierárquica</strong>:</p>
        <ol class="list-decimal pl-5 space-y-1.5">
            <li><strong>Transístores CMOS</strong> formam <strong>Portas Lógicas</strong> (<code>NAND</code>, <code>XOR</code>, <code>NOT</code>).</li>
            <li><strong>Portas Lógicas</strong> formam módulos como o <strong>Meio Somador</strong> ou o <strong>Latch D</strong>.</li>
            <li><strong>Sub-circuitos</strong> combinam-se em <strong>Somadores Completos</strong>, <strong>Registos</strong> e <strong>ALUs</strong>.</li>
        </ol>
        <p>Na barra superior da aplicação, a <strong>Vista Completa</strong> expande automaticamente todos os sub-circuitos (incluindo bibliotecas externas <code>.circ</code>) para revelar cada porta ou transístor no interior.</p>
    `,

    propagation: `
        <h3 class="text-base font-bold text-gray-900">7. Atraso de Propagação (tpd) &amp; Velocidade da Luz</h3>
        <p>Os sinais elétricos não são instantâneos. Cada porta lógica precisa de tempo para carregar e descarregar a capacitância das <em>Gates</em> dos transístores seguintes — a isto chama-se <strong>atraso de propagação (<code>tpd</code>)</strong>, tipicamente ~20–50 picosegundos num processo CMOS moderno.</p>
        <div class="border border-gray-200 rounded p-3 bg-gray-50 font-mono-code text-[11px] space-y-1">
            <div>Caminho Crítico = maior número de portas (Δ) entre entrada e saída</div>
            <div>t_pd(total) ≈ Profundidade × 35 ps  |  f_max ≈ 1 / t_pd(total)</div>
        </div>
        <p>Mesmo à velocidade da luz no vácuo (<code>c ≈ 30 cm/ns</code>), num chip a <strong>5 GHz</strong> (período de 200 ps), a luz percorre no máximo <strong>6 cm</strong> por ciclo de relógio — e dentro de pistas de cobre/silício apenas ~2–3 cm! Por isso, minimizar o <strong>Caminho Crítico</strong> é o principal desafio no desenho de CPUs rápidos.</p>
    `,

    // ------------------------------------------------------------------------
    // ABA 2: LÓGICA & ÁLGEBRA
    // ------------------------------------------------------------------------
    boolean: `
        <h3 class="text-base font-bold text-gray-900">1. Álgebra Booleana &amp; Leis de De Morgan</h3>
        <p>A Álgebra Booleana é a linguagem matemática que descreve todos os circuitos combinatórios usando apenas os valores <code>{0, 1}</code> e três operações base: <strong>AND (·)</strong>, <strong>OR (+)</strong> e <strong>NOT (barra superior)</strong>.</p>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div class="border border-gray-200 rounded p-3 bg-gray-50 space-y-1.5">
                <div class="font-semibold text-gray-900">Identidades Essenciais</div>
                <div class="font-mono-code text-[11px] space-y-1 text-gray-700">
                    <div>A + 0 = A &nbsp;&nbsp;|&nbsp;&nbsp; A · 1 = A</div>
                    <div>A + 1 = 1 &nbsp;&nbsp;|&nbsp;&nbsp; A · 0 = 0</div>
                    <div>A + A = A &nbsp;&nbsp;|&nbsp;&nbsp; A · A = A</div>
                    <div>A + Ā = 1 &nbsp;&nbsp;|&nbsp;&nbsp; A · Ā = 0</div>
                </div>
            </div>
            <div class="border border-gray-200 rounded p-3 bg-gray-50 space-y-1.5">
                <div class="font-semibold text-gray-900">Leis de De Morgan</div>
                <div class="font-mono-code text-[11px] space-y-1.5 text-gray-700">
                    <div><span class="border-t border-current">A · B</span> = <span class="border-t border-current">A</span> + <span class="border-t border-current">B</span></div>
                    <div><span class="border-t border-current">A + B</span> = <span class="border-t border-current">A</span> · <span class="border-t border-current">B</span></div>
                </div>
                <p class="text-[10px] text-gray-500 pt-1">Permitem converter qualquer circuito apenas em portas <strong>NAND</strong> ou apenas em portas <strong>NOR</strong> (portas universais).</p>
            </div>
        </div>
    `,

    kmap: `
        <h3 class="text-base font-bold text-gray-900">2. Mapas de Karnaugh (K-Map)</h3>
        <p>O <strong>Mapa de Karnaugh</strong> organiza a Tabela de Verdade numa grelha bidimensional ordenada em <strong>Código Gray</strong> (<code>00, 01, 11, 10</code>), onde duas células vizinhas diferem em <strong>exatamente 1 bit</strong>.</p>
        <h4 class="text-xs font-bold text-gray-900 pt-1">Regras de Ouro para Simplificar</h4>
        <ul class="list-disc pl-5 space-y-1.5">
            <li><strong>Potências de 2:</strong> Só podes formar retângulos contendo <code>1, 2, 4, 8</code> ou <code>16</code> células com valor <code>1</code>.</li>
            <li><strong>Maior grupo possível:</strong> Quanto maior o bloco, mais variáveis se anulam e menos transístores o circuito gasta.</li>
            <li><strong>Adjacência nas bordas (Wrap-Around):</strong> A primeira coluna é vizinha da última, e a primeira linha é vizinha da última (como um toro/donut).</li>
            <li><strong>Sobreposição permitida:</strong> Um mesmo <code>1</code> pode pertencer a vários grupos se isso ajudar a criar blocos maiores.</li>
        </ul>
        <p class="text-[11px] text-gray-500">Dica: na aba <strong>Sistema</strong>, usa o botão <em>Expressão Booleana &amp; Mapa de Karnaugh</em> para confirmar as simplificações que fizeres no papel.</p>
    `,

    combseq: `
        <h3 class="text-base font-bold text-gray-900">3. Circuitos Combinatórios vs Sequenciais</h3>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div class="border border-gray-200 rounded p-3 bg-gray-50 space-y-1.5">
                <div class="font-semibold text-gray-900">Combinatórios (Sem Memória)</div>
                <p class="text-[11px] text-gray-600">A saída depende <strong>apenas</strong> dos valores atuais das entradas. Não existem ciclos de realimentação.</p>
                <div class="font-mono-code text-[10px] text-gray-500">Ex.: Somador, Multiplexer, Descodificador</div>
            </div>
            <div class="border border-gray-200 rounded p-3 bg-gray-50 space-y-1.5">
                <div class="font-semibold text-gray-900">Sequenciais (Com Memória)</div>
                <p class="text-[11px] text-gray-600">A saída depende das entradas atuais <strong>e do estado anterior</strong> (<code>Q_old</code>), guardado por realimentação.</p>
                <div class="font-mono-code text-[10px] text-gray-500">Ex.: Latch D, Flip-Flop, Registo, Contador</div>
            </div>
        </div>
        <p>Nos circuitos combinatórios podemos usar Tabelas de Verdade diretas e Mapas de Karnaugh; nos sequenciais usamos <strong>Tabelas de Transição de Estados</strong> e sinais de <strong>Clock</strong> para sincronizar quando a memória muda.</p>
    `,

    // ------------------------------------------------------------------------
    // ABA 3: SINAIS & TEMPORIZAÇÃO
    // ------------------------------------------------------------------------
    glitches: `
        <h3 class="text-base font-bold text-gray-900">1. Glitches &amp; Hazards (Pulsos Falsos)</h3>
        <p>Um <strong>Glitch</strong> é um pulso momentâneo indesejado na saída de um circuito combinatório quando as entradas mudam. Ocorre porque o mesmo sinal viaja por <strong>caminhos com atrasos diferentes</strong> (profundidades lógicas distintas).</p>
        <ul class="list-disc pl-5 space-y-1.5">
            <li><strong>Static-0 Hazard (<code>0 → 1 → 0</code>):</strong> A saída devia manter-se sempre a <code>0</code> (ex.: <code>A · <span class="inline-block border-t border-current leading-none pt-[1px]">A</span></code>), mas enquanto o inversor <code>NOT</code> ainda não atualizou, a porta <code>AND</code> recebe momentaneamente <code>(1, 1)</code> e gera um pico falso a <code>1</code>.</li>
            <li><strong>Static-1 Hazard (<code>1 → 0 → 1</code>):</strong> A saída devia ficar fixa a <code>1</code> (ex.: <code>A + <span class="inline-block border-t border-current leading-none pt-[1px]">A</span></code>), mas desce brevemente a <code>0</code>.</li>
            <li><strong>Como eliminar no K-Map:</strong> Adicionando um <strong>termo redundante (consenso)</strong> que cubra a fronteira entre dois grupos adjacentes no Mapa de Karnaugh.</li>
        </ul>
        <p class="text-[11px] text-gray-500">Na aplicação, ativa a <strong>Câmara Lenta (S)</strong> e observa o Osciloscópio: qualquer glitch é detetado e assinalado automaticamente a <strong>amarelo com ⚡</strong>.</p>
    `,

    clock: `
        <h3 class="text-base font-bold text-gray-900">2. Sinal de Relógio (Clock) &amp; Frequência</h3>
        <p>O <strong>Clock</strong> é uma onda quadrada periódica que funciona como o metrónomo de um sistema digital, garantindo que todos os registos capturam dados apenas depois de os circuitos combinatórios (e eventuais glitches) estabilizarem.</p>
        <div class="border border-gray-200 rounded p-3 bg-gray-50 font-mono-code text-[11px] space-y-1">
            <div>Período: T = 1 / f &nbsp;&nbsp;|&nbsp;&nbsp; Ex.: f = 2 Hz → T = 500 ms</div>
            <div>Condição de Estabilidade: T_clock &gt; t_pd(crítico) + t_setup</div>
        </div>
        <ul class="list-disc pl-5 space-y-1.5">
            <li><strong>Setup Time (<code>t_setup</code>):</strong> Tempo mínimo em que os dados têm de estar estáveis <em>antes</em> do flanco do relógio.</li>
            <li><strong>Hold Time (<code>t_hold</code>):</strong> Tempo mínimo em que os dados têm de permanecer estáveis <em>depois</em> do flanco do relógio.</li>
        </ul>
    `,

    power: `
        <h3 class="text-base font-bold text-gray-900">3. Consumo &amp; Potência em CMOS</h3>
        <p>Porque é que um processador aquece mais quando aumentas a frequência (<em>overclock</em>) ou a tensão? Em CMOS, a potência gasta divide-se em duas componentes:</p>
        <div class="border border-gray-200 rounded p-3 bg-gray-50 font-mono-code text-[11px] space-y-1">
            <div>P_dinâmica = α · C · V² · f</div>
            <div>P_total = P_dinâmica + P_estática (correntes de fuga)</div>
        </div>
        <ul class="list-disc pl-5 space-y-1.5">
            <li><strong>Tensão ao quadrado (<code>V²</code>):</strong> Reduzir a tensão de alimentação de 5 V para 3.3 V ou 1.0 V reduz drasticamente o calor libertado.</li>
            <li><strong>Frequência (<code>f</code>):</strong> Cada transição <code>0 → 1</code> carrega as capacitâncias das <em>Gates</em>; duplicar a frequência duplica o consumo dinâmico.</li>
            <li><strong>Fator de atividade (<code>α</code>):</strong> Transístores que não comutam quase não consomem energia — é por isso que desligar o Clock de blocos inativos (<em>Clock Gating</em>) poupa bateria.</li>
        </ul>
    `
};

// ============================================================================
// SLIDES DA ANIMAÇÃO FÍSICA (NMOS & PMOS)
// ============================================================================
export const TRANSISTOR_ANIM_STAGES = {
    nmos: [
        {
            short: '1. Corte (0 V)',
            gateLabel: 'Gate = 0 V (OFF)',
            title: 'Passo 1 · Estado de Corte (VGS = 0 V)',
            desc: 'Sem tensão positiva na Gate, as lacunas positivas (+) preenchem o substrato Tipo-P. Os eletrões livres (e⁻) ficam confinados nas ilhas N+ da Fonte e do Dreno — não há passagem de corrente.'
        },
        {
            short: '2. Campo Elétrico',
            gateLabel: 'Gate = +3.3 V',
            title: 'Passo 2 · Campo Elétrico através do Óxido (SiO₂)',
            desc: 'Ao aplicar +3.3 V na Gate, cria-se um campo elétrico vertical através da camada isolante de SiO₂. Este campo repele as lacunas (+) para o fundo do substrato, criando uma zona de depleção.'
        },
        {
            short: '3. Canal N',
            gateLabel: 'Gate = +3.3 V (VGS > Vth)',
            title: 'Passo 3 · Formação da Camada de Inversão (Canal N)',
            desc: 'Quando a tensão supera o limiar (Vth), eletrões livres (e⁻) são atraídos para a superfície logo abaixo do óxido, formando uma ponte condutora contínua — o Canal N.'
        },
        {
            short: '4. Condução (ON)',
            gateLabel: 'Gate = +3.3 V (ON)',
            title: 'Passo 4 · Condução Ativa (Fluxo de Eletrões e⁻)',
            desc: 'Com o Canal N formado, os eletrões (e⁻) fluem da Fonte (GND) para o Dreno (Saída Y), ligando eletricamente a saída à massa 0 V (nível lógico 0).'
        }
    ],
    pmos: [
        {
            short: '1. Corte (+3.3 V)',
            gateLabel: 'Gate = +3.3 V (OFF)',
            title: 'Passo 1 · Estado de Corte (Gate = +3.3 V)',
            desc: 'Com a Gate ligada a +3.3 V (mesmo potencial da Fonte em VDD), não existe campo elétrico atrativo. Os eletrões (e⁻) do poço Tipo-N isolam as regiões P+ — o transístor está aberto (corte).'
        },
        {
            short: '2. Campo Elétrico',
            gateLabel: 'Gate = 0 V',
            title: 'Passo 2 · Aplicação de 0 V na Gate (VGS < 0)',
            desc: 'Quando a Gate desce para 0 V, fica negativa em relação à Fonte (+3.3 V). O campo elétrico através do óxido SiO₂ repele os eletrões (e⁻) do poço N para o fundo do substrato.'
        },
        {
            short: '3. Canal P',
            gateLabel: 'Gate = 0 V (|VGS| > |Vth|)',
            title: 'Passo 3 · Formação da Camada de Inversão (Canal P)',
            desc: 'Lacunas positivas (h⁺) acumulam-se logo abaixo da camada isolante de SiO₂, criando uma ponte condutora do tipo-P (Canal P) entre a Fonte (VDD) e o Dreno.'
        },
        {
            short: '4. Condução (ON)',
            gateLabel: 'Gate = 0 V (ON)',
            title: 'Passo 4 · Condução Ativa (Fluxo de Lacunas h⁺)',
            desc: 'Com o Canal P aberto, as lacunas (h⁺) fluem da Fonte (+3.3 V / VDD) para o Dreno (Saída Y), elevando a saída para +3.3 V (nível lógico 1).'
        }
    ]
};

// ============================================================================
// TEXTOS DA TEORIA EM TEMPO REAL (PAINEL INSPETOR & FÍSICA)
// ============================================================================
export const LIVE_THEORY_TEXTS = {
    gates: {
        NOT: {
            pullUp: 'Entrada A = 0 liga o PMOS superior, fechando o caminho direto de VDD (+3.3 V) até à saída Y.',
            pullDown: 'Entrada A = 1 liga o NMOS inferior, fechando o caminho da saída Y até à massa GND (0 V).'
        },
        BUFFER: {
            pullUp: 'Dois inversores em cascata: o 2.º estágio fecha o PMOS de VDD (+3.3 V) até Y.',
            pullDown: 'Dois inversores em cascata: o 2.º estágio fecha o NMOS de Y até GND (0 V).'
        },
        NAND: {
            pullUp: 'Pelo menos uma entrada está a 0: um ou mais PMOS em paralelo conduzem, ligando VDD (+3.3 V) à saída Y.',
            pullDown: 'Todas as entradas estão a 1: todos os NMOS em série conduzem em simultâneo, drenando a saída Y para GND (0 V).'
        },
        AND: {
            pullUp: 'Estágio NAND desce a 0 (NMOS em série ON) e o Inversor final fecha o PMOS, ligando VDD (+3.3 V) até Y.',
            pullDown: 'Estágio NAND fica a 1 (PMOS em paralelo ON) e o Inversor final fecha o NMOS, ligando Y até GND (0 V).'
        },
        NOR: {
            pullUp: 'Todas as entradas estão a 0: todos os PMOS em série conduzem, ligando VDD (+3.3 V) até à saída Y.',
            pullDown: 'Pelo menos uma entrada está a 1: um ou mais NMOS em paralelo conduzem, drenando Y para GND (0 V).'
        },
        OR: {
            pullUp: 'Estágio NOR desce a 0 (NMOS em paralelo ON) e o Inversor final fecha o PMOS, ligando VDD (+3.3 V) até Y.',
            pullDown: 'Estágio NOR fica a 1 (PMOS em série ON) e o Inversor final fecha o NMOS, ligando Y até GND (0 V).'
        },
        XOR: {
            pullUp: 'Entradas com paridade ímpar de 1s: a rede Pull-Up (PMOS) fecha o caminho de VDD (+3.3 V) até Y.',
            pullDown: 'Entradas com paridade par de 1s: a rede Pull-Down (NMOS) fecha o caminho de Y até GND (0 V).'
        },
        XNOR: {
            pullUp: 'Entradas com paridade par: a rede Pull-Up (PMOS) fecha o caminho de VDD (+3.3 V) até Y.',
            pullDown: 'Entradas com paridade ímpar: a rede Pull-Down (NMOS) fecha o caminho de Y até GND (0 V).'
        },
        DEFAULT: {
            pullUp: 'Rede Pull-Up (PMOS) ativa: caminho fechado de VDD (+3.3 V) até à saída.',
            pullDown: 'Rede Pull-Down (NMOS) ativa: caminho fechado da saída até GND (0 V).'
        }
    },
    transistors: {
        pmos: {
            static: 'Este PMOS pertence à rede Pull-Up (ligada a VDD). Conduz quando a Gate recebe 0 (0 V).',
            on: 'A Gate está a 0 V (LOW): formou-se um canal P condutor que fecha o caminho a partir de VDD (+3.3 V).',
            off: 'A Gate está a +3.3 V (HIGH): o canal P está bloqueado (corte), impedindo corrente vinda de VDD.'
        },
        nmos: {
            static: 'Este NMOS pertence à rede Pull-Down (ligada a GND). Conduz quando a Gate recebe 1 (+3.3 V).',
            on: 'A Gate está a +3.3 V (HIGH): formou-se um canal N condutor que fecha o caminho para GND (0 V).',
            off: 'A Gate está a 0 V (LOW): o canal N está bloqueado (corte), isolando a saída da massa GND.'
        }
    }
};