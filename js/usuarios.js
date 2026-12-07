import { CLAVE_SESION, ICONO_LAPIZ, ICONO_CANECA } from "./config.js";
import { $, el, plano, state, esAdmin, genId, guardar, cambio } from "./state.js";
import { aplicarPermisosUI } from "./auth.js";

let editandoUsuarioObj = null;

function abrirEditarUsuario(u) {
  if (!esAdmin() || !state.modoEdicion) return;
  editandoUsuarioObj = u;
  $("editUsrNombre").value = u.nombre || "";
  $("editUsrCorreo").value = u.correo || "";
  $("modalEditarUsuario").showModal();
}

export function pintarUsuarios() {
  if (!esAdmin()) return;
  $("cuerpoUsuarios").replaceChildren(...state.db.usuarios.map(u => {
    const tr = el("tr");
    const esYo = state.sesionActual && (state.sesionActual.id === u.id || state.sesionActual.correo === u.correo);

    const tdRol = el("td");
    const selRol = el("select");
    selRol.append(new Option("Administrador", "admin"), new Option("Técnico", "tecnico"), new Option("Básico (Solo lectura)", "basico"));
    selRol.value = u.rol;
    selRol.disabled = esYo || !state.modoEdicion;
    selRol.onchange = () => {
      u.rol = selRol.value;
      cambio("USUARIOS", `Cambió rol de ${u.correo} a ${u.rol.toUpperCase()}`);
      guardar(); pintarUsuarios();
    };
    tdRol.append(selRol);

    const tdEst = el("td");
    const activo = u.activo !== false;
    const tag = el("span", activo ? "ACTIVO" : "INACTIVO", "tag");
    tag.style.setProperty("--c", activo ? "#1e7b34" : "#b42318");
    tag.style.setProperty("--f", activo ? "#dcf5e0" : "#fee2e2");
    tdEst.append(tag);

    const tdAcc = el("td"), wrap = el("div", undefined, "acciones-fila");
    if (state.modoEdicion) {
      const btnEdit = el("button", undefined, "btn-mini btn-ico ver-ico");
      btnEdit.type = "button"; btnEdit.innerHTML = ICONO_LAPIZ;
      btnEdit.title = "Editar nombre o correo del usuario";
      btnEdit.onclick = () => abrirEditarUsuario(u);
      wrap.append(btnEdit);

      if (!esYo) {
        const btnEst = el("button", activo ? "Desactivar" : "Activar", "btn-mini");
        btnEst.type = "button";
        btnEst.onclick = () => {
          u.activo = !activo;
          cambio("USUARIOS", `${u.activo ? "Activó" : "Desactivó"} usuario ${u.correo}`);
          guardar(); pintarUsuarios();
        };
        const btnDel = el("button", undefined, "btn-mini btn-ico del-ico");
        btnDel.type = "button"; btnDel.innerHTML = ICONO_CANECA;
        btnDel.title = "Eliminar usuario";
        btnDel.onclick = () => {
          if (!confirm(`¿Eliminar el usuario ${u.correo}?`)) return;
          state.db.usuarios = state.db.usuarios.filter(x => x !== u);
          cambio("USUARIOS", `Eliminó usuario ${u.correo}`);
          guardar(); pintarUsuarios();
        };
        wrap.append(btnEst, btnDel);
      } else {
        wrap.append(el("small", "Sesión actual"));
      }
    } else {
      wrap.append(el("small", "Activa Modo Edición"));
    }
    tdAcc.append(wrap);

    tr.append(el("td", u.nombre), el("td", u.correo), tdRol, tdEst, tdAcc);
    return tr;
  }));
}

export function initUsuarios() {
  $("cancelarEditUsuario").onclick = () => { editandoUsuarioObj = null; $("modalEditarUsuario").close(); };

  $("formEditarUsuario").onsubmit = ev => {
    ev.preventDefault();
    if (!editandoUsuarioObj || !esAdmin() || !state.modoEdicion) return;
    const nuevoNombre = $("editUsrNombre").value.trim();
    const nuevoCorreo = plano($("editUsrCorreo").value);
    if (!nuevoNombre || !nuevoCorreo) return;

    if (state.db.usuarios.some(x => x !== editandoUsuarioObj && plano(x.correo) === nuevoCorreo)) {
      return alert("Ya existe otro usuario registrado con ese correo electrónico.");
    }

    const antNombre = editandoUsuarioObj.nombre;
    const antCorreo = editandoUsuarioObj.correo;
    editandoUsuarioObj.nombre = nuevoNombre;
    editandoUsuarioObj.correo = nuevoCorreo;

    if (state.sesionActual && state.sesionActual.id === editandoUsuarioObj.id) {
      state.sesionActual.nombre = nuevoNombre;
      state.sesionActual.correo = nuevoCorreo;
      try { sessionStorage.setItem(CLAVE_SESION, JSON.stringify(state.sesionActual)); } catch (e) {}
      aplicarPermisosUI();
    }

    cambio("USUARIOS", `Editó usuario: "${antNombre}" (${antCorreo}) → "${nuevoNombre}" (${nuevoCorreo})`);
    guardar();
    editandoUsuarioObj = null;
    $("modalEditarUsuario").close();
    pintarUsuarios();
  };

  $("formCrearUsuario").onsubmit = ev => {
    ev.preventDefault();
    if (!esAdmin() || !state.modoEdicion) return alert("Activa el Modo Edición para crear usuarios.");
    const nombre = $("usrNombre").value.trim();
    const correo = plano($("usrCorreo").value);
    const clave = $("usrClave").value;
    const rol = $("usrRol").value;

    if (state.db.usuarios.some(u => plano(u.correo) === correo)) {
      return alert("Ya existe un usuario registrado con ese correo.");
    }

    state.db.usuarios.push({ id: genId(), nombre, correo, clave, rol, activo: true });
    cambio("USUARIOS", `Creó usuario ${correo} con rol ${rol.toUpperCase()}`);
    guardar();
    $("formCrearUsuario").reset();
    $("usrRol").value = "tecnico";
    pintarUsuarios();
  };
}
