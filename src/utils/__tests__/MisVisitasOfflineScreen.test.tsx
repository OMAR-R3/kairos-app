import { Text } from "react-native";
import { act, create, ReactTestRenderer } from "react-test-renderer";
import MisVisitasScreen from "../../app/mis-visitas";
import { ErrorConexion, VisitasService } from "../../services/VisitasService";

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
jest.mock("../../services/NotificacionesService", () => ({ NotificacionesService: {} }));

it("muestra las visitas disponibles aunque el catálogo de departamentos no tenga conexión", async () => {
  jest.spyOn(VisitasService, "obtenerMisVisitas").mockResolvedValue([{
    id: 123, depto_id: 2, fecha: "2026-11-25", hora_inicio: "09:00:00",
    motivo: "Reunión guardada", estado: "pendiente",
  }]);
  jest.spyOn(VisitasService, "obtenerDepartamentos").mockRejectedValue(new ErrorConexion());

  let pantalla!: ReactTestRenderer;
  try {
    await act(async () => { pantalla = create(<MisVisitasScreen />); });
    const renderizado = getAllText(pantalla);
    expect(renderizado).toContain("Reunión guardada");
    expect(renderizado).not.toContain("No se pudo conectar");
  } finally {
    if (pantalla) act(() => pantalla.unmount());
    jest.restoreAllMocks();
  }
});
