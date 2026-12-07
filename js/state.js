import {
  CLAVE, AREAS, CAMPOS, CAMPOS_FIJOS_EQUIPO, CAMPOS_BLOQUEADOS_ADMIN,
  usaSupabase, sb
} from "./config.js";

export const $ = i => document.getElementById(i);
export function el(t, texto, clase) {
  const e = document.createElement(t);
  if (texto !== undefined) e.textContent = texto;
  if (clase) e.className = clase;
  return e;
}

export const plano = s => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
export const hoy = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
export const ahoraLocal = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); };

export function formatoFechaCorta(isoDate) {
  if (!isoDate || !isoDate.includes("-")) return isoDate || "";
  const [a, m, d] = isoDate.split("-");
  return `${d}/${m}/${a}`;
}
export function formatoFechaHora(iso) {
  if (!iso) return "Sin fecha";
  const [f, h] = iso.split("T");
  const [a, m, d] = f.split("-");
  return `${d}/${m}/${a} ${h || ""}`.trim();
}
export const escHtml = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Estado global compartido entre pestañas
export const state = {
  db: { equipos: [], historial: [], novedades: [], usuarios: [], areas: [], respaldo: null, cambios: false },
  puedeGuardar: true,
  sesionActual: null,
  modoEdicion: false
};

export const esAdmin = () => state.sesionActual?.rol === "admin";
export const esTecnico = () => state.sesionActual?.rol === "tecnico";
export const esBasico = () => state.sesionActual?.rol === "basico";
export const puedeEditarAlgo = () => state.modoEdicion && (esAdmin() || esTecnico());

export function bloqueado(e, k) {
  if (!puedeEditarAlgo()) return true;
  if (esTecnico()) return CAMPOS_FIJOS_EQUIPO.has(k);
  if (esAdmin()) return Boolean(e && CAMPOS_BLOQUEADOS_ADMIN.has(k) && (k === "serial" || !!e[k]));
  return true;
}

export function genId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

export const claveArea = t => plano(t).replace(/\s+/g, " ");
export const todasAreas = () => [...AREAS, ...(state.db.areas || [])];
export const buscarArea = t => todasAreas().find(a => claveArea(a) === claveArea(t));
export const grupoDe = e => e.grupo || "INVENTARIO";
export const nombreGrupo = g => g.charAt(0) + g.slice(1).toLowerCase();
export const inventario = () => state.db.equipos.filter(e => grupoDe(e) === "INVENTARIO");

export function migrar() {
  const db = state.db;
  db.areas = Array.isArray(db.areas) ? db.areas : [];
  db.novedades = Array.isArray(db.novedades) ? db.novedades : [];
  db.novedades.forEach(n => {
    if (!Array.isArray(n.partes)) {
      n.partes = (n.nombreParte || n.numeroParte) ? [{ nombre: n.nombreParte || "", numero: n.numeroParte || "" }] : [];
    }
  });
  db.usuarios = Array.isArray(db.usuarios) ? db.usuarios : [];
  if (!db.usuarios.length) {
    db.usuarios = [
      { id: "u-admin", nombre: "Administrador ORBE", correo: "admin@orbe.com", clave: "123456", rol: "admin", activo: true },
      { id: "u-tec", nombre: "Técnico Soporte", correo: "tecnico@orbe.com", clave: "123456", rol: "tecnico", activo: true },
      { id: "u-bas", nombre: "Consulta Básica", correo: "basico@orbe.com", clave: "123456", rol: "basico", activo: true }
    ];
  }
  db.equipos.forEach(e => {
    e.grupo = grupoDe(e);
    if (e.area) e.area = buscarArea(e.area) || e.area;
  });
}

// Carga inicial desde localStorage y sincronización con Supabase
try {
  const g = localStorage.getItem(CLAVE);
  if (g) state.db = JSON.parse(g);
} catch (e) {
  state.puedeGuardar = false;
}
migrar();

export async function sincronizarDesdeSupabase() {
  if (!usaSupabase || !sb) {
    if ($("badgeSync")) $("badgeSync").textContent = "Modo Local";
    return;
  }
  try {
    if ($("badgeSync")) $("badgeSync").textContent = "Sincronizando...";
    const { data, error } = await sb.from("app_state").select("payload").eq("id", "principal").single();
    if (error && error.code !== "PGRST116") throw error;
    if (data && data.payload) {
      state.db = data.payload;
      migrar();
      localStorage.setItem(CLAVE, JSON.stringify(state.db));
    } else {
      await guardarEnSupabase();
    }
    if ($("badgeSync")) $("badgeSync").textContent = "Nube (Supabase)";
  } catch (err) {
    console.error("Error cargando Supabase:", err);
    if ($("badgeSync")) $("badgeSync").textContent = "Local (Sin conexión)";
  }
}

