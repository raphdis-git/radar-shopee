const search = document.querySelector("#search");
const products = document.querySelector("#products");
const status = document.querySelector("#status");
const updated = document.querySelector("#updated");
const more = document.querySelector("#more");
const pageSize = 20;
const percent = new Intl.NumberFormat("pt-BR", {
  style: "percent",
  maximumFractionDigits: 2,
});
let catalog = null;
let visibleCount = pageSize;

function normalize(value) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

function render() {
  if (catalog === null) return;
  const words = normalize(search.value).trim().split(/\s+/).filter(Boolean);
  const matches = catalog.filter((item) => words.every((word) => item.normalized.includes(word)));
  products.replaceChildren();
  for (const product of matches.slice(0, visibleCount)) {
    const row = document.createElement("li");
    const link = document.createElement("a");
    link.href = "https://shopee.com.br/product/" + product.id.replace(".", "/");
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    const label = document.createElement("span");
    label.textContent = product.name;
    const arrow = document.createElement("span");
    arrow.textContent = "↗";
    arrow.setAttribute("aria-hidden", "true");
    link.append(label, arrow);
    const metrics = document.createElement("div");
    metrics.className = "metrics";
    const commission = document.createElement("strong");
    commission.textContent = Number.isFinite(product.commissionPct)
      ? "Até " + percent.format(product.commissionPct / 100) + " de comissão"
      : "Comissão: sem dados";
    const competition = document.createElement("span");
    competition.textContent = "Afiliados: sem dados · Vídeos de afiliados: sem dados";
    metrics.append(commission, competition);
    row.append(link, metrics);
    products.append(row);
  }

  status.textContent = matches.length
    ? matches.length + (matches.length === 1 ? " produto encontrado" : " produtos encontrados")
    : "Nenhum produto encontrado no catálogo atual.";
  more.hidden = visibleCount >= matches.length;
}

search.addEventListener("input", () => {
  visibleCount = pageSize;
  render();
});
more.addEventListener("click", () => {
  const firstNew = visibleCount;
  visibleCount += pageSize;
  render();
  products.children[firstNew]?.querySelector("a").focus();
});

async function loadCatalog() {
  try {
    const response = await fetch("./catalogo.json", { cache: "no-cache" });
    if (!response.ok) throw Error("catalogo indisponível");
    const { collectedAt, items } = await response.json();
    if (!Array.isArray(items)) throw Error("catálogo inválido");
    catalog = items
      .filter((item) => item && typeof item.name === "string" &&
        typeof item.id === "string" && /^\d+\.\d+$/.test(item.id))
      .map((item) => ({ ...item, normalized: normalize(item.name) }));
    const date = new Date(collectedAt);
    if (Number.isFinite(date.getTime())) {
      updated.textContent = "Catálogo atualizado em " + new Intl.DateTimeFormat("pt-BR", {
        dateStyle: "short",
        timeStyle: "short",
        timeZone: "America/Sao_Paulo",
      }).format(date) + " (Brasília).";
    }
    render();
  } catch {
    status.textContent = "O catálogo está indisponível. Tente recarregar a página.";
  }
}

loadCatalog();

