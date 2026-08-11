import React, { useState, useRef, useEffect } from 'react';
import { SearchableSelect } from './SearchableSelect';
import { 
  Camera, 
  Upload, 
  Trash2, 
  Edit3, 
  MapPin, 
  Clock, 
  User, 
  Filter, 
  CheckCircle2, 
  AlertCircle, 
  Image as ImageIcon,
  Video,
  RefreshCw,
  X,
  HardHat,
  Loader2
} from 'lucide-react';
import { PhotoDocumentation, KosanProject, RabItem, RabCategory, UserProfile } from '../types';
import { Lock } from 'lucide-react';
import { uploadFileToStorage } from '../lib/firebase';

interface PhotoDocsViewProps {
  photos: PhotoDocumentation[];
  projects: KosanProject[];
  rabItems: RabItem[];
  selectedProjectId: string;
  setSelectedProjectId: (id: string) => void;
  currentSupervisor: string;
  currentUser?: UserProfile | null;
  onAddPhoto: (photo: PhotoDocumentation) => void;
  onUpdatePhoto: (photo: PhotoDocumentation) => void;
  onDeletePhoto: (id: string) => void;
  targetReportIdForPhoto?: string | null;
  onCloseTargetReport?: () => void;
}

const CATEGORIES: RabCategory[] = [
  'Persiapan & Bongkaran',
  'Struktur & Pondasi',
  'Arsitektur & Dinding',
  'MEP (Mekanikal, Elektrikal, Plumbing)',
  'Interior & Furnitur Kamar Kos',
  'Kamar Mandi & Sanitari',
  'Area Bersama, Dapur & Rooftop'
];

