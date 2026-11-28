-- ESQUEMA COMPLETO para el proyecto NUEVO de Supabase (clcbobbubngjglnpptqa).
-- Reconstruye el esquema REAL de la base de producción de Lovable (bprwbhvhuetjnmsjqfcm) tal como estaba el 2026-11-06,
-- a partir de lecturas de solo lectura hechas vía el chat de Lovable (catálogos de Postgres). Solo estructura: NO contiene datos.
--
-- QUÉ NO INCLUYE (se hace aparte): usuarios de auth, datos, archivos de storage, funciones edge, secretos y la tarea programada (pg_cron).
-- CÓMO USARLO: ejecutarlo COMPLETO, una sola vez, en el SQL Editor del proyecto NUEVO, y solo con aprobación explícita del usuario.
-- NUNCA ejecutarlo en el proyecto de producción de Lovable.
--
-- Contenido: 60 tablas, 10 funciones, 138 restricciones, 28 índices, 14 triggers, 188 políticas RLS,
-- 6 buckets de storage con 16 políticas, 1 secuencia, 1 enum y la publicación realtime.

SET search_path = public;

-- ============================================================
-- 1. Extensiones (unaccent DEBE quedar en public)
-- ============================================================
CREATE EXTENSION IF NOT EXISTS unaccent WITH SCHEMA public;   -- OBLIGATORIO en public: sync_checklist_mentions llama unaccent() sin calificar
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA extensions;

-- ============================================================
-- 2. Tipo enum
-- ============================================================
CREATE TYPE public.app_role AS ENUM ('admin', 'usuario_tipo_1', 'usuario_tipo_2');

-- ============================================================
-- 3. Secuencia (antes de la tabla proyectos)
-- ============================================================
CREATE SEQUENCE public.proyectos_numero_seq AS integer START 1 INCREMENT 1 MINVALUE 1 MAXVALUE 2147483647 CACHE 1 NO CYCLE;

-- ============================================================
-- 4. Tablas (solo columnas; las llaves van en la sección 6)
-- ============================================================
CREATE TABLE public._dedup_contactos_backup_20260717 (
  id uuid,
  cliente_id uuid,
  contacto text,
  email text,
  telefono text,
  orden integer,
  created_at timestamp with time zone
);

CREATE TABLE public._dedup_contactos_map_20260717 (
  contacto_id uuid,
  canonico_id uuid
);

CREATE TABLE public._dedup_vinculos_backup_20260717 (
  id uuid,
  contacto_id uuid
);

CREATE TABLE public._fusion_clientes_20260717 (
  id uuid,
  categoria_id uuid,
  nombre text,
  contacto text,
  email text,
  telefono text,
  created_at timestamp with time zone,
  updated_at timestamp with time zone
);

CREATE TABLE public._fusion_contactos_20260717 (
  id uuid,
  cliente_id uuid,
  contacto text,
  email text,
  telefono text,
  orden integer,
  created_at timestamp with time zone
);

CREATE TABLE public._fusion_map_20260717 (
  cliente_id uuid,
  canonico_id uuid,
  nombre text,
  categoria_id uuid,
  es_duplicado boolean
);

CREATE TABLE public._fusion_vinculos_20260717 (
  id uuid,
  proyecto_id uuid,
  cliente_id uuid,
  created_at timestamp with time zone
);

CREATE TABLE public._fusion_vinculos_insertados_20260717 (
  id uuid
);

CREATE TABLE public._recup_clientes_backup_20260717 (
  registro_id uuid NOT NULL DEFAULT gen_random_uuid(),
  tipo text,
  ref_id uuid,
  creado_at timestamp with time zone DEFAULT now()
);

