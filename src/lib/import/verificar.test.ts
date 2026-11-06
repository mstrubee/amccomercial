import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Manifiesto } from "@/lib/export/export-module";
import { huellaTabla, type Fila } from "@/lib/export/serialize";
import type { ArchivoLeido } from "./leer-zip";

// Lo que "hay" hoy en el sistema, por tabla (reemplaza la lectura real de la base de datos).
const sistema: Record<string, Fila[]> = {};
vi.mock("@/lib/export/fetch-table", () => ({
  traerTabla: async (tabla: string) => {
    if (!(tabla in sistema)) throw new Error(`${tabla}: no existe`);
    return { filas: sistema[tabla], conteoInicial: sistema[tabla].length, conteoFinal: sistema[tabla].length, advertencias: [] };
  },
}));

const { resumirVerificacion, usuariosFaltantes, verificarContraManifiestos } = await import("./verificar");

async function archivo(tablas: Record<string, Fila[]>): Promise<ArchivoLeido> {
  const manifiesto: Manifiesto = {
    version: 1, modulo: "proyectos", titulo: "Proyectos", generado_en: "2026-11-06T12:00:00.000Z", proyecto_origen: "origen", generado_por: null,
    tablas: [], tablas_excluidas: {},
  };
  for (const [tabla, filas] of Object.entries(tablas)) manifiesto.tablas.push({ tabla, filas: filas.length, filas_esperadas: filas.length, sha256: await huellaTabla(filas), columnas: [], advertencias: [] });
  return { nombre: "a.zip", manifiesto, tablas: new Map(Object.entries(tablas)), problemas: [], advertencias: [] };
}

beforeEach(() => { for (const k of Object.keys(sistema)) delete sistema[k]; });

describe("verificarContraManifiestos", () => {
  it("ok cuando la tabla es idéntica, aunque las filas lleguen en otro orden", async () => {
    const e: Fila[] = [{ id: "1", n: "a" }, { id: "2", n: "b" }];
    sistema.empresas = [e[1], e[0]];
    const r = await verificarContraManifiestos([await archivo({ empresas: e })]);
    expect(r).toEqual([{ tabla: "empresas", esperadas: 2, actuales: 2, estado: "ok", detalle: undefined }]);
  });

  it("detecta una fila que falta", async () => {
    sistema.empresas = [{ id: "1", n: "a" }];
    const r = await verificarContraManifiestos([await archivo({ empresas: [{ id: "1", n: "a" }, { id: "2", n: "b" }] })]);
    expect(r[0].estado).toBe("filas");
  });

  it("detecta un valor distinto con la misma cantidad de filas", async () => {
    sistema.empresas = [{ id: "1", n: "CAMBIADO" }];
    const r = await verificarContraManifiestos([await archivo({ empresas: [{ id: "1", n: "a" }] })]);
    expect(r[0].estado).toBe("contenido");
  });

  it("una diferencia en una tabla que cambia sola se marca como esperable", async () => {
    sistema.profiles = [{ id: "1", visto: "ahora" }];
    const r = await verificarContraManifiestos([await archivo({ profiles: [{ id: "1", visto: "antes" }] })]);
    expect(r[0].estado).toBe("volatil");
  });

  it("informa el error si una tabla no se puede leer, y sigue con las demás", async () => {
    sistema.proyectos = [{ id: "p" }];
    const r = await verificarContraManifiestos([await archivo({ empresas: [{ id: "1" }], proyectos: [{ id: "p" }] })]);
    expect(r.find((x) => x.tabla === "empresas")!.estado).toBe("error");
    expect(r.find((x) => x.tabla === "proyectos")!.estado).toBe("ok");
  });

  it("resumirVerificacion cuenta cada categoría", () => {
    expect(resumirVerificacion([
      { tabla: "a", esperadas: 1, actuales: 1, estado: "ok" },
      { tabla: "b", esperadas: 1, actuales: 2, estado: "filas" },
      { tabla: "profiles", esperadas: 1, actuales: 1, estado: "volatil" },
      { tabla: "d", esperadas: 1, actuales: null, estado: "error" },
    ])).toEqual({ ok: 1, volatiles: 1, fallos: 2 });
  });
});

describe("usuariosFaltantes", () => {
  it("lista los usuarios del origen que no existen en el destino con el mismo id", () => {
    expect(usuariosFaltantes([{ id: "1", email: "a@x" }, { id: "2", email: "b@x" }], [{ id: "1" }])).toEqual([{ id: "2", email: "b@x" }]);
    expect(usuariosFaltantes([{ id: "1", email: "a@x" }], [{ id: "1" }, { id: "9" }])).toEqual([]);
  });
});
