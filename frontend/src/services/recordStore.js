// 一款遊戲的戰績：先存本機，再同步到遠端。
// 還沒上傳成功的紀錄會留在 pending，下次讀取時補傳，不會被遠端的舊資料蓋掉。
// 純函式與注入的儲存介面，可直接用 Node 測試。

export const RECORD_LIMIT = 10

// 早期各遊戲的欄位不同，統一成 { winner, scoreP1, scoreP2, date }
export function normalizeRecord(r) {
  const side = (i) => {
    const old = r.finalScores?.[i] ?? (i ? r.playerTwo : r.playerOne)
    return r[`scoreP${i + 1}`] ?? r[`coinP${i + 1}`] ?? old?.score ?? old?.floors ?? null
  }
  const winner = r.winner || '平手'
  return {
    winner: winner === '平手' || winner.endsWith('獲勝') ? winner : `${winner} 獲勝`,
    scoreP1: side(0),
    scoreP2: side(1),
    date: r.date ?? r.completedAt ?? r.finishedAt ?? r.startedAt ?? ''
  }
}

const keyOf = (r) => [r.date, r.winner, r.scoreP1, r.scoreP2].join('|')
const clean = (list) => (Array.isArray(list) ? list.filter((r) => r && typeof r === 'object').map(normalizeRecord) : [])

// 遠端紀錄加上還沒上傳的紀錄；clearedAt 之前的遠端紀錄視為已清除
export function mergeRecords(remote, pending, clearedAt = null) {
  const kept = clean(remote).filter((r) => !clearedAt || r.date > clearedAt)
  const unique = new Map([...clean(pending), ...kept].map((r) => [keyOf(r), r]))
  return [...unique.values()].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)).slice(0, RECORD_LIMIT)
}

// storage：localStorage 相容介面，或 null
// remote：{ read() → 紀錄陣列, update(fn) → 以交易套用 fn 並回傳新陣列 }，或 null（只存本機）
export function createRecordStore({ key, storage, remote = null, patience = 3000 }) {
  let memory = null // 本機無法寫入時，至少這次開著的頁面還看得到
  let queue = Promise.resolve()

  function load() {
    let raw = memory
    if (!raw) try { raw = JSON.parse(storage?.getItem(key) ?? null) } catch { /* 資料損毀就當作沒有 */ }
    const records = clean(raw?.records)
    return {
      records,
      // 舊版沒有 pending，無法分辨哪些沒傳成功，全部補傳一次（重複的會合併）
      pending: Array.isArray(raw?.pending) ? clean(raw.pending) : records,
      clearedAt: raw?.clearedAt ?? null
    }
  }

  function save(state) {
    const next = { ...state, updatedAt: new Date().toISOString() }
    try {
      storage.setItem(key, JSON.stringify(next))
      memory = null
    } catch {
      memory = next
    }
  }

  async function push() {
    const sent = load()
    const merged = sent.pending.length || sent.clearedAt
      ? await remote.update((list) => mergeRecords(list, sent.pending, sent.clearedAt))
      : await remote.read()
    // 等待期間可能又有新紀錄或按了清除，只勾銷這次真的送出的部分
    const now = load()
    const done = new Set(sent.pending.map(keyOf))
    const pending = now.pending.filter((r) => !done.has(keyOf(r)))
    const clearedAt = now.clearedAt === sent.clearedAt ? null : now.clearedAt
    save({ records: mergeRecords(merged, pending, clearedAt), pending, clearedAt })
  }

  // 依序執行，失敗時資料仍在本機，等下次再補傳
  function sync() {
    if (remote) queue = queue.then(push).catch((error) => console.warn('戰績同步失敗，先保留在本機', error))
    return queue
  }

  const view = () => ({ records: load().records })

  return {
    // 網路太慢時先顯示本機的戰績，同步在背景繼續
    async fetchStore() {
      let timer
      await Promise.race([sync(), new Promise((ok) => { timer = setTimeout(ok, patience) })])
      clearTimeout(timer)
      return view()
    },
    async saveRecord(record) {
      const s = load()
      save({ ...s, records: mergeRecords(s.records, [record]), pending: mergeRecords(s.pending, [record]) })
      sync()
      return view()
    },
    async clearRecords() {
      save({ records: [], pending: [], clearedAt: new Date().toISOString() })
      sync()
      return view()
    },
    sync
  }
}
