import { supabase } from "@/integrations/supabase/client";
import { extractEdgeFunctionError } from "@/lib/edge-function-error";
import type { TablaNombre } from "@/lib/export/registry";
import type { PlanCarga } from "./leer-zip";
import { AUTORREFERENCIAS, nivelesPorPadre, trozos } from "./orden";

export interface EstadoDestino {
  proyecto: string;
  conteos: Record<string, number>;
  triggers: { tabla: string; nombre: string; estado: string }[];
  usuarios: { id: string; email: string }[];
  secuencia: { last_value: number; is_called: boolean } | null;
}

export interface ResultadoTabla {
  tabla: string;
  enviadas: number;
  insertadas: number;
  existentes: number;
}

export interface ProgresoImportacion {
  tabla: string;
  indice: number;
  totalTablas: number;
  filasHechas: number;
  filasTabla: number;
}

export type ModoCarga = "completar" | "reemplazar";

const TAMANO_LOTE = 500;

async function llamar<T>(cuerpo: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("import-data", { body: cuerpo });
  if (error) throw new Error(await extractEdgeFunctionError(error, "No se pudo llamar a la función import-data (¿está desplegada en este proyecto?)"));
  if (data && typeof data === "object" && "error" in data && typeof (data as { error: unknown }).error === "string") throw new Error((data as { error: string }).error);
  return data as T;
}

/** Solo lectura: qué hay hoy en el destino (conteos, usuarios, triggers y secuencia). */
export function estadoDestino(): Promise<EstadoDestino> {
  return llamar<EstadoDestino>({ accion: "estado" });
}

/**
 * Carga el plan en el destino: pausa los triggers que regenerarían datos, inserta tabla por tabla en orden
 * de dependencias (las autorreferenciadas, nivel por nivel) y al terminar reactiva los triggers y ajusta la
 * secuencia de proyectos. Si algo falla, reactiva los triggers y vuelve a lanzar el error. Es repetible:
 * las filas que ya existen se omiten.
 */
export async function ejecutarImportacion(
  plan: PlanCarga,
  opciones: {
    secuenciaOrigen?: number | null;
    onProgreso?: (p: ProgresoImportacion) => void;
    /** "completar" (por defecto): omite las filas que ya existen. "reemplazar": BORRA los datos del destino y copia el origen exacto. */
    modo?: ModoCarga;
    /** Nombre del proyecto destino; obligatorio en modo "reemplazar" (la función lo vuelve a exigir). */
    refDestino?: string;
  } = {},
): Promise<{ tablas: ResultadoTabla[]; secuencia: number | null }> {
  if (plan.problemas.length > 0) throw new Error("El plan tiene problemas bloqueantes: " + plan.problemas.join("; "));
  if (opciones.modo === "reemplazar" && !opciones.refDestino) throw new Error("El modo reemplazar necesita el nombre del proyecto destino.");
  const resultado: ResultadoTabla[] = [];
  await llamar({ accion: "preparar" });
  try {
    if (opciones.modo === "reemplazar") await llamar({ accion: "vaciar", confirmar: opciones.refDestino });
    for (const [i, t] of plan.tablas.entries()) {
      const col = AUTORREFERENCIAS[t.tabla as TablaNombre];
      const niveles = col ? nivelesPorPadre(t.filas as Record<string, unknown>[], col) : [t.filas];
      const r: ResultadoTabla = { tabla: t.tabla, enviadas: 0, insertadas: 0, existentes: 0 };
      for (const nivel of niveles) {
        for (const lote of trozos(nivel, TAMANO_LOTE)) {
          opciones.onProgreso?.({ tabla: t.tabla, indice: i + 1, totalTablas: plan.tablas.length, filasHechas: r.enviadas, filasTabla: t.filas.length });
          const x = await llamar<ResultadoTabla>({ accion: "cargar", tabla: t.tabla, filas: lote });
          r.enviadas += x.enviadas;
          r.insertadas += x.insertadas;
          r.existentes += x.existentes;
        }
      }
      resultado.push(r);
    }
  } catch (e) {
    await llamar({ accion: "finalizar" }).catch(() => undefined);
    throw e;
  }
  const fin = await llamar<{ secuencia: number | null }>({ accion: "finalizar", secuencia: opciones.secuenciaOrigen ?? null });
  return { tablas: resultado, secuencia: fin.secuencia };
}
