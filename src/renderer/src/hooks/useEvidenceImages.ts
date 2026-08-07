import { useCallback, useEffect, useRef, useState } from 'react'
import type { UploadFile } from 'antd'
import { message } from 'antd'
import {
  addImage,
  getImagesByEvidence,
  removeImage as idbRemoveImage,
  removeImagesByEvidence
} from '@/utils/evidenceImageStore'

/**
 * 物证图片共享 Hook。
 *
 * - 按 `evidenceId` 从 IndexedDB 读取图片，转成 antd `UploadFile[]`（blob URL）；
 * - `addImage` 写入 IndexedDB 并返回 `false`，可直接作为 antd Upload 的 `beforeUpload`；
 * - `removeImage` 删除单张；
 * - 组件卸载或 evidenceId 切换时，自动 `revokeObjectURL` 释放上一批 blob URL。
 *
 * survey（现场扫描建模）与 scene-3d（数字现场总览）共用同一份 IndexedDB 数据，
 * 因此两个页面的物证图片天然保持一致，刷新后也不丢失。
 */
export interface UseEvidenceImagesResult {
  files: UploadFile[]
  loading: boolean
  /** 写入一张图片，返回 false 以阻止 antd Upload 的真实上传 */
  addImage: (file: File) => Promise<boolean>
  /** 删除一张图片 */
  removeImage: (uid: string) => Promise<void>
  /** 把任意 File[]（例如新建标记弹窗里上传的）批量持久化到指定物证 */
  persistFiles: (evidenceId: string, files: File[]) => Promise<void>
  /** 清空当前物证下的全部图片（UI + IndexedDB） */
  clearAll: () => Promise<void>
}

export function useEvidenceImages(evidenceId: string | null | undefined): UseEvidenceImagesResult {
  const [files, setFiles] = useState<UploadFile[]>([])
  const [loading, setLoading] = useState(false)
  // 当前持有的 blob URL 集合，用于在切换/卸载时统一释放
  const urlsRef = useRef<string[]>([])

  const releaseUrls = useCallback(() => {
    urlsRef.current.forEach((u) => URL.revokeObjectURL(u))
    urlsRef.current = []
  }, [])

  // evidenceId 变化时重新加载
  useEffect(() => {
    releaseUrls()
    let cancelled = false
    if (!evidenceId) {
      setFiles([])
      return
    }
    setLoading(true)
    getImagesByEvidence(evidenceId)
      .then((list) => {
        if (cancelled) return
        const urls = list.map((img) => URL.createObjectURL(img.blob))
        urlsRef.current = urls
        setFiles(
          list.map((img, i) => ({
            uid: img.uid,
            name: img.name,
            status: 'done' as const,
            url: urls[i]
          }))
        )
      })
      .catch(() => {
        if (cancelled) return
        setFiles([])
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [evidenceId, releaseUrls])

  // 组件卸载时释放当前持有的 blob URL
  useEffect(() => releaseUrls, [releaseUrls])

  const addImageCb = useCallback(
    async (file: File): Promise<boolean> => {
      if (!evidenceId) return false
      try {
        const stored = await addImage(evidenceId, file)
        const url = URL.createObjectURL(stored.blob)
        urlsRef.current = [url, ...urlsRef.current]
        // 新上传插入到最前
        setFiles((prev) => [
          { uid: stored.uid, name: stored.name, status: 'done', url },
          ...prev
        ])
        message.success('已上传到当前物证')
        return false
      } catch {
        message.error('上传失败')
        return false
      }
    },
    [evidenceId]
  )

  const removeImageCb = useCallback(
    async (uid: string): Promise<void> => {
      setFiles((prev) => {
        const target = prev.find((f) => f.uid === uid)
        if (target?.url) {
          URL.revokeObjectURL(target.url)
          urlsRef.current = urlsRef.current.filter((u) => u !== target.url)
        }
        return prev.filter((f) => f.uid !== uid)
      })
      try {
        await idbRemoveImage(uid)
      } catch {
        // 忽略删除失败，UI 已经先行移除
      }
    },
    []
  )

  const persistFilesCb = useCallback(async (id: string, rawFiles: File[]): Promise<void> => {
    if (!id || rawFiles.length === 0) return
    await Promise.all(rawFiles.map((f) => addImage(id, f)))
  }, [])

  const clearAllCb = useCallback(async (): Promise<void> => {
    if (!evidenceId) return
    releaseUrls()
    setFiles([])
    try {
      await removeImagesByEvidence(evidenceId)
    } catch {
      // 忽略清理失败
    }
  }, [evidenceId, releaseUrls])

  return {
    files,
    loading,
    addImage: addImageCb,
    removeImage: removeImageCb,
    persistFiles: persistFilesCb,
    clearAll: clearAllCb
  }
}
