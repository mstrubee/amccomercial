# CLAUDE.md — AMC Comercial

## REGLA ABSOLUTA: INTEGRIDAD DE DATOS DE USUARIO

**JAMÁS hacer cambios de datos en la base de datos que hayan sido escritos por un usuario.**

Esto incluye, sin excepción:
- Estatus de proyectos (`estado_obra`, `estado_amc`, `clasificacion_id`)
- Datos de contacto (arquitecto, constructora, ITO, dueños)
- Categorías o subcategorías de empresa-proyecto
- Montos, adjudicaciones, historiales de estatus
- Notas o cualquier campo textual ingresado por usuario
- Cualquier fila en tablas: `proyectos`, `proyecto_empresas`, `alertas`, `empresa_checklist_items`, `historial_estatus_empresa`, `delegaciones_alerta`

**La única excepción son migraciones de esquema (DDL) o nuevas funciones RPC aprobadas explícitamente por el usuario.**

Ante cualquier duda: describir el cambio en texto y esperar aprobación. Nunca ejecutar SQL UPDATE/DELETE/INSERT sobre datos existentes sin instrucción explícita.

## REGLA ABSOLUTA: JAMÁS TOCAR LA BASE DE DATOS SIN PREGUNTAR

**Nunca tocar nada de la base de datos sin preguntar primero al usuario y esperar un "sí" explícito.**

### Qué base es producción (desde 2026-11-28)

- **Producción = Supabase `clcbobbubngjglnpptqa`** + Vercel (https://amccomercial.vercel.app, publicado desde la rama
  `main`). Contiene los datos reales.
- El Supabase viejo de Lovable (`bprwbhvhuetjnmsjqfcm`) está pausado y su dominio ya no existe. No usarlo.
- **`localhost` es producción:** con `.env.local` (o las variables de Vercel) la app local apunta al Supabase de producción.
  Probar en localhost equivale a probar en producción.

### Qué cuenta como "tocar"

- Cualquier escritura: INSERT, UPDATE, DELETE, UPSERT, PATCH, POST, RPC, migraciones, ALTER/DROP, carga masiva,
  `setval`, extensiones, tareas cron.
- Escrituras hechas a través de la interfaz (Guardar, Confirmar, Eliminar, cambiar un estatus, desmarcar una empresa) y
  por cualquier vía: script, REST, `fetch` desde el navegador, CLI, SQL, conector MCP.
- Restaurar o "revertir" un error propio también es tocar: se pregunta igual.
- **Leer datos reales también se consulta antes**, salvo que el usuario lo haya pedido expresamente en esa tarea; en ese
  caso, solo SELECT y nada más.

### Pruebas

- **PROHIBIDO hacer pruebas que involucren la base de datos** (lectura o escritura, en producción, localhost o con datos
  "de prueba"). Si algo solo se puede verificar con la base, se dice y se deja pendiente para que lo verifique el usuario.
- Nunca probar guardados sobre proyectos reales. Cerrar diálogos con "Cancelar"/"Descartar", nunca con "Guardar".
- La sincronización con Google Drive (`GOOGLE_SHARED_DRIVE_ID`) actúa sobre el Drive REAL de AMC: no subir, borrar ni
  sincronizar como prueba.

### Cómo pedir permiso

Antes de cualquier escritura, mostrar: (1) tabla y filas con nombres legibles (proyecto, empresa, usuario), (2) valor
actual → valor nuevo, fila por fila, (3) por qué es necesario. Esperar un "sí" explícito. Un permiso vale **solo** para esa
acción; no se generaliza a otras acciones ni a otras sesiones.

**Por qué existe:** el 2026-09-13, probando un arreglo desde localhost sobre el proyecto real "10 Casas El Molino", se
ejecutaron guardados reales que cambiaron estatus de empresas y borraron filas con su historial, sin preguntar.

### Otras reglas

- `main` es la rama de producción: Vercel publica cada cambio que llega a `main`. No subir nada a `main` sin permiso
  explícito del usuario; los cambios se preparan en otra rama. Lovable ya no está conectado al repositorio.
- Nunca pegar en el chat claves secretas (service_role, secretos de Google, claves de IA); los secretos se cargan en los
  paneles de Supabase y Vercel.
- Estado de la migración, pendientes y plan de recuperación ante un corte de Vercel: `docs/migracion/`.
