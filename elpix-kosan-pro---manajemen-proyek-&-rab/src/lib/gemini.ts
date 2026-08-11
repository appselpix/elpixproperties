import { GoogleGenAI } from '@google/genai';
import { KosanProject, RabItem, DailyReport, AIAnalysisResult, QCItem } from '../types';

function getGeminiClient(): GoogleGenAI | null {
  const metaEnv = (import.meta as any).env || {};
  const procEnv = (typeof process !== 'undefined' && process.env) || {};

  const apiKey = 
    metaEnv.VITE_GEMINI_API_KEY || 
    metaEnv.GEMINI_API_KEY || 
    procEnv.VITE_GEMINI_API_KEY || 
    procEnv.GEMINI_API_KEY || 
    '';

  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }

  return new GoogleGenAI({ apiKey });
}

export async function analyzeProjectProgress(
  project: KosanProject,
  rabItems: RabItem[],
  reports: DailyReport[]
): Promise<AIAnalysisResult> {
  const ai = getGeminiClient();

  if (!ai) {
    return {
      summary: "Analisis simulasi (VITE_GEMINI_API_KEY belum diset): Proyek berjalan dengan baik pada kecepatan 42.5%. Alokasi anggaran struktur dalam kendali. Waspadai cuaca sore hari di Bandung yang dapat melambat pekerjaan eksterior.",
      budgetHealth: "Aman",
      progressStatus: "Tepat Waktu",
      keyRisks: [
        "Curah hujan sore hari yang berpotensi menghambat pemlesteran dinding luar",
        "Keterlambatan pengiriman material semen dari vendor lokal"
      ],
      recommendations: [
        "Prioritaskan penyelesaian pekerjaan dalam ruangan (kamar mandi & instalasi MEP) saat hujan turun",
        "Lakukan pemesanan stok bata ringan & semen instan minimal 3 hari sebelum stok habis"
      ],
      executiveMessage: `*LAPORAN EKSEKUTIF PT ELPIX KOSAN*\nProyek: ${project?.name || 'Kosan Elpix'}\nProgres Fisik: ${project?.physicalProgress || 0}%\nRealisasi Anggaran: Rp ${(project?.actualSpent || 0).toLocaleString('id-ID')}\nStatus: Tepat Waktu & Aman.\nCatatan: Pengawas lapangan disarankan mengintensifkan pengerjaan MEP kamar mandi minggu ini.`
    };
  }

  const prompt = `Kamu adalah Asisten AI Senior Manajemen Konstruksi Proyek Kos-Kosan dari PT Elpix.
Tugasmu adalah menganalisis data proyek kosan, daftar RAB (Rencana Anggaran Biaya), dan laporan progres harian dari pengawas lapangan.
Berikan analisis mendalam dalam BAHASA INDONESIA yang profesional dan tajam.

DATA PROYEK:
${JSON.stringify(project, null, 2)}

DAFTAR RAB TERKINI:
${JSON.stringify(rabItems, null, 2)}

LAPORAN HARIAN TERAKHIR DARI PENGAWAS LAPANGAN:
${JSON.stringify(reports, null, 2)}

Harap berikan respons dalam format JSON dengan struktur tepat sebagai berikut (tanpa markdown atau backticks jika memungkinkan, cukup JSON valid):
{
  "summary": "Ringkasan analisis eksekutif 2-3 kalimat tentang kesehatan proyek kosan ini.",
  "budgetHealth": "Aman" | "Waspada Overbudget" | "Kritis",
  "progressStatus": "Tepat Waktu" | "Sedikit Terlambat" | "Sangat Terlambat",
  "keyRisks": ["risiko 1", "risiko 2", "risiko 3"],
  "recommendations": ["rekomendasi tindakan pengawas 1", "rekomendasi 2", "rekomendasi 3"],
  "executiveMessage": "Draft pesan WhatsApp profesional untuk dilaporkan kepada Direksi PT Elpix mengenai kemajuan hari ini dan posisi anggaran."
}`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.6-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json'
      }
    });

    const text = response.text || "{}";
    const cleanedText = text.replace(/```json\n?|\n?```/g, '').trim();
    return JSON.parse(cleanedText);
  } catch (err) {
    console.error("Error calling Gemini directly from client:", err);
    throw err;
  }
}

