// Mapa del proyecto (solo dirección): las siete etapas con sus cifras, decisiones, informes y lo que falta,
// un buscador sobre todo el grafo y las «entradas» (lo que se agrega desde aquí y luego pasa al proyecto).
// Datos: fotos/conocimiento.json del balde (lo arma scripts/grafo.py) y la tabla entradas de crmdoris.
// Scripts clásicos (no módulos): comparten las variables globales y se cargan en orden desde index.html.
let CONOC = null, ENTRADAS = null, mapaEtapa = null, buscaMapa = "", formAbierto = null, sinTablaEntradas = false;
const TIPO_CIFRA = { MEDIDO: "medido", DICHO: "dicho", "LEÍDO": "leido", CALCULADO: "calculado", SUPUESTO: "supuesto", FALTA: "falta" };
const NODO_ICO = { etapa: "🏭", cifra: "🔢", decision: "⚖️", informe: "📄", resumen: "📚", pregunta: "🎤", pieza: "🧱", material: "🧪", problema: "⚠️", prioridad: "⭐" };

async function cargarMapa() {
  if (!CONOC) CONOC = await (await bajarArchivo("conocimiento.json")).json();
  if (!ENTRADAS && !sinTablaEntradas) {
    try { ENTRADAS = await api("entradas?select=*&order=creada.desc&limit=300"); }
    catch (e) { if (e.rechazo) sinTablaEntradas = true; ENTRADAS = null; }
  }
}
function rutaMapa(h) {   // #mapa, #mapa/humo, #mapa/entradas
  const m = h.match(/^mapa(?:\/([\w-]+))?$/);
  if (!m) return false;
  seccion = "mapa"; mapaEtapa = m[1] || null; formAbierto = null;
  return true;
}
async function pantallaMapa() {
  if (!CONOC) {
    app.innerHTML = "<p>Cargando el mapa…</p>";
    try { await cargarMapa(); }
    catch (e) { app.innerHTML = '<h1>Mapa del proyecto</h1><p class="mal">No se pudo cargar el mapa (sin señal o falta publicar conocimiento.json).</p><button class="suave" onclick="pintar()">Intentar otra vez</button>'; return; }
  } else if (!ENTRADAS && !sinTablaEntradas) { cargarMapa().then(() => { if (seccion === "mapa") pintar(); }).catch(() => {}); }
  app.innerHTML = mapaEtapa === "entradas" ? vistaEntradas() : mapaEtapa ? vistaEtapa(mapaEtapa) : vistaMapa();
}

const nodos = () => CONOC.grafo.nodes;
const enlaces = () => CONOC.grafo.links;
const vecinos = (id, rel) => enlaces().filter(l => (l.source === id || l.target === id) && (!rel || l.rel === rel))
  .map(l => l.source === id ? l.target : l.source);
const nodo = id => nodos().find(n => n.id === id);
const entradasDe = ref => (ENTRADAS || []).filter(e => e.ref === ref && e.estado !== "descartado");
const nuevas = () => (ENTRADAS || []).filter(e => e.estado === "nuevo");

function enlaceNodo(n) {
  if (!n) return "";
  const ico = NODO_ICO[n.tipo] || "•";
  if (n.tipo === "etapa") return `<a href="#mapa/${esc(n.id.slice(4))}">${ico} ${esc(n.label)}</a>`;
  if (n.tipo === "informe") return `<a href="#informes/r/${encodeURIComponent(n.ruta)}">${ico} ${esc(n.label)}</a>`;
  if (n.tipo === "decision") return `<a href="#inicio">${ico} ${esc(n.label)}</a>`;
  if (n.tipo === "pregunta") return `<a href="#preguntas/${esc(n.id.slice(4))}">${ico} ${esc(n.label)}</a>`;
  const et = n.etapa ? `<a href="#mapa/${esc(n.etapa)}">${ico} ${esc(n.label)}</a>` : `${ico} ${esc(n.label)}`;
  return n.tipo === "cifra" ? `${et} <small class="mute">${esc(n.valor || "")}</small>` : et;
}

