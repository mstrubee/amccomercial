# AMC — Gestión Comercial

Aplicación web de gestión comercial y financiera de AMC (proyectos, empresas, finanzas, alertas, reuniones, calendario y administración).

**Stack:** Vite + React + TypeScript + Tailwind/shadcn-ui · Supabase (base de datos, autenticación, storage y funciones edge) · Vercel (hosting).

> Esta rama (`migracion-vercel`) es la versión desacoplada de Lovable, pensada para Vercel y el proyecto Supabase nuevo. La rama `main` sigue siendo la que usa Lovable.

## Desarrollo local

```bash
npm install
cp .env.example .env.local   # y reemplazar la clave publicable
npm run dev                  # http://localhost:8080
npm test                     # pruebas unitarias
npm run build                # compilación de producción
```

## Variables de entorno

| Variable | Descripción |
|---|---|
| `VITE_SUPABASE_URL` | URL del proyecto Supabase |
| `VITE_SUPABASE_PROJECT_ID` | Referencia del proyecto Supabase |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Clave publicable (pública por diseño). **Nunca** usar aquí la `service_role` / secret |

En producción se cargan en Vercel (Settings → Environment Variables). `.env` está ignorado por git.

## Despliegue

- **Frontend:** Vercel detecta Vite con `vercel.json` (compilación `npm run build`, salida `dist`, reescritura SPA a `index.html`).
- **Backend:** el esquema de la base de datos está en `supabase/migrations` y las funciones edge en `supabase/functions`.
- **Secretos de las funciones edge** (se cargan en el panel de Supabase, nunca en el repositorio): `APP_BASE_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_SHARED_DRIVE_ID`, `SYNC_QUEUE_CRON_SECRET`.

## Reglas de datos

Nunca se modifican datos escritos por usuarios (proyectos, estatus, notas, historiales, etc.) sin aprobación explícita. Ver `CLAUDE.md`.
