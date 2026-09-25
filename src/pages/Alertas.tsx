import ExportModuloButton from "@/components/export/ExportModuloButton";
import React, { useState, useMemo, useEffect } from "react";
import { motion } from "framer-motion";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Bell, Plus, Pencil, Trash2, CheckCircle2, Circle, Loader2, AlertTriangle, Clock, CalendarDays, GitBranch, RotateCcw, ArrowUpDown, X, Search as SearchIcon, Copy, Tags, Check, ChevronsUpDown, AtSign, FolderKanban } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Calendar } from "@/components/ui/calendar";
import { toast } from "sonner";
import { registrarCambioEstatusPorProyectoEmpresa } from "@/hooks/useHistorialEstatus";
import KpiCard from "@/components/dashboard/KpiCard";
import {
  useAlertas,
  useCreateAlerta,
  useUpdateAlerta,
  useDeleteAlerta,
  useToggleAlertaCompletada,
  AlertaWithRelations,
  AlertaInput } from
"@/hooks/useAlertas";
import { useEmpresas } from "@/hooks/useEmpresas";
import { useCategorias } from "@/hooks/useCategorias";
import { useProyectos } from "@/hooks/useProyectos";
import { useAuth } from "@/hooks/useAuth";
import { useDelegacionesActivas } from "@/hooks/useDelegaciones";
import { useMyMentionsUnreadCount } from "@/hooks/useChecklistMentions";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { useQuery } from "@tanstack/react-query";
import AlertaFormDialog from "@/components/alertas/AlertaFormDialog";
import CompleteAlertaDialog from "@/components/alertas/CompleteAlertaDialog";
import AlertaTreeDialog from "@/components/alertas/AlertaTreeDialog";
import DeletedAlertasDialog from "@/components/alertas/DeletedAlertasDialog";
import ClasificacionesAlertaDialog from "@/components/alertas/ClasificacionesAlertaDialog";
import { useClasificacionesAlerta } from "@/hooks/useClasificacionesAlerta";
import { getNextClasificacion } from "@/lib/clasificacion-utils";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from
"@/components/ui/alert-dialog";
import { format, isToday, isBefore, startOfDay, addDays } from "date-fns";
import { parseLocalDate } from "@/lib/date-utils";
import { es } from "date-fns/locale";
import { cn } from "@/lib/utils";

type FilterTab = "todas" | "activas" | "7dias" | "30dias" | "vencidas" | "sin_alerta";
type SortDir = "asc" | "desc";

