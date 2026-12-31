// Estado, guardado en el teléfono, sesión, fotos, envío y grabación.
// Scripts clásicos (no módulos): comparten las variables globales y se cargan en orden desde index.html.
// Las preguntas NO van en la página: se bajan del balde privado (fotos/preguntas.json) después de entrar.
let PREGUNTAS = JSON.parse(localStorage.getItem("preguntas") || "null");
const app = document.getElementById("app");
// 0 = inicio, 1..N preguntas, N+1 = fin. Con #3 al final de la dirección abre la pregunta 3.
// Pantallas por la dirección (#inicio, #preguntas/3, #plano, #avances/quimica): el botón «atrás» del teléfono funciona.
// actual: 0 = cómo contestar, 1..N preguntas, N+1 = fin.
let seccion = "inicio", area = null, CONTENIDO = JSON.parse(localStorage.getItem("contenido") || "null");
let actual = Number(localStorage.getItem("pregunta") || 0);
let grabador = null, trozos = [], inicioGrab = 0, reloj = null, borrador = null, enviarAlParar = false;
// Quién entró (tabla personas): admin = Doris y Jorge, ayudante = Lucho y Diana (solo ven sus tareas).
let YO = JSON.parse(localStorage.getItem("yo") || "null"), PERSONAS = JSON.parse(localStorage.getItem("personas") || "[]");
let GASTOS = JSON.parse(localStorage.getItem("gastos") || "null"), TAREAS = JSON.parse(localStorage.getItem("tareas") || "null");
let mesG = new Date().toISOString().slice(0, 7), filtroT = "todas", abierto = null;

/* ---------- Guardado en el teléfono (IndexedDB): nada se pierde si se va la señal ---------- */
const bd = new Promise((ok, mal) => {
  const r = indexedDB.open("doris", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("resp", { keyPath: "id", autoIncrement: true });
  r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error);
});
async function tx(modo, fn) {
  const db = await bd;
  return new Promise((ok, mal) => {
    const t = db.transaction("resp", modo); const s = t.objectStore("resp");
    const r = fn(s); t.oncomplete = () => ok(r && r.result); t.onerror = () => mal(t.error);
  });
}
const todas = () => tx("readonly", s => s.getAll());
const guardar = (r) => tx("readwrite", s => s.put(r));
const borrar = (id) => tx("readwrite", s => s.delete(id));

/* ---------- Por qué falló: no decir «sin señal» cuando lo dañado es la página ---------- */
// Prueba primero esta misma página (Netlify) y después el servidor de los datos (Supabase).
const FALLAS = {
  internet: { corto: "sin internet", largo: "No hay internet. Intente cuando tenga señal." },
  pagina: { corto: "la página está dañada, no es su teléfono", largo: "La página está dañada en este momento. No es su teléfono. Avísele a Jorge." },
  otra: { corto: "falló el envío", largo: "No se pudo esta vez. Intente de nuevo." } };
async function responde(url, opciones = {}) {
  const corte = new AbortController(), t = setTimeout(() => corte.abort(), 10000);
  try { return (await fetch(url, { ...opciones, cache: "no-store", signal: corte.signal })).ok; }
  catch (e) { return false; } finally { clearTimeout(t); }
}
let revisando = null;   // varias fotos fallan a la vez: se revisa una sola vez
function porQue() {
  return revisando = revisando || (async () => {
    if (!navigator.onLine || !await responde("estilos.css")) return FALLAS.internet;
    return await responde(`${SUPA.url}/auth/v1/health`, { headers: { apikey: SUPA.anon } }) ? FALLAS.otra : FALLAS.pagina;
  })().finally(() => { revisando = null; });
}

