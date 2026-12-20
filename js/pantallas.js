// Navegación, enrutado, pintar() y las pantallas de preguntas, charla y plano.
// Scripts clásicos (no módulos): comparten las variables globales y se cargan en orden desde index.html.
/* ---------- Navegación: la dirección (Jorge) ve el tablero de decisiones; Doris, lo de siempre ---------- */
const NAV_ICO = {"inicio": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z\"/></svg>", "gastos": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"2\" y=\"6\" width=\"20\" height=\"13\" rx=\"2\"/><circle cx=\"12\" cy=\"12.5\" r=\"2.5\"/><path d=\"M6 10v5M18 10v5\"/></svg>", "tareas": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"3\"/><path d=\"m8 12 3 3 5-6\"/></svg>", "hablar": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"9\" y=\"2\" width=\"6\" height=\"12\" rx=\"3\"/><path d=\"M5 11a7 7 0 0 0 14 0M12 18v4\"/></svg>", "mas": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M4 5h16M4 12h16M4 19h16\"/></svg>", "plano": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z\"/><path d=\"M9 4v14M15 6v14\"/></svg>", "avances": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z\"/><path d=\"M4 21a2 2 0 0 1 2-2h13v2H6\"/></svg>", "informes": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z\"/><path d=\"M14 3v5h5M9 13h6M9 17h6\"/></svg>", "decisiones": "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"3\" y=\"3\" width=\"7\" height=\"9\" rx=\"1\"/><rect x=\"14\" y=\"3\" width=\"7\" height=\"5\" rx=\"1\"/><rect x=\"14\" y=\"12\" width=\"7\" height=\"9\" rx=\"1\"/><rect x=\"3\" y=\"16\" width=\"7\" height=\"5\" rx=\"1\"/></svg>"};
// Gastos y tareas quedan ocultos para Doris hasta que haya operación (Jorge, 2026-12-19); siguen en Más → Operación para la dirección.
const NAV = { sencilla: [["inicio", "inicio", "Inicio"], ["preguntas", "tareas", "Preguntas"], ["avances", "avances", "Averiguado"], ["plano", "plano", "Plano"], ["mas", "mas", "Más"]],
              direccion: [["inicio", "decisiones", "Decisiones"], ["mapa", "mapa", "Mapa"], ["plano", "plano", "Plano"], ["informes", "informes", "Informes"], ["mas", "mas", "Más"]] };
NAV_ICO.mapa = "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"5\" cy=\"6\" r=\"2.5\"/><circle cx=\"19\" cy=\"6\" r=\"2.5\"/><circle cx=\"12\" cy=\"18\" r=\"2.5\"/><path d=\"M7.5 6h9M6.3 8.2l4.4 7.6M17.7 8.2l-4.4 7.6\"/></svg>";
const esDireccion = () => esAdmin() && YO.nombre !== "Doris";
function pintarNav() {
  const d = esDireccion(), items = NAV[d ? "direccion" : "sencilla"];
  document.body.classList.toggle("dir", d && !document.body.classList.contains("denso"));
  const pestana = items.some(i => i[0] === seccion) ? seccion : "mas";
  document.querySelector("#nav div").innerHTML = items.map(([sec, ic, nombre]) =>
    `<a href="#${sec}" class="${sec === pestana ? "on" : ""}"${sec === pestana ? ' aria-current="page"' : ""}>${NAV_ICO[ic]}${nombre}</a>`).join("");
}

