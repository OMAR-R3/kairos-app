// Facade: único punto por el que la app habla con la API de Kairos (Next.js).
// La app nunca habla directo con Supabase.

import * as SecureStore from "expo-secure-store";
import { esListaDeVisitas, HistorialCacheService } from "./HistorialCacheService";
import { NotificacionesService } from "./NotificacionesService";
import { QRCacheService, QRGuardado } from "./QRCacheService";

const API_URL = process.env.EXPO_PUBLIC_API_URL;
const TOKEN_KEY = "kairos_visitante_token";
let generacionSesion = 0;
let cerrandoSesion = false;
let _ultimaConsultaOffline = false;
let registroPush: string | null = null;
let colaPush: Promise<unknown> = Promise.resolve();

// Las escrituras de sesión esperan a las peticiones push en curso. Nunca se
// guarda un JWT en la cola: cada petición lo lee de SecureStore al ejecutarse.
function enColaPush<T>(operacion: () => Promise<T>): Promise<T> {
  const resultado = colaPush.then(operacion);
  colaPush = resultado.catch(() => undefined);
  return resultado;
}

async function limpiarSesionLocal(): Promise<void> {
  const resultados = await Promise.allSettled([
    SecureStore.deleteItemAsync(TOKEN_KEY),
    QRCacheService.limpiar(),
    HistorialCacheService.limpiar(),
  ]);
  if (resultados.some((r) => r.status === "rejected")) {
    throw new Error(
      "No se pudieron eliminar todos los datos de sesión. Intenta cerrar sesión de nuevo.",
    );
  }
}

export class ErrorConexion extends Error {
  constructor() {
    super("No se pudo conectar. Revisa tu conexión e inténtalo de nuevo.");
    this.name = "ErrorConexion";
  }
}

export type DatosRegistro = {
  nombre: string;
  apellido_paterno: string;
  apellido_materno: string | null;
  correo: string;
  telefono: string;
  password: string;
};

export type DatosLogin = {
  correo: string;
  password: string;
};

export type Visitante = {
  id: number;
  nombre: string;
  correo: string;
  dispositivo: string;
};

export type Departamento = {
  id: number;
  nombre: string;
  ubicacion: string;
};

export type DatosVisita = {
  depto_id: number;
  fecha: string; // "YYYY-MM-DD"
  hora_inicio: string; // "HH:mm:ss"
  motivo: string;
};

export type Visita = {
  id: number;
  depto_id?: number; // /api/visits/me no lo manda; el departamento viene en `departamento`
  fecha: string;
  hora_inicio: string;
  motivo: string;
  estado: "pendiente" | "aprobada" | "rechazada" | "cancelada" | "finalizada";
  departamento?: { id: number; nombre: string } | null;
};

export class SesionExpiradaError extends Error {
  constructor(mensaje = "Tu sesión expiró. Vuelve a iniciar sesión.") {
    super(mensaje);
    this.name = "SesionExpiradaError";
  }
}

export type DetalleVisita = Pick<
  Visita,
  "id" | "estado" | "fecha" | "hora_inicio" | "motivo"
> & {
  folio: string;
  departamento: Departamento | null;
};

export class VisitaNoEncontradaError extends Error {
  constructor() {
    super("No se encontró la visita solicitada.");
    this.name = "VisitaNoEncontradaError";
  }
}

export const generarFolio = (id: number) => `KV-${String(id).padStart(6, "0")}`;

export type CodigoQR = {
  visita_id: number;
  folio: string;
  qr: string | null;
  estado_qr: "valido" | "expirado" | "usado";
  vigente_desde: string;
  vigente_hasta: string;
};

export function esIdVisitaValido(id: unknown): id is string {
  return (
    typeof id === "string" &&
    /^[1-9]\d*$/.test(id) &&
    Number.isSafeInteger(Number(id))
  );
}

function leerPayload(token: string): Record<string, unknown> | null {
  try {
    const parte = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const relleno = parte + "=".repeat((4 - (parte.length % 4)) % 4);
    return JSON.parse(atob(relleno));
  } catch {
    return null;
  }
}

// Revisa la fecha de expiración del JWT sin llamar al servidor.
function tokenVigente(token: string): boolean {
  const payload = leerPayload(token);
  return !!payload && (!payload.exp || Number(payload.exp) * 1000 > Date.now());
}

