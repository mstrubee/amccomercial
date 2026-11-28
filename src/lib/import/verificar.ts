import { traerTabla } from "@/lib/export/fetch-table";
import type { TablaNombre } from "@/lib/export/registry";
import { huellaTabla } from "@/lib/export/serialize";
import type { ArchivoLeido } from "./leer-zip";
import { ORDEN_CARGA, TABLAS_VOLATILES } from "./orden";

/** ok = idéntica · filas = distinta cantidad · contenido = misma cantidad pero distinto contenido · volatil = difiere en una tabla que cambia sola · error = no se pudo leer */
export type EstadoVerificacion = "ok" | "filas" | "contenido" | "volatil" | "error";

export interface ResultadoVerificacion {
  tabla: string;
  esperadas: number;
  actuales: number | null;
  estado: EstadoVerificacion;
  detalle?: string;
}

/**
 * Solo lectura. Vuelve a leer cada tabla del sistema ACTUAL, calcula su huella con el mismo algoritmo de la
 * exportación y la compara con la huella del manifiesto original: si coinciden, la tabla es idéntica fila por fila.
 */
export async function verificarContraManifiestos(
  archivos: ArchivoLeido[],
  onProgreso?: (p: { tabla: string; indice: number; total: number }) => void,
): Promise<ResultadoVerificacion[]> {
  const esperado = new Map<string, { filas: number; sha256: string }>();
  for (const a of archivos) for (const t of a.manifiesto.tablas) if (!esperado.has(t.tabla)) esperado.set(t.tabla, { filas: t.filas, sha256: t.sha256 });
  const tablas = ORDEN_CARGA.filter((t) => esperado.has(t));
  const out: ResultadoVerificacion[] = [];
  for (const [i, t] of tablas.entries()) {
    onProgreso?.({ tabla: t, indice: i + 1, total: tablas.length });
    const esp = esperado.get(t)!;
    try {
      const leida = await traerTabla(t as TablaNombre);
      let estado: EstadoVerificacion = "ok";
      let detalle: string | undefined;
      if (leida.filas.length !== esp.filas) {
        estado = "filas";
        detalle = `faltan o sobran ${Math.abs(esp.filas - leida.filas.length)} fila(s)`;
      } else if ((await huellaTabla(leida.filas)) !== esp.sha256) {
        estado = "contenido";
        detalle = "misma cantidad de filas pero algún valor es distinto";
      }
      if (estado !== "ok" && (TABLAS_VOLATILES as string[]).includes(t)) {
        detalle = `${detalle ?? ""} (esperable: es una tabla que cambia sola mientras se usa el sistema)`.trim();
        estado = "volatil";
      }
      out.push({ tabla: t, esperadas: esp.filas, actuales: leida.filas.length, estado, detalle });
    } catch (e) {
      out.push({ tabla: t, esperadas: esp.filas, actuales: null, estado: "error", detalle: e instanceof Error ? e.message : String(e) });
    }
  }
  return out;
}

export function resumirVerificacion(r: ResultadoVerificacion[]): { ok: number; volatiles: number; fallos: number } {
  return {
    ok: r.filter((x) => x.estado === "ok").length,
    volatiles: r.filter((x) => x.estado === "volatil").length,
    fallos: r.filter((x) => x.estado === "filas" || x.estado === "contenido" || x.estado === "error").length,
  };
}

export interface DiferenciaConteo {
  tabla: string;
  reales: number;
  exportadas: number;
  /** Positivo = en el origen hay más filas de las que salieron en la exportación. */
  faltan: number;
}

/**
 * Interpreta conteos pegados desde el origen: un par "tabla | n", "tabla,n" o "tabla n" por línea. Ignora encabezados y
 * líneas que no sean un par válido.
 */
export function leerConteosReales(texto: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const linea of texto.split(/\r?\n/)) {
    const m = /^\s*([a-z_][a-z_0-9]*)\s*[|,;\t ]\s*(\d+)\s*$/i.exec(linea);
    if (m) out[m[1]] = Number(m[2]);
  }
  return out;
}

/**
 * Contrasta los conteos REALES del origen (calculados con permisos de propietario, sin políticas RLS) con las filas que
 * trajeron los archivos. Detecta lo que la exportación hecha desde la aplicación no puede ver: filas ocultas por RLS para el
 * administrador (p. ej. las lecturas de menciones de otros usuarios). Una tabla ausente del reporte real se ignora.
 */
export function compararConConteosReales(reales: Record<string, number>, archivos: ArchivoLeido[]): DiferenciaConteo[] {
  const exportadas = new Map<string, number>();
  for (const a of archivos) for (const t of a.manifiesto.tablas) if (!exportadas.has(t.tabla)) exportadas.set(t.tabla, t.filas);
  const out: DiferenciaConteo[] = [];
  for (const t of ORDEN_CARGA) {
    if (!(t in reales)) continue;
    const e = exportadas.get(t) ?? 0;
    if (e !== reales[t]) out.push({ tabla: t, reales: reales[t], exportadas: e, faltan: reales[t] - e });
  }
  return out;
}

/** Usuarios del origen que NO existen todavía en el destino (con el mismo id): hay que crearlos antes de importar. */
export function usuariosFaltantes(origen: { id: string; email: string }[], destino: { id: string }[]): { id: string; email: string }[] {
  const ids = new Set(destino.map((u) => u.id));
  return origen.filter((u) => !ids.has(u.id));
}
