import { Text } from "react-native";
import { act, create, ReactTestRenderer } from "react-test-renderer";
import MisVisitasScreen from "../../app/mis-visitas";
import type { Visita } from "../../services/VisitasService";
import { VisitasService } from "../../services/VisitasService";

function getAllText(renderer: ReactTestRenderer): string {
  return renderer.root.findAllByType(Text).map(t => {
    const c = t.props.children;
    if (typeof c === "string") return c;
    if (Array.isArray(c)) return c.filter((x: unknown) => typeof x === "string").join("");
    return "";
  }).join(" ");
}

const mockRouter = { push: jest.fn(), replace: jest.fn() };
jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
  useFocusEffect: (callback: () => void) => { jest.requireActual<typeof import("react")>("react").useEffect(callback, [callback]); },
}));
jest.mock("../../services/NotificacionesService", () => ({
  NotificacionesService: {},
}));

const visita: Visita = {
  id: 1, depto_id: 2, fecha: "2026-11-25", hora_inicio: "09:00:00",
  motivo: "Reunión", estado: "pendiente",
};

afterEach(() => jest.restoreAllMocks());

it("muestra el aviso offline cuando los datos vienen de la caché", async () => {
  jest.spyOn(VisitasService, "obtenerMisVisitas").mockResolvedValue([visita]);
  jest.spyOn(VisitasService, "obtenerDepartamentos").mockResolvedValue([]);
  jest.spyOn(VisitasService, "ultimaConsultaOffline").mockReturnValue(true);

  let pantalla!: ReactTestRenderer;
  await act(async () => { pantalla = create(<MisVisitasScreen />); });

  const renderizado = getAllText(pantalla);
  expect(renderizado).toContain("Sin conexión");
  expect(renderizado).toContain("mostrando la última actualización");
  expect(renderizado).toContain("Reunión");

  act(() => pantalla.unmount());
});

it("no muestra el aviso offline cuando los datos vienen del servidor", async () => {
  jest.spyOn(VisitasService, "obtenerMisVisitas").mockResolvedValue([visita]);
  jest.spyOn(VisitasService, "obtenerDepartamentos").mockResolvedValue([]);
  jest.spyOn(VisitasService, "ultimaConsultaOffline").mockReturnValue(false);

  let pantalla!: ReactTestRenderer;
  await act(async () => { pantalla = create(<MisVisitasScreen />); });

  const renderizado = getAllText(pantalla);
  expect(renderizado).not.toContain("Sin conexión");
  expect(renderizado).toContain("Reunión");

  act(() => pantalla.unmount());
});

it("sin conexión y sin lista guardada muestra el error amigable, no el aviso", async () => {
  jest.spyOn(VisitasService, "obtenerMisVisitas").mockRejectedValue(
    new (jest.requireActual<typeof import("../../services/VisitasService")>("../../services/VisitasService")).ErrorConexion(),
  );
  jest.spyOn(VisitasService, "obtenerDepartamentos").mockResolvedValue([]);

  let pantalla!: ReactTestRenderer;
  await act(async () => { pantalla = create(<MisVisitasScreen />); });

  const renderizado = getAllText(pantalla);
  expect(renderizado).toContain("No se pudo conectar");
  expect(renderizado).not.toContain("mostrando la última actualización");
  expect(renderizado).toContain("Reintentar");

  act(() => pantalla.unmount());
});
