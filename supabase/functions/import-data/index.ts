// Importador de datos (SOLO administradores).
// Carga en ESTE proyecto las filas exportadas con "Exportar datos", usando una conexión directa a Postgres
// (omite RLS, respeta la integridad referencial). Lista cerrada de tablas: nunca ejecuta SQL recibido.
// Acciones: estado | preparar | cargar | finalizar. Guía de uso: src/pages/MigracionDatos.tsx.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import postgres from "https://deno.land/x/postgresjs@v3.4.5/mod.js";

const REF_PRODUCCION_LOVABLE = "bprwbhvhuetjnmsjqfcm";
const MAX_FILAS = 1000;

// Misma lista y orden que src/lib/import/orden.ts (una prueba exige que coincidan).
const ORDEN: string[] = [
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

// Triggers que regenerarían o modificarían datos durante la carga: se pausan en "preparar" y se reactivan en "finalizar".
const TRIGGERS_PAUSABLES: [string, string][] = [
  ["proyectos", "trg_sync_proyecto_clientes"],
  ["empresa_checklist_items", "trg_sync_checklist_mentions_ins"],
  ["empresa_checklist_items", "trg_sync_checklist_mentions_upd"],
  ["profiles", "update_profiles_updated_at"],
];

// Modo "reemplazar": estas tablas NO se vacían. profiles se completa por user_id (la crea el trigger de auth) y user_roles
// contiene el rol del administrador que está importando (la función lo consulta en cada llamada).
const CONSERVAR: string[] = ["profiles", "user_roles"];

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { ...CORS, "Content-Type": "application/json" } });

function mensaje(e: unknown): string {
  const x = e as { message?: string; detail?: string; constraint_name?: string; table_name?: string };
  return [x?.message ?? String(e), x?.detail, x?.constraint_name ? `(restricción ${x.constraint_name})` : null].filter(Boolean).join(" — ");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const ref = new URL(url).hostname.split(".")[0];
  if (ref === REF_PRODUCCION_LOVABLE) return json({ error: "Esta función no se puede usar en el proyecto de producción de Lovable." }, 403);

  // --- autenticación: solo administradores ---
  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) return json({ error: "No autorizado" }, 401);
  const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) return json({ error: "No autorizado" }, 401);
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: roles } = await admin.from("user_roles").select("role").eq("user_id", user.id);
  if (!roles?.some((r) => r.role === "admin")) return json({ error: "Solo administradores" }, 403);

  let cuerpo: Record<string, unknown>;
  try {
    cuerpo = await req.json();
  } catch {
    return json({ error: "JSON inválido" }, 400);
  }

  const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { max: 1, prepare: false, idle_timeout: 5 });
  try {
    switch (cuerpo.accion) {
      case "estado": {
        const conteos = await sql.unsafe(ORDEN.map((t) => `select '${t}' as t, count(*)::int as n from public."${t}"`).join(" union all "));
        const triggers = await sql`
          select c.relname as tabla, t.tgname as nombre, t.tgenabled::text as estado
          from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace
          where not t.tgisinternal and n.nspname = 'public' and t.tgname = any(${TRIGGERS_PAUSABLES.map((x) => x[1])})
          order by 1, 2`;
        const usuarios = await sql`select id::text as id, email from auth.users order by created_at`;
        const sec = await sql`select last_value::bigint::int as last_value, is_called from public.proyectos_numero_seq`;
        return json({
          proyecto: ref,
          conteos: Object.fromEntries(conteos.map((r: { t: string; n: number }) => [r.t, r.n])),
          triggers,
          usuarios,
          secuencia: sec[0] ?? null,
        });
      }

      case "preparar": {
        for (const [t, n] of TRIGGERS_PAUSABLES) await sql.unsafe(`alter table public."${t}" disable trigger "${n}"`);
        return json({ ok: true, triggers_pausados: TRIGGERS_PAUSABLES.map((x) => x[1]) });
      }

      case "vaciar": {
        // IRREVERSIBLE. Solo para el modo "reemplazar": borra los datos de las tablas importables y deja el destino vacío para
        // copiar el origen exacto. Exige confirmar con el nombre del proyecto destino.
        if (cuerpo.confirmar !== ref) return json({ error: `Para vaciar hay que confirmar con el nombre del proyecto destino (${ref})` }, 400);
        const tablas = ORDEN.filter((t) => !CONSERVAR.includes(t));
        // Un solo TRUNCATE con todas las tablas: Postgres lo acepta sin CASCADE porque ninguna tabla externa las referencia.
        await sql.unsafe(`truncate table ${tablas.map((t) => `public."${t}"`).join(", ")}`);
        return json({ ok: true, vaciadas: tablas.length, conservadas: CONSERVAR });
      }

      case "cargar": {
        const tabla = String(cuerpo.tabla ?? "");
        if (!ORDEN.includes(tabla)) return json({ error: `Tabla no permitida: ${tabla}` }, 400);
        const filas = cuerpo.filas;
        if (!Array.isArray(filas) || filas.length > MAX_FILAS) return json({ error: `"filas" debe ser una lista de a lo más ${MAX_FILAS} elementos` }, 400);
        if (filas.length === 0) return json({ tabla, enviadas: 0, insertadas: 0, existentes: 0 });
        const texto = JSON.stringify(filas);
        // jsonb_populate_recordset convierte cada fila al tipo exacto de la tabla (uuid, timestamptz, jsonb, arreglos).
        // OJO: el parámetro se declara pasando primero por text y recién después a jsonb. Si se declarara directo como jsonb, el driver
        // (postgres.js) detecta ese tipo y vuelve a codificar el texto como JSON: llega un texto suelto y falla con
        // "cannot call jsonb_populate_recordset on a non-array".
        const insertadas = tabla === "profiles"
          // El trigger on_auth_user_created ya creó un perfil por usuario: se completa con los datos del origen.
          ? await sql.unsafe(
              `insert into public."profiles" select * from jsonb_populate_recordset(null::public."profiles", $1::text::jsonb)
               on conflict (user_id) do update set id = excluded.id, display_name = excluded.display_name, created_at = excluded.created_at,
                 updated_at = excluded.updated_at, last_seen_at = excluded.last_seen_at, activity_status = excluded.activity_status,
                 current_section = excluded.current_section returning 1`,
              [texto],
            )
          : await sql.unsafe(
              `insert into public."${tabla}" select * from jsonb_populate_recordset(null::public."${tabla}", $1::text::jsonb) on conflict do nothing returning 1`,
              [texto],
            );
        return json({ tabla, enviadas: filas.length, insertadas: insertadas.length, existentes: filas.length - insertadas.length });
      }

      case "finalizar": {
        for (const [t, n] of TRIGGERS_PAUSABLES) await sql.unsafe(`alter table public."${t}" enable trigger "${n}"`);
        let secuencia: number | null = null;
        if (typeof cuerpo.secuencia === "number" && Number.isFinite(cuerpo.secuencia)) {
          const r = await sql`
            select setval('public.proyectos_numero_seq',
                          greatest(${Math.trunc(cuerpo.secuencia)}::bigint, coalesce((select max(numero) from public.proyectos), 0)::bigint, 1), true)::bigint::int as valor`;
          secuencia = r[0].valor;
        }
        return json({ ok: true, triggers_reactivados: TRIGGERS_PAUSABLES.map((x) => x[1]), secuencia });
      }

      default:
        return json({ error: `Acción desconocida: ${String(cuerpo.accion)}` }, 400);
    }
  } catch (e) {
    return json({ error: mensaje(e) }, 500);
  } finally {
    await sql.end({ timeout: 2 });
  }
});