/* ---------- Pantallas ---------- */
function ir(n) { location.hash = "preguntas/" + Math.max(0, Math.min((PREGUNTAS || []).length + 1, n)); }
function leerDireccion() {
  const h = decodeURIComponent(location.hash.slice(1));
  // Nada se pierde al cambiar de pantalla: lo grabado se envía solo.
  if (grabador) { enviarAlParar = true; grabador.stop(); }
  if (borrador) { enviar(borrador); borrador = null; }
  let m;
  if (/^\d+$/.test(h)) { seccion = "preguntas"; actual = Number(h); }            // enlaces viejos: #3
  else if ((m = h.match(/^preguntas\/(\d+)$/))) { seccion = "preguntas"; actual = Number(m[1]); }
  else if ((m = h.match(/^avances\/([\w-]+)$/))) { seccion = "avances"; area = m[1]; }
  else if ((m = h.match(/^informes\/(\d+)$/))) { seccion = "informes"; informe = Number(m[1]); }
  else if ((m = h.match(/^informes\/r\/(.+)$/))) { seccion = "informes"; informe = m[1]; }
  else if (h === "informes") { seccion = "informes"; informe = null; }
  else if (rutaMapa(h)) { /* #mapa, #mapa/<etapa>, #mapa/entradas (js/mapa.js) */ }
  else if (["inicio", "preguntas", "plano", "avances", "gastos", "tareas", "mas", "hablar", "decisiones"].includes(h)) { seccion = h; if (h === "avances") area = null; }
  else seccion = "inicio";
  localStorage.setItem("pregunta", actual);
  abierto = null; pintar(); scrollTo(0, 0); refrescar();
}
window.addEventListener("hashchange", leerDireccion);
let INFORMES = null, informe = null, buscaInf = "";
async function bajarArchivo(nombre) {
  const res = await fetch(`${SUPA.url}/storage/v1/object/authenticated/${SUPA.bucket}/fotos/${nombre}`,
    { headers: { apikey: SUPA.anon, Authorization: `Bearer ${await token()}` }, cache: "no-store" });
  if (!res.ok) throw new Error(res.status);
  return res;
}
async function cargarContenido() {
  const res = await fetch(`${SUPA.url}/storage/v1/object/authenticated/${SUPA.bucket}/fotos/contenido.json`,
    { headers: { apikey: SUPA.anon, Authorization: `Bearer ${await token()}` }, cache: "no-store" });
  if (!res.ok) throw new Error(res.status);
  CONTENIDO = await res.json();
  localStorage.setItem("contenido", JSON.stringify(CONTENIDO));
}

