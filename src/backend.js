// Lapisan data: Firebase Auth (login Google) + Firestore dengan cache offline.
import { initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  collection, doc, setDoc, onSnapshot, serverTimestamp
} from 'firebase/firestore';

// Konfigurasi aplikasi web Firebase (proyek lari-8-minggu). Ini bukan rahasia:
// keamanan data dijaga oleh aturan Firestore (firestore.rules).
const firebaseConfig = {
  apiKey: 'AIzaSyCIEvMG0ifAJ1neSJsDfeClnCkKTdPZmJQ',
  authDomain: 'lari-8-minggu.firebaseapp.com',
  projectId: 'lari-8-minggu',
  storageBucket: 'lari-8-minggu.firebasestorage.app',
  messagingSenderId: '670325362930',
  appId: '1:670325362930:web:15482836afe8d3508cc06b'
};

export function createBackend() {
  const app = initializeApp(firebaseConfig);
  let fs;
  try {
    fs = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  } catch (e) {
    fs = initializeFirestore(app, {});
  }
  const auth = getAuth(app);
  auth.languageCode = 'id';
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });

  return {
    onAuth: cb => onAuthStateChanged(auth, u => cb(u && { email: u.email, emailVerified: u.emailVerified })),
    signIn: () => signInWithPopup(auth, provider),
    signOut: () => signOut(auth),
    // Semua sesi: koleksi progress, satu dokumen per sesi (mis. lari-3-2)
    watch: (cb, err) => onSnapshot(collection(fs, 'progress'), { includeMetadataChanges: true }, s => cb({
      docs: s.docs.map(d => ({ id: d.id, data: d.data() })),
      fromCache: s.metadata.fromCache,
      pending: s.metadata.hasPendingWrites,
    }), err),
    save: (id, v) => setDoc(doc(fs, 'progress', id), { done: v.done, date: v.date, note: v.note, updatedAt: serverTimestamp() }),
  };
}
