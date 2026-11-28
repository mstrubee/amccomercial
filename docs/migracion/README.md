# Migración Lovable → Vercel + Supabase propio

## Estado (2026-11-28): terminada y en producción

| Pieza | Dónde |
|---|---|
| Aplicación | Vercel, proyecto `amccomercial` (equipo `amc-821e`), https://amccomercial.vercel.app |
| Rama publicada como producción | `migracion-vercel` (Branch Tracking de Production en Vercel) |
| Base de datos, Auth, Storage, funciones | Supabase `clcbobbubngjglnpptqa` |
| Código | GitHub `mstrubee/amccomercial`, rama `migracion-vercel` |

**Corte de emergencia:** el Supabase de Lovable (`bprwbhvhuetjnmsjqfcm`) quedó pausado y su dominio dejó de existir, y
producción estaba caída. Como nadie trabajó en Lovable después del 2026-11-06, el proyecto nuevo pasó a producción con
la copia de datos de esa fecha (58 tablas, 27.880 filas, reconciliadas contra producción). No hubo importación final.

### Hecho

- Esquema idéntico a producción (huellas de funciones, restricciones, índices, triggers, columnas, políticas, storage).
- Datos importados con la página "Migración de datos" (`/migracion-datos`) y la función `import-data`.
- 19 funciones edge desplegadas; IA corregida a `gemini-3.8-flash` (Google apagó `gemini-2.0-flash` el 2026-06-01).
- `<html lang="es">` (evita que el traductor del navegador rompa React con `insertBefore`).
- Variables `VITE_SUPABASE_*` de producción en Vercel; Site URL y Redirect URLs de Auth; secretos `GOOGLE_CLIENT_ID`,
  `GOOGLE_CLIENT_SECRET` (cliente OAuth nuevo), `GOOGLE_SHARED_DRIVE_ID`, `APP_BASE_URL`, `SYNC_QUEUE_CRON_SECRET`
  (también en Vault como `sync_queue_cron_secret`).
- Contador `proyectos_numero_seq` = 1994 (el próximo proyecto es el 1995).
- Archivos de Storage copiados y 3 direcciones de archivos corregidas al dominio nuevo.
- Google Drive reconectado; `pg_cron` + `pg_net` y la tarea `process-sync-queue-every-2-min`.

### Pendiente (usuario)

- Contraseñas de los 3 usuarios (Usuarios → editar) y avisarles la dirección nueva.
- Cada usuario conecta su Google Calendar la primera vez (los permisos personales no se migraron, por diseño).
- Decidir plan de Vercel (Hobby es "personal or non-commercial") y de Supabase (Free se pausa con poca actividad
  y no tiene respaldos diarios; Pro no se pausa).
- Opcional: dominio propio, unir `migracion-vercel` a `main`, IA con Claude, borrar el proyecto pausado de Lovable.

## Plan de recuperación si Vercel corta o elimina el proyecto

Los datos están en Supabase y el código en GitHub: un corte de Vercel no pierde datos.

1. Vercel → Add New → Project → importar `mstrubee/amccomercial` (o reactivar `amccomercial`). Vite, `npm run build`,
   salida `dist` (ya en `vercel.json`).
2. Variables (Production): `VITE_SUPABASE_URL` = `https://clcbobbubngjglnpptqa.supabase.co`,
   `VITE_SUPABASE_PROJECT_ID` = `clcbobbubngjglnpptqa`, `VITE_SUPABASE_PUBLISHABLE_KEY` = clave publicable del panel de
   Supabase (Settings → API Keys; es pública por diseño).
3. Settings → Environments → Production → Branch Tracking = `migracion-vercel`. Desplegar.
4. Si cambió la dirección: Supabase → Auth → URL Configuration (Site URL y Redirect URLs `https://<nueva>/**`) y
   Edge Functions → Secrets → `APP_BASE_URL` (sin barra final).
5. Avisar a los usuarios. Con dominio propio basta con reapuntar el DNS.

## Bitácora

`bitacora-corte.md` es la bitácora de trabajo del corte (incluye notas históricas de cuando el plan era otro).
