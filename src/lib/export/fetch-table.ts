import { supabase } from "@/integrations/supabase/client";
import { ORDEN_SIN_ID, type TablaNombre } from "./registry";
import type { Fila } from "./serialize";

// Supabase corta cada respuesta en 1000 filas.
const PAGINA = 1000;

// La consulta es dinámica (tabla elegida en ejecución), por eso el cast.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

export interface TablaLeida {
  filas: Fila[];
  /** Conteo exacto antes de leer; null si el conteo falló. */
  conteoInicial: number | null;
  /** Conteo exacto después de leer; null si el conteo falló. */
  conteoFinal: number | null;
  advertencias: string[];
}

/** Solo lectura: cuenta las filas que el usuario actual puede ver. */
export async function contarFilas(tabla: TablaNombre): Promise<number> {
  const { count, error } = await db.from(tabla).select("*", { count: "exact", head: true });
  if (error) throw new Error(`${tabla}: ${error.message}`);
  return count ?? 0;
}

/**
 * Solo lectura: usuarios de auth (id, correo, fecha de alta, roles) con la
 * función admin `manage-users`. Los correos no están en `profiles`: viven solo
 * en auth.users, y sin ellos no se pueden recrear las cuentas en el destino.
 * No incluye contraseñas (no son accesibles).
 */
export async function traerUsuariosAuth(): Promise<TablaLeida> {
  const { data, error } = await supabase.functions.invoke("manage-users", { body: { action: "list" } });
  if (error) throw new Error(`auth.users: ${error.message}`);
  if (!Array.isArray(data)) throw new Error("auth.users: respuesta inesperada de manage-users");
  const filas = data as Fila[];
  const advertencias: string[] = [];
  // auth.admin.listUsers() devuelve 50 por página por defecto.
  if (filas.length >= 50) {
    advertencias.push("manage-users devolvió 50 o más usuarios y la lista puede estar paginada: compararla con el total de Usuarios en pantalla.");
  }
  return { filas, conteoInicial: null, conteoFinal: filas.length, advertencias };
}

async function contarSinFallar(tabla: TablaNombre): Promise<number | null> {
  try {
    return await contarFilas(tabla);
  } catch {
    return null;
  }
}

/**
 * Solo lectura: trae todas las filas visibles de una tabla. Pagina por `id`
 * (keyset), que no salta ni repite filas si algo cambia mientras se exporta;
 * las tablas sin `id` se ordenan por las columnas de ORDEN_SIN_ID.
 */
export async function traerTabla(tabla: TablaNombre, columnas = "*"): Promise<TablaLeida> {
  const advertencias: string[] = [];
  const conteoInicial = await contarSinFallar(tabla);
  const filas: Fila[] = [];
  const ordenSinId = ORDEN_SIN_ID[tabla];

  if (ordenSinId) {
    for (let desde = 0; ; desde += PAGINA) {
      let q = db.from(tabla).select(columnas);
      for (const col of ordenSinId) q = q.order(col, { ascending: true });
      const { data, error } = await q.range(desde, desde + PAGINA - 1);
      if (error) throw new Error(`${tabla}: ${error.message}`);
      if (!data?.length) break;
      filas.push(...data);
      if (data.length < PAGINA) break;
    }
  } else {
    let ultimo: string | null = null;
    for (;;) {
      let q = db.from(tabla).select(columnas).order("id", { ascending: true }).limit(PAGINA);
      if (ultimo !== null) q = q.gt("id", ultimo);
      const { data, error } = await q;
      if (error) throw new Error(`${tabla}: ${error.message}`);
      if (!data?.length) break;
      filas.push(...data);
      if (data.length < PAGINA) break;
      ultimo = data[data.length - 1].id;
    }
  }

  const conteoFinal = await contarSinFallar(tabla);
  if (conteoInicial === null || conteoFinal === null) {
    advertencias.push("No se pudo verificar el conteo de la tabla.");
  } else {
    if (conteoInicial !== conteoFinal) {
      advertencias.push(`La tabla cambió durante la exportación (${conteoInicial} → ${conteoFinal} filas). Repetir la exportación.`);
    }
    if (filas.length !== conteoFinal) {
      advertencias.push(`Se leyeron ${filas.length} filas y la tabla tiene ${conteoFinal}. Repetir la exportación.`);
    }
  }
  return { filas, conteoInicial, conteoFinal, advertencias };
}
