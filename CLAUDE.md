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

## FLUJO DE TRABAJO PARA CAMBIOS DE CÓDIGO

`main` es producción: todo lo que llega a `main` lo ven los usuarios en minutos. Por eso:

1. **Una rama por cambio**, creada desde `main` actualizado (`git fetch` primero), con nombre descriptivo
   (por ejemplo `claude/ajuste-reporteria`). Nunca commitear ni hacer push directo a `main`.
2. **Verificar antes de proponer publicar:** `npx tsc --noEmit -p tsconfig.app.json`, `npx vitest run` y `npm run build`
   sin errores. Estas verificaciones NO tocan la base de datos; cualquier prueba que necesite la base sigue prohibida
   (ver la regla de arriba) y queda pendiente para que la verifique el usuario.
3. **Mostrar al usuario un resumen** de qué cambia y por qué, **con el link para revisarlo**, y esperar un
   **"publícalo"** explícito. Que el usuario haya pedido el cambio NO es permiso para publicarlo. Un "publícalo" vale
   solo para ese cambio.
   - Subir la rama a GitHub (nunca `main`) y enviar SIEMPRE el link de revisión: el pull request si existe; si no,
     `https://github.com/mstrubee/amccomercial/compare/main...<rama>`, que muestra exactamente qué cambió.
   - El link de vista previa de Vercel (`https://amccomercial-git-<rama>-amc-821e.vercel.app`) solo sirve si las vistas
     previas tienen un Supabase de pruebas configurado. Hoy NO lo tienen, a propósito (para que nadie pruebe sobre la base
     real), así que no se envía como forma de probar. Nunca configurar las vistas previas con la base de producción.
4. **Publicar:** unir la rama a `main` mediante pull request (GitHub borra la rama sola: "Automatically delete head
   branches" está activado). Si no hay herramienta de pull requests, unir la rama a `main` localmente, hacer push de
   `main` y borrar la rama a mano (`git push origin --delete <rama>`).
5. **Comprobar** que Vercel terminó el despliegue de producción (estado READY) y que https://amccomercial.vercel.app
   responde. Si algo salió mal: en Vercel → Deployments, **Instant Rollback** a la versión anterior y avisar al usuario.
6. Si el usuario no aprueba el cambio, la rama se descarta y producción no se toca.

Cambios en funciones edge de Supabase (`supabase/functions/`): además de unir a `main`, hay que desplegarlas
(`npx supabase@latest functions deploy <nombre> --remote=clcbobbubngjglnpptqa`), y eso también requiere el "publícalo".
Cambios de esquema de la base (migraciones) siguen la regla de la base de datos: permiso explícito aparte, mostrando qué
cambia.
