import type { TablaNombre } from "@/lib/export/registry";

/**
 * Orden de carga: cada tabla va DESPUÉS de todas las que referencia por llave foránea.
 * `orden.test.ts` lo verifica contra supabase/schema/esquema-completo.sql, y la función edge
 * import-data lleva la misma lista (otra prueba exige que coincidan).
 */
export const ORDEN_CARGA: TablaNombre[] = [
  "_dedup_contactos_backup_20260717",
  "_dedup_contactos_map_20260717",
  "_dedup_vinculos_backup_20260717",
  "_fusion_clientes_20260717",
  "_fusion_contactos_20260717",
  "_fusion_map_20260717",
  "_fusion_vinculos_20260717",
  "_fusion_vinculos_insertados_20260717",
  "_recup_clientes_backup_20260717",
  "activity_log",
  "admin_notas",
  "app_settings",
  "archivos_muestra",
  "categorias_cliente",
  "categorias_proyecto",
  "clasificaciones_alerta",
  "clasificaciones_proyecto",
  "delegaciones_alerta",
  "empresas",
  "estados_amc",
  "estados_proyecto",
  "folder_templates",
  "hitos_template_columns",
  "hitos_template_rows",
  "profiles",
  "titulos_alerta",
  "user_activity_thresholds",
  "user_permissions",
  "user_roles",
  "captadores",
  "chat_preferences",
  "clientes",
  "condiciones_comerciales",
  "hitos_template_column_options",
  "hitos_template_row_defaults",
  "proyectos",
  "subcategorias_proyecto",
  "subclasificaciones_alerta",
  "alertas",
  "contactos_captador",
  "contactos_cliente",
  "conversations",
  "empresa_checklist_items",
  "project_folders",
  "proyecto_captadores",
  "proyecto_empresas",
  "alerta_clasificaciones",
  "checklist_mentions",
  "conversation_participants",
  "drive_files",
  "historial_estatus_empresa",
  "hitos_proyecto_empresa_extra_rows",
  "messages",
  "pending_sync",
  "proyecto_clientes",
  "ventas_proyecto_empresa",
  "checklist_mention_reads",
  "hitos_proyecto_empresa_values",
];

/**
 * Tablas que el modo "reemplazar" NO vacía: profiles (la crea el trigger de auth y se completa por user_id) y user_roles
 * (contiene el rol del administrador que está importando). La función edge lleva la misma lista; una prueba exige que coincidan.
 */
export const TABLAS_CONSERVADAS: TablaNombre[] = ["profiles", "user_roles"];

/** Tablas que nunca se importan (secretos): se vuelven a cargar a mano en el destino. */
export const TABLAS_NO_IMPORTABLES: TablaNombre[] = ["ai_provider_keys", "user_google_tokens"];

/** Tablas con llave foránea a sí mismas -> columna del padre. Se cargan por niveles. */
export const AUTORREFERENCIAS: Partial<Record<TablaNombre, string>> = {
  alertas: "parent_alerta_id",
  empresa_checklist_items: "parent_id",
  folder_templates: "parent_id",
  hitos_template_rows: "parent_id",
  project_folders: "parent_id",
};

/** Tablas cuyos valores cambian solos mientras el sistema está en uso: al verificar, una diferencia es esperable. */
export const TABLAS_VOLATILES: TablaNombre[] = ["profiles", "activity_log"];

/**
 * Reparte las filas en niveles: nivel 0 = sin padre, nivel 1 = hijos de nivel 0, etc.
 * Cargar nivel por nivel garantiza que el padre exista antes que el hijo.
 * Lanza si un padre no está en el conjunto (la llave foránea fallaría) o hay un ciclo.
 */
export function nivelesPorPadre<T extends Record<string, unknown>>(filas: T[], columnaPadre: string): T[][] {
  const ids = new Set(filas.map((f) => f.id as string));
  const niveles: T[][] = [];
  let pendientes = filas;
  const puestos = new Set<string>();
  while (pendientes.length > 0) {
    const nivel: T[] = [];
    const resto: T[] = [];
    for (const f of pendientes) {
      const padre = f[columnaPadre] as string | null | undefined;
      if (padre == null || puestos.has(padre)) nivel.push(f);
      else if (!ids.has(padre)) throw new Error(`La fila ${String(f.id)} apunta a un padre inexistente (${padre}).`);
      else resto.push(f);
    }
    if (nivel.length === 0) throw new Error("Hay un ciclo de padres: no se puede ordenar la carga.");
    for (const f of nivel) puestos.add(f.id as string);
    niveles.push(nivel);
    pendientes = resto;
  }
  return niveles;
}

/** Parte una lista en trozos de a lo más `tamano` elementos. */
export function trozos<T>(lista: T[], tamano: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < lista.length; i += tamano) out.push(lista.slice(i, i + tamano));
  return out;
}
