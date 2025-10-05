"use strict"; 
// 🔒 Ativa o modo estrito do JavaScript.
// Evita erros comuns, como criar variáveis sem "let" ou "const",
// e ajuda o navegador a otimizar a execução do código.

// ============================================================
// 1️⃣ CONSTANTES E FUNÇÕES ÚTEIS
// ============================================================

// Chave usada para salvar as tarefas no armazenamento do navegador (localStorage).
const CHAVE_STORAGE = "taskify:v1";

// Mapa de prioridade: quanto maior o número, mais importante.
const NIVEL_PRIORIDADE = { baixa: 1, media: 2, alta: 3 };

// Função auxiliar que busca um elemento no HTML usando um seletor CSS.
// Exemplo: getEl("#titulo") → retorna o <input id="titulo">.
function getEl(seletor) {
  return document.querySelector(seletor);
}

// Gera um ID único para cada tarefa usando data/hora + número aleatório.
function gerarId() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

// Evita que um texto com caracteres especiais (<, >, &) quebre o HTML.
// Isso impede ataques e erros quando imprimimos textos do usuário.
function escaparHTML(txt) {
  return String(txt)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

// ============================================================
// 2️⃣ CAPTURA DOS ELEMENTOS DO HTML (DOM)
// ============================================================

// Campos do formulário
const formNovaTarefa   = getEl("#task-form");
const inputTitulo      = getEl("#title");
const inputPrazo       = getEl("#dueDate");
const selectPrioridade = getEl("#priority");

// Filtros e busca
const selectFiltroStatus = getEl("#statusFilter");
const selectOrdenar      = getEl("#sortBy");
const inputBusca         = getEl("#search");

// Elementos da lista e mensagens
const listaTarefas  = getEl("#task-list");
const msgSemTarefas = getEl("#empty-state");

// Contadores de resumo
const statTotal      = getEl("#stat-total");
const statPendentes  = getEl("#stat-pending");
const statConcluidas = getEl("#stat-done");

// ============================================================
// 3️⃣ ESTADO DA APLICAÇÃO
// ============================================================

// Onde ficam guardadas as tarefas (em memória).
let tarefas = [];

// Define como a lista será filtrada e ordenada.
const filtros = {
  status: "todos",        // "todos" | "pendente" | "concluida"
  busca: "",              // Texto digitado na busca
  ordenacao: "created-desc" // Ordem padrão: mais recentes primeiro
};

// ============================================================
// 4️⃣ PERSISTÊNCIA DE DADOS (localStorage)
// ============================================================

// Salva a lista de tarefas no navegador (como texto JSON).
function salvarTarefas() {
  localStorage.setItem(CHAVE_STORAGE, JSON.stringify(tarefas));
}

// Carrega as tarefas salvas anteriormente (ou devolve lista vazia).
function carregarTarefas() {
  try {
    const dados = localStorage.getItem(CHAVE_STORAGE);
    return dados ? JSON.parse(dados) : [];
  } catch {
    return [];
  }
}

// ============================================================
// 5️⃣ TEMPLATE E RENDERIZAÇÃO DAS TAREFAS
// ============================================================

// Gera o HTML de UMA tarefa (como uma string <li>).
function templateTarefa(t) {
  const tituloSeguro = escaparHTML(t.titulo || "(sem título)");
  const prioridade = t.prioridade || "baixa";
  const prazo = t.prazo || "—";
  const dataCriacao = new Date(t.criadaEm).toLocaleString();

  return `
    <li class="task ${t.concluida ? "done" : ""}" data-id="${t.id}">
      <div>
        <header>
          <input type="checkbox" data-id="${t.id}" ${t.concluida ? "checked" : ""}>
          <h3>${tituloSeguro}</h3>
          <span class="badge ${t.concluida ? "done" : "pending"}">
            ${t.concluida ? "Concluída" : "Pendente"}
          </span>
          <span class="badge">Prioridade: ${prioridade}</span>
        </header>
        <div class="meta">
          <span><strong>Prazo:</strong> ${prazo}</span>
          <span><strong>Criada em:</strong> ${dataCriacao}</span>
        </div>
      </div>
      <div class="actions">
        <button class="btn small" data-action="edit">Editar</button>
        <button class="btn small ghost" data-action="toggle">
          ${t.concluida ? "Reabrir" : "Concluir"}
        </button>
        <button class="btn small" style="background:#cc2b2b;color:#fff;" data-action="delete">
          Excluir
        </button>
      </div>
    </li>`;
}

// Atualiza os contadores do topo da tela.
function atualizarContadores() {
  const pendentes = tarefas.filter(t => !t.concluida).length;
  statTotal.textContent = tarefas.length;
  statPendentes.textContent = pendentes;
  statConcluidas.textContent = tarefas.length - pendentes;
}

// Atualiza toda a interface (resumo + lista de tarefas).
function renderizar() {
  atualizarContadores();

  // Aplica filtros e ordenação antes de exibir.
  const visiveis = filtrarEOrdenar(tarefas, filtros);

  // Se não houver tarefas, mostra a mensagem “Nenhuma tarefa encontrada”.
  msgSemTarefas.hidden = visiveis.length > 0;

  // Gera o HTML completo e insere na <ul>.
  listaTarefas.innerHTML = visiveis.map(templateTarefa).join("");
}

// ============================================================
// 6️⃣ FILTRO E ORDENAÇÃO DAS TAREFAS
// ============================================================

function filtrarEOrdenar(lista, { status, busca, ordenacao }) {
  // Filtro por status
  let filtradas = lista.filter(t => {
    if (status === "todos") return true;
    if (status === "concluida") return t.concluida;
    return !t.concluida; // pendente
  });

  // Filtro por texto no título
  const termo = busca.toLowerCase();
  filtradas = filtradas.filter(t => t.titulo.toLowerCase().includes(termo));

  // Ordenação
  const comparadores = {
    "created-asc":  (a,b) => a.criadaEm - b.criadaEm,
    "created-desc": (a,b) => b.criadaEm - a.criadaEm,
    "due-asc":      (a,b) => (a.prazo || "9999-12-31").localeCompare(b.prazo || "9999-12-31"),
    "due-desc":     (a,b) => (b.prazo || "0000-01-01").localeCompare(a.prazo || "0000-01-01"),
    "priority-asc": (a,b) => NIVEL_PRIORIDADE[a.prioridade] - NIVEL_PRIORIDADE[b.prioridade],
    "priority-desc":(a,b) => NIVEL_PRIORIDADE[b.prioridade] - NIVEL_PRIORIDADE[a.prioridade],
  };

  return filtradas.sort(comparadores[ordenacao] || (() => 0));
}

// ============================================================
// 7️⃣ FUNÇÕES CRUD (Criar, Editar, Excluir, Concluir)
// ============================================================

// Adiciona nova tarefa ao array e salva.
function adicionarTarefa(e) {
  e.preventDefault(); // Impede o formulário de recarregar a página.

  const titulo = inputTitulo.value.trim();
  if (!titulo) return; // Ignora se o campo estiver vazio.

  const nova = {
    id: gerarId(),
    titulo,
    prazo: inputPrazo.value || null,
    prioridade: selectPrioridade.value,
    concluida: false,
    criadaEm: Date.now()
  };

  tarefas.push(nova);
  salvarTarefas();
  formNovaTarefa.reset();
  inputTitulo.focus();
  renderizar();
}

// Alterna uma tarefa entre concluída e pendente.
function alternarConclusao(id, valorExplicito = null) {
  const t = tarefas.find(x => x.id === id);
  if (!t) return;
  t.concluida = valorExplicito !== null ? valorExplicito : !t.concluida;
  salvarTarefas();
  renderizar();
}

// Exclui uma tarefa pelo ID.
function excluirTarefa(id) {
  tarefas = tarefas.filter(t => t.id !== id);
  salvarTarefas();
  renderizar();
}

// Troca o título por um campo editável.
function entrarEmEdicao(id) {
  const li = getEl(`li.task[data-id="${id}"]`);
  if (!li) return;

  const h3 = li.querySelector("h3");
  const atual = h3.textContent;

  li.classList.add("editing");
  h3.outerHTML = `<input class="edit-input" type="text" value="${escaparHTML(atual)}">`;

  li.querySelector(".actions").innerHTML = `
    <button class="btn small" data-action="save">Salvar</button>
    <button class="btn small ghost" data-action="cancel">Cancelar</button>
  `;

  li.querySelector(".edit-input").focus();
}

// Salva o novo título digitado.
function salvarEdicao(id) {
  const li = getEl(`li.task[data-id="${id}"]`);
  const input = li?.querySelector(".edit-input");
  if (!li || !input) return;

  const novo = input.value.trim();
  if (!novo) return;

  const t = tarefas.find(x => x.id === id);
  if (!t) return;

  t.titulo = novo;
  salvarTarefas();
  renderizar();
}

// Cancela a edição atual e restaura a lista.
function cancelarEdicao() {
  renderizar();
}

// ============================================================
// 8️⃣ EVENTOS DA INTERFACE
// ============================================================

function registrarEventos() {
  // Formulário de nova tarefa
  formNovaTarefa.addEventListener("submit", adicionarTarefa);

  // Mudança nos filtros
  selectFiltroStatus.addEventListener("change", () => {
    filtros.status = selectFiltroStatus.value;
    renderizar();
  });

  selectOrdenar.addEventListener("change", () => {
    filtros.ordenacao = selectOrdenar.value;
    renderizar();
  });

  inputBusca.addEventListener("input", () => {
    filtros.busca = inputBusca.value.toLowerCase().trim();
    renderizar();
  });

  // Delegação de cliques em botões dentro da lista
  listaTarefas.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;

    const id = btn.closest("li.task")?.dataset.id;
    const acao = btn.dataset.action;

    if (acao === "edit")   return entrarEmEdicao(id);
    if (acao === "save")   return salvarEdicao(id);
    if (acao === "cancel") return cancelarEdicao();
    if (acao === "toggle") return alternarConclusao(id);
    if (acao === "delete") return excluirTarefa(id);
  });

  // Marca/desmarca tarefas concluídas diretamente no checkbox
  listaTarefas.addEventListener("change", (e) => {
    if (e.target.matches("input[type='checkbox'][data-id]")) {
      alternarConclusao(e.target.dataset.id, e.target.checked);
    }
  });
}

// ============================================================
// 9️⃣ INICIALIZAÇÃO DA APLICAÇÃO
// ============================================================

function init() {
  tarefas = carregarTarefas(); // Recupera o que foi salvo anteriormente
  registrarEventos();          // Liga todos os eventos de interação
  renderizar();                // Mostra a interface atualizada
}

// 🚀 Ponto de partida
init();
