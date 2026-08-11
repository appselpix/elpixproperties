import React, { useState, useRef, useEffect } from 'react';
import { SearchableSelect } from './SearchableSelect';
import { 
  Sparkles, 
  Bot, 
  TrendingUp, 
  MessageSquare, 
  CheckCircle2, 
  AlertTriangle, 
  ShieldCheck, 
  Share2, 
  Copy, 
  RefreshCw,
  HardHat,
  FileText,
  DollarSign,
  ArrowRight,
  Send,
  User,
  Building2,
  BedDouble,
  Users,
  Lock
} from 'lucide-react';
import { KosanProject, RabItem, DailyReport, AIAnalysisResult, QCItem, RabCategory, UserProfile } from '../types';
import { formatIDR } from '../utils/format';
import { analyzeProjectProgress, generateExecutiveSummary, generateQcChecklist, optimizeRab, chatWithAiAssistant } from '../lib/gemini';

interface AiAssistantViewProps {
  projects: KosanProject[];
  rabItems: RabItem[];
  reports: DailyReport[];
  selectedProjectId: string;
  setSelectedProjectId: (id: string) => void;
  currentSupervisor: string;
  currentUser?: UserProfile | null;
  autoTriggerOptimize?: boolean;
}

interface ChatMessage {
  id: string;
  sender: 'user' | 'model';
  text: string;
  timestamp: string;
}

