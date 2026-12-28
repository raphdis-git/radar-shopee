import { createClient } from "@supabase/supabase-js";

const $ = (id) => document.getElementById(id),
  fields = ["nome", "af", "vd", "pct", "det"],
  config = ["ma", "mv", "mc", "saldo", "custo"],
  key = "radar.mobile.v1",
  filterVersion = 2;
const base =
  "Crie um vídeo vertical 9:16 de 8 segundos com a foto de referência de {produto}. Preserve cor, forma, proporções e quantidade de peças. Luz natural, cenário neutro. De 0 a 2 s, comece pelo detalhe visível ({detalhe}). De 2 a 6 s, afaste a câmera devagar até revelar o produto inteiro. Termine com o produto centralizado e estável. Sem textos, promessas, acessórios extras ou resultados simulados. Narração em português brasileiro: “Reparou nesse detalhe? Veja o produto completo e confira a oferta no item marcado.”";
let data = [],
  edit = -1,
  output = "";
$("tpl").value = base;
function restore(saved) {
  if (saved && Array.isArray(saved.data)) {
    data = saved.data;
    const previousDefaults = saved.filterVersion == null &&
      Number(saved.ma) === 30 && Number(saved.mv) === 10 && Number(saved.mc) === 15;
    for (const id of [...config, "tpl"]) {
      if (previousDefaults && ["ma", "mv", "mc"].includes(id)) continue;
      if (saved[id] != null) $(id).value = saved[id];
    }
  }
}
const examples = [
  ["Organizador de gaveta", 4, 2, 22, 320, "Divisórias internas"],
  ["Garrafa", 12, 3, 21, 470, "Alça na tampa"],
  ["Necessaire", 2, 1, 18, 250, "Zíper duplo"],
  ["Luminária", 7, 6, 24, 510, "Base circular"],
  ["Estojo", 8, 0, 20, 380, "Bolso externo"],
  ["Bolsa", 45, 14, 25, 640, "Alça lateral"],
].map(([nome, af, vd, pct, vendas, det]) => ({ nome, af, vd, pct, vendas, det, demo: true }));
function clearEdit() {
  edit = -1;
  $("entry").reset();
  $("cancel").hidden = true;
  $("add").hidden = true;
}
$("cancel").onclick = clearEdit;
$("entry").onsubmit = (e) => {
  e.preventDefault();
  let p = Object.fromEntries(
    fields.map((id) => [
      id,
      $(id).type === "number"
        ? $(id).value === ""
          ? null
          : Number($(id).value)
        : $(id).value.trim(),
    ]),
  );
  if (!p.nome || edit < 0) return;
  p.conferido = new Date().toLocaleDateString("pt-BR", {
    timeZone: "America/Sao_Paulo",
  });
  data[edit] = { ...data[edit], ...p };
  clearEdit();
  render();
  $("plan").scrollIntoView();
};
$("demo").onclick = () => {
  if (data.some((p) => p.demo)) {
    data = data.filter((p) => !p.demo);
    if (offerView?.demo) offerView = null;
  } else {
    data.push(...examples.map((p) => ({ ...p })));
    offerView = { items: examples, title: "Ofertas fictícias", more: false, demo: true };
  }
  clearEdit();
  render();
  if (offerView?.demo) $("shop").scrollIntoView();
};
$("reset").onclick = () => {
  $("tpl").value = base;
  render();
};
$("tpl").oninput = $("config").oninput = render;
$("offerFilters").oninput = render;
function el(root, tag, txt, cl) {
  let n = document.createElement(tag);
  n.textContent = txt;
  if (cl) n.className = cl;
  root.append(n);
  return n;
}