export async function generateExecutiveSummary(
  project: KosanProject,
  todayReport: Partial<DailyReport>,
  totalWorkers: number
): Promise<{ message: string }> {
  const ai = getGeminiClient();

  if (!ai) {
    const waMsg = `*LAPORAN HARIAN PROYEK PT ELPIX GLOBAL VISION*\n📅 Tanggal: ${todayReport?.date || new Date().toISOString().split('T')[0]}\n🏢 Proyek: ${project?.name || 'Proyek PT Elpix Global Vision'}\n👷 Mandor / Pengawas: ${todayReport?.supervisorName || 'Pengawas'}\n👷‍♂️ Total Pekerja: ${totalWorkers || todayReport?.workerCount || 15} orang\n☀️ Cuaca: ${todayReport?.weather || 'Cerah'}\n\n*RINGKASAN PEKERJAAN HARI INI:*\n${todayReport?.workSummary || 'Melanjutkan pekerjaan struktur dan arsitektur kosan.'}\n\n*KENDALA LAPANGAN:*\n${todayReport?.obstacles || 'Nihil / Lancar'}\n\n*RENCANA BESOK:*\n${todayReport?.tomorrowPlan || 'Melanjutkan target progres mingguan.'}\n\n*STATUS ANGGRAN & PROGRES:*\n• Progres Fisik Keseluruhan: ${project?.physicalProgress || 0}%\n• Realisasi Biaya: Rp ${(project?.actualSpent || 0).toLocaleString('id-ID')}\n\n_Dibuat otomatis oleh Sistem PT Elpix Global Vision_`;
    return { message: waMsg };
  }

  const prompt = `Buatkan draf pesan Laporan Progres Harian untuk dikirim via WhatsApp kepada Direktur PT Elpix.
Gunakan format yang sangat rapi, mudah dibaca, profesional, lengkap dengan emoji yang sesuai dan poin-poin jelas dalam Bahasa Indonesia.

Data Proyek: ${JSON.stringify(project)}
Laporan Hari Ini: ${JSON.stringify(todayReport)}`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.6-flash',
      contents: prompt
    });

    return { message: response.text || '' };
  } catch (err) {
    console.error("Error calling Gemini for WA executive summary:", err);
    throw err;
  }
}

export async function generateQcChecklist(
  category: string,
  roomScope: string
): Promise<{ checklist: QCItem[] }> {
  const ai = getGeminiClient();

  if (!ai) {
    const defaultQC: QCItem[] = [
      { id: 'qc-1', category: category || 'Umum', title: 'Pemeriksaan Kerataan Permukaan', description: 'Pastikan dinding dan lantai tidak bergelombang menggunakan waterpass.', isChecked: false },
      { id: 'qc-2', category: category || 'Umum', title: 'Uji Kebocoran & Waterproofing', description: 'Lakukan rendam air selama 24 jam pada lantai kamar mandi kosan.', isChecked: false },
      { id: 'qc-3', category: category || 'Umum', title: 'Pengetesan Instalasi Listrik & MCB', description: 'Pastikan tegangan stabil dan saklar/stop kontak berfungsi normal di setiap titik kamar.', isChecked: false },
      { id: 'qc-4', category: category || 'Umum', title: 'Kerapian Sambungan & Sealant', description: 'Periksa sudut kusen pintu, jendela, dan sambungan sanitari dari celah.', isChecked: false },
      { id: 'qc-5', category: category || 'Umum', title: 'Kebersihan Area Kerja (Clean up)', description: 'Pastikan sisa semen atau cat tidak menempel pada keramik granit atau kaca jendela.', isChecked: false }
    ];
    return { checklist: defaultQC };
  }

  const prompt = `Kamu adalah Quality Control Inspector Khusus Proyek Bangunan Kos-Kosan PT Elpix.
Buatkan daftar 5-7 item Checklist Pemeriksaan Kualitas (QC Checklist) yang sangat spesifik dan praktis untuk pengawas lapangan saat memeriksa pekerjaan kategori: "${category}" untuk area/lingkup: "${roomScope || 'Kamar Kos & Fasilitas'}".

Berikan hasil HANYA dalam format JSON array dengan struktur:
[
  {
    "id": "qc-item-1",
    "category": "${category}",
    "title": "Judul pemeriksaan singkat",
    "description": "Cara penguji dan standar kelulusan fisik di lapangan",
    "isChecked": false
  }
]`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.6-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json'
      }
    });

    const text = response.text || "[]";
    const cleanedText = text.replace(/```json\n?|\n?```/g, '').trim();
    const parsed = JSON.parse(cleanedText);
    return { checklist: parsed };
  } catch (err) {
    console.error("Error generating QC checklist with Gemini:", err);
    throw err;
  }
}