export const AiAssistantView: React.FC<AiAssistantViewProps> = ({
  projects,
  rabItems,
  reports,
  selectedProjectId,
  setSelectedProjectId,
  currentSupervisor,
  currentUser
}) => {
  const [activeAiTab, setActiveAiTab] = useState<'chat' | 'analyze' | 'wa' | 'qc' | 'optimize'>('chat');
  const [loading, setLoading] = useState<boolean>(false);

  // 2-Way Interactive Chat state
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      id: 'msg-1',
      sender: 'model',
      text: `Halo ${currentUser?.name || 'Bapak/Ibu'}! Saya adalah Asisten AI Interaktif PT Elpix Global Vision. 

Saya aktif berdiskusi 2 arah dengan Anda untuk mendiskusikan RAB, estimasi biaya material/tukang, mengecek progres fisik, serta berkonsultasi seputar teknis bangunan kosan. 

Ada yang ingin Anda tanyakan atau hitung bersama hari ini?`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);
  const [inputMessage, setInputMessage] = useState<string>('');
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Analysis result state
  const [analysisResult, setAnalysisResult] = useState<AIAnalysisResult | null>(null);

  // WA executive result state
  const [waMessage, setWaMessage] = useState<string>('');

  // QC Checklist state
  const [qcCategory, setQcCategory] = useState<string>('Kamar Mandi & Sanitari');
  const [qcRoomScope, setQcRoomScope] = useState<string>('Kamar Mandi Dalam Lantai 1 & 2');
  const [qcItems, setQcItems] = useState<QCItem[]>([]);

  // RAB Optimization state
  const [optimizationResult, setOptimizationResult] = useState<{
    suggestions: { category: string; title: string; potentialSaving: string; advice: string }[];
    totalEstimatedSaving: string;
  } | null>(null);

  // Selected project object
  const currentProj = selectedProjectId === 'ALL' ? projects[0] : (projects.find(p => p.id === selectedProjectId) || projects[0]);
  const projRab = rabItems.filter(r => r.projectId === currentProj?.id);
  const projReports = reports.filter(r => r.projectId === currentProj?.id);

  useEffect(() => {
    if (activeAiTab === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, activeAiTab]);

  // Handle 2-Way Interactive Chat Send
  const handleSendMessage = async (customText?: string) => {
    const textToSend = customText || inputMessage;
    if (!textToSend.trim() || loading) return;

    const userMsgObj: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setChatMessages(prev => [...prev, userMsgObj]);
    if (!customText) setInputMessage('');
    setLoading(true);

    try {
      const historyFormatted = chatMessages.slice(-6).map(m => ({
        role: m.sender,
        text: m.text
      }));

      const replyText = await chatWithAiAssistant(
        textToSend,
        historyFormatted,
        currentProj,
        projects,
        projRab.length > 0 ? projRab : rabItems,
        projReports.length > 0 ? projReports : reports,
        currentUser?.role || 'Viewer',
        currentUser?.name || 'Pengguna'
      );

      const aiMsgObj: ChatMessage = {
        id: `model-${Date.now()}`,
        sender: 'model',
        text: replyText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };

      setChatMessages(prev => [...prev, aiMsgObj]);
    } catch (err) {
      console.error(err);
      setChatMessages(prev => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: 'model',
          text: 'Mohon maaf, terjadi kendala teknis saat memproses percakapan Anda. Silakan coba kembali.',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  // 1. Run Analysis (Client-side Gemini API)
  const handleRunAnalysis = async () => {
    if (!currentProj) return;
    setLoading(true);
    try {
      const data = await analyzeProjectProgress(currentProj, projRab, projReports.slice(0, 5));
      setAnalysisResult(data);
    } catch (err) {
      console.error(err);
      alert('Gagal memproses analisis AI Gemini.');
    } finally {
      setLoading(false);
    }
  };

  // 2. Generate WA Executive (Client-side Gemini API)
  const handleGenerateWa = async () => {
    if (!currentProj) return;
    setLoading(true);
    try {
      const latestRep = projReports[0] || reports[0] || {};
      const data = await generateExecutiveSummary(currentProj, latestRep, currentProj.workerCount || 15);
      setWaMessage(data.message || '');
    } catch (err) {
      console.error(err);
      alert('Gagal membuat laporan WhatsApp via Gemini.');
    } finally {
      setLoading(false);
    }
  };

  // 3. Generate QC Checklist (Client-side Gemini API)
  const handleGenerateQC = async () => {
    setLoading(true);
    try {
      const data = await generateQcChecklist(qcCategory, qcRoomScope);
      if (data.checklist) {
        setQcItems(data.checklist);
      }
    } catch (err) {
      console.error(err);
      alert('Gagal membuat checklist QC via Gemini.');
    } finally {
      setLoading(false);
    }
  };

  // 4. Run RAB Optimization (Client-side Gemini API)
  const handleRunOptimization = async () => {
    if (!currentProj) return;
    setLoading(true);
    try {
      const data = await optimizeRab(currentProj, projRab.length > 0 ? projRab : rabItems);
      setOptimizationResult(data);
    } catch (err) {
      console.error(err);
      alert('Gagal memproses rekomendasi efisiensi RAB via Gemini.');
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    alert('✅ Pesan telah disalin ke clipboard! Siap ditempel (paste) ke WhatsApp.');
  };

  return (
    <div className="space-y-6">
      
      {/* Header Bar */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 p-6 rounded-2xl text-white shadow-xl border border-indigo-900/50 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 bg-amber-500/20 text-amber-400 border border-amber-500/30 px-3 py-1 rounded-full text-xs font-bold mb-2">
            <Sparkles className="w-3.5 h-3.5 animate-spin" />
            Asisten Interaktif Google Gemini 2.5 Flash
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight flex items-center gap-2">
            Asisten AI Diskusi 2-Arah PT Elpix
          </h2>
          <p className="text-slate-300 text-sm mt-1 max-w-2xl">
            Berdiskusi secara aktif 2 arah mengenai RAB, estimasi biaya, progres fisik kosan, jumlah tukang, hingga konsultasi konstruksi bangunan.
          </p>
        </div>

        <div className="flex flex-col gap-2 items-end">
          <div className="flex items-center bg-slate-800/90 rounded-xl p-1.5 border border-indigo-700/60 min-w-[240px]">
            <span className="text-xs text-slate-300 px-2 font-medium shrink-0">Fokus Proyek:</span>
            <SearchableSelect
              options={projects.map(p => ({ value: p.id, label: `${p.code} - ${p.name}` }))}
              value={currentProj?.id || ''}
              onChange={setSelectedProjectId}
              placeholder="Pilih Proyek..."
              searchPlaceholder="Ketik proyek..."
              className="flex-1"
            />
          </div>

          <span className="text-[11px] text-amber-300/80 bg-slate-800/50 px-2.5 py-0.5 rounded-md border border-slate-700">
            User: <strong>{currentUser?.name || 'User'}</strong> ({currentUser?.role || 'Viewer'})
          </span>
        </div>
      </div>

      {/* 5 Feature Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        {[
          { id: 'chat', label: '💬 Obrolan Interaktif 2-Arah', desc: 'Diskusi aktif RAB & progres' },
          { id: 'analyze', label: '📊 Analisis Risiko & Anggaran', desc: 'Evaluasi progres & burn rate' },
          { id: 'wa', label: '📲 Generator WhatsApp', desc: 'Draft eksekutif Direksi' },
          { id: 'qc', label: '✅ Checklist Inspeksi QC', desc: 'Pemeriksaan kualitas kamar kos' },
          { id: 'optimize', label: '💡 Efisiensi & Hemat RAB', desc: 'Value engineering kosan' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => {
              setActiveAiTab(t.id as any);
              if (t.id === 'analyze' && !analysisResult && !loading) handleRunAnalysis();
              if (t.id === 'wa' && !waMessage && !loading) handleGenerateWa();
              if (t.id === 'qc' && qcItems.length === 0 && !loading) handleGenerateQC();
              if (t.id === 'optimize' && !optimizationResult && !loading) handleRunOptimization();
            }}
            className={`flex-1 min-w-[200px] p-3.5 rounded-2xl border text-left transition flex flex-col justify-between ${
              activeAiTab === t.id
                ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold shadow-lg shadow-amber-500/10'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-amber-500/40'
            }`}
          >
            <span className="text-sm font-extrabold">{t.label}</span>
            <span className={`text-[11px] mt-0.5 ${activeAiTab === t.id ? 'text-slate-900 font-semibold' : 'text-slate-400'}`}>
              {t.desc}
            </span>
          </button>
        ))}
      </div>

      {/* TAB 0: 2-WAY INTERACTIVE CHAT AI */}
      {activeAiTab === 'chat' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col h-[620px] overflow-hidden">
          
          {/* Chat Header */}
          <div className="bg-slate-900 text-white p-4 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-amber-500 rounded-xl text-slate-950">
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-sm flex items-center gap-2">
                  Asisten Konsultasi Konstruksi & RAB PT Elpix
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                </h3>
                <p className="text-xs text-slate-400">
                  Fokus Diskusi: <span className="text-amber-300 font-semibold">{currentProj?.name}</span>
                </p>
              </div>
            </div>

            <button
              onClick={() => setChatMessages([
                {
                  id: `reset-${Date.now()}`,
                  sender: 'model',
                  text: `Halo ${currentUser?.name || 'Bapak/Ibu'}! Sesi percakapan baru siap. Apa yang ingin Anda tanyakan seputar RAB atau teknis proyek?`,
                  timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                }
              ])}
              className="text-slate-400 hover:text-white text-xs font-semibold px-2 py-1 rounded bg-slate-800 border border-slate-700 flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3" /> Bersihkan Chat
            </button>
          </div>

          {/* Quick Discussion Prompts Chips */}
          <div className="bg-slate-50 dark:bg-slate-800/40 p-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 overflow-x-auto no-scrollbar">
            <span className="text-[11px] font-bold text-slate-400 whitespace-nowrap pl-1">Pertanyaan Cepat:</span>
            {[
              'Berapa total RAB & sisa anggaran proyek ini?',
              'Bagaimana progres fisik dan kamar ready?',
              'Berapa jumlah tukang aktif di lapangan?',
              'Tolong ubah budget proyek ini (Cek Akses Viewer)',
              'Saran waterproofing kamar mandi kosan?'
            ].map((prompt, idx) => (
              <button
                key={idx}
                onClick={() => handleSendMessage(prompt)}
                className="text-xs bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 hover:border-amber-500 px-3 py-1 rounded-full whitespace-nowrap font-medium transition"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Chat Messages Body */}
          <div className="flex-1 p-4 overflow-y-auto space-y-4 bg-slate-100/50 dark:bg-slate-950/40">
            {chatMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex items-start gap-3 ${msg.sender === 'user' ? 'flex-row-reverse' : ''}`}
              >
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs flex-shrink-0 ${
                  msg.sender === 'user' 
                    ? 'bg-amber-500 text-slate-950' 
                    : 'bg-indigo-600 text-white'
                }`}>
                  {msg.sender === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                </div>

                <div className={`max-w-[80%] rounded-2xl p-4 text-xs leading-relaxed space-y-1 ${
                  msg.sender === 'user'
                    ? 'bg-amber-500 text-slate-950 font-medium rounded-tr-none'
                    : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 shadow-sm rounded-tl-none whitespace-pre-wrap'
                }`}>
                  <div className="flex items-center justify-between gap-4 border-b border-black/5 dark:border-white/5 pb-1 mb-1">
                    <span className="font-extrabold text-[10px] opacity-75">
                      {msg.sender === 'user' ? (currentUser?.name || 'Anda') : 'Asisten AI PT Elpix'}
                    </span>
                    <span className="text-[9px] opacity-60">{msg.timestamp}</span>
                  </div>
                  <div>{msg.text}</div>
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center flex-shrink-0">
                  <Bot className="w-4 h-4 animate-spin" />
                </div>
                <div className="bg-white dark:bg-slate-900 text-slate-500 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 text-xs italic">
                  AI sedang mengetik jawaban & menghitung data RAB...
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Chat Input Box */}
          <div className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2">
            <input
              type="text"
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSendMessage();
              }}
              placeholder="Ketik pertanyaan atau permintaan diskusi RAB & konstruksi..."
              className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-4 py-2.5 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
            <button
              onClick={() => handleSendMessage()}
              disabled={loading || !inputMessage.trim()}
              className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold px-4 py-2.5 rounded-xl transition flex items-center gap-1.5 text-xs shadow-md disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span>Kirim</span>
            </button>
          </div>

        </div>
      )}

      {/* TAB 1: ANALYZE PROGRESS & BUDGET */}
      {activeAiTab === 'analyze' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-amber-500" />
                Analisis Kesehatan Proyek & Risiko Lapangan
              </h3>
              <p className="text-xs text-slate-500">Menganalisis kecepatan progres fisik, serapan dana RAB, dan kendala dari laporan harian mandor</p>
            </div>
            <button
              onClick={handleRunAnalysis}
              disabled={loading}
              className="bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 transition disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              {loading ? 'Menganalisis...' : 'Perbarui Analisis AI'}
            </button>
          </div>

          {loading ? (
            <div className="py-16 text-center space-y-3">
              <Sparkles className="w-10 h-10 text-amber-500 animate-spin mx-auto" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">AI sedang mengevaluasi data RAB dan Laporan Lapangan PT Elpix...</p>
              <p className="text-xs text-slate-400">Harap tunggu beberapa detik.</p>
            </div>
          ) : analysisResult ? (
            <div className="space-y-6">
              {/* Top Banner Status */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-slate-50 dark:bg-slate-800/80 p-4 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-slate-400 uppercase block">Kesehatan Anggaran RAB</span>
                    <strong className={`text-lg font-extrabold ${
                      analysisResult.budgetHealth === 'Aman' ? 'text-emerald-600 dark:text-emerald-400' :
                      analysisResult.budgetHealth === 'Waspada Overbudget' ? 'text-amber-600 dark:text-amber-400' : 'text-rose-600'
                    }`}>
                      {analysisResult.budgetHealth}
                    </strong>
                  </div>
                  <span className="text-3xl">💰</span>
                </div>

                <div className="bg-slate-50 dark:bg-slate-800/80 p-4 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-slate-400 uppercase block">Status Waktu & Jadwal</span>
                    <strong className={`text-lg font-extrabold ${
                      analysisResult.progressStatus === 'Tepat Waktu' ? 'text-blue-600 dark:text-blue-400' : 'text-amber-600'
                    }`}>
                      {analysisResult.progressStatus}
                    </strong>
                  </div>
                  <span className="text-3xl">⏱️</span>
                </div>
              </div>

              {/* Executive Summary Paragraph */}
              <div className="bg-gradient-to-r from-amber-500/10 via-orange-500/5 to-transparent p-5 rounded-2xl border border-amber-500/30">
                <h4 className="text-xs font-extrabold uppercase text-amber-800 dark:text-amber-400 mb-1 flex items-center gap-1.5">
                  <Bot className="w-4 h-4" /> Ringkasan Evaluasi Eksekutif AI:
                </h4>
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200 leading-relaxed">
                  {analysisResult.summary}
                </p>
              </div>

              {/* Risks & Recommendations Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Key Risks */}
                <div className="bg-rose-50/50 dark:bg-rose-950/20 p-5 rounded-2xl border border-rose-200 dark:border-rose-900/40">
                  <h4 className="text-xs font-extrabold uppercase text-rose-800 dark:text-rose-400 mb-3 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" /> Potensi Risiko yang Harus Diwaspadai:
                  </h4>
                  <ul className="space-y-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                    {analysisResult.keyRisks?.map((risk, idx) => (
                      <li key={idx} className="flex items-start gap-2 bg-white dark:bg-slate-900 p-2.5 rounded-xl border border-rose-100 dark:border-rose-900/30">
                        <span className="text-rose-500 font-bold">•</span>
                        <span>{risk}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Recommendations */}
                <div className="bg-emerald-50/50 dark:bg-emerald-950/20 p-5 rounded-2xl border border-emerald-200 dark:border-emerald-900/40">
                  <h4 className="text-xs font-extrabold uppercase text-emerald-800 dark:text-emerald-400 mb-3 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" /> Rekomendasi Tindakan Pengawas Lapangan:
                  </h4>
                  <ul className="space-y-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                    {analysisResult.recommendations?.map((rec, idx) => (
                      <li key={idx} className="flex items-start gap-2 bg-white dark:bg-slate-900 p-2.5 rounded-xl border border-emerald-100 dark:border-emerald-900/30">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0 mt-0.5" />
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ) : (
            <div className="py-12 text-center">
              <button
                onClick={handleRunAnalysis}
                className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold px-6 py-3 rounded-xl shadow-lg transition"
              >
                🚀 Mulai Analisis AI Sekarang
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: WHATSAPP EXECUTIVE GENERATOR */}
      {activeAiTab === 'wa' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Share2 className="w-5 h-5 text-emerald-500" />
                Generator Laporan Eksekutif WhatsApp
              </h3>
              <p className="text-xs text-slate-500">Menyusun draf laporan harian yang sangat rapi dan profesional untuk dilaporkan kepada Direksi / Manajemen PT Elpix via WA</p>
            </div>
            <button
              onClick={handleGenerateWa}
              disabled={loading}
              className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 transition disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              {loading ? 'Merangkum...' : 'Buat Ulang Draft WA'}
            </button>
          </div>

          {loading ? (
            <div className="py-16 text-center space-y-3">
              <Sparkles className="w-10 h-10 text-emerald-500 animate-spin mx-auto" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">Menyusun format laporan WhatsApp eksekutif terbaik...</p>
            </div>
          ) : waMessage ? (
            <div className="space-y-4">
              <div className="bg-slate-950 text-emerald-300 font-mono text-xs sm:text-sm p-5 rounded-2xl border border-emerald-900/50 whitespace-pre-wrap leading-relaxed shadow-inner">
                {waMessage}
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="text-xs text-slate-500">Siap dikirim ke grup WhatsApp Manajemen PT Elpix.</span>
                <button
                  onClick={() => copyToClipboard(waMessage)}
                  className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold px-6 py-2.5 rounded-xl shadow-lg shadow-emerald-500/20 flex items-center gap-2 text-sm transition"
                >
                  <Copy className="w-4 h-4" />
                  Salin Teks (Copy to Clipboard)
                </button>
              </div>
            </div>
          ) : (
            <div className="py-12 text-center">
              <button
                onClick={handleGenerateWa}
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-6 py-3 rounded-xl shadow-lg transition"
              >
                📲 Buat Laporan WhatsApp Sekarang
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: QC CHECKLIST GENERATOR */}
      {activeAiTab === 'qc' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 p-6 space-y-6">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-blue-500" />
              Checklist Inspeksi Kualitas (QC Checklist) Kamar Kos
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">Pilih kategori pekerjaan dan ruang untuk mendapatkan panduan standar kualitas pemeriksaan fisik lapangan</p>
          </div>

          {/* Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 bg-slate-50 dark:bg-slate-800/60 p-4 rounded-xl border border-slate-200 dark:border-slate-700 items-end">
            <div className="sm:col-span-5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Kategori Pekerjaan
              </label>
              <SearchableSelect
                options={[
                  { value: 'Kamar Mandi & Sanitari', label: 'Kamar Mandi & Sanitari (Waterproofing, TOTO)' },
                  { value: 'MEP (Mekanikal, Elektrikal, Plumbing)', label: 'MEP (Instalasi AC Daikin, Listrik Token, Air)' },
                  { value: 'Interior & Furnitur Kamar Kos', label: 'Interior & Furnitur (Lemari HPL, Meja Belajar, Vinyl)' },
                  { value: 'Arsitektur & Dinding', label: 'Arsitektur (Dinding Hebel, Plester, Acian, Cat)' },
                  { value: 'Struktur & Pondasi', label: 'Struktur (Beton Kolom, Balok, Sloof K-250)' }
                ]}
                value={qcCategory}
                onChange={setQcCategory}
                placeholder="Pilih Kategori QC..."
                searchPlaceholder="Ketik kategori..."
              />
            </div>

            <div className="sm:col-span-4">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Area Ruang / Lingkup
              </label>
              <input
                type="text"
                value={qcRoomScope}
                onChange={(e) => setQcRoomScope(e.target.value)}
                placeholder="misal: 20 Kamar Kos Lantai 2"
                className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white font-medium"
              />
            </div>

            <div className="sm:col-span-3">
              <button
                onClick={handleGenerateQC}
                disabled={loading}
                className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs py-2.5 px-4 rounded-xl shadow-md transition flex items-center justify-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                {loading ? 'Membuat...' : 'Buat Checklist QC'}
              </button>
            </div>
          </div>

          {/* QC Items List */}
          {loading ? (
            <div className="py-12 text-center space-y-2">
              <Sparkles className="w-8 h-8 text-blue-500 animate-spin mx-auto" />
              <p className="text-xs font-bold text-slate-700 dark:text-slate-300">Merumuskan standar kelulusan fisik QC kamar kosan...</p>
            </div>
          ) : qcItems.length > 0 ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-slate-500 px-1">
                <span>Daftar Pemeriksaan Standar PT Elpix:</span>
                <span>{qcItems.filter(i => i.isChecked).length} dari {qcItems.length} lolos uji</span>
              </div>

              {qcItems.map((item, idx) => (
                <div 
                  key={idx}
                  onClick={() => {
                    const updated = [...qcItems];
                    updated[idx].isChecked = !updated[idx].isChecked;
                    setQcItems(updated);
                  }}
                  className={`p-4 rounded-xl border transition cursor-pointer flex items-start gap-3.5 ${
                    item.isChecked
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800'
                      : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 hover:border-blue-400'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={item.isChecked}
                    onChange={() => {}}
                    className="mt-1 w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500 cursor-pointer"
                  />
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <h4 className={`text-sm font-bold ${item.isChecked ? 'text-emerald-900 dark:text-emerald-200 line-through' : 'text-slate-900 dark:text-white'}`}>
                        {item.title}
                      </h4>
                      <span className="text-[10px] bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded font-semibold">
                        {item.category}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                      {item.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center text-slate-400">
              <p className="text-xs">Tekan tombol "Buat Checklist QC" untuk merancang standar pengujian kamar kos.</p>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: RAB VALUE ENGINEERING / OPTIMIZATION */}
      {activeAiTab === 'optimize' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-emerald-500" />
                Rekomendasi Efisiensi & Hemat RAB (Value Engineering)
              </h3>
              <p className="text-xs text-slate-500">Inovasi teknik konstruksi untuk menekan biaya pembangunan kosan tanpa mengorbankan kualitas & kenyamanan</p>
            </div>
            <button
              onClick={handleRunOptimization}
              disabled={loading}
              className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 transition disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              {loading ? 'Menganalisis...' : 'Perbarui Efisiensi AI'}
            </button>
          </div>

          {loading ? (
            <div className="py-16 text-center space-y-3">
              <Sparkles className="w-10 h-10 text-emerald-500 animate-spin mx-auto" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">AI sedang mencari celah penghematan biaya pada RAB {currentProj?.name}...</p>
            </div>
          ) : optimizationResult ? (
            <div className="space-y-6">
              {/* Total saving highlight */}
              <div className="bg-gradient-to-r from-emerald-500 to-teal-600 text-white p-5 rounded-2xl shadow-lg flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-100">Estimasi Total Penghematan Biaya</span>
                  <h3 className="text-2xl sm:text-3xl font-black mt-1">
                    {optimizationResult.totalEstimatedSaving}
                  </h3>
                  <p className="text-xs text-emerald-100 mt-1">Dengan menerapkan 3-4 inovasi value engineering di bawah ini</p>
                </div>
                <div className="p-3 bg-white/20 rounded-2xl backdrop-blur-sm">
                  <TrendingUp className="w-8 h-8 text-white" />
                </div>
              </div>

              {/* Suggestions Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {optimizationResult.suggestions?.map((item, idx) => (
                  <div key={idx} className="bg-slate-50 dark:bg-slate-800/60 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between text-xs mb-2">
                        <span className="font-bold text-slate-500 bg-slate-200 dark:bg-slate-700 px-2.5 py-0.5 rounded-full">
                          {item.category}
                        </span>
                        <span className="font-extrabold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950 px-2.5 py-0.5 rounded-full">
                          Hemat {item.potentialSaving}
                        </span>
                      </div>

                      <h4 className="font-bold text-slate-900 dark:text-white text-base">
                        {item.title}
                      </h4>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                        {item.advice}
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-200/60 dark:border-slate-700/60 text-right">
                      <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
                        Direkomendasikan oleh AI PT Elpix &rarr;
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="py-12 text-center">
              <button
                onClick={handleRunOptimization}
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold px-6 py-3 rounded-xl shadow-lg transition"
              >
                💡 Analisis Penghematan RAB Sekarang
              </button>
            </div>
          )}
        </div>
      )}

    </div>
  );
};
