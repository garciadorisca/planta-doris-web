// Arranque: va al final, cuando todo lo demás ya está cargado.
// Scripts clásicos (no módulos): comparten las variables globales y se cargan en orden desde index.html.

leerDireccion();
reintentarTodo();
// Lo guardado en el teléfono se muestra al instante; si hay señal se trae la versión nueva y se repinta.
if (sesion && YO && esAdmin()) Promise.all([cargarPreguntas(), cargarContenido()])
  .then(() => { if (!(seccion === "preguntas" && actual > 0)) pintar(); }).catch(() => {});
if (sesion) procesarCola();
