import { fechaMexico, sumarDias } from "../fechasVisita";
import { validateVisitaForm } from "../validators";

const mockDisco = new Map<string, string>();
const mockGuardar = jest.fn(async (clave: string, valor: string) => {
  mockDisco.set(clave, valor);
});
jest.mock("expo-secure-store", () => ({
  getItemAsync: async (clave: string) => mockDisco.get(clave) ?? null,
  setItemAsync: (...args: [string, string]) => mockGuardar(...args),
}));

const fetchOriginal = global.fetch;
const peticion = jest.fn();
const clave = "kairos_festivos_mx_v1_2027";
const dia = 24 * 60 * 60 * 1000;
const inicio = new Date("2027-01-01T04:00:00Z");
const registro = (date = "2027-01-01") => ({
  date, name: "Festivo de prueba", countryCode: "MX", nationalHoliday: true,
  subdivisionCodes: null, holidayTypes: ["Public"],
});
const respuesta = (datos: unknown) => ({ ok: true, json: async () => datos });
const formulario = (fecha: string) => ({
  fecha, departamento: "1", horaLlegada: "10:00", motivo: "Visita",
});

type ModuloFestivos = typeof import("../../services/festivosService");
let obtenerFestivos: ModuloFestivos["obtenerFestivos"];
let obtenerFestivosDetalle: ModuloFestivos["obtenerFestivosDetalle"];

beforeEach(() => {
  jest.resetModules();
  jest.useFakeTimers().setSystemTime(inicio);
  mockDisco.clear();
  mockGuardar.mockClear();
  peticion.mockReset().mockResolvedValue(respuesta([registro()]));
  global.fetch = peticion;
  ({ obtenerFestivos, obtenerFestivosDetalle } = jest.requireActual<ModuloFestivos>("../../services/festivosService"));
});

afterEach(() => {
  global.fetch = fetchOriginal;
  jest.useRealTimers();
});

it("permite días hábiles y excluye únicamente festivos públicos nacionales", async () => {
  peticion.mockResolvedValueOnce(respuesta([
    registro(),
    { ...registro("2027-01-04"), nationalHoliday: false, subdivisionCodes: ["MX-CMX"] },
    { ...registro("2027-01-05"), holidayTypes: ["Optional"] },
    { ...registro("2027-01-07"), holidayTypes: ["Bank", "School", "Authorities"] },
  ]));
  const festivos = await obtenerFestivos(2027);
  expect(festivos).toEqual(new Set(["2027-01-01"]));
  for (const fecha of ["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07"]) {
    expect(validateVisitaForm(formulario(fecha), festivos).valid).toBe(true);
  }
  expect(validateVisitaForm(formulario("2027-01-01"), festivos).errors.fecha).toMatch(/festivo nacional/);
  expect(validateVisitaForm(formulario("2027-01-02"), festivos).errors.fecha).toMatch(/lunes a viernes/);
  expect(validateVisitaForm(formulario("2027-01-03"), festivos).errors.fecha).toMatch(/lunes a viernes/);
});

it("persiste y recupera cachés independientes por año tras reiniciar el servicio", async () => {
  peticion.mockResolvedValueOnce(respuesta([registro("2026-12-25")]));
  expect(await obtenerFestivos(2026)).toEqual(new Set(["2026-12-25"]));
  expect(await obtenerFestivos(2027)).toEqual(new Set(["2027-01-01"]));
  expect(mockDisco.get(clave)).toBe(JSON.stringify({ guardadoEn: +inicio, fechas: ["2027-01-01"], nombres: { "2027-01-01": "Festivo de prueba" } }));
  let reiniciado!: ModuloFestivos;
  jest.isolateModules(() => {
    reiniciado = jest.requireActual<ModuloFestivos>("../../services/festivosService");
  });
  expect(await reiniciado.obtenerFestivos(2027)).toEqual(new Set(["2027-01-01"]));
  expect(await reiniciado.obtenerFestivos(2026)).toEqual(new Set(["2026-12-25"]));
  expect(peticion).toHaveBeenCalledTimes(2);
});

it("refresca a las 24 horas y conserva el último dato válido cuando falla la API", async () => {
  await obtenerFestivos(2027);
  jest.setSystemTime(+inicio + dia - 1);
  await obtenerFestivos(2027);
  expect(peticion).toHaveBeenCalledTimes(1);
  jest.setSystemTime(+inicio + dia);
  peticion.mockRejectedValueOnce(new Error("Sin conexión"));
  expect(await obtenerFestivos(2027)).toEqual(new Set(["2027-01-01"]));
  expect(peticion).toHaveBeenCalledTimes(2);
  expect(mockGuardar).toHaveBeenCalledTimes(1);
  jest.setSystemTime(+inicio + dia + 5 * 60 * 1000);
  peticion.mockResolvedValueOnce(respuesta([registro("2027-02-01")]));
  expect(await obtenerFestivos(2027)).toEqual(new Set(["2027-02-01"]));
  expect(mockGuardar).toHaveBeenCalledTimes(2);
});

