import test from 'node:test'
import assert from 'node:assert/strict'
import { createRecordStore, mergeRecords, normalizeRecord } from '../src/services/recordStore.js'
import { fetchLobbyScore, recordGameResult, resetLobbyScore } from '../src/data/lobbyScore.js'

const KEY = 'game05.json'
const at = (n) => new Date(Date.UTC(2026, 0, 1, 0, n)).toISOString()
const rec = (n) => ({ winner: '玩家 1 獲勝', scoreP1: n, scoreP2: 0, date: at(n) })
const scores = (s) => s.records.map((r) => r.scoreP1)

function fakeStorage(init) {
  const data = new Map(Object.entries(init ?? {}))
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) }
}
function fakeRemote(list = []) {
  const r = {
    list, online: true, writes: 0,
    async read() { if (!r.online) throw new Error('offline'); return r.list },
    async update(fn) { if (!r.online) throw new Error('offline'); r.writes += 1; r.list = fn(r.list); return r.list }
  }
  return r
}
async function quietly(fn) {
  const { warn } = console
  console.warn = () => {}
  try { return await fn() } finally { console.warn = warn }
}

test('斷線時的戰績不會被遠端舊資料蓋掉，恢復後會補傳', () => quietly(async () => {
  const remote = fakeRemote([rec(1)])
  const storage = fakeStorage()
  const store = createRecordStore({ key: KEY, storage, remote })
  assert.deepEqual(scores(await store.fetchStore()), [1])
  remote.online = false
  assert.deepEqual(scores(await store.saveRecord(rec(2))), [2, 1])
  await store.sync()
  assert.deepEqual(remote.list.map((r) => r.scoreP1), [1])
  // 重新整理頁面
  const later = createRecordStore({ key: KEY, storage, remote })
  assert.deepEqual(scores(await later.fetchStore()), [2, 1])
  remote.online = true
  assert.deepEqual(scores(await later.fetchStore()), [2, 1])
  assert.deepEqual(remote.list.map((r) => r.scoreP1), [2, 1])
}))

test('兩台裝置的戰績會合併，沒有新資料時不寫遠端', async () => {
  const remote = fakeRemote()
  const a = createRecordStore({ key: KEY, storage: fakeStorage(), remote })
  const b = createRecordStore({ key: KEY, storage: fakeStorage(), remote })
  a.saveRecord(rec(1))
  b.saveRecord(rec(2))
  await Promise.all([a.sync(), b.sync()])
  const { writes } = remote
  assert.deepEqual(scores(await a.fetchStore()), [2, 1])
  assert.deepEqual(scores(await b.fetchStore()), [2, 1])
  assert.equal(remote.writes, writes)
})

test('斷線時按清除，恢復後遠端也會清除，但保留之後的新戰績', () => quietly(async () => {
  const remote = fakeRemote([rec(1)])
  const store = createRecordStore({ key: KEY, storage: fakeStorage(), remote })
  await store.fetchStore()
  remote.online = false
  assert.deepEqual((await store.clearRecords()).records, [])
  const fresh = { ...rec(9), date: '2999-01-01T00:00:00.000Z' }
  await store.saveRecord(fresh)
  await store.sync()
  remote.online = true
  assert.deepEqual(scores(await store.fetchStore()), [9])
  assert.deepEqual(remote.list, [fresh])
}))

test('同步途中存入的新戰績不會遺失', async () => {
  const remote = fakeRemote()
  const update = remote.update
  let release
  remote.update = async (fn) => { await new Promise((ok) => { release = ok }); return update(fn) }
  const store = createRecordStore({ key: KEY, storage: fakeStorage(), remote })
  await store.saveRecord(rec(1))
  await new Promise((ok) => setTimeout(ok))
  remote.update = update
  await store.saveRecord(rec(2))
  release()
  await store.sync()
  assert.deepEqual(remote.list.map((r) => r.scoreP1), [2, 1])
  assert.deepEqual(scores(await store.fetchStore()), [2, 1])
})

test('舊版本機戰績會補傳一次，不會重複', async () => {
  const remote = fakeRemote([rec(1)])
  const storage = fakeStorage({ [KEY]: JSON.stringify({ records: [rec(2), rec(1)], updatedAt: at(2) }) })
  const store = createRecordStore({ key: KEY, storage, remote })
  assert.deepEqual(scores(await store.fetchStore()), [2, 1])
  assert.equal(remote.list.length, 2)
})

test('網路沒有回應時先顯示本機戰績', async () => {
  const remote = { read: () => new Promise(() => {}), update: () => new Promise(() => {}) }
  const store = createRecordStore({ key: KEY, storage: fakeStorage(), remote, patience: 20 })
  await store.saveRecord(rec(3))
  assert.deepEqual(scores(await store.fetchStore()), [3])
})

test('只有本機、本機寫不進去、資料損毀都能用', async () => {
  const full = { getItem: () => null, setItem: () => { throw new Error('quota') } }
  for (const storage of [fakeStorage(), full, null, fakeStorage({ [KEY]: '{壞掉' })]) {
    const store = createRecordStore({ key: KEY, storage })
    await store.saveRecord(rec(1))
    assert.deepEqual(scores(await store.fetchStore()), [1])
    assert.deepEqual((await store.clearRecords()).records, [])
  }
})

test('只留最近 10 筆，舊格式會轉成共用格式', () => {
  assert.deepEqual(mergeRecords(Array.from({ length: 10 }, (_, i) => rec(i)), [rec(20)]).map((r) => r.scoreP1), [20, 9, 8, 7, 6, 5, 4, 3, 2, 1])
  assert.deepEqual(
    normalizeRecord({ winner: '玩家 2', finalScores: [{ score: 3 }, { score: 5 }], completedAt: at(1) }),
    { winner: '玩家 2 獲勝', scoreP1: 3, scoreP2: 5, date: at(1) }
  )
  assert.deepEqual(
    normalizeRecord({ winner: '平手', playerOne: { floors: 7 }, playerTwo: { floors: 7 }, finishedAt: at(2) }),
    { winner: '平手', scoreP1: 7, scoreP2: 7, date: at(2) }
  )
})

test('大廳比分只存本機：每款只記第一次，重置後歸零', () => {
  globalThis.window = { localStorage: fakeStorage() }
  try {
    recordGameResult('/game05', 'p1')
    recordGameResult('/game05', 'p2')
    recordGameResult('/nope', 'p1')
    assert.deepEqual(fetchLobbyScore().results, { '/game05': 'p1' })
    assert.deepEqual(resetLobbyScore().results, {})
    assert.deepEqual(fetchLobbyScore().results, {})
    window.localStorage.setItem('lobbyScore.json', '{壞掉')
    assert.deepEqual(fetchLobbyScore().results, {})
  } finally {
    delete globalThis.window
  }
})
