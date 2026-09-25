import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { descargarBlob, exportarModulo } from "@/lib/export/export-module";
import { MODULOS, type ModuloKey } from "@/lib/export/registry";
import { useExportAdmin } from "./ExportAdminContext";

/**
 * Descarga un ZIP (JSON + CSV + manifiesto) con los datos del módulo. Solo
 * lo ve un administrador. Solo lee: nunca escribe en la base de datos.
 */
export default function ExportModuloButton({ modulo, className }: { modulo: ModuloKey; className?: string }) {
  const isAdmin = useExportAdmin();
  const [ocupado, setOcupado] = useState(false);
  if (!isAdmin) return null;

  const exportar = async () => {
    setOcupado(true);
    const id = toast.loading("Preparando exportación…");
    try {
      const { data } = await supabase.auth.getSession();
      const r = await exportarModulo(modulo, {
        usuario: data.session?.user.email ?? null,
        onProgreso: (p) => toast.loading(`Exportando ${p.tabla} (${p.indice}/${p.total})…`, { id }),
      });
      descargarBlob(r.blob, r.nombreArchivo);
      if (r.advertencias.length > 0) {
        toast.warning(`Exportación de ${MODULOS[modulo].titulo} con advertencias`, {
          id,
          description: r.advertencias.join("\n"),
          duration: 15000,
        });
      } else {
        toast.success(`${MODULOS[modulo].titulo} exportado`, {
          id,
          description: `${r.totalFilas} filas · ${r.nombreArchivo}`,
        });
      }
    } catch (e) {
      toast.error("No se pudo exportar", { id, description: e instanceof Error ? e.message : String(e) });
    } finally {
      setOcupado(false);
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className={className}
      onClick={exportar}
      disabled={ocupado}
      title={`Exportar datos de ${MODULOS[modulo].titulo} (ZIP con JSON, CSV y manifiesto)`}
    >
      {ocupado ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Download className="w-4 h-4 mr-1.5" />}
      Exportar datos
    </Button>
  );
}