/* ---------- Sesión de Doris (Supabase Auth). Se pide la contraseña una vez; el teléfono la recuerda. ---------- */
let sesion = JSON.parse(localStorage.getItem("sesion") || "null"), renovando = null;
async function pedirToken(tipo, cuerpo) {
  const res = await fetch(`${SUPA.url}/auth/v1/token?grant_type=${tipo}`, { method: "POST",
    headers: { apikey: SUPA.anon, "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
  if (!res.ok) { const e = new Error(res.status); e.rechazo = res.status >= 400 && res.status < 500; throw e; }
  const d = await res.json();
  sesion = { access: d.access_token, refresh: d.refresh_token, vence: Date.now() + d.expires_in * 1000,
             email: (d.user && d.user.email) || (sesion && sesion.email) || "" };
  localStorage.setItem("sesion", JSON.stringify(sesion));
}
async function token() {
  if (!sesion) throw Object.assign(new Error("sin sesión"), { rechazo: true });
  if (Date.now() > sesion.vence - 60000) {
    renovando = renovando || pedirToken("refresh_token", { refresh_token: sesion.refresh }).finally(() => renovando = null);
    try { await renovando; } catch (e) { if (e.rechazo) salir(); throw e; }   // sin señal: se reintenta después
  }
  return sesion.access;
}
function salir() {
  sesion = null; PREGUNTAS = null; CONTENIDO = null; YO = null; PERSONAS = []; GASTOS = null; TAREAS = null;
  ["sesion", "preguntas", "contenido", "yo", "personas", "gastos", "tareas"].forEach(k => localStorage.removeItem(k));
  pintar();
}
async function entrar(ev) {
  ev.preventDefault();
  const m = document.getElementById("msgLogin"); m.innerHTML = "<p>Entrando…</p>";
  const correo = document.getElementById("correo").value.trim().toLowerCase();
  try {
    await pedirToken("password", { email: correo, password: document.getElementById("clave").value });
    localStorage.setItem("correo", correo);
    YO = null; pintar(); reintentarTodo();
  } catch (e) {
    m.innerHTML = e.rechazo ? '<p class="mal">El correo o la contraseña no son. Revíselos y vuelva a intentar.</p>'
                            : `<p class="mal">${(await porQue()).largo}</p>`;
  }
}
async function cargarPreguntas() {
  const res = await fetch(`${SUPA.url}/storage/v1/object/authenticated/${SUPA.bucket}/fotos/preguntas.json`,
    { headers: { apikey: SUPA.anon, Authorization: `Bearer ${await token()}` }, cache: "no-store" });
  if (!res.ok) throw Object.assign(new Error(res.status), { rechazo: res.status >= 400 && res.status < 500 });
  PREGUNTAS = await res.json();
  localStorage.setItem("preguntas", JSON.stringify(PREGUNTAS));
}
function verClave(b) { const i = document.getElementById("clave"); i.type = i.type === "password" ? "text" : "password"; b.textContent = i.type === "password" ? "👁 Ver la contraseña" : "🙈 Ocultar"; }
function login() {
  return `
    <h1>Recuperadora Doris García</h1>
    <p>Escriba su correo y la contraseña que le dio Jorge. Solo se pide una vez en este teléfono.</p>
    <form onsubmit="entrar(event)">
      <label>Correo</label>
      <input id="correo" class="clave" type="email" autocomplete="username" inputmode="email" required
             value="${(localStorage.getItem("correo") || "").replace(/"/g, "")}">
      <label>Contraseña</label>
      <input id="clave" class="clave" type="password" autocomplete="current-password" required>
      <button type="button" class="suave" onclick="verClave(this)">👁 Ver la contraseña</button>
      <button type="submit" class="enviar">Entrar →</button>
    </form>
    <div id="msgLogin"></div>`;
}

/* ---------- Fotos de las preguntas: están en el balde privado, se piden con la sesión ---------- */
const cacheFotos = {};
function fotoUrl(ruta) {
  return cacheFotos[ruta] = cacheFotos[ruta] || (async () => {
    const res = await fetch(`${SUPA.url}/storage/v1/object/authenticated/${SUPA.bucket}/${ruta}`,
      { headers: { apikey: SUPA.anon, Authorization: `Bearer ${await token()}` } });
    if (!res.ok) throw new Error(res.status);
    return URL.createObjectURL(await res.blob());
  })().catch(e => { delete cacheFotos[ruta]; throw e; });
}

/* ---------- Envío al servidor, con reintento ---------- */
async function enviar(r) {
  r.estado = "enviando"; await guardar(r); pintar();
  try {
    // Lo escrito se sube como .json (el balde ya acepta application/json; no hace falta tocar Supabase).
    const ext = r.tipo === "foto" ? "jpg" : r.tipo === "texto" ? "json" : (r.ct.includes("mp4") ? "m4a" : r.ct.includes("ogg") ? "ogg" : "webm");
    const quien = (sesion.email || "").split("@")[0].replace(/[^a-z0-9]/gi, "") || "x";   // para saber quién grabó
    const ruta = `p${String(r.q).padStart(2, "0")}/${new Date().toISOString().replace(/[:.]/g, "-")}-${r.tipo}-${r.id}-${quien}.${ext}`;
    const res = await fetch(`${SUPA.url}/storage/v1/object/${SUPA.bucket}/${ruta}`, { method: "POST",
      headers: { "Content-Type": r.ct, apikey: SUPA.anon, Authorization: `Bearer ${await token()}`, "x-upsert": "false" }, body: r.blob });
    if (!res.ok) throw new Error(res.status);
    r.estado = "enviado";
  } catch (e) { r.causa = (await porQue()).corto; r.estado = "error"; }
  await guardar(r); pintar();
}
async function reintentarTodo() {
  if (!sesion) return;
  for (const r of await todas()) if (r.estado !== "enviado" && !(borrador && r.id === borrador.id)) await enviar(r);
}
window.addEventListener("online", reintentarTodo);

async function porWhatsApp(r) {
  const etiqueta = r.q === 99 ? "Mensaje para Jorge" : `Pregunta ${r.q}`;
  if (r.tipo === "texto") { location.href = "https://wa.me/?text=" + encodeURIComponent(`${etiqueta}: ${r.texto}`); return; }
  const ext = r.tipo === "foto" ? "jpg" : (r.ct.includes("mp4") ? "m4a" : "webm");
  const f = new File([r.blob], `pregunta-${r.q}-${r.id}.${ext}`, { type: r.ct });
  if (navigator.canShare && navigator.canShare({ files: [f] })) {
    try { await navigator.share({ files: [f], text: etiqueta }); } catch (e) {}
  } else {
    const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = f.name; a.click();
  }
}

/* ---------- Grabación ---------- */
function tipoAudio() {
  for (const t of ["audio/webm;codecs=opus", "audio/mp4", "audio/webm", "audio/ogg"])
    if (window.MediaRecorder && MediaRecorder.isTypeSupported(t)) return t;
  return "";
}
async function empezarGrabacion() {
  let flujo;
  try { flujo = await navigator.mediaDevices.getUserMedia({ audio: true }); }
  catch (e) { alertaMic(); return; }
  const tipo = tipoAudio();
  const q = actual;   // la pregunta se fija al empezar, aunque después cambie de pantalla
  grabador = new MediaRecorder(flujo, tipo ? { mimeType: tipo } : undefined);
  trozos = [];
  grabador.ondataavailable = e => e.data.size && trozos.push(e.data);
  grabador.onstop = async () => {
    flujo.getTracks().forEach(t => t.stop());
    const ct = (grabador.mimeType || tipo || "audio/webm").split(";")[0];
    const r = { q, tipo: "audio", ct, blob: new Blob(trozos, { type: ct }),
                seg: Math.round((Date.now() - inicioGrab) / 1000), estado: "borrador" };
    grabador = null; clearInterval(reloj);
    r.id = await guardar(r);           // queda guardado en el teléfono desde ya
    if (enviarAlParar || q !== actual) { enviarAlParar = false; enviar(r); } else { borrador = r; pintar(); }
  };
  grabador.start(); inicioGrab = Date.now();
  reloj = setInterval(() => { const b = document.getElementById("btnGrabar"); if (b) b.textContent = "⏹  Parar  " + mmss((Date.now() - inicioGrab) / 1000); }, 500);
  pintar();
}
function alertaMic() {
  const d = document.getElementById("avisoMic");
  if (d) d.innerHTML = '<div class="caja aviso">El teléfono no dejó usar el micrófono. Toque el candado de arriba (junto a la dirección), permita el <b>micrófono</b> y vuelva a intentar.</div>';
}
const mmss = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

/* ---------- Fotos: se achican en el teléfono para que suban con poca señal ---------- */
document.getElementById("archivo").addEventListener("change", async (e) => {
  for (const f of e.target.files) {
    const blob = await achicar(f);
    const r = { q: actual, tipo: "foto", ct: "image/jpeg", blob, estado: "nuevo" };
    r.id = await guardar(r); enviar(r);
  }
  e.target.value = "";
});
function achicar(f) {
  return new Promise(ok => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1600 / Math.max(img.width, img.height));
      const c = document.createElement("canvas"); c.width = img.width * k; c.height = img.height * k;
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      c.toBlob(b => ok(b || f), "image/jpeg", 0.8);
    };
    img.onerror = () => ok(f);
    img.src = URL.createObjectURL(f);
  });
}

