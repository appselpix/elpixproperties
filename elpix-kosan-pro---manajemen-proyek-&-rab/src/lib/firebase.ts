import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth, sendPasswordResetEmail, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import { getFirestore, doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, query, where, onSnapshot, writeBatch } from "firebase/firestore";

// Configuration from firebase-applet-config.json
const firebaseConfig = {
  apiKey: "AIzaSyCAB-J9hj7eTch-81qpQkKTRljCjnAgPcM",
  authDomain: "gen-lang-client-0945978722.firebaseapp.com",
  projectId: "gen-lang-client-0945978722",
  storageBucket: "gen-lang-client-0945978722.firebasestorage.app",
  messagingSenderId: "470717633777",
  appId: "1:470717633777:web:2e34314eac4090b541c550"
};

const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);
export const db = getFirestore(app, "ai-studio-elpixkosanproman-c6bfe8a1-3fff-470f-9227-11d833cc2bab");
export { firebaseConfig };

/**
 * Cloudinary Configuration & Helper
 * Cloud Name: p7mpnqsc
 * Upload Preset: ukd3yjk7
 */
export const CLOUDINARY_CLOUD_NAME = "p7mpnqsc";
export const CLOUDINARY_UPLOAD_PRESET = "ukd3yjk7";

export async function uploadToCloudinary(fileOrBase64: File | string, folderPath: string = "uploads"): Promise<string> {
  try {
    let uploadPayload = fileOrBase64;
    if (typeof fileOrBase64 === "string") {
      // Return directly if already an http/https URL
      if (fileOrBase64.startsWith("http://") || fileOrBase64.startsWith("https://")) {
        return fileOrBase64;
      }
      if (!fileOrBase64.startsWith("data:")) {
        uploadPayload = `data:image/jpeg;base64,${fileOrBase64}`;
      }
    }

    const formData = new FormData();
    formData.append("file", uploadPayload);
    formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
    if (folderPath) {
      formData.append("folder", folderPath);
    }

    const response = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`, {
      method: "POST",
      body: formData,
    });

    if (response.ok) {
      const data = await response.json();
      if (data.secure_url) return data.secure_url;
      if (data.url) return data.url;
    }
    console.warn("Cloudinary upload failed or non-ok response, using compressed fallback image.");
  } catch (error: any) {
    console.warn("Cloudinary Upload Error, falling back to compressed base64:", error);
  }

  // Fallback: Compress image to lightweight Base64 JPEG URL so saving to Firestore never fails
  try {
    return await compressImageToBase64(fileOrBase64);
  } catch (e) {
    if (typeof fileOrBase64 === "string") return fileOrBase64;
    return "";
  }
}

async function compressImageToBase64(fileOrBase64: File | string, maxWidth = 1024, quality = 0.7): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = document.createElement("canvas");
      let width = img.width;
      let height = img.height;
      if (width > maxWidth) {
        height = Math.round((height * maxWidth) / width);
        width = maxWidth;
      }
      canvas.width = width || 800;
      canvas.height = height || 600;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      } else {
        resolve(typeof fileOrBase64 === "string" ? fileOrBase64 : "");
      }
    };
    img.onerror = () => {
      resolve(typeof fileOrBase64 === "string" ? fileOrBase64 : "");
    };

    if (typeof fileOrBase64 === "string") {
      img.src = fileOrBase64;
    } else {
      const reader = new FileReader();
      reader.onload = (e) => {
        img.src = e.target?.result as string;
      };
      reader.readAsDataURL(fileOrBase64);
    }
  });
}

// Export uploadFileToStorage as alias for uploadToCloudinary for seamless compatibility
export const uploadFileToStorage = uploadToCloudinary;

/**
 * Helper to create auth user without logging out current user (for Admin adding users)
 */
export async function createAuthUserAsAdmin(email: string, pass: string): Promise<string> {
  const tempAppName = `TempApp-${Date.now()}`;
  const tempApp = initializeApp(firebaseConfig, tempAppName);
  const tempAuth = getAuth(tempApp);
  try {
    const userCred = await createUserWithEmailAndPassword(tempAuth, email, pass);
    const newUid = userCred.user.uid;
    await signOut(tempAuth);
    return newUid;
  } catch (error: any) {
    throw error;
  }
}

