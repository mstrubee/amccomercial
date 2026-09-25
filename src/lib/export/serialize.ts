export type Fila = Record<string, unknown>;

/** JSON con las claves ordenadas, para que el mismo contenido dé siempre la misma huella. */
export function canonicalJson(valor: unknown): string {
  if (valor === null || typeof valor !== "object") return JSON.stringify(valor) ?? "null";
  if (Array.isArray(valor)) return `[${valor.map(canonicalJson).join(",")}]`;
  const obj = valor as Record<string, unknown>;
  const claves = Object.keys(obj).sort();
  return `{${claves.map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`).join(",")}}`;
}

export async function sha256Hex(texto: string): Promise<string> {
  const bytes = new TextEncoder().encode(texto);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Huella del contenido de una tabla; no depende del orden de las filas ni de las claves. */
export async function huellaTabla(filas: Fila[]): Promise<string> {
  const lineas = filas.map(canonicalJson).sort();
  return sha256Hex(lineas.join("\n"));
}

const BOM = String.fromCharCode(0xfeff);
const INICIO_FORMULA = /^[=+@\t\r]/;

/**
 * Una celda CSV. Los objetos y arreglos van como JSON. Los textos que Excel
 * interpretaría como fórmula (=, +, @, o - seguido de algo que no es número)
 * llevan un apóstrofe delante; el CSV es solo para leer, la importación usa el JSON.
 */
export function celdaCsv(valor: unknown): string {
  if (valor === null || valor === undefined) return "";
  let texto: string;
  if (typeof valor === "object") texto = JSON.stringify(valor);
  else texto = String(valor);
  if (typeof valor === "string" && (INICIO_FORMULA.test(texto) || (texto.startsWith("-") && !/^-\d/.test(texto)))) {
    texto = `'${texto}`;
  }
  return /[",\r\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
}

export function columnasDe(filas: Fila[]): string[] {
  const vistas = new Set<string>();
  for (const f of filas) for (const k of Object.keys(f)) vistas.add(k);
  return [...vistas];
}

/** CSV con BOM (para que Excel lea bien los acentos) y saltos CRLF. */
export function toCsv(filas: Fila[], columnas: string[] = columnasDe(filas)): string {
  const lineas = [columnas.map(celdaCsv).join(",")];
  for (const f of filas) lineas.push(columnas.map((c) => celdaCsv(f[c])).join(","));
  return BOM + `${lineas.join("\r\n")}\r\n`;
}