async function pintar() {
  const nav = document.getElementById("nav");
  document.body.classList.remove("denso", "ancho", "dir");
  if (!sesion) { nav.classList.add("oculto"); app.innerHTML = login(); return; }
  if (!YO) {
    nav.classList.add("oculto"); app.innerHTML = "<p>Entrando…</p>";
    try { await cargarYo(); }
    catch (e) {
      app.innerHTML = e.rechazo ? '<p class="mal">Este usuario todavía no está en el equipo. Avísele a Jorge.</p><button class="suave" onclick="salir()">Entrar con otro usuario</button>'
                                : '<p class="mal">No hay señal. Intente cuando tenga internet.</p><button class="suave" onclick="pintar()">Intentar otra vez</button>';
      return;
    }
    refrescar(); procesarCola();
  }
  if (!esAdmin()) { nav.classList.add("oculto"); seccion = "tareas"; app.innerHTML = tareas(); return; }
  nav.classList.remove("oculto");
  const denso = seccion === "gastos" && vistaContable();
  document.body.classList.toggle("denso", denso); document.body.classList.toggle("ancho", denso);
  pintarNav();
  if (seccion === "gastos") { app.innerHTML = gastos(); return; }
  if (seccion === "tareas") { app.innerHTML = tareas(); return; }
  if (seccion === "mas") { app.innerHTML = mas(); return; }
  if (seccion === "mapa") { await pantallaMapa(); return; }   // una sola vista: con la cuenta de Doris se ve todo (Jorge, 2026-12-19)
  if (seccion === "informes") {
    if (!INFORMES) {
      app.innerHTML = "<p>Cargando los informes…</p>";
      try { INFORMES = await (await bajarArchivo("informes.json")).json(); }
      catch (e) { app.innerHTML = '<a class="volver" href="#mas">← Más</a><p class="mal">No se pudieron cargar los informes (sin señal). Intente más tarde.</p>'; return; }
    }
    if (typeof informe === "string") informe = INFORMES.findIndex(d => d.ruta === informe);
    app.innerHTML = informe === null ? informes() : detalleInforme(informe);
    return;
  }
  if (seccion === "hablar") {   // charla libre: no depende de las preguntas ni de los resúmenes
    actual = CHARLA;
    const lista = await todas();
    const mias = lista.filter(r => r.q === CHARLA && !(borrador && r.id === borrador.id)).sort((a, b) => b.id - a.id);
    app.innerHTML = hablar(mias);
    mias.forEach(r => { const a = document.getElementById("a" + r.id); if (a && r.tipo !== "texto") a.src = URL.createObjectURL(r.blob); });
    if (borrador) document.getElementById("prev").src = URL.createObjectURL(borrador.blob);
    return;
  }
  if (seccion === "preguntas" && !PREGUNTAS) {
    app.innerHTML = "<p>Cargando las preguntas…</p>";
    try { await cargarPreguntas(); }
    catch (e) {
      app.innerHTML = e.rechazo ? '<p class="mal">Este usuario no tiene permiso para ver las preguntas.</p>'
                                : '<p class="mal">No hay señal. Intente cuando tenga internet.</p><button class="suave" onclick="pintar()">Intentar otra vez</button>';
      return;
    }
  }
  if (!CONTENIDO && seccion !== "preguntas") {   // los resúmenes no impiden contestar si no cargan
    try { await cargarContenido(); } catch (e) { /* se muestra el aviso en la pantalla */ }
  }
  const lista = await todas();
  if ((seccion === "inicio" && esDireccion()) || seccion === "decisiones") {
    if (!DECISIONES) { try { DECISIONES = await (await bajarArchivo("decisiones.json")).json(); localStorage.setItem("decisiones", JSON.stringify(DECISIONES)); } catch (e) { /* aviso en pantalla */ } }
    else bajarArchivo("decisiones.json").then(r => r.json()).then(d => { const n = JSON.stringify(d); if (n !== JSON.stringify(DECISIONES)) { DECISIONES = d; localStorage.setItem("decisiones", n); if (seccion === "inicio") pintar(); } }).catch(() => {});
    app.innerHTML = tablero(lista); return;
  }
  if (seccion === "inicio") { app.innerHTML = inicio(lista); return; }
  if (seccion === "plano") { app.innerHTML = plano(); cargarPlano(); return; }
  if (seccion === "avances") { app.innerHTML = area ? detalleArea(area) : avances(); return; }
  actual = Math.max(0, Math.min(PREGUNTAS.length + 1, actual));
  if (actual === 0) {
    app.innerHTML = introPreguntas(lista);
    app.querySelectorAll("img[data-foto]").forEach(im => fotoUrl(im.dataset.foto)
      .then(u => im.src = u).catch(() => im.alt = "La foto no cargó (sin señal). Vuelva a abrir esta pantalla."));
    return;
  }
  if (actual > PREGUNTAS.length) { app.innerHTML = fin(lista); return; }
  const p = PREGUNTAS[actual - 1];
  const mias = lista.filter(r => r.q === p.n && !(borrador && r.id === borrador.id));
  const hechas = new Set(lista.map(r => r.q));
  // Solo se recorren las que faltan (las «contestada» de datos/preguntas.json no salen).
  const vis = PREGUNTAS.filter(x => !x.contestada || x.n === p.n), pos = vis.findIndex(x => x.n === p.n);
  const ant = pos > 0 ? vis[pos - 1].n : 0, sig = pos < vis.length - 1 ? vis[pos + 1].n : PREGUNTAS.length + 1;
  app.innerHTML = `
    <a class="volver" href="#preguntas">← Todas las que faltan</a>
    <div class="chips">${vis.map((x, i) => `<a href="#preguntas/${x.n}" class="${x.n === p.n ? "on" : hechas.has(x.n) ? "hecha" : ""}">${hechas.has(x.n) && x.n !== p.n ? "✔" : i + 1}</a>`).join("")}</div>
    <div class="num">${pos + 1} de ${vis.length}</div>
    <h2>${p.titulo}</h2>
    ${p.sabemos ? `<p class="sabemos">${p.sabemos}</p>` : ""}
    ${textoPide(p.pide)}
    <div class="fotos">${p.fotos.map(f => `<img data-foto="${f}" alt="Cargando la foto…" onclick="zoom(this.src)">`).join("")}</div>
    ${p.fotos.length ? '<p class="sabemos">Toque la foto para verla grande.</p>' : ""}
    <div id="avisoMic"></div>
    ${controles(p)}
    ${mias.length ? "<h3>Lo que ya mandó</h3>" + mias.map(tarjeta).join("") : ""}
    <div class="fila" style="margin-top:18px">
      <button class="suave" onclick="ir(${ant})">← Anterior</button>
      <button class="suave" onclick="ir(${sig})">${pos === vis.length - 1 ? "Terminar ✔" : "Siguiente →"}</button>
    </div>`;
  mias.forEach(r => { const a = document.getElementById("a" + r.id); if (a && r.tipo !== "texto") a.src = URL.createObjectURL(r.blob); });
  app.querySelectorAll("img[data-foto]").forEach(im => fotoUrl(im.dataset.foto)
    .then(u => im.src = u).catch(() => im.alt = "La foto no cargó (sin señal). Vuelva a abrir la pregunta."));
  if (borrador) document.getElementById("prev").src = URL.createObjectURL(borrador.blob);
}