export const PhotoDocsView: React.FC<PhotoDocsViewProps> = ({
  photos,
  projects,
  rabItems,
  selectedProjectId,
  setSelectedProjectId,
  currentSupervisor,
  currentUser,
  onAddPhoto,
  onUpdatePhoto,
  onDeletePhoto,
  targetReportIdForPhoto,
  onCloseTargetReport
}) => {
  const canEdit = currentUser?.role === 'Administrator' || currentUser?.role === 'Supervisor';
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [isUploadModalOpen, setIsUploadModalOpen] = useState<boolean>(false);
  const [isCameraModalOpen, setIsCameraModalOpen] = useState<boolean>(false);
  const [editingPhoto, setEditingPhoto] = useState<PhotoDocumentation | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);
  const [confirmDeletePhoto, setConfirmDeletePhoto] = useState<PhotoDocumentation | null>(null);

  // Form State
  const [formData, setFormData] = useState<Partial<PhotoDocumentation>>({
    projectId: selectedProjectId === 'ALL' ? (projects[0]?.id || 'proj-1') : selectedProjectId,
    reportId: targetReportIdForPhoto || '',
    rabItemId: '',
    title: '',
    roomLocation: 'Kamar 101 - Lantai 1',
    imageUrl: '',
    timestamp: `${new Date().toLocaleDateString('id-ID')} ${new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} WIB`,
    supervisorName: currentSupervisor.split(' (')[0] || 'Ir. Hendra Wijaya',
    category: 'Arsitektur & Dinding',
    notes: 'Foto dokumentasi progres lapangan.',
    isRealtimeCapture: false
  });

  // Live Camera state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Open modal if triggered from Daily Reports view
  useEffect(() => {
    if (targetReportIdForPhoto) {
      setFormData(prev => ({ ...prev, reportId: targetReportIdForPhoto }));
      setIsUploadModalOpen(true);
    }
  }, [targetReportIdForPhoto]);

  // Handle opening live camera
  const startCamera = async () => {
    if (!canEdit) {
      alert('🔒 Akses Ditolak: Anda saat ini masuk sebagai Viewer (Read-Only). Hanya Administrator dan Supervisor yang berhak mengunggah foto progres.');
      return;
    }
    setCameraError(null);
    setCapturedImage(null);
    setIsCameraModalOpen(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, 
        audio: false 
      });
      setCameraStream(stream);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err: any) {
      console.error("Gagal mengakses kamera:", err);
      setCameraError("Tidak dapat mengakses kamera perangkat. Pastikan izin kamera telah diberikan atau gunakan mode unggah file.");
    }
  };

  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop());
      setCameraStream(null);
    }
    setIsCameraModalOpen(false);
  };

  const takePhotoSnapshot = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        // Add Realtime Timestamp Overlay on canvas!
        ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
        ctx.fillRect(10, canvas.height - 45, 340, 35);
        ctx.fillStyle = '#f59e0b';
        ctx.font = 'bold 13px sans-serif';
        const timeStr = `${new Date().toLocaleDateString('id-ID')} ${new Date().toLocaleTimeString('id-ID')} WIB | PT ELPIX`;
        ctx.fillText(`🔴 REALTIME: ${timeStr}`, 18, canvas.height - 22);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        setCapturedImage(dataUrl);
        setFormData(prev => ({
          ...prev,
          imageUrl: dataUrl,
          isRealtimeCapture: true,
          timestamp: `${new Date().toLocaleDateString('id-ID')} ${new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} WIB`
        }));
      }
    }
  };

  // Handle File Upload / Selection
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData(prev => ({
          ...prev,
          imageUrl: reader.result as string,
          isRealtimeCapture: false
        }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleOpenUploadModal = (photo?: PhotoDocumentation) => {
    if (!canEdit) {
      alert('🔒 Akses Ditolak: Anda saat ini masuk sebagai Viewer (Read-Only). Mengunggah atau mengedit foto dokumentasi hanya dapat dilakukan oleh Administrator atau Supervisor.');
      return;
    }
    setSelectedFile(null);
    setUploadMsg(null);
    if (photo) {
      setEditingPhoto(photo);
      setFormData(photo);
    } else {
      setEditingPhoto(null);
      const projId = selectedProjectId === 'ALL' ? (projects[0]?.id || 'proj-1') : selectedProjectId;
      setFormData({
        id: `photo-${Date.now()}`,
        projectId: projId,
        reportId: targetReportIdForPhoto || '',
        rabItemId: '',
        title: '',
        roomLocation: '',
        imageUrl: '',
        timestamp: `${new Date().toLocaleDateString('id-ID')} ${new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} WIB`,
        supervisorName: currentSupervisor.split(' (')[0] || '',
        category: 'Arsitektur & Dinding',
        notes: '',
        isRealtimeCapture: false
      });
    }
    setIsUploadModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isUploading) return; // Prevent double trigger
    if (!canEdit) {
      alert('🔒 Akses Ditolak: Role Viewer dilarang menyimpan atau mengunggah berkas foto.');
      return;
    }
    if (!formData.title || !formData.imageUrl) {
      alert('Judul dan gambar foto wajib ada!');
      return;
    }

    setIsUploading(true);
    setUploadMsg("Mengunggah foto ke Cloudinary...");
    try {
      let finalUrl = formData.imageUrl;
      if (selectedFile) {
        finalUrl = await uploadFileToStorage(selectedFile, "photos");
      } else if (finalUrl.startsWith("data:image")) {
        finalUrl = await uploadFileToStorage(finalUrl, "photos");
      }

      setUploadMsg("Menyimpan URL Cloudinary ke Firestore...");

      const photoToSave: PhotoDocumentation = {
        ...formData,
        imageUrl: finalUrl,
        id: editingPhoto?.id || formData.id || `photo-${Date.now()}`
      } as PhotoDocumentation;

      if (editingPhoto) {
        await onUpdatePhoto(photoToSave);
      } else {
        await onAddPhoto(photoToSave);
      }
      stopCamera();
      setIsUploadModalOpen(false);
      setIsCameraModalOpen(false);
      setSelectedFile(null);
      if (onCloseTargetReport) onCloseTargetReport();
    } catch (err: any) {
      console.error("Cloudinary upload error:", err);
      alert(`Gagal menyimpan foto ke Cloudinary: ${err.message}`);
    } finally {
      setIsUploading(false);
      setUploadMsg(null);
    }
  };

  const onRequestDeletePhoto = (photo: PhotoDocumentation) => {
    if (!canEdit) {
      alert('🔒 Akses Ditolak: Anda saat ini masuk sebagai Viewer (Read-Only). Menghapus foto dokumentasi hanya dapat dilakukan oleh Administrator atau Supervisor.');
      return;
    }
    setConfirmDeletePhoto(photo);
  };

  const handleConfirmDeletePhoto = () => {
    if (!confirmDeletePhoto) return;
    onDeletePhoto(confirmDeletePhoto.id);
    setConfirmDeletePhoto(null);
    if (editingPhoto?.id === confirmDeletePhoto.id) {
      setIsUploadModalOpen(false);
      setEditingPhoto(null);
    }
  };

  // Filter photos
  const filtered = photos.filter(p => {
    const matchProj = selectedProjectId === 'ALL' || p.projectId === selectedProjectId;
    const matchCat = selectedCategory === 'ALL' || p.category === selectedCategory;
    return matchProj && matchCat;
  });

  return (
    <div className="space-y-6">
      
      {/* Header Bar */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 px-2.5 py-0.5 rounded-full text-xs font-bold mb-1">
            <Camera className="w-3.5 h-3.5" /> Dokumentasi Progres Lapangan
          </div>
          <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            Dokumentasi Foto Real-Time Proyek
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Unggah foto atau jepret langsung dengan kamera perangkat saat inspeksi kamar kosan. Dilengkapi penanda waktu, lokasi kamar, dan catatan mandor.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            id="btn-live-camera"
            onClick={startCamera}
            className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold px-4 py-2.5 rounded-xl shadow-lg shadow-purple-600/20 transition flex items-center gap-2 text-sm whitespace-nowrap"
          >
            <Camera className="w-4 h-4 animate-bounce" />
            📸 Jepret Foto Kamera Live
          </button>

          <button
            id="btn-upload-photo"
            onClick={() => handleOpenUploadModal()}
            className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-4 py-2.5 rounded-xl shadow-lg shadow-amber-500/20 transition flex items-center gap-2 text-sm whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            + Unggah Foto dari File
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 rounded-xl px-2.5 py-1 border border-slate-200 dark:border-slate-700 text-xs font-semibold min-w-[200px]">
            <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="text-slate-500 shrink-0">Kategori:</span>
            <SearchableSelect
              options={[
                { value: 'ALL', label: `Semua Kategori (${photos.length})` },
                ...CATEGORIES.map(cat => ({ value: cat, label: cat }))
              ]}
              value={selectedCategory}
              onChange={setSelectedCategory}
              placeholder="Semua Kategori..."
              searchPlaceholder="Ketik kategori..."
              className="flex-1"
            />
          </div>

          <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 rounded-xl px-2.5 py-1 border border-slate-200 dark:border-slate-700 text-xs font-semibold min-w-[200px]">
            <span className="text-slate-500 shrink-0">Proyek:</span>
            <SearchableSelect
              options={[
                { value: 'ALL', label: 'Semua Proyek Kosan' },
                ...projects.map(p => ({ value: p.id, label: `${p.code} - ${p.name}` }))
              ]}
              value={selectedProjectId}
              onChange={setSelectedProjectId}
              placeholder="Semua Proyek..."
              searchPlaceholder="Ketik nama proyek..."
              className="flex-1"
            />
          </div>
        </div>

        <div className="text-xs text-slate-500 font-medium">
          Menampilkan <strong className="text-slate-800 dark:text-slate-200">{filtered.length}</strong> foto dokumentasi
        </div>
      </div>

      {/* Photo Gallery Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
        {filtered.map((photo) => {
          const proj = projects.find(p => p.id === photo.projectId);
          return (
            <div 
              key={photo.id}
              className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col justify-between hover:shadow-md transition group"
            >
              {/* Image & Overlay Badges */}
              <div className="relative h-52 bg-slate-900 overflow-hidden">
                <img 
                  src={photo.imageUrl} 
                  alt={photo.title}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" 
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-transparent to-transparent"></div>
                
                {/* Top Badge: Realtime or File */}
                <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between">
                  {photo.isRealtimeCapture ? (
                    <span className="bg-red-600/90 text-white backdrop-blur-sm text-[10px] font-black px-2 py-0.5 rounded-md flex items-center gap-1 shadow-md animate-pulse">
                      🔴 KAMERA REAL-TIME
                    </span>
                  ) : (
                    <span className="bg-slate-800/90 text-slate-300 backdrop-blur-sm text-[10px] font-bold px-2 py-0.5 rounded-md flex items-center gap-1 border border-slate-700">
                      📁 FILE UPLOAD
                    </span>
                  )}
                  
                  {proj && (
                    <span className="bg-slate-900/80 text-amber-400 text-[10px] font-bold px-2 py-0.5 rounded-md border border-slate-700">
                      {proj.code}
                    </span>
                  )}
                </div>

                {/* Bottom Overlay Info */}
                <div className="absolute bottom-2.5 left-2.5 right-2.5 text-white">
                  <span className="text-[10px] bg-purple-500/80 text-white px-2 py-0.5 rounded font-bold block w-max mb-1">
                    {photo.category}
                  </span>
                  <h4 className="font-extrabold text-sm line-clamp-1 drop-shadow-md">
                    {photo.title}
                  </h4>
                  <p className="text-[11px] text-amber-300 flex items-center gap-1 mt-0.5 font-semibold">
                    <MapPin className="w-3 h-3 text-amber-400 flex-shrink-0" /> {photo.roomLocation}
                  </p>
                </div>
              </div>

              {/* Card Body details */}
              <div className="p-4 space-y-3 flex-1 flex flex-col justify-between text-xs">
                <div>
                  <p className="text-slate-600 dark:text-slate-400 line-clamp-2 italic">
                    "{photo.notes}"
                  </p>
                  
                  <div className="mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-1 text-[11px] text-slate-500">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1"><Clock className="w-3 h-3 text-slate-400" /> Waktu:</span>
                      <strong className="text-slate-800 dark:text-slate-200">{photo.timestamp}</strong>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1"><HardHat className="w-3 h-3 text-slate-400" /> Pengawas:</span>
                      <strong className="text-slate-800 dark:text-slate-200 truncate max-w-[120px]">{photo.supervisorName}</strong>
                    </div>
                  </div>
                </div>

                {/* CRUD Actions */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-1.5">
                  <button
                    onClick={() => handleOpenUploadModal(photo)}
                    title="Edit Detail Foto"
                    className="p-1.5 bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 hover:bg-blue-100 rounded-lg transition flex items-center gap-1"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit Info
                  </button>
                  <button
                    onClick={() => onRequestDeletePhoto(photo)}
                    title="Hapus Foto Ini (Jika Salah Unggah)"
                    className="p-1.5 bg-rose-50 dark:bg-rose-950 text-rose-600 dark:text-rose-400 hover:bg-rose-100 rounded-lg transition flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Hapus
                  </button>
                </div>
              </div>
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="col-span-full py-16 text-center bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-300 dark:border-slate-800">
            <Camera className="w-12 h-12 text-slate-400 mx-auto mb-3 opacity-40" />
            <p className="text-base font-bold text-slate-700 dark:text-slate-300">Belum ada foto yang sesuai filter</p>
            <p className="text-xs text-slate-500 mt-1">Gunakan tombol "📸 Jepret Foto Kamera Live" atau "+ Unggah Foto" di atas.</p>
          </div>
        )}
      </div>

      {/* MODAL 1: Live Webcam / Device Camera Capture */}
      {isCameraModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 backdrop-blur-md p-4 overflow-y-auto">
          <div className="bg-slate-900 rounded-2xl shadow-2xl border border-slate-700 w-full max-w-2xl overflow-hidden my-6 text-white">
            <div className="bg-slate-800 px-6 py-4 flex items-center justify-between border-b border-slate-700">
              <h3 className="font-extrabold text-lg flex items-center gap-2 text-amber-400">
                <Camera className="w-5 h-5 animate-pulse" />
                Jepret Foto Kamera Progres Real-Time
              </h3>
              <button 
                onClick={stopCamera}
                className="text-slate-400 hover:text-white font-bold text-xl px-2"
              >
                &times;
              </button>
            </div>

            <div className="p-6 space-y-4">
              {/* Video Stream or Captured Preview */}
              <div className="relative w-full aspect-video bg-black rounded-xl overflow-hidden border-2 border-amber-500/50 flex items-center justify-center">
                {cameraError ? (
                  <div className="p-6 text-center space-y-3">
                    <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
                    <p className="text-sm font-semibold text-slate-200">{cameraError}</p>
                    <button
                      onClick={() => { stopCamera(); handleOpenUploadModal(); }}
                      className="bg-amber-500 text-slate-950 font-bold px-4 py-2 rounded-xl text-xs"
                    >
                      Beralih ke Unggah File &rarr;
                    </button>
                  </div>
                ) : !capturedImage ? (
                  <>
                    <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
                    <div className="absolute top-3 left-3 bg-red-600/90 text-white text-xs font-black px-3 py-1 rounded-full flex items-center gap-1.5 animate-pulse">
                      <span className="w-2 h-2 rounded-full bg-white"></span> LIVE CAMERA PT ELPIX
                    </div>
                  </>
                ) : (
                  <img src={capturedImage} alt="Captured preview" className="w-full h-full object-cover" />
                )}
                <canvas ref={canvasRef} className="hidden" />
              </div>

              {/* Camera capture controls */}
              {!cameraError && (
                <div className="flex items-center justify-center gap-4">
                  {!capturedImage ? (
                    <button
                      type="button"
                      onClick={takePhotoSnapshot}
                      className="bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-500 hover:to-orange-500 text-white font-extrabold px-8 py-3 rounded-2xl shadow-xl shadow-red-600/30 flex items-center gap-2 text-base transition transform active:scale-95"
                    >
                      <Camera className="w-5 h-5" />
                      📸 JEPRET FOTO SEKARANG
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setCapturedImage(null)}
                      className="bg-slate-800 hover:bg-slate-700 text-amber-400 font-bold px-6 py-2.5 rounded-xl border border-amber-500/40 flex items-center gap-2 text-sm transition"
                    >
                      <RefreshCw className="w-4 h-4" />
                      Jepret Ulang
                    </button>
                  )}
                </div>
              )}

              {/* Details form after capture */}
              {capturedImage && (
                <form onSubmit={handleSave} className="space-y-4 pt-4 border-t border-slate-800">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">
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
                      <label className="block text-xs font-bold text-slate-300 mb-1">
                        Kategori Pekerjaan *
                      </label>
                      <SearchableSelect
                        options={CATEGORIES.map(cat => ({ value: cat, label: cat }))}
                        value={formData.category || 'Arsitektur & Dinding'}
                        onChange={val => setFormData({ ...formData, category: val as RabCategory })}
                        placeholder="-- Pilih Kategori --"
                        searchPlaceholder="Ketik kategori..."
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">
                        Judul Dokumentasi Foto *
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.title || ''}
                        onChange={e => setFormData({ ...formData, title: e.target.value })}
                        placeholder="misal: Pemasangan Keramik Dinding Kamar Mandi"
                        className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white font-bold focus:ring-2 focus:ring-amber-500 outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">
                        📍 Lokasi / Kamar Kos *
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.roomLocation || ''}
                        onChange={e => setFormData({ ...formData, roomLocation: e.target.value })}
                        placeholder="misal: Kamar 104 - Lantai 1"
                        className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-amber-300 font-semibold focus:ring-2 focus:ring-amber-500 outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      Catatan / Keterangan Pengawas Lapangan
                    </label>
                    <textarea
                      rows={2}
                      value={formData.notes || ''}
                      onChange={e => setFormData({ ...formData, notes: e.target.value })}
                      placeholder="Jelaskan kondisi fisik pekerjaan atau hasil QC..."
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:ring-2 focus:ring-amber-500 outline-none"
                    />
                  </div>

                  {uploadMsg && (
                    <div className="bg-amber-500/10 border border-amber-500/30 text-amber-300 p-3 rounded-xl text-xs flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                      <span>{uploadMsg}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-3 pt-2">
                    <button
                      type="button"
                      disabled={isUploading}
                      onClick={stopCamera}
                      className="px-4 py-2 rounded-xl border border-slate-700 text-slate-300 text-sm font-semibold hover:bg-slate-800 disabled:opacity-50"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={isUploading}
                      className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold px-6 py-2.5 rounded-xl shadow-lg shadow-amber-500/20 text-sm disabled:opacity-50 flex items-center gap-2"
                    >
                      {isUploading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" /> Mengunggah...
                        </>
                      ) : (
                        '✅ Simpan Foto Real-Time'
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: File Upload / Edit Photo */}
      {isUploadModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-xl overflow-hidden my-8">
            <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between border-b border-slate-800">
              <h3 className="font-extrabold text-lg flex items-center gap-2">
                <Upload className="w-5 h-5 text-amber-400" />
                {editingPhoto ? 'Edit Info Dokumentasi Foto' : 'Unggah Foto Dokumentasi Lapangan'}
              </h3>
              <button 
                onClick={() => { setIsUploadModalOpen(false); if (onCloseTargetReport) onCloseTargetReport(); }}
                className="text-slate-400 hover:text-white font-bold text-xl px-2"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              {/* Image preview / uploader */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Pilih File Foto atau Masukkan URL *
                </label>
                
                {formData.imageUrl && (
                  <div className="relative h-48 bg-slate-100 dark:bg-slate-800 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 mb-2">
                    <img src={formData.imageUrl} alt="preview" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, imageUrl: '' })}
                      className="absolute top-2 right-2 bg-rose-600 text-white p-1 rounded-full shadow"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <label className="flex-1 cursor-pointer bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-xl p-4 text-center text-xs font-semibold text-slate-600 dark:text-slate-300 transition">
                    <Upload className="w-5 h-5 mx-auto mb-1 text-amber-500" />
                    <span>Klik untuk pilih dari galeri / komputer</span>
                    <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
                  </label>
                </div>

                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <span>Atau tempel URL gambar:</span>
                  <input
                    type="text"
                    placeholder="https://..."
                    value={formData.imageUrl || ''}
                    onChange={e => setFormData({ ...formData, imageUrl: e.target.value })}
                    className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1 text-xs text-slate-900 dark:text-white"
                  />
                </div>
              </div>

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
                    Kategori Pekerjaan *
                  </label>
                  <SearchableSelect
                    options={CATEGORIES.map(cat => ({ value: cat, label: cat }))}
                    value={formData.category || 'Arsitektur & Dinding'}
                    onChange={val => setFormData({ ...formData, category: val as RabCategory })}
                    placeholder="-- Pilih Kategori --"
                    searchPlaceholder="Ketik kategori..."
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Judul Foto Dokumentasi *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.title || ''}
                    onChange={e => setFormData({ ...formData, title: e.target.value })}
                    placeholder="misal: Waterproofing Kamar Mandi 102"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white font-bold focus:ring-2 focus:ring-amber-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    📍 Lokasi / Ruang Kamar *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.roomLocation || ''}
                    onChange={e => setFormData({ ...formData, roomLocation: e.target.value })}
                    placeholder="misal: Kamar Mandi 102 - Lantai 1"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white font-semibold focus:ring-2 focus:ring-amber-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Catatan Pengawas Lapangan
                </label>
                <textarea
                  rows={2}
                  value={formData.notes || ''}
                  onChange={e => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Jelaskan spesifikasi material yang dipasang atau hasil pemeriksaan..."
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              {uploadMsg && (
                <div className="bg-amber-500/10 border border-amber-500/30 text-amber-300 p-3 rounded-xl text-xs flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                  <span>{uploadMsg}</span>
                </div>
              )}

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                {editingPhoto ? (
                  <button
                    type="button"
                    disabled={isUploading}
                    onClick={() => onRequestDeletePhoto(editingPhoto)}
                    className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/50 dark:hover:bg-rose-900/80 text-rose-600 dark:text-rose-400 rounded-xl text-xs font-bold transition flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Hapus Foto Ini
                  </button>
                ) : (
                  <div />
                )}
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={isUploading}
                    onClick={() => { setIsUploadModalOpen(false); if (onCloseTargetReport) onCloseTargetReport(); }}
                    className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition disabled:opacity-50"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isUploading}
                    className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-6 py-2 rounded-xl shadow-lg shadow-amber-500/20 transition text-sm flex items-center gap-2 disabled:opacity-50"
                  >
                    {isUploading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" /> Menyimpan...
                      </>
                    ) : (
                      editingPhoto ? 'Simpan Perubahan Foto' : 'Unggah Foto Dokumentasi'
                    )}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Warning Modal for Photo Documentation */}
      {confirmDeletePhoto && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-fade-in p-6 space-y-4">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-500">
              <div className="p-3 bg-rose-100 dark:bg-rose-950/80 rounded-2xl">
                <AlertCircle className="w-6 h-6 text-rose-600 dark:text-rose-400" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Konfirmasi Hapus Foto Dokumentasi
                </h3>
                <p className="text-xs text-rose-600 dark:text-rose-400 font-semibold">
                  Peringatan Penghapusan Foto Progres Lapangan
                </p>
              </div>
            </div>

            <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-3 border border-slate-200 dark:border-slate-700/60 text-xs space-y-2">
              <div className="relative h-36 bg-slate-900 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 mb-2">
                <img src={confirmDeletePhoto.imageUrl} alt={confirmDeletePhoto.title} className="w-full h-full object-cover" />
                <div className="absolute top-2 left-2 bg-slate-900/80 text-amber-400 text-[10px] font-bold px-2 py-0.5 rounded">
                  {confirmDeletePhoto.category}
                </div>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Judul Foto:</span>
                <span className="font-bold text-slate-900 dark:text-white text-right">
                  {confirmDeletePhoto.title}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Lokasi / Ruang:</span>
                <span className="font-semibold text-amber-600 dark:text-amber-400">
                  {confirmDeletePhoto.roomLocation}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Pengawas:</span>
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {confirmDeletePhoto.supervisorName}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Waktu Capture:</span>
                <span className="font-medium text-slate-600 dark:text-slate-400">
                  {confirmDeletePhoto.timestamp}
                </span>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Apakah Anda yakin ingin menghapus foto dokumentasi ini? Foto yang salah di-upload ini <strong className="text-rose-600 dark:text-rose-400">akan terhapus secara permanen dari galeri proyek kosan</strong>. Tindakan ini tidak dapat dibatalkan.
            </p>

            <div className="pt-2 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDeletePhoto(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDeletePhoto}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-500 text-white font-extrabold rounded-xl text-xs shadow-lg shadow-rose-600/20 transition flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Ya, Hapus Foto
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
