// Decisiones, Más, informes completos, hallazgos y fin de las preguntas.
// Scripts clásicos (no módulos): comparten las variables globales y se cargan en orden desde index.html.
/* ---------- Tablero de decisiones (dirección) ---------- */
let DECISIONES = JSON.parse(localStorage.getItem("decisiones") || "null");
const ESTADOS = { decidir: "Para decidir ya", dato: "Falta un dato", estudio: "En estudio", decidida: "Decidida" };
const ORDEN_EST = ["decidir", "dato", "estudio", "decidida"];
function fechaLarga(f) { return f ? `${Number(f.slice(8, 10))} de ${MESES[Number(f.slice(5, 7)) - 1]} de ${f.slice(0, 4)}` : ""; }
function tarjetaDecision(d) {
  return `<article class="dec ${esc(d.estado)}">
    <span class="est">${ESTADOS[d.estado] || esc(d.estado)}</span>
    <h3>${esc(d.titulo)}</h3>
    <p class="preg">${esc(d.pregunta)}</p>
    <div class="rec"><span class="rot">${d.estado === "decidida" ? "Decisión" : "Recomendación"}</span>${esc(d.recomendacion)}</div>
    ${d.falta && d.falta.length ? `<span class="rot">Falta para decidir</span><ul>${d.falta.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
    <div class="pie"><span>Sigue: <b>${esc(d.paso)}</b></span><span>Responde: <b>${esc(d.quien)}</b></span></div>
    <details><summary>Por qué y qué opciones hay</summary>
      <p>${esc(d.por_que)}</p>
      ${(d.opciones || []).map(o => `<div class="op"><b>${esc(o.nombre)}</b><span class="f">A favor: ${esc(o.favor)}</span><br><span class="c">En contra: ${esc(o.contra)}</span></div>`).join("")}
      ${(d.informes || []).map(r => `<a class="inf" href="#informes/r/${esc(r)}">Leer el informe →</a>`).join("")}
    </details>
  </article>`;
}
function tablero(lista) {
  const D = DECISIONES;
  if (!D) return `<h1>Decisiones de la planta</h1><p class="mal">No se pudieron cargar las decisiones (sin señal).</p><button class="suave" onclick="pintar()">Intentar otra vez</button>`;
  const ds = D.decisiones.slice().sort((a, b) => ORDEN_EST.indexOf(a.estado) - ORDEN_EST.indexOf(b.estado));
  const n = e => ds.filter(d => d.estado === e).length;
  const hechas = new Set((lista || []).map(r => r.q));
  const sinResp = PREGUNTAS ? PREGUNTAS.filter(p => !hechas.has(p.n)).length : null;
  const grupo = (e, titulo) => { const g = ds.filter(d => d.estado === e); return g.length ? `<h2>${titulo} · ${g.length}</h2><div class="td-lista">${g.map(tarjetaDecision).join("")}</div>` : ""; };
  return `
    <header class="td-cab"><div><h1>Decisiones de la planta</h1><p>${esc(D.objetivo)}</p></div><span class="fecha">Al ${fechaLarga(D.fecha)}</span></header>
    <div class="td-kpis">
      <div><div class="v">${n("decidir")}</div><div class="et">Para decidir ya</div></div>
      <div><div class="v">${n("dato")}</div><div class="et">Esperan un dato de la planta</div></div>
      <div><div class="v">${n("estudio")}</div><div class="et">En estudio</div></div>
      <div><div class="v">${n("decidida")}</div><div class="et">Decididas</div></div>
    </div>
    ${avisoCola()}
    ${grupo("decidir", "Para decidir ya")}
    ${grupo("dato", "Esperan un dato de la planta")}
    ${grupo("estudio", "En estudio")}
    <h2>Qué falta medir en la planta</h2>
    <table class="td-medir"><thead><tr><th>Qué</th><th>Dónde</th><th>Para qué decisión</th></tr></thead>
      <tbody>${(D.medir || []).map(m => `<tr><td>${esc(m.que)}</td><td>${esc(m.donde)}</td><td>${esc(m.para)}</td></tr>`).join("")}</tbody></table>
    ${grupo("decidida", "Decididas")}
    <h2>Respaldo</h2>
    <div class="td-acc">
      <a href="#plano"><b>Plano de la planta</b><small>Desde arriba y en 3D</small></a>
      <a href="#avances"><b>Hallazgos por tema</b><small>Resumen corto de cada área</small></a>
      <a href="#informes"><b>Informes completos</b><small>Los estudios con sus fuentes</small></a>
      <a href="#preguntas"><b>Preguntas a mi mamá</b><small>${sinResp === null ? "Lo que se le ha pedido medir" : sinResp + " sin contestar"}</small></a>
    </div>`;
}

function seccionDe(id) { return (CONTENIDO || []).find(s => s.id === id); }
const sinContenido = '<p class="mal">No se pudieron cargar los resúmenes (sin señal). Intente más tarde.</p>';

function inicio(lista) {
  const s = seccionDe("inicio"), hoy = hoyISO(), mes = hoy.slice(0, 7);
  const delMes = filasMes(mes);
  const pend = (TAREAS || []).filter(t => t.estado === "pendiente");
  const vencidas = pend.filter(t => t.vence && t.vence < hoy).length;
  const porPersona = PERSONAS.map(p => [p.nombre, pend.filter(t => t.asignada_a === p.nombre).length]).filter(x => x[1]);
  return `
    <h1>${YO.nombre === "Doris" ? "Hola, mamá" : "Hola, " + esc(YO.nombre)}</h1>
    ${PREGUNTAS ? (() => { const hechas = new Set((lista || []).map(r => r.q)); const faltan = PREGUNTAS.filter(p => !hechas.has(p.n)).length;
      return `<a class="area" href="#preguntas"><span class="ico">❓</span><span><b>${faltan ? "Faltan " + faltan + " preguntas por contestar" : "Todas las preguntas contestadas"}</b>
      <small>${faltan ? "Toque aquí para contestarlas" : "Gracias. Toque para repetir alguna"}</small></span></a>`; })() : ""}
    <a class="area" href="#gastos"><span class="ico">💵</span><span><b>Gastos de ${nombreMes(mes)}:${delMes ? usd(suma(delMes)) : "…"}</b>
      <small>${delMes ? delMes.length + (delMes.length === 1 ? " gasto anotado" : " gastos anotados") + " · Toque para anotar otro" : "Cargando…"}</small></span></a>
    <a class="area" href="#tareas"><span class="ico">✅</span><span><b>Tareas pendientes: ${TAREAS ? pend.length : "…"}</b>
      <small>${vencidas ? `<span class="rojo">${vencidas} vencida${vencidas > 1 ? "s" : ""}</span> · ` : ""}${porPersona.map(x => x[0] + " " + x[1]).join(" · ") || (TAREAS ? "Nada pendiente" : "Cargando…")}</small></span></a>
    ${avisoCola()}
    <a class="area" href="#mas"><span class="ico">📚</span><span><b>Plano y avances</b><small>Lo que hemos averiguado de la planta</small></span></a>
    <a class="area" href="#hablar"><span class="ico">🎤</span><span><b>Hablar con Jorge</b><small>Mande un audio, una foto o escriba lo que quiera</small></span></a>
    ${s ? `<div class="texto"><p class="mute">${s.estado || ""}</p>${s.html}</div>` : sinContenido}
    <p class="mute">Entró como ${esc(sesion.email || "")} · <a href="#" onclick="salir();return false">Salir</a></p>`;
}
function mas() {
  if (esDireccion()) return `
    <h1>Más</h1>
    <h2>El proyecto</h2>
    <a class="area" href="#mapa"><span><b>Mapa del proyecto</b><small>Etapas, cifras, informes y lo que falta; buscar y agregar datos</small></span></a>
    <a class="area" href="#mapa/entradas"><span><b>Entradas</b><small>Lo agregado desde el mapa, para revisar</small></span></a>
    <a class="area" href="#avances"><span><b>Hallazgos por tema</b><small>Resumen corto de cada área</small></span></a>
    <h2>Con mi mamá</h2>
    <a class="area" href="#preguntas"><span><b>Preguntas a mi mamá</b><small>Lo que se le pidió medir y lo que ha contestado</small></span></a>
    <a class="area" href="#hablar"><span><b>Mensajes</b><small>Audios, fotos y notas sueltas</small></span></a>
    <h2>Operación (todavía sin uso)</h2>
    <a class="area" href="#gastos"><span><b>Gastos</b><small>Se activa cuando empiece a moverse plata</small></span></a>
    <a class="area" href="#tareas"><span><b>Tareas</b><small>Se activa cuando haya gente a quien asignar</small></span></a>
    <p class="mute">Entró como ${esc(sesion.email || "")} · <a href="#" onclick="salir();return false">Salir</a></p>`;
  return `
    <h1>Más</h1>
    <a class="area" href="#preguntas"><span class="ico">🎤</span><span><b>Preguntas de la planta</b>
      <small>${PREGUNTAS ? PREGUNTAS.length + " preguntas para terminar el plano" : "Para terminar el plano"}</small></span></a>
    <a class="area" href="#plano"><span class="ico">🗺</span><span><b>El plano de la planta</b><small>Desde arriba y en 3D</small></span></a>
    <a class="area" href="#avances"><span class="ico">📚</span><span><b>Lo que hemos averiguado</b><small>Un resumen por tema, sin palabras técnicas</small></span></a>
    <a class="area" href="#informes"><span class="ico">🗂</span><span><b>Informes completos</b><small>Los estudios largos, con palabras técnicas</small></span></a>
    <p class="mute">Entró como ${esc(sesion.email || "")} · <a href="#" onclick="salir();return false">Salir</a></p>`;
}

// Informes completos (lo que antes era tablero.html): se bajan del balde al entrar a esta pantalla.
function listaInformes() {
  const q = buscaInf.trim().toLowerCase();
  let grupo = null, out = "";
  INFORMES.forEach((d, i) => {
    if (q && !(d.titulo + " " + (d.html || "")).toLowerCase().includes(q)) return;
    if (d.grupo !== grupo) { grupo = d.grupo; out += `<h2>${esc(grupo)}</h2>`; }
    out += `<a class="area" href="#informes/${i}"><span class="ico">${d.pagina ? "🧮" : "📄"}</span><span><b>${esc(d.titulo)}</b><small>${esc(d.ruta)}</small></span></a>`;
  });
  return out || '<p class="mute">Ningún informe tiene esas palabras.</p>';
}
function informes() {
  return `
    ${esDireccion() ? "" : '<a class="volver" href="#mas">← Más</a>'}
    <h1>Informes completos</h1>
    <p class="mute">${INFORMES.length} informes. Son los estudios largos; el resumen sencillo de cada tema está en «Lo que hemos averiguado».</p>
    <input class="clave" style="font-size:18px" type="search" placeholder="Buscar una palabra…" value="${esc(buscaInf)}"
      oninput="buscaInf=this.value;document.getElementById('listaInf').innerHTML=listaInformes()">
    <div id="listaInf">${listaInformes()}</div>`;
}
function detalleInforme(i) {
  const d = INFORMES[i];
  if (!d) return '<a class="volver" href="#informes">← Todos los informes</a><p class="mal">Ese informe ya no existe.</p>';
  if (d.pagina) return `
    <a class="volver" href="#informes">← Todos los informes</a>
    <h1>${esc(d.titulo)}</h1>
    <p>Es una página aparte. Para volver aquí, use el botón «atrás» del teléfono.</p>
    <button onclick="abrirPagina('${esc(d.pagina)}', this)">Abrir</button>`;
  return `
    <a class="volver" href="#informes">← Todos los informes</a>
    <p class="mute">${esc(d.grupo)} · ${esc(d.ruta)}</p>
    <div class="texto">${d.html}</div>
    <a class="volver" href="#informes">← Todos los informes</a>`;
}
async function abrirPagina(nombre, boton) {
  boton.disabled = true; boton.textContent = "Abriendo…";
  try {
    const texto = await (await bajarArchivo(nombre)).text();
    location.href = URL.createObjectURL(new Blob([texto], { type: "text/html" }));
  } catch (e) { boton.disabled = false; boton.textContent = "No abrió (sin señal). Tocar para intentar otra vez"; }
}

function avances() {
  if (!CONTENIDO) return "<h1>Lo que hemos averiguado</h1>" + sinContenido;
  return `
    <h1>Lo que hemos averiguado</h1>
    <p>Cada tema lo trabaja un asistente distinto (un «agente»). Toque uno para leerlo.</p>
    ${CONTENIDO.filter(s => s.id !== "inicio").map(s => `
      <a class="area" href="#avances/${s.id}"><span class="ico">${s.icono || "📄"}</span>
        <span><b>${s.titulo}</b><small>${s.estado || ""}</small></span></a>`).join("")}`;
}
function detalleArea(id) {
  const s = seccionDe(id);
  if (!s) return '<a class="volver" href="#avances">← Todos los temas</a>' + sinContenido;
  return `
    <a class="volver" href="#avances">← Todos los temas</a>
    <h1>${s.icono || ""} ${s.titulo}</h1>
    <p class="mute">Quién lo trabaja: ${s.agente || ""}<br>${s.estado || ""}</p>
    <div class="texto">${s.html}</div>
    <a class="volver" href="#avances">← Todos los temas</a>`;
}

function introPreguntas(lista) {
  const hechas = new Set(lista.map(r => r.q));
  const faltan = PREGUNTAS.filter(p => !hechas.has(p.n)).length;
  return `
    <h1>Mamá: ${PREGUNTAS.length} cosas por medir</h1>
    <p class="sabemos">${faltan ? `Faltan ${faltan}.` : "¡Ya están todas contestadas!"} Aquí abajo están todas, cada una con su dibujo. Lea la que va a hacer y toque <b>Contestar</b>. Hágalas con la planta fría.</p>
    <div class="caja aviso"><b>Cuidado: el polvo de la planta tiene plomo</b><ul>
      <li>Mascarilla N95 todo el tiempo, guantes y ropa que se lava aparte.</li>
      <li>No entrar a las bodegas, no barrer, no subirse a techos ni a los tubos. Todo se mide desde el piso.</li>
      <li>No comer ni beber allá. Al salir, lavarse manos y cara.</li>
    </ul></div>
    <p><b>Qué llevar:</b> cinta métrica larga (20 o 30 metros), el teléfono cargado y alguien que ayude.</p>
    ${PREGUNTAS.map(p => `
      <div class="caja pregunta ${hechas.has(p.n) ? "hecha" : ""}">
        <div class="num">Pregunta ${p.n} de ${PREGUNTAS.length}${hechas.has(p.n) ? " · ✔ ya contestada" : ""}</div>
        <h2>${p.titulo}</h2>
        ${p.sabemos ? `<p class="sabemos">${p.sabemos}</p>` : ""}
        <p class="pide">${p.pide}</p>
        <div class="fotos">${p.fotos.map(f => `<img data-foto="${f}" alt="Cargando el dibujo…" onclick="zoom(this.src)">`).join("")}</div>
        <button class="grabar" onclick="ir(${p.n})">${hechas.has(p.n) ? "Ver o repetir esta →" : "🎤 Contestar esta →"}</button>
      </div>`).join("")}
    <details class="caja"><summary><b>Cómo se contesta</b></summary><ul>
      <li>Toque <b>🎤 Grabar respuesta</b>, hable, y toque <b>Parar</b>. Escúchelo y toque <b>✔ Enviar</b>.</li>
      <li>Si prefiere, <b>escriba</b> la respuesta en el cuadro y toque <b>✔ Enviar lo escrito</b>.</li>
      <li>Diga la medida completa: "cuatro metros con treinta", "ochenta centímetros".</li>
      <li>Si algo no se alcanza, dígalo en el audio y pase a la siguiente. No pasa nada.</li>
      <li>Puede parar y seguir otro día: la página recuerda lo que ya contestó.</li>
    </ul></details>`;
}
function fin(lista) {
  lista = lista.filter(r => r.q !== CHARLA);   // la charla libre no cuenta como respuesta a una pregunta
  const malas = lista.filter(r => r.estado !== "enviado").length;
  const faltan = PREGUNTAS.filter(p => !lista.some(r => r.q === p.n)).map(p => p.n);
  return `
    <h1>¡Gracias, mamá!</h1>
    <p>Mandó ${lista.length} respuestas (audios, fotos y escritos).</p>
    ${malas ? `<div class="caja aviso">${malas} todavía no se han enviado. Cuando tenga señal toque aquí:<button class="enviar" onclick="reintentarTodo()">Enviar lo que falta</button></div>` : '<p class="ok">✔ Todo llegó.</p>'}
    ${faltan.length ? `<p>Quedaron sin respuesta: ${faltan.map(n => `<a href="#" onclick="ir(${n});return false">pregunta ${n}</a>`).join(", ")}.</p>` : ""}
    <button class="suave" onclick="ir(0)">Volver a las preguntas</button>`;
}