async function guardarEnSupabase() {
  if (!usaSupabase || !sb) return;
  try {
    await sb.from("app_state").upsert({
      id: "principal",
      payload: state.db,
      updated_at: new Date().toISOString()
    });
    if ($("badgeSync")) $("badgeSync").textContent = "Nube (Supabase)";
  } catch (err) {
    console.error("Error guardando en Supabase:", err);
    if ($("badgeSync")) $("badgeSync").textContent = "Error Sync";
  }
}

export function guardar() {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(state.db));
    state.puedeGuardar = true;
  } catch (e) {
    state.puedeGuardar = false;
  }
  guardarEnSupabase();
}

export function cambio(serial, texto) {
  const autor = state.sesionActual ? `[${state.sesionActual.nombre}] ` : "";
  state.db.historial.unshift({
    id: genId(),
    fecha: new Date().toLocaleString("es-CO"),
    serial,
    texto: `${autor}${texto}`
  });
  state.db.cambios = true;
}

// Helpers de texto de Hardware, Accesorios y Copiado
export function textoDiscoBase(e) {
  if (!e.disco) return "";
  return `${e.disco} ${e.discoUnidad || "GB"}`;
}
export function textoRamCompleto(e) {
  const partes = [];
  if (e.ram) partes.push(`${e.ram} GB`);
  if (Array.isArray(e.hardware)) {
    e.hardware.forEach(h => {
      if (h.startsWith("Adición RAM: ")) partes.push(h.replace("Adición RAM: ", "").trim());
    });
  }
  return partes.length ? partes.join(" / ") : "-";
}
export function textoDiscoCompleto(e) {
  const partes = [];
  if (e.disco) partes.push(`${e.disco} ${e.discoUnidad || "GB"}`);
  if (Array.isArray(e.hardware)) {
    e.hardware.forEach(h => {
      if (h.startsWith("Adición Disco: ")) partes.push(h.replace("Adición Disco: ", "").trim());
    });
  }
  return partes.length ? partes.join(" / ") : "-";
}
export function textoAccesorios(e) {
  if (!Array.isArray(e.accesorios) || !e.accesorios.length) return "Ninguno";
  return e.accesorios.map(a => `${a.nombre} (x${a.cant})`).join(", ");
}
export function textoHardware(e) {
  if (!Array.isArray(e.hardware) || !e.hardware.length) return "Ninguna";
  return e.hardware.join(", ");
}

export function registrarDiferencias(anterior, nuevo) {
  const cambios = [];
  CAMPOS.forEach(([k, etiqueta]) => {
    const vAnt = k === "disco" ? textoDiscoBase(anterior) : (anterior[k] || "").trim();
    const vNue = k === "disco" ? textoDiscoBase(nuevo) : (nuevo[k] || "").trim();
    if (vAnt !== vNue) {
      cambios.push(`Equipo antes tenía ${etiqueta} "${vAnt || "Vacío"}" y se actualizó a "${vNue || "Vacío"}"`);
    }
  });
  const accAnt = textoAccesorios(anterior), accNue = textoAccesorios(nuevo);
  if (accAnt !== accNue) cambios.push(`Accesorios actualizados: antes "${accAnt}" → ahora "${accNue}"`);

  const hwAnt = textoHardware(anterior), hwNue = textoHardware(nuevo);
  if (hwAnt !== hwNue) cambios.push(`Actualización de hardware: antes "${hwAnt}" → ahora "${hwNue}"`);

  return cambios;
}

export async function copiarHtmlYTexto(html, textoPlano, btn) {
  try {
    if (navigator.clipboard && window.ClipboardItem) {
      await navigator.clipboard.write([
        new ClipboardItem({
          "text/html": new Blob([html], { type: "text/html" }),
          "text/plain": new Blob([textoPlano], { type: "text/plain" })
        })
      ]);
    } else {
      await navigator.clipboard.writeText(textoPlano);
    }
  } catch (err) {
    const ta = el("textarea", textoPlano);
    ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.append(ta); ta.select(); document.execCommand("copy"); ta.remove();
  }
  const orig = btn.innerHTML;
  btn.textContent = btn.classList.contains("btn-ico") ? "✓" : "¡Copiado!";
  btn.classList.add("ok");
  setTimeout(() => { btn.innerHTML = orig; btn.classList.remove("ok"); }, 1400);
}

export function copiarFilaHorizontal(valores, btn) {
  const celdasHtml = valores.map(val => `<td style="border:1px solid #cbd2d9;padding:6px 10px;font-family:Segoe UI,sans-serif;font-size:12px">${escHtml(val)}</td>`).join("");
  const html = `<table style="border-collapse:collapse"><tr>${celdasHtml}</tr></table>`;
  const textoPlano = valores.join("\t");
  copiarHtmlYTexto(html, textoPlano, btn);
}
