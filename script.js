// ══════════════════════════════════════════════════
//  PEDEX TASK MANAGER — script.js
// ══════════════════════════════════════════════════

// ── ESTADO ──────────────────────────────────────
let usuarioLogado = null;
let alarmeDisparado = new Set(JSON.parse(localStorage.getItem("alarmeDisparado") || "[]"));

// Carrega ou inicializa cada coleção do localStorage
function carregar(chave) {
  return JSON.parse(localStorage.getItem(chave) || "[]");
}

function salvar(chave, valor) {
  localStorage.setItem(chave, JSON.stringify(valor));
}

// Dados globais
const DB = {
  usuarios:   carregar("usuarios"),
  provas:     carregar("provas"),
  trabalhos:  carregar("trabalhos"),
  temas:      carregar("temas"),
  materias:   carregar("materias"),
  cronograma: carregar("cronograma"),
  alarmes:    carregar("alarmes"),
};

// ── SOM ─────────────────────────────────────────
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function tocarAlarme() {
  const notas = [880, 1100, 880, 1100, 880];
  notas.forEach((freq, i) => {
    const osc   = audioCtx.createOscillator();
    const gain  = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime + i * 0.25);
    gain.gain.setValueAtTime(0.4, audioCtx.currentTime + i * 0.25);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + i * 0.25 + 0.22);
    osc.start(audioCtx.currentTime + i * 0.25);
    osc.stop(audioCtx.currentTime  + i * 0.25 + 0.25);
  });
}

function tocarBeep(tipo = "ok") {
  const freq = tipo === "ok" ? 660 : 880;
  const osc  = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.frequency.value = freq;
  osc.type = "sine";
  gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.18);
  osc.start();
  osc.stop(audioCtx.currentTime + 0.18);
}

// ── TOAST ────────────────────────────────────────
function toast(msg, tipo = "info", duracao = 3500) {
  const el = document.createElement("div");
  el.className = `toast toast-${tipo}`;
  el.innerHTML = `<span>${emoji(tipo)}</span> ${msg}`;
  document.getElementById("toast-container").appendChild(el);
  setTimeout(() => el.remove(), duracao);
}

function emoji(tipo) {
  return { info:"ℹ️", success:"✅", warn:"⚠️", alarm:"🔔" }[tipo] || "ℹ️";
}

// ── MODAL ALARME ─────────────────────────────────
function abrirModal(titulo, texto) {
  document.getElementById("modalTitulo").textContent = titulo;
  document.getElementById("modalTexto").textContent  = texto;
  document.getElementById("modalAlarme").classList.remove("hidden");
  tocarAlarme();
}

function fecharModal() {
  document.getElementById("modalAlarme").classList.add("hidden");
}

// ── LOGIN / CADASTRO ─────────────────────────────
function mostrarCadastro() {
  document.getElementById("formLogin").classList.add("hidden");
  document.getElementById("formCadastro").classList.remove("hidden");
}

function mostrarLogin() {
  document.getElementById("formCadastro").classList.add("hidden");
  document.getElementById("formLogin").classList.remove("hidden");
}

function cadastrar() {
  const usuario    = v("cadUsuario");
  const senha      = v("cadSenha");
  const nascimento = v("cadNascimento");

  if (!usuario || !senha || !nascimento) { toast("Preencha todos os campos!", "warn"); return; }
  if (senha.length < 4)                  { toast("Senha deve ter ao menos 4 caracteres.", "warn"); return; }
  if (DB.usuarios.find(u => u.usuario === usuario)) { toast("Usuário já existe!", "warn"); return; }

  DB.usuarios.push({ usuario, senha, nascimento });
  salvar("usuarios", DB.usuarios);
  toast("Conta criada! Faça login.", "success");
  tocarBeep("ok");
  limparCampos(["cadUsuario", "cadSenha", "cadNascimento"]);
  mostrarLogin();
}

