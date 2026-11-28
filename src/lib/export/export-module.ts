import JSZip from "jszip";
import { MODULOS, TABLAS_EXCLUIDAS, todasLasTablas, type ModuloKey, type TablaNombre } from "./registry";
import { contarFilas, traerTabla, traerUsuariosAuth } from "./fetch-table";
import { columnasDe, huellaTabla, toCsv, type Fila } from "./serialize";

export const VERSION_EXPORT = 1;

export interface ManifiestoTabla {
  tabla: string;
  filas: number;
  /** Conteo exacto de la tabla al terminar de leerla (lo que ve este usuario). */
  filas_esperadas: number | null;
  sha256: string;
  columnas: string[];
  advertencias: string[];
}

export interface Manifiesto {
  version: number;
  modulo: ModuloKey;
  titulo: string;
  generado_en: string;
  /** Referencia del proyecto Supabase de origen. */
  proyecto_origen: string;
  generado_por: string | null;
  tablas: ManifiestoTabla[];
  /** Solo en el módulo "resumen": conteo por tabla. */
  conteos?: Record<string, number | { error: string }>;
  tablas_excluidas: Record<string, string>;
}

export interface ProgresoExport {
  tabla: string;
  indice: number;
  total: number;
}

export interface ResultadoExport {
  blob: Blob;
  nombreArchivo: string;
  manifiesto: Manifiesto;
  totalFilas: number;
  advertencias: string[];
}

export function proyectoOrigen(): string {
  const url = String(import.meta.env.VITE_SUPABASE_URL ?? "");
  try {
    return new URL(url).hostname.split(".")[0] || "desconocido";
  } catch {
    return "desconocido";
  }
}

function fechaArchivo(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
}

const LEEME = `EXPORTACIÓN DE DATOS — AMC Gestión Comercial

datos/<tabla>.json   Fuente para importar: conserva tipos, ids, nulos, arreglos y JSON.
csv/<tabla>.csv      Solo para leer en Excel. NO usar para importar: no distingue vacío de
                     nulo y los textos que empiezan con = + @ - llevan un apóstrofe delante.
manifest.json        Filas y huella (sha256) por tabla, proyecto de origen y fecha. Sirve para
                     verificar la exportación y compararla después contra el sistema o la base.

Los datos son los que el usuario que exportó puede ver (reglas de acceso por fila). Para
confirmar que no falta nada, compare "filas" con el conteo real de cada tabla en la base.
`;

