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