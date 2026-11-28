# Esquema de la base de datos

- `esquema-completo.sql` — esquema REAL del proyecto Supabase (60 tablas, 10 funciones, 138 restricciones, 28 índices,
  14 triggers, 188 políticas RLS, storage y realtime). Es la fuente de verdad: se reconstruyó a partir del catálogo de
  Postgres de la base de producción de Lovable el 2026-11-06 y se aplicó al proyecto nuevo en 7 migraciones, verificadas
  por huella contra este archivo. Solo estructura, sin datos.
- Las pruebas (`src/lib/import/orden.test.ts`) leen este archivo para comprobar el orden de carga de la importación.
- `../legacy-lovable-migrations/` — las 96 migraciones históricas de Lovable. NO son un registro completo del esquema
  (faltan objetos creados a mano) y no deben ejecutarse: se conservan solo como historia.