CREATE TABLE public.activity_log (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  entity_name text DEFAULT ''::text,
  details text DEFAULT ''::text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.admin_notas (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  titulo text NOT NULL DEFAULT ''::text,
  contenido text DEFAULT ''::text,
  prioridad text NOT NULL DEFAULT 'media'::text,
  estado text NOT NULL DEFAULT 'pendiente'::text,
  elemento_ruta text,
  elemento_selector text,
  elemento_info jsonb,
  imagenes text[] DEFAULT '{}'::text[],
  deleted_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

CREATE TABLE public.ai_provider_keys (
  provider text NOT NULL,
  api_key text NOT NULL,
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_by uuid
);

CREATE TABLE public.alerta_clasificaciones (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  alerta_id uuid NOT NULL,
  clasificacion_id uuid NOT NULL,
  subclasificacion_id uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.alertas (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  proyecto_id uuid NOT NULL,
  empresa_id uuid,
  texto text NOT NULL,
  usuario_responsable_id uuid NOT NULL,
  fecha_seguimiento date NOT NULL,
  completada boolean NOT NULL DEFAULT false,
  created_by uuid NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  titulo text NOT NULL DEFAULT ''::character varying,
  parent_alerta_id uuid,
  completed_by uuid,
  completed_at timestamp with time zone,
  updated_by uuid,
  deleted boolean NOT NULL DEFAULT false,
  deleted_by uuid,
  deleted_at timestamp with time zone,
  clasificacion_alerta_id uuid,
  subclasificacion_alerta_id uuid,
  categoria_proyecto_id uuid,
  subcategoria_proyecto_id uuid
);

CREATE TABLE public.app_settings (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  key text NOT NULL,
  value text NOT NULL DEFAULT ''::text,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.archivos_muestra (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  nombre text NOT NULL,
  path text NOT NULL,
  url text NOT NULL,
  uploaded_by text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.captadores (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  categoria_id uuid NOT NULL,
  nombre text NOT NULL,
  contacto text NOT NULL DEFAULT ''::text,
  email text NOT NULL DEFAULT ''::text,
  telefono text NOT NULL DEFAULT ''::text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  user_id uuid
);

CREATE TABLE public.categorias_cliente (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  nombre text NOT NULL,
  orden integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.categorias_proyecto (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  nombre text NOT NULL,
  color text NOT NULL DEFAULT '#6b7280'::text,
  orden integer NOT NULL DEFAULT 0,
  es_adjudicado boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  permite_fecha boolean NOT NULL DEFAULT false,
  boton_label text,
  boton_bg_color text,
  boton_text_color text
);

CREATE TABLE public.chat_preferences (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  sound_option text NOT NULL DEFAULT 'pop'::text,
  custom_sound_url text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.checklist_mention_reads (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  mention_id uuid NOT NULL,
  user_id uuid NOT NULL,
  read_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.checklist_mentions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  checklist_item_id uuid NOT NULL,
  mentioned_user_id uuid NOT NULL,
  proyecto_id uuid,
  empresa_id uuid,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.clasificaciones_alerta (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  nombre text NOT NULL,
  orden integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.clasificaciones_proyecto (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  nombre text NOT NULL,
  orden integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.clientes (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  categoria_id uuid NOT NULL,
  nombre text NOT NULL,
  contacto text NOT NULL DEFAULT ''::text,
  email text NOT NULL DEFAULT ''::text,
  telefono text NOT NULL DEFAULT ''::text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.condiciones_comerciales (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  empresa_id uuid NOT NULL,
  fee_fijo_mensual numeric NOT NULL DEFAULT 0,
  esquema_comision numeric NOT NULL DEFAULT 0,
  fecha_vigencia date NOT NULL DEFAULT now(),
  descripcion text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.contactos_captador (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  captador_id uuid NOT NULL,
  contacto text NOT NULL DEFAULT ''::text,
  email text NOT NULL DEFAULT ''::text,
  telefono text NOT NULL DEFAULT ''::text,
  orden integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.contactos_cliente (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  cliente_id uuid NOT NULL,
  contacto text NOT NULL DEFAULT ''::text,
  email text NOT NULL DEFAULT ''::text,
  telefono text NOT NULL DEFAULT ''::text,
  orden integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.conversation_participants (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL,
  user_id uuid NOT NULL,
  joined_at timestamp with time zone NOT NULL DEFAULT now(),
  last_read_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.conversations (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  project_id uuid,
  empresa_id uuid
);

CREATE TABLE public.delegaciones_alerta (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  delegante_id uuid NOT NULL,
  delegado_id uuid NOT NULL,
  otorgado_por uuid NOT NULL,
  fecha_inicio timestamp with time zone NOT NULL DEFAULT now(),
  fecha_fin timestamp with time zone NOT NULL,
  revocada boolean NOT NULL DEFAULT false,
  revocada_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.drive_files (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  project_folder_id uuid NOT NULL,
  drive_file_id text NOT NULL,
  drive_folder_id text,
  file_name text NOT NULL,
  mime_type text NOT NULL DEFAULT 'application/octet-stream'::text,
  file_size bigint NOT NULL DEFAULT 0,
  created_by uuid NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.empresa_checklist_items (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  empresa_id uuid,
  text text NOT NULL,
  is_completed boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  completed_at timestamp with time zone,
  completed_by uuid,
  parent_id uuid,
  proyecto_id uuid,
  created_by uuid
);

CREATE TABLE public.empresas (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  nombre text NOT NULL,
  estado text NOT NULL DEFAULT 'Activa'::text,
  fecha_inicio_relacion date NOT NULL DEFAULT now(),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  notas_atencion_especial text NOT NULL DEFAULT ''::text
);

CREATE TABLE public.estados_amc (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  nombre text NOT NULL,
  orden integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  color text NOT NULL DEFAULT '#6b7280'::text
);

CREATE TABLE public.estados_proyecto (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  nombre text NOT NULL,
  orden integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.folder_templates (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  parent_id uuid,
  orden integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  is_repo_comun boolean NOT NULL DEFAULT false
);

CREATE TABLE public.historial_estatus_empresa (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  proyecto_empresa_id uuid NOT NULL,
  categoria_id uuid,
  subcategoria_id uuid,
  monto_uf numeric NOT NULL DEFAULT 0,
  fecha date DEFAULT CURRENT_DATE,
  created_by uuid NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.hitos_proyecto_empresa_extra_rows (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  proyecto_empresa_id uuid NOT NULL,
  orden integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  created_by uuid NOT NULL
);

CREATE TABLE public.hitos_proyecto_empresa_values (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  proyecto_empresa_id uuid NOT NULL,
  row_id uuid,
  extra_row_id uuid,
  column_id uuid NOT NULL,
  valor text NOT NULL DEFAULT ''::text,
  created_by uuid NOT NULL,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.hitos_template_column_options (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  column_id uuid NOT NULL,
  valor text NOT NULL,
  orden integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.hitos_template_columns (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  nombre text NOT NULL,
  tipo text NOT NULL DEFAULT 'texto'::text,
  orden integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  checkbox_action text NOT NULL DEFAULT 'fijar_fecha_y_completar'::text,
  checkbox_color text NOT NULL DEFAULT '#22c55e'::text,
  editable_en_proyecto boolean NOT NULL DEFAULT true
);

CREATE TABLE public.hitos_template_row_defaults (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  row_id uuid NOT NULL,
  column_id uuid NOT NULL,
  valor text NOT NULL DEFAULT ''::text,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.hitos_template_rows (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  orden integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  parent_id uuid,
  color text
);

CREATE TABLE public.messages (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL,
  sender_id uuid NOT NULL,
  content text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  is_read boolean NOT NULL DEFAULT false
);

CREATE TABLE public.pending_sync (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  project_folder_id uuid NOT NULL,
  drive_folder_id text,
  file_name text NOT NULL,
  file_size bigint NOT NULL DEFAULT 0,
  mime_type text NOT NULL DEFAULT 'application/octet-stream'::text,
  storage_path text NOT NULL,
  status text NOT NULL DEFAULT 'pending'::text,
  error_message text,
  retry_count integer NOT NULL DEFAULT 0,
  created_by uuid NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  synced_at timestamp with time zone,
  drive_file_id text
);

CREATE TABLE public.profiles (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  display_name text NOT NULL DEFAULT ''::text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  last_seen_at timestamp with time zone,
  activity_status text,
  current_section text
);

CREATE TABLE public.project_folders (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  project_id uuid NOT NULL,
  parent_id uuid,
  template_id uuid,
  drive_folder_id text,
  orden integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  is_repo_comun boolean NOT NULL DEFAULT false
);

CREATE TABLE public.proyecto_captadores (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  proyecto_id uuid NOT NULL,
  captador_id uuid NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.proyecto_clientes (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  proyecto_id uuid NOT NULL,
  cliente_id uuid NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  contacto_id uuid
);

CREATE TABLE public.proyecto_empresas (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  proyecto_id uuid NOT NULL,
  empresa_id uuid NOT NULL,
  monto_cotizacion numeric DEFAULT 0,
  adjudicado boolean NOT NULL DEFAULT false,
  categoria_id uuid,
  subcategoria_id uuid,
  fecha_categoria date,
  ganado_presupuesto numeric,
  ganado_op text,
  ganado_fecha date,
  estado_amc text NOT NULL DEFAULT 'Proyecto'::text
);

CREATE TABLE public.proyectos (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  numero integer NOT NULL DEFAULT nextval('proyectos_numero_seq'::regclass),
  nombre text NOT NULL,
  direccion text NOT NULL DEFAULT ''::text,
  comuna text NOT NULL DEFAULT ''::text,
  estado_obra text NOT NULL DEFAULT ''::text,
  fecha_estado_obra date,
  estado_amc text NOT NULL DEFAULT 'Vigente'::text,
  adjudicado boolean NOT NULL DEFAULT false,
  monto_estimado numeric DEFAULT 0,
  arq_nombre text DEFAULT ''::text,
  arq_contacto text DEFAULT ''::text,
  arq_mail text DEFAULT ''::text,
  arq_telefono text DEFAULT ''::text,
  const_nombre text DEFAULT ''::text,
  const_contacto text DEFAULT ''::text,
  const_mail text DEFAULT ''::text,
  const_telefono text DEFAULT ''::text,
  ito_nombre text DEFAULT ''::text,
  ito_contacto text DEFAULT ''::text,
  ito_mail text DEFAULT ''::text,
  ito_telefono text DEFAULT ''::text,
  duenos_nombre text DEFAULT ''::text,
  duenos_contacto text DEFAULT ''::text,
  duenos_mail text DEFAULT ''::text,
  duenos_telefono text DEFAULT ''::text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  region text NOT NULL DEFAULT ''::text,
  notas text NOT NULL DEFAULT ''::text,
  fecha_ingreso date NOT NULL DEFAULT CURRENT_DATE,
  clasificacion_id uuid,
  nota_grupo text NOT NULL DEFAULT ''::text
);

CREATE TABLE public.subcategorias_proyecto (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  categoria_id uuid NOT NULL,
  nombre text NOT NULL,
  color text NOT NULL DEFAULT '#6b7280'::text,
  orden integer NOT NULL DEFAULT 0,
  es_adjudicado boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  boton_label text,
  boton_bg_color text,
  boton_text_color text
);

CREATE TABLE public.subclasificaciones_alerta (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  clasificacion_id uuid NOT NULL,
  nombre text NOT NULL,
  orden integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.titulos_alerta (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  nombre character varying(100) NOT NULL,
  orden integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.user_activity_thresholds (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  idle_minutes integer NOT NULL DEFAULT 5,
  offline_minutes integer NOT NULL DEFAULT 15,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.user_google_tokens (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  refresh_token text NOT NULL,
  access_token text,
  expires_at timestamp with time zone,
  scopes text DEFAULT 'calendar'::text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.user_permissions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  empresas_visibles uuid[],
  secciones_visibles text[],
  dashboard_widgets text[],
  puede_editar boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  secciones_solo_asignados text[] DEFAULT ARRAY['empresas'::text, 'proyectos'::text]
);

CREATE TABLE public.user_roles (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role app_role NOT NULL
);

CREATE TABLE public.ventas_proyecto_empresa (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  proyecto_empresa_id uuid NOT NULL,
  monto_uf numeric NOT NULL DEFAULT 0,
  descripcion text NOT NULL DEFAULT ''::text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  op text NOT NULL DEFAULT ''::text
);


-- ============================================================
-- 5. Funciones
-- ============================================================
CREATE OR REPLACE FUNCTION public.captador_add_empresas_visibles(_empresa_ids uuid[])
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _uid uuid := auth.uid();
  _existing uuid[];
  _merged uuid[];
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF NOT public.is_captador(_uid) THEN RAISE EXCEPTION 'Not a captador'; END IF;
  IF _empresa_ids IS NULL OR array_length(_empresa_ids, 1) IS NULL THEN RETURN; END IF;

  SELECT empresas_visibles INTO _existing FROM public.user_permissions WHERE user_id = _uid;

  IF _existing IS NULL THEN
    _merged := _empresa_ids;
  ELSE
    SELECT ARRAY(SELECT DISTINCT unnest(_existing || _empresa_ids)) INTO _merged;
  END IF;

  INSERT INTO public.user_permissions (user_id, empresas_visibles)
  VALUES (_uid, _merged)
  ON CONFLICT (user_id) DO UPDATE SET empresas_visibles = EXCLUDED.empresas_visibles;
END;
$function$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.profiles (user_id, display_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'display_name', NEW.email));
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role
  )
$function$;

CREATE OR REPLACE FUNCTION public.is_captador(_user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.captadores WHERE user_id = _user_id)
$function$;

CREATE OR REPLACE FUNCTION public.is_conversation_participant(_user_id uuid, _conversation_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.conversation_participants
    WHERE user_id = _user_id AND conversation_id = _conversation_id
  )
$function$;

CREATE OR REPLACE FUNCTION public.sync_checklist_mentions()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _token TEXT;
  _user_id UUID;
  _new_ids UUID[] := ARRAY[]::UUID[];
BEGIN
  -- Extract tokens like @abc123 (letters, digits, accents, underscore)
  FOR _token IN
    SELECT DISTINCT lower(unaccent(m[1]))
    FROM regexp_matches(COALESCE(NEW.text, ''), '@([A-Za-zÀ-ÿ0-9_]+)', 'g') AS m
  LOOP
    SELECT user_id INTO _user_id
    FROM public.profiles
    WHERE lower(unaccent(replace(display_name, ' ', ''))) = _token
    LIMIT 1;

    IF _user_id IS NOT NULL THEN
      _new_ids := array_append(_new_ids, _user_id);
    END IF;
  END LOOP;

  -- Delete mentions no longer present
  DELETE FROM public.checklist_mentions
  WHERE checklist_item_id = NEW.id
    AND NOT (mentioned_user_id = ANY(_new_ids));

  -- Insert new mentions
  IF array_length(_new_ids, 1) IS NOT NULL THEN
    INSERT INTO public.checklist_mentions (checklist_item_id, mentioned_user_id, proyecto_id, empresa_id, created_by)
    SELECT NEW.id, uid, NEW.proyecto_id, NEW.empresa_id, NEW.created_by
    FROM unnest(_new_ids) AS uid
    ON CONFLICT (checklist_item_id, mentioned_user_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_captador_full(p_id uuid, p_categoria_id uuid, p_nombre text, p_contactos jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  UPDATE public.captadores
     SET categoria_id = p_categoria_id,
         nombre = p_nombre
   WHERE id = p_id;

  DELETE FROM public.contactos_captador WHERE captador_id = p_id;

  IF p_contactos IS NOT NULL AND jsonb_array_length(p_contactos) > 0 THEN
    INSERT INTO public.contactos_captador (captador_id, contacto, email, telefono, orden)
    SELECT p_id,
           COALESCE(elem->>'contacto', ''),
           COALESCE(elem->>'email', ''),
           COALESCE(elem->>'telefono', ''),
           (ord - 1)::int
      FROM jsonb_array_elements(p_contactos) WITH ORDINALITY AS t(elem, ord);
  END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_cliente_full(p_id uuid, p_categoria_id uuid, p_nombre text, p_contactos jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  UPDATE public.clientes
     SET categoria_id = p_categoria_id,
         nombre = p_nombre
   WHERE id = p_id;

  DELETE FROM public.contactos_cliente WHERE cliente_id = p_id;

  IF p_contactos IS NOT NULL AND jsonb_array_length(p_contactos) > 0 THEN
    INSERT INTO public.contactos_cliente (cliente_id, contacto, email, telefono, orden)
    SELECT p_id,
           COALESCE(elem->>'contacto', ''),
           COALESCE(elem->>'email', ''),
           COALESCE(elem->>'telefono', ''),
           (ord - 1)::int
      FROM jsonb_array_elements(p_contactos) WITH ORDINALITY AS t(elem, ord);
  END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$function$;

CREATE OR REPLACE FUNCTION public.sync_proyecto_clientes_from_text()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  cat_arq    uuid;
  cat_const  uuid;
  cat_ito    uuid;
  cat_duenos uuid;
  rec        record;
  v_cliente_id uuid;
begin
  select id into cat_arq    from public.categorias_cliente where nombre='Arquitectura' limit 1;
  select id into cat_const  from public.categorias_cliente where nombre='Constructora' limit 1;
  select id into cat_ito    from public.categorias_cliente where nombre='ITO'          limit 1;
  select id into cat_duenos from public.categorias_cliente where nombre='Dueños'       limit 1;

  for rec in
    select categoria_id, btrim(nombre_firma) as nombre_firma from (
      select cat_arq    as categoria_id, x as nombre_firma from unnest(string_to_array(coalesce(NEW.arq_nombre,''),   ' / ')) x
      union all
      select cat_const,  x from unnest(string_to_array(coalesce(NEW.const_nombre,''),  ' / ')) x
      union all
      select cat_ito,    x from unnest(string_to_array(coalesce(NEW.ito_nombre,''),    ' / ')) x
      union all
      select cat_duenos, x from unnest(string_to_array(coalesce(NEW.duenos_nombre,''), ' / ')) x
    ) s
    where s.categoria_id is not null
      and btrim(s.nombre_firma) ~ '[A-Za-zÁÉÍÓÚÑáéíóúñ]'
  loop
    select id into v_cliente_id
    from public.clientes
    where categoria_id = rec.categoria_id and lower(btrim(nombre)) = lower(rec.nombre_firma)
    order by id
    limit 1;

    if v_cliente_id is null then
      insert into public.clientes (categoria_id, nombre)
      values (rec.categoria_id, rec.nombre_firma)
      returning id into v_cliente_id;
    end if;

    insert into public.proyecto_clientes (proyecto_id, cliente_id)
    values (NEW.id, v_cliente_id)
    on conflict (proyecto_id, cliente_id) do nothing;
  end loop;

  return NEW;
end;
$function$;


-- ============================================================
-- 6. Restricciones: primarias, únicas, checks y foráneas (en ese orden)
-- ============================================================
ALTER TABLE public._recup_clientes_backup_20260717 ADD CONSTRAINT _recup_clientes_backup_20260717_pkey PRIMARY KEY (registro_id);
ALTER TABLE public.activity_log ADD CONSTRAINT activity_log_pkey PRIMARY KEY (id);
ALTER TABLE public.admin_notas ADD CONSTRAINT admin_notas_pkey PRIMARY KEY (id);
ALTER TABLE public.ai_provider_keys ADD CONSTRAINT ai_provider_keys_pkey PRIMARY KEY (provider);
ALTER TABLE public.alerta_clasificaciones ADD CONSTRAINT alerta_clasificaciones_pkey PRIMARY KEY (id);
ALTER TABLE public.alertas ADD CONSTRAINT alertas_pkey PRIMARY KEY (id);
ALTER TABLE public.app_settings ADD CONSTRAINT app_settings_pkey PRIMARY KEY (id);
ALTER TABLE public.archivos_muestra ADD CONSTRAINT archivos_muestra_pkey PRIMARY KEY (id);
ALTER TABLE public.captadores ADD CONSTRAINT captadores_pkey PRIMARY KEY (id);
ALTER TABLE public.categorias_cliente ADD CONSTRAINT categorias_cliente_pkey PRIMARY KEY (id);
ALTER TABLE public.categorias_proyecto ADD CONSTRAINT categorias_proyecto_pkey PRIMARY KEY (id);
ALTER TABLE public.chat_preferences ADD CONSTRAINT chat_preferences_pkey PRIMARY KEY (id);
ALTER TABLE public.checklist_mention_reads ADD CONSTRAINT checklist_mention_reads_pkey PRIMARY KEY (id);
ALTER TABLE public.checklist_mentions ADD CONSTRAINT checklist_mentions_pkey PRIMARY KEY (id);
ALTER TABLE public.clasificaciones_alerta ADD CONSTRAINT clasificaciones_alerta_pkey PRIMARY KEY (id);
ALTER TABLE public.clasificaciones_proyecto ADD CONSTRAINT clasificaciones_proyecto_pkey PRIMARY KEY (id);
ALTER TABLE public.clientes ADD CONSTRAINT clientes_pkey PRIMARY KEY (id);
ALTER TABLE public.condiciones_comerciales ADD CONSTRAINT condiciones_comerciales_pkey PRIMARY KEY (id);
ALTER TABLE public.contactos_captador ADD CONSTRAINT contactos_captador_pkey PRIMARY KEY (id);
ALTER TABLE public.contactos_cliente ADD CONSTRAINT contactos_cliente_pkey PRIMARY KEY (id);
ALTER TABLE public.conversation_participants ADD CONSTRAINT conversation_participants_pkey PRIMARY KEY (id);
ALTER TABLE public.conversations ADD CONSTRAINT conversations_pkey PRIMARY KEY (id);
ALTER TABLE public.delegaciones_alerta ADD CONSTRAINT delegaciones_alerta_pkey PRIMARY KEY (id);
ALTER TABLE public.drive_files ADD CONSTRAINT drive_files_pkey PRIMARY KEY (id);
ALTER TABLE public.empresa_checklist_items ADD CONSTRAINT empresa_checklist_items_pkey PRIMARY KEY (id);
ALTER TABLE public.empresas ADD CONSTRAINT empresas_pkey PRIMARY KEY (id);
ALTER TABLE public.estados_amc ADD CONSTRAINT estados_amc_pkey PRIMARY KEY (id);
ALTER TABLE public.estados_proyecto ADD CONSTRAINT estados_proyecto_pkey PRIMARY KEY (id);
ALTER TABLE public.folder_templates ADD CONSTRAINT folder_templates_pkey PRIMARY KEY (id);
ALTER TABLE public.historial_estatus_empresa ADD CONSTRAINT historial_estatus_empresa_pkey PRIMARY KEY (id);
ALTER TABLE public.hitos_proyecto_empresa_extra_rows ADD CONSTRAINT hitos_proyecto_empresa_extra_rows_pkey PRIMARY KEY (id);
ALTER TABLE public.hitos_proyecto_empresa_values ADD CONSTRAINT hitos_proyecto_empresa_values_pkey PRIMARY KEY (id);
ALTER TABLE public.hitos_template_column_options ADD CONSTRAINT hitos_template_column_options_pkey PRIMARY KEY (id);
ALTER TABLE public.hitos_template_columns ADD CONSTRAINT hitos_template_columns_pkey PRIMARY KEY (id);
ALTER TABLE public.hitos_template_row_defaults ADD CONSTRAINT hitos_template_row_defaults_pkey PRIMARY KEY (id);
ALTER TABLE public.hitos_template_rows ADD CONSTRAINT hitos_template_rows_pkey PRIMARY KEY (id);
ALTER TABLE public.messages ADD CONSTRAINT messages_pkey PRIMARY KEY (id);
ALTER TABLE public.pending_sync ADD CONSTRAINT pending_sync_pkey PRIMARY KEY (id);
ALTER TABLE public.profiles ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);
ALTER TABLE public.project_folders ADD CONSTRAINT project_folders_pkey PRIMARY KEY (id);
ALTER TABLE public.proyecto_captadores ADD CONSTRAINT proyecto_captadores_pkey PRIMARY KEY (id);
ALTER TABLE public.proyecto_clientes ADD CONSTRAINT proyecto_clientes_pkey PRIMARY KEY (id);
ALTER TABLE public.proyecto_empresas ADD CONSTRAINT proyecto_empresas_pkey PRIMARY KEY (id);
ALTER TABLE public.proyectos ADD CONSTRAINT proyectos_pkey PRIMARY KEY (id);
ALTER TABLE public.subcategorias_proyecto ADD CONSTRAINT subcategorias_proyecto_pkey PRIMARY KEY (id);
ALTER TABLE public.subclasificaciones_alerta ADD CONSTRAINT subclasificaciones_alerta_pkey PRIMARY KEY (id);
ALTER TABLE public.titulos_alerta ADD CONSTRAINT titulos_alerta_pkey PRIMARY KEY (id);
ALTER TABLE public.user_activity_thresholds ADD CONSTRAINT user_activity_thresholds_pkey PRIMARY KEY (id);
ALTER TABLE public.user_google_tokens ADD CONSTRAINT user_google_tokens_pkey PRIMARY KEY (id);
ALTER TABLE public.user_permissions ADD CONSTRAINT user_permissions_pkey PRIMARY KEY (id);
ALTER TABLE public.user_roles ADD CONSTRAINT user_roles_pkey PRIMARY KEY (id);
ALTER TABLE public.ventas_proyecto_empresa ADD CONSTRAINT ventas_proyecto_empresa_pkey PRIMARY KEY (id);
ALTER TABLE public.app_settings ADD CONSTRAINT app_settings_key_key UNIQUE (key);
ALTER TABLE public.app_settings ADD CONSTRAINT app_settings_key_unique UNIQUE (key);
ALTER TABLE public.chat_preferences ADD CONSTRAINT chat_preferences_user_unique UNIQUE (user_id);
ALTER TABLE public.checklist_mention_reads ADD CONSTRAINT checklist_mention_reads_mention_id_user_id_key UNIQUE (mention_id, user_id);
ALTER TABLE public.checklist_mentions ADD CONSTRAINT checklist_mentions_checklist_item_id_mentioned_user_id_key UNIQUE (checklist_item_id, mentioned_user_id);
ALTER TABLE public.delegaciones_alerta ADD CONSTRAINT delegaciones_alerta_delegante_id_delegado_id_key UNIQUE (delegante_id, delegado_id);
ALTER TABLE public.hitos_template_row_defaults ADD CONSTRAINT hitos_template_row_defaults_row_id_column_id_key UNIQUE (row_id, column_id);
ALTER TABLE public.profiles ADD CONSTRAINT profiles_user_id_key UNIQUE (user_id);
ALTER TABLE public.proyecto_captadores ADD CONSTRAINT proyecto_captadores_proyecto_id_captador_id_key UNIQUE (proyecto_id, captador_id);
ALTER TABLE public.proyecto_clientes ADD CONSTRAINT proyecto_clientes_proyecto_id_cliente_id_key UNIQUE (proyecto_id, cliente_id);
ALTER TABLE public.proyecto_empresas ADD CONSTRAINT proyecto_empresas_proyecto_id_empresa_id_key UNIQUE (proyecto_id, empresa_id);
ALTER TABLE public.user_activity_thresholds ADD CONSTRAINT user_activity_thresholds_user_id_key UNIQUE (user_id);
ALTER TABLE public.user_google_tokens ADD CONSTRAINT user_google_tokens_user_id_key UNIQUE (user_id);
ALTER TABLE public.user_permissions ADD CONSTRAINT user_permissions_user_id_key UNIQUE (user_id);
ALTER TABLE public.user_roles ADD CONSTRAINT user_roles_user_id_role_key UNIQUE (user_id, role);
ALTER TABLE public.admin_notas ADD CONSTRAINT admin_notas_estado_check CHECK ((estado = ANY (ARRAY['pendiente'::text, 'en_progreso'::text, 'resuelto'::text])));
ALTER TABLE public.admin_notas ADD CONSTRAINT admin_notas_prioridad_check CHECK ((prioridad = ANY (ARRAY['baja'::text, 'media'::text, 'alta'::text, 'critica'::text])));
ALTER TABLE public.chat_preferences ADD CONSTRAINT chat_preferences_sound_option_check CHECK ((sound_option = ANY (ARRAY['pop'::text, 'icq'::text, 'bell'::text, 'ding'::text, 'mute'::text, 'custom'::text])));
ALTER TABLE public.empresa_checklist_items ADD CONSTRAINT empresa_checklist_items_scope_chk CHECK (((empresa_id IS NOT NULL) OR (proyecto_id IS NOT NULL)));
ALTER TABLE public.empresas ADD CONSTRAINT empresas_estado_check CHECK ((estado = ANY (ARRAY['Activa'::text, 'Inactiva'::text])));
ALTER TABLE public.hitos_proyecto_empresa_values ADD CONSTRAINT hitos_proyecto_empresa_values_check CHECK (((row_id IS NOT NULL) OR (extra_row_id IS NOT NULL)));
ALTER TABLE public.hitos_template_columns ADD CONSTRAINT hitos_template_columns_checkbox_action_check CHECK ((checkbox_action = ANY (ARRAY['fijar_fecha_y_completar'::text, 'solo_fecha'::text, 'solo_completar'::text, 'descartar'::text])));
ALTER TABLE public.hitos_template_columns ADD CONSTRAINT hitos_template_columns_tipo_check CHECK ((tipo = ANY (ARRAY['texto'::text, 'select'::text, 'fecha'::text, 'checkbox'::text])));
ALTER TABLE public.admin_notas ADD CONSTRAINT admin_notas_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.ai_provider_keys ADD CONSTRAINT ai_provider_keys_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id);
ALTER TABLE public.alerta_clasificaciones ADD CONSTRAINT alerta_clasificaciones_alerta_id_fkey FOREIGN KEY (alerta_id) REFERENCES alertas(id) ON DELETE CASCADE;
ALTER TABLE public.alerta_clasificaciones ADD CONSTRAINT alerta_clasificaciones_clasificacion_id_fkey FOREIGN KEY (clasificacion_id) REFERENCES clasificaciones_alerta(id) ON DELETE CASCADE;
ALTER TABLE public.alerta_clasificaciones ADD CONSTRAINT alerta_clasificaciones_subclasificacion_id_fkey FOREIGN KEY (subclasificacion_id) REFERENCES subclasificaciones_alerta(id) ON DELETE SET NULL;
ALTER TABLE public.alertas ADD CONSTRAINT alertas_categoria_proyecto_id_fkey FOREIGN KEY (categoria_proyecto_id) REFERENCES categorias_proyecto(id) ON DELETE SET NULL;
ALTER TABLE public.alertas ADD CONSTRAINT alertas_clasificacion_alerta_id_fkey FOREIGN KEY (clasificacion_alerta_id) REFERENCES clasificaciones_alerta(id) ON DELETE SET NULL;
ALTER TABLE public.alertas ADD CONSTRAINT alertas_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE SET NULL;
ALTER TABLE public.alertas ADD CONSTRAINT alertas_parent_alerta_id_fkey FOREIGN KEY (parent_alerta_id) REFERENCES alertas(id) ON DELETE SET NULL;
ALTER TABLE public.alertas ADD CONSTRAINT alertas_proyecto_id_fkey FOREIGN KEY (proyecto_id) REFERENCES proyectos(id) ON DELETE CASCADE;
ALTER TABLE public.alertas ADD CONSTRAINT alertas_subcategoria_proyecto_id_fkey FOREIGN KEY (subcategoria_proyecto_id) REFERENCES subcategorias_proyecto(id) ON DELETE SET NULL;
ALTER TABLE public.alertas ADD CONSTRAINT alertas_subclasificacion_alerta_id_fkey FOREIGN KEY (subclasificacion_alerta_id) REFERENCES subclasificaciones_alerta(id) ON DELETE SET NULL;
ALTER TABLE public.captadores ADD CONSTRAINT captadores_categoria_id_fkey FOREIGN KEY (categoria_id) REFERENCES categorias_cliente(id);
ALTER TABLE public.captadores ADD CONSTRAINT captadores_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.chat_preferences ADD CONSTRAINT chat_preferences_user_fkey FOREIGN KEY (user_id) REFERENCES profiles(user_id) ON DELETE CASCADE;
ALTER TABLE public.checklist_mention_reads ADD CONSTRAINT checklist_mention_reads_mention_id_fkey FOREIGN KEY (mention_id) REFERENCES checklist_mentions(id) ON DELETE CASCADE;
ALTER TABLE public.checklist_mentions ADD CONSTRAINT checklist_mentions_checklist_item_id_fkey FOREIGN KEY (checklist_item_id) REFERENCES empresa_checklist_items(id) ON DELETE CASCADE;
ALTER TABLE public.clientes ADD CONSTRAINT clientes_categoria_id_fkey FOREIGN KEY (categoria_id) REFERENCES categorias_cliente(id) ON DELETE CASCADE;
ALTER TABLE public.condiciones_comerciales ADD CONSTRAINT condiciones_comerciales_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE;
ALTER TABLE public.contactos_captador ADD CONSTRAINT contactos_captador_captador_id_fkey FOREIGN KEY (captador_id) REFERENCES captadores(id) ON DELETE CASCADE;
ALTER TABLE public.contactos_cliente ADD CONSTRAINT contactos_cliente_cliente_id_fkey FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE CASCADE;
ALTER TABLE public.conversation_participants ADD CONSTRAINT conversation_participants_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE;
ALTER TABLE public.conversations ADD CONSTRAINT conversations_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE SET NULL;
ALTER TABLE public.conversations ADD CONSTRAINT conversations_project_id_fkey FOREIGN KEY (project_id) REFERENCES proyectos(id) ON DELETE CASCADE;
ALTER TABLE public.drive_files ADD CONSTRAINT drive_files_project_folder_id_fkey FOREIGN KEY (project_folder_id) REFERENCES project_folders(id) ON DELETE CASCADE;
ALTER TABLE public.empresa_checklist_items ADD CONSTRAINT empresa_checklist_items_completed_by_fkey FOREIGN KEY (completed_by) REFERENCES auth.users(id);
ALTER TABLE public.empresa_checklist_items ADD CONSTRAINT empresa_checklist_items_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.empresa_checklist_items ADD CONSTRAINT empresa_checklist_items_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE;
ALTER TABLE public.empresa_checklist_items ADD CONSTRAINT empresa_checklist_items_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES empresa_checklist_items(id) ON DELETE SET NULL;
ALTER TABLE public.empresa_checklist_items ADD CONSTRAINT empresa_checklist_items_proyecto_id_fkey FOREIGN KEY (proyecto_id) REFERENCES proyectos(id) ON DELETE CASCADE;
ALTER TABLE public.folder_templates ADD CONSTRAINT folder_templates_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES folder_templates(id) ON DELETE CASCADE;
ALTER TABLE public.historial_estatus_empresa ADD CONSTRAINT historial_estatus_empresa_categoria_id_fkey FOREIGN KEY (categoria_id) REFERENCES categorias_proyecto(id) ON DELETE SET NULL;
ALTER TABLE public.historial_estatus_empresa ADD CONSTRAINT historial_estatus_empresa_proyecto_empresa_id_fkey FOREIGN KEY (proyecto_empresa_id) REFERENCES proyecto_empresas(id) ON DELETE CASCADE;
ALTER TABLE public.historial_estatus_empresa ADD CONSTRAINT historial_estatus_empresa_subcategoria_id_fkey FOREIGN KEY (subcategoria_id) REFERENCES subcategorias_proyecto(id) ON DELETE SET NULL;
ALTER TABLE public.hitos_proyecto_empresa_extra_rows ADD CONSTRAINT hitos_proyecto_empresa_extra_rows_proyecto_empresa_id_fkey FOREIGN KEY (proyecto_empresa_id) REFERENCES proyecto_empresas(id) ON DELETE CASCADE;
ALTER TABLE public.hitos_proyecto_empresa_values ADD CONSTRAINT hitos_proyecto_empresa_values_column_id_fkey FOREIGN KEY (column_id) REFERENCES hitos_template_columns(id) ON DELETE CASCADE;
ALTER TABLE public.hitos_proyecto_empresa_values ADD CONSTRAINT hitos_proyecto_empresa_values_extra_row_id_fkey FOREIGN KEY (extra_row_id) REFERENCES hitos_proyecto_empresa_extra_rows(id) ON DELETE CASCADE;
ALTER TABLE public.hitos_proyecto_empresa_values ADD CONSTRAINT hitos_proyecto_empresa_values_proyecto_empresa_id_fkey FOREIGN KEY (proyecto_empresa_id) REFERENCES proyecto_empresas(id) ON DELETE CASCADE;
ALTER TABLE public.hitos_proyecto_empresa_values ADD CONSTRAINT hitos_proyecto_empresa_values_row_id_fkey FOREIGN KEY (row_id) REFERENCES hitos_template_rows(id) ON DELETE CASCADE;
ALTER TABLE public.hitos_template_column_options ADD CONSTRAINT hitos_template_column_options_column_id_fkey FOREIGN KEY (column_id) REFERENCES hitos_template_columns(id) ON DELETE CASCADE;
ALTER TABLE public.hitos_template_row_defaults ADD CONSTRAINT hitos_template_row_defaults_column_id_fkey FOREIGN KEY (column_id) REFERENCES hitos_template_columns(id) ON DELETE CASCADE;
ALTER TABLE public.hitos_template_row_defaults ADD CONSTRAINT hitos_template_row_defaults_row_id_fkey FOREIGN KEY (row_id) REFERENCES hitos_template_rows(id) ON DELETE CASCADE;
ALTER TABLE public.hitos_template_rows ADD CONSTRAINT hitos_template_rows_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES hitos_template_rows(id) ON DELETE CASCADE;
ALTER TABLE public.messages ADD CONSTRAINT messages_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE;
ALTER TABLE public.pending_sync ADD CONSTRAINT pending_sync_project_folder_id_fkey FOREIGN KEY (project_folder_id) REFERENCES project_folders(id) ON DELETE CASCADE;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.project_folders ADD CONSTRAINT project_folders_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES project_folders(id) ON DELETE CASCADE;
ALTER TABLE public.project_folders ADD CONSTRAINT project_folders_project_id_fkey FOREIGN KEY (project_id) REFERENCES proyectos(id) ON DELETE CASCADE;
ALTER TABLE public.project_folders ADD CONSTRAINT project_folders_template_id_fkey FOREIGN KEY (template_id) REFERENCES folder_templates(id) ON DELETE SET NULL;
ALTER TABLE public.proyecto_captadores ADD CONSTRAINT proyecto_captadores_captador_id_fkey FOREIGN KEY (captador_id) REFERENCES captadores(id) ON DELETE CASCADE;
ALTER TABLE public.proyecto_captadores ADD CONSTRAINT proyecto_captadores_proyecto_id_fkey FOREIGN KEY (proyecto_id) REFERENCES proyectos(id) ON DELETE CASCADE;
ALTER TABLE public.proyecto_clientes ADD CONSTRAINT proyecto_clientes_cliente_id_fkey FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE CASCADE;
ALTER TABLE public.proyecto_clientes ADD CONSTRAINT proyecto_clientes_contacto_id_fkey FOREIGN KEY (contacto_id) REFERENCES contactos_cliente(id) ON DELETE SET NULL;
ALTER TABLE public.proyecto_clientes ADD CONSTRAINT proyecto_clientes_proyecto_id_fkey FOREIGN KEY (proyecto_id) REFERENCES proyectos(id) ON DELETE CASCADE;
ALTER TABLE public.proyecto_empresas ADD CONSTRAINT proyecto_empresas_categoria_id_fkey FOREIGN KEY (categoria_id) REFERENCES categorias_proyecto(id) ON DELETE SET NULL;
ALTER TABLE public.proyecto_empresas ADD CONSTRAINT proyecto_empresas_empresa_id_fkey FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE;
ALTER TABLE public.proyecto_empresas ADD CONSTRAINT proyecto_empresas_proyecto_id_fkey FOREIGN KEY (proyecto_id) REFERENCES proyectos(id) ON DELETE CASCADE;
ALTER TABLE public.proyecto_empresas ADD CONSTRAINT proyecto_empresas_subcategoria_id_fkey FOREIGN KEY (subcategoria_id) REFERENCES subcategorias_proyecto(id) ON DELETE SET NULL;
ALTER TABLE public.proyectos ADD CONSTRAINT proyectos_clasificacion_id_fkey FOREIGN KEY (clasificacion_id) REFERENCES clasificaciones_proyecto(id) ON DELETE SET NULL;
ALTER TABLE public.subcategorias_proyecto ADD CONSTRAINT subcategorias_proyecto_categoria_id_fkey FOREIGN KEY (categoria_id) REFERENCES categorias_proyecto(id) ON DELETE CASCADE;
ALTER TABLE public.subclasificaciones_alerta ADD CONSTRAINT subclasificaciones_alerta_clasificacion_id_fkey FOREIGN KEY (clasificacion_id) REFERENCES clasificaciones_alerta(id) ON DELETE CASCADE;
ALTER TABLE public.user_roles ADD CONSTRAINT user_roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.ventas_proyecto_empresa ADD CONSTRAINT ventas_proyecto_empresa_proyecto_empresa_id_fkey FOREIGN KEY (proyecto_empresa_id) REFERENCES proyecto_empresas(id) ON DELETE CASCADE;

-- ============================================================
-- 7. Índices
-- ============================================================
CREATE INDEX idx_activity_log_created_at ON public.activity_log USING btree (created_at);
CREATE INDEX idx_activity_log_user_id ON public.activity_log USING btree (user_id);
CREATE UNIQUE INDEX uq_alerta_clasif ON public.alerta_clasificaciones USING btree (alerta_id, clasificacion_id, COALESCE(subclasificacion_id, '00000000-0000-0000-0000-000000000000'::uuid));
CREATE INDEX idx_alertas_not_deleted ON public.alertas USING btree (deleted) WHERE (deleted = false);
CREATE INDEX idx_alertas_parent ON public.alertas USING btree (parent_alerta_id) WHERE (parent_alerta_id IS NOT NULL);
CREATE UNIQUE INDEX captadores_user_id_unique ON public.captadores USING btree (user_id) WHERE (user_id IS NOT NULL);
CREATE INDEX idx_mention_reads_user ON public.checklist_mention_reads USING btree (user_id);
CREATE INDEX idx_checklist_mentions_item ON public.checklist_mentions USING btree (checklist_item_id);
CREATE INDEX idx_checklist_mentions_user ON public.checklist_mentions USING btree (mentioned_user_id);
CREATE INDEX idx_condiciones_empresa ON public.condiciones_comerciales USING btree (empresa_id, fecha_vigencia DESC);
CREATE INDEX idx_conversation_participants_conversation_id ON public.conversation_participants USING btree (conversation_id);
CREATE INDEX idx_conversation_participants_user_id ON public.conversation_participants USING btree (user_id);
CREATE INDEX idx_conversations_empresa_id ON public.conversations USING btree (empresa_id);
CREATE INDEX idx_conversations_project_id ON public.conversations USING btree (project_id);
CREATE INDEX idx_conversations_updated_at ON public.conversations USING btree (updated_at DESC);
CREATE INDEX idx_empresa_checklist_empresa ON public.empresa_checklist_items USING btree (empresa_id);
CREATE INDEX idx_empresa_checklist_proyecto ON public.empresa_checklist_items USING btree (proyecto_id);
CREATE INDEX idx_historial_estatus_empresa_pe ON public.historial_estatus_empresa USING btree (proyecto_empresa_id);
CREATE INDEX hitos_values_pe_idx ON public.hitos_proyecto_empresa_values USING btree (proyecto_empresa_id);
CREATE UNIQUE INDEX hitos_values_unique_extra ON public.hitos_proyecto_empresa_values USING btree (proyecto_empresa_id, extra_row_id, column_id) WHERE (extra_row_id IS NOT NULL);
CREATE UNIQUE INDEX hitos_values_unique_template ON public.hitos_proyecto_empresa_values USING btree (proyecto_empresa_id, row_id, column_id) WHERE (row_id IS NOT NULL);
CREATE INDEX idx_hitos_template_row_defaults_col ON public.hitos_template_row_defaults USING btree (column_id);
CREATE INDEX idx_hitos_template_row_defaults_row ON public.hitos_template_row_defaults USING btree (row_id);
CREATE INDEX idx_hitos_template_rows_parent ON public.hitos_template_rows USING btree (parent_id);
CREATE INDEX idx_messages_conversation_created ON public.messages USING btree (conversation_id, created_at);
CREATE INDEX idx_messages_conversation_id ON public.messages USING btree (conversation_id, created_at);
CREATE INDEX idx_messages_is_read ON public.messages USING btree (conversation_id, is_read);
CREATE INDEX idx_ventas_proyecto_empresa ON public.ventas_proyecto_empresa USING btree (proyecto_empresa_id);

-- ============================================================
-- 8. Triggers (los 14 reales, todos habilitados)
-- ============================================================
CREATE TRIGGER update_admin_notas_updated_at BEFORE UPDATE ON public.admin_notas FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_alertas_updated_at BEFORE UPDATE ON public.alertas FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_captadores_updated_at BEFORE UPDATE ON public.captadores FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER trg_chat_preferences_updated_at BEFORE UPDATE ON public.chat_preferences FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_clientes_updated_at BEFORE UPDATE ON public.clientes FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER trg_sync_checklist_mentions_ins AFTER INSERT ON public.empresa_checklist_items FOR EACH ROW EXECUTE FUNCTION sync_checklist_mentions();
CREATE TRIGGER trg_sync_checklist_mentions_upd AFTER UPDATE OF text ON public.empresa_checklist_items FOR EACH ROW WHEN ((old.text IS DISTINCT FROM new.text)) EXECUTE FUNCTION sync_checklist_mentions();
CREATE TRIGGER update_empresas_updated_at BEFORE UPDATE ON public.empresas FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER hitos_values_updated_at BEFORE UPDATE ON public.hitos_proyecto_empresa_values FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER trg_sync_proyecto_clientes AFTER INSERT OR UPDATE OF arq_nombre, const_nombre, ito_nombre, duenos_nombre ON public.proyectos FOR EACH ROW EXECUTE FUNCTION sync_proyecto_clientes_from_text();
CREATE TRIGGER update_proyectos_updated_at BEFORE UPDATE ON public.proyectos FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_user_permissions_updated_at BEFORE UPDATE ON public.user_permissions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ============================================================
-- 9. Row Level Security habilitado en las 60 tablas (ninguna con FORCE)
-- ============================================================
ALTER TABLE public._dedup_contactos_backup_20260717 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public._dedup_contactos_map_20260717 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public._dedup_vinculos_backup_20260717 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public._fusion_clientes_20260717 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public._fusion_contactos_20260717 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public._fusion_map_20260717 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public._fusion_vinculos_20260717 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public._fusion_vinculos_insertados_20260717 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public._recup_clientes_backup_20260717 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_notas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_provider_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alerta_clasificaciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alertas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.archivos_muestra ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.captadores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categorias_cliente ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categorias_proyecto ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.checklist_mention_reads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.checklist_mentions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clasificaciones_alerta ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clasificaciones_proyecto ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.condiciones_comerciales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contactos_captador ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contactos_cliente ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delegaciones_alerta ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.drive_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.empresa_checklist_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.empresas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.estados_amc ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.estados_proyecto ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.folder_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.historial_estatus_empresa ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hitos_proyecto_empresa_extra_rows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hitos_proyecto_empresa_values ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hitos_template_column_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hitos_template_columns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hitos_template_row_defaults ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hitos_template_rows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pending_sync ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_folders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.proyecto_captadores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.proyecto_clientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.proyecto_empresas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.proyectos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subcategorias_proyecto ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subclasificaciones_alerta ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.titulos_alerta ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_activity_thresholds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_google_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ventas_proyecto_empresa ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- 10. Políticas RLS (188), copiadas tal cual de producción
-- ============================================================
CREATE POLICY "admin_all" ON public._dedup_contactos_backup_20260717 AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "admin_all" ON public._dedup_contactos_map_20260717 AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "admin_all" ON public._dedup_vinculos_backup_20260717 AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "admin_all_fusion_clientes" ON public._fusion_clientes_20260717 AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "admin_all_fusion_contactos" ON public._fusion_contactos_20260717 AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "admin_all_fusion_map" ON public._fusion_map_20260717 AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "admin_all_fusion_vinculos" ON public._fusion_vinculos_20260717 AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "admin_all_fusion_vinc_ins" ON public._fusion_vinculos_insertados_20260717 AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "admin_all_recup_clientes" ON public._recup_clientes_backup_20260717 AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can delete activity_log" ON public.activity_log AS PERMISSIVE FOR DELETE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can read activity_log" ON public.activity_log AS PERMISSIVE FOR SELECT TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Users can insert own activity" ON public.activity_log AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));
CREATE POLICY "Admin manages notes" ON public.admin_notas AS PERMISSIVE FOR ALL TO authenticated USING ((EXISTS ( SELECT 1 FROM user_roles WHERE ((user_roles.user_id = auth.uid()) AND (user_roles.role = 'admin'::app_role))))) WITH CHECK ((EXISTS ( SELECT 1 FROM user_roles WHERE ((user_roles.user_id = auth.uid()) AND (user_roles.role = 'admin'::app_role)))));
CREATE POLICY "Users can read own admin notas" ON public.admin_notas AS PERMISSIVE FOR SELECT TO authenticated USING ((auth.uid() = user_id));
CREATE POLICY "Admins can manage ai provider keys" ON public.ai_provider_keys AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Authenticated can read alerta_clasificaciones" ON public.alerta_clasificaciones AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "alerta_clasificaciones_delete_authenticated" ON public.alerta_clasificaciones AS PERMISSIVE FOR DELETE TO authenticated USING (true);
CREATE POLICY "alerta_clasificaciones_insert_authenticated" ON public.alerta_clasificaciones AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "alerta_clasificaciones_update_authenticated" ON public.alerta_clasificaciones AS PERMISSIVE FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "alerta_clasificaciones_write_admin" ON public.alerta_clasificaciones AS PERMISSIVE FOR ALL TO authenticated USING ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'usuario_tipo_1'::app_role))) WITH CHECK ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'usuario_tipo_1'::app_role)));
CREATE POLICY "Authenticated can insert alertas" ON public.alertas AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((created_by = auth.uid()));
CREATE POLICY "Authenticated can read alertas" ON public.alertas AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Creator or admin can delete alertas" ON public.alertas AS PERMISSIVE FOR DELETE TO authenticated USING (((auth.uid() = created_by) OR has_role(auth.uid(), 'admin'::app_role)));
CREATE POLICY "Responsible user, delegado, or admin can update alertas" ON public.alertas AS PERMISSIVE FOR UPDATE TO authenticated USING (((auth.uid() = usuario_responsable_id) OR (auth.uid() = created_by) OR has_role(auth.uid(), 'admin'::app_role) OR (EXISTS ( SELECT 1 FROM delegaciones_alerta da WHERE ((da.delegado_id = auth.uid()) AND (da.delegante_id = alertas.usuario_responsable_id) AND (da.revocada = false) AND (da.fecha_inicio <= now()) AND (da.fecha_fin >= now())))))) WITH CHECK (((auth.uid() = usuario_responsable_id) OR (auth.uid() = created_by) OR has_role(auth.uid(), 'admin'::app_role) OR (EXISTS ( SELECT 1 FROM delegaciones_alerta da WHERE ((da.delegado_id = auth.uid()) AND (da.delegante_id = alertas.usuario_responsable_id) AND (da.revocada = false) AND (da.fecha_inicio <= now()) AND (da.fecha_fin >= now()))))));
CREATE POLICY "Admins can manage app_settings" ON public.app_settings AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Authenticated can read app_settings" ON public.app_settings AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can delete sample files" ON public.archivos_muestra AS PERMISSIVE FOR DELETE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can insert sample files" ON public.archivos_muestra AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Authenticated users can view sample files" ON public.archivos_muestra AS PERMISSIVE FOR SELECT TO authenticated USING ((auth.role() = 'authenticated'::text));
CREATE POLICY "Admins and tipo1 can read captadores" ON public.captadores AS PERMISSIVE FOR SELECT TO authenticated USING ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'usuario_tipo_1'::app_role) OR (auth.uid() = user_id)));
CREATE POLICY "Admins can manage captadores" ON public.captadores AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "usuario_tipo_1 can insert captadores" ON public.captadores AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (has_role(auth.uid(), 'usuario_tipo_1'::app_role));
CREATE POLICY "usuario_tipo_1 can update captadores" ON public.captadores AS PERMISSIVE FOR UPDATE TO authenticated USING (has_role(auth.uid(), 'usuario_tipo_1'::app_role));
CREATE POLICY "Admins can manage categorias_cliente" ON public.categorias_cliente AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Authenticated can read categorias_cliente" ON public.categorias_cliente AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can manage categorias" ON public.categorias_proyecto AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Authenticated can read categorias" ON public.categorias_proyecto AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can delete chat preferences" ON public.chat_preferences AS PERMISSIVE FOR DELETE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can read all chat preferences" ON public.chat_preferences AS PERMISSIVE FOR SELECT TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Users can insert own chat preferences" ON public.chat_preferences AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));
CREATE POLICY "Users can read own chat preferences" ON public.chat_preferences AS PERMISSIVE FOR SELECT TO authenticated USING ((auth.uid() = user_id));
CREATE POLICY "Users can update own chat preferences" ON public.chat_preferences AS PERMISSIVE FOR UPDATE TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));
CREATE POLICY "manage own reads" ON public.checklist_mention_reads AS PERMISSIVE FOR ALL TO authenticated USING ((user_id = auth.uid())) WITH CHECK ((user_id = auth.uid()));
CREATE POLICY "delete mentions by author or admin" ON public.checklist_mentions AS PERMISSIVE FOR DELETE TO authenticated USING (((created_by = auth.uid()) OR has_role(auth.uid(), 'admin'::app_role)));
CREATE POLICY "insert mentions authenticated" ON public.checklist_mentions AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((created_by = auth.uid()));
CREATE POLICY "view own mentions or admin" ON public.checklist_mentions AS PERMISSIVE FOR SELECT TO authenticated USING (((mentioned_user_id = auth.uid()) OR (created_by = auth.uid()) OR has_role(auth.uid(), 'admin'::app_role)));
CREATE POLICY "Admins can manage clasificaciones_alerta" ON public.clasificaciones_alerta AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Authenticated can read clasificaciones_alerta" ON public.clasificaciones_alerta AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "All authenticated can read clasificaciones" ON public.clasificaciones_proyecto AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Only admins can manage clasificaciones" ON public.clasificaciones_proyecto AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can manage clientes" ON public.clientes AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Authenticated can read clientes" ON public.clientes AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "captador can insert clientes" ON public.clientes AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (is_captador(auth.uid()));
CREATE POLICY "usuario_tipo_1 can insert clientes" ON public.clientes AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (has_role(auth.uid(), 'usuario_tipo_1'::app_role));
CREATE POLICY "usuario_tipo_1 can update clientes" ON public.clientes AS PERMISSIVE FOR UPDATE TO authenticated USING (has_role(auth.uid(), 'usuario_tipo_1'::app_role));
CREATE POLICY "Admins and tipo1 can read condiciones" ON public.condiciones_comerciales AS PERMISSIVE FOR SELECT TO authenticated USING ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'usuario_tipo_1'::app_role)));
CREATE POLICY "Captadores can insert condiciones" ON public.condiciones_comerciales AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (is_captador(auth.uid()));
CREATE POLICY "Captadores can update condiciones" ON public.condiciones_comerciales AS PERMISSIVE FOR UPDATE TO authenticated USING (is_captador(auth.uid())) WITH CHECK (is_captador(auth.uid()));
CREATE POLICY "Only admins can delete condiciones" ON public.condiciones_comerciales AS PERMISSIVE FOR DELETE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Only admins can manage condiciones" ON public.condiciones_comerciales AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Only admins can update condiciones" ON public.condiciones_comerciales AS PERMISSIVE FOR UPDATE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins and tipo1 can read contactos_captador" ON public.contactos_captador AS PERMISSIVE FOR SELECT TO authenticated USING ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'usuario_tipo_1'::app_role)));
CREATE POLICY "Admins can manage contactos_captador" ON public.contactos_captador AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "usuario_tipo_1 can delete contactos_captador" ON public.contactos_captador AS PERMISSIVE FOR DELETE TO authenticated USING (has_role(auth.uid(), 'usuario_tipo_1'::app_role));
CREATE POLICY "usuario_tipo_1 can insert contactos_captador" ON public.contactos_captador AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (has_role(auth.uid(), 'usuario_tipo_1'::app_role));
CREATE POLICY "usuario_tipo_1 can update contactos_captador" ON public.contactos_captador AS PERMISSIVE FOR UPDATE TO authenticated USING (has_role(auth.uid(), 'usuario_tipo_1'::app_role));
CREATE POLICY "Admins can manage contactos_cliente" ON public.contactos_cliente AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Authenticated can read contactos_cliente" ON public.contactos_cliente AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "captador can insert contactos_cliente" ON public.contactos_cliente AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (is_captador(auth.uid()));
CREATE POLICY "captador can update contactos_cliente" ON public.contactos_cliente AS PERMISSIVE FOR UPDATE TO authenticated USING (is_captador(auth.uid())) WITH CHECK (is_captador(auth.uid()));
CREATE POLICY "usuario_tipo_1 can delete contactos_cliente" ON public.contactos_cliente AS PERMISSIVE FOR DELETE TO authenticated USING (has_role(auth.uid(), 'usuario_tipo_1'::app_role));
CREATE POLICY "usuario_tipo_1 can insert contactos_cliente" ON public.contactos_cliente AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (has_role(auth.uid(), 'usuario_tipo_1'::app_role));
CREATE POLICY "usuario_tipo_1 can update contactos_cliente" ON public.contactos_cliente AS PERMISSIVE FOR UPDATE TO authenticated USING (has_role(auth.uid(), 'usuario_tipo_1'::app_role));
CREATE POLICY "Admins can add any participant" ON public.conversation_participants AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can delete conversation participants" ON public.conversation_participants AS PERMISSIVE FOR DELETE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Participants can read own participation" ON public.conversation_participants AS PERMISSIVE FOR SELECT TO authenticated USING ((is_conversation_participant(auth.uid(), conversation_id) OR has_role(auth.uid(), 'admin'::app_role)));
CREATE POLICY "Users can add themselves as participants" ON public.conversation_participants AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));
CREATE POLICY "Users can update own participation" ON public.conversation_participants AS PERMISSIVE FOR UPDATE TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));
CREATE POLICY "Admins can delete conversations" ON public.conversations AS PERMISSIVE FOR DELETE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Authenticated can create conversations" ON public.conversations AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Participants or admin can read conversations" ON public.conversations AS PERMISSIVE FOR SELECT TO authenticated USING ((is_conversation_participant(auth.uid(), id) OR has_role(auth.uid(), 'admin'::app_role)));
CREATE POLICY "Participants or admin can update conversations" ON public.conversations AS PERMISSIVE FOR UPDATE TO authenticated USING ((is_conversation_participant(auth.uid(), id) OR has_role(auth.uid(), 'admin'::app_role))) WITH CHECK ((is_conversation_participant(auth.uid(), id) OR has_role(auth.uid(), 'admin'::app_role)));
CREATE POLICY "Admins can manage delegaciones" ON public.delegaciones_alerta AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Users can read own delegaciones" ON public.delegaciones_alerta AS PERMISSIVE FOR SELECT TO authenticated USING (((auth.uid() = delegado_id) OR (auth.uid() = delegante_id)));
CREATE POLICY "Admin and tipo1 can delete drive_files" ON public.drive_files AS PERMISSIVE FOR DELETE TO authenticated USING ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'usuario_tipo_1'::app_role)));
CREATE POLICY "Admin and tipo1 can insert drive_files" ON public.drive_files AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'usuario_tipo_1'::app_role)));
CREATE POLICY "Admin and tipo1 can update drive_files" ON public.drive_files AS PERMISSIVE FOR UPDATE TO authenticated USING ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'usuario_tipo_1'::app_role)));
CREATE POLICY "Authenticated can read drive_files" ON public.drive_files AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated can read empresa_checklist_items" ON public.empresa_checklist_items AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "empresa_checklist_items_delete_authenticated" ON public.empresa_checklist_items AS PERMISSIVE FOR DELETE TO authenticated USING (true);
CREATE POLICY "empresa_checklist_items_delete_owner_or_admin" ON public.empresa_checklist_items AS PERMISSIVE FOR DELETE TO authenticated USING (((auth.uid() = created_by) OR has_role(auth.uid(), 'admin'::app_role)));
CREATE POLICY "empresa_checklist_items_insert_auth" ON public.empresa_checklist_items AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() = created_by));
CREATE POLICY "empresa_checklist_items_insert_authenticated" ON public.empresa_checklist_items AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "empresa_checklist_items_update_authenticated" ON public.empresa_checklist_items AS PERMISSIVE FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "empresa_checklist_items_update_owner_or_admin" ON public.empresa_checklist_items AS PERMISSIVE FOR UPDATE TO authenticated USING (((auth.uid() = created_by) OR has_role(auth.uid(), 'admin'::app_role))) WITH CHECK (((auth.uid() = created_by) OR has_role(auth.uid(), 'admin'::app_role)));
CREATE POLICY "All authenticated can read empresas" ON public.empresas AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Captadores can update empresas" ON public.empresas AS PERMISSIVE FOR UPDATE TO authenticated USING (is_captador(auth.uid())) WITH CHECK (is_captador(auth.uid()));
CREATE POLICY "Only admins can delete empresas" ON public.empresas AS PERMISSIVE FOR DELETE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Only admins can insert empresas" ON public.empresas AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Only admins can update empresas" ON public.empresas AS PERMISSIVE FOR UPDATE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can manage estados_amc" ON public.estados_amc AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Authenticated can read estados_amc" ON public.estados_amc AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can manage estados_proyecto" ON public.estados_proyecto AS PERMISSIVE FOR ALL TO public USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Authenticated can read estados_proyecto" ON public.estados_proyecto AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can manage folder_templates" ON public.folder_templates AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Authenticated can read folder_templates" ON public.folder_templates AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated can insert historial_estatus_empresa" ON public.historial_estatus_empresa AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() = created_by));
CREATE POLICY "Authenticated can read historial_estatus_empresa" ON public.historial_estatus_empresa AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Creator or admin can delete historial_estatus_empresa" ON public.historial_estatus_empresa AS PERMISSIVE FOR DELETE TO authenticated USING (((auth.uid() = created_by) OR has_role(auth.uid(), 'admin'::app_role)));
CREATE POLICY "Authenticated can insert hitos_extra_rows" ON public.hitos_proyecto_empresa_extra_rows AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() = created_by));
CREATE POLICY "Authenticated can read hitos_extra_rows" ON public.hitos_proyecto_empresa_extra_rows AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated can update hitos_extra_rows" ON public.hitos_proyecto_empresa_extra_rows AS PERMISSIVE FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Creator or admin can delete hitos_extra_rows" ON public.hitos_proyecto_empresa_extra_rows AS PERMISSIVE FOR DELETE TO authenticated USING (((auth.uid() = created_by) OR has_role(auth.uid(), 'admin'::app_role)));
CREATE POLICY "hitos_extra_rows_update_owner_admin" ON public.hitos_proyecto_empresa_extra_rows AS PERMISSIVE FOR UPDATE TO authenticated USING (((auth.uid() = created_by) OR has_role(auth.uid(), 'admin'::app_role))) WITH CHECK (((auth.uid() = created_by) OR has_role(auth.uid(), 'admin'::app_role)));
CREATE POLICY "Authenticated can insert hitos_values" ON public.hitos_proyecto_empresa_values AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() = created_by));
CREATE POLICY "Authenticated can read hitos_values" ON public.hitos_proyecto_empresa_values AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Creator or admin can delete hitos_values" ON public.hitos_proyecto_empresa_values AS PERMISSIVE FOR DELETE TO authenticated USING (((auth.uid() = created_by) OR has_role(auth.uid(), 'admin'::app_role)));
CREATE POLICY "hitos_values_delete_authenticated" ON public.hitos_proyecto_empresa_values AS PERMISSIVE FOR DELETE TO authenticated USING (true);
CREATE POLICY "hitos_values_insert_authenticated" ON public.hitos_proyecto_empresa_values AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "hitos_values_update_authenticated" ON public.hitos_proyecto_empresa_values AS PERMISSIVE FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "hitos_values_update_owner_admin" ON public.hitos_proyecto_empresa_values AS PERMISSIVE FOR UPDATE TO authenticated USING (((auth.uid() = created_by) OR has_role(auth.uid(), 'admin'::app_role))) WITH CHECK (((auth.uid() = created_by) OR has_role(auth.uid(), 'admin'::app_role)));
CREATE POLICY "Admins can manage hitos_template_column_options" ON public.hitos_template_column_options AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Authenticated can read hitos_template_column_options" ON public.hitos_template_column_options AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can manage hitos_template_columns" ON public.hitos_template_columns AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Authenticated can read hitos_template_columns" ON public.hitos_template_columns AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can manage hitos_template_row_defaults" ON public.hitos_template_row_defaults AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Authenticated can read hitos_template_row_defaults" ON public.hitos_template_row_defaults AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can manage hitos_template_rows" ON public.hitos_template_rows AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Authenticated can read hitos_template_rows" ON public.hitos_template_rows AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can delete messages" ON public.messages AS PERMISSIVE FOR DELETE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Participants can mark read" ON public.messages AS PERMISSIVE FOR UPDATE TO authenticated USING (is_conversation_participant(auth.uid(), conversation_id)) WITH CHECK (is_conversation_participant(auth.uid(), conversation_id));
CREATE POLICY "Participants can send messages" ON public.messages AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((auth.uid() = sender_id) AND is_conversation_participant(auth.uid(), conversation_id)));
CREATE POLICY "Participants or admin can read messages" ON public.messages AS PERMISSIVE FOR SELECT TO authenticated USING ((is_conversation_participant(auth.uid(), conversation_id) OR has_role(auth.uid(), 'admin'::app_role)));
CREATE POLICY "Admin and tipo1 can insert pending_sync" ON public.pending_sync AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'usuario_tipo_1'::app_role)));
CREATE POLICY "Admin and tipo1 can update pending_sync" ON public.pending_sync AS PERMISSIVE FOR UPDATE TO authenticated USING ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'usuario_tipo_1'::app_role)));
CREATE POLICY "Authenticated can read pending_sync" ON public.pending_sync AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Only admins can delete pending_sync" ON public.pending_sync AS PERMISSIVE FOR DELETE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Users can insert own profile" ON public.profiles AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));
CREATE POLICY "Users can update own profile" ON public.profiles AS PERMISSIVE FOR UPDATE TO authenticated USING ((auth.uid() = user_id));
CREATE POLICY "Users can view all profiles" ON public.profiles AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins and tipo1 can delete project_folders" ON public.project_folders AS PERMISSIVE FOR DELETE TO authenticated USING ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'usuario_tipo_1'::app_role)));
CREATE POLICY "Admins and tipo1 can insert project_folders" ON public.project_folders AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'usuario_tipo_1'::app_role)));
CREATE POLICY "Admins and tipo1 can update project_folders" ON public.project_folders AS PERMISSIVE FOR UPDATE TO authenticated USING ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'usuario_tipo_1'::app_role)));
CREATE POLICY "Authenticated can read project_folders" ON public.project_folders AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins and tipo1 can insert proyecto_captadores" ON public.proyecto_captadores AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'usuario_tipo_1'::app_role)));
CREATE POLICY "Admins and tipo1 can update proyecto_captadores" ON public.proyecto_captadores AS PERMISSIVE FOR UPDATE TO authenticated USING ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'usuario_tipo_1'::app_role)));
CREATE POLICY "Admins can delete proyecto_captadores" ON public.proyecto_captadores AS PERMISSIVE FOR DELETE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Authenticated can read proyecto_captadores" ON public.proyecto_captadores AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Captadores can insert proyecto_captadores" ON public.proyecto_captadores AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (is_captador(auth.uid()));
CREATE POLICY "Admins can delete proyecto_clientes" ON public.proyecto_clientes AS PERMISSIVE FOR DELETE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Authenticated can insert proyecto_clientes" ON public.proyecto_clientes AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated can read proyecto_clientes" ON public.proyecto_clientes AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated can update proyecto_clientes" ON public.proyecto_clientes AS PERMISSIVE FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Admins and tipo1 can insert proyecto_empresas" ON public.proyecto_empresas AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'usuario_tipo_1'::app_role)));
CREATE POLICY "Admins and tipo1 can update proyecto_empresas" ON public.proyecto_empresas AS PERMISSIVE FOR UPDATE TO authenticated USING ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'usuario_tipo_1'::app_role)));
CREATE POLICY "Authenticated can read proyecto_empresas" ON public.proyecto_empresas AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Captadores can delete proyecto_empresas" ON public.proyecto_empresas AS PERMISSIVE FOR DELETE TO authenticated USING (is_captador(auth.uid()));
CREATE POLICY "Captadores can insert proyecto_empresas" ON public.proyecto_empresas AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (is_captador(auth.uid()));
CREATE POLICY "Captadores can update proyecto_empresas" ON public.proyecto_empresas AS PERMISSIVE FOR UPDATE TO authenticated USING (is_captador(auth.uid())) WITH CHECK (is_captador(auth.uid()));
CREATE POLICY "Only admins can delete proyecto_empresas" ON public.proyecto_empresas AS PERMISSIVE FOR DELETE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins and tipo1 can insert proyectos" ON public.proyectos AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'usuario_tipo_1'::app_role)));
CREATE POLICY "Admins and tipo1 can update proyectos" ON public.proyectos AS PERMISSIVE FOR UPDATE TO authenticated USING ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'usuario_tipo_1'::app_role)));
CREATE POLICY "Authenticated can read proyectos" ON public.proyectos AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Captadores can insert proyectos" ON public.proyectos AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (is_captador(auth.uid()));
CREATE POLICY "Captadores can update proyectos" ON public.proyectos AS PERMISSIVE FOR UPDATE TO authenticated USING (is_captador(auth.uid())) WITH CHECK (is_captador(auth.uid()));
CREATE POLICY "Only admins can delete proyectos" ON public.proyectos AS PERMISSIVE FOR DELETE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can manage subcategorias" ON public.subcategorias_proyecto AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Authenticated can read subcategorias" ON public.subcategorias_proyecto AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can manage subclasificaciones_alerta" ON public.subclasificaciones_alerta AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Authenticated can read subclasificaciones_alerta" ON public.subclasificaciones_alerta AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can manage titulos_alerta" ON public.titulos_alerta AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Authenticated can read titulos_alerta" ON public.titulos_alerta AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can manage thresholds" ON public.user_activity_thresholds AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Authenticated can read thresholds" ON public.user_activity_thresholds AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can delete own google tokens" ON public.user_google_tokens AS PERMISSIVE FOR DELETE TO authenticated USING ((auth.uid() = user_id));
CREATE POLICY "Users can insert own google tokens" ON public.user_google_tokens AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));
CREATE POLICY "Users can read own google tokens" ON public.user_google_tokens AS PERMISSIVE FOR SELECT TO authenticated USING ((auth.uid() = user_id));
CREATE POLICY "Users can update own google tokens" ON public.user_google_tokens AS PERMISSIVE FOR UPDATE TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));
CREATE POLICY "Admins can manage user_permissions" ON public.user_permissions AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Users can read own permissions" ON public.user_permissions AS PERMISSIVE FOR SELECT TO authenticated USING ((auth.uid() = user_id));
CREATE POLICY "Only admins can delete roles" ON public.user_roles AS PERMISSIVE FOR DELETE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Only admins can insert roles" ON public.user_roles AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Only admins can update roles" ON public.user_roles AS PERMISSIVE FOR UPDATE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "user_roles_select_self_or_admin" ON public.user_roles AS PERMISSIVE FOR SELECT TO authenticated USING (((user_id = auth.uid()) OR has_role(auth.uid(), 'admin'::app_role)));
CREATE POLICY "Admins and tipo1 can delete ventas" ON public.ventas_proyecto_empresa AS PERMISSIVE FOR DELETE TO authenticated USING ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'usuario_tipo_1'::app_role)));
CREATE POLICY "Admins and tipo1 can insert ventas" ON public.ventas_proyecto_empresa AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'usuario_tipo_1'::app_role)));
CREATE POLICY "Admins and tipo1 can update ventas" ON public.ventas_proyecto_empresa AS PERMISSIVE FOR UPDATE TO authenticated USING ((has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'usuario_tipo_1'::app_role)));
CREATE POLICY "Authenticated can read ventas" ON public.ventas_proyecto_empresa AS PERMISSIVE FOR SELECT TO authenticated USING (true);

