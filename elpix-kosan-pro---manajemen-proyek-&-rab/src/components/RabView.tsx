import React, { useState, useMemo } from 'react';
import { SearchableSelect } from './SearchableSelect';
import { 
  Calculator, 
  Plus, 
  Edit3, 
  Trash2, 
  Filter, 
  Sparkles, 
  CheckCircle2, 
  Clock, 
  AlertCircle,
  FileSpreadsheet,
  ArrowRight,
  TrendingDown,
  DollarSign,
  HelpCircle,
  Scale,
  PieChart as PieIcon,
  Upload,
  Layers,
  History,
  Download,
  Check,
  FolderTree,
  RefreshCw,
  Table
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { RabItem, RabDailyLog, RabCategory, RabStatus, KosanProject, UserProfile, DailyReport } from '../types';
import { Lock } from 'lucide-react';
import { 
  formatIDR, 
  toTitleCase,
  calculateItemBobot, 
  calculateItemBobotRealisasi, 
  calculateWeightedProgress,
  calculateDailyTrendData
} from '../utils/format';
import { DailyWeightTrendChart } from './DailyWeightTrendChart';
import { DEFAULT_CATEGORIES, MASTER_LOCATIONS, MASTER_ITEM_SUGGESTIONS, ALL_MASTER_ITEMS } from '../data/masterRabData';

interface RabViewProps {
  rabItems: RabItem[];
  dailyReports?: DailyReport[];
  projects: KosanProject[];
  selectedProjectId: string;
  setSelectedProjectId: (id: string) => void;
  currentUser?: UserProfile | null;
  onAddRabItem: (item: RabItem) => void;
  onImportRabItems?: (items: RabItem[]) => void;
  onUpdateRabItem: (item: RabItem) => void;
  onDeleteRabItem: (id: string) => void;
  onDeleteRabVersion?: (versionNum: number, projectId?: string) => void;
  onDeleteAllImportedRab?: () => void;
  onResetSpreadsheetData?: () => void;
  onOpenAiOptimization: () => void;
}

export const getDailyLogsForItem = (item: RabItem): RabDailyLog[] => {
  if (item.dailyLogs && Array.isArray(item.dailyLogs) && item.dailyLogs.length > 0) {
    return item.dailyLogs;
  }
  if (item.dailyMap && typeof item.dailyMap === 'object' && Object.keys(item.dailyMap).length > 0) {
    return Object.entries(item.dailyMap).map(([date, data]: [string, any], idx) => {
      const qty = data.qtyDone || 0;
      const rawBobot = data.bobotDone || 0;
      const bobotPct = rawBobot > 1 ? rawBobot : rawBobot * 100;
      return {
        id: `log-map-${item.id}-${date}-${idx}`,
        date,
        qtyHarian: qty,
        bobotHarian: Number(bobotPct.toFixed(4)),
        notes: 'Terformat dari LAP.HARIAN Spreadsheet'
      };
    });
  }
  return [];
};

export const RabView: React.FC<RabViewProps> = ({
  rabItems,
  dailyReports = [],
  projects,
  selectedProjectId,
  setSelectedProjectId,
  currentUser,
  onAddRabItem,
  onImportRabItems,
  onUpdateRabItem,
  onDeleteRabItem,
  onDeleteRabVersion,
  onDeleteAllImportedRab,
  onResetSpreadsheetData,
  onOpenAiOptimization
}) => {
  const canEdit = currentUser?.role === 'Administrator' || currentUser?.role === 'Supervisor';
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedSubCategory, setSelectedSubCategory] = useState<string>('ALL');
  const [selectedVersion, setSelectedVersion] = useState<string>('LATEST');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [tableMode, setTableMode] = useState<'SPREADSHEET' | 'SUMMARY'>('SPREADSHEET');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [confirmDeleteRabItem, setConfirmDeleteRabItem] = useState<RabItem | null>(null);
  const [editingItem, setEditingItem] = useState<RabItem | null>(null);

  // Import Excel Modal States
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importTargetProjectId, setImportTargetProjectId] = useState<string>(
    selectedProjectId === 'ALL' ? (projects[0]?.id || 'proj-1') : selectedProjectId
  );
  const [customVersionLabel, setCustomVersionLabel] = useState<string>('');
  const [importPreviewList, setImportPreviewList] = useState<Partial<RabItem>[]>([]);
  const [fileName, setFileName] = useState<string>('');

  // Daily Qty & Bobot Harian Modal State
  const [dailyModalItem, setDailyModalItem] = useState<RabItem | null>(null);
  const [editingLogId, setEditingLogId] = useState<string | null>(null);
  const [dailyLogDate, setDailyLogDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [dailyLogQty, setDailyLogQty] = useState<number>(0);
  const [dailyLogNotes, setDailyLogNotes] = useState<string>('');

  const handleOpenDailyModal = (item: RabItem, logToEdit?: RabDailyLog) => {
    if (!canEdit) {
      alert('🔒 Akses Ditolak: Hanya Administrator atau Supervisor yang berhak menginput Qty Harian.');
      return;
    }
    setDailyModalItem(item);
    if (logToEdit) {
      setEditingLogId(logToEdit.id || null);
      setDailyLogDate(logToEdit.date);
      setDailyLogQty(logToEdit.qtyHarian);
      setDailyLogNotes(logToEdit.notes || '');
    } else {
      setEditingLogId(null);
      setDailyLogDate(new Date().toISOString().split('T')[0]);
      setDailyLogQty(0);
      setDailyLogNotes('');
    }
  };

  const handleStartEditDailyLog = (log: RabDailyLog) => {
    setEditingLogId(log.id || null);
    setDailyLogDate(log.date);
    setDailyLogQty(log.qtyHarian);
    setDailyLogNotes(log.notes || '');
  };

  const handleResetDailyLogForm = () => {
    setEditingLogId(null);
    setDailyLogDate(new Date().toISOString().split('T')[0]);
    setDailyLogQty(0);
    setDailyLogNotes('');
  };

  const handleSaveDailyLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dailyModalItem) return;
    if (dailyLogQty <= 0) {
      alert('Qty harian harus lebih dari 0!');
      return;
    }

    const hgSatuan = dailyModalItem.hargaSatuan || dailyModalItem.unitPrice || 0;
    const totNilaiProyek = projectReferenceBudget || 704238997.60;
    const nilAiHarian = dailyLogQty * hgSatuan;
    const bobotHarianPct = totNilaiProyek > 0 ? (nilAiHarian / totNilaiProyek) * 100 : 0;

    const currentLogs = getDailyLogsForItem(dailyModalItem);
    let updatedLogs: RabDailyLog[] = [];

    if (editingLogId) {
      // Update existing daily log entry
      updatedLogs = currentLogs.map(l => {
        if (l.id === editingLogId) {
          return {
            ...l,
            date: dailyLogDate,
            qtyHarian: dailyLogQty,
            bobotHarian: bobotHarianPct,
            notes: dailyLogNotes.trim()
          };
        }
        return l;
      });
    } else {
      // Add new daily log entry
      const newLog = {
        id: `log-${Date.now()}`,
        date: dailyLogDate,
        qtyHarian: dailyLogQty,
        bobotHarian: bobotHarianPct,
        notes: dailyLogNotes.trim()
      };
      updatedLogs = [newLog, ...currentLogs];
    }

    const newSumQty = updatedLogs.reduce((acc, l) => acc + l.qtyHarian, 0);
    const totVol = dailyModalItem.totalVolume || dailyModalItem.volume || 1;
    const newProgPct = Math.min(100, Math.round((newSumQty / totVol) * 100 * 10) / 10);
    const newTotHarga = dailyModalItem.totalHargaJasa || dailyModalItem.totalPrice || (totVol * hgSatuan);
    const totBobotPekerjaanPct = totNilaiProyek > 0 ? (newTotHarga / totNilaiProyek) * 100 : 0;
    const sumBobotDonePct = updatedLogs.reduce((acc, l) => acc + l.bobotHarian, 0);
    const sisaBobotPct = Math.max(0, totBobotPekerjaanPct - sumBobotDonePct);

    const updatedItem: RabItem = {
      ...dailyModalItem,
      volTerlaksana: newSumQty,
      sisaVolume: Math.max(0, totVol - newSumQty),
      progressPercentage: newProgPct,
      status: newProgPct >= 100 ? 'Selesai' : newProgPct > 0 ? 'Dalam Pengerjaan' : 'Belum Dimulai',
      sisaBobot: sisaBobotPct / 100,
      dailyLogs: updatedLogs,
      updatedAt: new Date().toISOString().split('T')[0]
    };

    onUpdateRabItem(updatedItem);
    setDailyModalItem(null);
    setEditingLogId(null);
    alert(`✅ Qty Harian (${dailyLogQty} ${dailyModalItem.unit}) & Bobot Harian (+${bobotHarianPct.toFixed(4)}%) berhasil ${editingLogId ? 'diperbarui' : 'dicatat'} untuk tanggal ${dailyLogDate}!`);
  };

  const handleDeleteDailyLog = (item: RabItem, logId?: string) => {
    if (!canEdit) return;
    const currentLogs = getDailyLogsForItem(item);
    if (currentLogs.length === 0) return;
    if (!window.confirm("Hapus catatan Qty Harian ini?")) return;

    const updatedLogs = currentLogs.filter(l => l.id !== logId);
    const hgSatuan = item.hargaSatuan || item.unitPrice || 0;
    const totNilaiProyek = projectReferenceBudget || 704238997.60;
    const newSumQty = updatedLogs.reduce((acc, l) => acc + l.qtyHarian, 0);
    const totVol = item.totalVolume || item.volume || 1;
    const newProgPct = Math.min(100, Math.round((newSumQty / totVol) * 100 * 10) / 10);
    const newTotHarga = item.totalHargaJasa || item.totalPrice || (totVol * hgSatuan);
    const totBobotPekerjaanPct = totNilaiProyek > 0 ? (newTotHarga / totNilaiProyek) * 100 : 0;
    const sumBobotDonePct = updatedLogs.reduce((acc, l) => acc + l.bobotHarian, 0);
    const sisaBobotPct = Math.max(0, totBobotPekerjaanPct - sumBobotDonePct);

    const updatedItem: RabItem = {
      ...item,
      volTerlaksana: newSumQty,
      sisaVolume: Math.max(0, totVol - newSumQty),
      progressPercentage: newProgPct,
      status: newProgPct >= 100 ? 'Selesai' : newProgPct > 0 ? 'Dalam Pengerjaan' : 'Belum Dimulai',
      sisaBobot: sisaBobotPct / 100,
      dailyLogs: updatedLogs,
      updatedAt: new Date().toISOString().split('T')[0]
    };

    onUpdateRabItem(updatedItem);
    setDailyModalItem(updatedItem);
  };
  const [formData, setFormData] = useState<Partial<RabItem>>({
    projectId: selectedProjectId === 'ALL' ? (projects[0]?.id || 'proj-1') : selectedProjectId,
    category: 'Jasa',
    subCategory: 'Lantai 1',
    itemName: '',
    roomScope: 'Lantai 1',
    volume: 1,
    unit: 'm2',
    unitPrice: 70000,
    totalPrice: 70000,
    volTerlaksana: 0,
    sisaVolume: 1,
    actualSpent: 0,
    progressPercentage: 0,
    status: 'Belum Dimulai',
    notes: ''
  });

  // Target Project RAB Items
  const targetProjectItems = useMemo(() => {
    return selectedProjectId === 'ALL'
      ? rabItems
      : rabItems.filter(r => r.projectId === selectedProjectId);
  }, [rabItems, selectedProjectId]);

  // Dynamically extract Sub-Pekerjaan values from target project + Master Locations
  const availableSubCategories = useMemo(() => {
    const subs = new Set<string>();
    MASTER_LOCATIONS.forEach(loc => subs.add(toTitleCase(loc)));
    targetProjectItems.forEach(i => {
      const subName = i.subCategory || i.roomScope;
      if (subName && subName.trim()) {
        subs.add(toTitleCase(subName.trim()));
      }
    });
    return Array.from(subs).sort((a, b) => a.localeCompare(b, 'id'));
  }, [targetProjectItems]);

  // Dynamically extract Kategori Pekerjaan values
  const availableCategories = useMemo(() => {
    const cats = new Set<string>();
    DEFAULT_CATEGORIES.forEach(cat => cats.add(toTitleCase(cat)));
    targetProjectItems.forEach(i => {
      if (i.category && i.category.trim()) {
        cats.add(toTitleCase(i.category.trim()));
      }
    });
    return Array.from(cats);
  }, [targetProjectItems]);

  // Dynamically extract ALL Master Item Names across all project items + Suggestions
  const allProjectItemNames = useMemo(() => {
    const itemSet = new Set<string>();
    ALL_MASTER_ITEMS.forEach(i => itemSet.add(toTitleCase(i)));
    rabItems.forEach(i => {
      if (i.itemName && i.itemName.trim()) {
        itemSet.add(toTitleCase(i.itemName.trim()));
      }
    });
    return Array.from(itemSet).sort((a, b) => a.localeCompare(b, 'id'));
  }, [rabItems]);

  // Versions logic
  const availableVersionsMap = new Map<number, string>();
  targetProjectItems.forEach(item => {
    const v = item.version || 1;
    const label = item.versionLabel || `RAB v${v}`;
    if (!availableVersionsMap.has(v)) {
      availableVersionsMap.set(v, label);
    }
  });

  const availableVersions = Array.from(availableVersionsMap.entries())
    .map(([versionNum, label]) => ({ versionNum, label }))
    .sort((a, b) => b.versionNum - a.versionNum);

  const getMaxVersionForProject = (projId: string) => {
    const pItems = rabItems.filter(r => r.projectId === projId);
    if (pItems.length === 0) return 1;
    return Math.max(...pItems.map(i => i.version || 1));
  };

  // Filter logic
  const filtered = useMemo(() => {
    return rabItems.filter(item => {
      const matchProject = selectedProjectId === 'ALL' || item.projectId === selectedProjectId;
      const matchCategory = selectedCategory === 'ALL' || item.category === selectedCategory || toTitleCase(item.category || '') === selectedCategory;
      const matchSubCategory = selectedSubCategory === 'ALL' || item.subCategory === selectedSubCategory || toTitleCase(item.subCategory || '') === selectedSubCategory;
      const matchSearch = item.itemName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          (item.subCategory && item.subCategory.toLowerCase().includes(searchTerm.toLowerCase())) ||
                          (item.roomScope && item.roomScope.toLowerCase().includes(searchTerm.toLowerCase())) ||
                          (item.itemCode && item.itemCode.toLowerCase().includes(searchTerm.toLowerCase()));

      let matchVersion = true;
      if (selectedVersion === 'LATEST') {
        const maxV = getMaxVersionForProject(item.projectId);
        matchVersion = (item.version || 1) === maxV;
      } else if (selectedVersion !== 'ALL') {
        matchVersion = (item.version || 1) === Number(selectedVersion);
      }

      return matchProject && matchCategory && matchSubCategory && matchSearch && matchVersion;
    });
  }, [rabItems, selectedProjectId, selectedCategory, selectedSubCategory, searchTerm, selectedVersion]);

  // Calculate Totals & Bobot
  const currentProject = projects.find(p => p.id === selectedProjectId);
  const totalRabBudget = filtered.reduce((acc, i) => acc + (i.totalPrice || i.totalHargaJasa || 0), 0);
  const projectReferenceBudget = currentProject?.totalBudget || totalRabBudget || 1;
  const totalRabSpent = filtered.reduce((acc, i) => acc + (i.actualSpent || 0), 0);
  const remainingBudget = totalRabBudget - totalRabSpent;
  const totalBobotRealisasi = calculateWeightedProgress(filtered, projectReferenceBudget);
  const totalSisaBobot = Math.max(0, 100 - totalBobotRealisasi);

  const activeItemCount = filtered.filter(x => (x.volTerlaksana || 0) > 0 && (x.volTerlaksana || 0) < (x.volume || x.totalVolume || 1)).length;
  const doneItemCount = filtered.filter(x => (x.volume || x.totalVolume || 0) > 0 && (x.volTerlaksana || 0) >= (x.volume || x.totalVolume || 0)).length;

  const dailyTrendData = useMemo(() => {
    return calculateDailyTrendData(filtered, dailyReports, projectReferenceBudget);
  }, [filtered, dailyReports, projectReferenceBudget]);

  // Category Breakdown for Bobot
  const categoryBobotList = availableCategories.map(cat => {
    const catItems = filtered.filter(i => i.category === cat);
    const catBudget = catItems.reduce((acc, i) => acc + i.totalPrice, 0);
    const catBobot = projectReferenceBudget > 0 ? (catBudget / projectReferenceBudget) * 100 : 0;
    const catBobotRealisasi = calculateWeightedProgress(catItems, projectReferenceBudget);
    const avgProgress = catItems.length > 0 
      ? catItems.reduce((acc, i) => acc + i.progressPercentage, 0) / catItems.length 
      : 0;

    return {
      category: cat,
      budget: catBudget,
      bobot: Number(catBobot.toFixed(2)),
      bobotRealisasi: Number(catBobotRealisasi.toFixed(2)),
      avgProgress: Number(avgProgress.toFixed(1)),
      itemCount: catItems.length
    };
  }).filter(c => c.itemCount > 0 || selectedCategory === 'ALL');

  // Manual Modal Open
  const handleOpenModal = (item?: RabItem) => {
    if (!canEdit) {
      alert('🔒 Akses Ditolak: Anda saat ini masuk sebagai Viewer (Read-Only). Hanya Administrator dan Supervisor yang berhak menambah atau mengubah data RAB.');
      return;
    }
    if (item) {
      setEditingItem(item);
      const vol = item.volume || 1;
      const volTer = item.volTerlaksana ?? Math.round(vol * ((item.progressPercentage || 0) / 100) * 100) / 100;
      setFormData({
        ...item,
        volTerlaksana: volTer,
        sisaVolume: Math.max(0, vol - volTer)
      });
    } else {
      setEditingItem(null);
      const projId = selectedProjectId === 'ALL' ? (projects[0]?.id || 'proj-1') : selectedProjectId;
      const currentMaxVer = getMaxVersionForProject(projId);
      setFormData({
        id: `rab-${Date.now()}`,
        projectId: projId,
        category: 'Pekerjaan Demolisi & Persiapan Site',
        subCategory: 'Kamar Tidur Lt. 1',
        itemName: '',
        roomScope: 'Kamar Tidur Lt. 1',
        volume: 0,
        unit: 'm2',
        unitPrice: 0,
        totalPrice: 0,
        volTerlaksana: 0,
        sisaVolume: 0,
        actualSpent: 0,
        progressPercentage: 0,
        status: 'Belum Dimulai',
        notes: '',
        version: currentMaxVer,
        versionLabel: `RAB v${currentMaxVer}`
      });
    }
    setIsModalOpen(true);
  };

  const handleVolumeOrPriceChange = (vol: number, price: number, volTer?: number) => {
    const currentVolTer = volTer !== undefined ? volTer : Number(formData.volTerlaksana || 0);
    const prog = vol > 0 ? Math.min(100, Math.round((currentVolTer / vol) * 100 * 10) / 10) : 0;
    const totPrice = vol * price;
    setFormData(prev => ({
      ...prev,
      volume: vol,
      unitPrice: price,
      totalPrice: totPrice,
      volTerlaksana: currentVolTer,
      sisaVolume: Math.max(0, vol - currentVolTer),
      progressPercentage: prog,
      actualSpent: Math.round(totPrice * (prog / 100))
    }));
  };

  const handleVolTerlaksanaChange = (volTer: number) => {
    const vol = Number(formData.volume || 1);
    const prog = vol > 0 ? Math.min(100, Math.round((volTer / vol) * 100 * 10) / 10) : 0;
    const totPrice = Number(formData.totalPrice || (vol * Number(formData.unitPrice || 0)));
    const st: RabStatus = prog >= 100 ? 'Selesai' : prog > 0 ? 'Dalam Pengerjaan' : 'Belum Dimulai';
    setFormData(prev => ({
      ...prev,
      volTerlaksana: volTer,
      sisaVolume: Math.max(0, vol - volTer),
      progressPercentage: prog,
      status: st,
      actualSpent: Math.round(totPrice * (prog / 100))
    }));
  };

  const handleProgressChange = (prog: number) => {
    const vol = Number(formData.volume || 1);
    const volTer = Math.round((vol * (prog / 100)) * 100) / 100;
    const totPrice = Number(formData.totalPrice || (vol * Number(formData.unitPrice || 0)));
    const st: RabStatus = prog >= 100 ? 'Selesai' : prog > 0 ? 'Dalam Pengerjaan' : 'Belum Dimulai';
    setFormData(prev => ({
      ...prev,
      progressPercentage: prog,
      volTerlaksana: volTer,
      sisaVolume: Math.max(0, vol - volTer),
      status: st,
      actualSpent: Math.round(totPrice * (prog / 100))
    }));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) {
      alert('🔒 Akses Ditolak: Role Viewer dilarang mengedit atau mengubah data RAB.');
      return;
    }
    if (!formData.itemName || !formData.projectId) {
      alert('Nama pekerjaan dan proyek wajib diisi!');
      return;
    }

    const currentMaxVer = getMaxVersionForProject(formData.projectId);
    const vol = Number(formData.volume || 1);
    const uPrice = Number(formData.unitPrice || 0);
    const totPrice = vol * uPrice;
    const volTer = Number(formData.volTerlaksana || 0);
    const prog = Number(formData.progressPercentage || 0);

    const itemToSave: RabItem = {
      ...formData,
      id: formData.id || `rab-${Date.now()}`,
      category: formData.category || 'Jasa',
      subCategory: formData.subCategory || formData.roomScope || 'Lantai 1',
      roomScope: formData.roomScope || formData.subCategory || 'Lantai 1',
      volume: vol,
      unitPrice: uPrice,
      totalPrice: totPrice,
      volTerlaksana: volTer,
      sisaVolume: Math.max(0, vol - volTer),
      actualSpent: Number(formData.actualSpent || Math.round(totPrice * (prog / 100))),
      progressPercentage: prog,
      updatedAt: new Date().toISOString().split('T')[0],
      version: formData.version || currentMaxVer,
      versionLabel: formData.versionLabel || `RAB v${formData.version || currentMaxVer}`
    } as RabItem;

    if (editingItem) {
      onUpdateRabItem(itemToSave);
    } else {
      onAddRabItem(itemToSave);
    }
    setIsModalOpen(false);
  };

  const onRequestDeleteRabItem = (item: RabItem) => {
    if (!canEdit) {
      alert('🔒 Akses Ditolak: Anda saat ini masuk sebagai Viewer (Read-Only). Menghapus data RAB hanya dapat dilakukan oleh Administrator atau Supervisor.');
      return;
    }
    setConfirmDeleteRabItem(item);
  };

  const handleConfirmDeleteRabItem = () => {
    if (!confirmDeleteRabItem) return;
    onDeleteRabItem(confirmDeleteRabItem.id);
    setConfirmDeleteRabItem(null);
    if (editingItem?.id === confirmDeleteRabItem.id) {
      setIsModalOpen(false);
      setEditingItem(null);
    }
  };

  // --- EXCEL IMPORT LOGIC ---
  const handleOpenImportModal = () => {
    if (!canEdit) {
      alert('🔒 Akses Ditolak: Anda saat ini masuk sebagai Viewer (Read-Only). Hanya Administrator dan Supervisor yang berhak mengunggah berkas Excel RAB.');
      return;
    }
    const projId = selectedProjectId === 'ALL' ? (projects[0]?.id || 'proj-1') : selectedProjectId;
    setImportTargetProjectId(projId);
    const maxV = getMaxVersionForProject(projId);
    const nextV = maxV + 1;
    setCustomVersionLabel(`RAB v${nextV} (Revisi ${new Date().toLocaleDateString('id-ID')})`);
    setImportPreviewList([]);
    setFileName('');
    setIsImportModalOpen(true);
  };

  const handleExcelFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    const reader = new FileReader();

    reader.onload = (event) => {
      try {
        const data = new Uint8Array(event.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const rawRows = XLSX.utils.sheet_to_json<Record<string, any>>(worksheet, { defval: '' });

        if (!rawRows || rawRows.length === 0) {
          alert('File Excel kosong atau format tidak dapat dibaca.');
          return;
        }

        const parsedItems: Partial<RabItem>[] = [];

        rawRows.forEach((row, index) => {
          const keys = Object.keys(row);
          let itemName = '';
          let itemCode = '';
          let subCategory = 'Lantai 1';
          let category = 'Jasa';
          let roomScope = '';
          let volume = 1;
          let unit = 'm2';
          let unitPrice = 0;
          let totalPrice = 0;
          let volTerlaksana = 0;
          let progressPercentage = 0;
          let status: RabStatus = 'Belum Dimulai';

          keys.forEach(k => {
            const lowerK = k.toLowerCase().trim();
            const val = row[k];
            if (!val && val !== 0) return;

            if (/sub.*pekerjaan|sub.*kategori|lokasi|area/i.test(lowerK)) {
              subCategory = String(val).trim();
            } else if (/kategori|category|klasifikasi/i.test(lowerK)) {
              category = String(val).trim();
            } else if (/kode|no\.|no/i.test(lowerK) && !itemCode) {
              itemCode = String(val).trim();
            } else if (/uraian|detail|item|pekerjaan|nama/i.test(lowerK) && !itemName) {
              itemName = String(val).trim();
            } else if (/satuan|unit/i.test(lowerK) && !/harga/i.test(lowerK)) {
              unit = String(val).trim();
            } else if (/vol.*terlaksana|terlaksana/i.test(lowerK)) {
              const parsed = parseFloat(String(val).replace(/[^0-9.-]/g, ''));
              if (!isNaN(parsed)) volTerlaksana = parsed;
            } else if (/vol|volume|qty/i.test(lowerK) && !/terlaksana|sisa/i.test(lowerK)) {
              const parsed = parseFloat(String(val).replace(/[^0-9.-]/g, ''));
              if (!isNaN(parsed) && parsed > 0) volume = parsed;
            } else if (/harga.*satuan|satuan.*harga/i.test(lowerK)) {
              const parsed = parseFloat(String(val).replace(/[^0-9.-]/g, ''));
              if (!isNaN(parsed) && parsed >= 0) unitPrice = parsed;
            } else if (/jumlah|total/i.test(lowerK) && !/bobot|progress/i.test(lowerK)) {
              const parsed = parseFloat(String(val).replace(/[^0-9.-]/g, ''));
              if (!isNaN(parsed) && parsed >= 0) totalPrice = parsed;
            } else if (/progres|progress/i.test(lowerK) && !/bobot/i.test(lowerK)) {
              const parsed = parseFloat(String(val).replace(/[^0-9.-]/g, ''));
              if (!isNaN(parsed)) progressPercentage = parsed > 1 ? parsed : parsed * 100;
            } else if (/status/i.test(lowerK)) {
              const stStr = String(val).trim().toLowerCase();
              if (stStr.includes('selesai') || stStr.includes('ok')) status = 'Selesai';
              else if (stStr.includes('jalan') || stStr.includes('proses')) status = 'Dalam Pengerjaan';
            }
          });

          // Fallback if item name was in first string column
          if (!itemName) {
            const strKey = keys.find(k => typeof row[k] === 'string' && String(row[k]).trim().length > 3);
            if (strKey) itemName = String(row[strKey]).trim();
          }

          if (itemName) {
            if (totalPrice === 0 && unitPrice > 0) totalPrice = volume * unitPrice;
            if (unitPrice === 0 && totalPrice > 0 && volume > 0) unitPrice = totalPrice / volume;

            if (progressPercentage === 0 && volTerlaksana > 0 && volume > 0) {
              progressPercentage = Math.min(100, Math.round((volTerlaksana / volume) * 100 * 10) / 10);
            }
            if (volTerlaksana === 0 && progressPercentage > 0) {
              volTerlaksana = Math.round((volume * (progressPercentage / 100)) * 100) / 100;
            }

            if (progressPercentage >= 100) status = 'Selesai';
            else if (progressPercentage > 0) status = 'Dalam Pengerjaan';

            parsedItems.push({
              itemCode: itemCode || `${index + 1}`,
              category,
              subCategory,
              itemName,
              roomScope: roomScope || subCategory,
              volume,
              unit,
              unitPrice,
              totalPrice,
              volTerlaksana,
              sisaVolume: Math.max(0, volume - volTerlaksana),
              progressPercentage,
              actualSpent: Math.round(totalPrice * (progressPercentage / 100)),
              status,
              notes: `Impor Excel PDF RAB`
            });
          }
        });

        if (parsedItems.length === 0) {
          alert('Tidak ada baris item pekerjaan yang valid terdeteksi di file Excel.');
          return;
        }

        setImportPreviewList(parsedItems);
      } catch (err: any) {
        console.error('Error parsing Excel:', err);
        alert('Gagal membaca file Excel. Pastikan file dalam format .xlsx / .xls / .csv yang valid.');
      }
    };

    reader.readAsArrayBuffer(file);
  };

  const handleSaveImportedRabVersion = () => {
    if (importPreviewList.length === 0) {
      alert('Belum ada item RAB yang diimpor!');
      return;
    }

    const currentMaxV = getMaxVersionForProject(importTargetProjectId);
    const newVersionNum = currentMaxV + 1;
    const versionLabel = customVersionLabel.trim() || `RAB v${newVersionNum}`;

    const newRabItems: RabItem[] = importPreviewList.map((item, idx) => ({
      id: `rab-v${newVersionNum}-${Date.now()}-${idx}`,
      projectId: importTargetProjectId,
      category: item.category || 'Jasa',
      subCategory: item.subCategory || 'Lantai 1',
      itemName: item.itemName || 'Item Pekerjaan',
      itemCode: item.itemCode || `${idx + 1}`,
      roomScope: item.roomScope || item.subCategory || 'Lantai 1',
      volume: Number(item.volume || 1),
      unit: item.unit || 'm2',
      unitPrice: Number(item.unitPrice || 0),
      totalPrice: Number(item.totalPrice || (Number(item.volume || 1) * Number(item.unitPrice || 0))),
      volTerlaksana: Number(item.volTerlaksana || 0),
      sisaVolume: Number(item.sisaVolume || Math.max(0, Number(item.volume || 1) - Number(item.volTerlaksana || 0))),
      actualSpent: Number(item.actualSpent || 0),
      progressPercentage: Number(item.progressPercentage || 0),
      status: item.status || 'Belum Dimulai',
      notes: item.notes || `Revisi Versi ${newVersionNum}`,
      updatedAt: new Date().toISOString().split('T')[0],
      version: newVersionNum,
      versionLabel: versionLabel
    }));

    if (onImportRabItems) {
      onImportRabItems(newRabItems);
    } else {
      newRabItems.forEach(item => onAddRabItem(item));
    }

    setIsImportModalOpen(false);
    setSelectedVersion('LATEST');
    alert(`Berhasil mengimpor ${newRabItems.length} item RAB baru sebagai versi: ${versionLabel}!`);
  };

  const handleDownloadSampleTemplate = () => {
    const sampleData = [
      {
        "No.": "1",
        "Kategori Pekerjaan": "Jasa",
        "Sub-Pekerjaan": "Lantai 1",
        "Uraian Detail": "Bongkar pintu utama",
        "Satuan": "m2",
        "Volume RAB": 1,
        "Harga Satuan (Rp)": 70000,
        "Jumlah (Rp)": 70000,
        "Vol. Terlaksana": 1,
        "Progress (%)": 100,
        "Status": "Selesai"
      },
      {
        "No.": "2",
        "Kategori Pekerjaan": "Jasa",
        "Sub-Pekerjaan": "Lantai 1",
        "Uraian Detail": "Bongkar dinding depan",
        "Satuan": "m2",
        "Volume RAB": 5.92,
        "Harga Satuan (Rp)": 60000,
        "Jumlah (Rp)": 355200,
        "Vol. Terlaksana": 5.92,
        "Progress (%)": 100,
        "Status": "Selesai"
      },
      {
        "No.": "11",
        "Kategori Pekerjaan": "Material & Jasa",
        "Sub-Pekerjaan": "KAMAR BESAR",
        "Uraian Detail": "Pasang tiang struktur & pasangan hebel dinding",
        "Satuan": "meter",
        "Volume RAB": 104.7,
        "Harga Satuan (Rp)": 50000,
        "Jumlah (Rp)": 5235000,
        "Vol. Terlaksana": 104.7,
        "Progress (%)": 100,
        "Status": "Selesai"
      }
    ];

    const ws = XLSX.utils.json_to_sheet(sampleData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Template RAB Kosan");
    XLSX.writeFile(wb, "Template_Format_PDF_RAB_Kosan.xlsx");
  };

  const handleExportToExcel = () => {
    const exportRows = filtered.map((item, idx) => {
      const projBudget = projectReferenceBudget;
      const bobotRab = calculateItemBobot(item.totalPrice, projBudget);
      const volTer = item.volTerlaksana ?? Math.round(item.volume * (item.progressPercentage / 100) * 100) / 100;
      const sisaVol = item.sisaVolume ?? Math.max(0, item.volume - volTer);
      const bobotTercapai = calculateItemBobotRealisasi(item.totalPrice, projBudget, item.progressPercentage);

      return {
        "No.": item.itemCode || (idx + 1),
        "Kategori Pekerjaan": item.category,
        "Sub-Pekerjaan": item.subCategory || item.roomScope || '-',
        "Uraian Detail": item.itemName,
        "Satuan": item.unit,
        "Volume RAB": item.volume,
        "Harga Satuan (Rp)": item.unitPrice,
        "Jumlah (Rp)": item.totalPrice,
        "Vol. Terlaksana": volTer,
        "Sisa Volume": sisaVol,
        "Bobot RAB (%)": bobotRab,
        "Progress (%)": item.progressPercentage,
        "Bobot Tercapai (%)": bobotTercapai,
        "Status": item.status
      };
    });

    const ws = XLSX.utils.json_to_sheet(exportRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "RAB Struktur PDF");
    XLSX.writeFile(wb, `Export_RAB_Kosan_Struktur_PDF_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const handleDeleteVersionConfirm = (versionNum: number, label: string) => {
    if (!canEdit) {
      alert('🔒 Akses Ditolak: Hanya Administrator dan Supervisor yang berhak menghapus file RAB.');
      return;
    }
    if (window.confirm(`Apakah Anda yakin ingin MENGHAPUS PERMANEN seluruh data dari "${label}" (Versi ${versionNum}) dari database & website?`)) {
      if (onDeleteRabVersion) {
        onDeleteRabVersion(versionNum, selectedProjectId);
      }
      setSelectedVersion('LATEST');
    }
  };

  const handleDeleteAllImportedConfirm = () => {
    if (!canEdit) {
      alert('🔒 Akses Ditolak: Hanya Administrator dan Supervisor yang berhak menghapus file RAB.');
      return;
    }
    if (window.confirm('Apakah Anda yakin ingin MENGHAPUS SEMUA file RAB hasil impor Excel tambahan? Hanya File RAB Utama (Official Spreadsheet) yang akan disisakan.')) {
      if (onDeleteAllImportedRab) {
        onDeleteAllImportedRab();
      }
      setSelectedVersion('LATEST');
      setIsDeleteModalOpen(false);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Header Bar */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Calculator className="w-6 h-6 text-amber-500" />
            Rencana Anggaran Biaya (RAB) & Struktur Hirarki PDF
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Struktur hirarki terintegrasi: <strong className="text-amber-600 dark:text-amber-400">Kategori Pekerjaan &rarr; Sub-Pekerjaan &rarr; Uraian Detail</strong>, volume RAB, harga baku & progres fisik.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* 1. Export Excel */}
          <button
            onClick={handleExportToExcel}
            className="bg-emerald-700 hover:bg-emerald-600 dark:bg-emerald-800 dark:hover:bg-emerald-700 text-white font-extrabold px-3.5 py-2 rounded-xl transition flex items-center gap-1.5 text-xs shadow-md shadow-emerald-700/20 whitespace-nowrap"
          >
            <Download className="w-4 h-4 text-emerald-200" />
            Export Excel
          </button>

          {/* 2. Import Excel */}
          <button
            id="btn-import-excel-rab"
            onClick={handleOpenImportModal}
            className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-4 py-2 rounded-xl shadow-lg shadow-emerald-600/20 transition flex items-center gap-2 text-sm whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-200" />
            Import Excel RAB
          </button>

          {/* 3. AI Efisiensi RAB */}
          <button
            id="btn-ai-optimize"
            onClick={onOpenAiOptimization}
            className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold px-4 py-2 rounded-xl shadow-lg shadow-indigo-500/20 transition flex items-center gap-2 text-sm whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4 text-amber-300 animate-spin" />
            AI Efisiensi RAB
          </button>

          {/* 4. Hapus File RAB */}
          <button
            onClick={() => setIsDeleteModalOpen(true)}
            className="bg-rose-600/10 hover:bg-rose-600/20 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/60 font-extrabold px-3 py-2 rounded-xl transition flex items-center gap-1.5 text-xs whitespace-nowrap"
            title="Kelola & Hapus Pilihan File RAB Hasil Import"
          >
            <Trash2 className="w-4 h-4 text-rose-500" />
            Hapus File RAB
          </button>

          {/* 5. Reset File RAB */}
          {onResetSpreadsheetData && (
            <button
              onClick={onResetSpreadsheetData}
              className="bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-400 border border-amber-300 dark:border-amber-900/60 font-extrabold px-3 py-2 rounded-xl transition flex items-center gap-1.5 text-xs whitespace-nowrap"
              title="Muat Ulang 466 Item Pekerjaan Jasa dari Spreadsheet LAP.HARIAN"
            >
              <RefreshCw className="w-4 h-4 text-amber-500" />
              Reset File RAB (466 Item)
            </button>
          )}

          {/* 6. Tambah Item RAB */}
          <button
            id="btn-add-rab"
            onClick={() => handleOpenModal()}
            className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-4 py-2 rounded-xl shadow-lg shadow-amber-500/20 transition flex items-center gap-2 text-sm whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            + Tambah Item RAB
          </button>
        </div>
      </div>

      {/* Historical Version Alert Banner */}
      {selectedVersion !== 'LATEST' && selectedVersion !== 'ALL' && (
        <div className="bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 p-4 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200 shadow-sm">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 text-amber-500 flex-shrink-0" />
            <div>
              <strong className="font-extrabold text-sm block">Mode Riwayat File RAB (v{selectedVersion})</strong>
              <p className="mt-0.5 text-slate-600 dark:text-slate-300">
                Memuat data dari pilihan File RAB versi {selectedVersion}. Anda dapat beralih ke File RAB Utama kapan saja.
              </p>
            </div>
          </div>
          <button 
            onClick={() => setSelectedVersion('LATEST')}
            className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold px-3.5 py-1.5 rounded-xl text-xs whitespace-nowrap transition shadow"
          >
            Kembali ke File RAB Utama
          </button>
        </div>
      )}

      {/* 5 KPI Cards Matching Elpix Dashboard */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        
        {/* Card 1: Progres Terukur */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between min-h-[120px]">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 block">
              PROGRES TERUKUR
            </span>
            <strong className="text-2xl font-black text-slate-900 dark:text-white mt-2 block">
              {totalBobotRealisasi.toFixed(2)}%
            </strong>
          </div>
          <div className="space-y-1.5 mt-2">
            <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
              <div 
                className="bg-emerald-500 h-full rounded-full transition-all duration-500" 
                style={{ width: `${Math.min(100, totalBobotRealisasi)}%` }}
              ></div>
            </div>
            <small className="text-[10px] text-slate-500 block">Bobot progres yang tercatat</small>
          </div>
        </div>

        {/* Card 2: Sisa Bobot */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between min-h-[120px]">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400 block">
              SISA BOBOT
            </span>
            <strong className="text-2xl font-black text-slate-900 dark:text-white mt-2 block">
              {totalSisaBobot.toFixed(2)}%
            </strong>
          </div>
          <div className="space-y-1.5 mt-2">
            <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
              <div 
                className="bg-amber-500 h-full rounded-full transition-all duration-500" 
                style={{ width: `${Math.min(100, totalSisaBobot)}%` }}
              ></div>
            </div>
            <small className="text-[10px] text-slate-500 block">Bobot pekerjaan yang tersisa</small>
          </div>
        </div>

        {/* Card 3: Total Nilai Pekerjaan */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between min-h-[120px]">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block">
              TOTAL NILAI PEKERJAAN
            </span>
            <strong className="text-xl font-black text-slate-900 dark:text-white mt-2 block truncate" title={formatIDR(totalRabBudget)}>
              {formatIDR(totalRabBudget)}
            </strong>
          </div>
          <small className="text-[10px] text-slate-500 block mt-2">
            {filtered.length} Uraian Pekerjaan
          </small>
        </div>

        {/* Card 4: Aktivitas */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between min-h-[120px]">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-blue-600 dark:text-blue-400 block">
              AKTIVITAS
            </span>
            <strong className="text-2xl font-black text-slate-900 dark:text-white mt-2 block">
              {activeItemCount} Aktif
            </strong>
          </div>
          <small className="text-[10px] text-slate-500 block mt-2">
            {doneItemCount} pekerjaan selesai
          </small>
        </div>

        {/* Card 5: Area Pekerjaan */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between min-h-[120px]">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 block">
              AREA PEKERJAAN
            </span>
            <strong className="text-2xl font-black text-slate-900 dark:text-white mt-2 block">
              {availableSubCategories.length} Area
            </strong>
          </div>
          <small className="text-[10px] text-slate-500 block mt-2">
            Kelompok area aktif
          </small>
        </div>

      </div>

      {/* Daily Weight Progress Trend Chart Component */}
      <DailyWeightTrendChart trendData={dailyTrendData} totalBobotRealisasi={totalBobotRealisasi} />

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          
          {/* Proyek Selector */}
          <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 rounded-xl px-2.5 py-1 border border-slate-200 dark:border-slate-700 text-xs font-semibold min-w-[200px]">
            <span className="text-slate-500 shrink-0">Proyek:</span>
            <SearchableSelect
              options={[
                { value: 'ALL', label: 'Semua Proyek Kosan' },
                ...projects.map(p => ({ value: p.id, label: `${p.code} - ${p.name}` }))
              ]}
              value={selectedProjectId}
              onChange={(val) => {
                setSelectedProjectId(val);
                setSelectedVersion('LATEST');
              }}
              placeholder="Cari Proyek..."
              searchPlaceholder="Ketik nama proyek..."
              className="flex-1"
            />
          </div>

          {/* Pilihan File RAB Selector */}
          <div className="flex items-center gap-1.5 bg-amber-50/80 dark:bg-amber-950/40 rounded-xl px-2.5 py-1 border border-amber-300 dark:border-amber-800 text-xs font-extrabold text-amber-900 dark:text-amber-200 shadow-sm min-w-[220px]">
            <FileSpreadsheet className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0" />
            <SearchableSelect
              options={[
                { value: 'LATEST', label: '📄 File RAB Utama (Spreadsheet Official)' },
                { value: 'ALL', label: '📚 Semua File RAB (Gabungan Versi)' },
                ...availableVersions.map(v => ({
                  value: String(v.versionNum),
                  label: `📊 File: ${v.label} (Versi ${v.versionNum})`
                }))
              ]}
              value={selectedVersion}
              onChange={setSelectedVersion}
              placeholder="Pilih File RAB..."
              className="flex-1"
            />
          </div>

          {/* Kategori Selector */}
          <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 rounded-xl px-2.5 py-1 border border-slate-200 dark:border-slate-700 text-xs font-semibold min-w-[210px]">
            <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <SearchableSelect
              options={[
                { value: 'ALL', label: 'Semua Kategori' },
                ...availableCategories.map(cat => ({ value: cat, label: toTitleCase(cat) }))
              ]}
              value={selectedCategory}
              onChange={setSelectedCategory}
              placeholder="Cari Kategori..."
              searchPlaceholder="Ketik kategori..."
              className="flex-1"
            />
          </div>

          {/* Sub-Pekerjaan Filter Selector */}
          <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 rounded-xl px-2.5 py-1 border border-slate-200 dark:border-slate-700 text-xs font-semibold min-w-[220px]">
            <FolderTree className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
            <SearchableSelect
              options={[
                { value: 'ALL', label: `Semua Sub-Pekerjaan (${availableSubCategories.length})` },
                ...availableSubCategories.map(sub => ({ value: sub, label: toTitleCase(sub) }))
              ]}
              value={selectedSubCategory}
              onChange={setSelectedSubCategory}
              placeholder="Cari Sub-Pekerjaan..."
              searchPlaceholder="Ketik sub-pekerjaan/lokasi..."
              className="flex-1"
            />
          </div>

          {/* Table View Mode Switcher */}
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
            <button
              onClick={() => setTableMode('SPREADSHEET')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 ${
                tableMode === 'SPREADSHEET'
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Table className="w-3.5 h-3.5" />
              Spreadsheet Official (18 Kolom)
            </button>
            <button
              onClick={() => setTableMode('SUMMARY')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 ${
                tableMode === 'SUMMARY'
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Tampilan Ringkas
            </button>
          </div>

        </div>

        <div className="w-full sm:w-64">
          <input
            type="text"
            placeholder="Cari item, sub-pekerjaan, kode..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
        </div>
      </div>

      {/* RAB Detailed Table Matching User Sequence */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              {/* Header Tier 1: Group Headers for Laypeople Clarity */}
              <tr className="bg-slate-200/80 dark:bg-slate-800/90 text-[11px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 border-b border-slate-300 dark:border-slate-700 whitespace-nowrap">
                <th colSpan={3} className="py-2 px-3 text-left border-r border-slate-300 dark:border-slate-700 bg-slate-200 dark:bg-slate-800">
                  📋 1. DETAIL ITEM & AREA PEKERJAAN
                </th>
                <th colSpan={6} className="py-2 px-3 text-center border-r border-slate-300 dark:border-slate-700 bg-amber-100/90 dark:bg-amber-950/70 text-amber-950 dark:text-amber-200">
                  🎯 2. TARGET SPESIFIKASI & ANGGARAN KONTRAK RAB
                </th>
                <th colSpan={1} className="py-2 px-2 text-center border-r border-slate-300 dark:border-slate-700 bg-amber-200/80 dark:bg-amber-900/80 text-amber-950 dark:text-amber-100">
                  ⚖️ 3. BOBOT TARGET
                </th>
                <th colSpan={1} className="py-2 px-3 text-center border-r border-slate-300 dark:border-slate-700 bg-emerald-100 dark:bg-emerald-950/80 text-emerald-950 dark:text-emerald-200">
                  🚜 4. REALISASI HARIAN (TANGGAL & QTY)
                </th>
                <th colSpan={1} className="py-2 px-2 text-center border-r border-slate-300 dark:border-slate-700 bg-blue-100 dark:bg-blue-950/80 text-blue-950 dark:text-blue-200">
                  📊 5. SISA BOBOT
                </th>
                <th colSpan={1} className="py-2 px-2 text-center bg-slate-200 dark:bg-slate-800">
                  ⚙️ 6. KELOLA
                </th>
              </tr>

              {/* Header Tier 2: Specific Columns with Subtitles */}
              <tr className="bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 text-[10px] font-extrabold uppercase tracking-wider border-b border-slate-200 dark:border-slate-700 whitespace-nowrap">
                <th className="py-2.5 px-2 w-10 text-center">No</th>
                <th className="py-2.5 px-2">Sub-Pekerjaan (Area)</th>
                <th className="py-2.5 px-3 min-w-[220px]">Uraian Detail Pekerjaan</th>
                <th className="py-2.5 px-2 text-right font-bold">Total Luas</th>
                <th className="py-2.5 px-2 text-center">Satuan</th>
                <th className="py-2.5 px-2 text-center">Qty</th>
                <th className="py-2.5 px-2 text-right font-bold" title="Volume = Luas × Qty">Total Volume</th>
                <th className="py-2.5 px-2 text-right font-bold">Harga Satuan (Rp)</th>
                <th className="py-2.5 px-3 text-right font-black text-amber-600 dark:text-amber-400" title="Total Harga = Volume × Harga Satuan">Total Harga (Rp)</th>
                <th className="py-2.5 px-2 text-center bg-amber-500/10 text-amber-700 dark:text-amber-300" title="Rumus: (Total Harga ÷ Total Nilai Kontrak) × 100%">
                  Bobot Target (%)
                </th>
                <th className="py-2.5 px-3 text-center bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" title="Input Qty harian bertanggal & hitung bobot otomatis">
                  Input Qty & Tanggal Harian
                </th>
                <th className="py-2.5 px-2 text-center bg-blue-500/10 text-blue-700 dark:text-blue-300" title="Rumus: Bobot Target - Bobot Harian Terlaksana">
                  Sisa Bobot (%)
                </th>
                <th className="py-2.5 px-2 text-center">Aksi Edit / Hapus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300">
              {filtered.map((item, index) => {
                const projBudget = projectReferenceBudget || 704238997.60;
                const hgSatuan = item.hargaSatuan || item.unitPrice || 0;
                const totHargaJasa = item.totalHargaJasa || item.totalPrice || ( (item.totalVolume || item.volume || 1) * hgSatuan );
                const totVol = item.totalVolume || item.volume || 1;
                const totalLuas = item.totalLuas ?? totVol;
                const qtyVal = item.qty ?? 1;

                // Bobot Pekerjaan Formula: (Total Harga Jasa / Total Nilai Kontrak Proyek) * 100
                const bobotPekerjaanPct = projBudget > 0 ? (totHargaJasa / projBudget) * 100 : 0;
                const bobotDisplay = item.bobot !== undefined ? (item.bobot * 100).toFixed(4) : bobotPekerjaanPct.toFixed(4);

                // Qty & Bobot Harian sum calculations
                const dailyLogs = getDailyLogsForItem(item);
                const sumQtyHarian = dailyLogs.length > 0
                  ? dailyLogs.reduce((acc, l) => acc + l.qtyHarian, 0)
                  : (item.volTerlaksana ?? Math.round(totVol * ((item.progressPercentage || 0) / 100) * 100) / 100);

                const sumBobotHarianPct = dailyLogs.length > 0
                  ? dailyLogs.reduce((acc, l) => acc + l.bobotHarian, 0)
                  : (projBudget > 0 ? ((sumQtyHarian * hgSatuan) / projBudget) * 100 : 0);

                // Sisa Bobot Formula: Bobot Pekerjaan - Sum(Bobot Harian yang sudah dikerjakan)
                const sisaBobotPct = Math.max(0, Number(bobotDisplay) - sumBobotHarianPct);

                return (
                  <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition whitespace-nowrap">
                    <td className="py-2.5 px-2 text-center font-mono text-slate-500 font-bold">
                      {item.itemCode || index + 1}
                    </td>

                    <td className="py-2.5 px-2">
                      <span className="px-2 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[10px] font-extrabold border border-indigo-200/50 dark:border-indigo-800/50">
                        {item.subCategory || 'LANTAI 1'}
                      </span>
                    </td>

                    <td className="py-2.5 px-3 whitespace-normal min-w-[220px]">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-slate-900 dark:text-white text-xs">
                          {item.itemName}
                        </span>
                        <button
                          onClick={() => handleOpenModal(item)}
                          title="Edit Uraian Pekerjaan Ini"
                          className="text-slate-400 hover:text-amber-500 p-0.5"
                        >
                          <Edit3 className="w-3 h-3" />
                        </button>
                      </div>
                      {item.notes && (
                        <div className="text-[10px] text-slate-400 italic line-clamp-1">
                          "{item.notes}"
                        </div>
                      )}
                    </td>

                    <td className="py-2.5 px-2 text-right font-mono font-bold text-slate-800 dark:text-slate-200">
                      {totalLuas.toLocaleString('id-ID')}
                    </td>

                    <td className="py-2.5 px-2 text-center text-slate-500 font-bold text-[11px]">
                      {item.unit}
                    </td>

                    <td className="py-2.5 px-2 text-center font-bold text-slate-800 dark:text-slate-200">
                      {qtyVal}
                    </td>

                    <td className="py-2.5 px-2 text-right font-bold text-slate-900 dark:text-white">
                      {totVol.toLocaleString('id-ID')}
                    </td>

                    <td className="py-2.5 px-2 text-right font-bold text-slate-800 dark:text-slate-200">
                      {formatIDR(hgSatuan)}
                    </td>

                    <td className="py-2.5 px-3 text-right font-black text-amber-600 dark:text-amber-400">
                      {formatIDR(totHargaJasa)}
                    </td>

                    <td className="py-2.5 px-2 text-center font-mono font-extrabold bg-amber-500/10 text-amber-700 dark:text-amber-300">
                      {bobotDisplay}%
                    </td>

                    {/* Catat Qty & Bobot Harian Cell with Visible Dates */}
                    <td className="py-2.5 px-3 text-center bg-emerald-500/5">
                      <div className="flex flex-col items-center gap-1 min-w-[170px]">
                        
                        {/* Render Date badges if daily logs exist */}
                        {dailyLogs.length > 0 ? (
                          <div className="flex flex-col gap-0.5 w-full items-center">
                            {dailyLogs.slice(0, 2).map((log) => (
                              <div key={log.id} className="inline-flex items-center gap-1 bg-emerald-100 dark:bg-emerald-950/80 text-emerald-900 dark:text-emerald-300 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border border-emerald-300/50 dark:border-emerald-800/50">
                                <span>📅 {log.date}</span>:
                                <strong className="text-emerald-700 dark:text-emerald-200">{log.qtyHarian} {item.unit}</strong>
                                <span className="text-amber-600 dark:text-amber-400">(+{log.bobotHarian.toFixed(3)}%)</span>
                              </div>
                            ))}
                            {dailyLogs.length > 2 && (
                              <span className="text-[9px] text-slate-400 font-bold">
                                +{dailyLogs.length - 2} entri tanggal lainnya
                              </span>
                            )}
                          </div>
                        ) : sumQtyHarian > 0 ? (
                          <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-300 font-bold">
                            Realisasi: {sumQtyHarian} {item.unit}
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-400 italic">
                            Belum ada entri harian
                          </span>
                        )}

                        <div className="flex items-center gap-1 mt-0.5">
                          <button
                            onClick={() => handleOpenDailyModal(item)}
                            className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold px-2 py-0.5 rounded-lg text-[10px] shadow-sm transition flex items-center gap-0.5"
                            title="Catat Qty & Bobot Harian Bertanggal"
                          >
                            <Clock className="w-3 h-3" />
                            + Catat Qty
                          </button>

                          {dailyLogs.length > 0 && (
                            <button
                              onClick={() => handleOpenDailyModal(item, dailyLogs[0])}
                              className="bg-blue-100 hover:bg-blue-200 dark:bg-blue-950 dark:hover:bg-blue-900 text-blue-700 dark:text-blue-300 font-bold px-2 py-0.5 rounded-lg text-[10px] transition flex items-center gap-0.5"
                              title="Edit atau Hapus Riwayat Log Harian"
                            >
                              <Edit3 className="w-3 h-3" />
                              Kelola ({dailyLogs.length})
                            </button>
                          )}
                        </div>

                        <div className="text-[10px] font-mono font-bold text-slate-600 dark:text-slate-400 mt-0.5">
                          Total Qty: <strong className="text-emerald-600">{sumQtyHarian}</strong> | Total Bobot: <strong className="text-amber-600">+{sumBobotHarianPct.toFixed(4)}%</strong>
                        </div>

                      </div>
                    </td>

                    <td className="py-2.5 px-2 text-center font-mono font-bold bg-blue-500/10 text-blue-700 dark:text-blue-300">
                      {sisaBobotPct.toFixed(4)}%
                    </td>

                    <td className="py-2.5 px-2 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => handleOpenModal(item)}
                          title="Edit Item RAB Ini"
                          className="px-2 py-1 bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 hover:bg-blue-100 rounded-lg transition text-[11px] font-bold flex items-center gap-1"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        <button
                          onClick={() => onRequestDeleteRabItem(item)}
                          title="Hapus Item RAB Ini"
                          className="p-1 bg-rose-50 dark:bg-rose-950 text-rose-600 dark:text-rose-400 hover:bg-rose-100 rounded-lg transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {filtered.length === 0 && (
                <tr>
                  <td colSpan={13} className="py-12 text-center text-slate-400 font-semibold">
                    Tidak ada item RAB yang cocok dengan filter atau pencarian Anda.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL: Import Excel RAB (With Versioning & Sub-Pekerjaan Support) */}
      {isImportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-4xl overflow-hidden my-8">
            <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between border-b border-slate-800">
              <h3 className="font-extrabold text-lg flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
                Import File Excel RAB (Format Hirarki PDF)
              </h3>
              <button 
                onClick={() => setIsImportModalOpen(false)}
                className="text-slate-400 hover:text-white font-bold text-xl px-2"
              >
                &times;
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
              
              {/* Target Project and Version Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 dark:bg-slate-800/80 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Pilih Proyek Kosan *
                  </label>
                  <select
                    value={importTargetProjectId}
                    onChange={(e) => {
                      setImportTargetProjectId(e.target.value);
                      const maxV = getMaxVersionForProject(e.target.value);
                      setCustomVersionLabel(`RAB v${maxV + 1} (Revisi ${new Date().toLocaleDateString('id-ID')})`);
                    }}
                    className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white font-bold outline-none"
                  >
                    {projects.map(p => (
                      <option key={p.id} value={p.id}>{p.code} - {p.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Label / Judul Versi RAB Baru *
                  </label>
                  <input
                    type="text"
                    value={customVersionLabel}
                    onChange={(e) => setCustomVersionLabel(e.target.value)}
                    placeholder="misal: RAB v2 (Revisi Struktur PDF)"
                    className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white font-bold text-amber-600 dark:text-amber-400 outline-none"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Otomatis membuat versi baru <strong className="text-emerald-600">v{getMaxVersionForProject(importTargetProjectId) + 1}</strong> tanpa menghapus versi sebelumnya.
                  </p>
                </div>
              </div>

              {/* Upload Dropzone */}
              <div className="border-2 border-dashed border-emerald-500/40 hover:border-emerald-500 bg-emerald-50/20 dark:bg-emerald-950/20 p-6 rounded-2xl text-center space-y-3 transition">
                <FileSpreadsheet className="w-10 h-10 text-emerald-500 mx-auto" />
                <div>
                  <label className="cursor-pointer bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold px-5 py-2.5 rounded-xl inline-flex items-center gap-2 shadow-lg shadow-emerald-600/20 text-sm transition">
                    <Upload className="w-4 h-4" />
                    Pilih File Excel (.xlsx, .xls, .csv)
                    <input 
                      type="file" 
                      accept=".xlsx, .xls, .csv" 
                      onChange={handleExcelFileChange} 
                      className="hidden" 
                    />
                  </label>
                  {fileName && (
                    <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 mt-2 flex items-center justify-center gap-1">
                      <Check className="w-4 h-4" /> File terpilih: {fileName}
                    </p>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
                  <span>Kolom otomatis dibaca: Kategori Pekerjaan, Sub-Pekerjaan, Uraian Detail, Satuan, Volume RAB, Harga Satuan, Vol. Terlaksana</span>
                  <button 
                    type="button"
                    onClick={handleDownloadSampleTemplate}
                    className="text-emerald-600 dark:text-emerald-400 hover:underline font-bold flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" /> Download Template Format Excel
                  </button>
                </div>
              </div>

              {/* Preview Table if items parsed */}
              {importPreviewList.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      Pratinjau {importPreviewList.length} Item Pekerjaan Terbaca
                    </h4>
                    <span className="text-xs font-extrabold text-amber-600 dark:text-amber-400">
                      Total Anggaran: {formatIDR(importPreviewList.reduce((acc, i) => acc + (i.totalPrice || 0), 0))}
                    </span>
                  </div>

                  <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto max-h-56">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-100 dark:bg-slate-800 sticky top-0 font-extrabold text-slate-700 dark:text-slate-300">
                        <tr>
                          <th className="p-2">No</th>
                          <th className="p-2">Kategori</th>
                          <th className="p-2">Sub-Pekerjaan</th>
                          <th className="p-2">Uraian Detail</th>
                          <th className="p-2 text-right">Vol RAB</th>
                          <th className="p-2 text-right">Harga Satuan (Rp)</th>
                          <th className="p-2 text-right">Total (Rp)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
                        {importPreviewList.map((item, idx) => (
                          <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                            <td className="p-2 font-mono text-[11px] text-amber-600">{item.itemCode || idx + 1}</td>
                            <td className="p-2 text-[11px]">{item.category}</td>
                            <td className="p-2 font-semibold text-indigo-600">{item.subCategory}</td>
                            <td className="p-2 font-bold max-w-xs truncate">{item.itemName}</td>
                            <td className="p-2 text-right font-semibold">{item.volume} {item.unit}</td>
                            <td className="p-2 text-right">{formatIDR(item.unitPrice || 0)}</td>
                            <td className="p-2 text-right font-bold text-emerald-600">{formatIDR(item.totalPrice || 0)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsImportModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={importPreviewList.length === 0}
                  onClick={handleSaveImportedRabVersion}
                  className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-extrabold px-6 py-2 rounded-xl shadow-lg shadow-emerald-600/20 transition text-sm flex items-center gap-2"
                >
                  <Check className="w-4 h-4" />
                  Simpan Versi RAB Baru ({importPreviewList.length} Item)
                </button>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* MODAL: Add / Edit Single RAB Item */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl overflow-hidden my-8">
            <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between border-b border-slate-800">
              <h3 className="font-extrabold text-lg flex items-center gap-2">
                <Calculator className="w-5 h-5 text-amber-400" />
                {editingItem ? 'Edit Item RAB Kosan' : 'Tambah Item RAB Baru'}
              </h3>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-white font-bold text-xl px-2"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Kategori Pekerjaan *
                  </label>
                  <SearchableSelect
                    options={availableCategories.map(cat => ({ value: cat, label: toTitleCase(cat) }))}
                    value={formData.category || 'RAB JASA'}
                    onChange={val => setFormData({ ...formData, category: val })}
                    placeholder="-- Pilih Kategori --"
                    searchPlaceholder="Ketik kategori..."
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Sub-Pekerjaan / Area Lokasi * ({availableSubCategories.length} Area)
                  </label>
                  <SearchableSelect
                    options={availableSubCategories.map(sub => ({ value: sub, label: toTitleCase(sub) }))}
                    value={formData.subCategory || ''}
                    onChange={val => setFormData({ ...formData, subCategory: val, roomScope: val })}
                    placeholder="-- Pilih Area Lokasi --"
                    searchPlaceholder="Ketik lokasi/area..."
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Uraian Detail / Nama Item Pekerjaan * ({allProjectItemNames.length} Master Item)
                </label>
                <div className="space-y-2">
                  <SearchableSelect
                    options={allProjectItemNames.map(item => ({
                      value: item,
                      label: toTitleCase(item)
                    }))}
                    value={allProjectItemNames.includes(formData.itemName || '') ? (formData.itemName || '') : ''}
                    onChange={selectedName => {
                      if (!selectedName) return;
                      const matched = rabItems.find(r => r.itemName === selectedName);
                      setFormData(prev => ({
                        ...prev,
                        itemName: selectedName,
                        unit: matched?.unit || prev.unit || 'M2',
                        unitPrice: matched?.unitPrice || matched?.hargaSatuan || prev.unitPrice || 0
                      }));
                    }}
                    placeholder={`-- Cari dari ${allProjectItemNames.length} Master Item RAB --`}
                    searchPlaceholder="Ketik item pekerjaan..."
                  />

                  <input
                    type="text"
                    required
                    value={formData.itemName || ''}
                    onChange={e => setFormData({ ...formData, itemName: e.target.value })}
                    placeholder="Atau ketik/edit nama item pekerjaan secara manual..."
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white font-bold focus:ring-2 focus:ring-amber-500 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Volume RAB *
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    value={formData.volume === undefined || formData.volume === 0 ? '' : formData.volume}
                    onChange={e => {
                      const raw = e.target.value.replace(',', '.');
                      const num = raw === '' ? 0 : parseFloat(raw) || 0;
                      handleVolumeOrPriceChange(num, Number(formData.unitPrice || 0));
                    }}
                    placeholder="ketik angka..."
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white font-bold focus:ring-2 focus:ring-amber-500 outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Satuan *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.unit || 'm2'}
                    onChange={e => setFormData({ ...formData, unit: e.target.value })}
                    placeholder="m2, meter, ls, unit, titik, btg..."
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white font-semibold focus:ring-2 focus:ring-amber-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Harga Satuan (Rp) *
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={formData.unitPrice === undefined || formData.unitPrice === 0 ? '' : formData.unitPrice}
                    onChange={e => {
                      const raw = e.target.value.replace(/[^0-9]/g, '');
                      const num = raw === '' ? 0 : parseFloat(raw) || 0;
                      handleVolumeOrPriceChange(Number(formData.volume || 0), num);
                    }}
                    placeholder="ketik harga..."
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white font-bold focus:ring-2 focus:ring-amber-500 outline-none text-blue-600 dark:text-blue-400 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                </div>
              </div>

              {/* Calculated Total Box */}
              <div className="bg-amber-50 dark:bg-amber-950/40 p-3 rounded-xl border border-amber-200 dark:border-amber-800 flex items-center justify-between">
                <span className="text-xs font-bold text-amber-800 dark:text-amber-300">
                  Jumlah / Total Harga Item Ini:
                </span>
                <span className="text-lg font-extrabold text-slate-900 dark:text-white">
                  {formatIDR(Number(formData.volume || 0) * Number(formData.unitPrice || 0))}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Vol. Terlaksana
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={formData.volTerlaksana === undefined || formData.volTerlaksana === 0 ? '' : formData.volTerlaksana}
                    onChange={e => {
                      const raw = e.target.value.replace(',', '.');
                      const num = raw === '' ? 0 : parseFloat(raw) || 0;
                      handleVolTerlaksanaChange(num);
                    }}
                    placeholder="ketik angka..."
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white font-bold text-emerald-600 focus:ring-2 focus:ring-amber-500 outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Progres Fisik (%)
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={formData.progressPercentage === undefined || formData.progressPercentage === 0 ? '' : formData.progressPercentage}
                    onChange={e => {
                      const raw = e.target.value.replace(',', '.');
                      const num = raw === '' ? 0 : parseFloat(raw) || 0;
                      handleProgressChange(num);
                    }}
                    placeholder="ketik angka (0-100)..."
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white font-bold text-amber-600 focus:ring-2 focus:ring-amber-500 outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Status Pekerjaan
                  </label>
                  <select
                    value={formData.status || 'Belum Dimulai'}
                    onChange={e => setFormData({ ...formData, status: e.target.value as RabStatus })}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white font-semibold focus:ring-2 focus:ring-amber-500 outline-none"
                  >
                    <option value="Belum Dimulai">Belum Dimulai</option>
                    <option value="Dalam Pengerjaan">Dalam Pengerjaan</option>
                    <option value="Selesai">Selesai</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Catatan Pengawas / Vendor (opsional)
                </label>
                <input
                  type="text"
                  value={formData.notes || ''}
                  onChange={e => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="catatan progres atau spesifikasi material..."
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                {editingItem ? (
                  <button
                    type="button"
                    onClick={() => onRequestDeleteRabItem(editingItem)}
                    className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/50 dark:hover:bg-rose-900/80 text-rose-600 dark:text-rose-400 rounded-xl text-xs font-bold transition flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Hapus Item Ini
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
                    className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-6 py-2 rounded-xl shadow-lg shadow-amber-500/20 transition text-sm"
                  >
                    {editingItem ? 'Simpan Item RAB' : 'Tambah Item RAB'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Input Qty Harian & Hitung Bobot Harian */}
      {dailyModalItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-lg overflow-hidden my-8">
            <div className="bg-amber-500 text-slate-950 px-6 py-4 flex items-center justify-between font-black">
              <h3 className="text-base flex items-center gap-2">
                <Clock className="w-5 h-5" />
                Catat Qty & Bobot Harian Pekerjaan
              </h3>
              <button 
                onClick={() => setDailyModalItem(null)}
                className="hover:opacity-75 font-bold text-xl px-2"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleSaveDailyLog} className="p-6 space-y-4">
              <div className="bg-slate-50 dark:bg-slate-800 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                    {dailyModalItem.subCategory || 'LANTAI 1'}
                  </span>
                  {editingLogId && (
                    <span className="text-[10px] bg-blue-100 text-blue-800 dark:bg-blue-900/60 dark:text-blue-300 font-extrabold px-2 py-0.5 rounded-md flex items-center gap-1">
                      <Edit3 className="w-3 h-3" /> Mode Edit Log
                    </span>
                  )}
                </div>
                <div className="font-extrabold text-slate-900 dark:text-white text-sm mt-0.5">
                  {dailyModalItem.itemName}
                </div>
                <div className="grid grid-cols-2 gap-2 mt-2.5 text-xs text-slate-600 dark:text-slate-400">
                  <div>Volume RAB: <strong className="text-slate-900 dark:text-white">{(dailyModalItem.totalVolume || dailyModalItem.volume)} {dailyModalItem.unit}</strong></div>
                  <div>Harga Satuan: <strong className="text-slate-900 dark:text-white">{formatIDR(dailyModalItem.hargaSatuan || dailyModalItem.unitPrice)}</strong></div>
                  <div>Total Harga Jasa: <strong className="text-amber-600 dark:text-amber-400">{formatIDR(dailyModalItem.totalHargaJasa || dailyModalItem.totalPrice)}</strong></div>
                  <div>Bobot Pekerjaan: <strong className="text-amber-600 dark:text-amber-400 font-mono">{(((dailyModalItem.totalHargaJasa || dailyModalItem.totalPrice) / (projectReferenceBudget || 704238997.60)) * 100).toFixed(4)}%</strong></div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Tanggal Laporan *
                  </label>
                  <input
                    type="date"
                    required
                    value={dailyLogDate}
                    onChange={(e) => setDailyLogDate(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white font-bold outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Qty Harian ({dailyModalItem.unit}) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={dailyLogQty || ''}
                    onChange={(e) => setDailyLogQty(Number(e.target.value))}
                    placeholder="misal: 5"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white font-bold text-amber-600 focus:ring-2 focus:ring-amber-500 outline-none"
                  />
                </div>
              </div>

              {/* Dynamic Bobot Harian Calculation Box */}
              {dailyLogQty > 0 && (
                <div className="bg-amber-500/10 border border-amber-500/30 p-3 rounded-xl space-y-1">
                  <div className="flex justify-between items-center text-xs text-amber-900 dark:text-amber-200 font-bold">
                    <span>Hasil Bobot Harian (Rumus):</span>
                    <span className="font-mono text-sm text-amber-600 dark:text-amber-400 font-black">
                      +{(((dailyLogQty * (dailyModalItem.hargaSatuan || dailyModalItem.unitPrice)) / (projectReferenceBudget || 704238997.60)) * 100).toFixed(4)}%
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-500">
                    Formula: (Qty Harian ({dailyLogQty}) × Harga Satuan ({formatIDR(dailyModalItem.hargaSatuan || dailyModalItem.unitPrice)})) ÷ Total Nilai Kontrak Proyek ({formatIDR(projectReferenceBudget || 704238997.60)})
                  </p>
                  <div className="pt-1.5 border-t border-amber-500/20 flex justify-between text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    <span>Progres Qty Terakumulasi:</span>
                    <span>
                      {((dailyModalItem.volTerlaksana || 0) + (editingLogId ? 0 : dailyLogQty)).toFixed(2)} / {(dailyModalItem.totalVolume || dailyModalItem.volume)} {dailyModalItem.unit}
                    </span>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Catatan Harian Supervisor (opsional)
                </label>
                <input
                  type="text"
                  value={dailyLogNotes}
                  onChange={(e) => setDailyLogNotes(e.target.value)}
                  placeholder="misal: Selesai di area kamar 101"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white outline-none"
                />
              </div>

              {/* History Logs for this item */}
              {(() => {
                const activeModalLogs = getDailyLogsForItem(dailyModalItem);
                if (activeModalLogs.length === 0) return null;
                return (
                  <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        Riwayat Log Harian ({activeModalLogs.length} Entri):
                      </span>
                      {editingLogId && (
                        <button
                          type="button"
                          onClick={handleResetDailyLogForm}
                          className="text-[10px] font-bold text-amber-600 dark:text-amber-400 hover:underline"
                        >
                          + Tambah Entri Baru
                        </button>
                      )}
                    </div>
                    <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                      {activeModalLogs.map((log) => (
                      <div 
                        key={log.id} 
                        className={`p-2.5 rounded-xl border text-[11px] flex items-center justify-between gap-2 transition ${
                          editingLogId === log.id 
                            ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-400' 
                            : 'bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-mono font-bold text-[10px]">
                              📅 {log.date}
                            </span>
                            <span className="font-extrabold text-slate-900 dark:text-white">
                              {log.qtyHarian} {dailyModalItem.unit}
                            </span>
                            <span className="font-mono text-amber-600 dark:text-amber-400 font-bold">
                              (+{log.bobotHarian.toFixed(4)}%)
                            </span>
                          </div>
                          {log.notes && (
                            <span className="text-slate-500 italic block text-[10px]">
                              "{log.notes}"
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleStartEditDailyLog(log)}
                            className="px-2 py-1 bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 hover:bg-blue-100 rounded-lg font-bold text-[10px] flex items-center gap-0.5"
                            title="Edit log harian ini"
                          >
                            <Edit3 className="w-3 h-3" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteDailyLog(dailyModalItem, log.id)}
                            className="p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg transition"
                            title="Hapus log harian ini"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDailyModalItem(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold px-5 py-2 rounded-xl text-xs shadow-md shadow-amber-500/20"
                >
                  Simpan Qty & Bobot Harian
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Hapus Pilihan File RAB Import */}
      {isDeleteModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150">
            
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 bg-rose-500/10 rounded-2xl text-rose-500">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Hapus Pilihan File RAB Import
                  </h3>
                  <p className="text-xs text-slate-500">
                    Pilih file RAB mana yang ingin Anda hapus dari website tanpa mempengaruhi data proyek lainnya.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsDeleteModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-lg font-bold p-1"
              >
                &times;
              </button>
            </div>

            <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
              {availableVersions.length === 0 ? (
                <div className="text-center py-8 text-slate-500 text-sm">
                  Belum ada file RAB di database.
                </div>
              ) : (
                availableVersions.map(({ versionNum, label }) => {
                  const versionItems = targetProjectItems.filter(r => (r.version || 1) === versionNum);
                  const count = versionItems.length;
                  const totalVal = versionItems.reduce((acc, r) => acc + (r.totalPrice || 0), 0);
                  const isMainVersion = versionNum === 1;

                  return (
                    <div
                      key={versionNum}
                      className="p-4 rounded-2xl border transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/80 hover:border-rose-300 dark:hover:border-rose-800"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold ${
                            isMainVersion 
                              ? 'bg-amber-500 text-slate-950' 
                              : 'bg-indigo-600 text-white'
                          }`}>
                            Versi {versionNum}
                          </span>
                          <h4 className="font-extrabold text-sm text-slate-900 dark:text-white">
                            {label || (isMainVersion ? 'File RAB Spreadsheet Official (v1)' : `RAB Import v${versionNum}`)}
                          </h4>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 font-medium">
                          <span>📦 {count} Item Pekerjaan</span>
                          <span>•</span>
                          <span className="font-bold text-slate-700 dark:text-slate-300">💰 {formatIDR(totalVal)}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-2 sm:pt-0">
                        <button
                          type="button"
                          onClick={() => handleDeleteVersionConfirm(versionNum, label || `Versi ${versionNum}`)}
                          className="bg-rose-600 hover:bg-rose-500 text-white font-extrabold px-3.5 py-1.5 rounded-xl text-xs transition flex items-center gap-1.5 shadow-md shadow-rose-600/20 whitespace-nowrap"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Hapus Permanen Versi Ini
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Bottom Actions */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                {onDeleteAllImportedRab && availableVersions.some(v => v.versionNum > 1) && (
                  <button
                    type="button"
                    onClick={handleDeleteAllImportedConfirm}
                    className="bg-rose-600/10 hover:bg-rose-600/20 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/60 font-bold px-3.5 py-2 rounded-xl text-xs transition flex items-center justify-center gap-1.5"
                  >
                    <Trash2 className="w-4 h-4 text-rose-500" />
                    Hapus Semua Import (&gt; v1)
                  </button>
                )}
                {onResetSpreadsheetData && (
                  <button
                    type="button"
                    onClick={() => {
                      if (onResetSpreadsheetData) {
                        onResetSpreadsheetData();
                        setIsDeleteModalOpen(false);
                      }
                    }}
                    className="bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-400 border border-amber-300 dark:border-amber-900/60 font-bold px-3.5 py-2 rounded-xl text-xs transition flex items-center justify-center gap-1.5"
                  >
                    🔄 Reset / Load 466 Item Spreadsheet Official
                  </button>
                )}
              </div>
              <div className="flex items-center justify-end gap-2 w-full sm:w-auto ml-auto">
                <button
                  type="button"
                  onClick={() => setIsDeleteModalOpen(false)}
                  className="w-full sm:w-auto px-5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  Tutup Modal
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* Delete Confirmation Warning Modal for RAB Item */}
      {confirmDeleteRabItem && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-fade-in p-6 space-y-4">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-500">
              <div className="p-3 bg-rose-100 dark:bg-rose-950/80 rounded-2xl">
                <AlertCircle className="w-6 h-6 text-rose-600 dark:text-rose-400" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Konfirmasi Hapus Item RAB Kosan
                </h3>
                <p className="text-xs text-rose-600 dark:text-rose-400 font-semibold">
                  Peringatan Penghapusan Item RAB
                </p>
              </div>
            </div>

            <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-3.5 border border-slate-200 dark:border-slate-700/60 text-xs space-y-2">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Nama Pekerjaan:</span>
                <span className="font-bold text-slate-900 dark:text-white text-right">
                  {confirmDeleteRabItem.itemName}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Kategori:</span>
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {confirmDeleteRabItem.category} &rsaquo; {confirmDeleteRabItem.subCategory}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Total Harga:</span>
                <span className="font-extrabold text-blue-600 dark:text-blue-400">
                  {formatIDR(confirmDeleteRabItem.totalPrice)}
                </span>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Apakah Anda yakin ingin menghapus item RAB ini? Item yang dihapus <strong className="text-rose-600 dark:text-rose-400">akan hilang dari rekapitulasi perhitungan anggaran</strong>. Tindakan ini tidak dapat dibatalkan.
            </p>

            <div className="pt-2 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteRabItem(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteRabItem}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-500 text-white font-extrabold rounded-xl text-xs shadow-lg shadow-rose-600/20 transition flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Ya, Hapus Item
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