function entrar() {
  const usuario = v("loginUsuario");
  const senha   = v("loginSenha");
  const found   = DB.usuarios.find(u => u.usuario === usuario && u.senha === senha);

  if (!found) { toast("Usuário ou senha incorretos!", "warn"); return; }

  usuarioLogado = found;
  document.body.classList.replace("login-ativo", "sistema-ativo");
  document.getElementById("boasVindas").textContent = "Olá, " + usuarioLogado.usuario + "!";
  carregarPreferencias();
  renderTudo();
  toast("Bem-vindo, " + usuarioLogado.usuario + "!", "success");
}

function sair() {
  usuarioLogado = null;
  document.body.classList.replace("sistema-ativo", "login-ativo");
  limparCampos(["loginUsuario", "loginSenha"]);
  mostrarLogin();
}

// ── ABAS ─────────────────────────────────────────
function mostrarAba(id) {
  document.querySelectorAll(".aba").forEach(a => a.classList.add("hidden"));
  document.querySelectorAll(".btn-nav").forEach(b => b.classList.remove("ativo"));
  document.getElementById(id).classList.remove("hidden");
  const btns = document.querySelectorAll("#navAbas .btn-nav");
  const nomes = ["home","provas","trabalhos","temas","materias","cronograma","alarme","configuracoes"];
  const idx = nomes.indexOf(id);
  if (idx >= 0) btns[idx].classList.add("ativo");
}

// ── ADICIONAR (genérico) ─────────────────────────
const CONFIG_ADICIONAR = {
  provas: {
    campos:  [["provaTitulo","titulo"],["provaData","data"],["provaMateria","materia"]],
    chave:   "provas",
    validar: f => f.titulo && f.data,
    erro:    "Preencha título e data da prova.",
  },
  trabalhos: {
    campos:  [["trabalhoTitulo","titulo"],["trabalhoData","data"],["trabalhoMateria","materia"]],
    chave:   "trabalhos",
    validar: f => f.titulo && f.data,
    erro:    "Preencha título e data do trabalho.",
  },
  temas: {
    campos:  [["temaTitulo","titulo"],["temaData","data"],["temaMateria","materia"]],
    chave:   "temas",
    validar: f => f.titulo && f.data,
    erro:    "Preencha título e data do tema.",
  },
  materias: {
    campos:  [["materiaNome","nome"],["materiaProfessor","professor"]],
    chave:   "materias",
    validar: f => f.nome && f.professor,
    erro:    "Preencha nome e professor.",
  },
  cronograma: {
    campos:  [["cronogramaDia","dia"],["cronogramaHorario","horario"],["cronogramaAtividade","atividade"]],
    chave:   "cronograma",
    validar: f => f.horario && f.atividade,
    erro:    "Preencha horário e atividade.",
  },
  alarmes: {
    campos:  [["alarmeTitulo","titulo"],["alarmeData","data"],["alarmeHora","hora"]],
    chave:   "alarmes",
    validar: f => f.titulo && f.data && f.hora,
    erro:    "Preencha todos os campos do alarme.",
  },
};

function adicionar(tipo) {
  const cfg  = CONFIG_ADICIONAR[tipo];
  const item = {};
  cfg.campos.forEach(([id, prop]) => item[prop] = v(id));

  if (!cfg.validar(item)) { toast(cfg.erro, "warn"); return; }

  DB[cfg.chave].push(item);
  salvar(cfg.chave, DB[cfg.chave]);
  limparCampos(cfg.campos.map(c => c[0]));
  toast("Salvo com sucesso!", "success");
  tocarBeep("ok");
  renderTudo();
}

function remover(tipo, idx) {
  DB[tipo].splice(idx, 1);
  salvar(tipo, DB[tipo]);
  tocarBeep();
  renderTudo();
}

// ── RENDER ───────────────────────────────────────
function renderTudo() {
  // Cards
  ["Provas","Trabalhos","Temas","Alarmes"].forEach(k => {
    const el = document.getElementById("total" + k);
    if (el) el.textContent = DB[k.toLowerCase()].length;
  });

  renderLista("listaProvas",    DB.provas,     renderItemData("provas"));
  renderLista("listaTrabalhos", DB.trabalhos,  renderItemData("trabalhos"));
  renderLista("listaTemas",     DB.temas,      renderItemData("temas"));
  renderLista("listaMaterias",  DB.materias,   renderItemMaterias);
  renderLista("listaCronograma",DB.cronograma, renderItemCronograma);
  renderLista("listaAlarmes",   DB.alarmes,    renderItemAlarme);
  renderProximas();
}