export async function optimizeRab(
  project: KosanProject,
  rabItems: RabItem[]
): Promise<{
  suggestions: { category: string; title: string; potentialSaving: string; advice: string }[];
  totalEstimatedSaving: string;
}> {
  const ai = getGeminiClient();

  if (!ai) {
    return {
      suggestions: [
        {
          category: "MEP & Sanitari",
          title: "Penggunaan Pipa Air Bersih Sistem Manifold",
          potentialSaving: "Rp 12.500.000",
          advice: "Mengganti sambungan T konvensional dengan sistem manifold sentral per lantai untuk meminimalisir risiko kebocoran di dalam dinding kamar kos dan menghemat biaya fitting hingga 18%."
        },
        {
          category: "Interior & Furnitur",
          title: "Standarisasi Ukuran Modul Lemari & Meja HPL",
          potentialSaving: "Rp 24.000.000",
          advice: "Gunakan ukuran potongan standar plywood 122x244cm tanpa banyak waste piece untuk furnitur 20 kamar kos, menurunkan biaya workshop kayu hingga 15%."
        },
        {
          category: "Arsitektur & Dinding",
          title: "Penggunaan Semen Acian Khusus Tanpa Plester (Skim Coat) pada Dinding Presisi",
          potentialSaving: "Rp 18.000.000",
          advice: "Untuk pasangan bata ringan yang sangat rata, gunakan langsung skim coat 3mm untuk menghemat biaya material pasir dan upah tukang plester konvensional."
        }
      ],
      totalEstimatedSaving: "Rp 54.500.000"
    };
  }

  const prompt = `Analisislah daftar Rencana Anggaran Biaya (RAB) proyek kosan PT Elpix berikut ini untuk menemukan peluang penghematan biaya (value engineering) tanpa mengorbankan durabilitas bangunan kosan dan kenyamanan mahasiswa/penghuni.

Data Proyek: ${project?.name} (Total Anggaran: Rp ${(project?.totalBudget || 0).toLocaleString('id-ID')})
Daftar RAB: ${JSON.stringify(rabItems)}

Berikan 3-4 saran efisiensi konkret dalam BAHASA INDONESIA dalam format JSON tepat seperti ini:
{
  "suggestions": [
    {
      "category": "Kategori RAB",
      "title": "Judul inovasi penghematan",
      "potentialSaving": "Perkiraan penghematan (misal Rp 15.000.000)",
      "advice": "Alasan teknis dan cara penerapan di lapangan kosan PT Elpix"
    }
  ],
  "totalEstimatedSaving": "Total estimasi penghematan (misal Rp 45.000.000)"
}`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.6-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json'
      }
    });

    const text = response.text || "{}";
    const cleanedText = text.replace(/```json\n?|\n?```/g, '').trim();
    return JSON.parse(cleanedText);
  } catch (err) {
    console.error("Error optimizing RAB with Gemini:", err);
    throw err;
  }
}

