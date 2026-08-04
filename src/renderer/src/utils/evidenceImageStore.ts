/**
 * 物证图片的 IndexedDB 持久化存储。
 *
 * 设计目标：
 * - 跨页面共享：`现场扫描建模`（survey）与 `数字现场总览`（scene-3d）读写同一份数据；
 * - 刷新可恢复：直接存储 Blob，配额充足，浏览器重启后仍可读取；
 * - 零依赖：手写 IDB 封装，不引入额外库。
 *
 * 数据结构：每条记录对应一张图片，主键 `uid`，按 `evidenceId` 建索引以便按物证查询。
 */

const DB_NAME = 'ai3d-evidence-images'
const DB_VERSION = 1
const STORE_NAME = 'images'

export interface StoredImage {
  /** 主键，全局唯一 */
  uid: string
  /** 所属物证 id */
  evidenceId: string
  /** 原始文件名 */
  name: string
  /** 图片二进制 */
  blob: Blob
  /** 创建时间戳 */
  createdAt: number
}

let dbPromise: Promise<IDBDatabase> | null = null

/** 懒加载并缓存 IDBDatabase 实例，避免重复打开连接 */
function initDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise
  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('当前环境不支持 IndexedDB'))
      return
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'uid' })
        store.createIndex('byEvidenceId', 'evidenceId', { unique: false })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  return dbPromise
}

/** 将一个 IDBRequest 包装成 Promise */
function requestToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

/** 打开一个事务并拿到 store */
async function getStore(mode: IDBTransactionMode): Promise<IDBObjectStore> {
  const db = await initDB()
  return db.transaction(STORE_NAME, mode).objectStore(STORE_NAME)
}

/** 按物证 id 查询其下所有图片（按创建时间升序，最新在后） */
export async function getImagesByEvidence(evidenceId: string): Promise<StoredImage[]> {
  if (!evidenceId) return []
  const store = await getStore('readonly')
  const index = store.index('byEvidenceId')
  const list = await requestToPromise(index.getAllKeys(IDBKeyRange.only(evidenceId)))
  // getAllKeys 仅取主键；逐条 get 以保证拿到完整记录并稳定排序
  const records = await Promise.all(
    list.map((uid) => requestToPromise(store.get(uid) as IDBRequest<StoredImage | undefined>))
  )
  return records
    .filter((r): r is StoredImage => Boolean(r))
    .sort((a, b) => a.createdAt - b.createdAt)
}

/** 写入一张图片，返回完整记录 */
export async function addImage(evidenceId: string, file: File): Promise<StoredImage> {
  const record: StoredImage = {
    uid: `img-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    evidenceId,
    name: file.name,
    blob: file,
    createdAt: Date.now()
  }
  const store = await getStore('readwrite')
  await requestToPromise(store.add(record))
  return record
}

/** 按主键删除单张图片 */
export async function removeImage(uid: string): Promise<void> {
  if (!uid) return
  const store = await getStore('readwrite')
  await requestToPromise(store.delete(uid))
}

/** 删除某物证下的全部图片（供物证删除等场景使用） */
export async function removeImagesByEvidence(evidenceId: string): Promise<void> {
  if (!evidenceId) return
  const store = await getStore('readwrite')
  const index = store.index('byEvidenceId')
  const uids = await requestToPromise(index.getAllKeys(IDBKeyRange.only(evidenceId)))
  await Promise.all(uids.map((uid) => requestToPromise(store.delete(uid))))
}