// Charla libre con Jorge: es una «pregunta» más (número 99) para reusar grabar, foto, escrito, reintento y subida.
// Queda en la carpeta p99 del balde; bajar_audios.py la pone como «Charla libre».
const CHARLA = 99;
function hablar(mias) {
  const p = { n: CHARLA, pide: "", pideFotos: false, placeholder: "Escriba aquí lo que quiera contarle a Jorge" };
  return `
    <h1>Hablar con Jorge</h1>
    <p class="pide">Cuéntele lo que quiera: grabe un audio, mande una foto o escriba. Jorge lo lee todo.</p>
    <p class="sabemos">No tiene que esperar a que le pregunten. Puede mandar varios, uno detrás de otro.</p>
    <div id="avisoMic"></div>
    ${controles(p)}
    ${mias.length ? "<h3>Lo que ya mandó</h3>" + mias.map(tarjeta).join("") : ""}`;
}

function controles(p) {
  const foto = `<button class="foto" onclick="document.getElementById('archivo').click()">📷  ${p.pideFotos ? "Tomar o escoger fotos" : "Agregar una foto (si quiere)"}</button>`;
  if (grabador) return `<button class="grabando" id="btnGrabar" onclick="grabador.stop()">⏹  Parar  0:00</button>`;
  if (borrador) return `
    <div class="caja"><b>Escuche su audio (${mmss(borrador.seg)}):</b><audio id="prev" controls style="width:100%"></audio>
    <div class="fila"><button class="suave" onclick="repetir()">↺ Repetir</button>
    <button class="enviar" onclick="mandarBorrador()">✔ Enviar</button></div></div>`;
  const audio = p.pide.includes("No hace falta audio") ? "" :
    `<button class="grabar" id="btnGrabar" onclick="empezarGrabacion()">🎤  Grabar respuesta</button>`;
  const escribir = `
    <div class="caja"><label for="txtResp"><b>✍ O escriba la respuesta</b></label>
      <textarea id="txtResp" class="campo escrito" maxlength="2000" placeholder="${esc(p.placeholder || "Ej.: mide 4 metros con 30 de largo")}"
        oninput="escritos[${p.n}]=this.value">${esc(escritos[p.n] || "")}</textarea>
      <button class="enviar" onclick="enviarEscrito(${p.n})">✔ Enviar lo escrito</button></div>`;
  return (p.pideFotos ? foto + audio : audio + foto) + escribir;
}
// Respuesta escrita: queda guardada en el teléfono y se manda como cualquier audio (con reintento sin señal).
const escritos = {};
async function enviarEscrito(q) {
  const texto = (escritos[q] || "").trim();
  if (!texto) { document.getElementById("txtResp").focus(); return; }
  const r = { q, tipo: "texto", ct: "application/json", texto, estado: "nuevo",
              blob: new Blob([JSON.stringify({ pregunta: q, texto, quien: sesion.email, cuando: new Date().toISOString() })], { type: "application/json" }) };
  escritos[q] = ""; r.id = await guardar(r); enviar(r);
}
async function mandarBorrador() { const r = borrador; borrador = null; enviar(r); }
async function repetir() { const r = borrador; borrador = null; await borrar(r.id); pintar(); }

