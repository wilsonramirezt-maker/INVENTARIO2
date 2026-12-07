import { CLAVE_SESION } from "./config.js";
import { $, plano, state, esAdmin, esBasico, puedeEditarAlgo } from "./state.js";

export function aplicarPermisosUI() {
  if (!state.sesionActual) return;
  if (esBasico()) state.modoEdicion = false;

  $("lblUsuarioActivo").textContent = state.sesionActual.nombre;
  const badge = $("lblRolActivo");
  badge.textContent = state.sesionActual.rol === "admin" ? "ADMIN" : state.sesionActual.rol === "tecnico" ? "TÉCNICO" : "BÁSICO";
  badge.className = "pill-rol " + state.sesionActual.rol;

  const btnModo = $("btnModo");
  if (esBasico()) {
    btnModo.hidden = true;
  } else {
    btnModo.hidden = false;
    btnModo.classList.toggle("edicion", state.modoEdicion);
    btnModo.textContent = state.modoEdicion ? "Modo Edición: ACTIVO" : "Modo Vista (Solo lectura)";
  }

  const puedeCrearEquipos = esAdmin() && state.modoEdicion;
  $("nuevo").hidden = !puedeCrearEquipos;
  $("nuevoExtra").hidden = !puedeCrearEquipos;
  $("importarExtra").hidden = !puedeCrearEquipos;
  $("bloqueImportarCsv").hidden = !puedeCrearEquipos;
  $("restaurar").hidden = !puedeCrearEquipos;
  $("ejemplo").hidden = !puedeCrearEquipos;
  $("vaciar").hidden = !puedeCrearEquipos;

  $("btnNuevaNovedad").hidden = !puedeEditarAlgo();

  const puedeBorrarHist = esAdmin() && state.modoEdicion;
  $("borrarSelHist").hidden = !puedeBorrarHist;
  $("vaciarHist").hidden = !puedeBorrarHist;
  $("thChkHist").hidden = !puedeBorrarHist;
  $("thAccHist").hidden = !puedeBorrarHist;

  $("tabUsuarios").hidden = !esAdmin();
  if (!esAdmin() && !$("usuarios").hidden && window.verVista) {
    window.verVista("inventario");
  }
}

export function iniciarApp() {
  $("pantallaLogin").hidden = true;
  $("appPrincipal").hidden = false;
  aplicarPermisosUI();
  if (window.refrescarTodo) window.refrescarTodo();
}

export function initAuth() {
  $("btnModo").onclick = () => {
    if (esBasico()) return;
    state.modoEdicion = !state.modoEdicion;
    aplicarPermisosUI();
    if (window.refrescarTodo) window.refrescarTodo();
  };

  $("formLogin").onsubmit = ev => {
    ev.preventDefault();
    const correo = plano($("loginCorreo").value);
    const clave = $("loginClave").value;
    const err = $("loginError");
    err.hidden = true;

    const usr = state.db.usuarios.find(u => plano(u.correo) === correo && u.clave === clave);
    if (!usr) {
      err.textContent = "Correo o contraseña incorrectos.";
      err.hidden = false;
      return;
    }
    if (usr.activo === false) {
      err.textContent = "Este usuario se encuentra desactivado. Contacta al administrador.";
      err.hidden = false;
      return;
    }

    state.sesionActual = { id: usr.id, nombre: usr.nombre, correo: usr.correo, rol: usr.rol };
    state.modoEdicion = false;
    try { sessionStorage.setItem(CLAVE_SESION, JSON.stringify(state.sesionActual)); } catch (e) {}
    iniciarApp();
  };

  $("btnCerrarSesion").onclick = () => {
    state.sesionActual = null;
    state.modoEdicion = false;
    try { sessionStorage.removeItem(CLAVE_SESION); } catch (e) {}
    $("appPrincipal").hidden = true;
    $("pantallaLogin").hidden = false;
    $("loginClave").value = "";
  };

  try {
    const sGuardada = sessionStorage.getItem(CLAVE_SESION);
    if (sGuardada) {
      const parsed = JSON.parse(sGuardada);
      const valido = state.db.usuarios.find(u => u.correo === parsed.correo && u.activo !== false);
      if (valido) {
        state.sesionActual = { id: valido.id, nombre: valido.nombre, correo: valido.correo, rol: valido.rol };
        iniciarApp();
      }
    }
  } catch (e) {}
}
