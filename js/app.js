import { state, sincronizarDesdeSupabase } from "./state.js";
import { initAuth } from "./auth.js";
import { initInventario, pintarInventario, pintarExtra } from "./inventario.js";
import { initNovedades, pintarNovedades } from "./novedades.js";
import { initGraficos, pintarGraficos } from "./graficos.js";
import { initHistorial, pintarHistorial } from "./historial.js";
import { initUsuarios, pintarUsuarios } from "./usuarios.js";
import { initExportarImportar } from "./exportar.js";

function verVista(v) {
  document.querySelectorAll("section").forEach(s => s.hidden = s.id !== v);
  document.querySelectorAll("nav button").forEach(b => b.classList.toggle("activa", b.dataset.vista === v));
}

function refrescarTodo() {
  if (!state.sesionActual) return;
  pintarInventario();
  pintarExtra();
  pintarGraficos();
  pintarNovedades();
  pintarHistorial();
  pintarUsuarios();
}

window.verVista = verVista;
window.refrescarTodo = refrescarTodo;

document.querySelectorAll("nav button").forEach(b => b.onclick = () => verVista(b.dataset.vista));

initInventario();
initNovedades();
initGraficos();
initHistorial();
initUsuarios();
initExportarImportar();
initAuth();

// Sincronizar con Supabase si ya se configuraron las credenciales en js/config.js
sincronizarDesdeSupabase().then(() => {
  if (state.sesionActual) refrescarTodo();
});