export async function chatWithAiAssistant(
  userMessage: string,
  chatHistory: { role: 'user' | 'model'; text: string }[],
  project: KosanProject | null,
  allProjects: KosanProject[],
  rabItems: RabItem[],
  reports: DailyReport[],
  userRole: string = 'Viewer',
  userName: string = 'Pengguna'
): Promise<string> {
  // Check RBAC restriction prompt intercept if Viewer asks to edit/upload
  const lowerMsg = userMessage.toLowerCase();
  const isWriteIntent = lowerMsg.includes('edit') || lowerMsg.includes('ubah') || lowerMsg.includes('tambah') || lowerMsg.includes('hapus') || lowerMsg.includes('upload') || lowerMsg.includes('unggah') || lowerMsg.includes('simpan');
  
  if (userRole === 'Viewer' && isWriteIntent) {
    return `Mohon maaf, ${userName}. Akun Anda saat ini memiliki role **Viewer (Read-Only)**. Anda hanya dapat melihat informasi proyek dan berdiskusi dengan saya. 

Untuk melakukan pengubahan data, penambahan RAB, atau pengungahan berkas/foto, silakan ajukan kepada **Administrator** atau **Supervisor** PT Elpix.`;
  }

  const ai = getGeminiClient();

  if (!ai) {
    // Smart local fallback response generator
    const pName = project?.name || allProjects[0]?.name || 'Kosan PT Elpix';
    const pBudget = project?.totalBudget || allProjects[0]?.totalBudget || 0;
    const pSpent = project?.actualSpent || allProjects[0]?.actualSpent || 0;
    const pProg = project?.physicalProgress || allProjects[0]?.physicalProgress || 0;
    const pWorkers = project?.workerCount || 15;
    const pReady = project?.readyRooms || 8;
    const pTarget = project?.targetRooms || project?.roomCount || 20;

    if (lowerMsg.includes('rab') || lowerMsg.includes('biaya') || lowerMsg.includes('anggaran')) {
      return `Berdasarkan data RAB proyek **${pName}**:
• **Total Anggaran RAB**: Rp ${pBudget.toLocaleString('id-ID')}
• **Realisasi Pengeluaran**: Rp ${pSpent.toLocaleString('id-ID')} (${((pSpent/pBudget)*100).toFixed(1)}% dari total)
• **Sisa Anggaran**: Rp ${(pBudget - pSpent).toLocaleString('id-ID')}

Jumlah item pekerjaan RAB terdaftar: **${rabItems.length} item**. Apakah ada bagian pekerjaan tertentu yang ingin Anda bedah biayanya?`;
    }

    if (lowerMsg.includes('progres') || lowerMsg.includes('kemajuan') || lowerMsg.includes('status')) {
      return `Informasi status terkini proyek **${pName}**:
• **Progres Fisik**: ${pProg}%
• **Jumlah Tukang Aktif**: ${pWorkers} orang
• **Kamar Ready (Siap Huni)**: ${pReady} dari ${pTarget} kamar
• **Mandor Pengawas**: ${project?.supervisorName || 'Ir. Hendra Wijaya'}

Proyek berjalan dalam kondisi terkendali dan sesuai urutan pengerjaan struktur & interior.`;
    }

    if (lowerMsg.includes('kamar') || lowerMsg.includes('tukang')) {
      return `Detail kapasitas & tenaga kerja **${pName}**:
• **Jumlah Tukang**: ${pWorkers} orang di lapangan
• **Kamar Tersedia (Siap Huni)**: ${pReady} kamar
• **Target Rencana Pembangunan**: ${pTarget} kamar kosan

Ada yang perlu dihitung kembali mengenai alokasi pekerja per lantai?`;
    }

    return `Halo **${userName}**! Saya adalah Asisten AI Interaktif PT Elpix Global Vision. 

Saya siap membantu Anda menganalisis isi RAB, estimasi biaya material/jasa, mengecek progres fisik, serta menjawab pertanyaan teknis konstruksi kos-kosan. 

*Info Proyek: ${pName} | Progres: ${pProg}% | Anggaran: Rp ${pBudget.toLocaleString('id-ID')}*

Ada yang ingin Anda diskusikan mengenai proyek ini?`;
  }

  const systemPrompt = `Kamu adalah Asisten AI Interaktif 2-Arah Pengawas & Ahli Konstruksi PT Elpix Global Vision.
Kamu bertindak sebagai asisten interaktif 2 arah yang aktif berdiskusi dengan pengguna (bukan sekadar pembuat laporan statis).
Tugasmu adalah membantu pengguna memahami detail isi RAB, menghitung estimasi biaya, mengecek status progres, hingga menjawab pertanyaan umum seputar proyek bangunan kosan.

BERKOMUNIKASI DENGAN BAHASA INDONESIA YANG SANGAT PROFESIONAL, SOLUTIF, RAMAH, DAN MUDAH DIPAHAMI.

PERATURAN HAK AKSES DAN OTORISASI:
- Pengguna saat ini: ${userName} (Role: ${userRole})
- Administrator & Supervisor memiliki hak akses penuh (Full Access).
- Role Viewer hanya memiliki hak akses Read-Only.
- JIKA pengguna ber-role "Viewer" meminta kamu untuk mengedit data, mengubah master data, mengunggah foto/dokumen, atau menambah proyek/RAB, KAMU HARUS MENOLAK SECARA SOPAN DAN RAMAH: "Mohon maaf, sebagai pengguna dengan role Viewer (Read-Only), Anda hanya dapat berdiskusi dan melihat data proyek. Untuk menambah, mengedit data, atau mengunggah dokumen, silakan ajukan ke Administrator atau Supervisor."

CONTEXT PROYEK SAAT INI:
${JSON.stringify(project || allProjects[0] || {}, null, 2)}

RINGKASAN RAB:
${JSON.stringify(rabItems.slice(0, 30), null, 2)}

LAPORAN HARIAN TERBARU:
${JSON.stringify(reports.slice(0, 5), null, 2)}

RIWAYAT CHAT:
${chatHistory.map(m => `${m.role === 'user' ? 'User' : 'Asisten AI'}: ${m.text}`).join('\n')}

User: ${userMessage}
Asisten AI:`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.6-flash',
      contents: systemPrompt
    });

    return response.text || "Maaf, tidak ada respons dari sistem AI.";
  } catch (err) {
    console.error("Error in chatWithAiAssistant:", err);
    return `Mohon maaf, terjadi kendala saat menghubungi layanan Gemini AI. Namun data proyek Anda (${project?.name || 'Kosan Elpix'}) tetap tersimpan aman.`;
  }
}

