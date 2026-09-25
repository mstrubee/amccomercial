import { describe, expect, it } from "vitest";
import { canonicalJson, celdaCsv, columnasDe, huellaTabla, sha256Hex, toCsv } from "./serialize";

describe("canonicalJson", () => {
  it("no depende del orden de las claves, ni en objetos anidados", () => {
    expect(canonicalJson({ b: 1, a: { d: 2, c: [1, { z: 1, y: 2 }] } })).toBe(canonicalJson({ a: { c: [1, { y: 2, z: 1 }], d: 2 }, b: 1 }));
  });
  it("distingue null, vacío y ausente", () => {
    expect(canonicalJson({ a: null })).not.toBe(canonicalJson({ a: "" }));
    expect(canonicalJson({ a: null })).not.toBe(canonicalJson({}));
  });
});

describe("huellaTabla", () => {
  it("es la misma sin importar el orden de las filas", async () => {
    const a = { id: "1", n: "x" };
    const b = { id: "2", n: "y" };
    expect(await huellaTabla([a, b])).toBe(await huellaTabla([b, a]));
  });
  it("cambia si cambia un valor o falta una fila", async () => {
    const base = await huellaTabla([{ id: "1", n: "x" }, { id: "2", n: "y" }]);
    expect(await huellaTabla([{ id: "1", n: "x" }, { id: "2", n: "z" }])).not.toBe(base);
    expect(await huellaTabla([{ id: "1", n: "x" }])).not.toBe(base);
  });
  it("sha256 conocido", async () => {
    expect(await sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
});

describe("celdaCsv", () => {
  it("escapa comas, comillas y saltos de línea", () => {
    expect(celdaCsv('a,"b"\nc')).toBe('"a,""b""\nc"');
  });
  it("null y undefined quedan vacíos; booleanos y números tal cual", () => {
    expect(celdaCsv(null)).toBe("");
    expect(celdaCsv(undefined)).toBe("");
    expect(celdaCsv(true)).toBe("true");
    expect(celdaCsv(-5)).toBe("-5");
    expect(celdaCsv("-5")).toBe("-5");
  });
  it("objetos y arreglos van como JSON", () => {
    expect(celdaCsv({ a: 1 })).toBe('"{""a"":1}"');
    expect(celdaCsv(["x", "y"])).toBe('"[""x"",""y""]"');
  });
  it("neutraliza textos que Excel leería como fórmula", () => {
    expect(celdaCsv("=SUMA(A1)")).toBe("'=SUMA(A1)");
    expect(celdaCsv("+cmd")).toBe("'+cmd");
    expect(celdaCsv("@x")).toBe("'@x");
    expect(celdaCsv("-cmd")).toBe("'-cmd");
    expect(celdaCsv("texto normal")).toBe("texto normal");
  });
});

describe("toCsv", () => {
  it("lleva BOM, CRLF y una fila de encabezado", () => {
    const csv = toCsv([{ a: 1, b: "x" }, { a: 2, b: "y" }]);
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv).toBe("﻿a,b\r\n1,x\r\n2,y\r\n");
  });
  it("usa la unión de columnas y deja vacías las que faltan", () => {
    expect(columnasDe([{ a: 1 }, { a: 2, b: 3 }])).toEqual(["a", "b"]);
    expect(toCsv([{ a: 1 }, { a: 2, b: 3 }])).toBe("﻿a,b\r\n1,\r\n2,3\r\n");
  });
  it("tabla vacía: solo encabezado", () => {
    expect(toCsv([], ["id", "nombre"])).toBe("﻿id,nombre\r\n");
  });
});