/** Solo lectura. Exporta las tablas del módulo a un ZIP con JSON, CSV y manifiesto. */
export async function exportarModulo(
  modulo: ModuloKey,
  opciones: { onProgreso?: (p: ProgresoExport) => void; usuario?: string | null } = {},
): Promise<ResultadoExport> {
  const def = MODULOS[modulo];
  const ahora = new Date();
  const zip = new JSZip();
  const manifiesto: Manifiesto = {
    version: VERSION_EXPORT,
    modulo,
    titulo: def.titulo,
    generado_en: ahora.toISOString(),
    proyecto_origen: proyectoOrigen(),
    generado_por: opciones.usuario ?? null,
    tablas: [],
    tablas_excluidas: Object.fromEntries(Object.entries(TABLAS_EXCLUIDAS) as [string, string][]),
  };
  const advertencias: string[] = [];
  let totalFilas = 0;

  if (modulo === "resumen") {
    const tablas = todasLasTablas();
    const conteos: Record<string, number | { error: string }> = {};
    for (const [i, tabla] of tablas.entries()) {
      opciones.onProgreso?.({ tabla, indice: i + 1, total: tablas.length });
      try {
        conteos[tabla] = await contarFilas(tabla);
      } catch (e) {
        conteos[tabla] = { error: e instanceof Error ? e.message : String(e) };
      }
    }
    manifiesto.conteos = conteos;
    const filas: Fila[] = tablas.map((t) => {
      const c = conteos[t];
      return { tabla: t, filas: typeof c === "number" ? c : "", error: typeof c === "number" ? "" : c.error };
    });
    zip.file("csv/conteos.csv", toCsv(filas, ["tabla", "filas", "error"]));
    totalFilas = Object.values(conteos).reduce<number>((s, c) => s + (typeof c === "number" ? c : 0), 0);
  } else {
    const cache = new Map<TablaNombre, Fila[]>();
    for (const [i, tabla] of def.tablas.entries()) {
      opciones.onProgreso?.({ tabla, indice: i + 1, total: def.tablas.length });
      const leida = await traerTabla(tabla);
      cache.set(tabla, leida.filas);
      const columnas = columnasDe(leida.filas);
      zip.file(`datos/${tabla}.json`, JSON.stringify(leida.filas, null, 2));
      zip.file(`csv/${tabla}.csv`, toCsv(leida.filas, columnas));
      manifiesto.tablas.push({
        tabla,
        filas: leida.filas.length,
        filas_esperadas: leida.conteoFinal,
        sha256: await huellaTabla(leida.filas),
        columnas,
        advertencias: leida.advertencias,
      });
      totalFilas += leida.filas.length;
      for (const a of leida.advertencias) advertencias.push(`${tabla}: ${a}`);
    }
    if (modulo === "usuarios") {
      // Los correos solo existen en auth.users: se piden a manage-users (solo admin).
      opciones.onProgreso?.({ tabla: "auth_usuarios", indice: def.tablas.length + 1, total: def.tablas.length + 1 });
      const auth = await traerUsuariosAuth();
      const columnas = columnasDe(auth.filas);
      zip.file("datos/auth_usuarios.json", JSON.stringify(auth.filas, null, 2));
      zip.file("csv/auth_usuarios.csv", toCsv(auth.filas, columnas));
      manifiesto.tablas.push({
        tabla: "auth_usuarios",
        filas: auth.filas.length,
        filas_esperadas: auth.conteoFinal,
        sha256: await huellaTabla(auth.filas),
        columnas,
        advertencias: auth.advertencias,
      });
      totalFilas += auth.filas.length;
      for (const a of auth.advertencias) advertencias.push(`auth_usuarios: ${a}`);
    }
    if (modulo === "reuniones") {
      const vista = await vistaReuniones(cache.get("empresa_checklist_items") ?? []);
      zip.file("csv/reuniones_legible.csv", toCsv(vista));
    }
  }

  zip.file("manifest.json", JSON.stringify(manifiesto, null, 2));
  zip.file("LEEME.txt", LEEME);
  const blob = await zip.generateAsync({ type: "blob", compression: "DEFLATE" });
  return { blob, nombreArchivo: `amc-${modulo}-${fechaArchivo(ahora)}.zip`, manifiesto, totalFilas, advertencias };
}

/** Notas de checklist con nombres de proyecto y empresa, para leerlas en Excel. */
async function vistaReuniones(items: Fila[]): Promise<Fila[]> {
  const [proyectos, empresas] = await Promise.all([traerTabla("proyectos", "id,nombre"), traerTabla("empresas", "id,nombre")]);
  const nombreProyecto = new Map(proyectos.filas.map((p) => [p.id as string, p.nombre as string]));
  const nombreEmpresa = new Map(empresas.filas.map((e) => [e.id as string, e.nombre as string]));
  return items.map((it) => ({
    proyecto: nombreProyecto.get(it.proyecto_id as string) ?? "",
    empresa: nombreEmpresa.get(it.empresa_id as string) ?? "",
    texto: it.text,
    completado: it.is_completed,
    creado_en: it.created_at,
    completado_en: it.completed_at,
    es_subnota: it.parent_id ? "sí" : "no",
    id: it.id,
  }));
}

export function descargarBlob(blob: Blob, nombreArchivo: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombreArchivo;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
