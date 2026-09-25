import ExportModuloButton from "@/components/export/ExportModuloButton";
import { useState, useMemo } from "react";
import { useEmpresas } from "@/hooks/useEmpresas";
import { useProyectos } from "@/hooks/useProyectos";
import { useAllChecklistItems, ChecklistItem } from "@/hooks/useEmpresaChecklist";
import { useHistorialEstatusByIds, HistorialEstatusRow } from "@/hooks/useHistorialEstatus";
import { compararHistorialMasRecientePrimero } from "@/lib/estatusVigente";
import { useCategorias } from "@/hooks/useCategorias";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ArrowLeft, Building2, Search, ChevronDown, ChevronsUpDown, ClipboardCheck, Download } from "lucide-react";
import { cn } from "@/lib/utils";
import { useNavigate } from "react-router-dom";
import EmpresaChecklistPanel from "@/components/empresas/EmpresaChecklistPanel";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import { formatChecklistDate, formatCompletedDate } from "@/lib/checklist-date-utils";

export default function ReunionesPage() {
  const navigate = useNavigate();
  const { data: empresas = [] } = useEmpresas();
  const { data: proyectos = [] } = useProyectos();
  const { data: allItems = [] } = useAllChecklistItems();
  const { data: categorias = [] } = useCategorias();
  const [search, setSearch] = useState("");
  const [filterEmpresaIds, setFilterEmpresaIds] = useState<string[]>([]);
  const [filterProyectoIds, setFilterProyectoIds] = useState<string[]>([]);
  // Filter values: "cat:<id>" for category, "sub:<id>" for subcategory
  const [filterEstatusKeys, setFilterEstatusKeys] = useState<string[]>([]);
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});
  const [selectedKeys, setSelectedKeys] = useState<Record<string, boolean>>({});

  const allPeIds = useMemo(() => {
    const ids: string[] = [];
    for (const p of proyectos) {
      for (const pe of ((p as any).proyecto_empresas || [])) ids.push(pe.id);
    }
    return ids;
  }, [proyectos]);
  const { data: allHistorialData } = useHistorialEstatusByIds(allPeIds);

  // Entrada de historial más reciente por proyecto_empresa_id (fecha más
  // reciente; a igual fecha, la registrada más tarde). REGLA: el estatus vigente
  // de una empresa es siempre esa entrada; el estatus guardado en
  // proyecto_empresas solo se usa si la empresa todavía no tiene historial.
  const latestHistorialByPe = useMemo(() => {
    const map = new Map<string, HistorialEstatusRow>();
    for (const h of (allHistorialData || [])) {
      const existing = map.get(h.proyecto_empresa_id);
      if (!existing || compararHistorialMasRecientePrimero(h, existing) < 0) map.set(h.proyecto_empresa_id, h);
    }
    return map;
  }, [allHistorialData]);

  // Build groups: one row per proyecto+empresa link, whether or not it has
  // notes yet — a project matching the filters must never be missing here
  // just because nobody has added a note to it (previously it was invisible
  // in that case; see the request that added the empty-items case below).
  const groups = useMemo(() => {
    const result: { proyectoId: string; proyectoName: string; empresaId: string; empresaName: string; items: ChecklistItem[]; categoriaId: string | null; subcategoriaId: string | null }[] = [];

    const itemsByCombo = new Map<string, ChecklistItem[]>();
    allItems.forEach(item => {
      if (!item.proyecto_id || !item.empresa_id) return;
      const key = `${item.proyecto_id}|${item.empresa_id}`;
      const arr = itemsByCombo.get(key);
      if (arr) arr.push(item); else itemsByCombo.set(key, [item]);
    });

    for (const proy of proyectos) {
      for (const pe of ((proy as any).proyecto_empresas || [])) {
        const emp = empresas.find(e => e.id === pe.empresa_id);
        if (!emp) continue;
        // Regla: manda la entrada más reciente del historial; el estatus
        // guardado solo si no hay historial.
        const latest = latestHistorialByPe.get(pe.id);
        result.push({
          proyectoId: proy.id,
          proyectoName: proy.nombre,
          empresaId: pe.empresa_id,
          empresaName: emp.nombre,
          items: itemsByCombo.get(`${proy.id}|${pe.empresa_id}`) || [],
          categoriaId: (latest ? latest.categoria_id : pe.categoria_id) ?? null,
          subcategoriaId: (latest ? latest.subcategoria_id : pe.subcategoria_id) ?? null,
        });
      }
    }

    return result.sort((a, b) => a.proyectoName.localeCompare(b.proyectoName));
  }, [allItems, proyectos, empresas, latestHistorialByPe]);

  // Apply filters
  const filtered = useMemo(() => {
    let g = groups;
    if (filterProyectoIds.length > 0) g = g.filter(x => filterProyectoIds.includes(x.proyectoId));
    if (filterEmpresaIds.length > 0) g = g.filter(x => filterEmpresaIds.includes(x.empresaId));
    if (filterEstatusKeys.length > 0) {
      g = g.filter(x => {
        const catKey = x.categoriaId ? `cat:${x.categoriaId}` : null;
        const subKey = x.subcategoriaId ? `sub:${x.subcategoriaId}` : null;
        return (catKey && filterEstatusKeys.includes(catKey)) || (subKey && filterEstatusKeys.includes(subKey));
      });
    }
    if (search) {
      const s = search.toLowerCase();
      g = g.filter(x => {
        // Search in project name, empresa name
        if (x.proyectoName.toLowerCase().includes(s)) return true;
        if (x.empresaName.toLowerCase().includes(s)) return true;
        // Search in checklist item texts
        if (x.items.some(i => i.text.toLowerCase().includes(s))) return true;
        // Search in empresa notas_atencion_especial
        const emp = empresas.find(e => e.id === x.empresaId);
        if (emp && (emp as any).notas_atencion_especial?.toLowerCase().includes(s)) return true;
        return false;
      });
    }
    return g;
  }, [groups, filterProyectoIds, filterEmpresaIds, filterEstatusKeys, search, empresas]);

  // Faceted filter options: each dropdown only shows options valid given the
  // OTHER active filters (excluding its own axis). This prevents selecting a
  // project that has no link to the currently-selected empresa, which was the
  // root cause of rows disappearing from results after combining filters.
  const uniqueEmpresas = useMemo(() => {
    // Empresa options: filter by proyecto + estatus, but NOT by empresa itself.
    let g = groups;
    if (filterProyectoIds.length > 0) g = g.filter(x => filterProyectoIds.includes(x.proyectoId));
    if (filterEstatusKeys.length > 0) {
      g = g.filter(x => {
        const catKey = x.categoriaId ? `cat:${x.categoriaId}` : null;
        const subKey = x.subcategoriaId ? `sub:${x.subcategoriaId}` : null;
        return (catKey && filterEstatusKeys.includes(catKey)) || (subKey && filterEstatusKeys.includes(subKey));
      });
    }
    const ids = new Set(g.map(x => x.empresaId));
    return empresas.filter(e => ids.has(e.id));
  }, [groups, filterProyectoIds, filterEstatusKeys, empresas]);

  const uniqueProyectos = useMemo(() => {
    // Proyecto options: filter by empresa + estatus, but NOT by proyecto itself.
    let g = groups;
    if (filterEmpresaIds.length > 0) g = g.filter(x => filterEmpresaIds.includes(x.empresaId));
    if (filterEstatusKeys.length > 0) {
      g = g.filter(x => {
        const catKey = x.categoriaId ? `cat:${x.categoriaId}` : null;
        const subKey = x.subcategoriaId ? `sub:${x.subcategoriaId}` : null;
        return (catKey && filterEstatusKeys.includes(catKey)) || (subKey && filterEstatusKeys.includes(subKey));
      });
    }
    const ids = new Set(g.map(x => x.proyectoId));
    return proyectos.filter(p => ids.has(p.id));
  }, [groups, filterEmpresaIds, filterEstatusKeys, proyectos]);

  const toggleAll = () => {
    const allExpanded = filtered.every(g => expandedKeys[`${g.proyectoId}|${g.empresaId}`]);
    const newKeys = { ...expandedKeys };
    filtered.forEach(g => { newKeys[`${g.proyectoId}|${g.empresaId}`] = !allExpanded; });
    setExpandedKeys(newKeys);
  };

  // Stats
  const totalItems = filtered.reduce((acc, g) => acc + g.items.length, 0);
  const completedItems = filtered.reduce((acc, g) => acc + g.items.filter(i => i.is_completed).length, 0);

  // Build flat rows for export (respecting hierarchy via indentation)
  const buildExportRows = (groupsToExport = filtered) => {
    const rows: Array<{ proyecto: string; empresa: string; estatus: string; fecha: string; nota: string; estado: string; completado: string }> = [];
    groupsToExport.forEach(group => {
      const cat = categorias.find(c => c.id === group.categoriaId);
      const sub = cat?.subcategorias_proyecto.find(s => s.id === group.subcategoriaId);
      const estatusLabel = sub ? `${cat?.nombre ?? ""} / ${sub.nombre}` : (cat?.nombre ?? "");

      // Build tree
      const childrenMap: Record<string, ChecklistItem[]> = {};
      group.items.forEach(it => {
        const pid = it.parent_id || "root";
        if (!childrenMap[pid]) childrenMap[pid] = [];
        childrenMap[pid].push(it);
      });
      const walk = (parentId: string, depth: number) => {
        (childrenMap[parentId] || []).forEach(it => {
          rows.push({
            proyecto: group.proyectoName,
            empresa: group.empresaName,
            estatus: estatusLabel,
            fecha: formatChecklistDate(it.created_at),
            nota: `${"  ".repeat(depth)}${depth > 0 ? "↳ " : ""}${it.text}`,
            estado: it.is_completed ? "Completado" : "Pendiente",
            completado: it.is_completed && it.completed_at ? formatCompletedDate(it.completed_at) : "",
          });
          walk(it.id, depth + 1);
        });
      };
      walk("root", 0);
    });
    return rows;
  };

  const getGroupsToExport = () => {
    const selected = filtered.filter(g => selectedKeys[`${g.proyectoId}|${g.empresaId}`]);
    return selected.length > 0 ? selected : filtered;
  };

  const exportToExcel = () => {
    const rows = buildExportRows(getGroupsToExport());
    const ws = XLSX.utils.json_to_sheet(rows.map(r => ({
      Proyecto: r.proyecto,
      Empresa: r.empresa,
      "Estatus (x Empresa)": r.estatus,
      Fecha: r.fecha,
      Nota: r.nota,
      Estado: r.estado,
      "Completado el": r.completado,
    })));
    ws["!cols"] = [{ wch: 30 }, { wch: 25 }, { wch: 28 }, { wch: 12 }, { wch: 60 }, { wch: 14 }, { wch: 18 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Reuniones");
    const ts = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `reuniones_${ts}.xlsx`);
  };

  const exportToPDF = () => {
    const groupsToExport = getGroupsToExport();
    const rows = buildExportRows(groupsToExport);
    const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
    doc.setFontSize(14);
    doc.text("Reuniones — Notas por Proyecto y Empresa", 40, 40);
    doc.setFontSize(9);
    const totalGroupItems = groupsToExport.reduce((acc, g) => acc + g.items.length, 0);
    const completedGroupItems = groupsToExport.reduce((acc, g) => acc + g.items.filter(i => i.is_completed).length, 0);
    doc.text(`${completedGroupItems}/${totalGroupItems} completados · ${groupsToExport.length} registros · ${new Date().toLocaleString()}`, 40, 56);
    autoTable(doc, {
      startY: 70,
      head: [["Proyecto", "Empresa", "Estatus (x Empresa)", "Fecha", "Nota", "Estado", "Completado el"]],
      body: rows.map(r => [r.proyecto, r.empresa, r.estatus, r.fecha, r.nota, r.estado, r.completado]),
      styles: { fontSize: 8, cellPadding: 3, overflow: "linebreak" },
      headStyles: { fillColor: [60, 60, 60] },
      columnStyles: {
        0: { cellWidth: 110 },
        1: { cellWidth: 90 },
        2: { cellWidth: 110 },
        3: { cellWidth: 50 },
        4: { cellWidth: "auto" },
        5: { cellWidth: 55 },
        6: { cellWidth: 70 },
      },
      didParseCell: (data) => {
        if (data.section === "body" && data.column.index === 5) {
          if (data.cell.raw === "Completado") data.cell.styles.textColor = [22, 163, 74];
          else data.cell.styles.textColor = [220, 38, 38];
        }
      },
    });
    const ts = new Date().toISOString().slice(0, 10);
    doc.save(`reuniones_${ts}.pdf`);
  };

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-background border-b pb-3 mb-4 flex flex-wrap items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div className="flex items-center gap-2">
          <ClipboardCheck className="w-5 h-5 text-primary" />
          <h1 className="text-xl font-bold">Reuniones</h1>
        </div>
        <span className="text-sm text-muted-foreground">
          {completedItems}/{totalItems} completados · {filtered.length} registros
        </span>

        <ExportModuloButton modulo="reuniones" />
        {(() => {
          const selectedCount = filtered.filter(g => selectedKeys[`${g.proyectoId}|${g.empresaId}`]).length;
          const allSelected = filtered.length > 0 && selectedCount === filtered.length;
          return (
            <label className="flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer select-none">
              <Checkbox
                checked={allSelected}
                onCheckedChange={(c) => {
                  if (c) {
                    const next: Record<string, boolean> = {};
                    filtered.forEach(g => { next[`${g.proyectoId}|${g.empresaId}`] = true; });
                    setSelectedKeys(next);
                  } else {
                    setSelectedKeys({});
                  }
                }}
              />
              Seleccionar todo {selectedCount > 0 && `(${selectedCount})`}
            </label>
          );
        })()}

        <div className="relative ml-auto">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Buscar..." value={search} onChange={e => setSearch(e.target.value)} className="pl-8 w-48" />
        </div>

        {/* Proyecto filter */}
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm">
              Proyecto {filterProyectoIds.length > 0 && `(${filterProyectoIds.length})`}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-64 max-h-60 overflow-y-auto p-2">
            {uniqueProyectos.map(p => (
              <label key={p.id} className="flex items-center gap-2 py-1 px-2 text-sm hover:bg-muted rounded cursor-pointer">
                <Checkbox
                  checked={filterProyectoIds.includes(p.id)}
                  onCheckedChange={c => setFilterProyectoIds(prev => c ? [...prev, p.id] : prev.filter(x => x !== p.id))}
                />
                {p.nombre}
              </label>
            ))}
            {filterProyectoIds.length > 0 && (
              <Button variant="ghost" size="sm" className="w-full mt-1" onClick={() => setFilterProyectoIds([])}>Limpiar</Button>
            )}
          </PopoverContent>
        </Popover>

        {/* Empresa filter */}
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm">
              Empresa {filterEmpresaIds.length > 0 && `(${filterEmpresaIds.length})`}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-64 max-h-60 overflow-y-auto p-2">
            {uniqueEmpresas.map(e => (
              <label key={e.id} className="flex items-center gap-2 py-1 px-2 text-sm hover:bg-muted rounded cursor-pointer">
                <Checkbox
                  checked={filterEmpresaIds.includes(e.id)}
                  onCheckedChange={c => setFilterEmpresaIds(prev => c ? [...prev, e.id] : prev.filter(x => x !== e.id))}
                />
                {e.nombre}
              </label>
            ))}
            {filterEmpresaIds.length > 0 && (
              <Button variant="ghost" size="sm" className="w-full mt-1" onClick={() => setFilterEmpresaIds([])}>Limpiar</Button>
            )}
          </PopoverContent>
        </Popover>

        {/* Estatus (x Empresa) filter */}
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm">
              Estatus (x Empresa) {filterEstatusKeys.length > 0 && `(${filterEstatusKeys.length})`}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-72 max-h-72 overflow-y-auto p-2">
            {categorias.map(cat => {
              const catKey = `cat:${cat.id}`;
              return (
                <div key={cat.id} className="mb-1">
                  <label className="flex items-center gap-2 py-1 px-2 text-sm font-medium hover:bg-muted rounded cursor-pointer">
                    <Checkbox
                      checked={filterEstatusKeys.includes(catKey)}
                      onCheckedChange={c => setFilterEstatusKeys(prev => c ? [...prev, catKey] : prev.filter(x => x !== catKey))}
                    />
                    <span className="inline-block w-2 h-2 rounded-full" style={{ background: cat.color }} />
                    {cat.nombre}
                  </label>
                  {cat.subcategorias_proyecto.map(sub => {
                    const subKey = `sub:${sub.id}`;
                    return (
                      <label key={sub.id} className="flex items-center gap-2 py-1 pl-7 pr-2 text-xs hover:bg-muted rounded cursor-pointer">
                        <Checkbox
                          checked={filterEstatusKeys.includes(subKey)}
                          onCheckedChange={c => setFilterEstatusKeys(prev => c ? [...prev, subKey] : prev.filter(x => x !== subKey))}
                        />
                        <span className="inline-block w-2 h-2 rounded-full" style={{ background: sub.color }} />
                        {sub.nombre}
                      </label>
                    );
                  })}
                </div>
              );
            })}
            {filterEstatusKeys.length > 0 && (
              <Button variant="ghost" size="sm" className="w-full mt-1" onClick={() => setFilterEstatusKeys([])}>Limpiar</Button>
            )}
          </PopoverContent>
        </Popover>

        <Button variant="outline" size="sm" onClick={toggleAll}>
          <ChevronsUpDown className="w-4 h-4 mr-1" /> Expandir/Contraer
        </Button>

        {(() => {
          const selectedCount = filtered.filter(g => selectedKeys[`${g.proyectoId}|${g.empresaId}`]).length;
          const exportCount = selectedCount > 0 ? selectedCount : filtered.length;
          const label = selectedCount > 0 ? `Exportar (${selectedCount})` : "Exportar todo";
          return (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" disabled={exportCount === 0}>
                  <Download className="w-4 h-4 mr-1" /> {label}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={exportToExcel}>Exportar a Excel (.xlsx)</DropdownMenuItem>
                <DropdownMenuItem onClick={exportToPDF}>Exportar a PDF</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          );
        })()}
      </div>

      {/* List */}
      <div className="flex-1 space-y-3 overflow-auto">
        {filtered.length === 0 && (
          <p className="text-center text-muted-foreground py-12">
            {allItems.length === 0 ? "No hay ítems de checklist aún. Crea uno desde las notas de un proyecto." : "Sin resultados para los filtros aplicados."}
          </p>
        )}
        {filtered.map(group => {
          const key = `${group.proyectoId}|${group.empresaId}`;
          const isExpanded = expandedKeys[key] ?? false;
          const completed = group.items.filter(i => i.is_completed).length;
          return (
            <Card key={key}>
              <Collapsible open={isExpanded} onOpenChange={() => setExpandedKeys(prev => ({ ...prev, [key]: !prev[key] }))}>
                <CardHeader className="py-3 px-4">
                  <div className="flex items-center gap-3 w-full">
                    <Checkbox
                      checked={!!selectedKeys[key]}
                      onCheckedChange={(c) => setSelectedKeys(prev => ({ ...prev, [key]: !!c }))}
                      onClick={(e) => e.stopPropagation()}
                      title="Seleccionar para exportar"
                    />
                    <CollapsibleTrigger className="flex items-center gap-3 flex-1 text-left">
                      <ChevronDown className={cn("w-4 h-4 transition-transform shrink-0", !isExpanded && "-rotate-90")} />
                      <div className="flex-1 min-w-0">
                        <CardTitle className="text-sm font-semibold">{group.proyectoName}</CardTitle>
                        <div className="flex items-center gap-2 mt-0.5">
                          <Building2 className="w-3.5 h-3.5 text-muted-foreground" />
                          <span className="text-xs text-muted-foreground">{group.empresaName}</span>
                          <span className="text-xs text-muted-foreground">· {completed}/{group.items.length} completados</span>
                        </div>
                      </div>
                    </CollapsibleTrigger>
                  </div>
                </CardHeader>
                <CollapsibleContent>
                  <CardContent className="pt-0 px-4 pb-4">
                    <EmpresaChecklistPanel empresaId={group.empresaId} proyectoId={group.proyectoId} />
                  </CardContent>
                </CollapsibleContent>
              </Collapsible>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
