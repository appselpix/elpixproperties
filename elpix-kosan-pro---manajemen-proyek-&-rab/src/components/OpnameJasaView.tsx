import React, { useState, useMemo } from 'react';
import { SearchableSelect } from './SearchableSelect';
import { 
  Receipt, 
  Plus, 
  Edit3, 
  Trash2, 
  CheckCircle2, 
  AlertCircle, 
  DollarSign, 
  TrendingUp, 
  FileCheck, 
  ShieldCheck, 
  Calendar,
  Lock,
  Loader2
} from 'lucide-react';
import { OpnameJasaRecord, KosanProject, UserProfile, RabItem } from '../types';
import { formatIDR, toTitleCase } from '../utils/format';
import { DEFAULT_CATEGORIES, MASTER_LOCATIONS, ALL_MASTER_ITEMS, MASTER_ITEM_SUGGESTIONS } from '../data/masterRabData';

interface OpnameJasaViewProps {
  opnameRecords: OpnameJasaRecord[];
  projects: KosanProject[];
  selectedProjectId: string;
  setSelectedProjectId: (id: string) => void;
  currentUser?: UserProfile | null;
  rabItems?: RabItem[];
  onAddOpnameRecord: (record: OpnameJasaRecord) => void;
  onUpdateOpnameRecord: (record: OpnameJasaRecord) => void;
  onDeleteOpnameRecord: (id: string) => void;
}

