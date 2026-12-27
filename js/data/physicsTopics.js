export const PHYSICS_TOPICS = {
    nmos: `
        <h3 class="text-base font-bold text-gray-900">1. Transístor NMOS (Canal N)</h3>
        <p>O <strong>NMOS</strong> (<em>N-channel Metal-Oxide-Semiconductor</em>) é um transístor de efeito de campo construído sobre um substrato de silício dopado do <strong>tipo-P</strong> (rico em lacunas positivas), com duas regiões fortemente dopadas do <strong>tipo-N+</strong> que formam a <strong>Fonte (Source)</strong> e o <strong>Dreno (Drain)</strong>.</p>
        <div class="border border-gray-200 rounded p-3 bg-gray-50 flex justify-center">
            <svg viewBox="0 0 380 150" class="w-full max-w-md h-auto">
                <rect x="20" y="65" width="340" height="75" fill="#e5e7eb" stroke="#374151" stroke-width="1.5"/>
                <text x="190" y="122" text-anchor="middle" font-size="11" fill="#374151" font-family="Inter">Substrato Silício Tipo-P (lacunas +)</text>
                <rect x="45" y="65" width="80" height="32" fill="#d1d5db" stroke="#111827" stroke-width="1.5"/>
                <text x="85" y="85" text-anchor="middle" font-size="11" font-weight="bold" fill="#111827">N+ (Fonte)</text>
                <rect x="255" y="65" width="80" height="32" fill="#d1d5db" stroke="#111827" stroke-width="1.5"/>
                <text x="295" y="85" text-anchor="middle" font-size="11" font-weight="bold" fill="#111827">N+ (Dreno)</text>
                <rect x="125" y="65" width="130" height="12" fill="#fecaca" stroke="#dc2626" stroke-dasharray="3,2" stroke-width="1"/>
                <text x="190" y="74" text-anchor="middle" font-size="8.5" font-weight="bold" fill="#991b1b">Camada de Inversão (eletrões e⁻)</text>
                <rect x="120" y="51" width="140" height="14" fill="#ffffff" stroke="#111827" stroke-width="1.2"/>
                <text x="190" y="61" text-anchor="middle" font-size="9" fill="#4b5563">Óxido Isolante (SiO₂)</text>
                <rect x="135" y="38" width="110" height="13" fill="#1f2937"/>
                <line x1="190" y1="38" x2="190" y2="18" stroke="#dc2626" stroke-width="2"/>
                <text x="190" y="13" text-anchor="middle" font-size="11" font-weight="bold" fill="#dc2626">Porta (Gate) = +3.3V</text>
                <line x1="85" y1="65" x2="85" y2="25" stroke="#111827" stroke-width="1.8"/>
                <text x="85" y="20" text-anchor="middle" font-size="10" fill="#111827">Fonte (GND)</text>
                <line x1="295" y1="65" x2="295" y2="25" stroke="#111827" stroke-width="1.8"/>
                <text x="295" y="20" text-anchor="middle" font-size="10" fill="#111827">Dreno (Saída)</text>
            </svg>
        </div>
        <h4 class="font-bold text-gray-900">Física do Efeito de Campo</h4>
        <p>Entre a Porta (metal ou polissilício) e o substrato existe uma fina camada isolante de <strong>dióxido de silício (SiO₂)</strong> — representada pelo espaço vazio no símbolo esquemático. Por isso, não passa corrente contínua para dentro da Porta; o controlo é puramente elétrico (campo elétrico).</p>
        <ul class="list-disc pl-5 space-y-1.5">
            <li><strong>Estado de Corte (OFF, Porta = 0V):</strong> Sem tensão positiva na Porta, as junções N+/P bloqueiam a passagem de corrente entre Fonte e Dreno. O canal não existe.</li>
            <li><strong>Estado de Condução (ON, Porta = +3.3V):</strong> Quando a tensão Porta-Fonte supera a tensão de limiar (<span class="font-mono-code">V<sub>GS</sub> &gt; V<sub>th</sub></span>), o campo elétrico repele as lacunas positivas do substrato e atrai eletrões livres para debaixo do óxido, formando uma <strong>camada de inversão (canal N)</strong> que liga eletricamente a Fonte ao Dreno.</li>
            <li><strong>Papel na Rede Pull-Down:</strong> Os NMOS são excelentes a transmitir o nível lógico <span class="font-mono-code">0</span> (GND), sendo colocados na metade inferior das portas CMOS.</li>
        </ul>
    `,
    pmos: `
        <h3 class="text-base font-bold text-gray-900">2. Transístor PMOS (Canal P)</h3>
        <p>O <strong>PMOS</strong> (<em>P-channel Metal-Oxide-Semiconductor</em>) é o complementar exato do NMOS. É fabricado dentro de um <strong>poço tipo-N (N-well)</strong> com duas regiões <strong>tipo-P+</strong> (Fonte e Dreno). No símbolo esquemático, distingue-se pela <strong>bolinha de inversão</strong> na Porta.</p>
        <div class="border border-gray-200 rounded p-3 bg-gray-50 flex justify-center">
            <svg viewBox="0 0 380 150" class="w-full max-w-md h-auto">
                <rect x="20" y="65" width="340" height="75" fill="#e5e7eb" stroke="#374151" stroke-width="1.5"/>
                <text x="190" y="122" text-anchor="middle" font-size="11" fill="#374151" font-family="Inter">Poço Silício Tipo-N (N-well, eletrões e⁻)</text>
                <rect x="45" y="65" width="80" height="32" fill="#d1d5db" stroke="#111827" stroke-width="1.5"/>
                <text x="85" y="85" text-anchor="middle" font-size="11" font-weight="bold" fill="#111827">P+ (Fonte)</text>
                <rect x="255" y="65" width="80" height="32" fill="#d1d5db" stroke="#111827" stroke-width="1.5"/>
                <text x="295" y="85" text-anchor="middle" font-size="11" font-weight="bold" fill="#111827">P+ (Dreno)</text>
                <rect x="125" y="65" width="130" height="12" fill="#fecaca" stroke="#dc2626" stroke-dasharray="3,2" stroke-width="1"/>
                <text x="190" y="74" text-anchor="middle" font-size="8.5" font-weight="bold" fill="#991b1b">Canal de Lacunas (+)</text>
                <rect x="120" y="51" width="140" height="14" fill="#ffffff" stroke="#111827" stroke-width="1.2"/>
                <text x="190" y="61" text-anchor="middle" font-size="9" fill="#4b5563">Óxido Isolante (SiO₂)</text>
                <rect x="135" y="38" width="110" height="13" fill="#1f2937"/>
                <line x1="190" y1="38" x2="190" y2="18" stroke="#111827" stroke-width="2"/>
                <text x="190" y="13" text-anchor="middle" font-size="11" font-weight="bold" fill="#111827">Porta (Gate) = 0V</text>
                <line x1="85" y1="65" x2="85" y2="25" stroke="#dc2626" stroke-width="1.8"/>
                <text x="85" y="20" text-anchor="middle" font-size="10" font-weight="bold" fill="#dc2626">Fonte (+3.3V)</text>
                <line x1="295" y1="65" x2="295" y2="25" stroke="#dc2626" stroke-width="1.8"/>
                <text x="295" y="20" text-anchor="middle" font-size="10" fill="#111827">Dreno (Saída)</text>
            </svg>
        </div>
        <h4 class="font-bold text-gray-900">Por que conduz com 0 lógico?</h4>
        <p>A Fonte do PMOS está ligada à alimentação positiva (<span class="font-mono-code">+3.3V</span>). Para atrair <strong>lacunas</strong> (portadores positivos) para a interface do óxido e formar um canal P condutor, a Porta precisa de estar a uma tensão mais baixa do que a Fonte (<span class="font-mono-code">V<sub>GS</sub> &lt; -|V<sub>th</sub>|</span>):</p>
        <ul class="list-disc pl-5 space-y-1.5">
            <li><strong>Estado de Condução (ON, Porta = 0V):</strong> <span class="font-mono-code">V<sub>GS</sub> = 0V - 3.3V = -3.3V</span>. O campo elétrico atrai lacunas, criando o canal P e ligando a saída a <span class="font-mono-code">+3.3V</span>.</li>
            <li><strong>Estado de Corte (OFF, Porta = +3.3V):</strong> <span class="font-mono-code">V<sub>GS</sub> = 0V</span>. Não há campo para formar o canal; o transístor comporta-se como um interruptor aberto.</li>
            <li><strong>Papel na Rede Pull-Up:</strong> Os PMOS transmitem o nível lógico <span class="font-mono-code">1</span> (<span class="font-mono-code">+3.3V</span>) sem perda de tensão, ocupando a metade superior das portas CMOS.</li>
        </ul>
    `,
    cmos: `
        <h3 class="text-base font-bold text-gray-900">3. Tecnologia CMOS (Lógica Complementar)</h3>
        <p><strong>CMOS</strong> significa <em>Complementary Metal-Oxide-Semiconductor</em>. A ideia central é combinar sempre duas redes duais e complementares em cada porta lógica:</p>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div class="border border-gray-200 rounded p-3 bg-gray-50">
                <div class="font-bold text-gray-900 mb-1">Rede Pull-Up (PMOS)</div>
                <p class="text-[11px] text-gray-600">Ligada a <span class="font-mono-code text-red-600 font-semibold">+3.3V</span>. Conduz quando a saída deve ser <span class="font-mono-code">1</span>.</p>
            </div>
            <div class="border border-gray-200 rounded p-3 bg-gray-50">
                <div class="font-bold text-gray-900 mb-1">Rede Pull-Down (NMOS)</div>
                <p class="text-[11px] text-gray-600">Ligada a <span class="font-mono-code font-semibold">GND (0V)</span>. Conduz quando a saída deve ser <span class="font-mono-code">0</span>.</p>
            </div>
        </div>
        <h4 class="font-bold text-gray-900">Por que o CMOS revolucionou a eletrónica?</h4>
        <ul class="list-disc pl-5 space-y-1.5">
            <li><strong>Consumo Estático Praticamente Nulo:</strong> Em qualquer estado estável (<span class="font-mono-code">0</span> ou <span class="font-mono-code">1</span>), apenas uma das redes conduz enquanto a outra está em corte. Assim, nunca existe um caminho direto entre <span class="font-mono-code">+3.3V</span> e <span class="font-mono-code">GND</span>.</li>
            <li><strong>Consumo Dinâmico:</strong> A energia é gasta quase exclusivamente durante as transições (<span class="font-mono-code">0→1</span> ou <span class="font-mono-code">1→0</span>), para carregar e descarregar a capacitância das portas seguintes (<span class="font-mono-code">P = C · V² · f</span>).</li>
            <li><strong>Dualidade Série / Paralelo:</strong> Se a rede Pull-Down tem transístores em <strong>série</strong> (como na NAND), a rede Pull-Up tem-nos em <strong>paralelo</strong> — e vice-versa (como na NOR).</li>
        </ul>
    `,
    gates: `
        <h3 class="text-base font-bold text-gray-900">4. Portas Lógicas em CMOS</h3>
        <p>Em CMOS estático, as portas inversoras naturais (<strong>NOT, NAND, NOR</strong>) são as mais simples e rápidas. Portas não-inversoras (<strong>AND, OR</strong>) constroem-se adicionando um inversor NOT à saída.</p>
        <div class="border border-gray-200 rounded overflow-hidden">
            <table class="w-full text-left text-[11px]">
                <thead class="bg-gray-100 border-b border-gray-200 text-gray-700">
                    <tr>
                        <th class="px-2.5 py-2">Porta</th>
                        <th class="px-2 py-2">Equação</th>
                        <th class="px-2 py-2 text-center">PMOS / NMOS</th>
                        <th class="px-2.5 py-2">Topologia Interna</th>
                    </tr>
                </thead>
                <tbody class="divide-y divide-gray-200 bg-white">
                    <tr>
                        <td class="px-2.5 py-2 font-bold text-gray-900">NOT</td>
                        <td class="px-2 py-2 font-mono-code">Y = ¬A</td>
                        <td class="px-2 py-2 text-center font-mono-code">1 / 1 (2T)</td>
                        <td class="px-2.5 py-2">1 PMOS em cima + 1 NMOS em baixo.</td>
                    </tr>
                    <tr>
                        <td class="px-2.5 py-2 font-bold text-gray-900">NAND (N)</td>
                        <td class="px-2 py-2 font-mono-code">Y = ¬(A·B)</td>
                        <td class="px-2 py-2 text-center font-mono-code">N / N (4T)</td>
                        <td class="px-2.5 py-2">PMOS em <strong>paralelo</strong> (basta 1 entrada a 0 para ligar a +3.3V); NMOS em <strong>série</strong> (todas a 1 para ligar a GND).</td>
                    </tr>
                    <tr>
                        <td class="px-2.5 py-2 font-bold text-gray-900">NOR (N)</td>
                        <td class="px-2 py-2 font-mono-code">Y = ¬(A+B)</td>
                        <td class="px-2 py-2 text-center font-mono-code">N / N (4T)</td>
                        <td class="px-2.5 py-2">PMOS em <strong>série</strong> (todas a 0 para ligar a +3.3V); NMOS em <strong>paralelo</strong> (basta 1 entrada a 1 para ligar a GND).</td>
                    </tr>
                    <tr>
                        <td class="px-2.5 py-2 font-bold text-gray-900">AND (N)</td>
                        <td class="px-2 py-2 font-mono-code">Y = A·B</td>
                        <td class="px-2 py-2 text-center font-mono-code">N+1 / N+1 (6T)</td>
                        <td class="px-2.5 py-2">Estágio NAND seguido de inversor NOT.</td>
                    </tr>
                    <tr>
                        <td class="px-2.5 py-2 font-bold text-gray-900">OR (N)</td>
                        <td class="px-2 py-2 font-mono-code">Y = A+B</td>
                        <td class="px-2 py-2 text-center font-mono-code">N+1 / N+1 (6T)</td>
                        <td class="px-2.5 py-2">Estágio NOR seguido de inversor NOT.</td>
                    </tr>
                    <tr>
                        <td class="px-2.5 py-2 font-bold text-gray-900">XOR / XNOR</td>
                        <td class="px-2 py-2 font-mono-code">A ⊕ B</td>
                        <td class="px-2 py-2 text-center font-mono-code">6 / 6 (12T)</td>
                        <td class="px-2.5 py-2">Rede CMOS estática complementar com entradas diretas e invertidas.</td>
                    </tr>
                </tbody>
            </table>
        </div>
    `,
    memory: `
        <h3 class="text-base font-bold text-gray-900">5. Níveis de Tensão, Cabos e Memória (Latch D)</h3>
        <h4 class="font-bold text-gray-900">Níveis Lógicos e Margens de Ruído</h4>
        <p>Num sistema CMOS de <span class="font-mono-code">3.3V</span>, os sinais digitais correspondem a faixas de tensão elétrica nos condutores metálicos:</p>
        <ul class="list-disc pl-5 space-y-1">
            <li><span class="font-mono-code font-bold text-red-600">Nível 1 (+3.3V)</span>: Cabo energizado (vermelho no Modo Interativo). Qualquer tensão próxima de <span class="font-mono-code">3.3V</span> é interpretada como <span class="font-mono-code">1</span>.</li>
            <li><span class="font-mono-code font-bold text-gray-900">Nível 0 (0V / GND)</span>: Referência de massa (preto no Modo Interativo). Qualquer tensão próxima de <span class="font-mono-code">0V</span> é interpretada como <span class="font-mono-code">0</span>.</li>
        </ul>
        <h4 class="font-bold text-gray-900 mt-3">Como o Latch D armazena 1 Bit de Memória?</h4>
        <p>O circuito <strong>Latch D</strong> pré-carregado nesta aplicação usa 4 portas NAND e 1 inversor NOT:</p>
        <ul class="list-disc pl-5 space-y-1.5">
            <li><strong>Escrita (<span class="font-mono-code">W = 1</span>):</strong> As duas portas NAND da esquerda deixam passar o valor de <span class="font-mono-code">D</span> (e o seu inverso <span class="font-mono-code">¬D</span>) para o par de portas NAND da direita. Assim, a saída <span class="font-mono-code">Q</span> copia exatamente <span class="font-mono-code">D</span>.</li>
            <li><strong>Memória (<span class="font-mono-code">W = 0</span>):</strong> As duas portas NAND da esquerda ficam bloqueadas com saída <span class="font-mono-code">1</span>, independentemente do que acontecer em <span class="font-mono-code">D</span>. As duas portas NAND da direita estão ligadas em <strong>realimentação cruzada</strong>: a saída <span class="font-mono-code">Q</span> alimenta a porta de baixo e <span class="font-mono-code">Q'</span> alimenta a de cima, mantendo indefinidamente o último bit guardado!</li>
        </ul>
    `,
    hierarchy: `
        <h3 class="text-base font-bold text-gray-900">6. Sub-circuitos e Hierarquia em Eletrónica Digital</h3>
        <p>No desenho de processadores e sistemas digitais (VLSI), nunca se desenham milhões de transístores num único esquema plano. Usa-se <strong>abstração hierárquica</strong>:</p>
        <ul class="list-disc pl-5 space-y-1.5">
            <li><strong>Nível 1 (Transístores):</strong> PMOS e NMOS formam portas lógicas elementares (NOT, NAND, NOR).</li>
            <li><strong>Nível 2 (Blocos Combinacionais/Sequenciais):</strong> Portas lógicas agrupam-se em sub-circuitos reutilizáveis como o <em>Meio Somador</em> ou o <em>Latch D</em>.</li>
            <li><strong>Nível 3 (Sistemas):</strong> Sub-circuitos ligam-se entre si para formar <em>Somadores Completos</em>, <em>Registos</em>, <em>ALUs</em> e <em>CPUs</em>.</li>
        </ul>
        <h4 class="font-bold text-gray-900 mt-3">Como funciona a Vista Completa?</h4>
        <p>Quando ativa a <strong>Vista Completa</strong>, a aplicação executa um processo chamado <em>flattening</em> (aplanamento de netlist): substitui recursivamente cada bloco de sub-circuito pelas suas portas internas reais e aplica um algoritmo de <strong>auto-organização topológica por camadas</strong>, separando ciclos de realimentação e roteando todos os cabos sem sobreposições.</p>
    `,
    propagation: {
        title: '7. Atraso de Propagação & Limite da Velocidade da Luz',
        html: `
            <p>Nenhum circuito digital comuta instantaneamente. Entre o momento em que uma entrada muda (0 → 1) e o instante em que a saída estabiliza, existe sempre um tempo físico chamado <strong>atraso de propagação (<em>t<sub>pd</sub></em>)</strong>.</p>

            <div class="border border-gray-200 rounded p-3 bg-gray-50 space-y-1.5">
                <div class="font-semibold text-gray-900">1. Porque é que cada porta CMOS demora tempo?</div>
                <p>A porta (<em>Gate</em>) de cada MOSFET atua como um minúsculo <strong>condensador</strong> separado do canal por uma camada isolante de óxido. Para comutar a porta seguinte, os transístores atuais têm de carregar ou descarregar essa capacitância através da sua resistência interna (<em>atraso RC</em>). Num processo CMOS moderno, cada porta demora dezenas de <strong>picossegundos (ps)</strong> — 1 ps = 10<sup>-12</sup> s.</p>
            </div>

            <div class="border border-gray-200 rounded p-3 bg-gray-50 space-y-1.5">
                <div class="font-semibold text-gray-900">2. Profundidade Lógica e Caminho Crítico</div>
                <p>Num circuito com várias portas em cascata, o sinal tem de atravessar o percurso mais longo entre qualquer entrada e saída — o <strong>caminho crítico</strong> (medido em unidades <strong>Δ</strong>, ou número de portas). É este caminho que dita a <strong>frequência máxima de relógio</strong> (<em>f<sub>max</sub> ≈ 1 / t<sub>pd,total</sub></em>) a que um processador pode trabalhar sem corromper dados.</p>
            </div>

            <div class="border border-gray-200 rounded p-3 bg-gray-50 space-y-1.5">
                <div class="font-semibold text-gray-900">3. O Limite Físico: Velocidade da Luz</div>
                <p>Mesmo que os transístores fossem infinitamente rápidos, os sinais elétricos nos fios nunca podem ultrapassar a <strong>velocidade da luz no vácuo</strong> (<em>c ≈ 30 cm/ns</em>). Dentro de pistas de cobre em placas de circuito (FR4) ou interligações de silício, a onda eletromagnética viaja ainda mais devagar: cerca de <strong>15 a 20 cm por nanossegundo</strong>.</p>
                <p class="mt-1">Num CPU a <strong>3 GHz</strong>, cada ciclo de relógio dura apenas <strong>333 ps</strong>. Nesse intervalo, a luz percorre no máximo ~10 cm no vácuo — e apenas <strong>~5 a 6 cm</strong> dentro do chip. É por isso que os processadores modernos têm de ser tão compactos e usar arquiteturas em <em>pipeline</em>.</p>
            </div>

            <p class="text-[11px] text-gray-500"><strong>Dica:</strong> Ativa o <strong>Modo Interativo</strong> e a <strong>Câmara Lenta</strong> na barra superior para observar a onda de propagação a avançar exatamente 1Δ de cada vez ao longo do caminho crítico.</p>
        `
    }
};