function tarjeta(r) {
  const est = { enviado: '<span class="ok">✔ Enviado</span>', enviando: '<span class="pend">⏳ Enviando…</span>',
                nuevo: '<span class="pend">⏳ Enviando…</span>', borrador: '<span class="pend">⏳ Por enviar</span>', error: '<span class="mal">✖ No se envió (sin señal)</span>' }[r.estado];
  const medio = r.tipo === "foto" ? `<img id="a${r.id}" alt="">` : r.tipo === "texto" ? `<p>${esc(r.texto)}</p>` : `<audio id="a${r.id}" controls></audio>`;
  const extra = r.estado === "error" ? `<div class="fila"><button class="suave" onclick="reenviar(${r.id})">Reintentar</button>
     <button class="enviar" onclick="whats(${r.id})">Mandar por WhatsApp</button></div>` : "";
  return `<div class="resp">${{ foto: "📷 Foto", texto: "✍ Escrito" }[r.tipo] || "🎤 Audio"} · ${est}${medio}${extra}</div>`;
}
async function reenviar(id) { const r = (await todas()).find(x => x.id === id); if (r) enviar(r); }
async function whats(id) { const r = (await todas()).find(x => x.id === id); if (r) porWhatsApp(r); }
function zoom(f) { const z = document.getElementById("zoom"); z.querySelector("img").src = f; z.style.display = "block"; }

/* ---------- Plano: imagen desde arriba y modelos 3D (del balde, con la sesión) ---------- */
function plano() {
  return `
    <h1>El plano de la planta</h1>
    <p>Es el dibujo que estamos armando con las fotos. Todavía es aproximado: con sus respuestas lo vamos corrigiendo.</p>
    ${seccionDe("plano") ? `<details class="caja"><summary><b>¿Para qué sirve el plano?</b> (toque para leer)</summary><div class="texto">${seccionDe("plano").html}</div></details>` : ""}
    <h2>Vista desde arriba</h2>
    <p class="mute">El norte está arriba. Toque la imagen para verla grande.</p>
    <div class="plano" id="planoImg"><p>Cargando…</p></div>
    <h2>La planta en 3D</h2>
    <p class="mute">Muévala con un dedo, acérquela con dos. La línea naranja es el camino del humo.</p>
    <div id="planta3d"><p>Cargando…</p></div>
    <h2>El horno en 3D</h2>
    <p class="mute">Abajo, el cilindro azul es la camisa de agua; arriba, la caja cuadrada con la puerta de carga. Medidas por confirmar.</p>
    <div id="horno3d"><p>Cargando…</p></div>`;
}
let visor = null;
function cargarVisor() {   // el visor 3D (model-viewer, 1 MB) se baja solo cuando se abre el plano
  return visor = visor || new Promise((ok, mal) => {
    const s = document.createElement("script"); s.src = "model-viewer-umd.min.js"; s.onload = ok; s.onerror = mal;
    document.head.appendChild(s);
  });
}
async function cargarPlano() {
  const fallo = '<p class="mal">No cargó. Revise la señal e intente otra vez.</p>';
  fotoUrl("fotos/plano.jpg").then(u => {
    const c = document.getElementById("planoImg");
    if (c) c.innerHTML = `<img src="${u}" alt="Plano desde arriba" onclick="zoom(this.src)">`;
  }).catch(() => { const c = document.getElementById("planoImg"); if (c) c.innerHTML = fallo; });
  for (const [id, ruta, nombre] of [["planta3d", "fotos/planta.glb", "Planta en 3D"], ["horno3d", "fotos/horno.glb", "Horno en 3D"]]) {
    Promise.all([cargarVisor(), fotoUrl(ruta)]).then(([, u]) => {
      const c = document.getElementById(id);
      if (c) c.innerHTML = `<model-viewer src="${u}" alt="${nombre}" camera-controls touch-action="pan-y" shadow-intensity="1" exposure="1" environment-image="neutral" style="background:#1f2937"></model-viewer>`;
    }).catch(() => { const c = document.getElementById(id); if (c) c.innerHTML = fallo; });
  }
}