export default function Alertas() {
  const { data: alertas, isLoading } = useAlertas();
  const { data: empresas } = useEmpresas();
  const { data: categoriasComerciales } = useCategorias();
  const { data: proyectosRaw } = useProyectos();
  const { data: clasificaciones } = useClasificacionesAlerta();
  const { user, isAdmin } = useAuth();
  const { data: delegacionesActivas } = useDelegacionesActivas();
  const { data: unreadMentions = 0 } = useMyMentionsUnreadCount(user?.id);
  const createAlerta = useCreateAlerta();
  const updateAlerta = useUpdateAlerta();
  const deleteAlerta = useDeleteAlerta();
  const toggleCompletada = useToggleAlertaCompletada();
  const queryClient = useQueryClient();

  const [detectingDuplicates, setDetectingDuplicates] = useState(false);
  const [duplicatesResult, setDuplicatesResult] = useState<{duplicates: any[];total_alertas: number;} | null>(null);
  const [showDuplicatesDialog, setShowDuplicatesDialog] = useState(false);

  const { data: profiles } = useQuery({
    queryKey: ["profiles-all"],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("user_id, display_name");
      return data || [];
    }
  });

  // Fetch proyecto_empresas with their commercial categories
  const { data: proyectoEmpresas } = useQuery({
    queryKey: ["proyecto-empresas-categorias"],
    queryFn: async () => {
      const { data, error } = await supabase.
      from("proyecto_empresas").
      select("proyecto_id, empresa_id, categoria_id, subcategoria_id, categorias_proyecto(id, nombre, color), subcategorias_proyecto(id, nombre, color)");
      if (error) throw error;
      return data || [];
    }
  });

  const navigate = useNavigate();
  const [searchParamsAlertas] = useSearchParams();

  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<FilterTab>("activas");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<AlertaWithRelations | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [completeTarget, setCompleteTarget] = useState<AlertaWithRelations | null>(null);
  const [completeMode, setCompleteMode] = useState<"complete" | "uncomplete">("complete");
  const [createDefaults, setCreateDefaults] = useState<{proyectoId?: string;empresaId?: string;parentAlertaId?: string;clasificacionId?: string;subclasificacionId?: string;categoriaProyectoId?: string;subcategoriaProyectoId?: string;}>({});
  const [pendingCompleteId, setPendingCompleteId] = useState<string | null>(null);
  const [showTree, setShowTree] = useState(false);
  const [treeRootId, setTreeRootId] = useState<string | null>(null);
  const [showDeleted, setShowDeleted] = useState(false);
  const [showClasificaciones, setShowClasificaciones] = useState(false);
  const [filterProyecto, setFilterProyecto] = useState<Set<string>>(new Set());
  const [filterClasificacion, setFilterClasificacion] = useState<Set<string>>(new Set());
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [fechaDesde, setFechaDesde] = useState<Date | undefined>(undefined);
  const [fechaHasta, setFechaHasta] = useState<Date | undefined>(undefined);

  // Restore filters from sessionStorage when returning from Proyectos
  useEffect(() => {
    if (searchParamsAlertas.get("restore") === "1") {
      try {
        const saved = sessionStorage.getItem("alertas-filters");
        if (saved) {
          const f = JSON.parse(saved);
          if (f.search) setSearch(f.search);
          if (f.activeTab) setActiveTab(f.activeTab);
          if (f.filterProyecto) {try {setFilterProyecto(new Set(JSON.parse(f.filterProyecto)));} catch {}}
          if (f.filterClasificacion) {
            try {setFilterClasificacion(new Set(JSON.parse(f.filterClasificacion)));} catch {}
          }
          if (f.sortDir) setSortDir(f.sortDir);
          if (f.fechaDesde) setFechaDesde(new Date(f.fechaDesde));
          if (f.fechaHasta) setFechaHasta(new Date(f.fechaHasta));
          sessionStorage.removeItem("alertas-filters");
        }
      } catch {}
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const saveFiltersAndNavigate = (proyectoId: string, empresaId?: string | null) => {
    sessionStorage.setItem("alertas-filters", JSON.stringify({
      search, activeTab, filterProyecto: JSON.stringify([...filterProyecto]), filterClasificacion: JSON.stringify([...filterClasificacion]), sortDir,
      fechaDesde: fechaDesde?.toISOString(),
      fechaHasta: fechaHasta?.toISOString()
    }));
    const params = new URLSearchParams({ highlight: proyectoId, from: "alertas" });
    if (empresaId) params.set("highlight_empresa", empresaId);
    navigate(`/proyectos?${params.toString()}`);
  };

  const today = startOfDay(new Date());
  const in7 = addDays(today, 7);
  const in30 = addDays(today, 30);

  const proyectosList = useMemo(() => {
    if (!proyectosRaw) return [];
    const seen = new Map<string, {id: string;nombre: string;numero: number;}>();
    proyectosRaw.forEach((p) => {
      if (!seen.has(p.nombre)) {
        seen.set(p.nombre, { id: p.id, nombre: p.nombre, numero: p.numero });
      }
    });
    return Array.from(seen.values()).sort((a, b) => a.numero - b.numero);
  }, [proyectosRaw]);

  // Proyectos sin NINGUNA alerta (ni a nivel proyecto ni por empresa). Se agrupa
  // por nombre — como cada empresa es una fila de proyecto, el grupo está "sin
  // alerta" solo si ninguna de sus filas aparece como proyecto_id de una alerta.
  const proyectosSinAlerta = useMemo(() => {
    if (!proyectosRaw) return [] as { nombre: string; numero: number; empresas: string[]; firstId: string }[];
    const conAlerta = new Set<string>();
    (alertas || []).forEach((a) => { if (a.proyecto_id) conAlerta.add(a.proyecto_id); });
    const groups = new Map<string, { nombre: string; numero: number; empresas: Set<string>; hasAlerta: boolean; firstId: string }>();
    proyectosRaw.forEach((p) => {
      let g = groups.get(p.nombre);
      if (!g) { g = { nombre: p.nombre, numero: p.numero, empresas: new Set(), hasAlerta: false, firstId: p.id }; groups.set(p.nombre, g); }
      if (conAlerta.has(p.id)) g.hasAlerta = true;
      (p.proyecto_empresas || []).forEach((pe: any) => { if (pe.empresas?.nombre) g.empresas.add(pe.empresas.nombre); });
    });
    return Array.from(groups.values())
      .filter((g) => !g.hasAlerta)
      .map((g) => ({ nombre: g.nombre, numero: g.numero, empresas: Array.from(g.empresas), firstId: g.firstId }))
      .sort((a, b) => a.numero - b.numero);
  }, [proyectosRaw, alertas]);

  const stats = useMemo(() => {
    if (!alertas) return { total: 0, activas: 0, prox7: 0, prox30: 0, vencidas: 0 };
    // Overdue alerts count as "vencidas" but are treated as completed visually
    const activas = alertas.filter((a) => !a.completada && !isBefore(parseLocalDate(a.fecha_seguimiento), today));
    const vencidas = alertas.filter((a) => !a.completada && isBefore(parseLocalDate(a.fecha_seguimiento), today));
    const prox7 = activas.filter((a) => {
      const d = parseLocalDate(a.fecha_seguimiento);
      return d >= today && d <= in7;
    });
    const prox30 = activas.filter((a) => {
      const d = parseLocalDate(a.fecha_seguimiento);
      return d >= today && d <= in30;
    });
    return { total: alertas.length, activas: activas.length, prox7: prox7.length, prox30: prox30.length, vencidas: vencidas.length };
  }, [alertas, today, in7, in30]);

  const filtered = useMemo(() => {
    if (!alertas) return [];
    let list = alertas;

    const isOverdue = (a: AlertaWithRelations) => !a.completada && isBefore(parseLocalDate(a.fecha_seguimiento), today);

    if (activeTab === "activas") list = list.filter((a) => !a.completada && !isOverdue(a));else
    if (activeTab === "vencidas") list = list.filter((a) => isOverdue(a));else
    if (activeTab === "7dias") list = list.filter((a) => !a.completada && !isOverdue(a) && parseLocalDate(a.fecha_seguimiento) <= in7);else
    if (activeTab === "30dias") list = list.filter((a) => !a.completada && !isOverdue(a) && parseLocalDate(a.fecha_seguimiento) <= in30);

    if (filterProyecto.size > 0 && proyectosRaw) {
      // Collect all sibling IDs for selected projects (projects sharing the same name)
      const allIds = new Set<string>();
      filterProyecto.forEach((pid) => {
        const selectedName = proyectosRaw.find((p) => p.id === pid)?.nombre;
        if (selectedName) {
          proyectosRaw.filter((p) => p.nombre === selectedName).forEach((p) => allIds.add(p.id));
        } else {
          allIds.add(pid);
        }
      });
      list = list.filter((a) => allIds.has(a.proyecto_id));
    }

    if (filterClasificacion.size > 0) {
      list = list.filter((a) => {
        if (!a.alerta_clasificaciones || a.alerta_clasificaciones.length === 0) return false;
        return a.alerta_clasificaciones.some((ac) => {
          return filterClasificacion.has(`c:${ac.clasificacion_id}`) ||
          ac.subclasificacion_id && filterClasificacion.has(`s:${ac.subclasificacion_id}`);
        });
      });
    }

    if (fechaDesde) {
      const desde = startOfDay(fechaDesde);
      list = list.filter((a) => parseLocalDate(a.fecha_seguimiento) >= desde);
    }
    if (fechaHasta) {
      const hasta = startOfDay(fechaHasta);
      list = list.filter((a) => parseLocalDate(a.fecha_seguimiento) <= hasta);
    }

    if (search.trim()) {
      const s = search.toLowerCase();
      list = list.filter((a) =>
      a.texto.toLowerCase().includes(s) ||
      ((a as any).titulo || "").toLowerCase().includes(s) ||
      a.proyectos?.nombre?.toLowerCase().includes(s) ||
      a.empresas?.nombre?.toLowerCase().includes(s) ||
      a.responsable_profile?.display_name?.toLowerCase().includes(s) ||
      proyectosRaw?.some((p) =>
      p.id === a.proyecto_id &&
      p.proyecto_clientes?.some((pc: any) =>
      pc.clientes?.nombre?.toLowerCase().includes(s)
      )
      )
      );
    }

    list = [...list].sort((a, b) => {
      const diff = parseLocalDate(a.fecha_seguimiento).getTime() - parseLocalDate(b.fecha_seguimiento).getTime();
      return sortDir === "asc" ? diff : -diff;
    });

    return list;
  }, [alertas, activeTab, search, today, in7, in30, filterProyecto, filterClasificacion, sortDir, fechaDesde, fechaHasta, proyectosRaw]);


  const handleDetectDuplicates = async (dryRun: boolean) => {
    setDetectingDuplicates(true);
    try {
      const { data, error } = await supabase.functions.invoke("detect-duplicates", {
        body: { dryRun }
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      if (dryRun) {
        setDuplicatesResult(data);
        setShowDuplicatesDialog(true);
      } else {
        toast.success(`${data.duplicates_found} alertas duplicadas eliminadas`);
        setShowDuplicatesDialog(false);
        setDuplicatesResult(null);
        queryClient.invalidateQueries({ queryKey: ["alertas"] });
        queryClient.invalidateQueries({ queryKey: ["alertas-all"] });
      }
    } catch (e: any) {
      toast.error(e.message || "Error detectando duplicados");
    } finally {
      setDetectingDuplicates(false);
    }
  };

  const handleSubmit = async (data: AlertaInput & {id?: string;}) => {
    if (data.empresa_id === "none") data.empresa_id = null;
    if (pendingCompleteId) {
      const alertaToComplete = alertas?.find((a) => a.id === pendingCompleteId);
      let onBehalfOf: string | undefined;
      if (alertaToComplete && user && alertaToComplete.usuario_responsable_id !== user.id && !isAdmin) {
        const deleg = delegacionesActivas?.find((d) => d.delegante_id === alertaToComplete.usuario_responsable_id);
        if (deleg) {
          const deleganteProfile = profiles?.find((p) => p.user_id === deleg.delegante_id);
          onBehalfOf = deleganteProfile?.display_name  || "";
        }
      }
      await toggleCompletada.mutateAsync({
        id: pendingCompleteId,
        completada: true,
        on_behalf_of: onBehalfOf
      });
      setPendingCompleteId(null);
    }
    if (data.id) {
      updateAlerta.mutate(data as AlertaInput & {id: string;});
    } else {
      createAlerta.mutate(data);
    }
  };

  const isVencida = (a: AlertaWithRelations) => !a.completada && isBefore(parseLocalDate(a.fecha_seguimiento), today);

  const tabs: {key: FilterTab;label: string;count: number;}[] = [
  { key: "todas", label: "Todas", count: stats.total },
  { key: "activas", label: "Activas", count: stats.activas },
  { key: "7dias", label: "Próx. 7 días", count: stats.prox7 },
  { key: "30dias", label: "Próx. 30 días", count: stats.prox30 },
  { key: "vencidas", label: "Vencidas", count: stats.vencidas }];


  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>);

  }

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-destructive bg-primary-foreground font-sans">Central de Alertas</h1>
          <p className="text-muted-foreground mt-1">Gestión y seguimiento de alertas por proyecto</p>
        </div>
        <div className="flex gap-2">
          <ExportModuloButton modulo="alertas" />
          <Button variant="outline" size="sm" onClick={() => handleDetectDuplicates(true)} disabled={detectingDuplicates}>
            {detectingDuplicates ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Copy className="w-4 h-4 mr-1" />}
            {detectingDuplicates ? "Analizando..." : "Detectar duplicados IA"}
          </Button>
          <Button variant="outline" size="sm" onClick={() => {setTreeRootId(null);setShowTree(true);}}>
            <GitBranch className="w-4 h-4 mr-1" /> Árbol
          </Button>
          {isAdmin &&
          <Button variant="outline" size="sm" onClick={() => setShowClasificaciones(true)}>
              <Tags className="w-4 h-4 mr-1" /> Clasificación
            </Button>
          }
          <Button variant="outline" size="sm" onClick={() => setShowDeleted(true)}>
            <RotateCcw className="w-4 h-4 mr-1" /> Eliminadas
          </Button>
          <Button variant="outline" size="sm" onClick={() => navigate("/menciones")} className="relative">
            <AtSign className="w-4 h-4 mr-1" /> Menciones
            {unreadMentions > 0 && (
              <span className="ml-1 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-primary text-primary-foreground text-[10px] font-semibold">
                {unreadMentions}
              </span>
            )}
          </Button>
          <Button onClick={() => {setEditTarget(null);setCreateDefaults({});setDialogOpen(true);}}>
            <Plus className="w-4 h-4 mr-2" /> Nueva Alerta
          </Button>
        </div>
      </motion.div>

      {/* Delegation banner */}
      {delegacionesActivas && delegacionesActivas.length > 0 &&
      <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg px-4 py-2 flex items-center gap-2 text-sm">
          <Badge variant="outline" className="text-amber-700 border-amber-300 text-[10px]">Delegación</Badge>
          <span className="text-amber-800 dark:text-amber-200">
            Puedes completar alertas a nombre de:{" "}
            {delegacionesActivas.map((d, i) => {
            const p = profiles?.find((p) => p.user_id === d.delegante_id);
            return (
              <strong key={d.id}>
                  {p?.display_name  || d.delegante_id}
                  {i < delegacionesActivas.length - 1 ? ", " : ""}
                </strong>);

          })}
          </span>
        </div>
      }

      {/* KPIs — clickable filters */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        <KpiCard title="Total Alertas" value={String(stats.total)} icon={Bell} variant="default" delay={0} onClick={() => setActiveTab("todas")} active={activeTab === "todas"} />
        <KpiCard title="Activas" value={String(stats.activas)} icon={Circle} variant="info" delay={0.05} onClick={() => setActiveTab("activas")} active={activeTab === "activas"} />
        <KpiCard title="Próx. 7 días" value={String(stats.prox7)} icon={Clock} variant="warning" delay={0.1} onClick={() => setActiveTab("7dias")} active={activeTab === "7dias"} />
        <KpiCard title="Próx. 30 días" value={String(stats.prox30)} icon={CalendarDays} variant="success" delay={0.15} onClick={() => setActiveTab("30dias")} active={activeTab === "30dias"} />
        <KpiCard title="Vencidas" value={String(stats.vencidas)} icon={AlertTriangle} variant="warning" delay={0.2} onClick={() => setActiveTab("vencidas")} active={activeTab === "vencidas"} />
        <KpiCard title="Proyectos sin alerta" value={String(proyectosSinAlerta.length)} icon={FolderKanban} variant="default" delay={0.25} onClick={() => setActiveTab("sin_alerta")} active={activeTab === "sin_alerta"} />
      </div>

      {/* Search + Filters */}
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-start">
        <div className="flex gap-2 items-center flex-wrap">
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" role="combobox" className="w-[21rem] justify-between font-normal h-9 text-sm">
                {filterProyecto.size > 0 ?
                `Proyectos (${filterProyecto.size})` :
                "Todos los proyectos"}
                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
              <Command>
                <CommandInput placeholder="Buscar proyecto..." />
                <CommandList>
                  <CommandEmpty>Sin resultados.</CommandEmpty>
                  <CommandGroup>
                    {proyectosList.map((p) => {
                      const isSelected = filterProyecto.has(p.id);
                      return (
                        <CommandItem key={p.id} value={`${p.numero} ${p.nombre}`} onSelect={() => {
                          setFilterProyecto((prev) => {
                            const next = new Set(prev);
                            if (next.has(p.id)) next.delete(p.id);else
                            next.add(p.id);
                            return next;
                          });
                        }}>
                          <Check className={cn("mr-2 h-4 w-4", isSelected ? "opacity-100" : "opacity-0")} />
                          #{p.numero} {p.nombre}
                        </CommandItem>);

                    })}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className="w-56 justify-between font-normal h-9 text-sm">
                {filterClasificacion.size > 0 ?
                `Clasificaciones (${filterClasificacion.size})` :
                "Tareas y Alertas"}
                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-72 p-0" align="start">
              <div className="p-3 max-h-[400px] overflow-y-auto space-y-2">
                {clasificaciones && clasificaciones.length > 0 ?
                clasificaciones.map((c) => {
                  const cKey = `c:${c.id}`;
                  // Subs that have at least one alert assigned
                  const subsWithAlertas = c.subclasificaciones.filter((s) =>
                  alertas?.some((a) => a.alerta_clasificaciones?.some((ac) => ac.subclasificacion_id === s.id))
                  );
                  return (
                    <div key={c.id}>
                        <div className="flex items-center gap-2">
                          <Checkbox
                          id={`fc-${c.id}`}
                          checked={filterClasificacion.has(cKey)}
                          onCheckedChange={() => {
                            setFilterClasificacion((prev) => {
                              const next = new Set(prev);
                              if (next.has(cKey)) {
                                // Uncheck parent and all its subs
                                next.delete(cKey);
                                c.subclasificaciones.forEach((s) => next.delete(`s:${s.id}`));
                              } else {
                                // Check parent + auto-check subs that have alerts
                                next.add(cKey);
                                subsWithAlertas.forEach((s) => next.add(`s:${s.id}`));
                              }
                              return next;
                            });
                          }} />

                          <label htmlFor={`fc-${c.id}`} className="text-sm font-medium cursor-pointer">{c.nombre}</label>
                        </div>
                        {c.subclasificaciones.length > 0 &&
                      <div className="ml-6 mt-1 space-y-1">
                            {c.subclasificaciones.map((s) => {
                          const sKey = `s:${s.id}`;
                          return (
                            <div key={s.id} className="flex items-center gap-2">
                                  <Checkbox
                                id={`fs-${s.id}`}
                                checked={filterClasificacion.has(sKey)}
                                onCheckedChange={() => {
                                  setFilterClasificacion((prev) => {
                                    const next = new Set(prev);
                                    if (next.has(sKey)) next.delete(sKey);else
                                    next.add(sKey);
                                    return next;
                                  });
                                }} />

                                  <label htmlFor={`fs-${s.id}`} className="text-xs text-muted-foreground cursor-pointer">↳ {s.nombre}</label>
                                </div>);

                        })}
                          </div>
                      }
                      </div>);

                }) :

                <p className="text-xs text-muted-foreground">No hay clasificaciones</p>
                }
              </div>
              {filterClasificacion.size > 0 &&
              <div className="border-t p-2">
                  <Button variant="ghost" size="sm" className="w-full text-xs" onClick={() => setFilterClasificacion(new Set())}>
                    Limpiar filtros
                  </Button>
                </div>
              }
            </PopoverContent>
          </Popover>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1">
                <CalendarDays className="w-4 h-4" />
                {fechaDesde ? format(fechaDesde, "dd/MM/yy", { locale: es }) : "Desde"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar mode="single" selected={fechaDesde} onSelect={setFechaDesde} className="p-3 pointer-events-auto" />
            </PopoverContent>
          </Popover>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1">
                <CalendarDays className="w-4 h-4" />
                {fechaHasta ? format(fechaHasta, "dd/MM/yy", { locale: es }) : "Hasta"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar mode="single" selected={fechaHasta} onSelect={setFechaHasta} className="p-3 pointer-events-auto" />
            </PopoverContent>
          </Popover>
          {(fechaDesde || fechaHasta) &&
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => {setFechaDesde(undefined);setFechaHasta(undefined);}} title="Limpiar fechas">
              <X className="w-4 h-4" />
            </Button>
          }
          <Button variant="outline" size="sm" onClick={() => setSortDir((d) => d === "asc" ? "desc" : "asc")} title="Ordenar por fecha">
            <ArrowUpDown className="w-4 h-4 mr-1" />
            {sortDir === "asc" ? "Más antigua" : "Más reciente"}
          </Button>
          <div className="relative w-full sm:w-96">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Buscar proyecto, alerta, responsable o cliente..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
          </div>
          {(filterProyecto.size > 0 || filterClasificacion.size > 0 || fechaDesde || fechaHasta || search.trim()) &&
          <Button variant="ghost" size="sm" className="text-xs text-destructive hover:text-destructive gap-1" onClick={() => {setFilterProyecto(new Set());setFilterClasificacion(new Set());setFechaDesde(undefined);setFechaHasta(undefined);setSearch("");}}>
              <RotateCcw className="w-3.5 h-3.5" />
              Limpiar filtros
            </Button>
          }
        </div>
      </div>

      {/* Table */}
      {activeTab === "sin_alerta" ? (
        <ProyectosSinAlertaView proyectos={proyectosSinAlerta} onGoToProyecto={(id) => saveFiltersAndNavigate(id)} />
      ) : (
      <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-secondary/30">
                <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wider w-10">Estado Alerta </th>
                <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">Descripción Alerta </th>
                <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">Proyecto</th>
                <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">Empresa</th>
                <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">Estatus</th>
                <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">Próxima Tarea</th>
                <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">Responsable</th>
                <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">Seguimiento</th>
                <th className="text-right px-5 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.length === 0 &&
              <tr><td colSpan={9} className="text-center py-12 text-muted-foreground">No hay alertas</td></tr>
              }
              {filtered.map((a) => {
                const vencida = isVencida(a);
                const looksCompleted = a.completada;
                return (
                  <tr key={a.id} className={cn("hover:bg-secondary/20 transition-colors", vencida && "bg-destructive/5")}>
                  <td className="px-5 py-3">
                    <button onClick={() => {
                        if (a.completada) {
                          setCompleteTarget(a);
                          setCompleteMode("uncomplete");
                        } else {
                          setCompleteTarget(a);
                          setCompleteMode("complete");
                        }
                      }}>
                      {a.completada ?
                        <CheckCircle2 className="w-5 h-5 text-emerald-600" /> :
                        vencida ?
                        <AlertTriangle className="w-5 h-5 text-destructive" /> :
                        <Circle className="w-5 h-5 text-muted-foreground" />
                        }
                    </button>
                  </td>
                  <td className={cn("px-5 py-3 font-medium max-w-[200px]", looksCompleted ? "line-through text-muted-foreground" : vencida ? "text-destructive" : "text-card-foreground")}>
                    {(a as any).titulo && <div className="text-[11px] font-semibold text-amber-700">{(a as any).titulo}</div>}
                    {a.texto}
                    {vencida && !a.completada && <span className="ml-1 text-[10px] font-semibold text-destructive">(vencida)</span>}
                  </td>
                  <td className="px-5 py-3 text-muted-foreground">
                    {a.proyectos ?
                      <button
                        className="hover:text-primary hover:underline transition-colors text-left"
                        onClick={(e) => {e.stopPropagation();saveFiltersAndNavigate(a.proyecto_id, a.empresa_id);}}>

                        #{a.proyectos.numero} {a.proyectos.nombre}
                      </button> :
                      "—"}
                  </td>
                  <td className="px-5 py-3 text-muted-foreground">{a.empresas?.nombre || "—"}</td>
                  <td className="px-5 py-3 text-xs">
                    {(() => {
                        // First try alert's own stored category
                        const alertCat = (a as any).cat_proyecto;
                        const alertSub = (a as any).subcat_proyecto;
                        if (alertCat) {
                          const color = alertSub?.color || alertCat.color || undefined;
                          return (
                            <span className="inline-flex items-center gap-1">
                            {color && <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: color }} />}
                            <span>{alertSub ? `${alertCat.nombre} / ${alertSub.nombre}` : alertCat.nombre}</span>
                          </span>);

                        }
                        // Fallback to proyecto_empresas
                        if (!a.empresa_id || !a.proyecto_id) return <span className="text-muted-foreground">—</span>;
                        const pe = proyectoEmpresas?.find((pe) => pe.proyecto_id === a.proyecto_id && pe.empresa_id === a.empresa_id);
                        if (!pe) return <span className="text-muted-foreground">—</span>;
                        const cat = (pe as any).categorias_proyecto;
                        const sub = (pe as any).subcategorias_proyecto;
                        if (!cat) return <span className="text-muted-foreground">—</span>;
                        const color = sub?.color || cat.color || undefined;
                        return (
                          <span className="inline-flex items-center gap-1">
                          {color && <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: color }} />}
                          <span>{sub ? `${cat.nombre} / ${sub.nombre}` : cat.nombre}</span>
                        </span>);

                      })()}
                  </td>
                  <td className="px-5 py-3 text-muted-foreground text-xs">
                    {(() => {
                        const acs = a.alerta_clasificaciones || [];
                        if (acs.length === 0) return "—";
                        return acs.map((ac) => {
                          const clasif = clasificaciones?.find((c) => c.id === ac.clasificacion_id);
                          if (!clasif) return null;
                          const sub = ac.subclasificacion_id ? clasif.subclasificaciones.find((s) => s.id === ac.subclasificacion_id) : null;
                          return sub ? `${clasif.nombre} / ${sub.nombre}` : clasif.nombre;
                        }).filter(Boolean).join(", ") || "—";
                      })()}
                  </td>
                  <td className="px-5 py-3 text-muted-foreground">
                    {a.responsable_profile?.display_name || "—"}
                  </td>
                  <td className="px-5 py-3 text-sm text-muted-foreground">
                    {format(parseLocalDate(a.fecha_seguimiento), "dd MMM yyyy", { locale: es })}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <div className="flex gap-1 justify-end">
                      {a.parent_alerta_id &&
                        <Button variant="ghost" size="icon" className="h-8 w-8" title="Ver árbol" onClick={() => {setTreeRootId(a.id);setShowTree(true);}}>
                          <GitBranch className="w-3.5 h-3.5" />
                        </Button>
                        }
                      <Button variant="ghost" size="icon" className="h-8 w-8" title="Crear dependiente" onClick={() => {
                          setEditTarget(null);
                          setCreateDefaults({ proyectoId: a.proyecto_id, empresaId: a.empresa_id || undefined, parentAlertaId: a.id });
                          setDialogOpen(true);
                        }}>
                        <Plus className="w-3.5 h-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => {setEditTarget(a);setDialogOpen(true);}}>
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => setDeleteTarget(a.id)}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>);

              })}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* Form Dialog */}
      <AlertaFormDialog
        open={dialogOpen}
        onClose={() => {setDialogOpen(false);setEditTarget(null);setCreateDefaults({});}}
        onSubmit={handleSubmit}
        editTarget={editTarget}
        proyectos={proyectosList}
        empresas={empresas || []}
        profiles={profiles || []}
        currentUserId={user?.id || ""}
        defaultProyectoId={createDefaults.proyectoId}
        defaultEmpresaId={createDefaults.empresaId}
        parentAlertaId={createDefaults.parentAlertaId}
        defaultClasificacionId={createDefaults.clasificacionId}
        defaultSubclasificacionId={createDefaults.subclasificacionId}
        defaultCategoriaProyectoId={createDefaults.categoriaProyectoId}
        defaultSubcategoriaProyectoId={createDefaults.subcategoriaProyectoId} />


      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(v) => !v && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar alerta?</AlertDialogTitle>
            <AlertDialogDescription>La alerta será movida a la papelera y podrá ser restaurada.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => {if (deleteTarget) deleteAlerta.mutate(deleteTarget);setDeleteTarget(null);}}>
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Complete alert dialog */}
      <CompleteAlertaDialog
        alerta={completeTarget}
        open={!!completeTarget}
        onClose={() => {setCompleteTarget(null);setCompleteMode("complete");}}
        mode={completeMode}
        categorias={categoriasComerciales}
        onAdvanceCategoria={async (pId, eId, catId, subId) => {
          // Todo cambio de estatus queda en el historial y el estatus guardado pasa
          // a ser igual a esa entrada más reciente.
          try {
            await registrarCambioEstatusPorProyectoEmpresa({ proyecto_id: pId, empresa_id: eId, categoria_id: catId, subcategoria_id: subId });
          } catch (e: any) {
            toast.error("No se pudo registrar el cambio de estatus: " + (e?.message || e));
          }
          queryClient.invalidateQueries({ queryKey: ["proyecto-empresas-categorias"] });
          queryClient.invalidateQueries({ queryKey: ["proyectos"] });
          queryClient.invalidateQueries({ queryKey: ["historial_estatus_empresa"] });
        }}
        onComplete={(id) => {
          // Check if completing on behalf of someone
          const alerta = alertas?.find((a) => a.id === id);
          if (alerta && user && alerta.usuario_responsable_id !== user.id && !isAdmin) {
            const deleg = delegacionesActivas?.find((d) => d.delegante_id === alerta.usuario_responsable_id);
            if (deleg) {
              const deleganteProfile = profiles?.find((p) => p.user_id === deleg.delegante_id);
              toggleCompletada.mutate({ id, completada: true, on_behalf_of: deleganteProfile?.display_name  || "" });
              return;
            }
          }
          toggleCompletada.mutate({ id, completada: true });
        }}
        onCompleteAndCreate={(a, advancedCat) => {
          setPendingCompleteId(a.id);
          const lastAc = a.alerta_clasificaciones?.length ? a.alerta_clasificaciones[a.alerta_clasificaciones.length - 1] : null;
          const next = clasificaciones && lastAc ?
          getNextClasificacion(lastAc.clasificacion_id, lastAc.subclasificacion_id, clasificaciones) :
          { clasificacionId: "", subclasificacionId: "" };
          setCreateDefaults({ proyectoId: a.proyecto_id, empresaId: a.empresa_id || undefined, parentAlertaId: a.id, clasificacionId: next.clasificacionId, subclasificacionId: next.subclasificacionId, categoriaProyectoId: advancedCat?.categoriaId || undefined, subcategoriaProyectoId: advancedCat?.subcategoriaId || undefined });
          setEditTarget(null);
          setDialogOpen(true);
        }}
        onUncomplete={(id, newDate) => {
          toggleCompletada.mutate({ id, completada: false });
          if (newDate) {
            updateAlerta.mutate({ id, fecha_seguimiento: newDate, proyecto_id: completeTarget!.proyecto_id, empresa_id: completeTarget!.empresa_id, titulo: (completeTarget as any)?.titulo || "", texto: completeTarget!.texto, usuario_responsable_id: completeTarget!.usuario_responsable_id });
          }
        }} />


      {/* Clasificaciones dialog */}
      <ClasificacionesAlertaDialog open={showClasificaciones} onClose={() => setShowClasificaciones(false)} />

      {/* Tree dialog */}
      <AlertaTreeDialog open={showTree} onClose={() => setShowTree(false)} rootAlertaId={treeRootId} />

      {/* Deleted alerts dialog */}
      <DeletedAlertasDialog open={showDeleted} onClose={() => setShowDeleted(false)} />

      {/* Duplicates detection dialog */}
      <Dialog open={showDuplicatesDialog} onOpenChange={(v) => {if (!v) {setShowDuplicatesDialog(false);setDuplicatesResult(null);}}}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Duplicados detectados por IA</DialogTitle>
            <DialogDescription>
              {duplicatesResult ? `Se analizaron ${duplicatesResult.total_alertas} alertas. Se encontraron ${duplicatesResult.duplicates.length} posibles duplicados.` : "Analizando..."}
            </DialogDescription>
          </DialogHeader>
          {duplicatesResult && duplicatesResult.duplicates.length > 0 ?
          <div className="space-y-3">
              {duplicatesResult.duplicates.map((d, i) =>
            <div key={i} className="border border-border rounded-lg p-3 text-sm space-y-1">
                  <div className="flex items-start gap-2">
                    <Trash2 className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
                    <div>
                      <span className="font-medium text-destructive">Eliminar:</span>{" "}
                      <span className="text-muted-foreground">{d.texto}...</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-medium text-emerald-600">Conservar:</span>{" "}
                      <span className="text-muted-foreground">{d.keepTexto}...</span>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground italic pl-6">Razón: {d.reason}</p>
                </div>
            )}
              <DialogFooter>
                <Button variant="outline" onClick={() => {setShowDuplicatesDialog(false);setDuplicatesResult(null);}}>Cancelar</Button>
                <Button variant="destructive" onClick={() => handleDetectDuplicates(false)} disabled={detectingDuplicates}>
                  {detectingDuplicates ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Trash2 className="w-4 h-4 mr-1" />}
                  Eliminar {duplicatesResult.duplicates.length} duplicados
                </Button>
              </DialogFooter>
            </div> :
          duplicatesResult ?
          <p className="text-muted-foreground text-center py-6">No se encontraron alertas duplicadas. ✅</p> :
          null}
        </DialogContent>
      </Dialog>
    </div>);

}

/* ── Proyectos sin alerta view (Central de alertas) ── */
function ProyectosSinAlertaView({ proyectos, onGoToProyecto }: {
  proyectos: { nombre: string; numero: number; empresas: string[]; firstId: string }[];
  onGoToProyecto: (id: string) => void;
}) {
  return (
    <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-secondary/30">
              <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wider w-16">N°</th>
              <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">Proyecto</th>
              <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">Empresas</th>
              <th className="text-right px-5 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {proyectos.length === 0 &&
              <tr><td colSpan={4} className="text-center py-12 text-muted-foreground">Todos los proyectos tienen al menos una alerta 🎉</td></tr>
            }
            {proyectos.map((p) => (
              <tr key={p.firstId} className="hover:bg-secondary/20 transition-colors">
                <td className="px-5 py-3 text-muted-foreground">{p.numero}</td>
                <td className="px-5 py-3 font-medium text-card-foreground">{p.nombre}</td>
                <td className="px-5 py-3 text-muted-foreground">{p.empresas.length > 0 ? p.empresas.join(", ") : "—"}</td>
                <td className="px-5 py-3 text-right">
                  <Button variant="ghost" size="sm" className="text-xs" onClick={() => onGoToProyecto(p.firstId)}>Ver proyecto</Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}