const today = () => new Date().toLocaleDateString("pt-BR");
let date = today();
function persist() {
  let raw = snapshot();
  if (client) {
    if (!owner || raw === previous) return;
    dirty = true;
    show("Alterações pendentes…");
    clearTimeout(timer);
    timer = setTimeout(saveCloud, 450);
    return;
  }
  try {
    localStorage.setItem(key, raw);
  } catch {
    $("notice").textContent =
      "Armazenamento indisponível. Baixe a pauta antes de fechar.";
  }
}
function progress() {
  let values = data
    .filter((p) => p.day === date && !p.demo)
    .flatMap((p) => p.states);
  let ready = values.filter((x) => x === 1).length,
    pub = values.filter((x) => x === 2).length;
  $("progress").textContent =
    pub +
    " de 20 publicados · " +
    ready +
    (ready === 1 ? " pronto para postar" : " prontos para postar");
  $("fill").style.width = Math.min(100, pub * 5) + "%";
}
function statusBox(parent, p, id) {
  let record = data[p.i],
    select = el(parent, "select", "");
  select.setAttribute(
    "aria-label",
    p.nome + " – " + ["Flow", "Detalhe", "Tamanho", "Pacote"][id],
  );
  ["A produzir", "Pronto para postar", "Publicado"].forEach(
    (label, i) => (el(select, "option", label).value = i),
  );
  select.value = record.day === date ? record.states[id] : 0;
  select.dataset.state = select.value;
  select.onchange = () => {
    if (date !== today()) {
      date = today();
      render();
      return;
    }
    if (record.day !== date) {
      record.day = date;
      record.states = [0, 0, 0, 0];
    }
    record.states[id] = Number(select.value);
    select.dataset.state = select.value;
    persist();
    progress();
  };
}
function refreshDate() {
  if (date !== today()) {
    date = today();
    render();
  }
}
document.addEventListener("visibilitychange", refreshDate);
setInterval(refreshDate, 30000);
function render() {
  $("notice").textContent = "";
  persist();
  progress();
  $("demo").textContent = data.some((p) => p.demo)
    ? "Remover exemplos"
    : "Ver produtos de exemplo";
  $("shop").hidden = !client && !offerView?.demo;
  if (offerView) renderOffers();
  const [a, v, c, s, g] = config.map((k) => Number($(k).value)),
    valid = config.every((k) => $(k).value !== "" && $(k).checkValidity());
  let rows = data
    .map((p, i) => ({
      ...p,
      i,
      reason: !valid
        ? "Revise os filtros"
        : p.af == null || p.vd == null
          ? "Dados incompletos"
          : p.af > a
            ? "Muitos afiliados"
            : p.vd > v
              ? "Muitos vídeos"
              : p.pct < c
                ? "Comissão baixa"
                : "",
    }))
    .sort(
      (x, y) =>
        !!x.reason - !!y.reason || x.af - y.af || x.vd - y.vd || y.pct - x.pct,
    );
  let num = Math.min(5, rows.filter((p) => !p.reason).length),
    clips = valid ? Math.min(num, Math.floor(s / g)) : 0;
  $("total").textContent =
    clips +
    3 * num +
    " de 20 ideias planejadas • " +
    num +
    (num === 1 ? " produto selecionado" : " produtos selecionados");

  $("cap").textContent = valid
    ? clips +
      (clips === 1 ? " clipe no Flow · " : " clipes no Flow · ") +
      3 * num +
      " roteiros com material próprio · " +
      20 * g +
      " créditos para 20 clipes só no Flow"
    : "Preencha os campos de seleção com números válidos.";
  const list = $("list");
  list.replaceChildren();
  output =
    "Pauta de " +
    new Date().toLocaleDateString("pt-BR") +
    "\n" +
    $("cap").textContent +
    "\n";
  if (!rows.length)
    el(
      list,
      "p",
      "Teste os filtros com exemplos fictícios para ver uma pauta.",
      "muted",
    );
  $("download").disabled = !num;
  rows.forEach((p, j) => {
    let line = el(list, "div", "", "row item"),
      info = el(line, "div", "", "grow"),
      name = (p.demo ? "[Exemplo] " : "") + p.nome;
    el(info, "strong", name);
    let stats =
      (p.af ?? "?") +
      (p.af === 1 ? " afiliado · " : " afiliados · ") +
      (p.vd ?? "?") +
      (p.vd === 1 ? " vídeo · " : " vídeos · ") +
      p.pct.toLocaleString("pt-BR") +
      "% de comissão";
    el(info, "div", stats, "muted");
    el(
      line,
      "span",
      p.reason || (j < num ? "#" + (j + 1) + " selecionado" : "Reserva"),
      p.reason ? "tag warn" : "tag",
    );
    el(line, "button", "Editar").onclick = () => {
      edit = p.i;
      for (let k of fields) $(k).value = p[k] ?? "";
      $("cancel").hidden = false;
      $("add").hidden = false;
      $("save").textContent = "Salvar edição";
      $("nome").focus();
    };
    el(line, "button", "Excluir").onclick = () => {
      if (p.demo || confirm("Excluir " + p.nome + "?")) {
        data.splice(p.i, 1);
        clearEdit();
        render();
      }
    };
    if (j >= num) return;
    let box = el(list, "details", "");
    el(
      box,
      "summary",
      j < clips
        ? "Ver prompt e 3 roteiros"
        : "Ver 3 roteiros • sem saldo para o clipe",
    );
    if (p.demo)
      el(
        box,
        "p",
        "Exemplo fictício. As marcações não entram na meta diária.",
        "muted",
      );
    let detail = p.det || "o acabamento visível na foto";
    let prompt = ($("tpl").value.trim() || base).replace(
      /\{(produto|detalhe)\}/g,
      (_, k) => (k === "produto" ? p.nome : detail),
    );
    output += "\n" + name + " — " + stats + "\n";
    if (j < clips) {
      el(box, "p", "Anexe a foto autorizada no Flow e cole este prompt.");
      let t = el(box, "textarea", "");
      t.value = prompt;
      t.readOnly = true;
      let b = el(box, "button", "Copiar prompt", "primary");
      b.onclick = async () => {
        try {
          await navigator.clipboard.writeText(prompt);
          b.textContent = "Copiado";
        } catch {
          t.select();
          b.textContent = document.execCommand("copy")
            ? "Copiado"
            : "Texto selecionado. Copie manualmente.";
        }
      };
      let link = el(box, "a", "Abrir Flow ↗", "btn");
      link.href = $("plan").querySelector("a").href;
      link.target = "_blank";
      link.rel = "noopener";
      statusBox(box, p, 0);
      output += prompt + "\n";
    }
    let ul = el(box, "ol", "");
    for (let idea of [
      "Detalhe em foco — “O que chama atenção aqui?” Filme de perto e mostre " +
        detail +
        ". Abra o plano para revelar o produto inteiro.",
      "Guia de tamanho — “Será que cabe no seu espaço?” Mostre " +
        p.nome +
        " ao lado de uma régua real. Use apenas medidas verificadas da variante anunciada.",
      "Antes de comprar — “O que vem no pacote?” Mostre o conteúdo real de " +
        p.nome +
        ", separe os objetos de cenário e indique onde conferir a versão marcada.",
    ]) {
      statusBox(el(ul, "li", idea), p, ul.children.length);
      output += "• " + idea + "\n";
    }
  });
}
$("download").onclick = () => {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([output], { type: "text/plain;charset=utf-8" }),
  );
  a.download = "pauta-shopee.txt";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
