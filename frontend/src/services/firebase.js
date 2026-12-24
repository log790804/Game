const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
}

let loading = null

export function isFirebaseConfigured() {
  return import.meta.env.VITE_FIREBASE_ENABLED === 'true'
    && Boolean(firebaseConfig.apiKey)
    && Boolean(firebaseConfig.authDomain)
    && Boolean(firebaseConfig.projectId)
    && Boolean(firebaseConfig.appId)
}

// 需要時才下載 Firebase。用輕量版：只需要單次讀寫，離線時會直接失敗，不會一直等待
export function loadFirestore() {
  loading ??= Promise.all([import('firebase/app'), import('firebase/firestore/lite')])
    .then(([{ initializeApp }, api]) => ({ api, database: api.getFirestore(initializeApp(firebaseConfig)) }))
    .catch((error) => {
      loading = null // 下載失敗時，下次再試
      throw error
    })
  return loading
}