function resultadosMapa() {
  const q = sinTildes(buscaMapa.trim());
  if (q.length < 2) return "";
  const hits = nodos().filter(n => sinTildes(`${n.label} ${n.id} ${n.valor || ""} ${n.que || ""}`).includes(q)).slice(0, 40);
  return hits.length ? `<ul class="mp-res">${hits.map(n => `<li><span class="mp-tipo">${esc(n.tipo)}</span> ${enlaceNodo(n)}</li>`).join("")}</ul>`
                     : '<p class="mute">Nada tiene esas palabras.</p>';
}

function vistaMapa() {
  const C = CONOC, porTipo = {};
  nodos().forEach(n => porTipo[n.tipo] = (porTipo[n.tipo] || 0) + 1);
  const tarjeta = e => {
    const id = "etp:" + e.id, inf = vecinos(id).filter(v => v.startsWith("inf:")).length;
    const medidas = e.cifras.filter(c => (nodo("cif:" + c) || {}).estado === "MEDIDO").length;
    const abiertas = e.decisiones.filter(d => (nodo("dec:" + d) || {}).estado !== "decidida").length;
    const problemas = C.no_cuadra.filter(x => x.etapa === e.id).length;
    return `<a class="mp-etapa" href="#mapa/${esc(e.id)}" style="border-left-color:${esc(e.color || "#888")}">
      <b>${e.n}. ${esc(e.nombre)}</b><small>${esc(e.que || "")}</small>
      <span class="mp-cuentas"><span>${e.cifras.length} cifras · ${medidas} medidas</span><span>${abiertas} decisiones abiertas</span>
      <span>${inf} informes</span><span>${(e.abierto || []).length} sin saber</span>${problemas ? `<span class="mal">${problemas} no cuadran</span>` : ""}</span></a>`;
  };
  return `
    <header class="td-cab"><div><h1>Mapa del proyecto</h1><p>Cada etapa con sus cifras, decisiones, informes y lo que falta.</p></div><span class="fecha">Al ${fechaLarga(C.fecha)}</span></header>
    <input class="clave" style="font-size:18px" type="search" placeholder="Buscar en todo: cifra, informe, material, pieza…" value="${esc(buscaMapa)}"
      oninput="buscaMapa=this.value;document.getElementById('mpRes').innerHTML=resultadosMapa()">
    <div id="mpRes">${resultadosMapa()}</div>
    ${entradasAviso()}
    <h2>Primero esto</h2>
    <ol class="mp-primero">${C.primero.map(p => `<li><b>${esc(p.titulo)}</b> <small class="mute">· <a href="#mapa/${esc(p.etapa)}">${esc(nombreEtapa(p.etapa))}</a> · ${esc(p.quien || "")}</small><br><small>${esc(p.destraba || "")}</small></li>`).join("")}</ol>
    <h2>Las siete etapas</h2>
    <div class="mp-etapas">${C.etapas.map(tarjeta).join("")}</div>
    <p class="mute">${Object.entries(porTipo).map(([t, n]) => `${n} ${t}`).join(" · ")} · ${enlaces().length} enlaces. El grafo completo se ve en la app de Claude (generado/graph.json).</p>`;
}
const nombreEtapa = id => ((CONOC.etapas.find(e => e.id === id)) || {}).nombre || id;

function entradasAviso() {
  if (sinTablaEntradas) return '<div class="caja aviso">Para agregar datos desde aquí falta crear la tabla «entradas» (scripts/doris_web/entradas.sql en el SQL Editor de crmdoris).</div>';
  const n = nuevas().length;
  return `<a class="area" href="#mapa/entradas"><span class="ico">📥</span><span><b>Entradas</b><small>${n ? n + " por revisar" : "Nada por revisar"} · lo que se agrega desde aquí</small></span></a>`;
}

