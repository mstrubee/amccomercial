import { useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Download, FileArchive, Loader2, ShieldCheck, Upload } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { descargarBlob, proyectoOrigen } from "@/lib/export/export-module";
import { ejecutarImportacion, estadoDestino, type EstadoDestino, type ProgresoImportacion, type ResultadoTabla } from "@/lib/import/ejecutar";
import { consolidar, leerZip, type ArchivoLeido } from "@/lib/import/leer-zip";
import {
  resumirVerificacion, usuariosFaltantes, verificarContraManifiestos, type ResultadoVerificacion,
} from "@/lib/import/verificar";

const ETIQUETA: Record<ResultadoVerificacion["estado"], { texto: string; variante: "default" | "secondary" | "destructive" | "outline" }> = {
  ok: { texto: "Idéntica", variante: "default" },
  volatil: { texto: "Cambia sola", variante: "secondary" },
  filas: { texto: "Distinta cantidad", variante: "destructive" },
  contenido: { texto: "Distinto contenido", variante: "destructive" },
  error: { texto: "Error", variante: "destructive" },
};

/** Solo existe en la rama de migración. Cargar → revisar → importar → verificar. */
export default function MigracionDatos() {
  const refDestino = proyectoOrigen();
  const inputRef = useRef<HTMLInputElement>(null);
  const [archivos, setArchivos] = useState<ArchivoLeido[]>([]);
  const [leyendo, setLeyendo] = useState(false);
  const [destino, setDestino] = useState<EstadoDestino | null>(null);
  const [consultando, setConsultando] = useState(false);
  const [secuencia, setSecuencia] = useState("");
  const [confirmar, setConfirmar] = useState(false);
  const [textoConfirmacion, setTextoConfirmacion] = useState("");
  const [importando, setImportando] = useState(false);
  const [progreso, setProgreso] = useState<ProgresoImportacion | null>(null);
  const [resultado, setResultado] = useState<ResultadoTabla[] | null>(null);
  const [verificando, setVerificando] = useState(false);
  const [verificacion, setVerificacion] = useState<ResultadoVerificacion[] | null>(null);

  const plan = useMemo(() => (archivos.length > 0 ? consolidar(archivos, refDestino) : null), [archivos, refDestino]);
  const faltantes = useMemo(() => (plan && destino ? usuariosFaltantes(plan.usuariosOrigen, destino.usuarios) : []), [plan, destino]);
  const tablasConDatos = destino ? Object.entries(destino.conteos).filter(([t, n]) => n > 0 && t !== "profiles").length : 0;
  const puedeImportar = !!plan && plan.problemas.length === 0 && plan.tablas.length > 0 && !!destino && faltantes.length === 0 && !importando;

  async function alElegirArchivos(e: React.ChangeEvent<HTMLInputElement>) {
    const lista = Array.from(e.target.files ?? []);
    if (lista.length === 0) return;
    setLeyendo(true);
    try {
      const leidos: ArchivoLeido[] = [];
      for (const f of lista) leidos.push(await leerZip(await f.arrayBuffer(), f.name));
      setArchivos((previos) => [...previos.filter((p) => !leidos.some((l) => l.nombre === p.nombre)), ...leidos]);
      setResultado(null);
      setVerificacion(null);
    } catch (err) {
      toast.error("No se pudo leer el archivo", { description: err instanceof Error ? err.message : String(err) });
    } finally {
      setLeyendo(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function consultarDestino() {
    setConsultando(true);
    try {
      setDestino(await estadoDestino());
    } catch (err) {
      toast.error("No se pudo consultar el destino", { description: err instanceof Error ? err.message : String(err) });
    } finally {
      setConsultando(false);
    }
  }

  async function importar() {
    if (!plan) return;
    setConfirmar(false);
    setTextoConfirmacion("");
    setImportando(true);
    setResultado(null);
    try {
      const n = secuencia.trim() === "" ? null : Number(secuencia);
      const r = await ejecutarImportacion(plan, { secuenciaOrigen: Number.isFinite(n) ? n : null, onProgreso: setProgreso });
      setResultado(r.tablas);
      setDestino(await estadoDestino());
      toast.success("Importación terminada", { description: `${r.tablas.reduce((s, t) => s + t.insertadas, 0)} filas insertadas. Ahora verifique el resultado.` });
    } catch (err) {
      toast.error("La importación se detuvo", { description: err instanceof Error ? err.message : String(err), duration: 20000 });
    } finally {
      setImportando(false);
      setProgreso(null);
    }
  }

  async function verificar() {
    setVerificando(true);
    try {
      setVerificacion(await verificarContraManifiestos(archivos, (p) => setProgreso({ tabla: p.tabla, indice: p.indice, totalTablas: p.total, filasHechas: 0, filasTabla: 0 })));
    } catch (err) {
      toast.error("No se pudo verificar", { description: err instanceof Error ? err.message : String(err) });
    } finally {
      setVerificando(false);
      setProgreso(null);
    }
  }

  function descargarInforme() {
    const informe = {
      generado_en: new Date().toISOString(),
      destino: refDestino,
      archivos: archivos.map((a) => ({ nombre: a.nombre, modulo: a.manifiesto.modulo, generado_en: a.manifiesto.generado_en, origen: a.manifiesto.proyecto_origen })),
      importacion: resultado,
      verificacion,
    };
    descargarBlob(new Blob([JSON.stringify(informe, null, 2)], { type: "application/json" }), `informe-migracion-${new Date().toISOString().slice(0, 10)}.json`);
  }

  const resumen = verificacion ? resumirVerificacion(verificacion) : null;

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Migración de datos</h1>
        <p className="text-muted-foreground mt-1">
          Carga en este sistema los datos exportados desde el sistema anterior y comprueba que no falte nada. Destino: <strong>{refDestino}</strong>.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">1. Archivos exportados</CardTitle>
          <CardDescription>Suba los ZIP de "Exportar datos" de todos los módulos (puede elegir varios a la vez).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Input ref={inputRef} type="file" accept=".zip" multiple onChange={alElegirArchivos} disabled={leyendo || importando} />
          {leyendo && <p className="text-sm text-muted-foreground flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Leyendo y comprobando los archivos…</p>}
          {archivos.length > 0 && (
            <Table>
              <TableHeader>
                <TableRow><TableHead>Archivo</TableHead><TableHead>Módulo</TableHead><TableHead>Exportado</TableHead><TableHead>Origen</TableHead><TableHead className="text-right">Tablas</TableHead><TableHead>Integridad</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {archivos.map((a) => (
                  <TableRow key={a.nombre}>
                    <TableCell className="font-mono text-xs"><FileArchive className="inline w-3.5 h-3.5 mr-1" />{a.nombre}</TableCell>
                    <TableCell>{a.manifiesto.titulo}</TableCell>
                    <TableCell className="text-xs">{new Date(a.manifiesto.generado_en).toLocaleString()}</TableCell>
                    <TableCell className="font-mono text-xs">{a.manifiesto.proyecto_origen}</TableCell>
                    <TableCell className="text-right">{a.manifiesto.tablas.length}</TableCell>
                    <TableCell>{a.problemas.length === 0 ? <Badge>Íntegro</Badge> : <Badge variant="destructive">{a.problemas.length} problema(s)</Badge>}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {plan && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">2. Revisión antes de cargar</CardTitle>
            <CardDescription>
              {plan.tablas.length} tabla(s) y {plan.totalFilas.toLocaleString()} fila(s) listas para cargar, en orden de dependencias.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {plan.problemas.map((p) => (
              <Alert key={p} variant="destructive"><AlertTriangle className="h-4 w-4" /><AlertTitle>Bloquea la carga</AlertTitle><AlertDescription>{p}</AlertDescription></Alert>
            ))}
            {plan.advertencias.map((w) => (
              <Alert key={w}><AlertTriangle className="h-4 w-4" /><AlertTitle>Aviso</AlertTitle><AlertDescription>{w}</AlertDescription></Alert>
            ))}
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="outline" onClick={consultarDestino} disabled={consultando || importando}>
                {consultando ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <ShieldCheck className="w-4 h-4 mr-2" />}
                Consultar el destino
              </Button>
              {destino && (
                <span className="text-sm text-muted-foreground">
                  Destino <strong>{destino.proyecto}</strong>: {destino.usuarios.length} usuario(s), {tablasConDatos} tabla(s) con datos.
                </span>
              )}
            </div>
            {destino && faltantes.length > 0 && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>Faltan usuarios en el destino</AlertTitle>
                <AlertDescription>Deben existir antes de importar, con el mismo id: {faltantes.map((u) => u.email).join(", ")}.</AlertDescription>
              </Alert>
            )}
            {destino && tablasConDatos > 0 && (
              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>El destino ya tiene datos</AlertTitle>
                <AlertDescription>La carga es repetible: las filas que ya existen se omiten, no se duplican ni se modifican.</AlertDescription>
              </Alert>
            )}
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="text-sm font-medium" htmlFor="seq">Último número de proyecto en el origen (opcional)</label>
                <Input id="seq" className="w-64" inputMode="numeric" placeholder="p. ej. 1994" value={secuencia} onChange={(e) => setSecuencia(e.target.value.replace(/\D/g, ""))} disabled={importando} />
              </div>
              <Button onClick={() => setConfirmar(true)} disabled={!puedeImportar}>
                {importando ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Upload className="w-4 h-4 mr-2" />}
                Importar datos
              </Button>
            </div>
            {!destino && plan.problemas.length === 0 && <p className="text-xs text-muted-foreground">Primero consulte el destino: así se comprueba que los usuarios existan.</p>}
          </CardContent>
        </Card>
      )}

      {(importando || verificando) && progreso && (
        <Card>
          <CardContent className="pt-6 space-y-2">
            <p className="text-sm">{importando ? "Importando" : "Verificando"} <strong>{progreso.tabla}</strong> ({progreso.indice} de {progreso.totalTablas})</p>
            <Progress value={(progreso.indice / progreso.totalTablas) * 100} />
          </CardContent>
        </Card>
      )}

      {resultado && (
        <Card>
          <CardHeader><CardTitle className="text-base">3. Resultado de la importación</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader><TableRow><TableHead>Tabla</TableHead><TableHead className="text-right">Enviadas</TableHead><TableHead className="text-right">Insertadas</TableHead><TableHead className="text-right">Ya existían</TableHead></TableRow></TableHeader>
              <TableBody>
                {resultado.map((r) => (
                  <TableRow key={r.tabla}><TableCell className="font-mono text-xs">{r.tabla}</TableCell><TableCell className="text-right">{r.enviadas}</TableCell><TableCell className="text-right">{r.insertadas}</TableCell><TableCell className="text-right">{r.existentes}</TableCell></TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {archivos.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">4. Verificación contra los archivos originales</CardTitle>
            <CardDescription>Vuelve a leer cada tabla de este sistema y compara su huella con la del manifiesto: si coincide, la tabla es idéntica fila por fila.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-3">
              <Button variant="outline" onClick={verificar} disabled={verificando || importando}>
                {verificando ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <CheckCircle2 className="w-4 h-4 mr-2" />}
                Verificar
              </Button>
              {(resultado || verificacion) && (
                <Button variant="outline" onClick={descargarInforme}><Download className="w-4 h-4 mr-2" />Descargar informe</Button>
              )}
            </div>
            {resumen && (
              <Alert variant={resumen.fallos > 0 ? "destructive" : "default"}>
                {resumen.fallos > 0 ? <AlertTriangle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
                <AlertTitle>{resumen.fallos > 0 ? `${resumen.fallos} tabla(s) con diferencias` : "Sin diferencias"}</AlertTitle>
                <AlertDescription>{resumen.ok} idéntica(s){resumen.volatiles > 0 ? `, ${resumen.volatiles} que cambian solas (perfiles / registro de actividad)` : ""}.</AlertDescription>
              </Alert>
            )}
            {verificacion && (
              <Table>
                <TableHeader><TableRow><TableHead>Tabla</TableHead><TableHead className="text-right">Esperadas</TableHead><TableHead className="text-right">Actuales</TableHead><TableHead>Estado</TableHead><TableHead>Detalle</TableHead></TableRow></TableHeader>
                <TableBody>
                  {verificacion.map((v) => (
                    <TableRow key={v.tabla}>
                      <TableCell className="font-mono text-xs">{v.tabla}</TableCell>
                      <TableCell className="text-right">{v.esperadas}</TableCell>
                      <TableCell className="text-right">{v.actuales ?? "—"}</TableCell>
                      <TableCell><Badge variant={ETIQUETA[v.estado].variante}>{ETIQUETA[v.estado].texto}</Badge></TableCell>
                      <TableCell className="text-xs text-muted-foreground">{v.detalle}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      <AlertDialog open={confirmar} onOpenChange={setConfirmar}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Importar los datos en {refDestino}?</AlertDialogTitle>
            <AlertDialogDescription>
              Se insertarán hasta {plan?.totalFilas.toLocaleString()} filas en {plan?.tablas.length} tablas. No se borra ni se modifica nada que ya exista.
              Escriba el nombre del proyecto destino para confirmar.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Input value={textoConfirmacion} onChange={(e) => setTextoConfirmacion(e.target.value)} placeholder={refDestino} />
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <Button onClick={importar} disabled={textoConfirmacion.trim() !== refDestino}>Importar</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
