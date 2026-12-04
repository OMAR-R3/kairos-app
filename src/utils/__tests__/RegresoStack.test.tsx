import React from "react";
import { act, create, ReactTestRenderer } from "react-test-renderer";
import BotonVolver from "../../components/BotonVolver";

const mockRouter = {
  canGoBack: jest.fn(),
  back: jest.fn(),
  dismissTo: jest.fn(),
  replace: jest.fn(),
};

jest.mock("expo-router", () => ({
  useRouter: () => mockRouter,
}));

let tree: ReactTestRenderer;
beforeEach(() => jest.clearAllMocks());
afterEach(() => { act(() => tree.unmount()); });

function montar(props: { onPress?: () => void; destino?: string } = {}) {
  act(() => { tree = create(<BotonVolver {...props} />); });
  return tree.root.findAll(
    ({ props }) => props.accessibilityLabel === "Volver" && typeof props.onPress === "function",
  );
}

it("muestra un botón accesible", () => {
  mockRouter.canGoBack.mockReturnValue(true);
  const botones = montar();
  expect(botones).toHaveLength(1);
  expect(botones[0].props).toMatchObject({ accessibilityRole: "button", accessibilityLabel: "Volver" });
});

it("vuelve a la pantalla anterior cuando hay historial", () => {
  mockRouter.canGoBack.mockReturnValue(true);
  const [boton] = montar();
  act(() => boton.props.onPress());
  expect(mockRouter.back).toHaveBeenCalledTimes(1);
  expect(mockRouter.replace).not.toHaveBeenCalled();
});

it("navega a /inicio por defecto sin historial", () => {
  mockRouter.canGoBack.mockReturnValue(false);
  const [boton] = montar();
  act(() => boton.props.onPress());
  expect(mockRouter.replace).toHaveBeenCalledWith("/inicio");
  expect(mockRouter.back).not.toHaveBeenCalled();
});

it("navega al destino personalizado sin historial", () => {
  mockRouter.canGoBack.mockReturnValue(false);
  const [boton] = montar({ destino: "/mis-visitas" });
  act(() => boton.props.onPress());
  expect(mockRouter.replace).toHaveBeenCalledWith("/mis-visitas");
});

it("usa onPress personalizado cuando se proporciona", () => {
  const customPress = jest.fn();
  mockRouter.canGoBack.mockReturnValue(true);
  const [boton] = montar({ onPress: customPress });
  act(() => boton.props.onPress());
  expect(customPress).toHaveBeenCalledTimes(1);
  expect(mockRouter.back).not.toHaveBeenCalled();
  expect(mockRouter.replace).not.toHaveBeenCalled();
});

it("onPress personalizado ignora canGoBack", () => {
  const customPress = jest.fn();
  mockRouter.canGoBack.mockReturnValue(false);
  const [boton] = montar({ onPress: customPress });
  act(() => boton.props.onPress());
  expect(customPress).toHaveBeenCalledTimes(1);
  expect(mockRouter.replace).not.toHaveBeenCalled();
});
