# Pendientes del corte final (después de la importación final en modo "Reemplazar")

> **CORTE DE EMERGENCIA HECHO el 2026-11-28.** El Supabase de Lovable quedó pausado (dominio inexistente) y producción
> estaba caída. El usuario confirmó que nadie trabajó después del 2026-11-06, así que NO hubo importación final: el proyecto
> nuevo pasó a producción con los datos del 06-nov. Hecho: variables VITE_* de producción en Vercel, despliegue de producción
> desde `migracion-vercel` (amccomercial.vercel.app → Supabase nuevo, verificado público), contador `proyectos_numero_seq` = 1994
> (con permiso). El proyecto nuevo YA ES PRODUCCIÓN: nada de "Reemplazar" ni pruebas con datos.
> Pendiente (usuario): Site URL y APP_BASE_URL → https://amccomercial.vercel.app; Branch Tracking de producción en Vercel →
> `migracion-vercel`; contraseñas de los 3 usuarios; Vercel Pro. Pendiente (con permiso): direcciones de archivos viejas
> (chat_preferences, archivos_muestra, admin_notas.imagenes); Drive (reconectar Google, revisar pending_sync, cron).

> **ALERTA 2026-11-28:** el dominio del Supabase de producción `bprwbhvhuetjnmsjqfcm.supabase.co` NO EXISTE en DNS
> (NXDOMAIN en el DNS local, en 8.8.8.8, en 1.1.1.1 y en la autoridad de supabase.co). La app publicada
> amccomercial.lovable.app sigue apuntando a ese dominio. El 2026-11-06 funcionaba. Mientras no se aclare:
> NO hacer ninguna importación "Reemplazar" ni nada destructivo en el proyecto nuevo (podría ser la única copia de los datos,
> al 2026-11-06), y conservar los ZIP de `C:\Users\amoll\Downloads\Lovable_Migration\`.
> También: `admin_notas.imagenes` guarda direcciones del proyecto viejo (no estaba en la lista de direcciones a corregir).

La importación final pisa estos datos con los de producción (Lovable), así que se aplican DESPUÉS de ella y siempre con permiso
explícito, mostrando tabla / fila / valor anterior → nuevo (regla de command.md).

## 1. Direcciones de archivos que apuntan al Supabase viejo — HECHO 2026-11-28 (con permiso)

Búsqueda en todas las columnas de texto/json/array de public: solo 3 filas (chat_preferences.custom_sound_url,
archivos_muestra.url, admin_notas.imagenes). Reemplazado el dominio viejo por clcbobbubngjglnpptqa.supabase.co
(1 fila por tabla, con tope de seguridad); quedan 0 direcciones viejas; png y mp3 responden 200 en la dirección nueva.

### (Notas originales)

Base vieja: `https://bprwbhvhuetjnmsjqfcm.supabase.co`  →  base nueva: `https://clcbobbubngjglnpptqa.supabase.co`

| Tabla | Columna | Valor en producción (viejo) |
|---|---|---|
| chat_preferences (usuario c430382b… = Andrea Möller) | custom_sound_url | `https://bprwbhvhuetjnmsjqfcm.supabase.co/storage/v1/object/public/chat-sounds/c430382b-2b5a-41ca-b492-db11dde92b15/ed6284bd-50d9-4864-8e1b-bacb6fca1564.mp3` |
| archivos_muestra (1 fila, "Plantilla_Carga_Masiva_Proyectos.xlsx") | url (la app usa `path`, así que esta no se usa) | `https://bprwbhvhuetjnmsjqfcm.supabase.co/storage/v1/object/public/carga-masiva-muestras/1771108059938_1770709447923_Plantilla_Carga_Masiva_Proyectos.xlsx` |

Antes de aplicar: volver a buscar otras direcciones del proyecto viejo guardadas en cualquier tabla de texto
(`select ... where col ilike '%bprwbhvhuetjnmsjqfcm%'`), por si apareció alguna nueva desde el 2026-11-06.

## 2. Archivos de Storage ya copiados al proyecto nuevo (2026-11-06, tamaños verificados)

- admin-notas-media/1788486671340-ciiioom4fmo.png (122317)
- carga-masiva-muestras/1771108059938_1770709447923_Plantilla_Carga_Masiva_Proyectos.xlsx (704910)
- chat-sounds/c430382b-2b5a-41ca-b492-db11dde92b15/ed6284bd-50d9-4864-8e1b-bacb6fca1564.mp3 (11319)
- company-assets/logo.jpg (140514)

NO copiado a propósito: carga-masiva-muestras/1770708960301_Plantilla_Carga_Masiva_Proyectos.xlsx (18780 bytes), sin fila en archivos_muestra (resto de una muestra borrada).
Antes del corte, volver a listar `storage.objects` de producción por si aparecieron archivos nuevos.

## 3. Cron de sincronización con Drive — HECHO 2026-11-28 (con permiso)

