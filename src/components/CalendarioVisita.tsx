import { useEffect, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { obtenerFestivosDetalle } from "../services/festivosService";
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
  const [datos, setDatos] = useState<{ anio: number; detalle: ReadonlyMap<string, string> }>();
  const anio = fechaCivil(mes).getUTCFullYear();
  const detalle = datos?.anio === anio ? datos.detalle : undefined;

  useEffect(() => {
    let activo = true;
    void obtenerFestivosDetalle(anio).then(d => {
      if (activo) setDatos({ anio, detalle: d });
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
      <View style={styles.cuadricula} accessibilityState={{ busy: !detalle }}>
        {DIAS.map(dia => <Text key={dia} style={styles.diaSemana}>{dia}</Text>)}
        {Array.from({ length: espacios }, (_, indice) => <View key={indice} style={styles.celda} />)}
        {Array.from({ length: cantidad }, (_, indice) => {
          const fecha = sumarDias(mes, indice);
          const festivo = detalle?.has(fecha) ?? false;
          const nombreFestivo = detalle?.get(fecha);
          const noDisponible = fecha < minima || esFinDeSemana(fecha);
          const disabled = noDisponible || !detalle;
          const selected = !disabled && !festivo && fecha === seleccionada;
          return (
            <View key={fecha} style={styles.celda}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={festivo ? `${fecha}, día festivo: ${nombreFestivo}` : fecha}
                accessibilityHint={festivo ? "Toca para más información" : undefined}
                accessibilityState={{ disabled, selected }}
                disabled={disabled}
                onPress={() => {
                  if (festivo) {
                    Alert.alert("Día festivo", `${nombreFestivo}\n\nEste día no está disponible para agendar visitas.`);
                  } else {
                    onSelect(fecha);
                  }
                }}
                style={[styles.dia, selected && styles.seleccion, festivo && styles.diaFestivo]}
              >
                <Text style={[
                  styles.numero,
                  noDisponible && styles.inactivo,
                  !detalle && styles.inactivo,
                  festivo && styles.festivoTexto,
                  selected && styles.seleccionTexto,
                ]}>
                  {indice + 1}
                </Text>
                {festivo && <View style={styles.festivoPunto} />}
              </Pressable>
            </View>
          );
        })}
      </View>
      {!detalle && <Text accessibilityLiveRegion="polite" style={styles.estado}>Consultando festivos…</Text>}
      {detalle && detalle.size > 0 && (
        <View style={styles.leyenda}>
          <View style={styles.festivoPuntoLeyenda} />
          <Text style={styles.leyendaTexto}>Día festivo</Text>
        </View>
      )}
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
  control: { fontSize: 24, color: "#00796B" },
  cuadricula: { flexDirection: "row", flexWrap: "wrap" },
  celda: { width: "14.285%" },
  diaSemana: { width: "14.285%", textAlign: "center", fontSize: 12, color: "#555555", paddingVertical: 4 },
  dia: { minHeight: 44, justifyContent: "center", alignItems: "center", borderRadius: 8 },
  numero: { color: "#1A1A1A", fontSize: 15 },
  inactivo: { color: "#999999" },
  seleccion: { backgroundColor: "#00796B" },
  seleccionTexto: { color: "#FFFFFF" },
  diaFestivo: { backgroundColor: "#FFEBEE" },
  festivoTexto: { color: "#D32F2F" },
  festivoPunto: { width: 5, height: 5, borderRadius: 3, backgroundColor: "#D32F2F", marginTop: 1 },
  festivoPuntoLeyenda: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#D32F2F" },
  leyenda: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingTop: 6, gap: 6 },
  leyendaTexto: { color: "#D32F2F", fontSize: 12 },
  estado: { color: "#555555", fontSize: 12, padding: 8 },
  cancelar: { alignSelf: "flex-end", padding: 12 },
});