it("sin caché aplica los días hábiles y evita reintentos inmediatos", async () => {
  peticion.mockRejectedValue(new Error("Sin conexión"));
  const festivos = await obtenerFestivos(2027);
  expect(festivos.size).toBe(0);
  expect(validateVisitaForm(formulario("2027-01-01"), festivos).valid).toBe(true);
  expect(validateVisitaForm(formulario("2027-01-02"), festivos).valid).toBe(false);
  await obtenerFestivos(2027);
  expect(peticion).toHaveBeenCalledTimes(1);
  expect(mockGuardar).not.toHaveBeenCalled();
});

it.each([
  { ok: false },
  respuesta({ error: "respuesta no válida" }),
  respuesta([]),
  respuesta([registro(), registro("2027-02-30")]),
  respuesta([registro("2028-01-01")]),
  respuesta([{ ...registro(), name: "" }]),
  respuesta([{ ...registro(), countryCode: "US" }]),
  respuesta([{ ...registro(), holidayTypes: ["Desconocido"] }]),
  { ok: true, json: async () => { throw new SyntaxError("JSON inválido"); } },
])("conserva la caché persistente ante una respuesta inválida (%#)", async invalida => {
  const anterior = JSON.stringify({ guardadoEn: +inicio - dia, fechas: ["2027-01-01"] });
  mockDisco.set(clave, anterior);
  peticion.mockResolvedValueOnce(invalida);
  expect(await obtenerFestivos(2027)).toEqual(new Set(["2027-01-01"]));
  expect(mockDisco.get(clave)).toBe(anterior);
  expect(mockGuardar).not.toHaveBeenCalled();
});

it("aborta a los dos segundos aun si solo queda pendiente el cuerpo", async () => {
  let recibir!: (datos: unknown) => void;
  peticion.mockResolvedValueOnce({ ok: true, json: () => new Promise(resolve => { recibir = resolve; }) });
  const consulta = obtenerFestivos(2027);
  await jest.advanceTimersByTimeAsync(1999);
  const signal: AbortSignal = peticion.mock.calls[0][1].signal;
  expect(signal.aborted).toBe(false);
  await jest.advanceTimersByTimeAsync(1);
  expect(await consulta).toEqual(new Set());
  expect(signal.aborted).toBe(true);
  recibir([registro()]);
  await jest.advanceTimersByTimeAsync(0);
  expect(mockGuardar).not.toHaveBeenCalled();
});

it("comparte la consulta en curso entre llamadas concurrentes del mismo año", async () => {
  const primera = obtenerFestivos(2027);
  expect(obtenerFestivos(2027)).toBe(primera);
  await expect(primera).resolves.toEqual(new Set(["2027-01-01"]));
  expect(peticion).toHaveBeenCalledTimes(1);
});

it("descarta una caché corrupta y usa los datos en memoria si falla la escritura", async () => {
  mockDisco.set(clave, "{");
  mockGuardar.mockRejectedValueOnce(new Error("Almacenamiento no disponible"));
  expect(await obtenerFestivos(2027)).toEqual(new Set(["2027-01-01"]));
  expect(await obtenerFestivos(2027)).toEqual(new Set(["2027-01-01"]));
  expect(peticion).toHaveBeenCalledTimes(1);
});

it("obtenerFestivosDetalle devuelve nombres de festivos", async () => {
  const detalle = await obtenerFestivosDetalle(2027);
  expect(detalle).toEqual(new Map([["2027-01-01", "Festivo de prueba"]]));
});

it("obtenerFestivosDetalle devuelve mapa vacío si la API falla sin caché", async () => {
  peticion.mockRejectedValue(new Error("Sin conexión"));
  const detalle = await obtenerFestivosDetalle(2027);
  expect(detalle.size).toBe(0);
});

it("cruza de año conforme a la medianoche de Ciudad de México", () => {
  expect(fechaMexico(inicio)).toBe("2026-12-31");
  expect(sumarDias(fechaMexico(inicio), 1)).toBe("2027-01-01");
  jest.setSystemTime(new Date("2027-01-01T06:00:00Z"));
  expect(fechaMexico()).toBe("2027-01-01");
  expect(validateVisitaForm(formulario("2026-12-31")).errors.fecha).toMatch(/hoy/);
});
