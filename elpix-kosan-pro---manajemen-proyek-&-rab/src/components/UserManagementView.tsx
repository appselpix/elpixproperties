import React, { useState } from 'react';
import { SearchableSelect } from './SearchableSelect';
import { 
  Users, UserPlus, Edit2, Trash2, Key, ShieldCheck, Check, X, Search, 
  Filter, AlertTriangle, Mail, Phone, Briefcase, Camera, Upload, Loader2,
  FolderGit2, CheckCircle2, ShieldAlert, Eye, EyeOff
} from 'lucide-react';
import { UserProfile, UserRole, KosanProject } from '../types';
import { auth, db, uploadFileToStorage, createAuthUserAsAdmin } from '../lib/firebase';
import { sendPasswordResetEmail } from 'firebase/auth';
import { doc, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';

interface UserManagementViewProps {
  users: UserProfile[];
  projects: KosanProject[];
  currentUser: UserProfile;
  onRefreshUsers: () => void;
}

export const UserManagementView: React.FC<UserManagementViewProps> = ({
  users,
  projects,
  currentUser,
  onRefreshUsers
}) => {
  const canEdit = currentUser?.role === 'Administrator' || currentUser?.role === 'Supervisor';
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Form State
  const [formData, setFormData] = useState<Partial<UserProfile> & { password?: string }>({
    fullName: '',
    username: '',
    email: '',
    password: '',
    phone: '',
    position: 'Site Supervisor',
    role: 'Supervisor' as UserRole,
    photoUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
    isActive: true,
    assignedProjects: []
  });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(null);

  // Reset notifications after 5 seconds
  const notifySuccess = (msg: string) => {
    setSuccessMsg(msg);
    setErrorMsg(null);
    setTimeout(() => setSuccessMsg(null), 5000);
  };

  const notifyError = (msg: string) => {
    setErrorMsg(msg);
    setSuccessMsg(null);
  };

  // Open Create Modal
  const handleOpenCreate = () => {
    if (!canEdit) {
      notifyError("🔒 Akses Ditolak: Role Viewer dilarang menambah pengguna baru.");
      return;
    }
    setModalMode('create');
    setFormData({
      fullName: '',
      username: '',
      email: '',
      password: '',
      phone: '',
      position: 'Site Supervisor',
      role: 'Supervisor' as UserRole,
      photoUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
      isActive: true,
      assignedProjects: projects.map(p => p.id)
    });
    setSelectedFile(null);
    setPreviewPhoto(null);
    setIsModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (user: UserProfile) => {
    if (!canEdit) {
      notifyError("🔒 Akses Ditolak: Role Viewer dilarang mengedit pengguna.");
      return;
    }
    setModalMode('edit');
    setFormData({ ...user });
    setSelectedFile(null);
    setPreviewPhoto(null);
    setIsModalOpen(true);
  };

  // Handle Photo selection in Modal
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        notifyError("Ukuran foto maksimal 5 MB.");
        return;
      }
      setSelectedFile(file);
      const reader = new FileReader();
      reader.onloadend = () => setPreviewPhoto(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  // Toggle assigned project
  const toggleProject = (projId: string) => {
    const current = formData.assignedProjects || [];
    if (current.includes(projId)) {
      setFormData({ ...formData, assignedProjects: current.filter(id => id !== projId) });
    } else {
      setFormData({ ...formData, assignedProjects: [...current, projId] });
    }
  };

  // Handle Submit (Create or Update)
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const { fullName, username, email, password, phone, position, role, isActive, assignedProjects } = formData;
    if (!fullName || !username || !email || !phone) {
      notifyError("Semua kolom bertanda bintang wajib diisi.");
      return;
    }

    setLoading(true);
    try {
      // 1. Cek duplikasi username (jika create baru atau ganti username)
      const existingUser = users.find(u => u.username.toLowerCase() === username.toLowerCase() && u.id !== formData.id);
      if (existingUser) {
        throw new Error(`Username "${username}" sudah digunakan oleh ${existingUser.fullName}.`);
      }

      let finalPhotoUrl = formData.photoUrl || '';

      if (modalMode === 'create') {
        if (!password || password.length < 6) {
          throw new Error("Untuk pembuatan user baru, Password minimal 6 karakter.");
        }

        // Buat akun Firebase Auth menggunakan admin secondary app
        notifySuccess("Membuat akun di Firebase Authentication...");
        const newUid = await createAuthUserAsAdmin(email.trim(), password);

        // Unggah foto jika ada
        if (selectedFile) {
          notifySuccess("Mengunggah foto profil ke Cloudinary...");
          finalPhotoUrl = await uploadFileToStorage(selectedFile, `profiles/${newUid}`);
        } else if (previewPhoto) {
          notifySuccess("Mengunggah foto profil ke Cloudinary...");
          finalPhotoUrl = await uploadFileToStorage(previewPhoto, `profiles/${newUid}`);
        }

        const newUserProfile: UserProfile = {
          id: newUid,
          fullName: fullName.trim(),
          username: username.trim(),
          email: email.trim(),
          phone: phone.trim(),
          position: position?.trim() || 'Staff',
          role: role || 'Supervisor',
          photoUrl: finalPhotoUrl,
          isActive: isActive !== undefined ? isActive : true,
          assignedProjects: assignedProjects && assignedProjects.length > 0 ? assignedProjects : projects.map(p => p.id),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };

        await setDoc(doc(db, 'users', newUid), newUserProfile);
        notifySuccess(`User baru "${newUserProfile.fullName}" berhasil ditambahkan ke tabel Users!`);
      } else if (modalMode === 'edit' && formData.id) {
        // Edit mode
        if (selectedFile) {
          notifySuccess("Mengunggah foto profil baru ke Cloudinary...");
          finalPhotoUrl = await uploadFileToStorage(selectedFile, `profiles/${formData.id}`);
        } else if (previewPhoto) {
          notifySuccess("Mengunggah foto profil baru ke Cloudinary...");
          finalPhotoUrl = await uploadFileToStorage(previewPhoto, `profiles/${formData.id}`);
        }

        const updatedData: Partial<UserProfile> = {
          fullName: fullName.trim(),
          username: username.trim(),
          email: email.trim(),
          phone: phone.trim(),
          position: position?.trim() || 'Staff',
          role: role || 'Supervisor',
          photoUrl: finalPhotoUrl,
          isActive: isActive !== undefined ? isActive : true,
          assignedProjects: assignedProjects || [],
          updatedAt: new Date().toISOString()
        };

        await updateDoc(doc(db, 'users', formData.id), updatedData);
        notifySuccess(`User "${fullName}" berhasil diperbarui!`);
      }

      setIsModalOpen(false);
      onRefreshUsers();
    } catch (err: any) {
      console.error("User management error:", err);
      notifyError(err.message || "Gagal menyimpan data pengguna.");
    } finally {
      setLoading(false);
    }
  };

  // Toggle Active/Inactive status directly from table
  const handleToggleStatus = async (user: UserProfile) => {
    if (!canEdit) {
      notifyError("🔒 Akses Ditolak: Role Viewer dilarang mengubah status akun.");
      return;
    }
    if (user.id === currentUser.id && user.isActive) {
      notifyError("Anda tidak dapat menonaktifkan akun Administrator Anda sendiri saat sedang login.");
      return;
    }

    try {
      const newStatus = !user.isActive;
      await updateDoc(doc(db, 'users', user.id), {
        isActive: newStatus,
        updatedAt: new Date().toISOString()
      });
      notifySuccess(`Status user "${user.fullName}" berhasil diubah menjadi ${newStatus ? 'AKTIF' : 'NONAKTIF'}.`);
      onRefreshUsers();
    } catch (err: any) {
      notifyError(`Gagal mengubah status: ${err.message}`);
    }
  };

  // Reset Password via Firebase Auth
  const handleResetPassword = async (user: UserProfile) => {
    if (!canEdit) {
      notifyError("🔒 Akses Ditolak: Role Viewer dilarang me-reset password pengguna lain.");
      return;
    }
    if (!window.confirm(`Kirim email reset password ke "${user.email}" (${user.fullName})?`)) return;

    try {
      await sendPasswordResetEmail(auth, user.email);
      notifySuccess(`Email instruksi reset password berhasil dikirim ke ${user.email} (Firebase Auth).`);
    } catch (err: any) {
      notifyError(`Gagal mengirim email reset: ${err.message}`);
    }
  };

  // Delete User
  const handleDeleteUser = async (user: UserProfile) => {
    if (!canEdit) {
      notifyError("🔒 Akses Ditolak: Role Viewer dilarang menghapus pengguna.");
      return;
    }
    if (user.id === currentUser.id) {
      notifyError("Anda tidak dapat menghapus akun Anda sendiri saat sedang aktif login.");
      return;
    }

    if (!window.confirm(`Yakin ingin MENGHAPUS PERMANEN user "${user.fullName}" (${user.username}) dari tabel Users?`)) return;

    try {
      await deleteDoc(doc(db, 'users', user.id));
      notifySuccess(`User "${user.fullName}" telah dihapus dari tabel Users Firestore.`);
      onRefreshUsers();
    } catch (err: any) {
      notifyError(`Gagal menghapus user: ${err.message}`);
    }
  };

  // Filter & Search
  const filteredUsers = users.filter(u => {
    const matchSearch = 
      u.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.position.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchRole = roleFilter === 'ALL' || u.role === roleFilter;
    const matchStatus = statusFilter === 'ALL' || 
      (statusFilter === 'ACTIVE' && u.isActive) || 
      (statusFilter === 'INACTIVE' && !u.isActive);

    return matchSearch && matchRole && matchStatus;
  });

  return (
    <div className="space-y-6 pb-12">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-900 to-amber-950/40 border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-xl relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 relative z-10">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-bold mb-3">
              <ShieldCheck className="w-3.5 h-3.5" /> Master Data Administrator
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-100 tracking-tight">
              Manajemen Pengguna Sistem (Users Table)
            </h1>
            <p className="text-sm text-slate-400 mt-1 max-w-2xl">
              Kelola seluruh akun pengawas lapangan, manajer proyek, dan direksi. Kredensial login terintegrasi penuh dengan <strong>Firebase Authentication & Storage</strong>.
            </p>
          </div>

          <button
            onClick={handleOpenCreate}
            className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-slate-950 font-black px-5 py-3.5 rounded-xl shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 text-sm transition self-start sm:self-center"
          >
            <UserPlus className="w-4 h-4" /> Tambah User Baru
          </button>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-8 pt-6 border-t border-slate-800/80">
          <div className="bg-slate-950/50 border border-slate-800/60 p-3.5 rounded-xl">
            <span className="text-xs text-slate-400 font-medium">Total Pengguna</span>
            <p className="text-2xl font-black text-slate-100 mt-1">{users.length} <span className="text-xs font-normal text-slate-500">akun</span></p>
          </div>
          <div className="bg-slate-950/50 border border-slate-800/60 p-3.5 rounded-xl">
            <span className="text-xs text-amber-400 font-medium">Administrator</span>
            <p className="text-2xl font-black text-amber-400 mt-1">{users.filter(u => u.role === 'Administrator').length} <span className="text-xs font-normal text-slate-500">orang</span></p>
          </div>
          <div className="bg-slate-950/50 border border-slate-800/60 p-3.5 rounded-xl">
            <span className="text-xs text-blue-400 font-medium">Supervisor Lapangan</span>
            <p className="text-2xl font-black text-blue-400 mt-1">{users.filter(u => u.role === 'Supervisor').length} <span className="text-xs font-normal text-slate-500">orang</span></p>
          </div>
          <div className="bg-slate-950/50 border border-slate-800/60 p-3.5 rounded-xl">
            <span className="text-xs text-emerald-400 font-medium">Akun Aktif</span>
            <p className="text-2xl font-black text-emerald-400 mt-1">{users.filter(u => u.isActive).length} <span className="text-xs font-normal text-slate-500">aktif</span></p>
          </div>
        </div>
      </div>

      {/* Notifications */}
      {errorMsg && (
        <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 p-4 rounded-xl text-sm flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-400 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-bold">Informasi Kesalahan</p>
            <p className="text-xs text-rose-300/90 mt-0.5">{errorMsg}</p>
          </div>
        </div>
      )}
      {successMsg && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 p-4 rounded-xl text-sm flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-bold">Berhasil</p>
            <p className="text-xs mt-0.5">{successMsg}</p>
          </div>
        </div>
      )}

      {/* Filter & Search Toolbar */}
      <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Cari nama, username, email, jabatan..."
            className="w-full bg-slate-950 border border-slate-700 focus:border-amber-500 rounded-lg pl-10 pr-4 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="min-w-[150px]">
            <SearchableSelect
              options={[
                { value: 'ALL', label: 'Semua Role' },
                { value: 'Administrator', label: 'Administrator' },
                { value: 'Supervisor', label: 'Supervisor' },
                { value: 'Viewer', label: 'Viewer / Direksi' }
              ]}
              value={roleFilter}
              onChange={setRoleFilter}
              placeholder="Filter Role..."
              searchPlaceholder="Ketik role..."
            />
          </div>

          <div className="min-w-[150px]">
            <SearchableSelect
              options={[
                { value: 'ALL', label: 'Semua Status' },
                { value: 'ACTIVE', label: 'Aktif saja' },
                { value: 'INACTIVE', label: 'Nonaktif saja' }
              ]}
              value={statusFilter}
              onChange={setStatusFilter}
              placeholder="Filter Status..."
              searchPlaceholder="Ketik status..."
            />
          </div>
        </div>
      </div>

      {/* Users Table / List */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-950/80 border-b border-slate-800 text-slate-400 text-[11px] uppercase tracking-wider">
                <th className="py-4 px-6 font-bold">Pengguna & Username</th>
                <th className="py-4 px-6 font-bold">Jabatan & Role</th>
                <th className="py-4 px-6 font-bold">Kontak & Email</th>
                <th className="py-4 px-6 font-bold">Proyek Diikuti</th>
                <th className="py-4 px-6 font-bold text-center">Status Akses</th>
                <th className="py-4 px-6 font-bold text-right">Aksi Manajemen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-xs">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    Tidak ada pengguna yang sesuai dengan kriteria pencarian Anda.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => {
                  const assignedProjNames = projects
                    .filter(p => user.assignedProjects?.includes(p.id))
                    .map(p => p.code);

                  return (
                    <tr key={user.id} className="hover:bg-slate-800/40 transition group">
                      {/* User Profile Info */}
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-3.5">
                          <div className="w-10 h-10 rounded-full overflow-hidden bg-slate-800 flex-shrink-0 border border-slate-700 shadow-sm relative">
                            <img src={user.photoUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80'} alt={user.fullName} className="w-full h-full object-cover" />
                            <div className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-slate-900 ${user.isActive ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                          </div>
                          <div>
                            <p className="font-bold text-slate-100 text-sm flex items-center gap-1.5">
                              {user.fullName}
                              {user.id === currentUser.id && (
                                <span className="bg-amber-500/20 text-amber-400 text-[10px] px-1.5 py-0.5 rounded font-bold">Anda</span>
                              )}
                            </p>
                            <p className="text-slate-400 text-[11px] font-mono mt-0.5">@{user.username}</p>
                          </div>
                        </div>
                      </td>

                      {/* Position & Role Badge */}
                      <td className="py-4 px-6">
                        <p className="font-semibold text-slate-200">{user.position}</p>
                        <div className="mt-1">
                          {user.role === 'Administrator' && (
                            <span className="bg-amber-500/10 border border-amber-500/30 text-amber-400 text-[10px] px-2 py-0.5 rounded-full font-bold inline-flex items-center gap-1">
                              <ShieldCheck className="w-3 h-3" /> Administrator
                            </span>
                          )}
                          {user.role === 'Supervisor' && (
                            <span className="bg-blue-500/10 border border-blue-500/30 text-blue-400 text-[10px] px-2 py-0.5 rounded-full font-bold">
                              Supervisor
                            </span>
                          )}
                          {user.role === 'Viewer' && (
                            <span className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[10px] px-2 py-0.5 rounded-full font-bold">
                              Viewer
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Contact */}
                      <td className="py-4 px-6 text-slate-300">
                        <div className="flex items-center gap-1.5">
                          <Mail className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
                          <span className="truncate max-w-[160px]">{user.email}</span>
                        </div>
                        <div className="flex items-center gap-1.5 mt-1 text-slate-400">
                          <Phone className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
                          <span>{user.phone}</span>
                        </div>
                      </td>

                      {/* Projects Assigned */}
                      <td className="py-4 px-6">
                        <div className="flex flex-wrap gap-1 max-w-[180px]">
                          {assignedProjNames.length > 0 ? (
                            assignedProjNames.map((code, idx) => (
                              <span key={idx} className="bg-slate-950 border border-slate-800 text-slate-300 text-[10px] px-1.5 py-0.5 rounded font-mono">
                                {code}
                              </span>
                            ))
                          ) : (
                            <span className="text-slate-500 italic text-[11px]">Semua Proyek</span>
                          )}
                        </div>
                      </td>

                      {/* Status Toggle */}
                      <td className="py-4 px-6 text-center">
                        <button
                          onClick={() => handleToggleStatus(user)}
                          title={user.isActive ? "Klik untuk menonaktifkan" : "Klik untuk mengaktifkan"}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold transition border ${
                            user.isActive
                              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20'
                              : 'bg-rose-500/10 border-rose-500/30 text-rose-400 hover:bg-rose-500/20'
                          }`}
                        >
                          {user.isActive ? (
                            <>
                              <Check className="w-3 h-3" /> Aktif
                            </>
                          ) : (
                            <>
                              <X className="w-3 h-3" /> Nonaktif
                            </>
                          )}
                        </button>
                      </td>

                      {/* Actions */}
                      <td className="py-4 px-6 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Edit */}
                          <button
                            onClick={() => handleOpenEdit(user)}
                            title="Edit Data User"
                            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition border border-slate-700"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>

                          {/* Reset Password */}
                          <button
                            onClick={() => handleResetPassword(user)}
                            title="Kirim Email Reset Password (Firebase Auth)"
                            className="p-2 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30 transition"
                          >
                            <Key className="w-3.5 h-3.5" />
                          </button>

                          {/* Delete */}
                          <button
                            onClick={() => handleDeleteUser(user)}
                            title="Hapus Pengguna"
                            disabled={user.id === currentUser.id}
                            className={`p-2 rounded-lg border transition ${
                              user.id === currentUser.id
                                ? 'bg-slate-900 border-slate-800 text-slate-600 cursor-not-allowed'
                                : 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border-rose-500/30'
                            }`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* CREATE / EDIT MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between mb-6 border-b border-slate-800 pb-4">
              <div>
                <h3 className="font-black text-lg text-slate-100 flex items-center gap-2">
                  {modalMode === 'create' ? <UserPlus className="w-5 h-5 text-amber-400" /> : <Edit2 className="w-5 h-5 text-amber-400" />}
                  {modalMode === 'create' ? 'Tambah Pengguna Baru' : 'Edit Profil Pengguna'}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {modalMode === 'create' ? 'Akun baru akan otomatis didaftarkan pada Firebase Auth.' : `Memperbarui data profil ${formData.fullName}`}
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-300 mb-1">Nama Lengkap *</label>
                  <input
                    type="text"
                    required
                    value={formData.fullName || ''}
                    onChange={e => setFormData({ ...formData, fullName: e.target.value })}
                    placeholder="Ir. Hendra Wijaya"
                    className="w-full bg-slate-950 border border-slate-700 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-slate-100"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-300 mb-1">Username (Unik) *</label>
                  <input
                    type="text"
                    required
                    disabled={modalMode === 'edit'} // Username disarankan tidak diubah untuk konsistensi, atau boleh jika admin mau
                    value={formData.username || ''}
                    onChange={e => setFormData({ ...formData, username: e.target.value.toLowerCase().replace(/\s+/g, '_') })}
                    placeholder="hendra_elpix"
                    className="w-full bg-slate-950 border border-slate-700 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-slate-100 disabled:opacity-50"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-300 mb-1">Alamat Email (Untuk Login) *</label>
                  <input
                    type="email"
                    required
                    disabled={modalMode === 'edit'}
                    value={formData.email || ''}
                    onChange={e => setFormData({ ...formData, email: e.target.value })}
                    placeholder="hendra@elpix.co.id"
                    className="w-full bg-slate-950 border border-slate-700 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-slate-100 disabled:opacity-50"
                  />
                </div>

                {modalMode === 'create' && (
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">Password Awal * (Min 6 Karakter)</label>
                    <div className="relative">
                      <input
                        type={showPassword ? "text" : "password"}
                        required={modalMode === 'create'}
                        minLength={6}
                        value={formData.password || ''}
                        onChange={e => setFormData({ ...formData, password: e.target.value })}
                        placeholder="••••••••"
                        className="w-full bg-slate-950 border border-slate-700 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-slate-100 pr-11"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 p-1 rounded-md"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-bold text-slate-300 mb-1">Nomor HP *</label>
                  <input
                    type="text"
                    required
                    value={formData.phone || ''}
                    onChange={e => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="0811-2233-4455"
                    className="w-full bg-slate-950 border border-slate-700 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-slate-100"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-300 mb-1">Jabatan *</label>
                  <input
                    type="text"
                    required
                    value={formData.position || ''}
                    onChange={e => setFormData({ ...formData, position: e.target.value })}
                    placeholder="Project Manager / Supervisor"
                    className="w-full bg-slate-950 border border-slate-700 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-slate-100"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-300 mb-1">Role Hak Akses *</label>
                  <SearchableSelect
                    options={[
                      { value: 'Administrator', label: 'Administrator (Akses Penuh)' },
                      { value: 'Supervisor', label: 'Supervisor (Input Laporan & Foto)' },
                      { value: 'Viewer', label: 'Viewer / Direksi (Lihat Laporan)' }
                    ]}
                    value={formData.role || 'Supervisor'}
                    onChange={val => setFormData({ ...formData, role: val as UserRole })}
                    placeholder="Pilih Role..."
                    searchPlaceholder="Cari role..."
                    required
                  />
                </div>
              </div>

              {/* Status Aktif Toggle in Edit */}
              <div className="flex items-center gap-3 pt-1">
                <label className="font-bold text-slate-300">Status Akun:</label>
                <label className="inline-flex items-center cursor-pointer gap-2">
                  <input
                    type="checkbox"
                    checked={formData.isActive || false}
                    onChange={e => setFormData({ ...formData, isActive: e.target.checked })}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500 relative"></div>
                  <span className={`font-semibold ${formData.isActive ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {formData.isActive ? 'Aktif (Dapat Login)' : 'Nonaktif (Dilarang Login)'}
                  </span>
                </label>
              </div>

              {/* Foto Profil Upload to Cloudinary */}
              <div>
                <label className="block font-bold text-slate-300 mb-1 flex items-center gap-1">
                  <Camera className="w-3.5 h-3.5 text-amber-400" /> Foto Profil (Cloudinary Upload)
                </label>
                <div className="flex items-center gap-4 bg-slate-950 border border-slate-800 p-3 rounded-xl">
                  <div className="w-12 h-12 rounded-full overflow-hidden bg-slate-800 flex-shrink-0 border-2 border-amber-500/40">
                    <img 
                      src={previewPhoto || formData.photoUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80'} 
                      alt="avatar" 
                      className="w-full h-full object-cover" 
                    />
                  </div>
                  <div className="flex-1">
                    <label className="cursor-pointer bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 px-3 py-1.5 rounded-lg font-semibold inline-flex items-center gap-1.5 transition">
                      <Upload className="w-3.5 h-3.5 text-amber-400" /> Pilih File Foto dari Perangkat
                      <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
                    </label>
                    <p className="text-[11px] text-slate-400 mt-1">File akan diunggah secara otomatis ke Cloudinary.</p>
                  </div>
                </div>
              </div>

              {/* Assigned Projects Checkbox */}
              <div>
                <label className="block font-bold text-slate-300 mb-1.5 flex items-center gap-1">
                  <FolderGit2 className="w-3.5 h-3.5 text-amber-400" /> Proyek yang Diikuti
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-32 overflow-y-auto bg-slate-950 border border-slate-800 p-3 rounded-xl">
                  {projects.map(proj => {
                    const isChecked = formData.assignedProjects?.includes(proj.id) || false;
                    return (
                      <label
                        key={proj.id}
                        className={`flex items-center gap-2 p-2 rounded-lg cursor-pointer border transition ${
                          isChecked ? 'bg-amber-500/10 border-amber-500/40 text-amber-200 font-semibold' : 'border-slate-800 text-slate-400 hover:bg-slate-900'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleProject(proj.id)}
                          className="rounded border-slate-700 text-amber-500 focus:ring-amber-500"
                        />
                        <span className="truncate">{proj.name} ({proj.code})</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Buttons */}
              <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 rounded-xl font-bold text-slate-300 transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-6 py-2.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-slate-950 font-black rounded-xl shadow-lg shadow-amber-500/20 transition flex items-center gap-2"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> Menyimpan Data...
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" /> {modalMode === 'create' ? 'Simpan & Buat User' : 'Simpan Perubahan'}
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