function renderLista(id, arr, fn) {
  const el = document.getElementById(id);
  if (!el) return;
  if (!arr.length) {
    el.innerHTML = `<div class="vazio"><span>📭</span>Nenhum item ainda.</div>`;
    return;
  }
  el.innerHTML = arr.map((item, i) => fn(item, i)).join("");
}

// Renderizadores de item
function renderItemData(tipo) {
  const icone = { provas:"📅", trabalhos:"📝", temas:"📖" }[tipo];
  return (item, i) => {
    const badge = badgeData(item.data);
    return `
    <div class="item-card">
      <div class="item-info">
        <div class="item-titulo">${icone} ${item.titulo}</div>
        <div class="item-meta">
          ${formatarData(item.data)}
          ${item.materia ? ` · ${item.materia}` : ""}
          &nbsp;${badge}
        </div>
      </div>
      <div class="item-acoes">
        <button class="btn-del" onclick="remover('${tipo}',${i})">✕</button>
      </div>
    </div>`;
  };
}

function renderItemMaterias(item, i) {
  return `
  <div class="item-card">
    <div class="item-info">
      <div class="item-titulo">📚 ${item.nome}</div>
      <div class="item-meta">Prof. ${item.professor}</div>
    </div>
    <div class="item-acoes">
      <button class="btn-del" onclick="remover('materias',${i})">✕</button>
    </div>
  </div>`;
}

function renderItemCronograma(item, i) {
  return `
  <div class="item-card">
    <div class="item-info">
      <div class="item-titulo">⏰ ${item.atividade}</div>
      <div class="item-meta">${item.dia} · ${item.horario}</div>
    </div>
    <div class="item-acoes">
      <button class="btn-del" onclick="remover('cronograma',${i})">✕</button>
    </div>
  </div>`;
}

function renderItemAlarme(item, i) {
  const chave   = item.data + "T" + item.hora;
  const passado = new Date() > new Date(chave);
  return `
  <div class="item-card ${passado ? "alarme-ativo" : ""}">
    <div class="item-info">
      <div class="item-titulo">🔔 ${item.titulo}</div>
      <div class="item-meta">${formatarData(item.data)} · ${item.hora}
        &nbsp;<span class="badge ${passado ? "badge-late" : "badge-ok"}">${passado ? "Disparado" : "Agendado"}</span>
      </div>
    </div>
    <div class="item-acoes">
      <button class="btn-del" onclick="remover('alarmes',${i})">✕</button>
    </div>
  </div>`;
}

// Próximas atividades na home
function renderProximas() {
  const el = document.getElementById("proximasHome");
  if (!el) return;

  const hoje = new Date();
  hoje.setHours(0,0,0,0);

  const todos = [
    ...DB.provas.map(p    => ({ tipo:"Prova",    icone:"📅", titulo:p.titulo,    data:p.data })),
    ...DB.trabalhos.map(t => ({ tipo:"Trabalho", icone:"📝", titulo:t.titulo,    data:t.data })),
    ...DB.temas.map(t     => ({ tipo:"Tema",     icone:"📖", titulo:t.titulo,    data:t.data })),
  ]
  .filter(x => new Date(x.data) >= hoje)
  .sort((a,b) => new Date(a.data) - new Date(b.data))
  .slice(0, 5);

  if (!todos.length) {
    el.innerHTML = `<div class="vazio"><span>🎉</span>Nenhuma atividade próxima.</div>`;
    return;
  }

  el.innerHTML = `
    <h3 style="margin-bottom:14px;color:var(--muted);font-size:13px;text-transform:uppercase;letter-spacing:.06em;">
      Próximas atividades
    </h3>
    <div class="lista-itens">
      ${todos.map(x => `
        <div class="item-card">
          <div class="item-info">
            <div class="item-titulo">${x.icone} ${x.titulo}</div>
            <div class="item-meta">${x.tipo} · ${formatarData(x.data)} ${badgeData(x.data)}</div>
          </div>
        </div>`).join("")}
    </div>`;
}

