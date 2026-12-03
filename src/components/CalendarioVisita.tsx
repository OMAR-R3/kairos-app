import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { obtenerFestivos } from "../services/festivosService";
import { claveFecha, esFinDeSemana, fechaCivil, sumarDias } from "../utils/fechasVisita";

const nombreMes = new Intl.DateTimeFormat("es-MX", { month: "long", year: "numeric", timeZone: "UTC" });
const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

type Props = {
  minima: string;
  seleccionada: string;
  onSelect: (fecha: string) => void;
  onCancel: () => void;
};

function moverMes(mes: string, paso: number): string {
  const fecha = fechaCivil(mes);
  fecha.setUTCMonth(fecha.getUTCMonth() + paso);
  return claveFecha(fecha);
}

export default function CalendarioVisita({ minima, seleccionada, onSelect, onCancel }: Props) {
  const primerMes = minima.slice(0, 7) + "-01";
  const [mes, setMes] = useState((seleccionada >= minima ? seleccionada : minima).slice(0, 7) + "-01");
  const [datos, setDatos] = useState<{ anio: number; fechas: ReadonlySet<string> }>();
  const anio = fechaCivil(mes).getUTCFullYear();
  const fechas = datos?.anio === anio ? datos.fechas : undefined;

  useEffect(() => {
    let activo = true;
    void obtenerFestivos(anio).then(fechas => {
      if (activo) setDatos({ anio, fechas });
    });
    return () => { activo = false; };
  }, [anio]);

  const anteriorDeshabilitado = mes <= primerMes;
  const espacios = (fechaCivil(mes).getUTCDay() + 6) % 7;
  const siguiente = moverMes(mes, 1);
  const cantidad = fechaCivil(sumarDias(siguiente, -1)).getUTCDate();
  return (
    <View style={styles.panel}>
      <View style={styles.encabezado}>
        <Pressable accessibilityRole="button" accessibilityLabel="Mes anterior"
          disabled={anteriorDeshabilitado} onPress={() => setMes(moverMes(mes, -1))}
          style={styles.navegacion}>
          <Text style={[styles.control, anteriorDeshabilitado && styles.inactivo]}>‹</Text>
        </Pressable>
        <Text style={styles.mes}>{nombreMes.format(fechaCivil(mes))}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Mes siguiente"
          onPress={() => setMes(siguiente)} style={styles.navegacion}>
          <Text style={styles.control}>›</Text>
        </Pressable>
      </View>
      <View style={styles.cuadricula} accessibilityState={{ busy: !fechas }}>
        {DIAS.map(dia => <Text key={dia} style={styles.diaSemana}>{dia}</Text>)}
        {Array.from({ length: espacios }, (_, indice) => <View key={indice} style={styles.celda} />)}
        {Array.from({ length: cantidad }, (_, indice) => {
          const fecha = sumarDias(mes, indice);
          const festivo = fechas?.has(fecha) ?? false;
          const inhabil = fecha < minima || esFinDeSemana(fecha) || festivo;
          const disabled = inhabil || !fechas;
          const selected = !disabled && fecha === seleccionada;
          return (
            <View key={fecha} style={styles.celda}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={festivo ? `${fecha}, día festivo` : fecha}
                accessibilityState={{ disabled, selected }}
                disabled={disabled}
                onPress={() => { if (!disabled) onSelect(fecha); }}
                style={[styles.dia, selected && styles.seleccion]}
              >
                <Text style={[styles.numero, inhabil && styles.inactivo, selected && styles.seleccionTexto]}>
                  {indice + 1}
                </Text>
              </Pressable>
            </View>
          );
        })}
      </View>
      {!fechas && <Text accessibilityLiveRegion="polite" style={styles.estado}>Consultando festivos…</Text>}
      <Pressable accessibilityRole="button" onPress={onCancel} style={styles.cancelar}>
        <Text style={styles.inactivo}>Cancelar</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { backgroundColor: "#FFFFFF", borderRadius: 12, borderWidth: 1, borderColor: "#CFCFCF", padding: 8 },
  encabezado: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  mes: { color: "#1A1A1A", fontWeight: "700", textTransform: "capitalize" },
  navegacion: { width: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  control: { fontSize: 24, color: "#171717" },
  cuadricula: { flexDirection: "row", flexWrap: "wrap" },
  celda: { width: "14.285%" },
  diaSemana: { width: "14.285%", textAlign: "center", fontSize: 12, color: "#555555", paddingVertical: 4 },
  dia: { minHeight: 44, justifyContent: "center", alignItems: "center", borderRadius: 8 },
  numero: { color: "#171717", fontSize: 15 },
  inactivo: { color: "#999999" },
  seleccion: { backgroundColor: "#171717" },
  seleccionTexto: { color: "#FFFFFF" },
  estado: { color: "#555555", fontSize: 12, padding: 8 },
  cancelar: { alignSelf: "flex-end", padding: 12 },
});
