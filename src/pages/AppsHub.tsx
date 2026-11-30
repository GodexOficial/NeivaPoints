import { DialogPortal } from '../components/common/DialogPortal';
import { useDialogFocus } from '../hooks/useDialogFocus';
import { AnimatedDisclosure } from '../components/common/AnimatedDisclosure';
import { useAnimatedList } from '../hooks/useAnimatedList';
import React, { useEffect, useRef, useState } from 'react';
import { AppWindow, Check, ExternalLink, FileText, GripVertical, ImagePlus, Link as LinkIcon, LoaderCircle, Pencil, Plus, Presentation, Table as TableIcon, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AppsService, type AppsGridSettings } from '../services/appsService';
import type { ExternalApp } from '../types';
const ExcelApp = React.lazy(() => import('../components/apps/excel/ExcelApp').then(module => ({ default: module.ExcelApp })));
const GridCraftApp = React.lazy(() => import('../components/apps/gridcraft/GridCraftApp').then(module => ({ default: module.GridCraftApp })));
const DeckCraftApp = React.lazy(() => import('../components/apps/deckcraft/DeckCraftApp').then(module => ({ default: module.DeckCraftApp })));
const PhotoCraftApp = React.lazy(() => import('../components/apps/photocraft/PhotoCraftApp').then(module => ({ default: module.PhotoCraftApp })));
const WordCraftHome = React.lazy(() => import('../components/apps/wordcraft/WordCraftHome').then(module => ({ default: module.WordCraftHome })));

const STANDARD_APPS_COUNT = 4;
const MAX_COVER_SIZE = 1_500_000;
const APP_COLORS = ['from-blue-500 to-indigo-600', 'from-violet-500 to-purple-600', 'from-emerald-500 to-teal-600', 'from-orange-500 to-rose-500', 'from-cyan-500 to-blue-600', 'from-fuchsia-500 to-pink-600'];
type AppForm = { name: string; url: string; coverUrl: string };
const emptyForm: AppForm = { name: '', url: '', coverUrl: '' };
const sortedApps = (apps: ExternalApp[]) => [...apps].sort((a, b) => a.position - b.position || a.createdAt.localeCompare(b.createdAt));

const validHttpsUrl = (value: string) => {
  if (!value.startsWith('https://')) return false;
  try { return new URL(value).protocol === 'https:'; } catch { return false; }
};

type StandardApp = {
  id: 'word' | 'excel' | 'powerpoint' | 'photocraft';
  name: string;
  description: string;
  displayPosition: number;
  source: 'standard';
  available: boolean;
};
type HubApp = (ExternalApp & { source: 'custom'; displayPosition: number }) | StandardApp;
const STANDARD_APPS: StandardApp[] = [
  { id: 'word', name: 'Word', description: 'Editor de documentos', displayPosition: 0, source: 'standard', available: true },
  { id: 'excel', name: 'Excel', description: 'Planilhas e fórmulas', displayPosition: 1, source: 'standard', available: true },
  { id: 'powerpoint', name: 'PowerPoint', description: 'Apresentações e slides', displayPosition: 2, source: 'standard', available: true },
  { id: 'photocraft', name: 'PhotoCraft', description: 'Editor de imagens e projetos PSD', displayPosition: 3, source: 'standard', available: true },
];

interface AppsHubProps {
  onWordEditorChange: (isOpen: boolean) => void;
}