// ── VERIFICAR ALARMES ────────────────────────────
function verificarAlarmes() {
  const agora = new Date();
  DB.alarmes.forEach((a, i) => {
    const chave     = a.data + "T" + a.hora;
    const dataHora  = new Date(chave);
    const diff      = Math.abs(agora - dataHora) / 1000; // segundos

    if (diff <= 60 && !alarmeDisparado.has(chave)) {
      alarmeDisparado.add(chave);
      salvar("alarmeDisparado", [...alarmeDisparado]);
      abrirModal("🔔 " + a.titulo, `Agendado para ${formatarData(a.data)} às ${a.hora}`);
    }
  });
}

// ── CONFIGURAÇÕES ────────────────────────────────
function alterarSenha() {
  const nova = v("novaSenha");
  if (!nova || nova.length < 4) { toast("A senha deve ter ao menos 4 caracteres.", "warn"); return; }

  const idx = DB.usuarios.findIndex(u => u.usuario === usuarioLogado.usuario);
  if (idx >= 0) DB.usuarios[idx].senha = nova;
  salvar("usuarios", DB.usuarios);
  usuarioLogado.senha = nova;
  limparCampos(["novaSenha"]);
  toast("Senha alterada com sucesso!", "success");
  tocarBeep("ok");
}

function alternarTema() {
  document.body.classList.toggle("tema-claro");
  salvar("temaClaro", document.body.classList.contains("tema-claro"));
}

function mudarCor(el) {
  const [cor1, cor2] = el.dataset.cor.split(",");
  document.documentElement.style.setProperty("--accent",  cor1);
  document.documentElement.style.setProperty("--accent2", cor2);
  document.querySelectorAll(".cor-btn").forEach(b => b.classList.remove("ativa"));
  el.classList.add("ativa");
  salvar("corDestaque", el.dataset.cor);
}

function limparDados() {
  if (!confirm("Apagar todos os dados? Esta ação não pode ser desfeita.")) return;
  ["provas","trabalhos","temas","materias","cronograma","alarmes"].forEach(k => {
    DB[k] = [];
    salvar(k, []);
  });
  alarmeDisparado.clear();
  salvar("alarmeDisparado", []);
  renderTudo();
  toast("Dados apagados!", "warn");
}

function carregarPreferencias() {
  if (localStorage.getItem("temaClaro") === "true") document.body.classList.add("tema-claro");

  const cor = localStorage.getItem("corDestaque");
  if (cor) {
    const [c1, c2] = cor.split(",");
    document.documentElement.style.setProperty("--accent",  c1);
    document.documentElement.style.setProperty("--accent2", c2);
    document.querySelectorAll(".cor-btn").forEach(b => {
      if (b.dataset.cor === cor) b.classList.add("ativa");
    });
  }
}

// ── UTILITÁRIOS ──────────────────────────────────
function v(id) {
  return document.getElementById(id)?.value.trim() || "";
}

function limparCampos(ids) {
  ids.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });
}

function formatarData(str) {
  if (!str) return "";
  const [a, m, d] = str.split("-");
  return `${d}/${m}/${a}`;
}

function badgeData(str) {
  if (!str) return "";
  const hoje  = new Date(); hoje.setHours(0,0,0,0);
  const data  = new Date(str + "T00:00:00");
  const dias  = Math.round((data - hoje) / 86400000);
  if (dias < 0)  return `<span class="badge badge-late">Atrasado</span>`;
  if (dias === 0)return `<span class="badge badge-warn">Hoje!</span>`;
  if (dias <= 3) return `<span class="badge badge-warn">Em ${dias}d</span>`;
  return `<span class="badge badge-ok">Em ${dias}d</span>`;
}

// ── INICIALIZAÇÃO ─────────────────────────────────
window.onload = () => {
  carregarPreferencias();
  renderTudo();
  setInterval(verificarAlarmes, 30000); // verifica a cada 30s
};