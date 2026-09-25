import type { Database } from "@/integrations/supabase/types";

export type TablaNombre = keyof Database["public"]["Tables"];

export type ModuloKey =
  | "resumen"
  | "proyectos"
  | "finanzas"
  | "alertas"
  | "reuniones"
  | "clientes"
  | "estatus_empresa"
  | "estados_proyecto"
  | "estados_amc"
  | "reporteria"
  | "usuarios"
  | "empresas"
  | "carga_masiva"
  | "repositorio_tipo"
  | "drive"
  | "hitos"
  | "notas"
  | "personalizacion";

export interface ModuloExport {
  titulo: string;
  /** Tablas que se exportan completas (JSON + CSV). */
  tablas: TablaNombre[];
}

/**
 * Qué tablas exporta el botón de cada módulo. Una tabla puede aparecer en más
 * de un módulo (p. ej. las notas de Reuniones son las de Proyectos): la
 * importación es por id, así que el solapamiento no duplica filas.
 *
 * `registry.test.ts` exige que TODAS las tablas de `types.ts` estén aquí o en
 * TABLAS_EXCLUIDAS, para que ninguna quede fuera de la migración.
 */
export const MODULOS: Record<ModuloKey, ModuloExport> = {
  // Sin tablas propias: exporta solo los conteos de todas las tablas.
  resumen: { titulo: "Resumen (conteos)", tablas: [] },

  proyectos: {
    titulo: "Proyectos",
    tablas: [
      "proyectos",
      "proyecto_empresas",
      "historial_estatus_empresa",
      "empresa_checklist_items",
      "proyecto_clientes",
      "proyecto_captadores",
      "clasificaciones_proyecto",
      "hitos_proyecto_empresa_values",
      "hitos_proyecto_empresa_extra_rows",
    ],
  },
  finanzas: {
    titulo: "Finanzas",
    tablas: ["ventas_proyecto_empresa", "condiciones_comerciales"],
  },
  alertas: {
    titulo: "Tareas y Alertas",
    tablas: [
      "alertas",
      "alerta_clasificaciones",
      "clasificaciones_alerta",
      "subclasificaciones_alerta",
      "titulos_alerta",
      "checklist_mentions",
      "checklist_mention_reads",
    ],
  },
  reuniones: {
    titulo: "Reuniones",
    tablas: ["empresa_checklist_items", "historial_estatus_empresa", "proyecto_empresas"],
  },

  clientes: {
    titulo: "Clientes y Captadores",
    tablas: [
      "clientes",
      "contactos_cliente",
      "categorias_cliente",
      "captadores",
      "contactos_captador",
      // Respaldos de la fusión/deduplicación de clientes del 2026-07-17.
      "_dedup_contactos_backup_20260717",
      "_dedup_contactos_map_20260717",
      "_dedup_vinculos_backup_20260717",
      "_fusion_clientes_20260717",
      "_fusion_contactos_20260717",
      "_fusion_map_20260717",
      "_fusion_vinculos_20260717",
      "_fusion_vinculos_insertados_20260717",
      "_recup_clientes_backup_20260717",
    ],
  },
  estatus_empresa: {
    titulo: "Estatus (x Empresa)",
    tablas: ["categorias_proyecto", "subcategorias_proyecto"],
  },
  estados_proyecto: { titulo: "Estado (x Proyecto)", tablas: ["estados_proyecto"] },
  estados_amc: { titulo: "Estado AMC (x Empresa)", tablas: ["estados_amc"] },
  reporteria: { titulo: "Reportería", tablas: ["activity_log"] },
  usuarios: {
    titulo: "Usuarios",
    tablas: [
      "profiles",
      "user_roles",
      "user_permissions",
      "user_activity_thresholds",
      "delegaciones_alerta",
      "conversations",
      "conversation_participants",
      "messages",
    ],
  },
  empresas: { titulo: "Empresas", tablas: ["empresas", "condiciones_comerciales"] },
  carga_masiva: { titulo: "Carga Masiva", tablas: ["archivos_muestra"] },
  repositorio_tipo: { titulo: "Repositorio Tipo", tablas: ["folder_templates"] },
  drive: { titulo: "Drive", tablas: ["drive_files", "project_folders", "pending_sync"] },
  hitos: {
    titulo: "Hitos Ejecución Proyectos",
    tablas: [
      "hitos_template_columns",
      "hitos_template_column_options",
      "hitos_template_rows",
      "hitos_template_row_defaults",
      "hitos_proyecto_empresa_values",
      "hitos_proyecto_empresa_extra_rows",
    ],
  },
  notas: { titulo: "Notas", tablas: ["admin_notas"] },
  personalizacion: { titulo: "Personalización", tablas: ["app_settings", "chat_preferences"] },
};

/** Tablas que NO se exportan, con el motivo. */
export const TABLAS_EXCLUIDAS: Partial<Record<TablaNombre, string>> = {
  ai_provider_keys: "Claves de proveedores de IA: son secretos, se vuelven a cargar en el destino.",
  user_google_tokens: "Tokens de Google de cada usuario: son secretos, cada usuario vuelve a conectar su cuenta.",
};

/**
 * Tablas sin columna `id`: no se pueden paginar por id, se ordenan por estas
 * columnas. Son tablas de respaldo que no cambian.
 */
export const ORDEN_SIN_ID: Partial<Record<TablaNombre, string[]>> = {
  _dedup_contactos_map_20260717: ["canonico_id", "contacto_id"],
  _fusion_map_20260717: ["cliente_id", "canonico_id"],
  _recup_clientes_backup_20260717: ["registro_id"],
};

/** Todas las tablas conocidas (exportables + excluidas), sin repetir. */
export function todasLasTablas(): TablaNombre[] {
  const set = new Set<TablaNombre>(Object.keys(TABLAS_EXCLUIDAS) as TablaNombre[]);
  for (const m of Object.values(MODULOS)) for (const t of m.tablas) set.add(t);
  return [...set].sort();
}
