import express from 'express';
import path from 'path';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '50mb' })); // Support base64 image uploads if needed via API

// Helper to get GoogleGenAI client with lazy init
function getGenAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY tidak ditemukan di environment variables.');
  }
  return new GoogleGenAI({ apiKey });
}

// 1. API: Analyze Project Progress vs Budget (RAB)
app.post('/api/ai/analyze-progress', async (req, res) => {
  try {
    const { project, rabItems, reports } = req.body;
    
    if (!process.env.GEMINI_API_KEY) {
      return res.json({
        summary: "Analisis simulasi (API Key Gemini belum diset): Proyek berjalan dengan baik pada kecepatan 42.5%. Alokasi anggaran struktur dalam kendali. Waspadai cuaca sore hari di Bandung yang dapat melambat pekerjaan eksterior.",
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
      });
    }

    const ai = getGenAIClient();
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

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json'
      }
    });

    const text = response.text || "{}";
    const parsed = JSON.parse(text);
    res.json(parsed);
  } catch (error: any) {
    console.error('Error analyzing progress with AI:', error);
    res.status(500).json({ error: error.message || 'Terjadi kesalahan saat analisis AI.' });
  }
});

// 2. API: Generate Executive Summary for WhatsApp / Management
app.post('/api/ai/executive-summary', async (req, res) => {
  try {
    const { project, todayReport, totalWorkers } = req.body;
    
    if (!process.env.GEMINI_API_KEY) {
      const waMsg = `*LAPORAN HARIAN PROYEK PT ELPIX GLOBAL VISION*\n📅 Tanggal: ${todayReport?.date || new Date().toISOString().split('T')[0]}\n🏢 Proyek: ${project?.name || 'Proyek PT Elpix Global Vision'}\n👷 Mandor / Pengawas: ${todayReport?.supervisorName || 'Pengawas'}\n👷‍♂️ Total Pekerja: ${totalWorkers || todayReport?.workerCount || 15} orang\n☀️ Cuaca: ${todayReport?.weather || 'Cerah'}\n\n*RINGKASAN PEKERJAAN HARI INI:*\n${todayReport?.workSummary || 'Melanjutkan pekerjaan struktur dan arsitektur kosan.'}\n\n*KENDALA LAPANGAN:*\n${todayReport?.obstacles || 'Nihil / Lancar'}\n\n*RENCANA BESOK:*\n${todayReport?.tomorrowPlan || 'Melanjutkan target progres mingguan.'}\n\n*STATUS ANGGRAN & PROGRES:*\n• Progres Fisik Keseluruhan: ${project?.physicalProgress || 0}%\n• Realisasi Biaya: Rp ${(project?.actualSpent || 0).toLocaleString('id-ID')}\n\n_Dibuat otomatis oleh Sistem PT Elpix Global Vision_`;
      return res.json({ message: waMsg });
    }

    const ai = getGenAIClient();
    const prompt = `Buatkan draf pesan Laporan Progres Harian untuk dikirim via WhatsApp kepada Direktur PT Elpix.
Gunakan format yang sangat rapi, mudah dibaca, profesional, lengkap dengan emoji yang sesuai dan poin-poin jelas dalam Bahasa Indonesia.

Data Proyek: ${JSON.stringify(project)}
Laporan Hari Ini: ${JSON.stringify(todayReport)}`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt
    });

    res.json({ message: response.text });
  } catch (error: any) {
    console.error('Error generating executive summary:', error);
    res.status(500).json({ error: error.message || 'Gagal membuat laporan eksekutif.' });
  }
});

// 3. API: Generate Quality Control (QC) Checklist for Kosan Rooms
app.post('/api/ai/qc-checklist', async (req, res) => {
  try {
    const { category, roomScope } = req.body;
    
    if (!process.env.GEMINI_API_KEY) {
      const defaultQC = [
        { id: 'qc-1', category: category || 'Umum', title: 'Pemeriksaan Kerataan Permukaan', description: 'Pastikan dinding dan lantai tidak bergelombang menggunakan waterpass.', isChecked: false },
        { id: 'qc-2', category: category || 'Umum', title: 'Uji Kebocoran & Waterproofing', description: 'Lakukan rendam air selama 24 jam pada lantai kamar mandi kosan.', isChecked: false },
        { id: 'qc-3', category: category || 'Umum', title: 'Pengetesan Instalasi Listrik & MCB', description: 'Pastikan tegangan stabil dan saklar/stop kontak berfungsi normal di setiap titik kamar.', isChecked: false },
        { id: 'qc-4', category: category || 'Umum', title: 'Kerapian Sambungan & Sealant', description: 'Periksa sudut kusen pintu, jendela, dan sambungan sanitari dari celah.', isChecked: false },
        { id: 'qc-5', category: category || 'Umum', title: 'Kebersihan Area Kerja (Clean up)', description: 'Pastikan sisa semen atau cat tidak menempel pada keramik granit atau kaca jendela.', isChecked: false }
      ];
      return res.json({ checklist: defaultQC });
    }

    const ai = getGenAIClient();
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

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json'
      }
    });

    const text = response.text || "[]";
    const parsed = JSON.parse(text);
    res.json({ checklist: parsed });
  } catch (error: any) {
    console.error('Error generating QC checklist:', error);
    res.status(500).json({ error: error.message || 'Gagal membuat checklist QC.' });
  }
});

// 4. API: Optimize RAB / Cost Saving Suggestions for Kosan
app.post('/api/ai/optimize-rab', async (req, res) => {
  try {
    const { project, rabItems } = req.body;
    
    if (!process.env.GEMINI_API_KEY) {
      return res.json({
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
      });
    }

    const ai = getGenAIClient();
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

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json'
      }
    });

    const text = response.text || "{}";
    const parsed = JSON.parse(text);
    res.json(parsed);
  } catch (error: any) {
    console.error('Error optimizing RAB:', error);
    res.status(500).json({ error: error.message || 'Gagal menganalisis efisiensi RAB.' });
  }
});

// Vite middleware setup
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server PT Elpix Global Vision running on http://localhost:${PORT}`);
  });
}

startServer();