Drive reconectado por el usuario (permiso nuevo en app_settings.google_refresh_token, cliente OAuth nuevo); archivos visibles.
pending_sync revisada: 180 synced, 44 failed con 5 reintentos (todas ya con drive_file_id), 0 pendientes → no se tocó.
Extensiones pg_cron y pg_net activadas y job `process-sync-queue-every-2-min` creado (jobid 1); primera ejecución 20:12 → HTTP 200.
Calendario: cada usuario debe pulsar "Conectar Google Calendar" (user_google_tokens no se migró, por diseño).

### (Notas originales)

NO activarlo antes: `pending_sync` trae filas copiadas de producción y el cron las procesaría contra el Drive compartido REAL
(`GOOGLE_SHARED_DRIVE_ID` = Drive de AMC), duplicando o borrando archivos mientras Lovable sigue en uso.

Ya preparado (2026-11-28): secreto `SYNC_QUEUE_CRON_SECRET` en Edge Function Secrets y la misma copia en Vault con el nombre
`sync_queue_cron_secret` (id 5accafbd-e43e-4c91-b9c8-11be07e10013). El valor nunca pasó por el chat.

Antes de activar: revisar `pending_sync` tras la importación final (estado de las filas) y confirmar que pg_cron y pg_net estén habilitadas.

```sql
select cron.schedule(
  'process-sync-queue-every-2-min',
  '*/2 * * * *',
  $$
  select net.http_post(
    url := 'https://clcbobbubngjglnpptqa.supabase.co/functions/v1/process-sync-queue',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'sync_queue_cron_secret')
    ),
    body := '{}'::jsonb
  );
  $$
);
```

## Plan de recuperación si Vercel corta o elimina el proyecto (plan Hobby)

Los datos NO están en Vercel (están en Supabase `clcbobbubngjglnpptqa`) y el código está en GitHub
(mstrubee/amccomercial, rama `migracion-vercel`). Un corte de Vercel no pierde datos; solo deja el sitio sin publicar.

1. Vercel → Add New → Project → importar `mstrubee/amccomercial` (o reactivar el proyecto `amccomercial` si sigue existiendo).
   Framework: Vite. Build `npm run build`, salida `dist` (ya están en `vercel.json`).
2. Variables de entorno (Production):
   - `VITE_SUPABASE_URL` = `https://clcbobbubngjglnpptqa.supabase.co`
   - `VITE_SUPABASE_PROJECT_ID` = `clcbobbubngjglnpptqa`
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = la clave publicable del panel de Supabase (Settings → API Keys); es pública por diseño.
3. Settings → Environments → Production → Branch Tracking = `migracion-vercel`. Desplegar.
4. Si la dirección cambió: en Supabase, Auth → URL Configuration → Site URL = dirección nueva y agregarla en Redirect URLs
   (`https://<nueva>/**`); Edge Functions → Secrets → `APP_BASE_URL` = dirección nueva (sin barra final).
5. Avisar a los usuarios la dirección nueva. Con un dominio propio (p. ej. sistema.amc-c.cl) basta con reapuntar el DNS
   y los usuarios no notan el cambio.

Nada de esto toca la base de datos.

## 4. Resto del corte

- Repetir la comprobación de esquema (8 huellas) y los conteos reales: ver `comprobar-cambios-en-produccion.md`.
- Exportar de nuevo todos los módulos, importar en modo "Reemplazar", `setval` de `proyectos_numero_seq` (producción estaba en 1994 el 06-nov; usar el mayor entre eso y max(numero)).
- Pasar Vercel a Pro, dominio definitivo, Site URL / Redirect URLs de Auth, Google OAuth nuevo, secretos (`APP_BASE_URL`, `GOOGLE_*`, `SYNC_QUEUE_CRON_SECRET`), cron `process-sync-queue-every-2-min`.
- Código: antes del corte, traer a `migracion-vercel` lo nuevo de `main` (`git log origin/migracion-vercel..origin/main`). Al 2026-11-28
  solo faltaba `d5b47c5` (types.ts: `fecha` nullable en una tabla, solo tipos TS). Los otros 2 commits son migraciones drizzle de las
  políticas del 06-nov, ya aplicadas en el proyecto nuevo (esquema_08) — no traer la carpeta drizzle (la rama la eliminó).
- IA: Google apagó `gemini-2.0-flash` el 2026-06-01 (la API responde 404). Corregido en `migracion-vercel` (commit 5a8f8a7,
  `gemini-3.8-flash` en las 6 funciones con IA) y desplegado en el proyecto nuevo el 2026-11-28. PRODUCCIÓN (Lovable / `main`) sigue
  con el modelo apagado, así que su IA está rota hasta el corte; el corte la arregla al publicar la rama.
- ~~Borrar la función `bootstrap-users`~~ HECHO 2026-11-28 (CLI `functions delete`).
- Secretos ya cargados (2026-11-28): GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET (cliente OAuth NUEVO, solo para el proyecto nuevo),
  APP_BASE_URL (= dirección de la rama; CAMBIAR al dominio final en el corte), GOOGLE_SHARED_DRIVE_ID (Drive REAL de AMC), SYNC_QUEUE_CRON_SECRET.
- Congelar ediciones en Lovable durante el corte.
