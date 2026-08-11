import React, { useState } from 'react';
import { SearchableSelect } from './SearchableSelect';
import { 
  Building2, 
  LayoutDashboard, 
  Calculator, 
  ClipboardCheck, 
  Camera, 
  Sparkles, 
  HardHat, 
  ChevronDown,
  ShieldCheck,
  Users,
  LogOut,
  UserCheck,
  Shield,
  UserCog,
  Receipt
} from 'lucide-react';
import { KosanProject, UserProfile } from '../types';
import { UserProfileModal } from './UserProfileModal';

interface NavbarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  projects: KosanProject[];
  selectedProjectId: string;
  setSelectedProjectId: (id: string) => void;
  currentSupervisor: string;
  setCurrentSupervisor: (name: string) => void;
  currentUser?: UserProfile | null;
  onLogout?: () => void;
  onUpdateCurrentUser?: (updated: UserProfile) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  projects,
  selectedProjectId,
  setSelectedProjectId,
  currentSupervisor,
  setCurrentSupervisor,
  currentUser,
  onLogout,
  onUpdateCurrentUser
}) => {
  const [showSupDropdown, setShowSupDropdown] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  const supervisors = [
    'Ir. Hendra Wijaya (Mandor Utama Dago)',
    'Bambang Santoso, ST (Pengawas MEP & Interior)',
    'Ahmad Fauzi, ST (Pengawas Sipil Dipatiukur)',
    'Drs. Eko Prasetyo (Koordinator Proyek PT Elpix)'
  ];

  const tabs = [
    { id: 'dashboard', label: 'Dashboard Proyek', icon: LayoutDashboard },
    { id: 'rab', label: 'RAB & Anggaran', icon: Calculator },
    { id: 'opname', label: 'Opname Jasa', icon: Receipt },
    { id: 'projects', label: 'Proyek Kosan', icon: Building2 },
    { id: 'reports', label: 'Laporan Progres Harian', icon: ClipboardCheck },
    { id: 'photos', label: 'Foto Real-Time', icon: Camera },
    { id: 'ai', label: 'Asisten AI Elpix', icon: Sparkles, badge: 'AI' },
    { 
      id: 'users', 
      label: 'Master Data User', 
      icon: Users, 
      badge: currentUser?.role === 'Administrator' ? 'Admin' : 'Users',
      isAdminOnly: false 
    },
  ];

  return (
    <header className="bg-slate-900 text-white shadow-xl sticky top-0 z-40 border-b border-slate-800">
      {/* Top Banner */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between py-3 gap-3">
          
          {/* Logo & Company Name */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 to-orange-600 flex items-center justify-center shadow-lg shadow-orange-600/30 font-bold text-xl text-white tracking-wider">
              PX
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-lg tracking-tight bg-gradient-to-r from-amber-400 to-orange-400 bg-clip-text text-transparent whitespace-nowrap">
                  PT ELPIX GLOBAL VISION
                </span>
              </div>
              <p className="text-xs text-slate-400">Sistem Manajemen Proyek & Rencana Anggaran Biaya (RAB)</p>
            </div>
          </div>

          {/* Controls: Project Selector & User Profile */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Project Selector */}
            <div className="flex items-center bg-slate-800/80 rounded-lg p-1 border border-slate-700 min-w-[240px]">
              <span className="text-xs text-slate-400 px-2 font-medium hidden sm:inline shrink-0">Proyek Aktif:</span>
              <SearchableSelect
                options={[
                  { value: 'ALL', label: `🏢 Semua Proyek PT Elpix (${projects.length})` },
                  ...projects.map(p => ({
                    value: p.id,
                    label: `${p.code} - ${p.name}`,
                    subLabel: p.location || p.status
                  }))
                ]}
                value={selectedProjectId}
                onChange={setSelectedProjectId}
                placeholder="Cari Proyek..."
                searchPlaceholder="Ketik kode/nama proyek..."
                className="flex-1"
                required
              />
            </div>

            {/* Logged in User Menu */}
            {currentUser ? (
              <div className="relative">
                <button
                  id="user-profile-menu-btn"
                  onClick={() => setShowUserMenu(!showUserMenu)}
                  className="flex items-center gap-2.5 bg-slate-800 hover:bg-slate-700/80 text-slate-200 px-3 py-1.5 rounded-xl border border-slate-700 transition text-sm font-medium shadow-sm"
                >
                  <div className="w-6 h-6 rounded-full overflow-hidden bg-slate-950 border border-amber-500/50 flex-shrink-0">
                    <img src={currentUser.photoUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80'} alt="avatar" className="w-full h-full object-cover" />
                  </div>
                  <div className="text-left hidden sm:block">
                    <p className="text-xs font-bold text-slate-100 leading-tight truncate max-w-[140px]">{currentUser.fullName}</p>
                    <p className="text-[10px] text-amber-400 font-semibold">{currentUser.role}</p>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>

                {showUserMenu && (
                  <div className="absolute right-0 mt-2 w-72 bg-slate-800 border border-slate-700 rounded-2xl shadow-2xl z-50 p-3 animate-fade-in text-xs">
                    <div className="flex items-center gap-3 pb-3 border-b border-slate-700 mb-2">
                      <img src={currentUser.photoUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80'} alt="avatar" className="w-11 h-11 rounded-full object-cover border-2 border-amber-500/50" />
                      <div className="overflow-hidden">
                        <p className="font-bold text-slate-100 text-sm truncate">{currentUser.fullName}</p>
                        <p className="text-slate-400 font-mono text-[11px]">@{currentUser.username}</p>
                        <span className="inline-block mt-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] px-2 py-0.5 rounded-full font-bold">
                          {currentUser.role}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1.5 text-slate-300 py-1 border-b border-slate-700 mb-2">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Jabatan:</span>
                        <span className="font-semibold text-slate-200">{currentUser.position}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Email:</span>
                        <span className="font-semibold text-slate-200 truncate max-w-[150px]">{currentUser.email}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Status Akses:</span>
                        <span className="font-bold text-emerald-400">Aktif (Firebase Auth)</span>
                      </div>
                    </div>

                    <div className="space-y-1.5 mb-2">
                      <button
                        type="button"
                        onClick={() => {
                          setShowUserMenu(false);
                          setIsProfileModalOpen(true);
                        }}
                        className="w-full bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 py-2 px-3 rounded-xl font-bold flex items-center justify-center gap-2 transition"
                      >
                        <UserCog className="w-4 h-4 text-amber-400" /> Edit Profil & Foto Saya
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setShowUserMenu(false);
                          if (onLogout) onLogout();
                        }}
                        className="w-full bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 py-2 px-3 rounded-xl font-bold flex items-center justify-center gap-2 transition"
                      >
                        <LogOut className="w-4 h-4" /> Keluar dari Sistem (Logout)
                      </button>
                    </div>
                  </div>
                )}

                {/* User Profile Modal */}
                {currentUser && (
                  <UserProfileModal
                    isOpen={isProfileModalOpen}
                    onClose={() => setIsProfileModalOpen(false)}
                    currentUser={currentUser}
                    onSaveSuccess={(updated) => {
                      if (onUpdateCurrentUser) onUpdateCurrentUser(updated);
                    }}
                  />
                )}
              </div>
            ) : (
              /* Fallback Supervisor Dropdown if no currentUser */
              <div className="relative">
                <button
                  id="supervisor-selector-btn"
                  onClick={() => setShowSupDropdown(!showSupDropdown)}
                  className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-200 px-3 py-1.5 rounded-lg border border-slate-700 transition text-sm font-medium"
                >
                  <HardHat className="w-4 h-4 text-amber-400" />
                  <span className="truncate max-w-[150px] sm:max-w-[180px]">
                    {currentSupervisor.split(' (')[0]}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>

                {showSupDropdown && (
                  <div className="absolute right-0 mt-2 w-72 bg-slate-800 border border-slate-700 rounded-xl shadow-2xl z-50 p-2 py-2">
                    <div className="px-3 py-1.5 text-xs font-semibold text-slate-400 border-b border-slate-700/60 mb-1">
                      PILIH PENGAWAS / MANDOR PROYEK:
                    </div>
                    {supervisors.map((sup) => (
                      <button
                        key={sup}
                        onClick={() => {
                          setCurrentSupervisor(sup);
                          setShowSupDropdown(false);
                        }}
                        className={`w-full text-left px-3 py-2 rounded-lg text-sm transition flex items-center justify-between ${
                          currentSupervisor === sup
                            ? 'bg-amber-500/20 text-amber-400 font-semibold border border-amber-500/30'
                            : 'text-slate-300 hover:bg-slate-700/60'
                        }`}
                      >
                        <span>{sup}</span>
                        {currentSupervisor === sup && <span className="w-2 h-2 rounded-full bg-amber-400"></span>}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

          </div>

        </div>

        {/* Bottom Tabs Navigation */}
        <nav className="flex items-center gap-1 overflow-x-auto py-2 border-t border-slate-800/80 no-scrollbar">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`nav-tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition whitespace-nowrap ${
                  isActive
                    ? 'bg-amber-500 text-slate-950 font-bold shadow-lg shadow-amber-500/20'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-slate-950' : 'text-slate-400'}`} />
                <span>{tab.label}</span>
                {tab.badge && (
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-extrabold ${
                    isActive ? 'bg-slate-950 text-amber-400' : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                  }`}>
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
};
