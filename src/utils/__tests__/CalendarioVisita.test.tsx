import { act, create, ReactTestRenderer } from "react-test-renderer";
import { Alert } from "react-native";
import CalendarioVisita from "../../components/CalendarioVisita";
import { obtenerFestivosDetalle } from "../../services/festivosService";

jest.mock("../../services/festivosService", () => ({ obtenerFestivosDetalle: jest.fn() }));

it("bloquea festivos y fines de semana al navegar de diciembre a enero", async () => {
  const cargar = jest.mocked(obtenerFestivosDetalle);
  cargar.mockResolvedValueOnce(new Map([["2026-12-25", "Navidad"]]));
  cargar.mockResolvedValueOnce(new Map([["2027-01-01", "Año Nuevo"]]));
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

  expect(boton("2026-12-25, día festivo: Navidad").props.disabled).toBe(false);
  expect(boton("2026-12-26").props.disabled).toBe(true);
  expect(boton("2026-12-24").props.disabled).toBe(false);
  await act(async () => boton("Mes siguiente").props.onPress());
  expect(cargar.mock.calls).toEqual([[2026], [2027]]);
  expect(boton("2027-01-01, día festivo: Año Nuevo").props.disabled).toBe(false);
  expect(boton("2027-01-02").props.disabled).toBe(true);
  act(() => boton("2027-01-01, día festivo: Año Nuevo").props.onPress());
  expect(elegir).not.toHaveBeenCalled();
  act(() => boton("2027-01-04").props.onPress());
  expect(elegir).toHaveBeenCalledWith("2027-01-04");
  act(() => pantalla.unmount());
});

it("muestra alerta con nombre del festivo al tocar un día festivo", async () => {
  const cargar = jest.mocked(obtenerFestivosDetalle);
  cargar.mockResolvedValueOnce(new Map([["2026-12-25", "Navidad"]]));
  const alertaSpy = jest.spyOn(Alert, "alert");
  let pantalla!: ReactTestRenderer;
  await act(async () => {
    pantalla = create(<CalendarioVisita minima="2026-12-23" seleccionada="" onSelect={jest.fn()} onCancel={jest.fn()} />);
  });
  const festivo = pantalla.root.findAll(item =>
    item.props.accessibilityLabel === "2026-12-25, día festivo: Navidad" && typeof item.props.onPress === "function")[0];
  act(() => festivo.props.onPress());
  expect(alertaSpy).toHaveBeenCalledWith("Día festivo", "Navidad\n\nEste día no está disponible para agendar visitas.");
  alertaSpy.mockRestore();
  act(() => pantalla.unmount());
});

it("muestra leyenda de festivos cuando existen días festivos en el mes", async () => {
  const cargar = jest.mocked(obtenerFestivosDetalle);
  cargar.mockResolvedValueOnce(new Map([["2026-12-25", "Navidad"]]));
  let pantalla!: ReactTestRenderer;
  await act(async () => {
    pantalla = create(<CalendarioVisita minima="2026-12-23" seleccionada="" onSelect={jest.fn()} onCancel={jest.fn()} />);
  });
  const textos = pantalla.root.findAllByProps({ children: "Día festivo" });
  expect(textos.length).toBeGreaterThan(0);
  act(() => pantalla.unmount());
});
