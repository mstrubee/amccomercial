import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { AUTORREFERENCIAS, nivelesPorPadre, ORDEN_CARGA, TABLAS_CONSERVADAS, TABLAS_NO_IMPORTABLES, trozos } from "./orden";

const leer = (ruta: string) => readFileSync(resolve(__dirname, "../../../", ruta), "utf8").replace(/\r\n/g, "\n");
const esquema = leer("supabase/schema/esquema-completo.sql");

const tablas = [...esquema.matchAll(/^CREATE TABLE public\.([a-z_0-9]+) \(/gm)].map((m) => m[1]);
const fks = [...esquema.matchAll(/^ALTER TABLE public\.([a-z_0-9]+) ADD CONSTRAINT [a-z_0-9]+ FOREIGN KEY \(([^)]+)\) REFERENCES ([a-z_.0-9]+)\(/gm)].map((m) => ({ t: m[1], col: m[2], ref: m[3] }));

describe("orden de carga", () => {
  it("lee el esquema real", () => {
    expect(tablas.length).toBe(60);
    expect(fks.length).toBe(63);
  });

  it("cubre exactamente las tablas del esquema (importables + excluidas), sin repetir", () => {
    expect(new Set(ORDEN_CARGA).size).toBe(ORDEN_CARGA.length);
    expect([...ORDEN_CARGA, ...TABLAS_NO_IMPORTABLES].sort()).toEqual([...tablas].sort());
  });

  it("cada tabla va después de todas las que referencia", () => {
    const pos = new Map(ORDEN_CARGA.map((t, i) => [t as string, i]));
    for (const f of fks) {
      if (f.ref.startsWith("auth.") || f.ref === f.t) continue;
      expect(pos.get(f.ref), `${f.t} depende de ${f.ref}, que no está en el orden`).toBeDefined();
      expect(pos.get(f.ref)!, `${f.ref} debe cargarse antes que ${f.t}`).toBeLessThan(pos.get(f.t)!);
    }
  });

  it("las autorreferencias coinciden con las llaves foráneas a sí mismas", () => {
    const reales = Object.fromEntries(fks.filter((f) => f.ref === f.t).map((f) => [f.t, f.col]));
    expect(AUTORREFERENCIAS).toEqual(reales);
  });

  it("la función edge import-data lleva el mismo orden y triggers que existen en el esquema", () => {
    const fn = leer("supabase/functions/import-data/index.ts");
    const bloque = /const ORDEN: string\[\] = \[([\s\S]*?)\];/.exec(fn)![1];
    expect([...bloque.matchAll(/"([^"]+)"/g)].map((m) => m[1])).toEqual(ORDEN_CARGA);
    const triggers = [...(/const TRIGGERS_PAUSABLES[^=]*= \[([\s\S]*?)\n\];/.exec(fn)![1]).matchAll(/\["([^"]+)", "([^"]+)"\]/g)].map((m) => ({ t: m[1], n: m[2] }));
    expect(triggers.length).toBe(4);
    for (const { t, n } of triggers) expect(esquema).toMatch(new RegExp(`CREATE TRIGGER ${n} [^\\n]* ON public\\.${t} `));
  });
});

describe("función edge import-data", () => {
  it("pasa el JSON por text antes de jsonb (si no, el driver lo codifica dos veces y la carga falla)", () => {
    const fn = leer("supabase/functions/import-data/index.ts");
    expect(fn).not.toMatch(/\$1::jsonb/);
    expect((fn.match(/\$1::text::jsonb/g) ?? []).length).toBe(2);
  });

  it("modo reemplazar: la lista de tablas conservadas de la función coincide con la del cliente", () => {
    const fn = leer("supabase/functions/import-data/index.ts");
    const bloque = /const CONSERVAR: string\[\] = \[([^\]]*)\];/.exec(fn)![1];
    expect([...bloque.matchAll(/"([^"]+)"/g)].map((m) => m[1])).toEqual(TABLAS_CONSERVADAS);
    expect(fn).toMatch(/cuerpo\.confirmar !== ref/);
  });

  it("modo reemplazar: el TRUNCATE no deja fuera ninguna tabla que referencie a una que se vacía", () => {
    const vaciadas = new Set<string>(ORDEN_CARGA.filter((t) => !(TABLAS_CONSERVADAS as string[]).includes(t)));
    for (const f of fks) {
      if (f.ref.startsWith("auth.")) continue;
      if (vaciadas.has(f.ref)) expect(vaciadas.has(f.t), `${f.t} referencia a ${f.ref} (que se vacía) pero no se vaciaría: el TRUNCATE fallaría`).toBe(true);
    }
  });

  it("las tablas conservadas no se pueden vaciar por accidente: son las de usuarios y roles", () => {
    expect(TABLAS_CONSERVADAS).toEqual(["profiles", "user_roles"]);
  });
});

describe("nivelesPorPadre", () => {
  it("pone cada padre antes que sus hijos aunque lleguen desordenados", () => {
    const filas = [
      { id: "c", padre: "b" },
      { id: "a", padre: null },
      { id: "b", padre: "a" },
      { id: "d", padre: "a" },
    ];
    const niveles = nivelesPorPadre(filas, "padre").map((n) => n.map((f) => f.id).sort());
    expect(niveles).toEqual([["a"], ["b", "d"], ["c"]]);
  });

  it("sin padres: un solo nivel con todo", () => {
    expect(nivelesPorPadre([{ id: "1", p: null }, { id: "2", p: null }], "p")).toHaveLength(1);
  });

  it("falla si el padre no existe en el conjunto", () => {
    expect(() => nivelesPorPadre([{ id: "1", p: "fantasma" }], "p")).toThrow(/padre inexistente/);
  });

  it("falla si hay un ciclo", () => {
    expect(() => nivelesPorPadre([{ id: "1", p: "2" }, { id: "2", p: "1" }], "p")).toThrow(/ciclo/);
  });
});

describe("trozos", () => {
  it("parte en lotes y conserva todo", () => {
    expect(trozos([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(trozos([], 3)).toEqual([]);
  });
});
