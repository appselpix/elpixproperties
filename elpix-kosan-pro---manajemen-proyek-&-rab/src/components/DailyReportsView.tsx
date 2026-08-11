import React, { useState, useMemo } from 'react';
import { SearchableSelect } from './SearchableSelect';
import { 
  ClipboardCheck, 
  Plus, 
  Edit3, 
  Trash2, 
  Calendar, 
  Users, 
  CloudRain, 
  Sun, 
  Cloud, 
  CloudDrizzle, 
  Camera, 
  AlertTriangle, 
  AlertCircle,
  CheckCircle2, 
  ArrowRight, 
  MessageSquare,
  Sparkles,
  Share2,
  HardHat,
  Filter,
  HelpCircle,
  Info,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { DailyReport, WeatherType, KosanProject, RabItem, PhotoDocumentation, UserProfile } from '../types';
import { Lock } from 'lucide-react';
import { formatDateIndo, formatIDR, calculateItemBobot, calculateItemBobotRealisasi, toTitleCase } from '../utils/format';
import { DEFAULT_CATEGORIES, MASTER_LOCATIONS, ALL_MASTER_ITEMS, MASTER_ITEM_SUGGESTIONS } from '../data/masterRabData';

interface DailyReportsViewProps {
  reports: DailyReport[];
  projects: KosanProject[];
  rabItems: RabItem[];
  photos: PhotoDocumentation[];
  selectedProjectId: string;
  setSelectedProjectId: (id: string) => void;
  currentSupervisor: string;
  currentUser?: UserProfile | null;
  onAddReport: (rep: DailyReport) => void;
  onUpdateReport: (rep: DailyReport) => void;
  onDeleteReport: (id: string) => void;
  onOpenPhotoModalForReport: (repId: string) => void;
  onGenerateWaReport: (rep: DailyReport) => void;
}

export const DailyReportsView: React.FC<DailyReportsViewProps> = ({
  reports,
  projects,
  rabItems,
  photos,
  selectedProjectId,
  setSelectedProjectId,
  currentSupervisor,
  currentUser,
  onAddReport,
  onUpdateReport,
  onDeleteReport,
  onOpenPhotoModalForReport,
  onGenerateWaReport
}) => {
  const canEdit = currentUser?.role === 'Administrator' || currentUser?.role === 'Supervisor';
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingReport, setEditingReport] = useState<DailyReport | null>(null);
  const [confirmDeleteReport, setConfirmDeleteReport] = useState<DailyReport | null>(null);
  const [showGuide, setShowGuide] = useState<boolean>(true);

  // Dynamically extract full categories matching RAB input
  const availableCategoriesForDaily = React.useMemo(() => {
    const cats = new Set<string>();
    DEFAULT_CATEGORIES.forEach(c => cats.add(toTitleCase(c)));
    cats.add(toTitleCase('RAB JASA'));
    rabItems.forEach(i => {
      if (i.category && i.category.trim()) {
        cats.add(toTitleCase(i.category.trim()));
      }
    });
    return Array.from(cats);
  }, [rabItems]);

  // Dynamically extract full sub-categories / locations matching RAB input
  const availableSubCategoriesForDaily = React.useMemo(() => {
    const subs = new Set<string>();
    MASTER_LOCATIONS.forEach(loc => subs.add(toTitleCase(loc)));
    rabItems.forEach(i => {
      const subName = i.subCategory || i.roomScope;
      if (subName && subName.trim()) {
        subs.add(toTitleCase(subName.trim()));
      }
    });
    return Array.from(subs).sort((a, b) => a.localeCompare(b, 'id'));
  }, [rabItems]);

  // Form State
  const [formData, setFormData] = useState<Partial<DailyReport>>({
    projectId: selectedProjectId === 'ALL' ? (projects[0]?.id || 'proj-1') : selectedProjectId,
    date: new Date().toISOString().split('T')[0],
    supervisorName: currentSupervisor.split(' (')[0] || 'Ir. Hendra Wijaya',
    weather: 'Cerah',
    workerCount: 15,
    workSummary: '',
    progressItems: [],
    obstacles: '',
    tomorrowPlan: '',
    photoIds: []
  });

  // Dedicated string inputs for numbers to prevent forced initial '0' and removal of spinners
  const [workerCountInput, setWorkerCountInput] = useState<string>('12');
  const [volQtyAddedInputStr, setVolQtyAddedInputStr] = useState<string>('1');
  const [progressAddedInputStr, setProgressAddedInputStr] = useState<string>('0');
  const [costSpentInputStr, setCostSpentInputStr] = useState<string>('0');

  // For adding progress item in modal with cascade selection
  const [selectedCategoryForProgress, setSelectedCategoryForProgress] = useState<string>('');
  const [selectedSubCategoryForProgress, setSelectedSubCategoryForProgress] = useState<string>('');
  const [selectedRabId, setSelectedRabId] = useState<string>('');
  const [itemNoteInput, setItemNoteInput] = useState<string>('');

  // Filter reports
  const filtered = reports.filter(r => {
    return selectedProjectId === 'ALL' || r.projectId === selectedProjectId;
  });

  const parseNum = (str: string, fallback = 0) => {
    if (!str || str.trim() === '') return fallback;
    const parsed = parseFloat(str.replace(',', '.'));
    return isNaN(parsed) ? fallback : parsed;
  };

  const getWeatherIcon = (weather: WeatherType) => {
    switch (weather) {
      case 'Cerah': return <Sun className="w-4 h-4 text-amber-500 inline mr-1" />;
      case 'Berawan': return <Cloud className="w-4 h-4 text-blue-400 inline mr-1" />;
      case 'Hujan Ringan': return <CloudDrizzle className="w-4 h-4 text-indigo-400 inline mr-1" />;
      case 'Hujan Lebat': return <CloudRain className="w-4 h-4 text-purple-500 inline mr-1" />;
      default: return <Sun className="w-4 h-4 text-amber-500 inline mr-1" />;
    }
  };

  const handleOpenModal = (rep?: DailyReport) => {
    if (!canEdit) {
      alert('🔒 Akses Ditolak: Anda saat ini masuk sebagai Viewer (Read-Only). Memuat laporan harian baru atau mengedit hanya dapat dilakukan oleh Administrator atau Supervisor.');
      return;
    }
    if (rep) {
      setEditingReport(rep);
      setFormData({ ...rep });
      setWorkerCountInput(String(rep.workerCount || 10));
    } else {
      setEditingReport(null);
      const projId = selectedProjectId === 'ALL' ? (projects[0]?.id || 'proj-1') : selectedProjectId;
      const defaultWorkers = 12;
      setFormData({
        id: `rep-${Date.now()}`,
        projectId: projId,
        date: new Date().toISOString().split('T')[0],
        supervisorName: currentSupervisor.split(' (')[0] || 'Ir. Hendra Wijaya',
        weather: 'Cerah',
        workerCount: defaultWorkers,
        workSummary: 'Melanjutkan pemasangan bata ringan, plester dinding kamar kos, serta instalasi pipa air bersih.',
        progressItems: [],
        obstacles: 'Tidak ada kendala berarti di lapangan hari ini.',
        tomorrowPlan: 'Pengecekan instalasi listrik dan persiapan pemasangan keramik kamar mandi.',
        photoIds: [],
        createdAt: new Date().toISOString()
      });
      setWorkerCountInput(String(defaultWorkers));
    }
    setSelectedCategoryForProgress('');
    setSelectedSubCategoryForProgress('');
    setSelectedRabId('');
    setVolQtyAddedInputStr('1');
    setProgressAddedInputStr('0');
    setCostSpentInputStr('0');
    setIsModalOpen(true);
  };

  const handleAddProgressItemToForm = () => {
    if (!selectedRabId) {
      alert('Pilih item pekerjaan RAB terlebih dahulu!');
      return;
    }
    const rabObj = rabItems.find(r => r.id === selectedRabId);
    if (!rabObj) return;

    const addedQty = parseNum(volQtyAddedInputStr, 0);
    let calculatedProgPct = parseNum(progressAddedInputStr, 0);

    if (addedQty > 0 && rabObj.volume > 0) {
      calculatedProgPct = Math.round((addedQty / rabObj.volume) * 100 * 10) / 10;
    }

    const currentTerlaksana = rabObj.volTerlaksana ?? Math.round(rabObj.volume * (rabObj.progressPercentage / 100) * 100) / 100;
    if (addedQty > 0 && (currentTerlaksana + addedQty) > rabObj.volume + 0.001) {
      const confirmExceed = window.confirm(
        `⚠️ Perhatian: Qty ditambahkan (${addedQty} ${rabObj.unit}) menyebabkan total progres (${currentTerlaksana + addedQty} ${rabObj.unit}) melebihi volume RAB (${rabObj.volume} ${rabObj.unit}). Apakah Anda ingin melanjutkan?`
      );
      if (!confirmExceed) return;
    }

    const newItem = {
      rabItemId: rabObj.id,
      rabItemName: rabObj.itemName,
      volQtyAdded: addedQty,
      progressAdded: calculatedProgPct,
      costSpentToday: parseNum(costSpentInputStr, 0),
      note: itemNoteInput || 'Progres harian lapangan'
    };

    setFormData(prev => ({
      ...prev,
      progressItems: [...(prev.progressItems || []), newItem]
    }));

    // Reset inputs
    setSelectedRabId('');
    setVolQtyAddedInputStr('1');
    setProgressAddedInputStr('0');
    setCostSpentInputStr('0');
    setItemNoteInput('');
  };

  const handleRemoveProgressItemFromForm = (idx: number) => {
    setFormData(prev => ({
      ...prev,
      progressItems: (prev.progressItems || []).filter((_, i) => i !== idx)
    }));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) {
      alert('🔒 Akses Ditolak: Role Viewer dilarang mengedit atau menambah laporan harian.');
      return;
    }
    if (!formData.projectId || !formData.workSummary) {
      alert('Proyek dan ringkasan pekerjaan wajib diisi!');
      return;
    }

    const repToSave: DailyReport = {
      ...formData,
      id: formData.id || `rep-${Date.now()}`,
      workerCount: parseNum(workerCountInput, 0),
      createdAt: formData.createdAt || new Date().toISOString()
    } as DailyReport;

    if (editingReport) {
      onUpdateReport(repToSave);
    } else {
      onAddReport(repToSave);
    }
    setIsModalOpen(false);
  };

  const onRequestDeleteReport = (rep: DailyReport) => {
    if (!canEdit) {
      alert('🔒 Akses Ditolak: Anda saat ini masuk sebagai Viewer (Read-Only). Menghapus laporan harian hanya dapat dilakukan oleh Administrator atau Supervisor.');
      return;
    }
    setConfirmDeleteReport(rep);
  };

  const handleConfirmDeleteReport = () => {
    if (!confirmDeleteReport) return;
    onDeleteReport(confirmDeleteReport.id);
    setConfirmDeleteReport(null);
    if (editingReport?.id === confirmDeleteReport.id) {
      setIsModalOpen(false);
      setEditingReport(null);
    }
  };

  // Get RAB items for current selected project in modal (fallback to all rabItems if empty)
  const modalRabOptions = useMemo(() => {
    const list = rabItems.filter(r => !formData.projectId || formData.projectId === 'ALL' || r.projectId === formData.projectId || !r.projectId);
    return list.length > 0 ? list : rabItems;
  }, [rabItems, formData.projectId]);

  // Filtered RAB items based on category/subCategory selection
  const filteredRabOptionsForModal = useMemo(() => {
    if (!selectedCategoryForProgress && !selectedSubCategoryForProgress) {
      return { matched: modalRabOptions, others: [] };
    }
    const normCat = selectedCategoryForProgress ? toTitleCase(selectedCategoryForProgress) : '';
    const normSub = selectedSubCategoryForProgress ? toTitleCase(selectedSubCategoryForProgress) : '';

    const matched = modalRabOptions.filter(r => {
      const itemCat = toTitleCase(r.category || '');
      const itemSub = toTitleCase(r.subCategory || r.roomScope || '');

      const matchCat = !normCat || itemCat === normCat || itemCat.includes(normCat) || normCat.includes(itemCat) || itemCat === 'Rab Jasa';
      const matchSub = !normSub || itemSub === normSub || itemSub.includes(normSub) || normSub.includes(itemSub);

      return matchCat && matchSub;
    });

    const matchedIds = new Set(matched.map(m => m.id));
    const others = modalRabOptions.filter(r => !matchedIds.has(r.id));

    return { matched, others };
  }, [modalRabOptions, selectedCategoryForProgress, selectedSubCategoryForProgress]);

  const categorySuggestionsForDaily = useMemo(() => {
    if (!selectedCategoryForProgress) return [];
    const matchedKey = Object.keys(MASTER_ITEM_SUGGESTIONS).find(
      k => k.toLowerCase() === selectedCategoryForProgress?.toLowerCase() || toTitleCase(k) === toTitleCase(selectedCategoryForProgress || '')
    );
    return matchedKey ? MASTER_ITEM_SUGGESTIONS[matchedKey] : [];
  }, [selectedCategoryForProgress]);

  return (
    <div className="space-y-6">
      
      {/* Header Bar */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 px-2.5 py-0.5 rounded-full text-xs font-bold mb-1">
            <HardHat className="w-3.5 h-3.5" /> Khusus Supervisor & Mandor Lapangan
          </div>
          <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <ClipboardCheck className="w-6 h-6 text-blue-500" />
            Laporan Progres Harian Proyek
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Input progres pekerjaan harian, jumlah tukang, kendala cuaca, dan dokumentasi foto real-time. Bisa diedit atau dihapus jika salah input.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 rounded-xl px-2.5 py-1 border border-slate-200 dark:border-slate-700 text-xs font-semibold min-w-[210px]">
            <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="text-slate-500 shrink-0">Proyek:</span>
            <SearchableSelect
              options={[
                { value: 'ALL', label: `Semua Proyek Kosan (${projects.length})` },
                ...projects.map(p => ({ value: p.id, label: `${p.code} - ${p.name}` }))
              ]}
              value={selectedProjectId}
              onChange={setSelectedProjectId}
              placeholder="Cari Proyek..."
              searchPlaceholder="Ketik nama proyek..."
              className="flex-1"
            />
          </div>

          <button
            id="btn-add-daily-report"
            onClick={() => handleOpenModal()}
            className="bg-blue-600 hover:bg-blue-500 text-white font-bold px-4 py-2 rounded-xl shadow-lg shadow-blue-600/20 transition flex items-center gap-2 text-sm whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            + Buat Laporan Hari Ini
          </button>
        </div>
      </div>

      {/* Layperson Guide Box (Panduan Mudah Memahami Laporan) */}
      <div className="bg-gradient-to-r from-blue-50 via-indigo-50/50 to-amber-50/50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 p-5 rounded-2xl border border-blue-200/80 dark:border-slate-700/80 shadow-sm space-y-3">
        <div 
          className="flex items-center justify-between cursor-pointer select-none"
          onClick={() => setShowGuide(!showGuide)}
        >
          <div className="flex items-center gap-3 text-slate-900 dark:text-white">
            <div className="p-2.5 bg-blue-600 text-white rounded-xl shadow-md">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold flex items-center gap-2">
                💡 Panduan Praktis Laporan Progres Harian (Sangat Mudah Dipahami Orang Awam)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Laporan ini adalah catatan aktivitas harian di lapangan agar pemilik kosan, investor & mandor tahu kondisi proyek setiap hari.
              </p>
            </div>
          </div>
          <button className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 bg-white dark:bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700">
            {showGuide ? (
              <>Tutup Panduan <ChevronUp className="w-3.5 h-3.5" /></>
            ) : (
              <>Buka Panduan <ChevronDown className="w-3.5 h-3.5" /></>
            )}
          </button>
        </div>

        {showGuide && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-blue-200/60 dark:border-slate-700/60 text-xs">
            <div className="bg-white/80 dark:bg-slate-800/80 p-3 rounded-xl border border-slate-200/60 dark:border-slate-700/60 space-y-1">
              <span className="font-extrabold text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
                👷‍♂️ 1. Jumlah Tukang
              </span>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                Berapa banyak pekerja (tukang kayu, tukang batu, kernet, dll) yang hadir dan aktif bekerja di lokasi kosan pada hari laporan.
              </p>
            </div>

            <div className="bg-white/80 dark:bg-slate-800/80 p-3 rounded-xl border border-slate-200/60 dark:border-slate-700/60 space-y-1">
              <span className="font-extrabold text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                ⛅ 2. Kondisi Cuaca
              </span>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                Cuaca mempengaruhi kecepatan kerja. Misalnya jika hujan deras, pekerjaan luar gedung seperti pengeboran/pengecoran lantai bisa tertunda.
              </p>
            </div>

            <div className="bg-white/80 dark:bg-slate-800/80 p-3 rounded-xl border border-slate-200/60 dark:border-slate-700/60 space-y-1">
              <span className="font-extrabold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                📝 3. Ringkasan Pekerjaan
              </span>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                Penjelasan kalimat biasa mengenai apa yang sudah berhasil diselesaikan hari ini (contoh: "Selesai keramik kamar 101-105").
              </p>
            </div>

            <div className="bg-white/80 dark:bg-slate-800/80 p-3 rounded-xl border border-slate-200/60 dark:border-slate-700/60 space-y-1">
              <span className="font-extrabold text-purple-600 dark:text-purple-400 flex items-center gap-1.5">
                📸 4. Foto Bukti & RAB
              </span>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                Anda dapat menghubungkan ke RAB (biaya) & mengambil foto langsung dari kamera HP sebagai bukti otentik pekerjaan.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Daily Reports List Feed */}
      <div className="space-y-4">
        {filtered.map((rep) => {
          const proj = projects.find(p => p.id === rep.projectId);
          const repPhotos = photos.filter(p => p.reportId === rep.id || rep.photoIds?.includes(p.id));

          return (
            <div 
              key={rep.id}
              className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 p-6 hover:shadow-md transition"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="bg-blue-50 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-xs font-extrabold px-3 py-1 rounded-lg flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" /> {formatDateIndo(rep.date)}
                    </span>
                    
                    {proj && (
                      <span className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold px-2.5 py-1 rounded-lg">
                        🏢 {proj.code}
                      </span>
                    )}

                    <span className="bg-amber-50 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-xs font-bold px-2.5 py-1 rounded-lg">
                      {getWeatherIcon(rep.weather)} {rep.weather}
                    </span>

                    <span className="bg-purple-50 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 text-xs font-bold px-2.5 py-1 rounded-lg flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" /> {rep.workerCount} Tukang / Pekerja
                    </span>
                  </div>

                  <h3 className="text-lg font-extrabold text-slate-900 dark:text-white mt-2">
                    {proj ? proj.name : 'Proyek Kosan PT Elpix'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Pelapor / Mandor: <strong className="text-slate-700 dark:text-slate-300">{rep.supervisorName}</strong>
                  </p>
                </div>

                {/* Actions: Edit, Delete, AI WA Summary */}
                <div className="flex flex-wrap items-center gap-2 self-start">
                  <button
                    onClick={() => onGenerateWaReport(rep)}
                    title="Buat Draft Laporan WhatsApp Eksekutif (AI)"
                    className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs px-3 py-1.5 rounded-xl transition flex items-center gap-1 shadow-sm"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    WA Eksekutif
                  </button>

                  <button
                    onClick={() => onOpenPhotoModalForReport(rep.id)}
                    className="bg-purple-50 dark:bg-purple-950 text-purple-600 dark:text-purple-300 hover:bg-purple-100 font-semibold text-xs px-3 py-1.5 rounded-xl transition flex items-center gap-1"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    + Foto Real-Time
                  </button>

                  <button
                    onClick={() => handleOpenModal(rep)}
                    title="Edit Laporan Ini"
                    className="p-2 bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 hover:bg-blue-100 rounded-xl transition"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => onRequestDeleteReport(rep)}
                    title="Hapus Laporan Ini (Jika Salah Input / Upload)"
                    className="p-2 bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 hover:bg-rose-100 rounded-xl transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Report Body */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4">
                {/* Col 1: Work Summary & Obstacles */}
                <div className="md:col-span-2 space-y-3">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Ringkasan Pekerjaan Hari Ini:
                    </h4>
                    <p className="text-sm font-medium text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-xl border border-slate-100 dark:border-slate-800">
                      {rep.workSummary}
                    </p>
                  </div>

                  {/* Progress Items Linked */}
                  {rep.progressItems && rep.progressItems.length > 0 && (
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                        Rincian Progres Item RAB Terkait:
                      </h4>
                      <div className="space-y-1.5">
                        {rep.progressItems.map((item, idx) => {
                          const targetRab = rabItems.find(r => r.id === item.rabItemId);
                          const projObj = projects.find(p => p.id === rep.projectId);
                          const projBudget = projObj?.totalBudget || 1;
                          const itemBobot = targetRab ? calculateItemBobot(targetRab.totalPrice, projBudget) : 0;
                          const addedBobot = targetRab ? ((itemBobot * item.progressAdded) / 100).toFixed(2) : '0';

                          return (
                            <div key={idx} className="flex flex-wrap items-center justify-between gap-2 text-xs bg-blue-50/50 dark:bg-blue-950/30 p-2 rounded-lg border border-blue-100 dark:border-blue-900/40">
                              <div className="flex items-center gap-2">
                                <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                                <span className="font-bold text-slate-800 dark:text-slate-200">{item.rabItemName}</span>
                                {item.note && <span className="text-slate-500 italic">({item.note})</span>}
                              </div>
                              <div className="flex items-center gap-2.5 font-extrabold">
                                {item.costSpentToday ? (
                                  <span className="text-emerald-600 dark:text-emerald-400">+ {formatIDR(item.costSpentToday)}</span>
                                ) : null}
                                <span className="bg-amber-500 text-slate-950 px-2 py-0.5 rounded font-black">+ {item.progressAdded}% Fisik</span>
                                {Number(addedBobot) > 0 && (
                                  <span className="bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded font-extrabold">
                                    + {addedBobot}% Bobot
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="bg-amber-50/50 dark:bg-amber-950/20 p-3 rounded-xl border border-amber-100 dark:border-amber-900/30">
                      <span className="text-[11px] font-bold uppercase text-amber-800 dark:text-amber-400 block mb-0.5 flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" /> Kendala / Masalah Lapangan:
                      </span>
                      <p className="text-xs text-slate-700 dark:text-slate-300 font-medium">
                        {rep.obstacles || 'Nihil / Tidak ada kendala'}
                      </p>
                    </div>

                    <div className="bg-purple-50/50 dark:bg-purple-950/20 p-3 rounded-xl border border-purple-100 dark:border-purple-900/30">
                      <span className="text-[11px] font-bold uppercase text-purple-800 dark:text-purple-400 block mb-0.5 flex items-center gap-1">
                        <ArrowRight className="w-3.5 h-3.5" /> Rencana Kerja Besok:
                      </span>
                      <p className="text-xs text-slate-700 dark:text-slate-300 font-medium">
                        {rep.tomorrowPlan || 'Melanjutkan target minggu ini'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Col 2: Real-time Photo Documentation Preview */}
                <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-100 dark:border-slate-800 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold uppercase text-slate-500 flex items-center gap-1">
                        <Camera className="w-3.5 h-3.5 text-purple-500" /> Foto Dokumentasi ({repPhotos.length})
                      </span>
                      <button
                        onClick={() => onOpenPhotoModalForReport(rep.id)}
                        className="text-xs font-bold text-purple-600 dark:text-purple-400 hover:underline"
                      >
                        + Tambah Foto
                      </button>
                    </div>

                    {repPhotos.length > 0 ? (
                      <div className="grid grid-cols-2 gap-2 mt-2">
                        {repPhotos.map((photo) => (
                          <div key={photo.id} className="relative group rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 h-24 bg-slate-900">
                            <img src={photo.imageUrl} alt={photo.title} className="w-full h-full object-cover transition transform group-hover:scale-105" />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-90 group-hover:opacity-100 transition flex flex-col justify-end p-1.5 text-white">
                              <span className="text-[10px] font-bold line-clamp-1">{photo.title}</span>
                              <span className="text-[9px] text-amber-300">{photo.roomLocation}</span>
                            </div>
                            {photo.isRealtimeCapture && (
                              <span className="absolute top-1 right-1 bg-red-600 text-white text-[8px] font-black px-1 rounded">
                                LIVE
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="py-8 text-center text-slate-400">
                        <Camera className="w-8 h-8 mx-auto mb-1 opacity-40" />
                        <p className="text-xs font-semibold">Belum ada foto dokumentasi</p>
                        <p className="text-[10px] mt-0.5">Klik + Tambah Foto untuk jepret langsung dari HP/Kamera</p>
                      </div>
                    )}
                  </div>

                  <button
                    onClick={() => onOpenPhotoModalForReport(rep.id)}
                    className="mt-3 w-full bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold py-2 rounded-lg transition flex items-center justify-center gap-1.5"
                  >
                    <Camera className="w-4 h-4" />
                    Jepret Foto Progres Real-Time
                  </button>
                </div>
              </div>
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="py-12 text-center bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-300 dark:border-slate-800">
            <ClipboardCheck className="w-12 h-12 text-slate-400 mx-auto mb-3" />
            <p className="text-base font-bold text-slate-700 dark:text-slate-300">Belum ada laporan progres harian</p>
            <p className="text-xs text-slate-500 mt-1">Tekan tombol "+ Buat Laporan Hari Ini" untuk mencatat progres lapangan pertama Anda.</p>
          </div>
        )}
      </div>

      {/* MODAL: Add / Edit Daily Report */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-3xl overflow-hidden my-8">
            <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between border-b border-slate-800">
              <h3 className="font-extrabold text-lg flex items-center gap-2">
                <ClipboardCheck className="w-5 h-5 text-blue-400" />
                {editingReport ? 'Edit Laporan Progres Harian' : 'Input Laporan Progres Hari Ini'}
              </h3>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-white font-bold text-xl px-2"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
              
              {/* Micro-guide hint inside form */}
              <div className="bg-blue-50 dark:bg-blue-950/40 p-3 rounded-xl border border-blue-200 dark:border-blue-900/50 text-xs text-blue-900 dark:text-blue-300 flex items-center gap-2">
                <Info className="w-4 h-4 text-blue-500 flex-shrink-0" />
                <span>
                  <strong>Petunjuk Pengisian:</strong> Ketik langsung angka jumlah tukang dan progres. Anda dapat mengetik angka tanpa terdorong oleh angka 0.
                </span>
              </div>

              {/* Row 1: Project & Date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Pilih Proyek Kosan *
                  </label>
                  <SearchableSelect
                    options={projects.map(p => ({ value: p.id, label: `${p.code} - ${p.name}` }))}
                    value={formData.projectId || ''}
                    onChange={val => setFormData({ ...formData, projectId: val })}
                    placeholder="-- Pilih Proyek --"
                    searchPlaceholder="Ketik proyek..."
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Tanggal Laporan *
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.date || ''}
                    onChange={e => setFormData({ ...formData, date: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
              </div>

              {/* Row 2: Supervisor, Weather, Worker Count */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Mandor / Pengawas Lapangan *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.supervisorName || ''}
                    onChange={e => setFormData({ ...formData, supervisorName: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Kondisi Cuaca Lapangan *
                  </label>
                  <SearchableSelect
                    options={[
                      { value: 'Cerah', label: '☀️ Cerah' },
                      { value: 'Berawan', label: '⛅ Berawan' },
                      { value: 'Hujan Ringan', label: '🌦️ Hujan Ringan' },
                      { value: 'Hujan Lebat', label: '🌧️ Hujan Lebat' }
                    ]}
                    value={formData.weather || 'Cerah'}
                    onChange={val => setFormData({ ...formData, weather: val as WeatherType })}
                    placeholder="Pilih Cuaca..."
                    searchPlaceholder="Cari cuaca..."
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Jumlah Tukang / Pekerja (Orang) *
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={workerCountInput}
                    onChange={e => setWorkerCountInput(e.target.value.replace(/[^0-9]/g, ''))}
                    placeholder="ketik angka (misal: 12)..."
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white font-extrabold text-blue-600 dark:text-blue-400 focus:ring-2 focus:ring-blue-500 outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                </div>
              </div>

              {/* Work Summary */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Ringkasan Pekerjaan Hari Ini (Jelaskan progres kamar kos yang dikerjakan) *
                </label>
                <textarea
                  rows={3}
                  required
                  value={formData.workSummary || ''}
                  onChange={e => setFormData({ ...formData, workSummary: e.target.value })}
                  placeholder="misal: Selesai pemasangan keramik kamar mandi kamar 101-105, pengujian instalasi air panas lancar..."
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                />
              </div>

              {/* Progress Items Section (Link to RAB) */}
              <div className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 block flex items-center gap-1.5">
                  🔗 Hubungkan Progres Harian dengan Item Pekerjaan RAB (Opsional):
                </span>

                {/* List of currently attached progress items */}
                {formData.progressItems && formData.progressItems.length > 0 ? (
                  <div className="space-y-2">
                    {formData.progressItems.map((item, idx) => (
                      <div key={idx} className="flex items-center justify-between bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs shadow-sm">
                        <div>
                          <strong className="text-slate-900 dark:text-white">{item.rabItemName}</strong>
                          <div className="text-slate-500 text-[11px] flex items-center gap-2 mt-0.5">
                            {item.volQtyAdded ? (
                              <span className="font-semibold text-blue-600 dark:text-blue-400">+ Qty: {item.volQtyAdded}</span>
                            ) : null}
                            <span>Catatan: {item.note || '-'}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {item.costSpentToday ? (
                            <span className="text-emerald-600 font-bold">+ {formatIDR(item.costSpentToday)}</span>
                          ) : null}
                          <span className="bg-amber-500 text-slate-950 font-black px-2 py-0.5 rounded">+ {item.progressAdded}%</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveProgressItemFromForm(idx)}
                            className="text-rose-500 hover:text-rose-700 font-bold ml-1 px-1"
                          >
                            &times;
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 italic">Belum ada rincian item RAB yang dihubungkan.</p>
                )}

                {/* Cascade Selector Controls */}
                <div className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3 pt-3">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                    Langkah: Pilih Kategori &rarr; Sub-Pekerjaan &rarr; Item Pekerjaan RAB
                  </div>

                  {/* Row 1: Cascade Dropdowns */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                        1. Kategori Pekerjaan
                      </label>
                      <SearchableSelect
                        options={[
                          { value: '', label: '-- Semua Kategori --' },
                          ...availableCategoriesForDaily.map(cat => ({ value: cat, label: cat }))
                        ]}
                        value={selectedCategoryForProgress}
                        onChange={val => {
                          setSelectedCategoryForProgress(val);
                          setSelectedSubCategoryForProgress('');
                          setSelectedRabId('');
                        }}
                        placeholder="-- Semua Kategori --"
                        searchPlaceholder="Ketik kategori..."
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                        2. Sub-Pekerjaan
                      </label>
                      <SearchableSelect
                        options={[
                          { value: '', label: '-- Semua Sub-Pekerjaan --' },
                          ...Array.from(
                            new Set<string>([
                              ...availableSubCategoriesForDaily,
                              ...modalRabOptions
                                .filter(r => !selectedCategoryForProgress || r.category === selectedCategoryForProgress || toTitleCase(r.category || '') === toTitleCase(selectedCategoryForProgress))
                                .map(r => toTitleCase(r.subCategory || r.roomScope || 'Umum'))
                            ])
                          ).filter(Boolean).map((sub: string) => ({ value: sub, label: sub }))
                        ]}
                        value={selectedSubCategoryForProgress}
                        onChange={val => {
                          setSelectedSubCategoryForProgress(val);
                          setSelectedRabId('');
                        }}
                        placeholder="-- Semua Sub-Pekerjaan --"
                        searchPlaceholder="Ketik sub-pekerjaan..."
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                        3. Item / Uraian Detail RAB * ({modalRabOptions.length} Item Tersedia)
                      </label>
                      <SearchableSelect
                        options={[
                          ...filteredRabOptionsForModal.matched.map(r => ({
                            value: r.id,
                            label: `${r.subCategory ? `[${toTitleCase(r.subCategory)}] ` : ''}${toTitleCase(r.itemName)} (${r.volume} ${r.unit} | Done: ${r.progressPercentage}%)`,
                            group: selectedCategoryForProgress ? `⭐ Item RAB Sesuai Filter (${filteredRabOptionsForModal.matched.length})` : `📋 Item RAB Proyek (${filteredRabOptionsForModal.matched.length})`
                          })),
                          ...filteredRabOptionsForModal.others.map(r => ({
                            value: r.id,
                            label: `${r.subCategory ? `[${toTitleCase(r.subCategory)}] ` : ''}${toTitleCase(r.itemName)} (${r.volume} ${r.unit} | Done: ${r.progressPercentage}%)`,
                            group: `📋 Item RAB Lainnya (${filteredRabOptionsForModal.others.length})`
                          }))
                        ]}
                        value={selectedRabId}
                        onChange={setSelectedRabId}
                        placeholder="-- Pilih Item Pekerjaan RAB --"
                        searchPlaceholder="Ketik nama item RAB..."
                      />
                    </div>
                  </div>

                  {/* Recommendation Chips for Daily Reports if Category Chosen */}
                  {categorySuggestionsForDaily.length > 0 && (
                    <div className="bg-amber-50/80 dark:bg-amber-950/30 p-2 rounded-xl border border-amber-200/60 dark:border-amber-800/60 text-xs">
                      <span className="font-bold text-amber-800 dark:text-amber-300 block mb-1">
                        💡 Rekomendasi Item ({toTitleCase(selectedCategoryForProgress || '')}):
                      </span>
                      <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
                        {categorySuggestionsForDaily.map((sug, sIdx) => {
                          const matchedItem = modalRabOptions.find(r => toTitleCase(r.itemName || '').includes(toTitleCase(sug)) || toTitleCase(sug).includes(toTitleCase(r.itemName || '')));
                          return (
                            <button
                              key={sIdx}
                              type="button"
                              onClick={() => {
                                if (matchedItem) {
                                  setSelectedRabId(matchedItem.id);
                                } else if (modalRabOptions[0]) {
                                  setSelectedRabId(modalRabOptions[0].id);
                                }
                              }}
                              className={`px-2 py-0.5 rounded-lg border text-[11px] font-semibold transition ${
                                matchedItem
                                  ? 'bg-amber-100 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-700 hover:bg-amber-200'
                                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              + {toTitleCase(sug)} {matchedItem ? '✓' : ''}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Live Volume Details Box if item selected */}
                  {selectedRabId && (() => {
                    const selectedItemObj = rabItems.find(r => r.id === selectedRabId);
                    if (!selectedItemObj) return null;

                    const curTerlaksana = selectedItemObj.volTerlaksana ?? Math.round(selectedItemObj.volume * (selectedItemObj.progressPercentage / 100) * 100) / 100;
                    const curSisa = selectedItemObj.sisaVolume ?? Math.max(0, selectedItemObj.volume - curTerlaksana);
                    const addedVol = parseNum(volQtyAddedInputStr, 0);
                    const nextTotalVol = curTerlaksana + addedVol;
                    const nextProgressPct = selectedItemObj.volume > 0 
                      ? Math.min(100, Math.round((nextTotalVol / selectedItemObj.volume) * 100 * 10) / 10)
                      : 0;

                    return (
                      <div className="bg-amber-50 dark:bg-amber-950/40 p-3 rounded-xl border border-amber-200 dark:border-amber-800 text-xs space-y-2">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-slate-700 dark:text-slate-300 font-medium">
                          <div>Volume Total RAB: <strong className="text-slate-900 dark:text-white block font-bold">{selectedItemObj.volume} {selectedItemObj.unit}</strong></div>
                          <div>Vol. Terlaksana: <strong className="text-emerald-600 block font-bold">{curTerlaksana} {selectedItemObj.unit} ({selectedItemObj.progressPercentage}%)</strong></div>
                          <div>Sisa Volume: <strong className="text-rose-500 block font-bold">{curSisa} {selectedItemObj.unit}</strong></div>
                          <div>Harga Satuan: <strong className="text-blue-600 block font-bold">{formatIDR(selectedItemObj.unitPrice)}</strong></div>
                        </div>

                        <div className="pt-2 border-t border-amber-200 dark:border-amber-800 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-slate-800 dark:text-slate-200 font-bold">
                            Estimasi Setelah Ditambah: <span className="text-amber-600 dark:text-amber-400 font-extrabold">{nextTotalVol.toFixed(2)} / {selectedItemObj.volume} {selectedItemObj.unit} ({nextProgressPct}%)</span>
                          </span>
                          {nextTotalVol > selectedItemObj.volume && (
                            <span className="text-[11px] bg-rose-500/20 text-rose-600 font-extrabold px-2 py-0.5 rounded border border-rose-500/30">
                              ⚠️ Melebihi Volume RAB!
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Row 2: Input Qty / % / Cost / Add Button */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-1 items-end">
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                        + Qty Dikerjakan Hari Ini
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={volQtyAddedInputStr}
                        onChange={(e) => {
                          const valStr = e.target.value.replace(/[^0-9,.]/g, '');
                          setVolQtyAddedInputStr(valStr);
                          const valNum = parseNum(valStr, 0);
                          const selectedItemObj = rabItems.find(r => r.id === selectedRabId);
                          if (selectedItemObj && selectedItemObj.volume > 0) {
                            setProgressAddedInputStr(String(Math.round((valNum / selectedItemObj.volume) * 100 * 10) / 10));
                          }
                        }}
                        placeholder="misal: 10"
                        className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-bold text-blue-600 dark:text-blue-400 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                        Atau +% Progres Fisik
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={progressAddedInputStr}
                        onChange={(e) => {
                          const valStr = e.target.value.replace(/[^0-9,.]/g, '');
                          setProgressAddedInputStr(valStr);
                          const valNum = parseNum(valStr, 0);
                          const selectedItemObj = rabItems.find(r => r.id === selectedRabId);
                          if (selectedItemObj && selectedItemObj.volume > 0) {
                            setVolQtyAddedInputStr(String(Math.round((valNum / 100) * selectedItemObj.volume * 100) / 100));
                          }
                        }}
                        placeholder="% tambah"
                        className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-bold text-amber-600 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      />
                    </div>

                    <div className="sm:col-span-4">
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                        Biaya Keluar Hari Ini (Rp)
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={costSpentInputStr}
                        onChange={(e) => setCostSpentInputStr(e.target.value.replace(/[^0-9]/g, ''))}
                        placeholder="ketik biaya..."
                        className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-bold text-emerald-600 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <button
                        type="button"
                        onClick={handleAddProgressItemToForm}
                        className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs py-2 px-3 rounded-lg transition shadow"
                      >
                        + Tambah
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Obstacles & Tomorrow's Plan */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    ⚠️ Kendala / Masalah Lapangan (cuaca, material, dll.)
                  </label>
                  <textarea
                    rows={2}
                    value={formData.obstacles || ''}
                    onChange={e => setFormData({ ...formData, obstacles: e.target.value })}
                    placeholder="misal: Hujan sore melambat pengecoran eksterior..."
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    ➡️ Rencana Kerja Besok
                  </label>
                  <textarea
                    rows={2}
                    value={formData.tomorrowPlan || ''}
                    onChange={e => setFormData({ ...formData, tomorrowPlan: e.target.value })}
                    placeholder="misal: Mulai instalasi AC dan pengecatan lapisan pertama kamar lantai 2..."
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                {editingReport ? (
                  <button
                    type="button"
                    onClick={() => onRequestDeleteReport(editingReport)}
                    className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/50 dark:hover:bg-rose-900/80 text-rose-600 dark:text-rose-400 rounded-xl text-xs font-bold transition flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Hapus Laporan Ini
                  </button>
                ) : (
                  <div />
                )}
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="bg-blue-600 hover:bg-blue-500 text-white font-bold px-6 py-2 rounded-xl shadow-lg shadow-blue-600/20 transition text-sm"
                  >
                    {editingReport ? 'Simpan Laporan Harian' : 'Kirim Laporan Progres Hari Ini'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Warning Modal for Daily Report */}
      {confirmDeleteReport && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-fade-in p-6 space-y-4">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-500">
              <div className="p-3 bg-rose-100 dark:bg-rose-950/80 rounded-2xl">
                <AlertCircle className="w-6 h-6 text-rose-600 dark:text-rose-400" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Konfirmasi Hapus Laporan Harian
                </h3>
                <p className="text-xs text-rose-600 dark:text-rose-400 font-semibold">
                  Peringatan Penghapusan Data Laporan Progres
                </p>
              </div>
            </div>

            <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-3.5 border border-slate-200 dark:border-slate-700/60 text-xs space-y-2">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Tanggal Laporan:</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {formatDateIndo(confirmDeleteReport.date)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Mandor / Pelapor:</span>
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {confirmDeleteReport.supervisorName}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Jumlah Pekerja:</span>
                <span className="font-bold text-purple-600 dark:text-purple-400">
                  {confirmDeleteReport.workerCount} Tukang
                </span>
              </div>
              <div className="border-t border-slate-200 dark:border-slate-700 pt-2 mt-2">
                <span className="text-slate-500 block mb-0.5">Ringkasan Pekerjaan:</span>
                <p className="text-slate-800 dark:text-slate-200 font-medium italic line-clamp-2">
                  "{confirmDeleteReport.workSummary}"
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Apakah Anda yakin ingin menghapus catatan laporan progres harian ini? Data laporan yang salah upload ini <strong className="text-rose-600 dark:text-rose-400">akan terhapus dari riwayat proyek</strong>. Jika hanya terdapat sedikit kesalahan ketik, Anda dapat memilih untuk membatalkan dan menekan tombol Edit.
            </p>

            <div className="pt-2 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteReport(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteReport}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-500 text-white font-extrabold rounded-xl text-xs shadow-lg shadow-rose-600/20 transition flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Ya, Hapus Laporan
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
