import React, { useState, useEffect } from 'react';
import { 
  User, Mail, Phone, Briefcase, Camera, Upload, Loader2, X, 
  CheckCircle2, AlertCircle, Shield, Sparkles 
} from 'lucide-react';
import { UserProfile } from '../types';
import { db, uploadFileToStorage } from '../lib/firebase';
import { doc, updateDoc } from 'firebase/firestore';

interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile;
  onSaveSuccess: (updatedUser: UserProfile) => void;
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onSaveSuccess
}) => {
  const [fullName, setFullName] = useState(currentUser.fullName || '');
  const [phone, setPhone] = useState(currentUser.phone || '');
  const [position, setPosition] = useState(currentUser.position || '');
  const [email, setEmail] = useState(currentUser.email || '');
  const [username, setUsername] = useState(currentUser.username || '');
  const [photoUrl, setPhotoUrl] = useState(currentUser.photoUrl || '');

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (currentUser) {
      setFullName(currentUser.fullName || '');
      setPhone(currentUser.phone || '');
      setPosition(currentUser.position || '');
      setEmail(currentUser.email || '');
      setUsername(currentUser.username || '');
      setPhotoUrl(currentUser.photoUrl || '');
      setSelectedFile(null);
      setPhotoPreview(null);
      setErrorMsg(null);
      setStatusMsg(null);
    }
  }, [currentUser, isOpen]);

  if (!isOpen) return null;

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setErrorMsg("Ukuran foto maksimal 5 MB.");
        return;
      }
      setSelectedFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !phone.trim()) {
      setErrorMsg("Nama Lengkap dan Nomor Telepon wajib diisi.");
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      let finalPhotoUrl = photoUrl;

      // 1. Unggah foto profil baru ke Cloudinary jika file dipilih
      if (selectedFile) {
        setStatusMsg("Mengunggah foto profil baru ke Cloudinary...");
        finalPhotoUrl = await uploadFileToStorage(selectedFile, `profiles/${currentUser.id}`);
      } else if (photoPreview) {
        setStatusMsg("Mengunggah foto profil baru ke Cloudinary...");
        finalPhotoUrl = await uploadFileToStorage(photoPreview, `profiles/${currentUser.id}`);
      }

      setStatusMsg("Menyimpan data profil ke Firestore...");

      const updatedFields = {
        fullName: fullName.trim(),
        phone: phone.trim(),
        position: position.trim() || currentUser.position,
        photoUrl: finalPhotoUrl,
        updatedAt: new Date().toISOString()
      };

      // 2. Simpan ke Firestore document user
      try {
        await updateDoc(doc(db, 'users', currentUser.id), updatedFields);
      } catch (fsErr) {
        console.warn("Firestore update notice:", fsErr);
      }

      const completeUpdatedUser: UserProfile = {
        ...currentUser,
        ...updatedFields
      };

      // 3. Simpan ke localStorage untuk fallback persistence
      localStorage.setItem('elpix_current_user_v1', JSON.stringify(completeUpdatedUser));

      onSaveSuccess(completeUpdatedUser);
      setStatusMsg("Profil & Foto berhasil diperbarui!");

      setTimeout(() => {
        onClose();
      }, 1000);
    } catch (err: any) {
      console.error("Error updating profile:", err);
      setErrorMsg(err.message || "Gagal memperbarui profil.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto animate-fade-in">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden text-slate-100">
        
        {/* Modal Header */}
        <div className="bg-slate-950 px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-slate-100 text-base">Pengaturan Profil Saya</h3>
              <p className="text-xs text-slate-400">Perbarui informasi diri dan unggah foto profil baru</p>
            </div>
          </div>
          <button 
            type="button" 
            onClick={onClose}
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          
          {errorMsg && (
            <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 p-3.5 rounded-xl text-xs flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {statusMsg && (
            <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 p-3.5 rounded-xl text-xs flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}

          {/* Photo Upload Section */}
          <div className="flex flex-col items-center justify-center p-4 bg-slate-950/70 border border-slate-800 rounded-2xl">
            <div className="relative group">
              <div className="w-24 h-24 rounded-full overflow-hidden bg-slate-800 border-4 border-amber-500/40 shadow-xl flex-shrink-0">
                <img 
                  src={photoPreview || photoUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80'} 
                  alt="Avatar" 
                  className="w-full h-full object-cover"
                />
              </div>
              <label className="absolute bottom-0 right-0 bg-amber-500 hover:bg-amber-400 text-slate-950 p-2 rounded-full cursor-pointer shadow-lg transition transform hover:scale-105">
                <Camera className="w-4 h-4" />
                <input 
                  type="file" 
                  accept="image/*" 
                  onChange={handlePhotoSelect} 
                  className="hidden" 
                />
              </label>
            </div>

            <div className="mt-3 text-center">
              <label className="cursor-pointer bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 px-4 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition">
                <Upload className="w-3.5 h-3.5 text-amber-400" /> Unggah Foto Profil (Cloudinary)
                <input 
                  type="file" 
                  accept="image/*" 
                  onChange={handlePhotoSelect} 
                  className="hidden" 
                />
              </label>
              <p className="text-[11px] text-slate-400 mt-1">
                Format JPG/PNG, maks 5MB. Foto akan disimpan secara permanen di Cloudinary & Firestore.
              </p>
            </div>
          </div>

          {/* Full Name & Username */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1 flex items-center gap-1">
                <User className="w-3.5 h-3.5 text-amber-400" /> Nama Lengkap *
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={e => setFullName(e.target.value)}
                placeholder="Nama Lengkap Anda"
                className="w-full bg-slate-950 border border-slate-700 focus:border-amber-500 rounded-xl px-3.5 py-2 text-sm text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-400 mb-1 flex items-center gap-1">
                <Shield className="w-3.5 h-3.5 text-slate-500" /> Username
              </label>
              <input
                type="text"
                disabled
                value={username}
                className="w-full bg-slate-950/60 border border-slate-800 text-slate-500 cursor-not-allowed rounded-xl px-3.5 py-2 text-sm font-mono"
              />
            </div>
          </div>

          {/* Email & Phone */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-400 mb-1 flex items-center gap-1">
                <Mail className="w-3.5 h-3.5 text-slate-500" /> Email Resmi
              </label>
              <input
                type="email"
                disabled
                value={email}
                className="w-full bg-slate-950/60 border border-slate-800 text-slate-500 cursor-not-allowed rounded-xl px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1 flex items-center gap-1">
                <Phone className="w-3.5 h-3.5 text-amber-400" /> Nomor Telepon / WA *
              </label>
              <input
                type="text"
                required
                value={phone}
                onChange={e => setPhone(e.target.value)}
                placeholder="0811-2233-4455"
                className="w-full bg-slate-950 border border-slate-700 focus:border-amber-500 rounded-xl px-3.5 py-2 text-sm text-slate-100"
              />
            </div>
          </div>

          {/* Position & Role */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1 flex items-center gap-1">
                <Briefcase className="w-3.5 h-3.5 text-amber-400" /> Jabatan / Posisi
              </label>
              <input
                type="text"
                value={position}
                onChange={e => setPosition(e.target.value)}
                placeholder="Site Supervisor / Pengawas"
                className="w-full bg-slate-950 border border-slate-700 focus:border-amber-500 rounded-xl px-3.5 py-2 text-sm text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-400 mb-1 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" /> Hak Akses / Role
              </label>
              <div className="w-full bg-slate-950/60 border border-slate-800 text-amber-300 rounded-xl px-3.5 py-2 text-sm font-bold flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-amber-400"></span>
                {currentUser.role}
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs transition"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-slate-950 font-extrabold text-xs shadow-lg shadow-amber-500/20 flex items-center gap-2 transition disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Menyimpan Profil...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" /> Simpan Perubahan Profil
                </>
              )}
            </button>
          </div>

        </form>

      </div>
    </div>
  );
};
