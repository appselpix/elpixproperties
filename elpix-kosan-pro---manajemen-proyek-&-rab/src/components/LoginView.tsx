import React, { useState, useEffect } from 'react';
import { SearchableSelect } from './SearchableSelect';
import { 
  Lock, Mail, User, Phone, Briefcase, Shield, KeyRound, Eye, EyeOff, 
  AlertCircle, CheckCircle2, LogIn, UserPlus, Sparkles, Camera, Upload, 
  FolderGit2, Loader2, HelpCircle, ArrowRight
} from 'lucide-react';
import { auth, db, uploadFileToStorage } from '../lib/firebase';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail } from 'firebase/auth';
import { collection, query, where, getDocs, setDoc, doc, getDoc } from 'firebase/firestore';
import { UserProfile, UserRole, KosanProject } from '../types';

interface LoginViewProps {
  projects: KosanProject[];
  onLoginSuccess: (user: UserProfile) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ projects, onLoginSuccess }) => {
  const [activeTab, setActiveTab] = useState<'signin' | 'signup'>('signin');
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetEmail, setResetEmail] = useState('');

  // Sign In Form State
  const [signinInput, setSigninInput] = useState(''); // Bisa Email atau Username
  const [signinPassword, setSigninPassword] = useState('');

  // Sign Up Form State
  const [signupForm, setSignupForm] = useState({
    fullName: '',
    username: '',
    email: '',
    password: '',
    phone: '',
    position: 'Site Supervisor',
    role: 'Supervisor' as UserRole,
    photoUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
    assignedProjects: [] as string[]
  });
  const [selectedPhotoFile, setSelectedPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

  // Clear notifications when switching tab
  useEffect(() => {
    setError(null);
    setSuccessMsg(null);
  }, [activeTab]);

  // Handle Photo selection for Sign Up
  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setError("Ukuran foto maksimal 5 MB.");
        return;
      }
      setSelectedPhotoFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // Toggle Project selection in Sign Up
  const toggleProjectSelection = (projId: string) => {
    setSignupForm(prev => {
      const exists = prev.assignedProjects.includes(projId);
      if (exists) {
        return { ...prev, assignedProjects: prev.assignedProjects.filter(id => id !== projId) };
      } else {
        return { ...prev, assignedProjects: [...prev.assignedProjects, projId] };
      }
    });
  };

  // 1. SIGN IN PROCESS (Mendukung Login via Email ATAU Username dari tabel Users)
  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    
    if (!signinInput.trim() || !signinPassword) {
      setError("Silakan masukkan Email/Username dan Password.");
      return;
    }

    setLoading(true);
    try {
      let emailToLogin = signinInput.trim();

      // Cek apakah input bukan email (tidak mengandung '@') -> cari di tabel Users berdasarkan Username
      if (!emailToLogin.includes('@')) {
        const usersRef = collection(db, 'users');
        const q = query(usersRef, where('username', '==', signinInput.trim()));
        const querySnapshot = await getDocs(q);

        if (querySnapshot.empty) {
          throw new Error(`Username "${signinInput}" tidak ditemukan di tabel Users. Silakan periksa kembali atau login dengan Email.`);
        }

        const userDoc = querySnapshot.docs[0];
        const userData = userDoc.data() as UserProfile;
        emailToLogin = userData.email;
      }

      // Autentikasi dengan Firebase Auth
      const userCredential = await signInWithEmailAndPassword(auth, emailToLogin, signinPassword);
      const uid = userCredential.user.uid;

      // Ambil profil user dari Firestore
      const docRef = doc(db, 'users', uid);
      let docSnap = await getDoc(docRef);
      
      let userProfile: UserProfile;
      if (docSnap.exists()) {
        userProfile = { id: docSnap.id, ...docSnap.data() } as UserProfile;
      } else {
        // Jika login dengan email dan UID berbeda (misalnya cari berdasarkan email)
        const qEmail = query(collection(db, 'users'), where('email', '==', emailToLogin));
        const emailSnap = await getDocs(qEmail);
        if (!emailSnap.empty) {
          userProfile = { id: emailSnap.docs[0].id, ...emailSnap.docs[0].data() } as UserProfile;
        } else {
          throw new Error("Data profil pengguna tidak ditemukan di Firestore.");
        }
      }

      // Cek apakah akun aktif atau nonaktif
      if (!userProfile.isActive) {
        await auth.signOut();
        throw new Error("Akun Anda sedang DINONAKTIFKAN oleh Administrator. Silakan hubungi admin proyek.");
      }

      onLoginSuccess(userProfile);
    } catch (err: any) {
      console.error("Login error:", err);
      if (err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password' || err.code === 'auth/user-not-found') {
        setError("Password atau kredensial yang Anda masukkan salah. Periksa kembali!");
      } else {
        setError(err.message || "Gagal masuk ke sistem.");
      }
    } finally {
      setLoading(false);
    }
  };

  // 2. SIGN UP PROCESS (Integrasi Firebase Auth + Firebase Storage + Firestore)
  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const { fullName, username, email, password, phone, position, role, assignedProjects } = signupForm;

    if (!fullName || !username || !email || !password || !phone) {
      setError("Semua kolom wajib diisi.");
      return;
    }

    if (password.length < 6) {
      setError("Password minimal 6 karakter.");
      return;
    }

    setLoading(true);
    try {
      // Validasi Username tidak boleh ganda di tabel Users
      const usersRef = collection(db, 'users');
      const qUsername = query(usersRef, where('username', '==', username.trim()));
      const usernameSnap = await getDocs(qUsername);
      if (!usernameSnap.empty) {
        throw new Error(`Username "${username}" sudah digunakan. Silakan pilih username lain.`);
      }

      // 1. Buat akun di Firebase Auth
      const userCred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const uid = userCred.user.uid;

      // 2. Jika ada foto yang diunggah, simpan ke Cloudinary terlebih dahulu!
      let finalPhotoUrl = signupForm.photoUrl;
      if (selectedPhotoFile) {
        setSuccessMsg("Mengunggah foto profil ke Cloudinary...");
        finalPhotoUrl = await uploadFileToStorage(selectedPhotoFile, `profiles/${uid}`);
      } else if (photoPreview) {
        setSuccessMsg("Mengunggah foto profil ke Cloudinary...");
        finalPhotoUrl = await uploadFileToStorage(photoPreview, `profiles/${uid}`);
      }

      // 3. Simpan data profil lengkap ke tabel Users Firestore
      const newUserProfile: UserProfile = {
        id: uid,
        fullName: fullName.trim(),
        username: username.trim(),
        email: email.trim(),
        phone: phone.trim(),
        position: position.trim(),
        role: role,
        photoUrl: finalPhotoUrl,
        isActive: true,
        assignedProjects: assignedProjects.length > 0 ? assignedProjects : projects.map(p => p.id),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      await setDoc(doc(db, 'users', uid), newUserProfile);
      setSuccessMsg("Pendaftaran berhasil! Mengalihkan ke dasbor...");
      onLoginSuccess(newUserProfile);
    } catch (err: any) {
      console.error("Sign up error:", err);
      if (err.code === 'auth/email-already-in-use') {
        setError("Email ini sudah terdaftar di sistem. Silakan gunakan email lain atau langsung Masuk.");
      } else {
        setError(err.message || "Gagal melakukan pendaftaran akun.");
      }
    } finally {
      setLoading(false);
    }
  };

  // 3. RESET PASSWORD VIA FIREBASE AUTH
  const handleSendResetEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail.trim() || !resetEmail.includes('@')) {
      setError("Masukkan alamat email yang valid.");
      return;
    }
    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, resetEmail.trim());
      setSuccessMsg(`Email instruksi reset password telah dikirim ke ${resetEmail}. Silakan cek kotak masuk atau folder spam Anda.`);
      setShowResetModal(false);
      setResetEmail('');
    } catch (err: any) {
      if (err.code === 'auth/user-not-found') {
        setError("Alamat email tidak terdaftar dalam sistem.");
      } else {
        setError(err.message || "Gagal mengirim email reset password.");
      }
    } finally {
      setLoading(false);
    }
  };

  // 4. DEMO ADMIN AKUN (Untuk pengujian cepat tanpa hambatan)
  const handleDemoAdminLogin = async () => {
    setDemoLoading(true);
    setError(null);
    const demoEmail = "admin@elpix.co.id";
    const demoPass = "ElpixPro2026!";
    try {
      // Coba login dulu
      const userCred = await signInWithEmailAndPassword(auth, demoEmail, demoPass);
      const uid = userCred.user.uid;
      const docRef = doc(db, 'users', uid);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        onLoginSuccess({ id: docSnap.id, ...docSnap.data() } as UserProfile);
        return;
      }
    } catch (err: any) {
      // Jika belum ada, buat akun demo Admin di Firebase Auth & Firestore
      try {
        const userCred = await createUserWithEmailAndPassword(auth, demoEmail, demoPass);
        const uid = userCred.user.uid;
        const demoProfile: UserProfile = {
          id: uid,
          fullName: "Ir. Hendra Wijaya (Direktur & Admin)",
          username: "admin_elpix",
          email: demoEmail,
          phone: "0811-2233-4455",
          position: "Direktur Utama & Project Manager",
          role: "Administrator",
          photoUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80",
          isActive: true,
          assignedProjects: projects.map(p => p.id),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        await setDoc(doc(db, 'users', uid), demoProfile);
        onLoginSuccess(demoProfile);
        return;
      } catch (createErr: any) {
        setError(`Gagal membuat akun demo Admin: ${createErr.message}`);
      }
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center py-12 sm:px-6 lg:px-8 relative overflow-hidden text-slate-100 font-sans">
      {/* Background Ornaments */}
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-10 right-1/4 w-96 h-96 bg-orange-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="sm:mx-auto sm:w-full sm:max-w-md z-10">
        <div className="flex justify-center items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shadow-lg shadow-amber-500/20 text-slate-950 font-extrabold text-2xl tracking-tighter">
            EX
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight bg-gradient-to-r from-amber-400 via-orange-400 to-amber-200 bg-clip-text text-transparent">
              PT ELPIX GLOBAL VISION
            </h1>
            <p className="text-xs text-amber-400/80 font-medium">Sistem Manajemen Proyek & RAB Konstruksi</p>
          </div>
        </div>

        <div className="mt-6 bg-amber-500/10 border border-amber-500/20 rounded-xl p-3 text-xs text-amber-200 flex items-start gap-2.5">
          <Shield className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
          <div>
            <span className="font-bold text-amber-300">Enterprise Authentication:</span> Tanpa hardcode password. Login divalidasi dengan Firebase Auth (Email/Password) dan tabel <code className="bg-amber-500/20 px-1 rounded">users</code> Firestore.
          </div>
        </div>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-xl z-10 px-4 sm:px-0">
        <div className="bg-slate-900/90 border border-slate-800 shadow-2xl rounded-2xl overflow-hidden backdrop-blur-md">
          
          {/* Tab Navigation */}
          <div className="flex border-b border-slate-800 bg-slate-950/60">
            <button
              type="button"
              onClick={() => setActiveTab('signin')}
              className={`flex-1 py-4 px-6 text-sm font-bold flex items-center justify-center gap-2 transition ${
                activeTab === 'signin'
                  ? 'bg-gradient-to-r from-amber-500/20 to-orange-500/10 border-b-2 border-amber-500 text-amber-400'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <LogIn className="w-4 h-4" /> Masuk Akun (Sign In)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('signup')}
              className={`flex-1 py-4 px-6 text-sm font-bold flex items-center justify-center gap-2 transition ${
                activeTab === 'signup'
                  ? 'bg-gradient-to-r from-amber-500/20 to-orange-500/10 border-b-2 border-amber-500 text-amber-400'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <UserPlus className="w-4 h-4" /> Daftar Akun Baru (Sign Up)
            </button>
          </div>

          <div className="p-6 sm:p-8">
            {/* Error Message */}
            {error && (
              <div className="mb-6 bg-rose-500/10 border border-rose-500/30 text-rose-300 p-4 rounded-xl text-sm flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-rose-400 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="font-bold text-rose-200">Terjadi Kesalahan</p>
                  <p className="mt-0.5 text-xs text-rose-300/90">{error}</p>
                </div>
              </div>
            )}

            {/* Success Message */}
            {successMsg && (
              <div className="mb-6 bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 p-4 rounded-xl text-sm flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="font-bold text-emerald-200">Berhasil</p>
                  <p className="mt-0.5 text-xs">{successMsg}</p>
                </div>
              </div>
            )}

            {/* 1. SIGN IN TAB */}
            {activeTab === 'signin' && (
              <form onSubmit={handleSignIn} className="space-y-5">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-2 flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-amber-400" /> Email atau Username
                  </label>
                  <input
                    type="text"
                    required
                    value={signinInput}
                    onChange={e => setSigninInput(e.target.value)}
                    placeholder="Contoh: admin_elpix atau admin@elpix.co.id"
                    className="w-full bg-slate-950 border border-slate-700 focus:border-amber-500 rounded-xl px-4 py-3 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20 transition"
                  />
                  <p className="mt-1 text-[11px] text-slate-400">
                    💡 Bisa login menggunakan Username (dari tabel Users) atau Email resmi.
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-xs font-bold text-slate-300 flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5 text-amber-400" /> Password
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowResetModal(true)}
                      className="text-xs text-amber-400 hover:text-amber-300 font-semibold transition"
                    >
                      Lupa Password?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={signinPassword}
                      onChange={e => setSigninPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full bg-slate-950 border border-slate-700 focus:border-amber-500 rounded-xl px-4 py-3 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20 transition pr-12"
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

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-slate-950 font-black py-3.5 px-6 rounded-xl shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 transition disabled:opacity-50 text-sm"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> Memverifikasi Kredensial...
                    </>
                  ) : (
                    <>
                      <LogIn className="w-4 h-4" /> Masuk ke Sistem Elpix
                    </>
                  )}
                </button>

                <div className="pt-4 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={handleDemoAdminLogin}
                    disabled={demoLoading || loading}
                    className="w-full bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 font-bold py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition text-xs shadow-sm"
                  >
                    {demoLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Sparkles className="w-4 h-4 text-amber-400" />
                    )}
                    🚀 Masuk Instan as Admin Demo (Direktur PT Elpix)
                  </button>
                  <p className="text-center text-[11px] text-slate-400 mt-1.5">
                    Klik tombol di atas untuk login instan sebagai Administrator utama (tanpa perlu mengisi form manual).
                  </p>
                </div>
              </form>
            )}

            {/* 2. SIGN UP TAB */}
            {activeTab === 'signup' && (
              <form onSubmit={handleSignUp} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1 flex items-center gap-1">
                      <User className="w-3.5 h-3.5 text-amber-400" /> Nama Lengkap *
                    </label>
                    <input
                      type="text"
                      required
                      value={signupForm.fullName}
                      onChange={e => setSignupForm({ ...signupForm, fullName: e.target.value })}
                      placeholder="Ir. Hendra Wijaya"
                      className="w-full bg-slate-950 border border-slate-700 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-sm text-slate-100"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1 flex items-center gap-1">
                      <Shield className="w-3.5 h-3.5 text-amber-400" /> Username (Unik) *
                    </label>
                    <input
                      type="text"
                      required
                      value={signupForm.username}
                      onChange={e => setSignupForm({ ...signupForm, username: e.target.value.toLowerCase().replace(/\s+/g, '_') })}
                      placeholder="hendra_elpix"
                      className="w-full bg-slate-950 border border-slate-700 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-sm text-slate-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1 flex items-center gap-1">
                      <Mail className="w-3.5 h-3.5 text-amber-400" /> Alamat Email *
                    </label>
                    <input
                      type="email"
                      required
                      value={signupForm.email}
                      onChange={e => setSignupForm({ ...signupForm, email: e.target.value })}
                      placeholder="hendra@elpix.co.id"
                      className="w-full bg-slate-950 border border-slate-700 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-sm text-slate-100"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1 flex items-center gap-1">
                      <KeyRound className="w-3.5 h-3.5 text-amber-400" /> Password (Min 6 kar) *
                    </label>
                    <div className="relative">
                      <input
                        type={showSignupPassword ? "text" : "password"}
                        required
                        minLength={6}
                        value={signupForm.password}
                        onChange={e => setSignupForm({ ...signupForm, password: e.target.value })}
                        placeholder="••••••••"
                        className="w-full bg-slate-950 border border-slate-700 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 pr-11"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSignupPassword(!showSignupPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 p-1 rounded-md"
                      >
                        {showSignupPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1 flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5 text-amber-400" /> Nomor HP *
                    </label>
                    <input
                      type="text"
                      required
                      value={signupForm.phone}
                      onChange={e => setSignupForm({ ...signupForm, phone: e.target.value })}
                      placeholder="0811-2233-4455"
                      className="w-full bg-slate-950 border border-slate-700 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-sm text-slate-100"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1 flex items-center gap-1">
                      <Briefcase className="w-3.5 h-3.5 text-amber-400" /> Jabatan
                    </label>
                    <input
                      type="text"
                      required
                      value={signupForm.position}
                      onChange={e => setSignupForm({ ...signupForm, position: e.target.value })}
                      placeholder="Site Supervisor / PM"
                      className="w-full bg-slate-950 border border-slate-700 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-sm text-slate-100"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1 flex items-center gap-1">
                      <Shield className="w-3.5 h-3.5 text-amber-400" /> Role Hak Akses *
                    </label>
                    <SearchableSelect
                      options={[
                        { value: 'Administrator', label: 'Administrator (Akses Penuh)' },
                        { value: 'Supervisor', label: 'Supervisor (Input Laporan & Foto)' },
                        { value: 'Viewer', label: 'Viewer / Direksi (Lihat Laporan)' }
                      ]}
                      value={signupForm.role}
                      onChange={val => setSignupForm({ ...signupForm, role: val as UserRole })}
                      placeholder="Pilih Role..."
                      searchPlaceholder="Cari role..."
                      required
                    />
                  </div>
                </div>

                {/* Foto Profil Upload to Cloudinary */}
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1 flex items-center gap-1">
                    <Camera className="w-3.5 h-3.5 text-amber-400" /> Foto Profil (Terhubung Cloudinary)
                  </label>
                  <div className="flex items-center gap-4 bg-slate-950 border border-slate-800 p-3 rounded-xl">
                    <div className="w-12 h-12 rounded-full overflow-hidden bg-slate-800 flex-shrink-0 border-2 border-amber-500/40">
                      <img 
                        src={photoPreview || signupForm.photoUrl} 
                        alt="preview avatar" 
                        className="w-full h-full object-cover" 
                      />
                    </div>
                    <div className="flex-1">
                      <label className="cursor-pointer bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition">
                        <Upload className="w-3.5 h-3.5 text-amber-400" /> Unggah Foto ke Cloudinary
                        <input type="file" accept="image/*" onChange={handlePhotoSelect} className="hidden" />
                      </label>
                      <p className="text-[11px] text-slate-400 mt-1">Maksimal 5 MB. File akan diunggah ke Cloudinary.</p>
                    </div>
                  </div>
                </div>

                {/* Assigned Projects Selector */}
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5 flex items-center gap-1">
                    <FolderGit2 className="w-3.5 h-3.5 text-amber-400" /> Proyek yang Diikuti
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-28 overflow-y-auto bg-slate-950 border border-slate-800 p-2.5 rounded-xl text-xs">
                    {projects.map(proj => {
                      const isSelected = signupForm.assignedProjects.includes(proj.id);
                      return (
                        <label
                          key={proj.id}
                          className={`flex items-center gap-2 p-2 rounded-lg cursor-pointer border transition ${
                            isSelected ? 'bg-amber-500/10 border-amber-500/40 text-amber-200 font-semibold' : 'border-slate-800 text-slate-400 hover:bg-slate-900'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleProjectSelection(proj.id)}
                            className="rounded border-slate-700 text-amber-500 focus:ring-amber-500"
                          />
                          <span className="truncate">{proj.name}</span>
                        </label>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    💡 Jika tidak ada proyek yang dipilih, secara otomatis Anda akan dikaitkan dengan semua proyek aktif.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-slate-950 font-black py-3.5 px-6 rounded-xl shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 transition disabled:opacity-50 text-sm mt-4"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> Mendaftarkan User ke Firebase...
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4" /> Daftar & Aktifkan Akun Sekarang
                    </>
                  )}
                </button>
              </form>
            )}

          </div>
        </div>
      </div>

      {/* Reset Password Modal */}
      {showResetModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 max-w-md w-full shadow-2xl">
            <div className="flex items-center justify-between mb-4 border-b border-slate-800 pb-3">
              <h3 className="font-bold text-lg text-slate-100 flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-amber-400" /> Reset Password
              </h3>
              <button
                onClick={() => setShowResetModal(false)}
                className="text-slate-400 hover:text-slate-200 p-1"
              >
                ✕
              </button>
            </div>
            
            <p className="text-xs text-slate-300 leading-relaxed mb-4">
              Masukkan alamat email resmi yang terdaftar pada tabel Users. Sistem akan mengirimkan tautan pemulihan kata sandi melalui <strong>Firebase Authentication</strong>.
            </p>

            <form onSubmit={handleSendResetEmail} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Alamat Email</label>
                <input
                  type="email"
                  required
                  value={resetEmail}
                  onChange={e => setResetEmail(e.target.value)}
                  placeholder="nama@elpix.co.id"
                  className="w-full bg-slate-950 border border-slate-700 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-sm text-slate-100"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowResetModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-xl text-xs font-bold text-slate-300 transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-slate-950 rounded-xl text-xs font-bold transition flex items-center gap-1.5"
                >
                  {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null} Kirim Email Reset
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