function vistaEtapa(eid) {
  const e = CONOC.etapas.find(x => x.id === eid);
  if (!e) return '<a class="volver" href="#mapa">← Mapa</a><p class="mal">Esa etapa no existe.</p>';
  const id = "etp:" + e.id, vec = vecinos(id);
  const cifras = e.cifras.map(c => nodo("cif:" + c)).filter(Boolean);
  const fila = n => {
    const pend = entradasDe(n.id);
    return `<tr><td>${esc(n.label)}<br><small class="mute">${esc(n.id.slice(4))}</small></td><td><b>${esc(n.valor || "")}</b>
      ${pend.map(x => `<br><small class="mp-pend">${esc(x.valor)} ${esc(x.unidad || "")} · ${esc(x.estado)}</small>`).join("")}</td>
      <td><span class="mp-tc ${TIPO_CIFRA[n.estado] || ""}">${esc(n.estado || "")}</span></td>
      <td>${sinTablaEntradas ? "" : `<button class="suave mp-btn" onclick="abrirForm('${esc(n.id)}')">Anotar medida</button>`}</td></tr>
      ${formAbierto === n.id ? `<tr><td colspan="4">${formMedida(n)}</td></tr>` : ""}`;
  };
  const lista = (pre, titulo) => {
    const xs = vec.filter(v => v.startsWith(pre)).map(nodo).filter(Boolean);
    return xs.length ? `<h2>${titulo} · ${xs.length}</h2><ul class="mp-lista">${xs.map(n => `<li>${enlaceNodo(n)}${n.estado && n.tipo !== "informe" ? ` <small class="mute">· ${esc(n.estado)}</small>` : ""}</li>`).join("")}</ul>` : "";
  };
  const problemas = CONOC.no_cuadra.filter(x => x.etapa === e.id);
  const notas = entradasDe(id);
  return `
    <a class="volver" href="#mapa">← Mapa</a>
    <h1 style="border-left:6px solid ${esc(e.color || "#888")};padding-left:10px">${e.n}. ${esc(e.nombre)}</h1>
    <p>${esc(e.que || "")}</p>
    ${(e.abierto || []).length ? `<h2>Lo que no se sabe · ${e.abierto.length}</h2><ul class="mp-lista">${e.abierto.map(a => `<li>${esc(a)}</li>`).join("")}</ul>` : ""}
    ${problemas.length ? `<h2>No cuadra · ${problemas.length}</h2>${problemas.map(x => `<div class="caja aviso"><b>${esc(x.tema)}</b><br><small><b>Teníamos:</b> ${esc(x.teniamos)}<br><b>Afuera:</b> ${esc(x.afuera)}<br><b>Recomendación:</b> ${esc(x.recomendacion)}<br><b>Se cierra con:</b> ${esc(x.cierra)}</small></div>`).join("")}` : ""}
    ${lista("pri:", "Primero esto")}
    ${lista("dec:", "Decisiones")}
    <h2>Cifras · ${cifras.length}</h2>
    <div class="tabla-env"><table class="datos mp-cifras"><thead><tr><th>Qué</th><th>Valor</th><th>Tipo</th><th></th></tr></thead>
      <tbody>${cifras.map(fila).join("")}</tbody></table></div>
    ${lista("inf:", "Informes")}
    ${lista("mat:", "Materiales")}
    ${lista("pza:", "Equipos en el plano")}
    ${(e.mundo || []).length ? `<h2>Cómo lo hacen otras fundiciones · ${e.mundo.length}</h2><ul class="mp-lista">${e.mundo.map(m => `<li>${esc(m.que)} <small class="mute">· ${esc(m.donde || "")}${m.cifra ? " · " + esc(m.cifra) : ""}${m.url ? ` · <a href="${esc(m.url)}" target="_blank" rel="noopener">fuente</a>` : ""}</small></li>`).join("")}</ul>` : ""}
    ${sinTablaEntradas ? "" : `<h2>Notas de esta etapa${notas.length ? " · " + notas.length : ""}</h2>
      ${notas.map(x => `<p class="mp-nota"><small class="mute">${fechaCorta(x.creada)} · ${esc(x.autor)} · ${esc(x.estado)}</small><br>${esc(x.texto)}</p>`).join("")}
      <form onsubmit="guardarEntrada(event,'nota','${esc(id)}')"><textarea name="texto" rows="3" class="clave" placeholder="Un dato, una duda o algo que se vio en la planta…" required></textarea>
      <button>Guardar nota</button></form>`}
    <a class="volver" href="#mapa">← Mapa</a>`;
}

