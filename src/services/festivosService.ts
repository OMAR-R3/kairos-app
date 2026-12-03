import * as SecureStore from "expo-secure-store";
import { esFechaCivil } from "../utils/fechasVisita";

const VIGENCIA_MS = 24 * 60 * 60 * 1000;
const REINTENTO_MS = 5 * 60 * 1000;
const TIMEOUT_MS = 2000;
const TIPOS = ["Public", "Bank", "School", "Authorities", "Optional", "Observance"];
const SIN_FESTIVOS: ReadonlySet<string> = new Set();

type FestivoResumen = { date: string; name: string };
type Cache = { guardadoEn: number; fechas: string[]; nombres?: Record<string, string> };
type Festivo = {
  date: string;
  name: string;
  countryCode: string;
  nationalHoliday: boolean;
  subdivisionCodes: string[] | null;
  holidayTypes: string[];
};

const memoria = new Map<number, Cache>();
const reintentarDesde = new Map<number, number>();
const nombresMemoria = new Map<number, ReadonlyMap<string, string>>();
const consultas = new Map<number, Promise<ReadonlySet<string>>>();

function fechaDelAnio(fecha: unknown, anio: number): fecha is string {
  return typeof fecha === "string" && fecha.startsWith(`${anio}-`) && esFechaCivil(fecha);
}

function esFestivo(item: unknown, anio: number): item is Festivo {
  if (!item || typeof item !== "object") return false;
  const festivo = item as Partial<Festivo>;
  return fechaDelAnio(festivo.date, anio)
    && typeof festivo.name === "string" && festivo.name.trim().length > 0
    && festivo.countryCode === "MX"
    && typeof festivo.nationalHoliday === "boolean"
    && (festivo.subdivisionCodes === null || (
      Array.isArray(festivo.subdivisionCodes)
      && festivo.subdivisionCodes.every(codigo => typeof codigo === "string" && /^MX-[A-Z0-9]+$/.test(codigo))
    ))
    && Array.isArray(festivo.holidayTypes)
    && festivo.holidayTypes.length > 0
    && festivo.holidayTypes.every(tipo => TIPOS.includes(tipo));
}

async function leerCache(clave: string, anio: number): Promise<Cache | undefined> {
  try {
    const raw = await SecureStore.getItemAsync(clave);
    if (!raw) return;
    const cache: Partial<Cache> | null = JSON.parse(raw);
    if (cache && typeof cache.guardadoEn === "number" && Number.isFinite(cache.guardadoEn)
      && Array.isArray(cache.fechas) && cache.fechas.every(fecha => fechaDelAnio(fecha, anio))) {
      const nombres = cache.nombres != null && typeof cache.nombres === "object" && !Array.isArray(cache.nombres)
        ? cache.nombres as Record<string, string> : undefined;
      return { guardadoEn: cache.guardadoEn, fechas: cache.fechas, nombres };
    }
  } catch {
    // Una caché ilegible se trata como ausente.
  }
}

async function consultar(anio: number): Promise<FestivoResumen[]> {
  const controller = new AbortController();
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  try {
    const respuesta = (async () => {
      const res = await fetch(`https://nagerholidays.com/api/v4/Holidays/MX/${anio}`, {
        signal: controller.signal,
      });
      if (!res.ok) throw new Error("Nager.Date no está disponible");
      const datos: unknown = await res.json();
      if (!Array.isArray(datos) || datos.length === 0 || !datos.every(item => esFestivo(item, anio))) {
        throw new Error("Respuesta de festivos inválida");
      }
      return datos
        .filter(({ nationalHoliday, subdivisionCodes, holidayTypes }) =>
          nationalHoliday && !subdivisionCodes?.length && holidayTypes.includes("Public"))
        .map(({ date, name }) => ({ date, name }));
    })();
    const timeout = new Promise<never>((_, reject) => {
      temporizador = setTimeout(() => {
        controller.abort();
        reject(new Error("Tiempo de espera agotado"));
      }, TIMEOUT_MS);
    });
    return await Promise.race([respuesta, timeout]);
  } finally {
    clearTimeout(temporizador);
  }
}

function guardarNombres(anio: number, cache?: Cache) {
  nombresMemoria.set(anio, new Map(Object.entries(cache?.nombres ?? {})));
}

async function cargar(anio: number): Promise<ReadonlySet<string>> {
  const clave = `kairos_festivos_mx_v1_${anio}`;
  const cache = memoria.get(anio) ?? await leerCache(clave, anio);
  if (cache) memoria.set(anio, cache);
  const ahora = Date.now();
  if (cache && ahora >= cache.guardadoEn && ahora - cache.guardadoEn < VIGENCIA_MS) {
    guardarNombres(anio, cache);
    return new Set(cache.fechas);
  }
  if (ahora < (reintentarDesde.get(anio) ?? 0)) {
    guardarNombres(anio, cache);
    return cache ? new Set(cache.fechas) : SIN_FESTIVOS;
  }

  let filtrados: FestivoResumen[];
  try {
    filtrados = await consultar(anio);
  } catch {
    reintentarDesde.set(anio, Date.now() + REINTENTO_MS);
    guardarNombres(anio, cache);
    return cache ? new Set(cache.fechas) : SIN_FESTIVOS;
  }

  reintentarDesde.delete(anio);
  const fechas = [...new Set(filtrados.map(({ date }) => date))];
  const nombres: Record<string, string> = {};
  for (const { date, name } of filtrados) nombres[date] = name;
  nombresMemoria.set(anio, new Map(Object.entries(nombres)));
  const nuevaCache: Cache = { guardadoEn: Date.now(), fechas, nombres };
  memoria.set(anio, nuevaCache);
  try {
    await SecureStore.setItemAsync(clave, JSON.stringify(nuevaCache));
  } catch {
    // Los datos confirmados siguen disponibles en memoria.
  }
  return new Set(nuevaCache.fechas);
}

export function obtenerFestivos(anio: number): Promise<ReadonlySet<string>> {
  const pendiente = consultas.get(anio);
  if (pendiente) return pendiente;

  const consulta = cargar(anio).finally(() => consultas.delete(anio));
  consultas.set(anio, consulta);
  return consulta;
}

export async function obtenerFestivosDetalle(anio: number): Promise<ReadonlyMap<string, string>> {
  await obtenerFestivos(anio);
  return nombresMemoria.get(anio) ?? new Map();
}
