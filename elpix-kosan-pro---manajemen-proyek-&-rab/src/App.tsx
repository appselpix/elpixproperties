/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { DashboardView } from './components/DashboardView';
import { ProjectsView } from './components/ProjectsView';
import { RabView } from './components/RabView';
import { DailyReportsView } from './components/DailyReportsView';
import { PhotoDocsView } from './components/PhotoDocsView';
import { AiAssistantView } from './components/AiAssistantView';
import { OpnameJasaView } from './components/OpnameJasaView';
import { LoginView } from './components/LoginView';
import { UserManagementView } from './components/UserManagementView';
import { KosanProject, RabItem, DailyReport, PhotoDocumentation, UserProfile, OpnameJasaRecord } from './types';
import { INITIAL_PROJECTS, INITIAL_RAB, INITIAL_REPORTS, INITIAL_PHOTOS, INITIAL_OPNAME_JASA } from './data/initialData';
import { Building2, Calculator, ClipboardCheck, Camera, Sparkles, AlertCircle, RefreshCw, Loader2 } from 'lucide-react';
import { auth, db } from './lib/firebase';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { collection, doc, getDoc, getDocs, onSnapshot, query, where, setDoc, deleteDoc, updateDoc, writeBatch } from 'firebase/firestore';

export default function App() {
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('ALL');
  const [currentSupervisor, setCurrentSupervisor] = useState<string>('Ir. Hendra Wijaya (Mandor Utama Dago)');

  // --- FIREBASE AUTH & USER MANAGEMENT STATE ---
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [usersList, setUsersList] = useState<UserProfile[]>([]);

  // Listen to Auth state and load User Profile from Firestore
  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      setAuthLoading(true);
      try {
        if (firebaseUser) {
          const docRef = doc(db, 'users', firebaseUser.uid);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            const profile = { id: docSnap.id, ...docSnap.data() } as UserProfile;
            if (profile.isActive) {
              setCurrentUser(profile);
              setCurrentSupervisor(`${profile.fullName} (${profile.position})`);
            } else {
              await signOut(auth);
              setCurrentUser(null);
              alert("Akun Anda telah dinonaktifkan oleh Administrator.");
            }
          } else {
            // Coba cari berdasarkan email
            const q = query(collection(db, 'users'), where('email', '==', firebaseUser.email));
            const querySnap = await getDocs(q);
            if (!querySnap.empty) {
              const profile = { id: querySnap.docs[0].id, ...querySnap.docs[0].data() } as UserProfile;
              if (profile.isActive) {
                setCurrentUser(profile);
                setCurrentSupervisor(`${profile.fullName} (${profile.position})`);
              } else {
                await signOut(auth);
                setCurrentUser(null);
              }
            } else {
              setCurrentUser(null);
            }
          }
        } else {
          setCurrentUser(null);
        }
      } catch (error) {
        console.error("Error loading user profile:", error);
        setCurrentUser(null);
      } finally {
        setAuthLoading(false);
      }
    });

    return () => unsubscribeAuth();
  }, []);

  // Subscribe to Users collection in Firestore ONLY when authenticated
  useEffect(() => {
    if (!currentUser) {
      setUsersList([]);
      return;
    }
    const usersRef = collection(db, 'users');
    const unsubscribeUsers = onSnapshot(usersRef, (snapshot) => {
      const list: UserProfile[] = [];
      snapshot.forEach(doc => {
        list.push({ id: doc.id, ...doc.data() } as UserProfile);
      });
      setUsersList(list);
    }, (err) => {
      console.error("Error subscribing to users table:", err);
    });

    return () => unsubscribeUsers();
  }, [currentUser]);

  const fetchUsers = async () => {
    if (!currentUser) return;
    try {
      const usersRef = collection(db, 'users');
      const snapshot = await getDocs(usersRef);
      const list: UserProfile[] = [];
      snapshot.forEach(doc => {
        list.push({ id: doc.id, ...doc.data() } as UserProfile);
      });
      setUsersList(list);
    } catch (err) {
      console.error("Error refreshing users:", err);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setCurrentUser(null);
    } catch (err) {
      console.error("Logout error:", err);
    }
  };

  // Persistent State for Projects, RAB, Reports, Photos, Opname Jasa synced with Firestore
  const [projects, setProjects] = useState<KosanProject[]>([]);
  const [rabItems, setRabItems] = useState<RabItem[]>([]);
  const [reports, setReports] = useState<DailyReport[]>([]);
  const [photos, setPhotos] = useState<PhotoDocumentation[]>([]);
  const [opnameRecords, setOpnameRecords] = useState<OpnameJasaRecord[]>([]);

  // State for jumping to Photo upload modal directly from a specific Daily Report
  const [targetReportIdForPhoto, setTargetReportIdForPhoto] = useState<string | null>(null);

  // --- REALTIME FIRESTORE SUBSCRIPTIONS ---
  useEffect(() => {
    if (!currentUser) return;

    // 1. Projects subscription
    const projectsUnsub = onSnapshot(collection(db, 'projects'), (snap) => {
      if (!snap.empty) {
        const list: KosanProject[] = [];
        snap.forEach(docSnap => {
          list.push({ id: docSnap.id, ...docSnap.data() } as KosanProject);
        });
        setProjects(list);
      } else {
        INITIAL_PROJECTS.forEach(p => {
          setDoc(doc(db, 'projects', p.id), p).catch(err => console.error("Error seeding project:", err));
        });
        setProjects(INITIAL_PROJECTS);
      }
    }, (err) => console.error("Error subscribing to projects:", err));

    // 2. RabItems subscription (Reads live data from Firestore)
    const rabUnsub = onSnapshot(collection(db, 'rabItems'), async (snap) => {
      if (!snap.empty) {
        const list: RabItem[] = [];
        snap.forEach(docSnap => {
          list.push({ id: docSnap.id, ...docSnap.data() } as RabItem);
        });
        setRabItems(list);
      } else {
        console.log("Seeding initial 466 items into Firestore...");
        const chunkSize = 400;
        for (let i = 0; i < INITIAL_RAB.length; i += chunkSize) {
          const batch = writeBatch(db);
          const chunk = INITIAL_RAB.slice(i, i + chunkSize);
          chunk.forEach(r => {
            batch.set(doc(db, 'rabItems', r.id), r);
          });
          await batch.commit().catch(console.error);
        }
      }
    }, (err) => console.error("Error subscribing to rabItems:", err));

    // 3. DailyReports subscription
    const reportsUnsub = onSnapshot(collection(db, 'dailyReports'), (snap) => {
      if (!snap.empty) {
        const list: DailyReport[] = [];
        snap.forEach(docSnap => {
          list.push({ id: docSnap.id, ...docSnap.data() } as DailyReport);
        });
        setReports(list);
      } else {
        INITIAL_REPORTS.forEach(rep => {
          setDoc(doc(db, 'dailyReports', rep.id), rep).catch(err => console.error("Error seeding dailyReport:", err));
        });
        setReports(INITIAL_REPORTS);
      }
    }, (err) => console.error("Error subscribing to dailyReports:", err));

    // 4. Photos subscription (Persistent in Firestore)
    const photosUnsub = onSnapshot(collection(db, 'photos'), (snap) => {
      const dummyPhotoIds = ['ph-1', 'ph-2', 'ph-3', 'ph-4', 'ph-5'];
      const list: PhotoDocumentation[] = [];
      snap.forEach(docSnap => {
        if (!dummyPhotoIds.includes(docSnap.id)) {
          list.push({ id: docSnap.id, ...docSnap.data() } as PhotoDocumentation);
        } else {
          deleteDoc(doc(db, 'photos', docSnap.id)).catch(() => {});
        }
      });
      setPhotos(list);
    }, (err) => console.error("Error subscribing to photos:", err));

    // 5. Opname Jasa subscription
    const opnameUnsub = onSnapshot(collection(db, 'opnameJasa'), (snap) => {
      if (!snap.empty) {
        const list: OpnameJasaRecord[] = [];
        snap.forEach(docSnap => {
          list.push({ id: docSnap.id, ...docSnap.data() } as OpnameJasaRecord);
        });
        setOpnameRecords(list);
      } else {
        INITIAL_OPNAME_JASA.forEach(op => {
          setDoc(doc(db, 'opnameJasa', op.id), op).catch(err => console.error("Error seeding opname:", err));
        });
        setOpnameRecords(INITIAL_OPNAME_JASA);
      }
    }, (err) => console.error("Error subscribing to opnameJasa:", err));

    return () => {
      projectsUnsub();
      rabUnsub();
      reportsUnsub();
      photosUnsub();
      opnameUnsub();
    };
  }, [currentUser]);

  // --- DELETE SPECIFIC IMPORTED RAB VERSION ---
  const handleDeleteRabVersion = async (versionNum: number, projectId?: string) => {
    if (versionNum === 1) {
      alert("🔒 DILINDUNGI: Versi 1 (Database Official LAP.HARIAN - 466 Item) telah dikunci dan dilindungi. Versi ini tidak dapat dihapus melalui website/UI.");
      return;
    }
    const itemsToDelete = rabItems.filter(r => {
      const matchVer = (r.version || 1) === versionNum;
      const matchProj = !projectId || projectId === 'ALL' || r.projectId === projectId;
      return matchVer && matchProj;
    });

    if (itemsToDelete.length === 0) {
      alert("Tidak ada item RAB pada versi ini yang ditemukan.");
      return;
    }

    try {
      const chunkSize = 400;
      for (let i = 0; i < itemsToDelete.length; i += chunkSize) {
        const batch = writeBatch(db);
        const chunk = itemsToDelete.slice(i, i + chunkSize);
        chunk.forEach(item => {
          batch.delete(doc(db, 'rabItems', item.id));
        });
        await batch.commit();
      }
    } catch (err) {
      console.error("Error deleting RAB version from Firestore:", err);
      alert("Terjadi kesalahan saat menghapus data dari database.");
      return;
    }

    const nextRab = rabItems.filter(r => !itemsToDelete.some(it => it.id === r.id));
    setRabItems(nextRab);

    const affectedProjectIds = Array.from(new Set(itemsToDelete.map(i => i.projectId))) as string[];
    affectedProjectIds.forEach(projId => {
      recalculateProjectMetrics(projId, nextRab);
    });

    alert(`✅ Berhasil menghapus PERMANEN ${itemsToDelete.length} item RAB Versi ${versionNum}!`);
  };

  // --- DELETE ALL IMPORTED RAB VERSIONS (>1) ---
  const handleDeleteAllImportedRab = async () => {
    const itemsToDelete = rabItems.filter(r => (r.version || 1) > 1);
    if (itemsToDelete.length === 0) {
      alert("Tidak ada file RAB import hasil unggahan Excel tambahan.");
      return;
    }

    try {
      const chunkSize = 400;
      for (let i = 0; i < itemsToDelete.length; i += chunkSize) {
        const batch = writeBatch(db);
        const chunk = itemsToDelete.slice(i, i + chunkSize);
        chunk.forEach(item => {
          batch.delete(doc(db, 'rabItems', item.id));
        });
        await batch.commit();
      }
    } catch (err) {
      console.error("Error deleting all imported RAB items from Firestore:", err);
      alert("Terjadi kesalahan saat menghapus data dari database.");
      return;
    }

    const nextRab = rabItems.filter(r => (r.version || 1) <= 1);
    setRabItems(nextRab);

    const affectedProjectIds = Array.from(new Set(itemsToDelete.map(i => i.projectId))) as string[];
    affectedProjectIds.forEach(projId => {
      recalculateProjectMetrics(projId, nextRab);
    });

    alert(`✅ Berhasil menghapus PERMANEN seluruh ${itemsToDelete.length} item RAB import tambahan.`);
  };

  // --- RESTORE / RESET TO 466 OFFICIAL SPREADSHEET ITEMS ---
  const handleResetSpreadsheetData = async () => {
    if (!window.confirm("Apakah Anda yakin ingin MERESET/MEMUAT ULANG 466 item RAB Pekerjaan Jasa dari Spreadsheet Official ke database?")) {
      return;
    }
    try {
      // Clear existing rabItems in Firestore
      const snap = await getDocs(collection(db, 'rabItems'));
      const chunkSize = 400;
      const docsArr = snap.docs;
      for (let i = 0; i < docsArr.length; i += chunkSize) {
        const batch = writeBatch(db);
        docsArr.slice(i, i + chunkSize).forEach(d => batch.delete(d.ref));
        await batch.commit();
      }

      // Re-seed 466 items
      for (let i = 0; i < INITIAL_RAB.length; i += chunkSize) {
        const batch = writeBatch(db);
        const chunk = INITIAL_RAB.slice(i, i + chunkSize);
        chunk.forEach(r => batch.set(doc(db, 'rabItems', r.id), r));
        await batch.commit();
      }

      localStorage.setItem('rabItems_seeded', 'true');
      setRabItems(INITIAL_RAB);
      alert("✅ Berhasil memuat ulang 466 item RAB dari Spreadsheet Official!");
    } catch (err) {
      console.error("Error resetting spreadsheet data:", err);
      alert("Gagal memuat ulang data. Silakan coba lagi.");
    }
  };

  // --- CRUD HANDLERS FOR PROJECTS ---
  const handleAddProject = async (newProj: KosanProject) => {
    try {
      await setDoc(doc(db, 'projects', newProj.id), newProj);
    } catch (err) {
      console.error("Error adding project to Firestore:", err);
    }
    setProjects(prev => [newProj, ...prev]);
  };

  const handleUpdateProject = async (updatedProj: KosanProject) => {
    try {
      await setDoc(doc(db, 'projects', updatedProj.id), updatedProj, { merge: true });
    } catch (err) {
      console.error("Error updating project in Firestore:", err);
    }
    setProjects(prev => prev.map(p => p.id === updatedProj.id ? updatedProj : p));
  };

  const handleDeleteProject = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'projects', id));
    } catch (err) {
      console.error("Error deleting project from Firestore:", err);
    }
    setProjects(prev => prev.filter(p => p.id !== id));
    setRabItems(prev => prev.filter(r => r.projectId !== id));
    setReports(prev => prev.filter(r => r.projectId !== id));
    setPhotos(prev => prev.filter(p => p.projectId !== id));
    if (selectedProjectId === id) setSelectedProjectId('ALL');
  };

  // --- CRUD HANDLERS FOR RAB ---
  const handleAddRabItem = async (newItem: RabItem) => {
    try {
      await setDoc(doc(db, 'rabItems', newItem.id), newItem);
    } catch (err) {
      console.error("Error adding RAB item to Firestore:", err);
    }
    const nextRab = [newItem, ...rabItems];
    setRabItems(nextRab);
    recalculateProjectMetrics(newItem.projectId, nextRab);
  };

  const handleBatchImportRabItems = async (newItems: RabItem[]) => {
    try {
      const chunkSize = 400;
      for (let i = 0; i < newItems.length; i += chunkSize) {
        const batch = writeBatch(db);
        const chunk = newItems.slice(i, i + chunkSize);
        chunk.forEach(item => {
          const itemRef = doc(db, 'rabItems', item.id);
          batch.set(itemRef, item);
        });
        await batch.commit();
      }
    } catch (err) {
      console.error("Error batch importing RAB items to Firestore:", err);
    }
    const nextRab = [...newItems, ...rabItems];
    setRabItems(nextRab);
    const affectedProjectIds = Array.from(new Set(newItems.map(i => i.projectId)));
    affectedProjectIds.forEach(projId => {
      recalculateProjectMetrics(projId, nextRab);
    });
  };

  const handleUpdateRabItem = async (updatedItem: RabItem) => {
    try {
      await setDoc(doc(db, 'rabItems', updatedItem.id), updatedItem, { merge: true });
    } catch (err) {
      console.error("Error updating RAB item in Firestore:", err);
    }
    const nextRab = rabItems.map(r => r.id === updatedItem.id ? updatedItem : r);
    setRabItems(nextRab);
    recalculateProjectMetrics(updatedItem.projectId, nextRab);
  };

  const handleDeleteRabItem = async (id: string) => {
    const target = rabItems.find(r => r.id === id);
    try {
      await deleteDoc(doc(db, 'rabItems', id));
    } catch (err) {
      console.error("Error deleting RAB item from Firestore:", err);
    }
    const nextRab = rabItems.filter(r => r.id !== id);
    setRabItems(nextRab);
    if (target) recalculateProjectMetrics(target.projectId, nextRab);
  };

  // Recalculate project total budget, spent, and weighted physical progress from its RAB items (using LATEST VERSION)
  const recalculateProjectMetrics = async (projId: string, currentRabList: RabItem[]) => {
    const projRabAll = currentRabList.filter(r => r.projectId === projId);
    if (projRabAll.length === 0) return;

    // Filter to latest version for this project
    const maxVersion = Math.max(...projRabAll.map(r => r.version || 1));
    const projRab = projRabAll.filter(r => (r.version || 1) === maxVersion);

    const totalB = projRab.reduce((acc, r) => acc + r.totalPrice, 0);
    const totalS = projRab.reduce((acc, r) => acc + r.actualSpent, 0);

    // Calculate weighted physical progress (% bobot terbobot)
    let weightedProg = 0;
    if (totalB > 0) {
      weightedProg = projRab.reduce((acc, r) => {
        const itemBobot = (r.totalPrice / totalB) * 100;
        return acc + (itemBobot * (r.progressPercentage / 100));
      }, 0);
    } else {
      weightedProg = projRab.reduce((acc, r) => acc + r.progressPercentage, 0) / projRab.length;
    }

    const newMetrics = {
      totalBudget: totalB > 0 ? totalB : 0,
      actualSpent: totalS,
      physicalProgress: Number(weightedProg.toFixed(2))
    };

    try {
      await updateDoc(doc(db, 'projects', projId), newMetrics);
    } catch (err) {
      console.error("Error updating project metrics in Firestore:", err);
    }

    setProjects(prev => prev.map(p => {
      if (p.id === projId) {
        return {
          ...p,
          totalBudget: totalB > 0 ? totalB : p.totalBudget,
          actualSpent: totalS,
          physicalProgress: Number(weightedProg.toFixed(2))
        };
      }
      return p;
    }));
  };

  // --- CRUD HANDLERS FOR DAILY REPORTS ---
  const handleAddReport = async (newRep: DailyReport) => {
    try {
      await setDoc(doc(db, 'dailyReports', newRep.id), newRep);
    } catch (err) {
      console.error("Error adding report to Firestore:", err);
    }
    setReports(prev => [newRep, ...prev]);
    syncProgressFromReport(newRep);
  };

  const handleUpdateReport = async (updatedRep: DailyReport) => {
    try {
      await setDoc(doc(db, 'dailyReports', updatedRep.id), updatedRep, { merge: true });
    } catch (err) {
      console.error("Error updating report in Firestore:", err);
    }
    setReports(prev => prev.map(r => r.id === updatedRep.id ? updatedRep : r));
    syncProgressFromReport(updatedRep);
  };

  const handleDeleteReport = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'dailyReports', id));
    } catch (err) {
      console.error("Error deleting report from Firestore:", err);
    }
    setReports(prev => prev.filter(r => r.id !== id));
  };

  const syncProgressFromReport = async (rep: DailyReport) => {
    if (!rep.progressItems || rep.progressItems.length === 0) return;

    let updatedRabList = [...rabItems];
    for (const pi of rep.progressItems) {
      const item = updatedRabList.find(i => i.id === pi.rabItemId);
      if (item) {
        const addedVol = pi.volQtyAdded || 0;
        const currentVol = item.volTerlaksana ?? Math.round(item.volume * (item.progressPercentage / 100) * 100) / 100;
        const newVolTerlaksana = Math.min(item.volume, currentVol + addedVol);
        const newSisaVol = Math.max(0, Math.round((item.volume - newVolTerlaksana) * 100) / 100);
        
        // Calculated percentage from volume, or add progressAdded if provided
        let newProg = item.volume > 0 
          ? Math.min(100, Math.round((newVolTerlaksana / item.volume) * 100 * 10) / 10)
          : Math.min(100, item.progressPercentage + (pi.progressAdded || 0));

        if (addedVol <= 0 && pi.progressAdded > 0) {
          newProg = Math.min(100, item.progressPercentage + pi.progressAdded);
        }

        const newSpent = item.actualSpent + (pi.costSpentToday || 0);
        const newStatus = newProg >= 100 ? 'Selesai' : (newProg > 0 ? 'Dalam Pengerjaan' : item.status);
        
        const updatedItem = {
          ...item,
          volTerlaksana: newVolTerlaksana,
          sisaVolume: newSisaVol,
          progressPercentage: newProg,
          actualSpent: newSpent,
          status: newStatus
        };
        try {
          await setDoc(doc(db, 'rabItems', item.id), updatedItem, { merge: true });
        } catch (err) {
          console.error("Error updating rabItem progress in Firestore:", err);
        }
        updatedRabList = updatedRabList.map(r => r.id === item.id ? updatedItem : r);
      }
    }

    setRabItems(updatedRabList);
    recalculateProjectMetrics(rep.projectId, updatedRabList);
  };

  // --- CRUD HANDLERS FOR OPNAME JASA ---
  const handleAddOpnameRecord = async (newRec: OpnameJasaRecord) => {
    try {
      await setDoc(doc(db, 'opnameJasa', newRec.id), newRec);
    } catch (err) {
      console.error("Error adding opname record to Firestore:", err);
    }
    setOpnameRecords(prev => {
      const exists = prev.some(r => r.id === newRec.id);
      if (exists) {
        return prev.map(r => r.id === newRec.id ? newRec : r);
      }
      return [newRec, ...prev];
    });
  };

  const handleUpdateOpnameRecord = async (updatedRec: OpnameJasaRecord) => {
    try {
      await setDoc(doc(db, 'opnameJasa', updatedRec.id), updatedRec, { merge: true });
    } catch (err) {
      console.error("Error updating opname record in Firestore:", err);
    }
    setOpnameRecords(prev => prev.map(r => r.id === updatedRec.id ? updatedRec : r));
  };

  const handleDeleteOpnameRecord = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'opnameJasa', id));
    } catch (err) {
      console.error("Error deleting opname record from Firestore:", err);
    }
    setOpnameRecords(prev => prev.filter(r => r.id !== id));
  };
  const handleAddPhoto = async (newPhoto: PhotoDocumentation) => {
    try {
      await setDoc(doc(db, 'photos', newPhoto.id), newPhoto);
    } catch (err) {
      console.error("Error saving photo to Firestore:", err);
    }
    setPhotos(prev => [newPhoto, ...prev.filter(p => p.id !== newPhoto.id)]);
    if (newPhoto.reportId) {
      setReports(prev => prev.map(r => {
        if (r.id === newPhoto.reportId) {
          const currentPhotos = r.photoIds || [];
          if (!currentPhotos.includes(newPhoto.id)) {
            const updatedPhotoIds = [...currentPhotos, newPhoto.id];
            updateDoc(doc(db, 'dailyReports', newPhoto.reportId!), { photoIds: updatedPhotoIds }).catch(err => console.error("Error updating report photoIds:", err));
            return { ...r, photoIds: updatedPhotoIds };
          }
        }
        return r;
      }));
    }
  };

  const handleUpdatePhoto = async (updatedPhoto: PhotoDocumentation) => {
    try {
      await setDoc(doc(db, 'photos', updatedPhoto.id), updatedPhoto, { merge: true });
    } catch (err) {
      console.error("Error updating photo in Firestore:", err);
    }
    setPhotos(prev => prev.map(p => p.id === updatedPhoto.id ? updatedPhoto : p));
  };

  const handleDeletePhoto = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'photos', id));
    } catch (err) {
      console.error("Error deleting photo from Firestore:", err);
    }
    setPhotos(prev => prev.filter(p => p.id !== id));
    setReports(prev => prev.map(r => ({
      ...r,
      photoIds: (r.photoIds || []).filter(pid => pid !== id)
    })));
  };

  // Reset data to clean state
  const handleResetDemoData = async () => {
    if (window.confirm("Riset semua data proyek ke kondisi bersih (0% progres, hapus laporan & foto)?")) {
      try {
        const pBatch = writeBatch(db);
        INITIAL_PROJECTS.forEach(p => pBatch.set(doc(db, 'projects', p.id), p));
        INITIAL_RAB.forEach(r => pBatch.set(doc(db, 'rabItems', r.id), r));
        await pBatch.commit();

        // Delete reports & photos
        reports.forEach(rep => deleteDoc(doc(db, 'dailyReports', rep.id)).catch(() => {}));
        photos.forEach(ph => deleteDoc(doc(db, 'photos', ph.id)).catch(() => {}));
        opnameRecords.forEach(op => deleteDoc(doc(db, 'opnameJasa', op.id)).catch(() => {}));

        alert("✅ Data proyek telah dibersihkan (kembali ke 0% progres & tanpa data dummy).");
      } catch (err) {
        console.error("Error resetting data in Firestore:", err);
      }
    }
  };

  // If still checking authentication
  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-slate-100 gap-4">
        <Loader2 className="w-10 h-10 animate-spin text-amber-500" />
        <p className="text-sm font-semibold text-slate-300 animate-pulse">
          Memverifikasi Autentikasi Firebase & Profil Pengguna...
        </p>
      </div>
    );
  }

  // If not logged in, show LoginView
  if (!currentUser) {
    return (
      <LoginView
        projects={projects}
        onLoginSuccess={(user) => {
          setCurrentUser(user);
          setCurrentSupervisor(`${user.fullName} (${user.position})`);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans selection:bg-amber-500 selection:text-slate-950 pb-16">
      
      {/* Navbar Header */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        projects={projects}
        selectedProjectId={selectedProjectId}
        setSelectedProjectId={setSelectedProjectId}
        currentSupervisor={currentSupervisor}
        setCurrentSupervisor={setCurrentSupervisor}
        currentUser={currentUser}
        onLogout={handleLogout}
        onUpdateCurrentUser={(updated) => {
          setCurrentUser(updated);
          setCurrentSupervisor(`${updated.fullName} (${updated.position})`);
        }}
      />

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        {activeTab === 'dashboard' && (
          <DashboardView
            projects={projects}
            rabItems={rabItems}
            reports={reports}
            photos={photos}
            selectedProjectId={selectedProjectId}
            setActiveTab={setActiveTab}
            onOpenReportModal={() => setActiveTab('reports')}
          />
        )}

        {activeTab === 'projects' && (
          <ProjectsView
            projects={projects}
            currentUser={currentUser}
            onAddProject={handleAddProject}
            onUpdateProject={handleUpdateProject}
            onDeleteProject={handleDeleteProject}
            onSelectProject={setSelectedProjectId}
            setActiveTab={setActiveTab}
          />
        )}

        {activeTab === 'rab' && (
          <RabView
            rabItems={rabItems}
            dailyReports={reports}
            projects={projects}
            selectedProjectId={selectedProjectId}
            setSelectedProjectId={setSelectedProjectId}
            currentUser={currentUser}
            onAddRabItem={handleAddRabItem}
            onImportRabItems={handleBatchImportRabItems}
            onUpdateRabItem={handleUpdateRabItem}
            onDeleteRabItem={handleDeleteRabItem}
            onDeleteRabVersion={handleDeleteRabVersion}
            onDeleteAllImportedRab={handleDeleteAllImportedRab}
            onResetSpreadsheetData={handleResetSpreadsheetData}
            onOpenAiOptimization={() => setActiveTab('ai')}
          />
        )}

        {activeTab === 'opname' && (
          <OpnameJasaView
            opnameRecords={opnameRecords}
            projects={projects}
            selectedProjectId={selectedProjectId}
            setSelectedProjectId={setSelectedProjectId}
            currentUser={currentUser}
            rabItems={rabItems}
            onAddOpnameRecord={handleAddOpnameRecord}
            onUpdateOpnameRecord={handleUpdateOpnameRecord}
            onDeleteOpnameRecord={handleDeleteOpnameRecord}
          />
        )}

        {activeTab === 'reports' && (
          <DailyReportsView
            reports={reports}
            projects={projects}
            rabItems={rabItems}
            photos={photos}
            selectedProjectId={selectedProjectId}
            setSelectedProjectId={setSelectedProjectId}
            currentSupervisor={currentSupervisor}
            currentUser={currentUser}
            onAddReport={handleAddReport}
            onUpdateReport={handleUpdateReport}
            onDeleteReport={handleDeleteReport}
            onOpenPhotoModalForReport={(repId) => {
              setTargetReportIdForPhoto(repId);
              setActiveTab('photos');
            }}
            onGenerateWaReport={(rep) => {
              setSelectedProjectId(rep.projectId);
              setActiveTab('ai');
            }}
          />
        )}

        {activeTab === 'photos' && (
          <PhotoDocsView
            photos={photos}
            projects={projects}
            rabItems={rabItems}
            selectedProjectId={selectedProjectId}
            setSelectedProjectId={setSelectedProjectId}
            currentSupervisor={currentSupervisor}
            currentUser={currentUser}
            onAddPhoto={handleAddPhoto}
            onUpdatePhoto={handleUpdatePhoto}
            onDeletePhoto={handleDeletePhoto}
            targetReportIdForPhoto={targetReportIdForPhoto}
            onCloseTargetReport={() => setTargetReportIdForPhoto(null)}
          />
        )}

        {activeTab === 'ai' && (
          <AiAssistantView
            projects={projects}
            rabItems={rabItems}
            reports={reports}
            selectedProjectId={selectedProjectId}
            setSelectedProjectId={setSelectedProjectId}
            currentSupervisor={currentSupervisor}
            currentUser={currentUser}
          />
        )}

        {activeTab === 'users' && (
          <UserManagementView
            users={usersList}
            projects={projects}
            currentUser={currentUser}
            onRefreshUsers={fetchUsers}
          />
        )}
      </main>

      {/* Footer & Reset Data */}
      <footer className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-12 pt-6 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
        <div>
          <p className="font-bold text-slate-700 dark:text-slate-300">
            PT ELPIX GLOBAL VISION - Sistem Manajemen Proyek Lapangan & RAB
          </p>
          <p className="mt-0.5">Didesain khusus untuk pengawas konstruksi, manajer proyek, dan direksi PT Elpix Global Vision. Powered by Google Gemini AI & Firebase.</p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleResetDemoData}
            className="text-slate-400 hover:text-rose-500 flex items-center gap-1 transition"
          >
            <RefreshCw className="w-3 h-3" /> Riset Data ke Contoh PT Elpix
          </button>
        </div>
      </footer>
    </div>
  );
}
