export type ProjectStatus = 'Berjalan' | 'Selesai' | 'Tertunda' | 'Perencanaan';

export type RabCategory = 
  | 'Jasa'
  | 'Material'
  | 'Persiapan & Bongkaran'
  | 'Struktur & Pondasi'
  | 'Arsitektur & Dinding'
  | 'MEP (Mekanikal, Elektrikal, Plumbing)'
  | 'Interior & Furnitur Kamar Kos'
  | 'Kamar Mandi & Sanitari'
  | 'Area Bersama, Dapur & Rooftop'
  | string;

export type WeatherType = 'Cerah' | 'Berawan' | 'Hujan Ringan' | 'Hujan Lebat';

export type RabStatus = 'Belum Dimulai' | 'Dalam Pengerjaan' | 'Selesai';

export interface KosanProject {
  id: string;
  name: string;
  code: string; // e.g., "ELP-DAGO-01"
  location: string;
  roomCount: number; // legacy room count or target
  targetRooms?: number; // Jumlah kamar yang seharusnya dibangun
  readyRooms?: number; // Jumlah kamar yang sudah tersedia / siap huni
  workerCount?: number; // Jumlah tukang yang bekerja pada proyek kosan ini
  supervisorName: string;
  startDate: string; // YYYY-MM-DD
  targetEndDate: string; // YYYY-MM-DD
  status: ProjectStatus;
  totalBudget: number; // Calculated from RAB or target
  actualSpent: number;
  physicalProgress: number; // 0 - 100%
  description: string;
  coverImage: string;
}

export interface RabDailyLog {
  id?: string;
  date: string; // YYYY-MM-DD
  qtyHarian: number;
  bobotHarian: number; // (qtyHarian * hargaSatuan) / totalNilaiKontrakProyek
  notes?: string;
}

export interface RabItem {
  id: string;
  projectId: string;
  category: string; // Kategori Pekerjaan (misal: Jasa, Material, dll)
  subCategory?: string; // Sub-Pekerjaan (misal: LANTAI 1, LANTAI 2, KAMAR MANDI, dll)
  itemName: string; // Uraian Detail / Nama Item Pekerjaan
  itemCode?: string; // No / Kode Pekerjaan
  roomScope?: string; // Scope / Lingkup Ruang
  
  // Kolom detail sesuai Spreadsheet LAP.HARIAN:
  panjang?: number;
  lebar?: number;
  tinggi?: number;
  dikurangiPintuJendela?: number;
  dikurangiKM?: number;
  totalLuas?: number;
  qty?: number;
  totalVolume?: number;
  hargaNormal?: number;
  kenakanHarga?: number;
  hargaSatuan?: number;
  totalHargaJasa?: number;
  bobot?: number; // Desimal bobot (misal: 0.002879)
  sisaBobot?: number; // Sisa desimal bobot
  dailyMap?: Record<string, { qtyDone: number; bobotDone: number }>;
  dailyLogs?: RabDailyLog[];

  volume: number; // Volume RAB
  unit: string; // Satuan
  unitPrice: number; // Harga Satuan (Rp)
  totalPrice: number; // Jumlah / Total Harga (Rp)
  volTerlaksana?: number; // Vol. Terlaksana
  sisaVolume?: number; // Sisa Volume
  bobotRab?: number; // Bobot RAB (%)
  bobotTercapai?: number; // Bobot Tercapai (%)
  actualSpent: number; // Realisasi Biaya (Rp)
  progressPercentage: number; // Progress Fisik (%) (0 - 100%)
  status: RabStatus; // Belum Dimulai | Dalam Pengerjaan | Selesai
  notes?: string;
  updatedAt: string;
  version?: number;
  versionLabel?: string;
}

export interface OpnameJasaRecord {
  id: string;
  projectId: string;
  tanggal: string; // YYYY-MM-DD
  category?: string; // Kategori Pekerjaan
  subCategory?: string; // Sub-Pekerjaan / Area Lokasi
  itemName?: string; // Uraian Detail / Nama Item Pekerjaan
  rabItemId?: string;
  persentaseOpname: number; // e.g. 0.03986 (3.986%)
  nilaiKeseluruhan: number; // e.g. 704238997.60
  hasilOpname: number; // persentaseOpname * nilaiKeseluruhan
  retensiPercentage: number; // e.g. 0.10 (10%)
  nilaiRetensi: number; // hasilOpname * retensiPercentage
  dpPayment?: number; // DP / Uang muka jika ada
  ygPerluDibayar: number; // hasilOpname - nilaiRetensi - dpPayment
  buktiTransfer: number; // Transfer riil
  sisaPembayaran: number; // Sisa pembayaran
  keterangan?: string; // Catatan tambahan
  createdAt?: string;
}

export interface PhotoDocumentation {
  id: string;
  reportId?: string;
  projectId: string;
  rabItemId?: string;
  title: string;
  roomLocation: string; // e.g., "Kamar 204 - Lantai 2"
  imageUrl: string; // Base64 or image URL
  timestamp: string; // ISO date or formatted
  supervisorName: string;
  category: RabCategory;
  notes: string;
  isRealtimeCapture: boolean; // True jika diambi langsung kamera hp/webcam
}

export interface DailyReport {
  id: string;
  projectId: string;
  date: string; // YYYY-MM-DD
  supervisorName: string;
  weather: WeatherType;
  workerCount: number; // Jumlah tukang hari ini
  workSummary: string; // Deskripsi pekerjaan hari ini
  progressItems: {
    rabItemId: string;
    rabItemName: string;
    volQtyAdded?: number; // Tambahan volume/qty harian
    progressAdded: number; // Tambahan progres hari ini (%)
    costSpentToday?: number; // Biaya harian yang dikeluarkan
    note?: string;
  }[];
  obstacles?: string; // Kendala cuaca, material terlambat, dll.
  tomorrowPlan: string; // Rencana kerja besok
  photoIds: string[]; // ID dari foto dokumentasi yang diupload
  createdAt: string;
}

export interface AIAnalysisResult {
  summary: string;
  budgetHealth: 'Aman' | 'Waspada Overbudget' | 'Kritis';
  progressStatus: 'Tepat Waktu' | 'Sedikit Terlambat' | 'Sangat Terlambat';
  keyRisks: string[];
  recommendations: string[];
  executiveMessage: string; // Format pesan WA untuk manajemen
}

export interface QCItem {
  id: string;
  category: string;
  title: string;
  description: string;
  isChecked: boolean;
  notes?: string;
}

export type UserRole = 'Administrator' | 'Supervisor' | 'Viewer';

export interface UserProfile {
  id: string; // UID dari Firebase Auth atau custom ID
  fullName: string; // Nama Lengkap
  username: string; // Username (unik)
  email: string; // Email untuk login Firebase Auth
  phone: string; // Nomor HP
  position: string; // Jabatan (misal: Project Manager, Site Supervisor, Direksi)
  role: UserRole; // Role (Administrator, Supervisor, Viewer)
  photoUrl: string; // Foto Profil (URL dari Firebase Storage)
  isActive: boolean; // Status Aktif / Nonaktif
  assignedProjects: string[]; // Proyek yang Diikuti (Daftar ID proyek atau nama proyek)
  createdAt?: string;
  updatedAt?: string;
}