const client = PROJECT_URL
  ? createClient(PROJECT_URL, PUBLIC_KEY, {
      auth: { detectSessionInUrl: false },
    })
  : null;
let owner,
  revision = 0,
  previous,
  timer,
  dirty = false,
  saving = false;
function snapshot() {
  return JSON.stringify({
    data,
    filterVersion,
    ...Object.fromEntries([...config, "tpl"].map((k) => [k, $(k).value])),
  });
}
function show(message) {
  $("sync").textContent = message;
}
async function saveCloud() {
  if (!owner || saving || !dirty) return;
  const raw = snapshot();
  saving = true;
  $("retry").hidden = true;
  show("Salvando…");
  try {
    const record = { payload: JSON.parse(raw), revision: revision + 1 };
    const table = client.from("radar_pautas");
    const request = revision
      ? table.update(record).eq("owner_id", owner).eq("revision", revision)
      : table.insert({ ...record, owner_id: owner });
    const { data: result, error } = await request
      .select("revision")
      .maybeSingle();
    if (error || !result) {
      throw new Error(
        !error || error.code === "23505" ? "conflict" : "network",
      );
    }
    revision = result.revision;
    drawSelection();
    previous = raw;
    dirty = snapshot() !== raw;
    if (dirty) timer = setTimeout(saveCloud, 100);
    show(dirty ? "Alterações pendentes…" : "Salvo no Supabase");
  } catch (e) {
    show(
      e.message === "conflict"
        ? "Outra versão foi salva. Baixe sua pauta antes de recarregar."
        : "Não foi possível salvar. Confira sua conexão e toque em Salvar.",
    );
    $("retry").hidden = false;
  } finally {
    saving = false;
  }
}
$("retry").onclick = saveCloud;
window.addEventListener("beforeunload", (e) => {
  if (dirty) {
    e.preventDefault();
    e.returnValue = "";
  }
});
$("logout").onclick = async () => {
  if (dirty && !confirm("Sair e descartar alterações pendentes?")) return;
  clearTimeout(timer);
  const { error } = await client.auth.signOut({ scope: "local" });
  if (error) {
    show("Falha ao sair. Tente novamente.");
    return;
  }
  dirty = false;
  location.reload();
};
let storedSelection;
function drawSelection() {
  const card = $("dailyReport");
  if (!storedSelection) return;
  card.replaceChildren();
  const timestamp = new Date(storedSelection.gerada_em).toLocaleString(
    "pt-BR",
    { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" },
  );
  el(
    card,
    "p",
    "Análise de " + timestamp + " (Brasília) · Dados cadastrados no Radar.",
    "muted",
  );
  if (revision !== storedSelection.revisao || dirty)
    el(
      card,
      "p",
      "A pauta mudou desde a análise. Consulte a pauta atual antes de produzir.",
      "tag warn",
    );
  if (!storedSelection.produtos.length)
    el(
      card,
      "p",
      "Nenhum cadastro real com dados completos passou pelos filtros.",
    );
  for (const [i, item] of storedSelection.produtos.entries()) {
    const line = el(card, "div", "", "item");
    el(
      line,
      "strong",
      i + 1 + ". " + item.nome + " · " + item.pct.toLocaleString("pt-BR") + "%",
    );
    el(
      line,
      "div",
      "Afiliados: " +
        item.af +
        " · Vídeos: " +
        item.vd +
        " · Cadastro: " +
        (item.conferido || "sem data"),
      "muted",
    );
  }
}
async function fetchDaily() {
  if (!client || !owner) return;
  $("daily").hidden = false;
  $("refresh").disabled = true;
  const card = $("dailyReport");
  try {
    const { data: row, error } = await client
      .from("radar_selecao")
      .select("gerada_em,revisao,produtos")
      .eq("owner_id", owner)
      .maybeSingle();
    if (error) throw error;
    storedSelection = row;
    if (row) drawSelection();
    else
      card.textContent =
        "Aguardando a primeira análise dos cadastros salvos. Confira se o Cron está ativo no Supabase.";
  } catch {
    storedSelection = null;
    card.textContent =
      "Seleção indisponível. Verifique a conexão e a migração de seleção no Supabase.";
  } finally {
    $("refresh").disabled = false;
  }
}
$("refresh").onclick = fetchDaily;
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) fetchDaily();
});