export const AppsHub: React.FC<AppsHubProps> = ({ onWordEditorChange }) => {
  const { isTeacher, currentUser } = useAuth();
  const [apps, setApps] = useState<ExternalApp[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isManaging, setIsManaging] = useState(false);
  const [gridSettings, setGridSettings] = useState<AppsGridSettings>(() => AppsService.getGridSettings());
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropSlot, setDropSlot] = useState<number | null>(null);
  const [isOrderSaving, setIsOrderSaving] = useState(false);
  const [orderMessage, setOrderMessage] = useState('');
  const orderSavingRef = useRef(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingApp, setEditingApp] = useState<ExternalApp | null | undefined>(undefined);
  const [form, setForm] = useState<AppForm>(emptyForm);
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [wordOpen, setWordOpen] = useState(false);
  const [excelOpen, setExcelOpen] = useState(false);
  const [deckOpen, setDeckOpen] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [legacyExcelOpen, setLegacyExcelOpen] = useState(false);
  const legacyOwner = currentUser?.studentId||currentUser?.username||currentUser?.name||'local';
  const hasLegacySheets = React.useMemo(() => { if(legacyExcelOpen)return true; try { const list=JSON.parse(localStorage.getItem('neiva_excel_v1:'+encodeURIComponent(legacyOwner))||'[]'); return Array.isArray(list)&&list.length>0; } catch { return false; } }, [legacyOwner,legacyExcelOpen]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const appGridRef = useAnimatedList<HTMLDivElement>(apps.map(app => app.id + ':' + app.position).join('|') + ':' + gridSettings.columns + ':' + isLoading);
  const gridSize = Math.max(gridSettings.columns * gridSettings.rows, STANDARD_APPS_COUNT + apps.length);
  const customCapacity = gridSize - STANDARD_APPS_COUNT;

  const loadApps = async () => {
    setIsLoading(true);
    setApps(sortedApps(await AppsService.getAll()));
    setIsLoading(false);
  };

  useEffect(() => { void loadApps(); }, []);

  const updateGridSettings = (patch: Partial<AppsGridSettings>) => {
    const next = { ...gridSettings, ...patch } as AppsGridSettings;
    if (apps.length > next.columns * next.rows - STANDARD_APPS_COUNT) return;
    setGridSettings(next);
    AppsService.saveGridSettings(next);
  };

  const saveOrder = async (next: ExternalApp[]) => {
    if (orderSavingRef.current) return;
    orderSavingRef.current = true;
    setIsOrderSaving(true); setOrderMessage('');
    const ordered = next.map((app, position) => ({ ...app, position }));
    setApps(ordered);
    try {
      setApps(await AppsService.reorder(ordered));
      setOrderMessage('Ordem dos aplicativos salva.');
    } catch {
      setApps(sortedApps(await AppsService.getAll()));
      setOrderMessage('Não foi possível salvar a ordem dos aplicativos. Tente novamente.');
    } finally {
      orderSavingRef.current = false; setIsOrderSaving(false);
    }
  };

  const moveApp = async (appId: string, targetSlot: number) => {
    if (!isTeacher || orderSavingRef.current) return;
    const ordered = sortedApps(apps);
    const fromIndex = ordered.findIndex((app) => app.id === appId);
    if (fromIndex < 0 || fromIndex === Math.min(targetSlot, ordered.length - 1)) return;
    const [moved] = ordered.splice(fromIndex, 1);
    ordered.splice(Math.min(targetSlot, ordered.length), 0, moved);
    setSelectedId(null);
    await saveOrder(ordered);
  };

  const openCreate = () => { setForm(emptyForm); setFormError(''); setEditingApp(null); };
  const openEdit = (app: ExternalApp) => { setForm({ name: app.name, url: app.url, coverUrl: app.coverUrl || '' }); setFormError(''); setEditingApp(app); };
  const closeModal = () => { if (!isSaving) { setEditingApp(undefined); setFormError(''); } };

  const handleCoverFile = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { setFormError('Escolha uma imagem válida para a capa.'); return; }
    if (file.size > MAX_COVER_SIZE) { setFormError('A capa deve ter no máximo 1,5 MB.'); return; }
    const reader = new FileReader();
    reader.onload = () => setForm((current) => ({ ...current, coverUrl: String(reader.result) }));
    reader.onerror = () => setFormError('Não foi possível ler a imagem escolhida.');
    reader.readAsDataURL(file);
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    const name = form.name.trim();
    const url = form.url.trim();
    if (!name) { setFormError('Informe um nome para o aplicativo.'); return; }
    if (!validHttpsUrl(url)) { setFormError('O link precisa começar com https:// e ser válido.'); return; }
    setFormError(''); setIsSaving(true);
    try {
      if (editingApp) {
        const updated = await AppsService.update({ ...editingApp, name, url, coverUrl: form.coverUrl || undefined });
        setApps((current) => current.map((app) => app.id === updated.id ? updated : app));
      } else {
        if (apps.length >= customCapacity) { setFormError(`A grade já possui os ${gridSize} espaços configurados.`); return; }
        const created = await AppsService.create({ name, url, coverUrl: form.coverUrl || undefined, position: apps.length });
        setApps((current) => sortedApps([...current, created]));
      }
      setEditingApp(undefined);
    } finally { setIsSaving(false); }
  };

  const handleDelete = async (app: ExternalApp) => {
    if (!window.confirm(`Excluir o aplicativo “${app.name}”?`)) return;
    await AppsService.remove(app.id);
    await saveOrder(apps.filter((item) => item.id !== app.id));
  };

  const handleSlotClick = (slot: number) => {
    if (slot >= STANDARD_APPS_COUNT && isTeacher && isManaging && selectedId) void moveApp(selectedId, slot - STANDARD_APPS_COUNT);
  };
  const handleAppManageClick = (app: ExternalApp) => {
    if (!isManaging) return;
    if (selectedId && selectedId !== app.id) void moveApp(selectedId, app.position);
    else setSelectedId(selectedId === app.id ? null : app.id);
  };
  const displayedApps: HubApp[] = [
    ...STANDARD_APPS,
    ...sortedApps(apps).map((app) => ({ ...app, source: 'custom' as const, displayPosition: app.position + STANDARD_APPS_COUNT })),
  ];
  const slots = Array.from({ length: gridSize }, (_, index) => ({ index, app: displayedApps.find((app) => app.displayPosition === index) }));

  const openStandardApp = (app: StandardApp) => {
    if (app.id === 'photocraft') { setPhotoOpen(true); onWordEditorChange(true); return; }
    if (app.id === 'powerpoint') { setDeckOpen(true); onWordEditorChange(true); return; }
    if (app.id === 'excel') { setExcelOpen(true); onWordEditorChange(true); return; }
    if (app.id !== 'word') return;
    setWordOpen(true);
    onWordEditorChange(true);
  };

  if (wordOpen) return <React.Suspense fallback={<p>Carregando documentos…</p>}><WordCraftHome onBack={() => { setWordOpen(false); onWordEditorChange(false); }} /></React.Suspense>;
  if (photoOpen) return <React.Suspense fallback={<p>Carregando editor de imagens…</p>}><PhotoCraftApp onBack={() => { setPhotoOpen(false); onWordEditorChange(false); }} /></React.Suspense>;
  if (deckOpen) return <React.Suspense fallback={<p>Carregando apresentações…</p>}><DeckCraftApp key={legacyOwner} owner={legacyOwner} onBack={() => { setDeckOpen(false); onWordEditorChange(false); }} /></React.Suspense>;
  if (excelOpen) return <React.Suspense fallback={<p>Carregando planilhas…</p>}>{legacyExcelOpen?<ExcelApp onBack={() => setLegacyExcelOpen(false)} />:<GridCraftApp key={legacyOwner} owner={legacyOwner} onBack={() => { setExcelOpen(false); onWordEditorChange(false); }} onLegacy={hasLegacySheets?()=>setLegacyExcelOpen(true):undefined} />}</React.Suspense>;

  return (
    <div className="space-y-6 sm:space-y-8">
      <section className="rounded-3xl border border-blue-200/80 bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 p-6 text-white shadow-xl dark:border-blue-900/60 sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 rounded-xl bg-white/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider"><AppWindow size={14} /> Central de aplicativos</div>
            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">Seus atalhos em um só lugar</h1>
            <p className="mt-2 max-w-2xl text-sm font-medium leading-relaxed text-blue-100">{isTeacher ? 'Adicione links, escolha uma capa e organize a grade como preferir. Os alunos sempre verão esta mesma ordem.' : 'Escolha um aplicativo para abri-lo em uma nova aba.'}</p>
          </div>
          {isTeacher && <button type="button" aria-pressed={isManaging} onClick={() => { setIsManaging((current) => !current); setSelectedId(null); }} className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-extrabold shadow-lg transition-colors cursor-pointer ${isManaging ? 'bg-slate-900 text-white hover:bg-slate-800' : 'bg-white text-blue-700 hover:bg-blue-50'}`}>
            {isManaging ? <Check size={18} /> : <Pencil size={18} />}{isManaging ? 'Concluir edição' : 'Editar grade'}
          </button>}
        </div>
      </section>

      <AnimatedDisclosure open={isTeacher && isManaging}><section className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-950 dark:border-amber-900/70 dark:bg-amber-950/35 dark:text-amber-100 sm:flex sm:items-center sm:justify-between">
        <div className="text-sm"><strong>Modo de edição:</strong> arraste um atalho para reorganizar ou clique nele e depois no destino. Word, Excel, PowerPoint e PhotoCraft permanecem fixos.</div>
        <button type="button" onClick={openCreate} disabled={apps.length >= customCapacity} className="mt-3 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-extrabold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 sm:mt-0 cursor-pointer"><Plus size={16} />Adicionar aplicativo</button>
      </section></AnimatedDisclosure>

      <section aria-label="Grade de aplicativos" className="glass-panel rounded-3xl border border-slate-200 bg-white p-3 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        {isTeacher && <p role="status" aria-live="polite" className="mb-3 text-xs font-medium text-slate-600 dark:text-slate-300">{isOrderSaving ? 'Salvando nova ordem…' : orderMessage || 'Arraste os atalhos para reorganizar. Para editar ou organizar por cliques, use “Editar grade”.'}</p>}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 px-1"><div><h2 className="text-base font-extrabold text-slate-900 dark:text-white">Aplicativos</h2><span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{displayedApps.length} de {gridSize}</span></div>{isTeacher && isManaging && <div className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300"><label>Colunas<select value={gridSettings.columns} onChange={(event) => updateGridSettings({ columns: Number(event.target.value) as AppsGridSettings['columns'] })} className="ml-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 dark:border-slate-700 dark:bg-slate-800"><option value="2">2</option><option value="3">3</option><option value="4">4</option><option value="6">6</option></select></label><label>Linhas<select value={gridSettings.rows} onChange={(event) => updateGridSettings({ rows: Number(event.target.value) as AppsGridSettings['rows'] })} className="ml-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 dark:border-slate-700 dark:bg-slate-800"><option value="2">2</option><option value="3">3</option><option value="4">4</option><option value="6">6</option></select></label></div>}</div>
        {isLoading ? <div className="flex min-h-72 items-center justify-center text-sm font-semibold text-slate-500"><LoaderCircle className="mr-2 animate-spin" size={18} /> Carregando aplicativos…</div> : <>
          <div ref={appGridRef} className="app-hub-grid relative grid gap-2 sm:gap-3" style={{ '--app-columns': gridSettings.columns } as React.CSSProperties}>
            {slots.map(({ index, app }) => <div key={app?.id || `slot-${index}`} data-motion-id={app?.id}
              role={!app && isManaging && index >= STANDARD_APPS_COUNT ? 'button' : undefined}
              tabIndex={!app && isManaging && index >= STANDARD_APPS_COUNT ? 0 : undefined}
              onKeyDown={(event) => { if (!app && isManaging && index >= STANDARD_APPS_COUNT && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); handleSlotClick(index); } }}
              onDragOver={(event) => {
                if (!isTeacher || isOrderSaving || !draggedId || index < STANDARD_APPS_COUNT) return;
                event.preventDefault(); event.dataTransfer.dropEffect = 'move'; setDropSlot(index);
              }}
              onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropSlot(current => current === index ? null : current); }}
              onDrop={(event) => {
                event.preventDefault();
                const appId = event.dataTransfer.getData('text/neivapoints-app') || draggedId;
                if (isTeacher && !isOrderSaving && appId && index >= STANDARD_APPS_COUNT) void moveApp(appId, index - STANDARD_APPS_COUNT);
                setDraggedId(null); setDropSlot(null);
              }}
              onClick={() => !app && handleSlotClick(index)}
              data-dragging={draggedId === app?.id || undefined}
              data-drop-target={dropSlot === index || undefined}
              className={`app-grid-slot relative flex aspect-square min-w-0 items-center justify-center rounded-2xl transition-colors ${app ? '' : isManaging && index >= STANDARD_APPS_COUNT ? 'cursor-pointer border-2 border-dashed border-slate-200 bg-slate-50 hover:border-blue-300 hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-800/40 dark:hover:border-blue-700 dark:hover:bg-blue-950/30' : 'border border-slate-100/70 bg-slate-50/45 dark:border-slate-800/70 dark:bg-slate-800/20'}`}
              aria-label={app ? undefined : `Espaço ${index + 1} da grade`}>
              {app && <AppTile app={app} colorIndex={index}
                editable={isTeacher && isManaging && app.source === 'custom'}
                reorderable={isTeacher && !isOrderSaving && app.source === 'custom'}
                selected={app.source === 'custom' && selectedId === app.id}
                onOpenStandard={() => app.source === 'standard' && openStandardApp(app)}
                onEdit={() => { if (app.source === 'custom') openEdit(app); }}
                onDelete={() => { if (app.source === 'custom') void handleDelete(app); }}
                onManageClick={() => { if (app.source === 'custom') handleAppManageClick(app); }}
                onDragStart={(event) => {
                  if (!isTeacher || isOrderSaving || app.source !== 'custom') { event.preventDefault(); return; }
                  setDraggedId(app.id); setSelectedId(null); setOrderMessage('');
                  event.dataTransfer.setData('text/neivapoints-app', app.id);
                  event.dataTransfer.setData('text/plain', app.id);
                  event.dataTransfer.effectAllowed = 'move';
                }}
                onDragEnd={() => { setDraggedId(null); setDropSlot(null); }} />}
            </div>)}
          </div>
          {apps.length === 0 && !isManaging && <div className="py-4 text-center text-sm text-slate-500 dark:text-slate-400">{isTeacher ? 'Entre no modo de edição para adicionar o primeiro aplicativo.' : 'Ainda não há aplicativos disponíveis.'}</div>}
        </>}
      </section>

      {editingApp !== undefined && <AppFormModal app={editingApp} form={form} error={formError} isSaving={isSaving} fileInputRef={fileInputRef} onClose={closeModal} onChange={(patch) => setForm((current) => ({ ...current, ...patch }))} onFile={handleCoverFile} onSave={handleSave} />}
    </div>
  );
};

interface AppTileProps { app: HubApp; colorIndex: number; editable: boolean; reorderable: boolean; selected: boolean; onOpenStandard: () => void; onEdit: () => void; onDelete: () => void; onManageClick: () => void; onDragStart: (event: React.DragEvent<HTMLElement>) => void; onDragEnd: () => void; }
const AppTile: React.FC<AppTileProps> = ({ app, colorIndex, editable, reorderable, selected, onOpenStandard, onEdit, onDelete, onManageClick, onDragStart, onDragEnd }) => {
  const defaultIcon = app.source === 'standard' ? (app.id === 'word' ? <FileText size={36} strokeWidth={2.3} className="text-white" /> : app.id === 'photocraft' ? <ImagePlus size={36} strokeWidth={2.3} className="text-white" /> : app.id === 'excel' ? <TableIcon size={36} strokeWidth={2.3} className="text-white" /> : <Presentation size={36} strokeWidth={2.3} className="text-white" />) : <LinkIcon size={36} strokeWidth={2.3} className="text-white" />;
  const icon = <div className={`flex h-full w-full items-center justify-center overflow-hidden rounded-[1.1rem] bg-gradient-to-br shadow-md ring-1 ring-black/5 ${APP_COLORS[colorIndex % APP_COLORS.length]}`}>{'coverUrl' in app && app.coverUrl ? <img src={app.coverUrl} alt="" draggable={false} className="h-full w-full object-cover" /> : defaultIcon}</div>;
  if (app.source === 'standard') return <button type="button" onClick={onOpenStandard} disabled={!app.available} className={`group flex h-full w-full flex-col items-center justify-center gap-2 rounded-2xl p-1.5 text-center outline-none ${app.available ? 'cursor-pointer focus-visible:ring-2 focus-visible:ring-blue-500' : 'cursor-not-allowed opacity-60'}`} title={app.available ? `Abrir ${app.name}` : `${app.name}: em breve`}><div className="app-tile-icon relative h-[min(62%,7.5rem)] w-[min(62%,7.5rem)] transition-transform duration-300 group-hover:scale-105">{icon}</div><span className="w-full truncate px-1 text-xs font-bold text-slate-700 dark:text-slate-200">{app.name}</span><span className={`-mt-1 text-[10px] font-bold ${app.available ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`}>{app.available ? 'Padrão' : 'Em breve'}</span></button>;
  if (!editable) return <a href={app.url} target="_blank" rel="noopener noreferrer" draggable={reorderable} onDragStart={onDragStart} onDragEnd={onDragEnd} className={`group flex h-full w-full flex-col items-center justify-center gap-2 rounded-2xl p-1.5 text-center outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${reorderable ? 'cursor-grab active:cursor-grabbing' : ''}`} title={reorderable ? `Abrir ${app.name} ou arrastar para reorganizar` : `Abrir ${app.name} em uma nova aba`}><div className="app-tile-icon relative h-[min(62%,7.5rem)] w-[min(62%,7.5rem)] transition-transform duration-300 group-hover:scale-105 group-focus-visible:scale-105">{icon}<ExternalLink size={12} className="absolute -right-1 -top-1 rounded-full bg-white p-0.5 text-slate-700 opacity-0 shadow-sm transition-opacity group-hover:opacity-100 dark:bg-slate-800 dark:text-slate-200" /></div><span className="w-full truncate px-1 text-xs font-bold text-slate-700 dark:text-slate-200">{app.name}</span></a>;
  return <div className="group relative h-full w-full">
    <button type="button" draggable={reorderable} aria-pressed={selected} onDragStart={onDragStart} onDragEnd={onDragEnd} onClick={onManageClick}
      className={`flex h-full w-full flex-col items-center justify-center gap-2 rounded-2xl p-1.5 text-center outline-none cursor-grab active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-blue-500 ${selected ? 'ring-2 ring-blue-500 ring-offset-2 dark:ring-offset-slate-900' : ''}`}
      title="Arraste ou clique para escolher este aplicativo">
      <div className="app-tile-icon h-[min(62%,7.5rem)] w-[min(62%,7.5rem)]">{icon}</div>
      <span className="w-full truncate px-1 text-xs font-bold text-slate-700 dark:text-slate-200">{app.name}</span>
      <span className="absolute left-1 top-1 rounded-md bg-white/90 p-1 text-slate-500 shadow-sm dark:bg-slate-800/90"><GripVertical size={13} /></span>
    </button>
    <div className="app-tile-actions absolute right-1 top-1 flex gap-1">
      <button type="button" onClick={onEdit} className="rounded-lg bg-white p-2 text-blue-600 shadow-sm dark:bg-slate-800" aria-label={`Editar ${app.name}`}><Pencil size={15} /></button>
      <button type="button" onClick={onDelete} className="rounded-lg bg-white p-2 text-red-600 shadow-sm dark:bg-slate-800" aria-label={`Excluir ${app.name}`}><Trash2 size={15} /></button>
    </div>
  </div>;
};

interface AppFormModalProps { app: ExternalApp | null; form: AppForm; error: string; isSaving: boolean; fileInputRef: React.RefObject<HTMLInputElement | null>; onClose: () => void; onChange: (patch: Partial<AppForm>) => void; onFile: (file?: File) => void; onSave: (event: React.FormEvent) => void; }
const AppFormModal: React.FC<AppFormModalProps> = ({ app, form, error, isSaving, fileInputRef, onClose, onChange, onFile, onSave }) => {
  const dialogRef = useDialogFocus(true);
  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSaving) onClose();
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isSaving, onClose]);
  return <DialogPortal><div ref={dialogRef} tabIndex={-1} className="dialog-overlay fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="app-form-title"><form onSubmit={onSave} className="dialog-panel app-form-panel w-full max-w-md rounded-3xl bg-white shadow-2xl dark:bg-slate-900"><div className="dialog-heading flex items-start justify-between gap-4"><div><h2 id="app-form-title" className="text-xl font-black text-slate-900 dark:text-white">{app ? 'Editar aplicativo' : 'Novo aplicativo'}</h2><p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">O aluno abrirá este link em uma nova aba.</p></div><button type="button" onClick={onClose} className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer" aria-label="Fechar"><X size={19} /></button></div><div className="dialog-body space-y-4"><label className="block text-sm font-bold text-slate-700 dark:text-slate-200">Nome<input autoFocus value={form.name} onChange={(event) => onChange({ name: event.target.value })} maxLength={48} placeholder="Ex.: Khan Academy" className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-800 dark:focus:ring-blue-950" /></label><label className="block text-sm font-bold text-slate-700 dark:text-slate-200">Link externo<input value={form.url} onChange={(event) => onChange({ url: event.target.value })} type="url" inputMode="url" placeholder="https://exemplo.com" pattern="https://.*" className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-800 dark:focus:ring-blue-950" /><span className="mt-1 block text-[11px] font-medium text-slate-500">Use um endereço que comece com https://</span></label><div><span className="block text-sm font-bold text-slate-700 dark:text-slate-200">Capa <span className="font-medium text-slate-400">(opcional)</span></span><div className="mt-1.5 flex items-center gap-3"><div className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600">{form.coverUrl ? <img src={form.coverUrl} alt="Prévia da capa" className="h-full w-full object-cover" /> : <ImagePlus className="m-4 text-white" size={24} />}</div><div className="flex flex-wrap gap-2"><input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={(event) => onFile(event.target.files?.[0])} /><button type="button" onClick={() => fileInputRef.current?.click()} className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer">Escolher imagem</button>{form.coverUrl && <button type="button" onClick={() => onChange({ coverUrl: '' })} className="rounded-xl px-2 py-2 text-xs font-bold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer">Remover</button>}</div></div></div>{error && <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 dark:bg-red-950/40 dark:text-red-300">{error}</p>}</div><div className="dialog-actions flex justify-end gap-2"><button type="button" onClick={onClose} disabled={isSaving} className="rounded-xl px-4 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer">Cancelar</button><button type="submit" disabled={isSaving} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-extrabold text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer">{isSaving && <LoaderCircle size={15} className="animate-spin" />}{app ? 'Salvar alterações' : 'Criar aplicativo'}</button></div></form></div></DialogPortal>;
};
