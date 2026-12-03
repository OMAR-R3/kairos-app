import { act, create, ReactTestRenderer } from "react-test-renderer";
import CalendarioVisita from "../../components/CalendarioVisita";
import { obtenerFestivos } from "../../services/festivosService";

jest.mock("../../services/festivosService", () => ({ obtenerFestivos: jest.fn() }));

it("bloquea festivos y fines de semana al navegar de diciembre a enero", async () => {
  const cargar = jest.mocked(obtenerFestivos);
  cargar.mockResolvedValueOnce(new Set(["2026-12-25"]));
  cargar.mockResolvedValueOnce(new Set(["2027-01-01"]));
  const elegir = jest.fn();
  let pantalla!: ReactTestRenderer;
  await act(async () => {
    pantalla = create(<CalendarioVisita minima="2026-12-23" seleccionada="" onSelect={elegir} onCancel={jest.fn()} />);
  });
  const boton = (etiqueta: string) => {
    const nodo = pantalla.root.findAll(item =>
      item.props.accessibilityLabel === etiqueta && typeof item.props.onPress === "function")[0];
    if (!nodo) throw new Error(`No se encontró el botón ${etiqueta}`);
    return nodo;
  };

  expect(boton("2026-12-25, día festivo").props.disabled).toBe(true);
  expect(boton("2026-12-26").props.disabled).toBe(true);
  expect(boton("2026-12-24").props.disabled).toBe(false);
  await act(async () => boton("Mes siguiente").props.onPress());
  expect(cargar.mock.calls).toEqual([[2026], [2027]]);
  expect(boton("2027-01-01, día festivo").props.disabled).toBe(true);
  expect(boton("2027-01-02").props.disabled).toBe(true);
  act(() => boton("2027-01-01, día festivo").props.onPress());
  expect(elegir).not.toHaveBeenCalled();
  act(() => boton("2027-01-04").props.onPress());
  expect(elegir).toHaveBeenCalledWith("2027-01-04");
  act(() => pantalla.unmount());
});