let offerView = null,
  lastPage = 1;
function showOffers(items, title, more = false) {
  offerView = { items, title, more, demo: false };
  renderOffers();
}
function renderOffers() {
  const { items, title, more, demo } = offerView;
  const list = $("offers");
  list.replaceChildren();
  $("nextOffers").hidden = !more || lastPage >= 100;
  const filterIds = ["ma", "mv", "mc"];
  if (filterIds.some((id) => !$(id).checkValidity())) {
    $("resultsStatus").textContent = "Preencha os três filtros com valores válidos.";
    return;
  }
  const [maxAf, maxVd, minPct] = filterIds.map((id) => Number($(id).value));
  const saved = new Map(data.filter((p) => p.shopeeId).map((p) => [p.shopeeId, p]));
  const candidates = items
    .map((item) => {
      const known = demo ? item : saved.get(item.id);
      return { ...item, af: known?.af, vd: known?.vd };
    })
    .filter((item) =>
      item.pct >= minPct &&
      (item.af == null || item.af <= maxAf) &&
      (item.vd == null || item.vd <= maxVd),
    )
    .sort((a, b) => (b.vendas ?? -1) - (a.vendas ?? -1) || b.pct - a.pct);
  $("resultsStatus").textContent = title + " · " + candidates.length + " ofertas";
  for (const item of candidates) {
    if (!demo && !/^\d+\.\d+$/.test(item.id)) continue;
    let line = el(list, "div", "", "item");
    el(line, "strong", item.nome);
    const price =
      item.preco == null
        ? "Preço indisponível"
        : "A partir de " +
          item.preco.toLocaleString("pt-BR", {
            style: "currency",
            currency: "BRL",
          });
    el(line, "p", (demo ? "" : price + " · ") + "Vendas: " + (item.vendas ?? "—"), "muted");
    el(
      line,
      "span",
      item.pct.toLocaleString("pt-BR") + "% de comissão",
      "tag",
    );
    const pending = item.af == null || item.vd == null;
    el(line, "p", pending ? "Concorrência a confirmar" : item.af + " afiliados · " + item.vd + " vídeos",
      pending ? "tag warn" : "muted");
    if (demo) continue;
    const actions = el(line, "div", "", "row");
    actions.style.marginTop = "10px";
    let link = el(actions, "a", "Ver produto ↗", "btn");
    link.href = "https://shopee.com.br/product/" + item.id.replace(".", "/");
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  }
}
const reasons = {
  config: "Configure os segredos da função no Supabase.",
  login: "Entre novamente no Radar.",
  acesso: "Este usuário não é o titular configurado.",
  credenciais:
    "A Shopee recusou a autenticação. Confira AppID e segredo no Supabase.",
  consulta:
    "A Shopee recusou a consulta de ofertas. Confira o acesso a productOfferV2 e os campos disponíveis.",
  limite: "Limite de consultas. Tente mais tarde.",
  formato: "A resposta da Shopee não tem o formato esperado.",
};
async function findOffers(mode) {
  if (!client || $("consult").disabled) return;
  const page = mode === "next" ? lastPage + 1 : 1;
  const buttons = ["nextOffers", "consult", "cached"];
  for (const id of buttons) $(id).disabled = true;
  $("resultsStatus").textContent = "Consultando…";
  offerView = null;
  $("offers").replaceChildren();
  $("nextOffers").hidden = true;
  try {
    if (mode === "cached") {
      const { data: row, error } = await client
        .from("radar_ofertas")
        .select("produtos,consultado_em,termo")
        .eq("owner_id", owner)
        .maybeSingle();
      if (error || !row) {
        $("resultsStatus").textContent = error
          ? "Verifique a tabela de ofertas e a conexão."
          : "Nenhuma busca diária disponível. Confira o agendamento.";
        return;
      }
      showOffers(
        row.produtos,
        "Busca diária · " +
          (row.termo || "Geral") +
          " · " +
          new Date(row.consultado_em).toLocaleString("pt-BR"),
      );
      return;
    }
    const { data: body, error } = await client.functions.invoke(
      "shopee-ofertas",
      { body: { keyword: "", page } },
    );
    if (error) {
      const info = await error.context?.json?.().catch(() => null);
      $("resultsStatus").textContent =
        reasons[info?.error] ||
        "Não foi possível consultar a Shopee. Verifique a função e sua conexão.";
      return;
    }
    lastPage = page;
    showOffers(
      body.items,
      "Página " + page,
      body.more,
    );
  } catch {
    $("resultsStatus").textContent = "Falha ao consultar ofertas.";
  } finally {
    for (const id of buttons) $(id).disabled = false;
  }
}
$("offerSearch").onsubmit = (e) => {
  e.preventDefault();
  findOffers("first");
};
$("nextOffers").onclick = () => findOffers("next");
$("cached").onclick = () => findOffers("cached");