function identidadHistorial(token: string | null): { titular: string; venceEn: number } | null {
  const payload = token ? leerPayload(token) : null;
  // La caché exige un JWT vigente y un identificador del visitante. No guarda el JWT.
  if (!payload || (typeof payload.exp !== "number" && typeof payload.exp !== "string")) return null;
  const venceEn = Number(payload.exp) * 1000;
  if (!Number.isFinite(venceEn) || venceEn <= Date.now()) return null;
  const id = payload.visitante_id ?? payload.sub ?? payload.id;
  if (typeof id === "string" && id.trim()) return { titular: id, venceEn };
  if (typeof id === "number" && Number.isSafeInteger(id) && id > 0) {
    return { titular: String(id), venceEn };
  }
  return null;
}

async function peticionAutenticada(
  ruta: string,
  opciones: {
    method?: "GET" | "POST" | "PATCH" | "DELETE";
    body?: unknown;
    conservarSesion?: boolean;
    signal?: AbortSignal;
    token?: string | null;
  } = {},
): Promise<Response> {
  const generacion = generacionSesion;
  const token = opciones.token !== undefined ? opciones.token : await SecureStore.getItemAsync(TOKEN_KEY);

  let res: Response;
  try {
    res = await fetch(`${API_URL}${ruta}`, {
      method: opciones.method ?? "GET",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: opciones.body ? JSON.stringify(opciones.body) : undefined,
      signal: opciones.signal,
    });
  } catch (error) {
    if (generacion !== generacionSesion) {
      const cancelada = new Error("La sesión de la consulta cambió.");
      cancelada.name = "AbortError";
      throw cancelada;
    }
    if (opciones.signal?.aborted) {
      const cancelada = new Error("La consulta fue cancelada.");
      cancelada.name = "AbortError";
      throw cancelada;
    }
    if (error instanceof Error && error.name === "AbortError") throw error;
    throw new ErrorConexion();
  }

  if (generacion !== generacionSesion && !opciones.conservarSesion) {
    const cancelada = new Error("La sesión de la consulta cambió.");
    cancelada.name = "AbortError";
    throw cancelada;
  }
  if (res.status === 401 && !opciones.conservarSesion) {
    if (generacion === generacionSesion) {
      cerrandoSesion = true;
      generacionSesion += 1;
      QRCacheService.revocar();
      const invalidada = generacionSesion;
      let fallo: unknown;
      try {
        await enColaPush(() => limpiarSesionLocal());
      } catch (error) {
        fallo = error;
      }
      if (invalidada !== generacionSesion) {
        const cancelada = new Error("La sesión de la consulta cambió.");
        cancelada.name = "AbortError";
        throw cancelada;
      }
      if (fallo)
        throw new SesionExpiradaError(
          "Tu sesión expiró. No se pudieron eliminar todos los datos locales. Intenta cerrar sesión de nuevo.",
        );
    }
    throw new SesionExpiradaError();
  }
  return res;
}

async function enviarTokenPush(
  method: "POST" | "DELETE",
  token: string,
  plataforma?: "android" | "ios",
): Promise<void> {
  const controlador = new AbortController();
  const temporizador = setTimeout(() => controlador.abort(), 8000);
  try {
    const res = await peticionAutenticada("/api/visitants/me/push-token", {
      method,
      body: method === "POST" ? { token, plataforma } : { token },
      conservarSesion: true,
      signal: controlador.signal,
    });
    if (!res.ok)
      throw new Error("No se pudo sincronizar el token de notificaciones");
  } finally {
    clearTimeout(temporizador);
  }
}

// Revoca la sesión en el servidor (HU-7). Debe ejecutarse mientras el JWT sigue
// guardado, porque la ruta exige Authorization. No lleva cuerpo.
async function cerrarSesionEnServidor(): Promise<void> {
  const controlador = new AbortController();
  const temporizador = setTimeout(() => controlador.abort(), 8000);
  try {
    const res = await peticionAutenticada("/api/visitants/me/logout", {
      method: "POST",
      conservarSesion: true,
      signal: controlador.signal,
    });
    if (!res.ok) throw new Error("No se pudo cerrar la sesión en el servidor");
  } finally {
    clearTimeout(temporizador);
  }
}

