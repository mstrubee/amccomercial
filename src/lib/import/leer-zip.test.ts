import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import type { Manifiesto } from "@/lib/export/export-module";
import { huellaTabla, type Fila } from "@/lib/export/serialize";
import { consolidar, leerZip } from "./leer-zip";
import { ORDEN_CARGA } from "./orden";

interface Opciones {
  modulo?: string;
  origen?: string;
  tablas: Record<string, Fila[]>;
  /** Cambia el contenido DESPUÉS de calcular la huella (simula un archivo alterado). */
  alterar?: (datos: Record<string, Fila[]>) => void;
  filasDeclaradas?: Record<string, number>;
}

async function crearZip(o: Opciones): Promise<Uint8Array> {
  const zip = new JSZip();
  const manifiesto: Manifiesto = {
    version: 1, modulo: (o.modulo ?? "proyectos") as Manifiesto["modulo"], titulo: o.modulo ?? "Proyectos",
    generado_en: "2026-11-06T12:00:00.000Z", proyecto_origen: o.origen ?? "bprwbhvhuetjnmsjqfcm", generado_por: "x@y.cl",
    tablas: [], tablas_excluidas: {},
  };
  const datos: Record<string, Fila[]> = JSON.parse(JSON.stringify(o.tablas));
  for (const [tabla, filas] of Object.entries(o.tablas)) {
    manifiesto.tablas.push({ tabla, filas: o.filasDeclaradas?.[tabla] ?? filas.length, filas_esperadas: filas.length, sha256: await huellaTabla(filas), columnas: [], advertencias: [] });
  }
  o.alterar?.(datos);
  for (const [tabla, filas] of Object.entries(datos)) zip.file(`datos/${tabla}.json`, JSON.stringify(filas));
  zip.file("manifest.json", JSON.stringify(manifiesto));
  return zip.generateAsync({ type: "uint8array" });
}

const empresas: Fila[] = [{ id: "e1", nombre: "Alfa" }, { id: "e2", nombre: "Beta" }];
const proyectos: Fila[] = [{ id: "p1", numero: 1, nombre: "Uno" }];

describe("leerZip", () => {
  it("lee un ZIP íntegro sin problemas", async () => {
    const a = await leerZip(await crearZip({ tablas: { empresas, proyectos } }), "ok.zip");
    expect(a.problemas).toEqual([]);
    expect(a.tablas.get("empresas")).toEqual(empresas);
  });

  it("detecta un archivo alterado (la huella no coincide)", async () => {
    const a = await leerZip(await crearZip({ tablas: { empresas }, alterar: (d) => { d.empresas[0].nombre = "ALTERADO"; } }), "alt.zip");
    expect(a.problemas.join()).toMatch(/huella no coincide/);
  });

  it("detecta que faltan filas respecto del manifiesto", async () => {
    const a = await leerZip(await crearZip({ tablas: { empresas }, filasDeclaradas: { empresas: 5 } }), "cortado.zip");
    expect(a.problemas.join()).toMatch(/dice 5 filas y el archivo trae 2/);
  });

  it("rechaza un ZIP que no es una exportación", async () => {
    const z = new JSZip();
    z.file("otra-cosa.txt", "hola");
    await expect(leerZip(await z.generateAsync({ type: "uint8array" }), "raro.zip")).rejects.toThrow(/manifest\.json/);
  });
});

describe("consolidar", () => {
  it("junta varios archivos en orden de dependencias", async () => {
    const a = await leerZip(await crearZip({ modulo: "proyectos", tablas: { proyectos } }), "a.zip");
    const b = await leerZip(await crearZip({ modulo: "empresas", tablas: { empresas } }), "b.zip");
    const plan = consolidar([a, b], "clcbobbubngjglnpptqa");
    expect(plan.problemas).toEqual([]);
    expect(plan.tablas.map((t) => t.tabla)).toEqual(["empresas", "proyectos"]);
    expect(ORDEN_CARGA.indexOf("empresas")).toBeLessThan(ORDEN_CARGA.indexOf("proyectos"));
    expect(plan.totalFilas).toBe(3);
  });

  it("acepta la misma tabla en dos archivos si es idéntica y la cuenta una sola vez", async () => {
    const a = await leerZip(await crearZip({ modulo: "proyectos", tablas: { empresas } }), "a.zip");
    const b = await leerZip(await crearZip({ modulo: "reuniones", tablas: { empresas } }), "b.zip");
    const plan = consolidar([a, b], "destino");
    expect(plan.problemas).toEqual([]);
    expect(plan.tablas[0].modulos).toEqual(["proyectos", "reuniones"]);
    expect(plan.totalFilas).toBe(2);
  });

  it("bloquea si la misma tabla es distinta en dos archivos", async () => {
    const a = await leerZip(await crearZip({ modulo: "proyectos", tablas: { empresas } }), "a.zip");
    const b = await leerZip(await crearZip({ modulo: "reuniones", tablas: { empresas: [{ id: "e1", nombre: "Otro" }] } }), "b.zip");
    expect(consolidar([a, b], "destino").problemas.join()).toMatch(/distinta en dos archivos/);
  });

  it("bloquea importar sobre el mismo proyecto de origen", async () => {
    const a = await leerZip(await crearZip({ origen: "clcbobbubngjglnpptqa", tablas: { empresas } }), "a.zip");
    expect(consolidar([a], "clcbobbubngjglnpptqa").problemas.join()).toMatch(/mismo proyecto/);
  });

  it("bloquea archivos de orígenes distintos", async () => {
    const a = await leerZip(await crearZip({ origen: "uno", tablas: { empresas } }), "a.zip");
    const b = await leerZip(await crearZip({ origen: "dos", tablas: { proyectos } }), "b.zip");
    expect(consolidar([a, b], "destino").problemas.join()).toMatch(/proyectos distintos/);
  });

  it("arrastra los problemas de integridad de cada archivo", async () => {
    const a = await leerZip(await crearZip({ tablas: { empresas }, alterar: (d) => { d.empresas.pop(); } }), "a.zip");
    expect(consolidar([a], "destino").problemas.length).toBeGreaterThan(0);
  });

  it("separa los usuarios de auth y no los trata como tabla a cargar", async () => {
    const usuarios: Fila[] = [{ id: "u1", email: "a@b.cl" }];
    const a = await leerZip(await crearZip({ modulo: "usuarios", tablas: { auth_usuarios: usuarios } }), "u.zip");
    const plan = consolidar([a], "destino");
    expect(plan.usuariosOrigen).toEqual([{ id: "u1", email: "a@b.cl" }]);
    expect(plan.tablas).toEqual([]);
    expect(plan.advertencias.join()).not.toMatch(/auth_usuarios/);
  });

  it("avisa de las tablas que no se reconocen y de las que faltan", async () => {
    const a = await leerZip(await crearZip({ tablas: { empresas, tabla_rara: [{ id: "x" }] } }), "a.zip");
    const plan = consolidar([a], "destino");
    expect(plan.advertencias.join("\n")).toMatch(/tabla_rara no se reconoce/);
    expect(plan.advertencias.join("\n")).toMatch(/no hay datos para \d+ tabla/);
  });
});
