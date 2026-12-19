// Gastos y tareas (tablas de crmdoris).
// Scripts clásicos (no módulos): comparten las variables globales y se cargan en orden desde index.html.
/* ---------- Gastos y tareas (tablas de crmdoris, con reglas por persona) ---------- */
const esc = t => String(t == null ? "" : t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const esAdmin = () => YO && YO.rol === "admin";
const hoyISO = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const usd = n => "$" + Number(n || 0).toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const bs = n => "Bs " + Number(n || 0).toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const suma = filas => filas.reduce((a, g) => a + Number(g.monto_usd || 0), 0);
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const nombreMes = m => MESES[Number(m.slice(5, 7)) - 1] + " " + m.slice(0, 4);
const fechaCorta = f => f ? `${Number(f.slice(8, 10))} ${MESES[Number(f.slice(5, 7)) - 1].slice(0, 3)}` : "";
const CATEGORIAS = ["Baterías y material", "Personal", "Transporte y combustible", "Reparaciones y repuestos",
                    "Insumos y seguridad", "Servicios", "Trámites y permisos", "Otros"];
// "1.500,50" o "1500.50" → 1500.5
function numero(t) {
  t = String(t || "").trim().replace(/\s/g, "");
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  const n = Number(t); return isFinite(n) && n > 0 ? n : null;
}

async function api(ruta, opciones = {}) {
  const res = await fetch(`${SUPA.url}/rest/v1/${ruta}`, { method: opciones.method || "GET",
    headers: { apikey: SUPA.anon, Authorization: `Bearer ${await token()}`, "Content-Type": "application/json",
               Prefer: opciones.prefer || "return=minimal" },
    body: opciones.body ? JSON.stringify(opciones.body) : undefined, cache: "no-store" });
  if (!res.ok) throw Object.assign(new Error(res.status), { rechazo: res.status >= 400 && res.status < 500 });
  return res.status === 204 || res.headers.get("content-length") === "0" ? null : res.json();
}
async function cargarYo() {
  const filas = await api("personas?select=nombre,rol,email");
  const yo = filas.find(p => (p.email || "").toLowerCase() === (sesion.email || "").toLowerCase());
  if (!yo) throw Object.assign(new Error("no está"), { rechazo: true });
  YO = { nombre: yo.nombre, rol: yo.rol }; PERSONAS = filas.map(p => ({ nombre: p.nombre, rol: p.rol }));
  localStorage.setItem("yo", JSON.stringify(YO)); localStorage.setItem("personas", JSON.stringify(PERSONAS));
}
// Se traen TODOS los gastos y se filtran en el teléfono (período, categoría, persona…). Supabase entrega
// máximo 1000 filas por pedido: se piden por tandas. Con pocos miles de gastos esto sigue siendo liviano.
async function cargarGastos() {
  let filas = [];
  for (let desde = 0; ; desde += 1000) {
    const tanda = await api(`gastos?select=*&order=fecha.desc,creado_en.desc&offset=${desde}&limit=1000`);
    filas = filas.concat(tanda || []);
    if (!tanda || tanda.length < 1000) break;
  }
  GASTOS = { filas }; localStorage.setItem("gastos", JSON.stringify(GASTOS));
}
// Gastos de un mes ("2026-12"), con lo anotado sin señal. null = todavía no ha cargado.
const filasMes = mes => GASTOS ? GASTOS.filas.filter(g => g.fecha.startsWith(mes)).concat(gastosEnCola(mes)) : null;
async function cargarTareas() {
  TAREAS = await api("tareas?select=*&order=vence.asc.nullslast,creado_en.asc");
  localStorage.setItem("tareas", JSON.stringify(TAREAS));
}
// Trae lo de la pantalla abierta y repinta. Sin señal se queda lo guardado en el teléfono.
async function refrescar() {
  if (!sesion || !YO) return;
  try {
    if (esAdmin() && seccion === "inicio" && esDireccion()) return;
    if (esAdmin() && seccion === "inicio") await Promise.all([cargarGastos(), cargarTareas()]);
    else if (esAdmin() && seccion === "gastos") await cargarGastos();
    else if (seccion === "tareas" || !esAdmin()) await cargarTareas();
    else return;
  } catch (e) { return; }
  if (document.querySelector("form.escribiendo")) return;
  // Si Jorge está escribiendo en la búsqueda, solo se repintan los resultados (no pierde el cursor).
  const foco = document.activeElement;
  if (foco && foco.closest && foco.closest("#filtros") && document.getElementById("res")) actualizarRes();
  else pintar();
}

/* Cola en el teléfono: lo anotado sin señal se manda solo cuando vuelve. Cada cosa lleva su id: no se duplica. */
const leerCola = () => JSON.parse(localStorage.getItem("cola") || "[]");
const escribirCola = c => localStorage.setItem("cola", JSON.stringify(c));
let procesando = false;
async function procesarCola() {
  if (procesando || !sesion) return; procesando = true;
  let cambio = false;
  try {
    for (const op of leerCola()) {
      if (op.email !== sesion.email || op.error) continue;   // solo lo que anotó este usuario
      try {
        if (op.tipo === "gasto") await api("gastos?on_conflict=id", { method: "POST", body: op.datos, prefer: "resolution=ignore-duplicates,return=minimal" });
        if (op.tipo === "tarea") await api("tareas?on_conflict=id", { method: "POST", body: op.datos, prefer: "resolution=ignore-duplicates,return=minimal" });
        if (op.tipo === "marcar") await api("rpc/marcar_tarea", { method: "POST", body: { p_id: op.id, p_hecha: op.hecha, p_nota: op.nota || null } });
      } catch (e) {
        if (!e.rechazo) break;                     // sin señal: se intenta después
        op.error = true;                           // rechazado por el servidor: no se reintenta solo
      }
      const c = leerCola(), i = c.findIndex(x => x.cid === op.cid);
      if (i >= 0) { if (op.error) c[i].error = true; else c.splice(i, 1); }
      escribirCola(c);
      cambio = true;
    }
  } finally { procesando = false; }
  if (cambio) { await refrescar(); pintar(); }
}
window.addEventListener("online", procesarCola);
function encolar(op) {
  op.cid = crypto.randomUUID(); op.email = sesion.email;
  escribirCola(leerCola().concat(op)); procesarCola();
}
const gastosEnCola = (mes = "") => leerCola().filter(o => o.tipo === "gasto" && o.email === sesion.email && o.datos.fecha.startsWith(mes))
  .map(o => Object.assign({}, o.datos, { enCola: true, creado_por: sesion.email,
    monto_usd: o.datos.moneda === "USD" ? o.datos.monto : Math.round(o.datos.monto / o.datos.tasa * 100) / 100 }));
function avisoCola() {
  const c = leerCola().filter(o => o.email === (sesion && sesion.email));
  if (!c.length) return "";
  const malas = c.filter(o => o.error).length;
  return `<div class="caja aviso">⏳ ${c.length - malas ? `${c.length - malas} cosa${c.length - malas > 1 ? "s" : ""} sin enviar: se mandan solas cuando haya señal.` : ""}
    ${malas ? `<br><span class="rojo">${malas} no se pudo${malas > 1 ? "eron" : ""} guardar. Avísele a Jorge.</span>` : ""}
    <button class="suave" onclick="escribirCola(leerCola().map(o => (delete o.error, o)));procesarCola()">Enviar ahora</button></div>`;
}

/* ---------- Pantalla de gastos (solo Doris y Jorge) ----------
   Dos vistas: «sencilla» (Doris: anotar y ver el mes, letra grande) y «contable» (Jorge: cifras, filtros,
   gráficas y tabla). Se escoge por nombre (los dos son admin); cada quien puede cambiarla y el teléfono la recuerda. */
const vistaContable = () => esAdmin() && (localStorage.getItem("vista") || (YO.nombre === "Jorge" ? "contable" : "sencilla")) === "contable";
function cambiarVista() { localStorage.setItem("vista", vistaContable() ? "sencilla" : "contable"); abierto = null; pintar(); scrollTo(0, 0); }
const ICO = {
  mas: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  bajar: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v3h16v-3"/></svg>',
  vista: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h16M4 12h10M4 18h6"/></svg>',
  basura: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
};

function formGasto() {
  const tasa = localStorage.getItem("tasa") || "";
  return `
    <form class="caja escribiendo form-lado" onsubmit="guardarGasto(event)">
      <b>Anotar un gasto</b>
      <label for="gCat">¿En qué se gastó?</label>
      <select id="gCat" class="campo" required><option value="">Escoja…</option>${CATEGORIAS.map(c => `<option>${c}</option>`).join("")}</select>
      <label for="gDesc">¿Qué fue?</label>
      <input id="gDesc" class="campo" maxlength="300" required placeholder="Ej.: 20 baterías a Pedro">
      <label for="gA">¿A quién se le pagó? <span class="mute">(si quiere)</span></label>
      <input id="gA" class="campo" maxlength="120" list="gAlista">
      <datalist id="gAlista">${distintos("pagado_a").map(n => `<option value="${esc(n)}">`).join("")}</datalist>
      <label>¿En qué moneda?</label>
      <div class="opcion">
        <label><input type="radio" name="gMon" value="USD" checked onchange="verTasa()"><span>Dólares</span></label>
        <label><input type="radio" name="gMon" value="VES" onchange="verTasa()"><span>Bolívares</span></label>
      </div>
      <label for="gMonto">¿Cuánto?</label>
      <input id="gMonto" class="campo" inputmode="decimal" required oninput="verTasa()" placeholder="Los centavos con coma: 35,50">
      <div id="gTasaCaja" class="oculto">
        <label for="gTasa">Tasa del día (Bs por dólar)</label>
        <input id="gTasa" class="campo" inputmode="decimal" value="${esc(tasa)}" oninput="verTasa()">
      </div>
      <p id="gEq" class="mute"></p>
      <label for="gFecha">Fecha</label>
      <input id="gFecha" class="campo" type="date" value="${hoyISO()}" max="${hoyISO()}" required>
      <p id="gMsg" role="alert"></p>
      <div class="${vistaContable() ? "fila" : ""}">
        <button type="submit" class="enviar">✔ Guardar el gasto</button>
        <button type="button" class="suave" onclick="abierto=null;pintar()">Cancelar</button>
      </div>
    </form>`;
}

function gastos() { return vistaContable() ? contable() : gastosSencilla(); }

function gastosSencilla() {
  const filas = filasMes(mesG) || [];
  const porCat = CATEGORIAS.map(c => [c, suma(filas.filter(g => g.categoria === c))]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
  const total = suma(filas), max = Math.max(1, ...porCat.map(x => x[1]));
  return `
    <h1>💵 Gastos</h1>
    ${abierto === "gasto" ? formGasto() : `<button class="enviar" onclick="abierto='gasto';pintar();document.getElementById('gCat').focus()">＋ Anotar un gasto</button>`}
    ${avisoCola()}
    <div class="caja">
      <div class="fila"><button class="suave" onclick="moverMes(-1)" aria-label="Mes anterior">←</button>
        <b style="flex:3;text-align:center;align-self:center">${nombreMes(mesG)}</b>
        <button class="suave" onclick="moverMes(1)" aria-label="Mes siguiente" ${mesG >= hoyISO().slice(0, 7) ? "disabled" : ""}>→</button></div>
      <p class="total">${usd(total)}</p>
      <p class="mute">${filas.length} gasto${filas.length === 1 ? "" : "s"} este mes, todo pasado a dólares.</p>
      ${porCat.map(([c, v]) => `<div class="cat"><span>${c}</span><b>${usd(v)}</b></div><div class="barra"><i style="width:${v / max * 100}%"></i></div>`).join("")}
    </div>
    ${filas.length ? "<h3>Uno por uno</h3>" : (GASTOS ? '<p class="mute">No hay gastos anotados este mes.</p>' : "<p>Cargando…</p>")}
    ${filas.map(g => `
      <div class="item">
        <b>${esc(g.descripcion)}</b>
        <small>${fechaCorta(g.fecha)} · ${esc(g.categoria)}${g.pagado_a ? " · a " + esc(g.pagado_a) : ""}</small>
        <span>${g.moneda === "VES" ? `${bs(g.monto)} <span class="mute" style="display:inline">(tasa ${esc(g.tasa)}) = </span>` : ""}<b style="display:inline">${usd(g.monto_usd)}</b></span>
        ${g.enCola ? '<small class="pend">⏳ Sin enviar todavía</small>'
                   : `<small class="mute">Anotó: ${esc(nombreDe(g.creado_por))}</small>
                      <button class="suave" onclick="borrarGasto('${g.id}')">Borrar este gasto</button>`}
      </div>`).join("")}
    <button class="suave" onclick="cambiarVista()">Ver la vista contable (cifras y filtros)</button>`;
}

/* ---------- Vista contable ---------- */
const F = { periodo: "6m", desde: "", hasta: "", cat: "", mon: "", a: "", quien: "", q: "", orden: "fecha", dir: -1, todas: false };
const PERIODOS = { mes: "Este mes", mesp: "Mes pasado", "3m": "Últimos 3 meses", "6m": "Últimos 6 meses",
                   "12m": "Últimos 12 meses", anio: "Este año", todo: "Todo", rango: "Fechas exactas…" };
const iso = d => new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const sumarDias = (f, n) => { const d = new Date(f + "T12:00:00"); d.setDate(d.getDate() + n); return iso(d); };
const diasEntre = (a, b) => Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 864e5) + 1;
function rango() {
  const hoy = hoyISO(), d = new Date(hoy + "T12:00:00"), primero = (y, m) => iso(new Date(y, m, 1, 12));
  const y = d.getFullYear(), m = d.getMonth();
  switch (F.periodo) {
    case "mes": return [primero(y, m), hoy];
    case "mesp": return [primero(y, m - 1), sumarDias(primero(y, m), -1)];
    case "3m": return [primero(y, m - 2), hoy];
    case "6m": return [primero(y, m - 5), hoy];
    case "12m": return [primero(y, m - 11), hoy];
    case "anio": return [primero(y, 0), hoy];
    case "rango": return [F.desde || "2000-01-01", F.hasta || hoy];
    default: {   // todo: desde el primer gasto
      const fs = todosLosGastos().map(g => g.fecha).sort();
      return [fs[0] || hoy, hoy];
    }
  }
}
const todosLosGastos = () => (GASTOS ? GASTOS.filas : []).concat(GASTOS ? gastosEnCola() : []);
const distintos = campo => [...new Set(todosLosGastos().map(g => g[campo]).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es"));
// Todos los filtros menos el de fecha (sirve para comparar con el período anterior).
function pasaFiltros(g) {
  if (F.cat && g.categoria !== F.cat) return false;
  if (F.mon && g.moneda !== F.mon) return false;
  if (F.a && (g.pagado_a || "") !== F.a) return false;
  if (F.quien && nombreDe(g.creado_por) !== F.quien) return false;
  if (F.q) {
    const t = sinTildes(g.descripcion + " " + (g.pagado_a || "") + " " + g.categoria);
    if (!sinTildes(F.q).split(/\s+/).filter(Boolean).every(p => t.includes(p))) return false;
  }
  return true;
}
const sinTildes = t => String(t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const usdCorto = n => n >= 1e6 ? "$" + (n / 1e6).toLocaleString("es-VE", { maximumFractionDigits: 1 }) + "M"
                    : n >= 1e4 ? "$" + (n / 1e3).toLocaleString("es-VE", { maximumFractionDigits: 1 }) + "k"
                    : "$" + Math.round(n).toLocaleString("es-VE");
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;

function contable() {
  const [d, h] = rango();
  const quienes = [...new Set(todosLosGastos().map(g => nombreDe(g.creado_por)).filter(Boolean))].sort();
  const sel = (id, campo, opciones, todas) => `<select id="${id}" class="campo" onchange="F.${campo}=this.value;F.todas=false;actualizarRes()">
      <option value="">${todas}</option>${opciones.map(o => `<option ${F[campo] === o ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>`;
  return `
    <div class="cabeza">
      <div><h1>Contabilidad</h1><span class="mute">Todo en dólares. Los bolívares se pasan con la tasa del día en que se anotaron.</span></div>
      <div class="acc">
        <button class="btn-pri" onclick="abierto=abierto==='gasto'?null:'gasto';pintar();if(abierto)document.getElementById('gCat').focus()">${ICO.mas} Anotar gasto</button>
        <button class="btn-lin" onclick="bajarCSV()">${ICO.bajar} Exportar CSV</button>
        <button class="btn-lin" onclick="cambiarVista()">${ICO.vista} Vista sencilla</button>
      </div>
    </div>
    ${abierto === "gasto" ? formGasto() : ""}
    ${avisoCola()}
    <div class="filtros" id="filtros" role="search">
      <div><label for="fPer">Período</label>
        <select id="fPer" class="campo" onchange="cambiarPeriodo(this.value)">${Object.entries(PERIODOS).map(([k, v]) => `<option value="${k}" ${F.periodo === k ? "selected" : ""}>${v}</option>`).join("")}</select></div>
      ${F.periodo === "rango" ? `
      <div><label for="fDe">Desde</label><input id="fDe" type="date" class="campo" value="${d}" onchange="F.desde=this.value;actualizarRes()"></div>
      <div><label for="fHa">Hasta</label><input id="fHa" type="date" class="campo" value="${h}" onchange="F.hasta=this.value;actualizarRes()"></div>` : ""}
      <div><label for="fCat">Categoría</label>${sel("fCat", "cat", CATEGORIAS, "Todas")}</div>
      <div><label for="fA">Pagado a</label>${sel("fA", "a", distintos("pagado_a"), "Todos")}</div>
      <div><label for="fMon">Moneda</label>${sel("fMon", "mon", ["USD", "VES"], "Las dos")}</div>
      <div><label for="fQuien">Anotó</label>${sel("fQuien", "quien", quienes, "Cualquiera")}</div>
      <div class="ancho2"><label for="fQ">Buscar</label>
        <input id="fQ" class="campo" type="search" placeholder="Descripción, proveedor…" value="${esc(F.q)}" oninput="F.q=this.value;F.todas=false;actualizarRes()"></div>
    </div>
    <div id="res">${resultados()}</div>`;
}
function cambiarPeriodo(v) {
  if (v === "rango") [F.desde, F.hasta] = rango();   // las fechas exactas arrancan con el período que se estaba viendo
  F.periodo = v; F.todas = false; pintar();
}
function actualizarRes() {
  const r = document.getElementById("res"); if (!r) return;
  r.innerHTML = resultados();
  ["fCat:cat", "fA:a", "fMon:mon", "fQuien:quien"].forEach(x => { const [id, c] = x.split(":"), e = document.getElementById(id); if (e) e.value = F[c]; });
}
function quitarFiltro(c) { F[c] = ""; if (c === "q") { const e = document.getElementById("fQ"); if (e) e.value = ""; } actualizarRes(); }
function limpiarFiltros() { Object.assign(F, { cat: "", mon: "", a: "", quien: "", q: "" }); pintar(); }
function filtrar(campo, valor) { F[campo] = F[campo] === valor ? "" : valor; F.todas = false; actualizarRes(); }
function ordenar(c) { F.dir = F.orden === c ? -F.dir : (c === "fecha" || c === "monto_usd" ? -1 : 1); F.orden = c; actualizarRes(); }

function resultados() {
  if (!GASTOS) return '<p class="vacio">Cargando los gastos…</p>';
  const [d, h] = rango(), base = todosLosGastos().filter(pasaFiltros);
  const filas = base.filter(g => g.fecha >= d && g.fecha <= h);
  const dias = diasEntre(d, h), pd = sumarDias(d, -dias), ph = sumarDias(d, -1);
  const antes = suma(base.filter(g => g.fecha >= pd && g.fecha <= ph));
  const total = suma(filas), n = filas.length;
  const meses = Math.max(1, (Number(h.slice(0, 4)) - Number(d.slice(0, 4))) * 12 + Number(h.slice(5, 7)) - Number(d.slice(5, 7)) + 1);
  const porCat = CATEGORIAS.map(c => [c, suma(filas.filter(g => g.categoria === c))]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
  const porA = Object.entries(filas.reduce((o, g) => { const k = g.pagado_a || "(sin nombre)"; o[k] = (o[k] || 0) + Number(g.monto_usd || 0); return o; }, {}))
    .sort((a, b) => b[1] - a[1]).slice(0, 6);
  const ves = filas.filter(g => g.moneda === "VES"), vesUsd = suma(ves), vesBs = ves.reduce((a, g) => a + Number(g.monto), 0);
  const cambio = antes ? Math.round((total - antes) / antes * 100) : null;
  const activos = [["cat", F.cat], ["a", F.a], ["mon", F.mon], ["quien", F.quien], ["q", F.q && `“${F.q}”`]].filter(x => x[1]);
  const kpi = (et, v, s) => v.startsWith('<span class="txt">') ? `<div class="kpi"><div class="et">${et}</div><div class="v txt">${v}</div><div class="s">${s}</div></div>`
                                                               : `<div class="kpi"><div class="et">${et}</div><div class="v">${v}</div><div class="s">${s}</div></div>`;
  return `
    ${activos.length ? `<div class="activos">Filtros: ${activos.map(([c, v]) => `<button onclick="quitarFiltro('${c}')" aria-label="Quitar filtro ${esc(v)}">${esc(v)} ✕</button>`).join("")}
      <button onclick="limpiarFiltros()">Quitar todos</button></div>` : ""}
    <div class="kpis">
      ${kpi("Total gastado", usd(total), cambio === null ? `${fechaCorta(d)} ${d.slice(0, 4)} – ${fechaCorta(h)} ${h.slice(0, 4)}`
          : `<span class="${cambio > 0 ? "sube" : "baja"}">${cambio > 0 ? "▲" : "▼"} ${Math.abs(cambio)}%</span> vs. los ${dias} días anteriores (${usdCorto(antes)})`)}
      ${kpi("Promedio por mes", usd(total / meses), `${meses} mes${meses > 1 ? "es" : ""} en el período`)}
      ${kpi("Gastos anotados", n.toLocaleString("es-VE"), n ? `${usd(total / n)} en promedio cada uno` : "Ninguno con estos filtros")}
      ${kpi("Categoría principal", porCat[0] ? `<span class="txt">${esc(porCat[0][0])}</span>` : "—", porCat[0] ? `${pct(porCat[0][1], total)}% del total · ${usd(porCat[0][1])}` : "")}
      ${kpi("Pagado en bolívares", `${pct(vesUsd, total)}%`, ves.length ? `${bs(vesBs)} · tasa promedio ${(vesBs / vesUsd).toLocaleString("es-VE", { maximumFractionDigits: 2 })}` : "Nada en bolívares")}
    </div>
    ${n ? `
    <div class="graficas">
      <div class="caja"><h3>${dias <= 62 ? "Gasto por semana" : "Gasto por mes"}</h3>${columnas(filas, d, h, dias <= 62)}</div>
      <div class="caja"><h3>Por categoría <span class="mute">(toque una para filtrar)</span></h3>${barras(porCat, total, "cat", F.cat)}
        <h3 style="margin-top:16px">A quién se le pagó más</h3>${barras(porA, total, "a", F.a)}</div>
    </div>` : ""}
    <div class="caja tabla-caja">${tabla(filas, total)}</div>`;
}

// Columnas en SVG (sin librerías: la CSP no deja cargar scripts de afuera).
function columnas(filas, d, h, semanal) {
  const grupos = [];
  if (semanal) {
    let ini = d; const dow = (new Date(d + "T12:00:00").getDay() + 6) % 7; ini = sumarDias(d, -dow);   // lunes
    for (let s = ini; s <= h; s = sumarDias(s, 7)) grupos.push({ et: fechaCorta(s), de: s, a: sumarDias(s, 6) });
  } else {
    let y = Number(d.slice(0, 4)), m = Number(d.slice(5, 7));
    const yh = Number(h.slice(0, 4)), mh = Number(h.slice(5, 7));
    while (y < yh || (y === yh && m <= mh)) {
      const k = `${y}-${String(m).padStart(2, "0")}`;
      grupos.push({ et: MESES[m - 1].slice(0, 3) + (m === 1 || !grupos.length ? " " + String(y).slice(2) : ""), de: k + "-01", a: k + "-31" });
      if (++m > 12) { m = 1; y++; }
    }
  }
  const vis = grupos.slice(-24);
  vis.forEach(g => g.v = suma(filas.filter(x => x.fecha >= g.de && x.fecha <= g.a)));
  const W = 640, H = 320, top = 26, bot = 30, max = Math.max(1, ...vis.map(g => g.v));
  const paso = W / vis.length, ancho = Math.min(56, paso * 0.66);
  const lineas = [0.5, 1].map(f => `<line x1="0" x2="${W}" y1="${top + (H - top - bot) * (1 - f)}" y2="${top + (H - top - bot) * (1 - f)}" stroke="#e2e8f0"/>`).join("");
  return `<svg class="col-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gasto por ${semanal ? "semana" : "mes"}">${lineas}
    <line x1="0" x2="${W}" y1="${H - bot}" y2="${H - bot}" stroke="#cbd5e1"/>
    ${vis.map((g, i) => {
      const alto = (H - top - bot) * g.v / max, x = i * paso + (paso - ancho) / 2, y = H - bot - alto;
      return `<g><title>${g.et}: ${usd(g.v)}</title><rect class="b" x="${x}" y="${y}" width="${ancho}" height="${Math.max(alto, g.v ? 2 : 0)}" rx="3"/>
        ${g.v && vis.length <= 14 ? `<text class="val" x="${x + ancho / 2}" y="${y - 6}" text-anchor="middle">${usdCorto(g.v)}</text>` : ""}
        ${vis.length <= 14 || i % 2 === 0 ? `<text x="${x + ancho / 2}" y="${H - 8}" text-anchor="middle">${g.et}</text>` : ""}</g>`;
    }).join("")}</svg>`;
}
function barras(lista, total, campo, activo) {
  if (!lista.length) return '<p class="mute">—</p>';
  const max = Math.max(...lista.map(x => x[1]));
  return `<div class="hbar">${lista.map(([k, v]) => `
    <button class="${activo === k ? "on" : ""}" onclick="filtrar('${campo}', ${esc(JSON.stringify(k === "(sin nombre)" ? "" : k))})" aria-pressed="${activo === k}">
      <span class="n" title="${esc(k)}">${esc(k)}</span><span class="t"><i style="width:${v / max * 100}%"></i></span>
      <span class="m">${usd(v)}<small>${pct(v, total)}%</small></span></button>`).join("")}</div>`;
}
function tabla(filas, total) {
  const k = F.orden, dir = F.dir;
  const orden = filas.slice().sort((a, b) => {
    const x = k === "monto_usd" ? Number(a[k]) : String(a[k] || "").toLowerCase(), y = k === "monto_usd" ? Number(b[k]) : String(b[k] || "").toLowerCase();
    return (x < y ? -1 : x > y ? 1 : 0) * dir || String(b.creado_en || "").localeCompare(String(a.creado_en || ""));
  });
  const ver = F.todas ? orden : orden.slice(0, 100);
  const th = (c, t, cls = "") => `<th class="${cls}" aria-sort="${k === c ? (dir > 0 ? "ascending" : "descending") : "none"}"><button onclick="ordenar('${c}')">${t}${k === c ? (dir > 0 ? " ▲" : " ▼") : ""}</button></th>`;
  if (!filas.length) return '<p class="vacio">No hay gastos con estos filtros.</p>';
  return `<h3>${filas.length} gasto${filas.length > 1 ? "s" : ""}</h3>
    <div class="tabla-env"><table class="datos">
      <thead><tr>${th("fecha", "Fecha")}${th("descripcion", "Descripción")}${th("categoria", "Categoría")}${th("pagado_a", "Pagado a")}
        <th class="der">Monto original</th>${th("monto_usd", "USD", "der")}${th("creado_por", "Anotó")}<th><span class="oculto">Acciones</span></th></tr></thead>
      <tbody>${ver.map(g => `<tr>
        <td style="white-space:nowrap">${fechaCorta(g.fecha)} ${g.fecha.slice(2, 4)}</td>
        <td>${esc(g.descripcion)}${g.enCola ? ' <span class="pend">· sin enviar</span>' : ""}</td>
        <td><span class="etq">${esc(g.categoria)}</span></td>
        <td>${esc(g.pagado_a || "")}</td>
        <td class="der">${g.moneda === "VES" ? `${bs(g.monto)}<br><span class="mute" style="font-size:12px">tasa ${esc(g.tasa)}</span>` : usd(g.monto)}</td>
        <td class="der"><b>${usd(g.monto_usd)}</b></td>
        <td>${esc(nombreDe(g.creado_por))}</td>
        <td>${g.enCola ? "" : `<button class="icono" onclick="borrarGasto('${g.id}')" aria-label="Borrar: ${esc(g.descripcion)}" title="Borrar">${ICO.basura}</button>`}</td>
      </tr>`).join("")}</tbody>
      <tfoot><tr><td colspan="5">Total${F.todas || orden.length <= 100 ? "" : " (de todos, no solo los visibles)"}</td><td class="der">${usd(total)}</td><td colspan="2"></td></tr></tfoot>
    </table></div>
    ${orden.length > 100 && !F.todas ? `<p><button class="btn-lin" onclick="F.todas=true;actualizarRes()">Mostrar los ${orden.length} gastos</button></p>` : ""}`;
}
function bajarCSV() {
  const [d, h] = rango();
  const filas = todosLosGastos().filter(pasaFiltros).filter(g => g.fecha >= d && g.fecha <= h).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const c = v => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`;
  const txt = ["fecha;categoria;descripcion;pagado_a;moneda;monto;tasa;monto_usd;anoto"]
    .concat(filas.map(g => [g.fecha, g.categoria, g.descripcion, g.pagado_a, g.moneda, String(g.monto).replace(".", ","),
      g.tasa ? String(g.tasa).replace(".", ",") : "", String(g.monto_usd).replace(".", ","), nombreDe(g.creado_por)].map(c).join(";"))).join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["\ufeff" + txt], { type: "text/csv;charset=utf-8" }));
  a.download = `gastos-${d}-a-${h}.csv`; a.click();
}

const nombreDe = email => { const u = (email || "").split("@")[0]; const p = PERSONAS.find(x => x.email && x.email.split("@")[0] === u);
  return p ? p.nombre : u === "garciadorisca" ? "Doris" : u === "jorgem617" ? "Jorge" : u; };
function verTasa() {
  const ves = document.querySelector("input[name=gMon]:checked").value === "VES";
  document.getElementById("gTasaCaja").classList.toggle("oculto", !ves);
  const m = numero(document.getElementById("gMonto").value), t = numero(document.getElementById("gTasa").value);
  document.getElementById("gEq").textContent = ves && m && t ? `= ${usd(m / t)}` : "";
}
function moverMes(n) {
  const [a, m] = mesG.split("-").map(Number), d = new Date(a, m - 1 + n, 1);
  mesG = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  pintar();
}
function guardarGasto(ev) {
  ev.preventDefault();
  const moneda = document.querySelector("input[name=gMon]:checked").value;
  const monto = numero(document.getElementById("gMonto").value), tasa = numero(document.getElementById("gTasa").value);
  const msg = document.getElementById("gMsg");
  if (!monto) { msg.innerHTML = '<span class="rojo">Revise el monto: solo números, los centavos con coma.</span>'; return; }
  if (moneda === "VES" && !tasa) { msg.innerHTML = '<span class="rojo">Falta la tasa del día.</span>'; return; }
  if (moneda === "VES") localStorage.setItem("tasa", document.getElementById("gTasa").value);
  const datos = { id: crypto.randomUUID(), fecha: document.getElementById("gFecha").value,
    categoria: document.getElementById("gCat").value, descripcion: document.getElementById("gDesc").value.trim(),
    pagado_a: document.getElementById("gA").value.trim() || null, moneda, monto, tasa: moneda === "VES" ? tasa : null };
  mesG = datos.fecha.slice(0, 7); abierto = null;
  encolar({ tipo: "gasto", datos }); pintar(); scrollTo(0, 0);
}
async function borrarGasto(id) {
  if (!confirm("¿Borrar este gasto? No se puede deshacer.")) return;
  try { await api(`gastos?id=eq.${id}`, { method: "DELETE" }); await cargarGastos(); pintar(); }
  catch (e) { alert(e.rechazo ? "No se pudo borrar." : "No hay señal. Intente cuando tenga internet."); }
}

/* ---------- Pantalla de tareas (todos; cada ayudante ve solo las suyas) ---------- */
function tareas() {
  const hoy = hoyISO(), cola = leerCola().filter(o => o.email === sesion.email);
  const colaMarcas = Object.fromEntries(cola.filter(o => o.tipo === "marcar").map(o => [o.id, o]));
  const nuevas = cola.filter(o => o.tipo === "tarea").map(o => Object.assign({ estado: "pendiente", enCola: true }, o.datos));
  let lista = (TAREAS || []).concat(nuevas).map(t => colaMarcas[t.id]
    ? Object.assign({}, t, { estado: colaMarcas[t.id].hecha ? "hecha" : "pendiente", nota: colaMarcas[t.id].nota || t.nota, enCola: true }) : t);
  if (esAdmin() && filtroT !== "todas") lista = lista.filter(t => t.asignada_a === filtroT);
  const pend = lista.filter(t => t.estado === "pendiente"), hechas = lista.filter(t => t.estado === "hecha");
  const tarjetaT = t => {
    const vencida = t.estado === "pendiente" && t.vence && t.vence < hoy;
    return `
    <div class="item ${vencida ? "vencida" : ""} ${t.estado === "hecha" ? "hecha" : ""}">
      <b>${t.estado === "hecha" ? "✔ " : ""}${esc(t.titulo)}</b>
      ${t.detalle ? `<span>${esc(t.detalle)}</span>` : ""}
      <small class="mute">${esAdmin() ? "Para: " + esc(t.asignada_a) : ""}${t.vence ? `${esAdmin() ? " · " : ""}<span class="${vencida ? "rojo" : ""}">${vencida ? "Venció" : "Para"} el ${fechaCorta(t.vence)}</span>` : ""}</small>
      ${t.aviso_plomo && t.estado === "pendiente" ? '<small class="pend">⚠ Polvo con plomo: mascarilla N95, guantes, no comer allá, lavarse al salir.</small>' : ""}
      ${t.nota ? `<p class="sabemos">📝 ${esc(t.nota)}</p>` : ""}
      ${t.enCola ? '<small class="pend">⏳ Sin enviar todavía</small>' : t.estado === "pendiente" ? `
        <input id="n-${t.id}" class="campo" maxlength="1000" placeholder="¿Algo que contar? (si quiere)">
        <button class="enviar" onclick="marcar('${t.id}', true)">✔ Ya la hice</button>
        ${esAdmin() ? `<div class="acciones">
          <select onchange="reasignar('${t.id}', this.value)">${PERSONAS.map(p => `<option value="${esc(p.nombre)}" ${p.nombre === t.asignada_a ? "selected" : ""}>Para ${esc(p.nombre)}</option>`).join("")}</select>
          <button class="suave" onclick="borrarTarea('${t.id}')">Borrar</button></div>` : ""}`
      : `<small class="mute">Hecha el ${fechaCorta((t.hecha_en || "").slice(0, 10))}</small>
         <button class="suave" onclick="marcar('${t.id}', false)">↩ No está hecha</button>`}
    </div>`;
  };
  return `
    <h1>${esAdmin() ? "✅ Tareas" : "Hola, " + esc(YO.nombre)}</h1>
    ${esAdmin() ? "" : "<p>Estas son sus tareas. Cuando haga una, toque <b>✔ Ya la hice</b>.</p>"}
    ${esAdmin() ? `
      <div class="chips">${["todas"].concat(PERSONAS.map(p => p.nombre)).map(n => `<a href="#" class="txt ${filtroT === n ? "on" : ""}" onclick="filtroT='${esc(n)}';pintar();return false">${n === "todas" ? "Todas" : esc(n)}</a>`).join("")}</div>
      ${abierto === "tarea" ? `
      <form class="caja escribiendo" onsubmit="guardarTarea(event)">
        <b>Nueva tarea</b>
        <label>¿Qué hay que hacer?</label>
        <input id="tTit" class="campo" maxlength="200" required>
        <label>¿Para quién?</label>
        <select id="tPara" class="campo">${PERSONAS.map(p => `<option ${p.nombre === (filtroT === "todas" ? YO.nombre : filtroT) ? "selected" : ""}>${esc(p.nombre)}</option>`).join("")}</select>
        <label>¿Para cuándo? <span class="mute">(si tiene fecha)</span></label>
        <input id="tVence" class="campo" type="date" min="${hoy}">
        <label>Detalle <span class="mute">(si quiere)</span></label>
        <textarea id="tDet" class="campo" maxlength="1000"></textarea>
        <label style="font-weight:400"><input id="tPlomo" type="checkbox"> Es en la planta (mostrar el aviso del plomo)</label>
        <button type="submit" class="enviar">✔ Guardar la tarea</button>
        <button type="button" class="suave" onclick="abierto=null;pintar()">Cancelar</button>
      </form>` : `<button class="enviar" onclick="abierto='tarea';pintar();document.getElementById('tTit').focus()">＋ Nueva tarea</button>`}` : ""}
    ${esAdmin() && filtroT !== "todas" && filtroT !== YO.nombre && pend.length ? `<button class="foto" onclick="tareasPorWhatsApp()">📲 Mandarle a ${esc(filtroT)} sus tareas por WhatsApp</button>` : ""}
    ${avisoCola()}
    ${TAREAS ? "" : "<p>Cargando…</p>"}
    ${TAREAS && !pend.length ? '<p class="ok">✔ No hay nada pendiente.</p>' : ""}
    ${pend.map(tarjetaT).join("")}
    ${hechas.length ? `<details><summary>Hechas (${hechas.length})</summary>${hechas.slice().reverse().map(tarjetaT).join("")}</details>` : ""}
    ${esAdmin() ? "" : `<p class="mute">Entró como ${esc(sesion.email || "")} · <a href="#" onclick="salir();return false">Salir</a></p>`}`;
}
// Doris le avisa a cada quien: arma el texto de sus pendientes y abre WhatsApp para escoger el contacto.
function tareasPorWhatsApp() {
  const pend = (TAREAS || []).filter(t => t.asignada_a === filtroT && t.estado === "pendiente");
  const txt = filtroT + ", estas son sus tareas:\n" + pend.map((t, i) => `${i + 1}. ${t.titulo}`
    + (t.vence ? " (para el " + fechaCorta(t.vence) + ")" : "")
    + (t.detalle ? "\n   " + t.detalle : "")
    + (t.aviso_plomo ? "\n   ⚠ Polvo con plomo: mascarilla N95 y guantes, no comer allá, lavarse al salir." : "")).join("\n");
  location.href = "https://wa.me/?text=" + encodeURIComponent(txt);
}
function marcar(id, hecha) {
  const n = document.getElementById("n-" + id);
  encolar({ tipo: "marcar", id, hecha, nota: n ? n.value.trim() : "" }); pintar();
}
function guardarTarea(ev) {
  ev.preventDefault();
  const datos = { id: crypto.randomUUID(), titulo: document.getElementById("tTit").value.trim(),
    asignada_a: document.getElementById("tPara").value, vence: document.getElementById("tVence").value || null,
    detalle: document.getElementById("tDet").value.trim() || null, aviso_plomo: document.getElementById("tPlomo").checked };
  abierto = null; encolar({ tipo: "tarea", datos }); pintar();
}
async function reasignar(id, nombre) {
  try { await api(`tareas?id=eq.${id}`, { method: "PATCH", body: { asignada_a: nombre } }); await cargarTareas(); }
  catch (e) { alert("No hay señal. Intente cuando tenga internet."); }
  pintar();
}
async function borrarTarea(id) {
  if (!confirm("¿Borrar esta tarea?")) return;
  try { await api(`tareas?id=eq.${id}`, { method: "DELETE" }); await cargarTareas(); pintar(); }
  catch (e) { alert("No hay señal. Intente cuando tenga internet."); }
}