function openApp() {
  $("offerSearch").hidden = !client;
  $("demo").hidden = Boolean(client);
  if (!client && data.some((p) => p.demo)) {
    offerView = { items: data.filter((p) => p.demo), title: "Ofertas fictícias", more: false, demo: true };
  }
  previous = snapshot();
  $("gate").hidden = true;
  $("workspace").hidden = false;
  $("logout").hidden = !client;
  show(
    client ? "Conta conectada · Supabase" : "Modo local · só neste navegador",
  );
  render();
  if (client) findOffers("first");
}
$("reload").onclick = () => location.reload();
async function load(user) {
  $("auth").hidden = true;
  $("msg").textContent = "Buscando sua pauta…";
  try {
    const { data: row, error } = await client
      .from("radar_pautas")
      .select("payload,revision")
      .eq("owner_id", user.id)
      .maybeSingle();
    if (error) throw error;
    if (row) {
      restore(row.payload);
      revision = row.revision;
    }
    owner = user.id;
    openApp();
    fetchDaily();
  } catch {
    $("msg").textContent =
      "Erro ao abrir a pauta. Verifique a conexão e a configuração do Supabase.";
    $("reload").hidden = false;
  }
}
$("auth").onsubmit = async (e) => {
  e.preventDefault();
  $("msg").textContent = "Entrando…";
  const { data: login, error } = await client.auth.signInWithPassword({
    email: $("email").value.trim(),
    password: $("password").value,
  });
  $("password").value = "";
  if (error) {
    $("msg").textContent = "Falha no login. Confira os dados e a conexão.";
    return;
  }
  await load(login.user);
};
async function start() {
  if (!client) {
    try {
      restore(JSON.parse(localStorage.getItem(key)));
    } catch {}
    openApp();
    return;
  }
  const {
    data: { session },
  } = await client.auth.getSession();
  if (session) await load(session.user);
  else {
    $("auth").hidden = false;
    $("msg").textContent = "Use a conta cadastrada para o Radar.";
  }
}
start();

