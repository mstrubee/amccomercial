import JSZip from "jszip";
import type { Manifiesto } from "@/lib/export/export-module";
import { huellaTabla, type Fila } from "@/lib/export/serialize";
import { ORDEN_CARGA, TABLAS_NO_IMPORTABLES } from "./orden";

/** Debe coincidir con VERSION_EXPORT de src/lib/export/export-module.ts (no se importa para no arrastrar el cliente de Supabase). */
const VERSION_SOPORTADA = 1;

export interface ArchivoLeido {
  nombre: string;
  manifiesto: Manifiesto;
  tablas: Map<string, Fila[]>;
  /** Bloqueantes: el archivo no se puede usar. */
  problemas: string[];
  /** Informativas: se muestran pero no impiden cargar. */
  advertencias: string[];
}

/** Lee un ZIP generado por "Exportar datos" y comprueba que esté íntegro (filas y huella de cada tabla). */
export async function leerZip(datos: Blob | ArrayBuffer | Uint8Array, nombre: string): Promise<ArchivoLeido> {
  const problemas: string[] = [];
  const advertencias: string[] = [];
  const zip = await JSZip.loadAsync(datos);
  const m = zip.file("manifest.json");
  if (!m) throw new Error(`${nombre}: no es una exportación válida (falta manifest.json).`);
  const manifiesto = JSON.parse(await m.async("string")) as Manifiesto;
  if (manifiesto.version !== VERSION_SOPORTADA) problemas.push(`versión de exportación ${manifiesto.version} no soportada (se esperaba ${VERSION_SOPORTADA})`);

  const tablas = new Map<string, Fila[]>();
  for (const t of manifiesto.tablas) {
    const f = zip.file(`datos/${t.tabla}.json`);
    if (!f) { problemas.push(`falta datos/${t.tabla}.json`); continue; }
    let filas: Fila[];
    try {
      filas = JSON.parse(await f.async("string")) as Fila[];
    } catch {
      problemas.push(`${t.tabla}: el JSON está dañado`);
      continue;
    }
    if (filas.length !== t.filas) problemas.push(`${t.tabla}: el manifiesto dice ${t.filas} filas y el archivo trae ${filas.length}`);
    else if ((await huellaTabla(filas)) !== t.sha256) problemas.push(`${t.tabla}: la huella no coincide (el archivo cambió o se dañó)`);
    for (const a of t.advertencias ?? []) advertencias.push(`${t.tabla}: ${a}`);
    tablas.set(t.tabla, filas);
  }
  return { nombre, manifiesto, tablas, problemas, advertencias };
}

export interface TablaPlan {
  tabla: string;
  filas: Fila[];
  sha256: string;
  modulos: string[];
}

export interface PlanCarga {
  tablas: TablaPlan[];
  /** Usuarios de auth del origen (no se importan: deben existir ya en el destino con el mismo id). */
  usuariosOrigen: { id: string; email: string }[];
  totalFilas: number;
  problemas: string[];
  advertencias: string[];
}

/** Junta varios archivos en un solo plan, en orden de carga, y detecta conflictos entre ellos. */
export function consolidar(archivos: ArchivoLeido[], refDestino: string): PlanCarga {
  const problemas: string[] = [];
  const advertencias: string[] = [];
  for (const a of archivos) for (const p of a.problemas) problemas.push(`${a.nombre}: ${p}`);
  for (const a of archivos) for (const w of a.advertencias) advertencias.push(`${a.nombre}: ${w}`);

  const origenes = new Set(archivos.map((a) => a.manifiesto.proyecto_origen));
  if (origenes.size > 1) problemas.push(`los archivos vienen de proyectos distintos: ${[...origenes].join(", ")}`);
  if (origenes.has(refDestino)) problemas.push(`los archivos vienen de este mismo proyecto (${refDestino}): no se puede importar sobre el origen`);

  const porTabla = new Map<string, TablaPlan>();
  let usuariosOrigen: { id: string; email: string }[] = [];
  for (const a of archivos) {
    for (const t of a.manifiesto.tablas) {
      const filas = a.tablas.get(t.tabla);
      if (!filas) continue;
      if (t.tabla === "auth_usuarios") {
        usuariosOrigen = filas.map((f) => ({ id: String(f.id), email: String(f.email) }));
        continue;
      }
      const conocida = (ORDEN_CARGA as string[]).includes(t.tabla);
      if (!conocida) {
        if (!(TABLAS_NO_IMPORTABLES as string[]).includes(t.tabla)) advertencias.push(`${a.nombre}: la tabla ${t.tabla} no se reconoce y se ignora`);
        continue;
      }
      const previa = porTabla.get(t.tabla);
      if (!previa) porTabla.set(t.tabla, { tabla: t.tabla, filas, sha256: t.sha256, modulos: [a.manifiesto.modulo] });
      else if (previa.sha256 !== t.sha256) problemas.push(`la tabla ${t.tabla} es distinta en dos archivos (módulos ${previa.modulos.join(", ")} y ${a.manifiesto.modulo}): vuelva a exportar ambos juntos`);
      else previa.modulos.push(a.manifiesto.modulo);
    }
  }
  const tablas = ORDEN_CARGA.filter((t) => porTabla.has(t)).map((t) => porTabla.get(t)!);
  const faltan = ORDEN_CARGA.filter((t) => !porTabla.has(t));
  if (faltan.length > 0) advertencias.push(`no hay datos para ${faltan.length} tabla(s): ${faltan.join(", ")}. Si no es intencional, falta exportar algún módulo`);
  return { tablas, usuariosOrigen, totalFilas: tablas.reduce((s, t) => s + t.filas.length, 0), problemas, advertencias };
}
