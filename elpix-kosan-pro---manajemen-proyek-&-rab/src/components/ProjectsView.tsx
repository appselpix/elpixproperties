import React, { useState } from 'react';
import { SearchableSelect } from './SearchableSelect';
import { 
  Building2, 
  Plus, 
  Edit3, 
  Trash2, 
  MapPin, 
  HardHat, 
  Calendar, 
  CheckCircle2, 
  AlertTriangle,
  AlertCircle,
  ArrowUpRight, 
  DollarSign,
  Upload,
  Camera,
  Users,
  BedDouble,
  Lock
} from 'lucide-react';
import { KosanProject, ProjectStatus, UserProfile } from '../types';
import { formatIDR, formatDateIndo } from '../utils/format';

interface ProjectsViewProps {
  projects: KosanProject[];
  currentUser?: UserProfile | null;
  onAddProject: (proj: KosanProject) => void;
  onUpdateProject: (proj: KosanProject) => void;
  onDeleteProject: (id: string) => void;
  onSelectProject: (id: string) => void;
  setActiveTab: (tab: string) => void;
}

export const ProjectsView: React.FC<ProjectsViewProps> = ({
  projects,
  currentUser,
  onAddProject,
  onUpdateProject,
  onDeleteProject,
  onSelectProject,
  setActiveTab
}) => {
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<KosanProject | null>(null);
  const [confirmDeleteProject, setConfirmDeleteProject] = useState<KosanProject | null>(null);

  const canEdit = currentUser?.role === 'Administrator' || currentUser?.role === 'Supervisor';

  // Separate string state for numeric inputs so typing never forces leading 0 or number spinners
  const [numberInputs, setNumberInputs] = useState<{
    workerCount: string;
    readyRooms: string;
    targetRooms: string;
    totalBudget: string;
    physicalProgress: string;
    actualSpent: string;
  }>({
    workerCount: '12',
    readyRooms: '0',
    targetRooms: '15',
    totalBudget: '500000000',
    physicalProgress: '0',
    actualSpent: '0'
  });

  // Form State
  const [formData, setFormData] = useState<Partial<KosanProject>>({
    name: '',
    code: 'ELP-KOS-04',
    location: '',
    roomCount: 15,
    targetRooms: 15,
    readyRooms: 0,
    workerCount: 12,
    supervisorName: 'Ir. Hendra Wijaya',
    startDate: new Date().toISOString().split('T')[0],
    targetEndDate: '2026-12-31',
    status: 'Berjalan',
    totalBudget: 500000000,
    actualSpent: 0,
    physicalProgress: 0,
    description: '',
    coverImage: ''
  });

  const handleOpenModal = (proj?: KosanProject) => {
    if (!canEdit) {
      alert('🔒 Akses Ditolak: Anda saat ini masuk sebagai Viewer (Read-Only). Hanya Administrator & Supervisor yang berhak mengedit atau menambah data proyek.');
      return;
    }

    if (proj) {
      setEditingProject(proj);
      const targetR = proj.targetRooms || proj.roomCount || 20;
      const readyR = proj.readyRooms || 0;
      const workerC = proj.workerCount || 10;
      setFormData({
        ...proj,
        targetRooms: targetR,
        readyRooms: readyR,
        workerCount: workerC
      });
      setNumberInputs({
        workerCount: String(workerC),
        readyRooms: String(readyR),
        targetRooms: String(targetR),
        totalBudget: String(proj.totalBudget || 0),
        physicalProgress: String(proj.physicalProgress || 0),
        actualSpent: String(proj.actualSpent || 0)
      });
    } else {
      setEditingProject(null);
      const defaultTarget = 20;
      setFormData({
        id: `proj-${Date.now()}`,
        name: '',
        code: `ELP-KOS-0${projects.length + 1}`,
        location: 'Jl. Dago / Setiabudi, Bandung',
        roomCount: defaultTarget,
        targetRooms: defaultTarget,
        readyRooms: 0,
        workerCount: 15,
        supervisorName: 'Ir. Hendra Wijaya',
        startDate: new Date().toISOString().split('T')[0],
        targetEndDate: '2026-12-31',
        status: 'Berjalan',
        totalBudget: 850000000,
        actualSpent: 0,
        physicalProgress: 0,
        description: 'Pembangunan kosan mahasiswa eksklusif fasilitas lengkap.',
        coverImage: ''
      });
      setNumberInputs({
        workerCount: '15',
        readyRooms: '0',
        targetRooms: '20',
        totalBudget: '850000000',
        physicalProgress: '0',
        actualSpent: '0'
      });
    }
    setIsModalOpen(true);
  };

  const handleDirectFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      alert('Ukuran berkas foto terlalu besar! Maksimal 5MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      if (event.target?.result) {
        setFormData(prev => ({ ...prev, coverImage: event.target?.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) {
      alert('🔒 Akses Ditolak: Role Viewer dilarang mengedit atau mengunggah data.');
      return;
    }

    if (!formData.name || !formData.code) {
      alert('Nama dan kode proyek wajib diisi!');
      return;
    }

    const parseNum = (str: string, fallback = 0) => {
      if (!str || str.trim() === '') return fallback;
      const parsed = parseFloat(str.replace(',', '.'));
      return isNaN(parsed) ? fallback : parsed;
    };

    const targetR = parseNum(numberInputs.targetRooms, 1);
    const readyR = parseNum(numberInputs.readyRooms, 0);

    const payload: KosanProject = {
      ...formData,
      id: formData.id || `proj-${Date.now()}`,
      roomCount: targetR,
      targetRooms: targetR,
      readyRooms: readyR,
      workerCount: parseNum(numberInputs.workerCount, 0),
      totalBudget: parseNum(numberInputs.totalBudget, 0),
      actualSpent: parseNum(numberInputs.actualSpent, 0),
      physicalProgress: parseNum(numberInputs.physicalProgress, 0)
    } as KosanProject;

    if (editingProject) {
      onUpdateProject(payload);
    } else {
      onAddProject(payload);
    }
    setIsModalOpen(false);
  };

  const onRequestDelete = (proj: KosanProject) => {
    if (!canEdit) {
      alert('🔒 Akses Ditolak: Anda saat ini masuk sebagai Viewer (Read-Only). Menghapus data hanya dapat dilakukan oleh Administrator atau Supervisor.');
      return;
    }
    setConfirmDeleteProject(proj);
  };

  const handleConfirmDelete = () => {
    if (!confirmDeleteProject) return;
    onDeleteProject(confirmDeleteProject.id);
    setConfirmDeleteProject(null);
    if (editingProject?.id === confirmDeleteProject.id) {
      setIsModalOpen(false);
      setEditingProject(null);
    }
  };

  const filtered = filterStatus === 'ALL'
    ? projects
    : projects.filter(p => p.status === filterStatus);

  return (
    <div className="space-y-6">
      
      {/* Header Bar */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Building2 className="w-6 h-6 text-amber-500" />
            Manajemen Proyek Kosan PT Elpix
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Kelola daftar proyek pembangunan kosan, jumlah tukang aktif, kamar tersedia, serta target kapasitas kamar.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="min-w-[180px]">
            <SearchableSelect
              options={[
                { value: 'ALL', label: `Semua Status (${projects.length})` },
                { value: 'Berjalan', label: '🟢 Berjalan' },
                { value: 'Selesai', label: '✅ Selesai' },
                { value: 'Tertunda', label: '⏸️ Tertunda' }
              ]}
              value={filterStatus}
              onChange={setFilterStatus}
              placeholder="Filter Status..."
              searchPlaceholder="Ketik status..."
            />
          </div>

          {canEdit ? (
            <button
              id="btn-add-project"
              onClick={() => handleOpenModal()}
              className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-4 py-2 rounded-xl shadow-lg shadow-amber-500/20 transition flex items-center gap-2 text-sm whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              + Tambah Proyek Baru
            </button>
          ) : (
            <span className="bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-xs font-semibold px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-slate-400" /> Mode Read-Only (Viewer)
            </span>
          )}
        </div>
      </div>

      {/* Projects Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filtered.map((proj) => (
          <div 
            key={proj.id}
            className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col justify-between hover:shadow-md transition"
          >
            {/* Top Cover & Badges */}
            <div className="relative h-44 bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 overflow-hidden flex items-center justify-center">
              {proj.coverImage ? (
                <img 
                  src={proj.coverImage} 
                  alt={proj.name}
                  className="w-full h-full object-cover transition-transform duration-500 hover:scale-105" 
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-slate-600 dark:text-slate-500">
                  <Building2 className="w-12 h-12 text-amber-500/50 mb-1" />
                  <span className="text-xs font-medium text-slate-400">PT Elpix Project</span>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent pointer-events-none"></div>
              
              <div className="absolute top-3 left-3 flex items-center gap-2">
                <span className="bg-slate-900/90 text-amber-400 backdrop-blur-sm text-xs font-bold px-2.5 py-1 rounded-lg border border-slate-700">
                  {proj.code}
                </span>
                <span className="bg-emerald-500/90 text-white backdrop-blur-sm text-xs font-bold px-2.5 py-1 rounded-lg flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> {proj.status}
                </span>
              </div>

              <div className="absolute bottom-3 left-3 right-3 text-white">
                <h3 className="font-extrabold text-lg line-clamp-1 drop-shadow-md">
                  {proj.name}
                </h3>
                <p className="text-xs text-slate-300 flex items-center gap-1 mt-0.5">
                  <MapPin className="w-3 h-3 text-amber-400" /> {proj.location}
                </p>
              </div>
            </div>

            {/* Project Details */}
            <div className="p-5 space-y-4 flex-1 flex flex-col justify-between">
              <div className="space-y-3">
                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                  {proj.description}
                </p>

                {/* Key Metrics: Workers, Ready Rooms, Target Rooms */}
                <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <div className="p-2 bg-amber-500/10 text-amber-600 rounded-lg">
                      <Users className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-slate-400 text-[10px] block font-semibold uppercase">Jumlah Tukang</span>
                      <strong className="text-slate-900 dark:text-white font-black text-xs">{proj.workerCount || 0} Orang</strong>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="p-2 bg-indigo-500/10 text-indigo-600 rounded-lg">
                      <BedDouble className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-slate-400 text-[10px] block font-semibold uppercase">Kamar Ready / Target</span>
                      <strong className="text-indigo-600 dark:text-indigo-400 font-black text-xs">
                        {proj.readyRooms || 0} / {proj.targetRooms || proj.roomCount} Kamar
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500">Progres Fisik Konstruksi:</span>
                    <span className="font-bold text-amber-600 dark:text-amber-400">{proj.physicalProgress}%</span>
                  </div>
                  <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2 overflow-hidden">
                    <div 
                      className="bg-amber-500 h-2 rounded-full transition-all duration-500" 
                      style={{ width: `${proj.physicalProgress}%` }}
                    ></div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100 dark:border-slate-800 text-slate-500">
                  <span>Anggaran RAB: <strong className="text-slate-900 dark:text-white">{formatIDR(proj.totalBudget)}</strong></span>
                  <span>Spent: <strong className="text-emerald-600 dark:text-emerald-400">{formatIDR(proj.actualSpent)}</strong></span>
                </div>
              </div>

              {/* Action Buttons (CRUD) */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <button
                  onClick={() => {
                    onSelectProject(proj.id);
                    setActiveTab('rab');
                  }}
                  className="flex-1 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-900 dark:text-white font-semibold text-xs py-2 px-3 rounded-xl transition flex items-center justify-center gap-1"
                >
                  Lihat RAB <ArrowUpRight className="w-3.5 h-3.5" />
                </button>

                {canEdit ? (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleOpenModal(proj)}
                      title="Edit Data Proyek"
                      className="p-2 bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 hover:bg-blue-100 rounded-xl transition"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => onRequestDelete(proj)}
                      title="Hapus Proyek Ini"
                      className="p-2 bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 hover:bg-rose-100 rounded-xl transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <span className="text-[11px] text-slate-400 italic px-2">Read-Only</span>
                )}
              </div>
            </div>
          </div>
        ))}

        {filtered.length === 0 && (
          <div className="col-span-full py-12 text-center bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-300 dark:border-slate-800">
            <Building2 className="w-12 h-12 text-slate-400 mx-auto mb-3" />
            <p className="text-base font-bold text-slate-700 dark:text-slate-300">Tidak ada data proyek yang sesuai</p>
            <p className="text-xs text-slate-500 mt-1">Silakan tambah proyek baru atau ubah filter status.</p>
          </div>
        )}
      </div>

      {/* MODAL: Add / Edit Project */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl overflow-hidden my-8">
            <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between border-b border-slate-800">
              <h3 className="font-extrabold text-lg flex items-center gap-2">
                <Building2 className="w-5 h-5 text-amber-400" />
                {editingProject ? 'Edit Data Proyek Kosan' : 'Tambah Proyek Kosan Baru'}
              </h3>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-white font-bold text-xl px-2"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Nama Proyek Kosan *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name || ''}
                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                    placeholder="misal: Kosan Elpix Dago Residence (20 Kamar)"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Kode Proyek *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.code || ''}
                    onChange={e => setFormData({ ...formData, code: e.target.value })}
                    placeholder="ELP-DAGO-01"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500 outline-none font-semibold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Lokasi / Alamat Lengkap
                  </label>
                  <input
                    type="text"
                    value={formData.location || ''}
                    onChange={e => setFormData({ ...formData, location: e.target.value })}
                    placeholder="Jl. Dago Asri No. 45, Bandung"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Mandor / Pengawas Lapangan
                  </label>
                  <input
                    type="text"
                    value={formData.supervisorName || ''}
                    onChange={e => setFormData({ ...formData, supervisorName: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500 outline-none"
                  />
                </div>
              </div>

              {/* Requirement #3 New Menu Fields: Worker Count, Ready Rooms, Target Rooms */}
              <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-2xl space-y-3">
                <h4 className="text-xs font-extrabold uppercase text-amber-800 dark:text-amber-400 flex items-center gap-1.5">
                  <HardHat className="w-4 h-4" /> Detail Tenaga Kerja & Kapasitas Kamar Kosan
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      👷‍♂️ Jumlah Tukang Bekerja
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={numberInputs.workerCount}
                      onChange={e => setNumberInputs({ ...numberInputs, workerCount: e.target.value.replace(/[^0-9]/g, '') })}
                      placeholder="ketik angka (misal: 15)..."
                      className="w-full bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700/60 rounded-xl px-3 py-2 text-sm font-bold text-amber-600 dark:text-amber-400 focus:ring-2 focus:ring-amber-500 outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      ✅ Kamar Sudah Tersedia / Siap
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={numberInputs.readyRooms}
                      onChange={e => setNumberInputs({ ...numberInputs, readyRooms: e.target.value.replace(/[^0-9]/g, '') })}
                      placeholder="ketik angka (misal: 8)..."
                      className="w-full bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700/60 rounded-xl px-3 py-2 text-sm font-bold text-emerald-600 dark:text-emerald-400 focus:ring-2 focus:ring-emerald-500 outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      🎯 Kamar Seharusnya (Target)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={numberInputs.targetRooms}
                      onChange={e => setNumberInputs({ ...numberInputs, targetRooms: e.target.value.replace(/[^0-9]/g, '') })}
                      placeholder="ketik angka (misal: 20)..."
                      className="w-full bg-white dark:bg-slate-900 border border-indigo-300 dark:border-indigo-700/60 rounded-xl px-3 py-2 text-sm font-bold text-indigo-600 dark:text-indigo-400 focus:ring-2 focus:ring-indigo-500 outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Total Anggaran RAB (Rp)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={numberInputs.totalBudget}
                    onChange={e => setNumberInputs({ ...numberInputs, totalBudget: e.target.value.replace(/[^0-9]/g, '') })}
                    placeholder="ketik anggaran (misal: 850000000)..."
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500 outline-none font-bold text-blue-600 dark:text-blue-400 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Status Proyek
                  </label>
                  <SearchableSelect
                    options={[
                      { value: 'Berjalan', label: '🟢 Berjalan' },
                      { value: 'Selesai', label: '✅ Selesai' },
                      { value: 'Tertunda', label: '⏸️ Tertunda' }
                    ]}
                    value={formData.status || 'Berjalan'}
                    onChange={val => setFormData({ ...formData, status: val as ProjectStatus })}
                    placeholder="Pilih Status..."
                    searchPlaceholder="Cari status..."
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Progres Fisik Konstruksi (%)
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={numberInputs.physicalProgress}
                    onChange={e => setNumberInputs({ ...numberInputs, physicalProgress: e.target.value.replace(/[^0-9,.]/g, '') })}
                    placeholder="ketik persen (misal: 45.5)..."
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500 outline-none font-bold text-amber-600 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Realisasi Biaya Saat Ini (Rp)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={numberInputs.actualSpent}
                    onChange={e => setNumberInputs({ ...numberInputs, actualSpent: e.target.value.replace(/[^0-9]/g, '') })}
                    placeholder="ketik biaya (misal: 150000000)..."
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500 outline-none font-bold text-emerald-600 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Deskripsi Proyek & Lingkup Kerja
                </label>
                <textarea
                  rows={2}
                  value={formData.description || ''}
                  onChange={e => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Jelaskan spesifikasi kosan: 3 lantai, AC, kamar mandi dalam..."
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              {/* Requirement #3 Direct Upload Foto Proyek */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  📷 Unggah Foto Cover Proyek (Direct Upload / Kamera)
                </label>
                
                <div className="flex flex-col sm:flex-row items-center gap-3">
                  <label className="w-full sm:w-auto flex-1 cursor-pointer bg-amber-50 dark:bg-amber-950/40 border border-dashed border-amber-400 dark:border-amber-700 hover:bg-amber-100 rounded-xl p-3 text-center transition">
                    <input 
                      type="file" 
                      accept="image/*" 
                      onChange={handleDirectFileUpload}
                      className="hidden" 
                    />
                    <div className="flex items-center justify-center gap-2 text-xs font-bold text-amber-800 dark:text-amber-300">
                      <Upload className="w-4 h-4" />
                      <span>Pilih Foto dari Perangkat (Galeri / Kamera)</span>
                    </div>
                  </label>

                  {formData.coverImage && (
                    <div className="w-16 h-12 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 relative">
                      <img src={formData.coverImage} alt="Preview" className="w-full h-full object-cover" />
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                {editingProject ? (
                  <button
                    type="button"
                    onClick={() => onRequestDelete(editingProject)}
                    className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/50 dark:hover:bg-rose-900/80 text-rose-600 dark:text-rose-400 rounded-xl text-xs font-bold transition flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Hapus Proyek Ini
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
                    {editingProject ? 'Simpan Perubahan' : 'Tambah Proyek'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Warning Modal for Kosan Project */}
      {confirmDeleteProject && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-fade-in p-6 space-y-4">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-500">
              <div className="p-3 bg-rose-100 dark:bg-rose-950/80 rounded-2xl">
                <AlertCircle className="w-6 h-6 text-rose-600 dark:text-rose-400" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Konfirmasi Penghapusan Proyek Kosan
                </h3>
                <p className="text-xs text-rose-600 dark:text-rose-400 font-semibold">
                  Peringatan: Data Proyek & Seluruh Rekapitulasi Akan Dihapus
                </p>
              </div>
            </div>

            <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-3.5 border border-slate-200 dark:border-slate-700/60 text-xs space-y-2">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Nama Proyek:</span>
                <span className="font-bold text-slate-900 dark:text-white text-right">
                  {confirmDeleteProject.name}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Kode Proyek:</span>
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {confirmDeleteProject.code}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Anggaran RAB:</span>
                <span className="font-extrabold text-blue-600 dark:text-blue-400">
                  {formatIDR(confirmDeleteProject.totalBudget)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Progres Fisik:</span>
                <span className="font-extrabold text-amber-600 dark:text-amber-400">
                  {confirmDeleteProject.physicalProgress}%
                </span>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Apakah Anda yakin ingin menghapus data proyek kosan ini? Semua item RAB, catatan opname, laporan harian, dan dokumentasi foto yang terhubung ke proyek ini <strong className="text-rose-600 dark:text-rose-400">akan terhapus secara permanen</strong>. Tindakan ini tidak dapat dibatalkan.
            </p>

            <div className="pt-2 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteProject(null)}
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
                Ya, Hapus Proyek
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