export const VisitasService = {
  async obtenerQR(id: string, signal?: AbortSignal): Promise<CodigoQR> {
    if (!esIdVisitaValido(id))
      throw new Error("El identificador de la visita no es válido.");
    const generacion = generacionSesion;
    const origen = QRCacheService.generacion();
    const res = await peticionAutenticada(
      `/api/visits/me/${encodeURIComponent(id)}/qr`,
      { signal },
    );
    if (res.status === 404) throw new VisitaNoEncontradaError();
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(
        typeof body?.error === "string"
          ? body.error
          : "No se pudo obtener el código QR. Inténtalo de nuevo.",
      );
    }
    const data = body?.data;
    const fechaISO = (value: unknown): value is string =>
      typeof value === "string" &&
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value) &&
      Number.isFinite(Date.parse(value)) &&
      new Date(value).toISOString() ===
      value.replace(/Z$/, value.includes(".") ? "Z" : ".000Z");
    if (
      body?.success !== true ||
      !data ||
      !Number.isSafeInteger(data.visita_id) ||
      data.visita_id !== Number(id) ||
      typeof data.folio !== "string" ||
      !data.folio.trim() ||
      !["valido", "expirado", "usado"].includes(data.estado_qr) ||
      !fechaISO(data.vigente_desde) ||
      !fechaISO(data.vigente_hasta) ||
      Date.parse(data.vigente_desde) >= Date.parse(data.vigente_hasta) ||
      (data.estado_qr === "valido"
        ? typeof data.qr !== "string" || !data.qr.trim()
        : data.qr !== null)
    ) {
      throw new Error(
        "No se pudo mostrar el código QR. Inténtalo de nuevo.",
      );
    }
    const comprobarConsulta = () => {
      if (
        signal?.aborted ||
        generacion !== generacionSesion ||
        cerrandoSesion
      ) {
        const error = new Error("La consulta fue cancelada.");
        error.name = "AbortError";
        throw error;
      }
    };
    comprobarConsulta();
    const qr: CodigoQR = {
      visita_id: data.visita_id,
      folio: data.folio,
      qr: data.qr,
      estado_qr: data.estado_qr,
      vigente_desde: data.vigente_desde,
      vigente_hasta: data.vigente_hasta,
    };
    try {
      if (qr.estado_qr === "valido") await QRCacheService.guardar(qr, origen);
      else await QRCacheService.eliminarVisita(id, origen);
    } catch {
      // Una falla de persistencia no impide consultar el QR online.
    }
    comprobarConsulta();
    return qr;
  },

  async obtenerQRGuardado(id?: string): Promise<QRGuardado | null> {
    const generacion = generacionSesion;
    const origen = QRCacheService.generacion();
    try {
      if (cerrandoSesion || (id !== undefined && !esIdVisitaValido(id)))
        return null;
      const token = await SecureStore.getItemAsync(TOKEN_KEY);
      if (!token || !tokenVigente(token)) return null;
      const qr = await QRCacheService.leer(origen, id);
      return generacion === generacionSesion && !cerrandoSesion ? qr : null;
    } catch {
      return null;
    }
  },

  async registrarVisitante(datos: DatosRegistro): Promise<void> {
    const res = await fetch(`${API_URL}/api/auth/visitante-registro`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(datos),
    }).catch(() => { throw new ErrorConexion(); });

    if (res.status === 409)
      throw new Error("Ya existe una cuenta con ese correo. Inicia sesión con esa cuenta.");
    if (res.status === 429)
      throw new Error("Demasiados intentos. Inténtalo más tarde.");
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body?.error ?? "No se pudo crear la cuenta. Inténtalo de nuevo.");
    }
  },

  async login(datos: DatosLogin): Promise<Visitante> {
    const res = await fetch(`${API_URL}/api/auth/visitante-login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(datos),
    }).catch(() => { throw new ErrorConexion(); });

    if (res.status === 401) throw new Error("El correo o la contraseña son incorrectos.");
    if (res.status === 429)
      throw new Error("Demasiados intentos. Inténtalo más tarde.");
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body?.error ?? "No se pudo iniciar sesión. Inténtalo de nuevo.");
    }

    const { token, visitante } = await res.json().catch(() => {
      throw new Error("No se pudo iniciar sesión. Inténtalo de nuevo.");
    });
    generacionSesion += 1;
    cerrandoSesion = true;
    QRCacheService.revocar();
    await enColaPush(async () => {
      await limpiarSesionLocal();
      await SecureStore.setItemAsync(TOKEN_KEY, token);
      QRCacheService.habilitar();
      registroPush = null;
      cerrandoSesion = false;
    });
    return visitante;
  },

  async obtenerDepartamentos(): Promise<Departamento[]> {
    const mensaje = "No se pudieron cargar los departamentos.";
    const res = await peticionAutenticada("/api/department");

    const body = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(body?.error ?? mensaje);
    }

    const departamentos = body?.data ?? body;
    if (!Array.isArray(departamentos)) throw new Error(mensaje);
    return departamentos;
  },

  async agendarVisita(
    datos: DatosVisita,
  ): Promise<{ visita: Visita; folio: string }> {
    // visitante_id no se manda, el backend lo toma del token
    const res = await peticionAutenticada("/api/visits/me", {
      method: "POST",
      body: datos,
    });

    if (res.status === 409)
      throw new Error("Ya tienes una visita registrada con esos datos. Revisa Mis visitas.");
    if (res.status === 429)
      throw new Error("Demasiados intentos. Inténtalo más tarde.");
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body?.error ?? "No se pudo enviar la solicitud de visita. Inténtalo de nuevo.");
    }

    const body = await res.json().catch(() => {
      throw new Error("No se pudo confirmar el envío. Revisa Mis visitas antes de volver a enviar la solicitud.");
    });
    const visita: Visita = body.data ?? body;
    return { visita, folio: generarFolio(visita.id) };
  },

  async obtenerMisVisitas(): Promise<Visita[]> {
    const generacion = generacionSesion;
    const sesionActiva = () => generacion === generacionSesion && !cerrandoSesion;
    const comprobarSesion = () => {
      if (sesionActiva()) return;
      const error = new Error("La sesión de la consulta cambió.");
      error.name = "AbortError";
      throw error;
    };
    const token = await SecureStore.getItemAsync(TOKEN_KEY);
    comprobarSesion();
    const identidad = identidadHistorial(token);
    const puedeUsarCache = () => sesionActiva() && identidad !== null && identidad.venceEn > Date.now();

    let res: Response;
    try {
      res = await peticionAutenticada("/api/visits/me", { token });
    } catch (error) {
      if (!(error instanceof ErrorConexion) || !identidad || !puedeUsarCache()) throw error;
      const guardadas = await HistorialCacheService.leer(identidad.titular, puedeUsarCache).catch(() => null);
      comprobarSesion();
      if (guardadas !== null && puedeUsarCache()) {
        _ultimaConsultaOffline = true;
        return guardadas;
      }
      throw error;
    }

    const body = await res.json().catch(() => null);
    comprobarSesion();
    if (!res.ok) {
      throw new Error(body?.error ?? "No se pudieron cargar las visitas. Inténtalo de nuevo.");
    }

    const visitas: unknown = body?.data ?? body;
    if (body?.success === false || !esListaDeVisitas(visitas)) {
      throw new Error("No se pudieron cargar las visitas. Inténtalo de nuevo.");
    }

    _ultimaConsultaOffline = false;

    if (identidad) {
      await HistorialCacheService.guardar(visitas, identidad.titular, puedeUsarCache).catch(() => undefined);
    }
    comprobarSesion();
    return visitas;
  },

  async obtenerDetalleVisita(id: string): Promise<DetalleVisita> {
    if (typeof id !== "string" || !/^\d+$/.test(id) || !/[1-9]/.test(id)) {
      throw new Error("El identificador de la visita no es válido.");
    }

    const res = await peticionAutenticada(
      `/api/visits/me/${encodeURIComponent(id)}`,
    );
    if (res.status === 404) throw new VisitaNoEncontradaError();
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(
        body?.error ??
        "No fue posible cargar los detalles de la visita. Inténtalo de nuevo.",
      );
    }

    const body: { success: boolean; data: DetalleVisita | null } | null =
      await res.json().catch(() => null);
    if (!body?.success || !body.data) {
      throw new Error(
        "No fue posible cargar los detalles de la visita. Inténtalo de nuevo.",
      );
    }
    return body.data;
  },

  async cancelarVisita(id: string): Promise<{ id: number; estado: "cancelada" }> {
    if (!esIdVisitaValido(id))
      throw new Error("El identificador de la visita no es válido.");

    const res = await peticionAutenticada(
      `/api/visits/me/${encodeURIComponent(id)}/cancel`,
      { method: "PATCH" },
    );

    const body = await res.json().catch(() => null);
    if (res.status === 404) throw new VisitaNoEncontradaError();
    if (res.status === 429)
      throw new Error("Demasiados intentos. Inténtalo más tarde.");
    if (!res.ok) {
      throw new Error(
        typeof body?.error === "string"
          ? body.error
          : "No se pudo cancelar la visita. Inténtalo de nuevo.",
      );
    }

    const data = body?.data;
    if (
      body?.success !== true ||
      !data ||
      data.id !== Number(id) ||
      data.estado !== "cancelada"
    ) {
      throw new Error("No se pudo confirmar la cancelación. Revisa Mis visitas.");
    }
    return { id: data.id, estado: "cancelada" };
  },

  async logout(): Promise<void> {
    cerrandoSesion = true;
    generacionSesion += 1;
    QRCacheService.revocar();
    await enColaPush(async () => {
      try {
        // 1) Baja el token de push del dispositivo. Mejor esfuerzo.
        try {
          const token = await NotificacionesService.tokenGuardado();
          if (token) await enviarTokenPush("DELETE", token);
        } catch {
          // Push es opcional; no se retiene el JWT para reintentar.
        }
        // 2) Invalida la sesión en el servidor con el JWT aún guardado. Mejor
        //    esfuerzo: sin red o con 401 (ya cerrada o vencida) el cierre local sigue.
        try {
          await cerrarSesionEnServidor();
        } catch {
          // El JWT expira por sí solo si no se pudo revocar.
        }
      } finally {
        // 3) y 4) Siempre se ejecutan: olvida el token de push y borra el JWT.
        registroPush = null;
        try {
          await NotificacionesService.olvidarToken();
        } catch {
          // No debe impedir borrar el JWT.
        }
        await limpiarSesionLocal();
      }
    });
  },

  ultimaConsultaOffline: () => _ultimaConsultaOffline,

  generacionSesionPush: () => generacionSesion,

  async registrarTokenPush(
    token: string,
    plataforma: "android" | "ios",
    generacion: number,
  ): Promise<void> {
    await enColaPush(async () => {
      if (cerrandoSesion || generacion !== generacionSesion) return;
      const jwt = await SecureStore.getItemAsync(TOKEN_KEY);
      if (!jwt || !tokenVigente(jwt) || generacion !== generacionSesion) return;
      if (registroPush === token) return;
      // Se conserva antes del POST para poder limpiar un registro cuya
      // respuesta se perdió por un fallo de conexión.
      await NotificacionesService.guardarToken(token);
      if (cerrandoSesion || generacion !== generacionSesion) return;
      await enviarTokenPush("POST", token, plataforma);
      registroPush = token;
    });
  },

  async eliminarTokenPush(token: string, generacion: number): Promise<void> {
    await enColaPush(async () => {
      if (cerrandoSesion || generacion !== generacionSesion) return;
      if (!(await SecureStore.getItemAsync(TOKEN_KEY))) return;
      await enviarTokenPush("DELETE", token);
      registroPush = null;
      await NotificacionesService.olvidarToken();
    });
  },

  async getToken(): Promise<string | null> {
    return SecureStore.getItemAsync(TOKEN_KEY);
  },
  // true si hay un token guardado y todavía no expira
  async obtenerDatosSesion(): Promise<Record<string, unknown> | null> {
    try {
      const token = await SecureStore.getItemAsync(TOKEN_KEY);
      return token ? leerPayload(token) : null;
    } catch {
      return null;
    }
  },

  async restaurarSesion(): Promise<boolean> {
    const generacion = generacionSesion;
    try {
      const token = await SecureStore.getItemAsync(TOKEN_KEY);
      if (generacion !== generacionSesion) return false;
      if (!token || !tokenVigente(token)) {
        cerrandoSesion = true;
        generacionSesion += 1;
        QRCacheService.revocar();
        await enColaPush(() => limpiarSesionLocal());
        return false;
      }
      if (cerrandoSesion) return false;
      return true;
    } catch {
      return false;
    }
  },
};
