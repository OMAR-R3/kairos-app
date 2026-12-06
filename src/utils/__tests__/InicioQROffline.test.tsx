import React from "react";
import { act, create, ReactTestRenderer } from "react-test-renderer";
import { Text, Pressable } from "react-native";
import InicioScreen from "../../app/inicio";
import { VisitasService } from "../../services/VisitasService";

const mockPush = jest.fn();
const mockRouter = { push: mockPush, replace: jest.fn() };
jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
  useFocusEffect: (callback: () => void) => { jest.requireActual<typeof React>("react").useEffect(callback, [callback]); },
}));
jest.mock("../../services/VisitasService", () => ({
  VisitasService: { obtenerQRGuardado: jest.fn(), logout: jest.fn() },
}));
jest.mock("../../hooks/usePermisoNotificaciones", () => ({
  __esModule: true, default: () => ({ mostrarAviso: false, permisoDenegado: false }),
}));
jest.mock("../../components/AvisoNotificaciones", () => () => null);
jest.mock("../../components/BannerPermisoDenegado", () => () => null);

const leer = VisitasService.obtenerQRGuardado as jest.Mock;
let screen: ReactTestRenderer;
const fin = Date.parse("2026-11-07T18:30:00Z");
beforeEach(() => {
  jest.useFakeTimers(); jest.setSystemTime(fin - 1000); jest.clearAllMocks();
  leer.mockReset(); leer.mockResolvedValue(null);
});
afterEach(async () => { if (screen) await act(async () => screen.unmount()); jest.useRealTimers(); });
async function montar() { await act(async () => { screen = create(<InicioScreen />); }); }

function getAllText(renderer: ReactTestRenderer): string {
  return renderer.root.findAllByType(Text).map(t => {
    const c = t.props.children;
    if (typeof c === "string") return c;
    if (Array.isArray(c)) return c.filter((x: unknown) => typeof x === "string").join("");
    return "";
  }).join(" ");
}

it("ofrece acceso directo a la visita guardada sin consultar lista ni detalle", async () => {
  leer.mockResolvedValue({ visita_id: 123, vigente_hasta: new Date(fin).toISOString() });
  await montar();
  const textos = getAllText(screen);
  expect(textos).toContain("Ver último QR guardado");
  const labelNode = screen.root.findAll(n => n.type === Text && n.props.children === "Ver último QR guardado")[0];
  let card = labelNode.parent!;
  while (card && typeof card.props.onPress !== "function") card = card.parent!;
  act(() => card.props.onPress());
  expect(mockPush).toHaveBeenCalledWith({ pathname: "/codigo-qr", params: { id: "123" } });
});

it("oculta el acceso si no existe una copia de la sesión actual", async () => {
  await montar(); expect(getAllText(screen)).not.toContain("Ver último QR guardado");
});

it("retira el acceso al vencer la copia", async () => {
  leer.mockResolvedValueOnce({ visita_id: 123, vigente_hasta: new Date(fin).toISOString() });
  await montar(); expect(getAllText(screen)).toContain("Ver último QR guardado");
  await act(async () => { jest.advanceTimersByTime(1001); });
  expect(getAllText(screen)).not.toContain("Ver último QR guardado");
});