export const OpnameJasaView: React.FC<OpnameJasaViewProps> = ({
  opnameRecords,
  projects,
  selectedProjectId,
  setSelectedProjectId,
  currentUser,
  rabItems = [],
  onAddOpnameRecord,
  onUpdateOpnameRecord,
  onDeleteOpnameRecord
}) => {
  const canEdit = currentUser?.role === 'Administrator' || currentUser?.role === 'Supervisor';
  
  const filteredRecords = opnameRecords.filter(r => 
    selectedProjectId === 'ALL' || r.projectId === selectedProjectId
  );

  const activeProject = projects.find(p => p.id === selectedProjectId) || projects[0];

  // Dynamically extract categories, sub-categories, and master item names from rabItems
  const availableCategories = useMemo(() => {
    const cats = new Set<string>();
    // Standard RAB Categories
    DEFAULT_CATEGORIES.forEach(c => cats.add(toTitleCase(c)));
    cats.add(toTitleCase('RAB JASA'));
    // Dynamic categories from existing RAB items
    rabItems.forEach(i => {
      if (i.category && i.category.trim()) {
        cats.add(toTitleCase(i.category.trim()));
      }
    });
    // Dynamic categories from existing Opname records
    opnameRecords.forEach(r => {
      if (r.category && r.category.trim()) {
        cats.add(toTitleCase(r.category.trim()));
      }
    });
    return Array.from(cats);
  }, [rabItems, opnameRecords]);

  const availableSubCategories = useMemo(() => {
    const subs = new Set<string>();
    // Standard RAB Master Locations / Sub-categories
    MASTER_LOCATIONS.forEach(loc => subs.add(toTitleCase(loc)));
    rabItems.forEach(i => {
      const subName = i.subCategory || i.roomScope;
      if (subName && subName.trim()) {
        subs.add(toTitleCase(subName.trim()));
      }
    });
    opnameRecords.forEach(r => {
      if (r.subCategory && r.subCategory.trim()) {
        subs.add(toTitleCase(r.subCategory.trim()));
      }
    });
    return Array.from(subs).sort((a, b) => a.localeCompare(b, 'id'));
  }, [rabItems, opnameRecords]);

  const allProjectItemNames = useMemo(() => {
    const itemSet = new Set<string>();
    // Standard RAB Master Item suggestions
    ALL_MASTER_ITEMS.forEach(i => itemSet.add(toTitleCase(i)));
    rabItems.forEach(i => {
      if (i.itemName && i.itemName.trim()) {
        itemSet.add(toTitleCase(i.itemName.trim()));
      }
    });
    opnameRecords.forEach(r => {
      if (r.itemName && r.itemName.trim()) {
        itemSet.add(toTitleCase(r.itemName.trim()));
      }
    });
    return Array.from(itemSet).sort((a, b) => a.localeCompare(b, 'id'));
  }, [rabItems, opnameRecords]);

  // Calculations from sheet 'opname jasa'
  const totalNilaiKeseluruhan = filteredRecords.length > 0 
    ? filteredRecords[filteredRecords.length - 1].nilaiKeseluruhan 
    : (activeProject?.totalBudget || 704238997.60);

  const totalHasilOpname = filteredRecords.reduce((acc, r) => acc + (r.hasilOpname || 0), 0);
  const totalRetensi = totalHasilOpname * 0.10; // 10%
  const totalBolehDibayarkan = totalHasilOpname - totalRetensi;
  const totalSudahDibayarkan = filteredRecords.reduce((acc, r) => acc + (r.buktiTransfer || 0), 0);
  const selisihPembayaran = totalBolehDibayarkan - totalSudahDibayarkan;

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<OpnameJasaRecord | null>(null);
  const [confirmDeleteRecord, setConfirmDeleteRecord] = useState<OpnameJasaRecord | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Separate string inputs for numbers so typing doesn't start with 0 or force a 0 prefix
  const [numberInputs, setNumberInputs] = useState<{
    persentaseOpname: string;
    nilaiKeseluruhan: string;
    dpPayment: string;
    buktiTransfer: string;
  }>({
    persentaseOpname: '0.04',
    nilaiKeseluruhan: String(totalNilaiKeseluruhan),
    dpPayment: '',
    buktiTransfer: ''
  });

  const [formData, setFormData] = useState<Partial<OpnameJasaRecord>>({
    projectId: selectedProjectId === 'ALL' ? (projects[0]?.id || 'proj-mangga-besar') : selectedProjectId,
    tanggal: new Date().toISOString().split('T')[0],
    category: availableCategories[0] || 'RAB JASA',
    subCategory: availableSubCategories[0] || '',
    itemName: allProjectItemNames[0] || '',
    persentaseOpname: 0.04,
    nilaiKeseluruhan: totalNilaiKeseluruhan,
    retensiPercentage: 0.10,
    dpPayment: 0,
    buktiTransfer: 0,
    keterangan: ''
  });

  const categorySuggestions = useMemo(() => {
    if (!formData.category) return [];
    const matchedKey = Object.keys(MASTER_ITEM_SUGGESTIONS).find(
      k => k.toLowerCase() === formData.category?.toLowerCase() || toTitleCase(k) === toTitleCase(formData.category || '')
    );
    return matchedKey ? MASTER_ITEM_SUGGESTIONS[matchedKey] : [];
  }, [formData.category]);

  const handleOpenModal = (record?: OpnameJasaRecord) => {
    if (!canEdit) {
      alert("🔒 Akses Ditolak: Anda masuk sebagai Viewer (Read-Only). Hanya Administrator dan Supervisor yang berhak mengelola Opname Jasa.");
      return;
    }
    const defaultCat = availableCategories[0] || 'RAB JASA';
    const defaultSub = availableSubCategories[0] || '';
    const defaultItem = allProjectItemNames[0] || '';

    if (record) {
      setEditingRecord(record);
      setFormData({ 
        ...record,
        category: record.category ? toTitleCase(record.category) : defaultCat,
        subCategory: record.subCategory ? toTitleCase(record.subCategory) : defaultSub,
        itemName: record.itemName ? toTitleCase(record.itemName) : defaultItem,
      });
      setNumberInputs({
        persentaseOpname: record.persentaseOpname !== undefined ? String(record.persentaseOpname) : '',
        nilaiKeseluruhan: record.nilaiKeseluruhan ? String(record.nilaiKeseluruhan) : String(totalNilaiKeseluruhan),
        dpPayment: record.dpPayment ? String(record.dpPayment) : '',
        buktiTransfer: record.buktiTransfer ? String(record.buktiTransfer) : ''
      });
    } else {
      setEditingRecord(null);
      setFormData({
        id: `opname-${Date.now()}`,
        projectId: selectedProjectId === 'ALL' ? (projects[0]?.id || 'proj-mangga-besar') : selectedProjectId,
        tanggal: new Date().toISOString().split('T')[0],
        category: defaultCat,
        subCategory: defaultSub,
        itemName: defaultItem,
        persentaseOpname: 0.04,
        nilaiKeseluruhan: totalNilaiKeseluruhan,
        retensiPercentage: 0.10,
        dpPayment: 0,
        buktiTransfer: 0,
        keterangan: ''
      });
      setNumberInputs({
        persentaseOpname: '0.04',
        nilaiKeseluruhan: String(totalNilaiKeseluruhan),
        dpPayment: '',
        buktiTransfer: ''
      });
    }
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || isSubmitting) return;

    setIsSubmitting(true);

    try {
      const parseNum = (str: string, fallback = 0) => {
        if (!str || str.trim() === '') return fallback;
        const parsed = parseFloat(str.replace(',', '.'));
        return isNaN(parsed) ? fallback : parsed;
      };

      const nilaiKes = parseNum(numberInputs.nilaiKeseluruhan, totalNilaiKeseluruhan);
      const pct = parseNum(numberInputs.persentaseOpname, 0);
      const hasilOp = nilaiKes * pct;
      const retPct = Number(formData.retensiPercentage || 0.10);
      const nilRet = hasilOp * retPct;
      const dp = parseNum(numberInputs.dpPayment, 0);
      const ygPerlu = hasilOp > 0 ? (hasilOp - nilRet - dp) : dp;
      const tf = parseNum(numberInputs.buktiTransfer, ygPerlu);
      const sisa = nilRet;

      const recordToSave: OpnameJasaRecord = {
        id: formData.id || `opname-${Date.now()}`,
        projectId: formData.projectId || selectedProjectId,
        tanggal: formData.tanggal || new Date().toISOString().split('T')[0],
        category: formData.category || availableCategories[0] || 'RAB JASA',
        subCategory: formData.subCategory || availableSubCategories[0] || '',
        itemName: formData.itemName || allProjectItemNames[0] || '',
        persentaseOpname: pct,
        nilaiKeseluruhan: nilaiKes,
        hasilOpname: hasilOp,
        retensiPercentage: retPct,
        nilaiRetensi: nilRet,
        dpPayment: dp,
        ygPerluDibayar: ygPerlu,
        buktiTransfer: tf,
        sisaPembayaran: sisa,
        keterangan: formData.keterangan || '',
        createdAt: new Date().toISOString()
      };

      if (editingRecord) {
        await onUpdateOpnameRecord(recordToSave);
      } else {
        await onAddOpnameRecord(recordToSave);
      }
      setIsModalOpen(false);
    } catch (err) {
      console.error("Gagal menyimpan opname:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const onRequestDelete = (record: OpnameJasaRecord) => {
    if (!canEdit) {
      alert("🔒 Akses Ditolak: Role Viewer dilarang menghapus riwayat opname.");
      return;
    }
    setConfirmDeleteRecord(record);
  };

  const handleConfirmDelete = () => {
    if (!confirmDeleteRecord) return;
    onDeleteOpnameRecord(confirmDeleteRecord.id);
    setConfirmDeleteRecord(null);
    if (editingRecord?.id === confirmDeleteRecord.id) {
      setIsModalOpen(false);
      setEditingRecord(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Receipt className="w-6 h-6 text-amber-500" />
            Fitur Opname Jasa & Penahanan Retensi (10%)
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Penghitungan hasil opname progres jasa, potongan retensi 10%, persetujuan pembayaran termin, dan histori bukti transfer.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 rounded-xl px-2.5 py-1 border border-slate-200 dark:border-slate-700 text-xs font-semibold min-w-[210px]">
            <span className="text-slate-500 shrink-0">Proyek:</span>
            <SearchableSelect
              options={[
                { value: 'ALL', label: 'Semua Proyek Kosan' },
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
            onClick={() => handleOpenModal()}
            className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-4 py-2.5 rounded-xl shadow-lg shadow-amber-500/20 transition flex items-center gap-2 text-sm whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            + Tambah Opname Jasa
          </button>
        </div>
      </div>

      {/* Summary KPI Cards from Spreadsheet Formulas */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Nilai RAB Jasa */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block">Total RAB Keseluruhan Jasa</span>
          <h3 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
            {formatIDR(totalNilaiKeseluruhan)}
          </h3>
          <p className="text-xs text-slate-500 mt-1">Acuan nilai pengerjaan jasa proyek</p>
        </div>

        {/* Nilai Progres Opname Selesai */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block">Hasil Opname Progres</span>
          <h3 className="text-2xl font-black text-amber-500 mt-1">
            {formatIDR(totalHasilOpname)}
          </h3>
          <p className="text-xs text-amber-600 dark:text-amber-400 font-semibold mt-1">
            {totalNilaiKeseluruhan > 0 ? ((totalHasilOpname / totalNilaiKeseluruhan) * 100).toFixed(3) : 0}% Progres Fisik Opname
          </p>
        </div>

        {/* Retensi Ditahan (10%) */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block">Retensi Ditahan (10%)</span>
          <h3 className="text-2xl font-black text-rose-500 mt-1">
            {formatIDR(totalRetensi)}
          </h3>
          <p className="text-xs text-slate-500 mt-1">Garansi pengerjaan 10% yang ditahan</p>
        </div>

        {/* Boleh Dibayarkan vs Bukti Transfer */}
        <div className="bg-gradient-to-br from-emerald-500/10 via-emerald-500/5 to-transparent bg-white dark:bg-slate-900 p-5 rounded-2xl border border-emerald-500/30">
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 block">Nilai Boleh Dibayarkan</span>
          <h3 className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
            {formatIDR(totalBolehDibayarkan)}
          </h3>
          <div className="flex items-center justify-between text-xs mt-2 pt-2 border-t border-emerald-500/20">
            <span className="text-slate-500">Sudah Ditransfer:</span>
            <span className="font-bold text-slate-900 dark:text-white">{formatIDR(totalSudahDibayarkan)}</span>
          </div>
        </div>
      </div>

      {/* Spreadsheet Table View */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <FileCheck className="w-4 h-4 text-amber-500" />
            Tabel Riwayat Opname Jasa & Pencairan Termin
          </h3>
          <span className="text-xs text-slate-500 font-mono">Total {filteredRecords.length} Transaksi</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 text-[11px] font-extrabold uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">
                <th className="py-3 px-4">Tanggal</th>
                <th className="py-3 px-3">Item Pekerjaan (RAB)</th>
                <th className="py-3 px-3 text-center">Persentase Opname (%)</th>
                <th className="py-3 px-3 text-right">Nilai Keseluruhan (Rp)</th>
                <th className="py-3 px-3 text-right font-bold text-slate-900 dark:text-white">Hasil Opname (Rp)</th>
                <th className="py-3 px-3 text-right text-amber-600 dark:text-amber-400">Yang Perlu Dibayar (Rp)</th>
                <th className="py-3 px-3 text-right text-emerald-600 dark:text-emerald-400 font-black">Bukti Transfer (Rp)</th>
                <th className="py-3 px-3 text-right text-rose-500">Sisa / Retensi (Rp)</th>
                <th className="py-3 px-3">Keterangan</th>
                <th className="py-3 px-3 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-slate-400 italic">
                    Belum ada riwayat Opname Jasa. Klik "+ Tambah Opname Jasa" di atas untuk menambahkan.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition">
                    <td className="py-3 px-4 font-bold text-slate-900 dark:text-white flex items-center gap-2 whitespace-nowrap">
                      <Calendar className="w-3.5 h-3.5 text-amber-500" />
                      {r.tanggal}
                    </td>

                    <td className="py-3 px-3">
                      {r.itemName ? (
                        <div className="space-y-0.5">
                          <div className="font-bold text-slate-900 dark:text-white text-xs">{toTitleCase(r.itemName)}</div>
                          <div className="text-[10px] text-indigo-600 dark:text-indigo-400 font-semibold">
                            {toTitleCase(r.subCategory || '-')} <span className="text-slate-400">•</span> <span className="text-slate-500 dark:text-slate-400">{toTitleCase(r.category || '-')}</span>
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-400 italic">Pengerjaan Jasa Umum</span>
                      )}
                    </td>

                    <td className="py-3 px-3 text-center font-extrabold text-amber-600 dark:text-amber-400">
                      {r.persentaseOpname ? (r.persentaseOpname * 100).toFixed(3) + '%' : '-'}
                    </td>

                    <td className="py-3 px-3 text-right font-mono text-slate-600 dark:text-slate-400">
                      {formatIDR(r.nilaiKeseluruhan)}
                    </td>

                    <td className="py-3 px-3 text-right font-extrabold text-slate-900 dark:text-white">
                      {formatIDR(r.hasilOpname)}
                    </td>

                    <td className="py-3 px-3 text-right font-bold text-amber-600 dark:text-amber-400">
                      {formatIDR(r.ygPerluDibayar)}
                    </td>

                    <td className="py-3 px-3 text-right font-black text-emerald-600 dark:text-emerald-400">
                      {formatIDR(r.buktiTransfer)}
                    </td>

                    <td className="py-3 px-3 text-right font-bold text-rose-500">
                      {formatIDR(r.sisaPembayaran)}
                    </td>

                    <td className="py-3 px-3 italic text-slate-500">
                      {r.keterangan || '-'}
                    </td>

                    <td className="py-3 px-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => handleOpenModal(r)}
                          className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg text-slate-600 dark:text-slate-300 transition"
                          title="Edit"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => onRequestDelete(r)}
                          className="p-1.5 hover:bg-rose-100 dark:hover:bg-rose-950 rounded-lg text-rose-500 transition"
                          title="Hapus Opname"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Add / Edit Opname */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl animate-fade-in my-auto max-h-[90vh] flex flex-col overflow-hidden">
            <div className="shrink-0 bg-slate-900 px-6 py-4 border-b border-slate-800 flex items-center justify-between text-white">
              <h3 className="font-extrabold text-base flex items-center gap-2">
                <Receipt className="w-5 h-5 text-amber-500" />
                {editingRecord ? 'Edit Catatan Opname Jasa' : 'Tambah Opname Jasa Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-white font-bold p-1 rounded-lg hover:bg-slate-800 transition"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSave} className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Proyek Kosan
                </label>
                <SearchableSelect
                  options={projects.map(p => ({ value: p.id, label: `${p.code} - ${p.name}` }))}
                  value={formData.projectId || ''}
                  onChange={(val) => setFormData({ ...formData, projectId: val })}
                  placeholder="-- Pilih Proyek --"
                  searchPlaceholder="Ketik proyek..."
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Kategori Pekerjaan *
                </label>
                <SearchableSelect
                  options={availableCategories.map(cat => ({ value: cat, label: toTitleCase(cat) }))}
                  value={formData.category || ''}
                  onChange={(val) => setFormData({ ...formData, category: val })}
                  placeholder="-- Pilih Kategori --"
                  searchPlaceholder="Ketik kategori..."
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Sub-Pekerjaan / Area Lokasi * ({availableSubCategories.length} Lokasi)
                </label>
                <SearchableSelect
                  options={availableSubCategories.map(sub => ({ value: sub, label: toTitleCase(sub) }))}
                  value={formData.subCategory || ''}
                  onChange={(val) => setFormData({ ...formData, subCategory: val })}
                  placeholder="-- Pilih Sub-Pekerjaan / Lokasi --"
                  searchPlaceholder="Ketik area/lokasi..."
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Uraian Detail / Nama Item Pekerjaan * ({allProjectItemNames.length} List Item)
                </label>
                <div className="space-y-2">
                  {categorySuggestions.length > 0 && (
                    <div className="bg-amber-50/80 dark:bg-amber-950/30 p-2 rounded-xl border border-amber-200/60 dark:border-amber-800/60 text-xs">
                      <span className="font-bold text-amber-800 dark:text-amber-300 block mb-1">
                        💡 Rekomendasi Item ({toTitleCase(formData.category || '')}):
                      </span>
                      <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                        {categorySuggestions.map((sug, sIdx) => (
                          <button
                            key={sIdx}
                            type="button"
                            onClick={() => {
                              const selectedName = toTitleCase(sug);
                              const matched = rabItems.find(r => toTitleCase(r.itemName || '') === selectedName);
                              setFormData(prev => ({
                                ...prev,
                                itemName: selectedName,
                                category: matched?.category ? toTitleCase(matched.category) : prev.category,
                                subCategory: (matched?.subCategory || matched?.roomScope) ? toTitleCase(matched.subCategory || matched.roomScope || '') : prev.subCategory,
                              }));
                              if (matched && matched.totalPrice) {
                                setNumberInputs(prev => ({
                                  ...prev,
                                  nilaiKeseluruhan: String(matched.totalPrice)
                                }));
                              }
                            }}
                            className="px-2 py-0.5 bg-white dark:bg-slate-800 hover:bg-amber-100 dark:hover:bg-amber-900/50 text-amber-900 dark:text-amber-200 rounded-lg border border-amber-300 dark:border-amber-700 text-[11px] font-semibold transition"
                          >
                            + {toTitleCase(sug)}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <SearchableSelect
                    options={[
                      ...(categorySuggestions.length > 0 ? categorySuggestions.map(sug => ({
                        value: toTitleCase(sug),
                        label: toTitleCase(sug),
                        group: `⭐ Rekomendasi ${toTitleCase(formData.category || '')}`
                      })) : []),
                      ...allProjectItemNames.map(item => ({
                        value: toTitleCase(item),
                        label: toTitleCase(item),
                        group: '📋 Semua Master Item RAB'
                      }))
                    ]}
                    value={allProjectItemNames.includes(toTitleCase(formData.itemName || '')) ? toTitleCase(formData.itemName || '') : (formData.itemName || '')}
                    onChange={(selectedName) => {
                      if (!selectedName) return;
                      const matched = rabItems.find(r => toTitleCase(r.itemName || '') === selectedName);
                      setFormData(prev => ({
                        ...prev,
                        itemName: selectedName,
                        category: matched?.category ? toTitleCase(matched.category) : prev.category,
                        subCategory: (matched?.subCategory || matched?.roomScope) ? toTitleCase(matched.subCategory || matched.roomScope || '') : prev.subCategory,
                      }));
                      if (matched && matched.totalPrice) {
                        setNumberInputs(prev => ({
                          ...prev,
                          nilaiKeseluruhan: String(matched.totalPrice)
                        }));
                      }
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

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Tanggal Opname
                  </label>
                  <input
                    type="date"
                    value={formData.tanggal}
                    onChange={(e) => setFormData({ ...formData, tanggal: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 dark:text-white"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Persentase Opname (% desimal)
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={numberInputs.persentaseOpname}
                    onChange={(e) => setNumberInputs({ ...numberInputs, persentaseOpname: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500 outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    placeholder="misal: 0.03986 (3.986%)"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Nilai Keseluruhan RAB Jasa (Rp)
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={numberInputs.nilaiKeseluruhan}
                    onChange={(e) => setNumberInputs({ ...numberInputs, nilaiKeseluruhan: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500 outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    placeholder="Ketik total nilai RAB..."
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Potongan DP / Uang Muka (Rp)
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={numberInputs.dpPayment}
                    onChange={(e) => setNumberInputs({ ...numberInputs, dpPayment: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500 outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    placeholder="Ketik DP (langsung ketik)..."
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Bukti Transfer / Realisasi Bayar (Rp)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={numberInputs.buktiTransfer}
                  onChange={(e) => setNumberInputs({ ...numberInputs, buktiTransfer: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500 outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  placeholder="Ketik bukti transfer..."
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Keterangan / Catatan Transaksi
                </label>
                <input
                  type="text"
                  value={formData.keterangan || ''}
                  onChange={(e) => setFormData({ ...formData, keterangan: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500 outline-none"
                  placeholder="misal: dp, Termin 1 opname 3.98%"
                />
              </div>

              <div className="pt-3 pb-1 sticky bottom-0 bg-white dark:bg-slate-900 flex items-center justify-between gap-2 border-t border-slate-200 dark:border-slate-800 -mx-4 -mb-4 p-4 sm:-mx-6 sm:-mb-6 sm:p-6 shadow-md z-10">
                {editingRecord ? (
                  <button
                    type="button"
                    onClick={() => onRequestDelete(editingRecord)}
                    className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/50 dark:hover:bg-rose-900/80 text-rose-600 dark:text-rose-400 rounded-xl text-xs font-bold transition flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Hapus Data
                  </button>
                ) : (
                  <div />
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-5 py-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 disabled:cursor-not-allowed text-slate-950 font-extrabold rounded-xl text-xs shadow-lg shadow-amber-500/20 hover:scale-[1.02] active:scale-[0.98] transition flex items-center gap-1.5"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Menyimpan...
                      </>
                    ) : (
                      'Simpan Opname'
                    )}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Warning Modal */}
      {confirmDeleteRecord && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-fade-in p-6 space-y-4">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-500">
              <div className="p-3 bg-rose-100 dark:bg-rose-950/80 rounded-2xl">
                <AlertCircle className="w-6 h-6 text-rose-600 dark:text-rose-400" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Konfirmasi Penghapusan
                </h3>
                <p className="text-xs text-rose-600 dark:text-rose-400 font-semibold">
                  Peringatan: Data Opname Jasa Akan Dihapus
                </p>
              </div>
            </div>

            <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-3.5 border border-slate-200 dark:border-slate-700/60 text-xs space-y-2">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Item Pekerjaan:</span>
                <span className="font-bold text-slate-900 dark:text-white text-right">
                  {toTitleCase(confirmDeleteRecord.itemName || 'Pengerjaan Jasa Umum')}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Tanggal:</span>
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {confirmDeleteRecord.tanggal}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Hasil Opname:</span>
                <span className="font-extrabold text-amber-600 dark:text-amber-400">
                  {formatIDR(confirmDeleteRecord.hasilOpname)}
                </span>
              </div>
              {confirmDeleteRecord.buktiTransfer > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Bukti Transfer:</span>
                  <span className="font-extrabold text-emerald-600 dark:text-emerald-400">
                    {formatIDR(confirmDeleteRecord.buktiTransfer)}
                  </span>
                </div>
              )}
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Apakah Anda yakin ingin menghapus data Opname Jasa ini? Tindakan ini <strong className="text-rose-600 dark:text-rose-400">tidak dapat dibatalkan</strong> dan akan memperbarui otomatis total progres opname serta akumulasi retensi proyek.
            </p>

            <div className="pt-2 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteRecord(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-500 text-white font-extrabold rounded-xl text-xs shadow-lg shadow-rose-600/20 transition flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Ya, Hapus Data
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