-- ============================================================
-- 11. Ajustes de permisos que difieren del valor por defecto de Supabase
-- ============================================================
-- En producción anon NO tiene SELECT en estas dos tablas (en las otras 58 sí, que es el valor por defecto):
REVOKE SELECT ON public.subclasificaciones_alerta FROM anon;
REVOKE SELECT ON public.titulos_alerta FROM anon;
-- En producción esta función no es ejecutable por PUBLIC (sí por anon, authenticated y service_role):
REVOKE EXECUTE ON FUNCTION public.captador_add_empresas_visibles(uuid[]) FROM PUBLIC;

-- ============================================================
-- 12. Storage: buckets y políticas sobre storage.objects
-- ============================================================
INSERT INTO storage.buckets (id, name, public) VALUES ('admin-notas-media', 'admin-notas-media', true) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public) VALUES ('carga-masiva-archivos', 'carga-masiva-archivos', false) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public) VALUES ('carga-masiva-muestras', 'carga-masiva-muestras', false) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public) VALUES ('chat-sounds', 'chat-sounds', true) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public) VALUES ('company-assets', 'company-assets', true) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public) VALUES ('drive-upload-queue', 'drive-upload-queue', false) ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Admin manages note images" ON storage.objects AS PERMISSIVE FOR ALL TO public USING (((bucket_id = 'admin-notas-media'::text) AND (EXISTS ( SELECT 1 FROM user_roles WHERE ((user_roles.user_id = auth.uid()) AND (user_roles.role = 'admin'::app_role))))));
CREATE POLICY "Admins can delete company-assets" ON storage.objects AS PERMISSIVE FOR DELETE TO public USING (((bucket_id = 'company-assets'::text) AND has_role(auth.uid(), 'admin'::app_role)));
CREATE POLICY "Admins can update company-assets" ON storage.objects AS PERMISSIVE FOR UPDATE TO public USING (((bucket_id = 'company-assets'::text) AND has_role(auth.uid(), 'admin'::app_role)));
CREATE POLICY "Admins can upload company-assets" ON storage.objects AS PERMISSIVE FOR INSERT TO public WITH CHECK (((bucket_id = 'company-assets'::text) AND has_role(auth.uid(), 'admin'::app_role)));
CREATE POLICY "Auth users can read own uploads" ON storage.objects AS PERMISSIVE FOR SELECT TO authenticated USING (((bucket_id = 'drive-upload-queue'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
CREATE POLICY "Auth users can upload to drive-upload-queue" ON storage.objects AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((bucket_id = 'drive-upload-queue'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
CREATE POLICY "Owners or admins delete bulk upload files" ON storage.objects AS PERMISSIVE FOR DELETE TO authenticated USING (((bucket_id = ANY (ARRAY['carga-masiva-archivos'::text, 'carga-masiva-muestras'::text])) AND ((owner = auth.uid()) OR has_role(auth.uid(), 'admin'::app_role))));
CREATE POLICY "Owners or admins read bulk upload files" ON storage.objects AS PERMISSIVE FOR SELECT TO authenticated USING (((bucket_id = ANY (ARRAY['carga-masiva-archivos'::text, 'carga-masiva-muestras'::text])) AND ((owner = auth.uid()) OR has_role(auth.uid(), 'admin'::app_role))));
CREATE POLICY "Owners or admins update bulk upload files" ON storage.objects AS PERMISSIVE FOR UPDATE TO authenticated USING (((bucket_id = ANY (ARRAY['carga-masiva-archivos'::text, 'carga-masiva-muestras'::text])) AND ((owner = auth.uid()) OR has_role(auth.uid(), 'admin'::app_role)))) WITH CHECK (((bucket_id = ANY (ARRAY['carga-masiva-archivos'::text, 'carga-masiva-muestras'::text])) AND ((owner = auth.uid()) OR has_role(auth.uid(), 'admin'::app_role))));
CREATE POLICY "Public read chat sounds" ON storage.objects AS PERMISSIVE FOR SELECT TO public USING ((bucket_id = 'chat-sounds'::text));
CREATE POLICY "Public read company-assets" ON storage.objects AS PERMISSIVE FOR SELECT TO public USING ((bucket_id = 'company-assets'::text));
CREATE POLICY "Service role can delete from drive-upload-queue" ON storage.objects AS PERMISSIVE FOR DELETE TO authenticated USING (((bucket_id = 'drive-upload-queue'::text) AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'usuario_tipo_1'::app_role))));
CREATE POLICY "Users delete own chat sounds" ON storage.objects AS PERMISSIVE FOR DELETE TO public USING (((bucket_id = 'chat-sounds'::text) AND (auth.uid() IS NOT NULL) AND ((auth.uid())::text = (storage.foldername(name))[1])));
CREATE POLICY "Users update own chat sounds" ON storage.objects AS PERMISSIVE FOR UPDATE TO public USING (((bucket_id = 'chat-sounds'::text) AND (auth.uid() IS NOT NULL) AND ((auth.uid())::text = (storage.foldername(name))[1]))) WITH CHECK (((bucket_id = 'chat-sounds'::text) AND (auth.uid() IS NOT NULL) AND ((auth.uid())::text = (storage.foldername(name))[1])));
CREATE POLICY "Users upload own chat sounds" ON storage.objects AS PERMISSIVE FOR INSERT TO public WITH CHECK (((bucket_id = 'chat-sounds'::text) AND (auth.uid() IS NOT NULL) AND ((auth.uid())::text = (storage.foldername(name))[1])));
CREATE POLICY "Users upload their own bulk upload files" ON storage.objects AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((bucket_id = ANY (ARRAY['carga-masiva-archivos'::text, 'carga-masiva-muestras'::text])) AND (owner = auth.uid())));

-- ============================================================
-- 13. Realtime
-- ============================================================
ALTER PUBLICATION supabase_realtime ADD TABLE public.historial_estatus_empresa, public.messages, public.profiles;
