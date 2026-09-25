import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { MODULOS, ORDEN_SIN_ID, TABLAS_EXCLUIDAS, todasLasTablas } from "./registry";

/** Tablas del esquema público, leídas del texto de types.ts (no toca la base de datos). */
function tablasDelEsquema(): { todas: string[]; sinId: string[] } {
  const src = readFileSync(resolve(__dirname, "../../integrations/supabase/types.ts"), "utf8").replace(/\r\n/g, "\n");
  const tablesBlock = src.slice(src.indexOf("    Tables: {"), src.indexOf("    Views: {"));
  const todas: string[] = [];
  const sinId: string[] = [];
  const re = /^ {6}([a-z_0-9]+): \{\n {8}Row: \{\n([\s\S]*?)\n {8}\}/gm;
  for (const m of tablesBlock.matchAll(re)) {
    todas.push(m[1]);
    if (!/^ {10}id: /m.test(m[2])) sinId.push(m[1]);
  }
  return { todas, sinId };
}

describe("registro de exportación", () => {
  const { todas, sinId } = tablasDelEsquema();

  it("lee las tablas del esquema", () => {
    expect(todas.length).toBeGreaterThan(50);
  });

  it("ninguna tabla del esquema queda fuera de la exportación", () => {
    const cubiertas = new Set<string>(todasLasTablas());
    expect(todas.filter((t) => !cubiertas.has(t))).toEqual([]);
  });

  it("no hay tablas en el registro que no existan en el esquema", () => {
    const existentes = new Set(todas);
    expect(todasLasTablas().filter((t) => !existentes.has(t))).toEqual([]);
  });

  it("las tablas sin id declaran su orden de paginación", () => {
    const exportables = sinId.filter((t) => !(t in TABLAS_EXCLUIDAS));
    expect(exportables.filter((t) => !(t in ORDEN_SIN_ID)).sort()).toEqual([]);
  });

  it("las tablas excluidas no se exportan en ningún módulo", () => {
    const exportadas = new Set(Object.values(MODULOS).flatMap((m) => m.tablas as string[]));
    expect(Object.keys(TABLAS_EXCLUIDAS).filter((t) => exportadas.has(t))).toEqual([]);
  });

  it("ningún módulo repite una tabla", () => {
    for (const [k, m] of Object.entries(MODULOS)) expect([k, new Set(m.tablas).size]).toEqual([k, m.tablas.length]);
  });
});
