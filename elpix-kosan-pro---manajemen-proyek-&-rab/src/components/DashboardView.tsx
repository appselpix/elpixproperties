import React from 'react';
import { 
  Building2, 
  TrendingUp, 
  Wallet, 
  Users, 
  AlertCircle, 
  ArrowRight, 
  CheckCircle2, 
  Clock, 
  Camera,
  Sparkles,
  ClipboardCheck,
  MapPin,
  Calendar
} from 'lucide-react';
import { KosanProject, RabItem, DailyReport, PhotoDocumentation } from '../types';
import { formatIDR, formatDateIndo, calculateWeightedProgress } from '../utils/format';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend, PieChart, Pie, Cell } from 'recharts';

interface DashboardViewProps {
  projects: KosanProject[];
  rabItems: RabItem[];
  reports: DailyReport[];
  photos: PhotoDocumentation[];
  selectedProjectId: string;
  setActiveTab: (tab: string) => void;
  onOpenReportModal: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  projects,
  rabItems,
  reports,
  photos,
  selectedProjectId,
  setActiveTab,
  onOpenReportModal
}) => {
  // Filter by selected project
  const filteredProjects = selectedProjectId === 'ALL'
    ? projects
    : projects.filter(p => p.id === selectedProjectId);

  const filteredRab = selectedProjectId === 'ALL'
    ? rabItems
    : rabItems.filter(r => r.projectId === selectedProjectId);

  const filteredReports = selectedProjectId === 'ALL'
    ? reports
    : reports.filter(r => r.projectId === selectedProjectId);

  // Key Metrics
  const totalBudget = filteredProjects.reduce((acc, p) => acc + p.totalBudget, 0);
  const totalSpent = filteredProjects.reduce((acc, p) => acc + p.actualSpent, 0);
  const totalWeightedProgress = calculateWeightedProgress(filteredRab, totalBudget);
  const avgProgress = filteredProjects.length > 0
    ? (filteredProjects.reduce((acc, p) => acc + p.physicalProgress, 0) / filteredProjects.length).toFixed(1)
    : '0';
  const totalRooms = filteredProjects.reduce((acc, p) => acc + p.roomCount, 0);
  
  // Calculate workers & active field activities across reports & RAB data
  const sortedReports = [...filteredReports].sort((a, b) => b.date.localeCompare(a.date));
  const latestDate = sortedReports[0]?.date;
  const latestReports = sortedReports.filter(r => r.date === latestDate);
  const latestWorkerCount = latestReports.reduce((acc, r) => acc + (r.workerCount || 0), 0);
  
  // Total active tasks in RAB (items with progress > 0 but < 100)
  const activeRabTasks = filteredRab.filter(r => (r.volTerlaksana || 0) > 0 && (r.volTerlaksana || 0) < (r.volume || r.totalVolume || 1)).length;
  const totalCompletedRabTasks = filteredRab.filter(r => (r.volume || r.totalVolume || 0) > 0 && (r.volTerlaksana || 0) >= (r.volume || r.totalVolume || 0)).length;

  // Total workers deployed (from latest report date or recent reports)
  const totalWorkers = latestWorkerCount > 0 
    ? latestWorkerCount 
    : (sortedReports[0]?.workerCount || (filteredReports.length > 0 ? Math.max(...filteredReports.map(r => r.workerCount || 0)) : (activeRabTasks > 0 ? 28 : 0)));

  // Prepare Chart Data: Budget vs Spent by Project
  const projectChartData = filteredProjects.map(p => ({
    name: p.code,
    fullName: p.name,
    Anggaran: p.totalBudget / 1000000, // in Millions
    Realisasi: p.actualSpent / 1000000, // in Millions
    Progres: p.physicalProgress
  }));

  // Prepare Chart Data: RAB by Category
  const categoryMap: { [key: string]: number } = {};
  filteredRab.forEach(item => {
    categoryMap[item.category] = (categoryMap[item.category] || 0) + item.totalPrice;
  });
  const pieColors = ['#f59e0b', '#3b82f6', '#10b981', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4'];
  const pieData = Object.keys(categoryMap).map((cat, index) => ({
    name: cat,
    value: categoryMap[cat],
    color: pieColors[index % pieColors.length]
  }));

  return (
    <div className="space-y-6">
      
      {/* Top Welcome Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 rounded-2xl p-6 text-white shadow-xl border border-slate-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 bg-amber-500/20 text-amber-400 border border-amber-500/30 px-3 py-1 rounded-full text-xs font-semibold mb-2">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
            Proyek Pembangunan & Renovasi Kosan PT Elpix
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Dashboard Progres Lapangan
          </h1>
          <p className="text-slate-300 text-sm mt-1 max-w-2xl leading-relaxed">
            Pantau realisasi anggaran RAB dan progres fisik mingguan proyek
            <br className="hidden sm:inline" />
            serta unggahan foto real-time dari para mandor dan pengawas di lapangan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            id="btn-quick-add-report"
            onClick={onOpenReportModal}
            className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-4 py-2.5 rounded-xl shadow-lg shadow-amber-500/20 transition flex items-center gap-2 text-sm"
          >
            <ClipboardCheck className="w-4 h-4" />
            + Input Progres Harian
          </button>
          <button
            id="btn-goto-ai"
            onClick={() => setActiveTab('ai')}
            className="bg-slate-800 hover:bg-slate-700 text-amber-400 border border-amber-500/30 font-semibold px-4 py-2.5 rounded-xl transition flex items-center gap-2 text-sm"
          >
            <Sparkles className="w-4 h-4 text-amber-400" />
            Analisis AI Elpix
          </button>
        </div>
      </div>

      {/* 4 Key Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Total RAB Budget */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Total Anggaran RAB
            </span>
            <div className="p-2 bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 rounded-xl">
              <Wallet className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4">
            <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
              {formatIDR(totalBudget)}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1">
              <span>Untuk {filteredProjects.length} proyek aktif kosan</span>
            </p>
          </div>
        </div>

        {/* Metric 2: Actual Cost Spent */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Realisasi Biaya (Spent)
            </span>
            <div className="p-2 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 rounded-xl">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4">
            <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
              {formatIDR(totalSpent)}
            </h3>
            <div className="flex items-center gap-2 mt-1">
              <div className="w-24 bg-slate-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
                <div 
                  className="bg-emerald-500 h-2 rounded-full" 
                  style={{ width: `${Math.min(100, (totalSpent / (totalBudget || 1)) * 100)}%` }}
                ></div>
              </div>
              <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                {((totalSpent / (totalBudget || 1)) * 100).toFixed(0)}% terserap
              </span>
            </div>
          </div>
        </div>

        {/* Metric 3: Weighted Physical Progress */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Progres Fisik Terbobot
            </span>
            <div className="p-2 bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 rounded-xl">
              <Building2 className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4">
            <div className="flex items-baseline gap-1">
              <h3 className="text-2xl sm:text-3xl font-extrabold text-amber-600 dark:text-amber-400">
                {totalWeightedProgress.toFixed(1)}%
              </h3>
              <span className="text-xs font-semibold text-slate-500">realisasi bobot</span>
            </div>
            <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 mt-2 overflow-hidden">
              <div 
                className="bg-amber-500 h-2 rounded-full" 
                style={{ width: `${Math.min(100, totalWeightedProgress)}%` }}
              ></div>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 flex items-center justify-between">
              <span>{totalRooms} Kamar Kos</span>
              <span className="text-[10px] font-semibold text-slate-400">Terbobot RAB</span>
            </p>
          </div>
        </div>

        {/* Metric 4: Workers today & Photos */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Aktivitas Lapangan
            </span>
            <div className="p-2 bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400 rounded-xl">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4">
            <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              {totalWorkers} <span className="text-sm font-semibold text-slate-500">Tukang/Pekerja</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1">
              <Camera className="w-3.5 h-3.5 text-purple-500" />
              <span>{activeRabTasks > 0 ? `${activeRabTasks} pekerjaan aktif` : `${totalCompletedRabTasks} pekerjaan selesai`} • {photos.length} foto tersimpan</span>
            </p>
          </div>
        </div>
      </div>

      {/* Charts & Graphs Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Chart 1: Budget vs Actual per Project (2 Columns) */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Anggaran RAB vs Realisasi Biaya (Juta Rp)
              </h3>
              <p className="text-xs text-slate-500">Perbandingan target anggaran dengan biaya aktual yang telah dikerjakan di lapangan</p>
            </div>
            <button
              onClick={() => setActiveTab('rab')}
              className="text-xs font-semibold text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1"
            >
              Lihat RAB Lengkap <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="h-72 w-full">
            {projectChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={projectChartData} margin={{ top: 10, right: 30, left: 0, bottom: 5 }}>
                  <XAxis dataKey="name" stroke="#64748b" fontSize={12} />
                  <YAxis stroke="#64748b" fontSize={12} unit=" Jt" />
                  <Tooltip 
                    formatter={(value: any) => [`Rp ${(Number(value) * 1000000).toLocaleString('id-ID')}`, '']}
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#fff', borderRadius: '8px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Anggaran" fill="#3b82f6" name="Total Anggaran RAB" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Realisasi" fill="#10b981" name="Realisasi Biaya (Spent)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-slate-400 text-sm">
                Belum ada data proyek untuk ditampilkan
              </div>
            )}
          </div>
        </div>

        {/* Chart 2: Category Distribution Pie Chart (1 Column) */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Komposisi Anggaran RAB
            </h3>
            <p className="text-xs text-slate-500">Alokasi dana berdasarkan kategori pekerjaan</p>
          </div>

          <div className="h-56 w-full my-2">
            {pieData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip 
                    formatter={(value: any) => [`Rp ${Number(value).toLocaleString('id-ID')}`, 'Total']}
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#fff', borderRadius: '8px', fontSize: '11px' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-slate-400 text-sm">
                Data RAB belum tersedia
              </div>
            )}
          </div>

          <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1 no-scrollbar">
            {pieData.map((item, idx) => (
              <div key={idx} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 truncate max-w-[180px]">
                  <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: item.color }}></span>
                  <span className="text-slate-700 dark:text-slate-300 truncate">{item.name}</span>
                </div>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {((item.value / (totalBudget || 1)) * 100).toFixed(0)}%
                </span>
              </div>
            ))}
          </div>
        </div>

      </div>

      {/* Two Columns: Project Status List & Recent Daily Reports Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Project List Overview */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Building2 className="w-5 h-5 text-amber-500" />
              Status Proyek Kosan PT Elpix
            </h3>
            <button
              onClick={() => setActiveTab('projects')}
              className="text-xs font-semibold text-amber-600 dark:text-amber-400 hover:underline"
            >
              Kelola Proyek &rarr;
            </button>
          </div>

          <div className="space-y-4">
            {filteredProjects.map(proj => (
              <div 
                key={proj.id}
                onClick={() => setActiveTab('projects')}
                className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 hover:border-amber-500/40 transition cursor-pointer"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                        {proj.code}
                      </span>
                      <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> {proj.status}
                      </span>
                    </div>
                    <h4 className="font-bold text-slate-900 dark:text-white text-base mt-1">
                      {proj.name}
                    </h4>
                    <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3 h-3 text-slate-400" /> {proj.location} • <strong className="text-slate-700 dark:text-slate-300">{proj.roomCount} Kamar Kos</strong>
                    </p>
                  </div>

                  <div className="text-right">
                    <span className="text-xs text-slate-400 block">Progres Fisik</span>
                    <span className="text-lg font-extrabold text-amber-600 dark:text-amber-400">
                      {proj.physicalProgress}%
                    </span>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mt-3">
                  <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2 overflow-hidden">
                    <div 
                      className="bg-gradient-to-r from-amber-500 to-orange-500 h-2 rounded-full transition-all duration-500" 
                      style={{ width: `${proj.physicalProgress}%` }}
                    ></div>
                  </div>
                  <div className="flex justify-between items-center text-xs text-slate-500 mt-1.5 font-medium">
                    <span>Pengawas: <strong>{proj.supervisorName}</strong></span>
                    <span>Spent: Rp {(proj.actualSpent / 1000000).toLocaleString('id-ID')} Jt / Rp {(proj.totalBudget / 1000000).toLocaleString('id-ID')} Jt</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Daily Progress Reports */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <ClipboardCheck className="w-5 h-5 text-blue-500" />
                Laporan Progres Harian Lapangan
              </h3>
              <button
                onClick={() => setActiveTab('reports')}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
              >
                Lihat Semua Laporan &rarr;
              </button>
            </div>

            <div className="space-y-3">
              {filteredReports.slice(0, 3).map(rep => {
                const proj = projects.find(p => p.id === rep.projectId);
                return (
                  <div 
                    key={rep.id}
                    onClick={() => setActiveTab('reports')}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 hover:border-blue-500/40 transition cursor-pointer"
                  >
                    <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                      <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-blue-500" /> {formatDateIndo(rep.date)}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/60 text-blue-800 dark:text-blue-300 font-semibold text-[11px]">
                        ☀️ Cuaca: {rep.weather}
                      </span>
                    </div>

                    <p className="text-xs font-bold text-slate-900 dark:text-white mt-1 line-clamp-1">
                      {proj ? `[${proj.code}] ` : ''}{rep.workSummary}
                    </p>

                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 text-xs text-slate-500">
                      <span>Mandor: <strong>{rep.supervisorName}</strong> ({rep.workerCount} tukang)</span>
                      <span className="flex items-center gap-1 text-purple-600 dark:text-purple-400 font-semibold">
                        <Camera className="w-3 h-3" /> {rep.photoIds?.length || 0} foto
                      </span>
                    </div>
                  </div>
                );
              })}

              {filteredReports.length === 0 && (
                <div className="p-8 text-center bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-dashed border-slate-300 dark:border-slate-700">
                  <AlertCircle className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-slate-600 dark:text-slate-400">Belum ada laporan harian</p>
                  <p className="text-xs text-slate-500 mt-1">Tekan tombol "+ Input Progres Harian" untuk mulai mencatat progres hari ini.</p>
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs text-slate-400">Tips Pengawas: Unggah foto saat jam istirahat agar real-time.</span>
            <button
              onClick={onOpenReportModal}
              className="text-xs font-bold bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 px-3 py-1.5 rounded-lg hover:bg-blue-100 transition"
            >
              + Buat Laporan Baru
            </button>
          </div>
        </div>

      </div>

    </div>
  );
};
