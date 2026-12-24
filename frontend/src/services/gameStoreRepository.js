// 把戰績儲存接到瀏覽器的 localStorage 與 Firestore
import { isFirebaseConfigured, loadFirestore } from './firebase'
import { createRecordStore } from './recordStore'

const COLLECTION_NAME = 'gameStores'

function createRemote(storageKey) {
  const open = async () => {
    const { api, database } = await loadFirestore()
    return { api, database, ref: api.doc(database, COLLECTION_NAME, storageKey) }
  }
  return {
    async read() {
      const { api, ref } = await open()
      return (await api.getDoc(ref)).data()?.records ?? []
    },
    // 用交易讀取後再寫入，兩台裝置同時存檔也不會互相蓋掉
    async update(change) {
      const { api, database, ref } = await open()
      return api.runTransaction(database, async (tx) => {
        const records = change((await tx.get(ref)).data()?.records ?? [])
        tx.set(ref, { records, updatedAt: new Date().toISOString() })
        return records
      })
    }
  }
}

function localStorageOrNull() {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

export function createRecordsStoreApi(storageKey) {
  return createRecordStore({
    key: storageKey,
    storage: localStorageOrNull(),
    remote: isFirebaseConfigured() ? createRemote(storageKey) : null
  })
}