function abrirForm(id) { formAbierto = formAbierto === id ? null : id; pintar(); }
function formMedida(n) {
  const unidad = (n.valor || "").split(" ").slice(1).join(" ");
  return `<form class="mp-form" onsubmit="guardarEntrada(event,'medida','${esc(n.id)}')">
    <label>Valor medido <input name="valor" inputmode="decimal" required class="clave"></label>
    <label>Unidad <input name="unidad" value="${esc(unidad)}" class="clave"></label>
    <label>Con qué y dónde <input name="como" class="clave" placeholder="termocupla K en la salida del ciclón 3"></label>
    <button>Guardar medida</button> <button type="button" class="suave" onclick="abrirForm(null)">Cancelar</button>
    <p class="mute">Queda «nueva». Al marcarla corroborada en Entradas, <code>python scripts/sincronizar.py</code> la pasa a datos/medidas.csv.</p></form>`;
}
async function guardarEntrada(ev, tipo, ref) {
  ev.preventDefault();
  const f = new FormData(ev.target), b = ev.target.querySelector("button");
  const fila = { id: crypto.randomUUID(), tipo, ref };
  for (const k of ["valor", "unidad", "como", "texto"]) if (f.get(k)) fila[k] = String(f.get(k)).trim();
  b.disabled = true; b.textContent = "Guardando…";
  try {
    await api("entradas", { method: "POST", body: fila });
    ENTRADAS = null; formAbierto = null; await cargarMapa(); pintar();
  } catch (e) {
    b.disabled = false; b.textContent = "Intentar otra vez";
    alert(e.rechazo ? "No se pudo guardar (permiso o tabla). Avísele a Jorge." : "No hay señal. Intente cuando tenga internet.");
  }
}

function vistaEntradas() {
  if (sinTablaEntradas) return `<a class="volver" href="#mapa">← Mapa</a><h1>Entradas</h1>${entradasAviso()}`;
  const xs = ENTRADAS || [];
  const fila = x => {
    const n = nodo(x.ref);
    return `<div class="caja mp-entrada ${esc(x.estado)}"><small class="mute">${fechaCorta(x.creada)} · ${esc(x.autor)} · ${esc(x.tipo)} · ${esc(x.estado)}</small><br>
      ${n ? enlaceNodo(n) : esc(x.ref || "sin nodo")}
      ${x.tipo === "medida" ? `<br><b>${esc(x.valor)} ${esc(x.unidad || "")}</b> <small>${esc(x.como || "")}</small>` : `<p>${esc(x.texto || "")}</p>`}
      ${x.estado === "nuevo" ? `<div><button onclick="revisarEntrada('${x.id}','corroborado')">Es correcto</button> <button class="suave" onclick="revisarEntrada('${x.id}','descartado')">Descartar</button></div>` : ""}</div>`;
  };
  const grupo = (est, titulo) => { const g = xs.filter(x => x.estado === est); return g.length ? `<h2>${titulo} · ${g.length}</h2>${g.map(fila).join("")}` : ""; };
  return `
    <a class="volver" href="#mapa">← Mapa</a>
    <h1>Entradas</h1>
    <p class="mute">Lo que se agrega desde el mapa. Solo entra al proyecto lo marcado «Es correcto», cuando se corre <code>python scripts/sincronizar.py</code> en el PC.</p>
    ${grupo("nuevo", "Por revisar")}${grupo("corroborado", "Correctas, esperan sincronizar")}${grupo("pasado", "Ya en el proyecto")}${grupo("descartado", "Descartadas")}
    ${xs.length ? "" : '<p class="mute">Todavía no hay entradas. Se agregan desde cada etapa del mapa.</p>'}`;
}
async function revisarEntrada(id, estado) {
  try {
    await api(`entradas?id=eq.${id}`, { method: "PATCH", body: { estado, revisada: new Date().toISOString() } });
    ENTRADAS = null; await cargarMapa(); pintar();
  } catch (e) { alert("No se pudo cambiar (sin señal o sin permiso)."); }
}
