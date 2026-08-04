import type { Evidence, EvidenceType } from '@/types'

const tmpModules = import.meta.glob<{ default: string }>('@/assets/tmp/*.{png,jpg,jpeg,webp}', {
  eager: true
})

function resolveTmp(fileName: string): string | undefined {
  const entry = Object.entries(tmpModules).find(([path]) => path.endsWith(`/${fileName}`))
  return entry?.[1]?.default
}

export const evidenceSampleImages = {
  blood: resolveTmp('血迹.png'),
  dragBlood: resolveTmp('拖行血迹.png'),
  fingerprint: resolveTmp('指纹.png'),
  knife: resolveTmp('作案刀具.png')
} as const

/** 按物证名称/类型匹配示例图（Demo） */
export function resolveEvidenceImages(evidence: Pick<Evidence, 'name' | 'type' | 'images'>): string[] {
  if (evidence.images?.length) return evidence.images

  const name = evidence.name
  const urls: string[] = []
  const push = (u?: string): void => {
    if (u && !urls.includes(u)) urls.push(u)
  }

  if (name.includes('拖拽') || name.includes('拖行')) {
    push(evidenceSampleImages.dragBlood)
    push(evidenceSampleImages.blood)
  } else if (evidence.type === '血迹' || name.includes('血迹')) {
    push(evidenceSampleImages.blood)
  }

  if (evidence.type === '生物检材' || name.includes('指纹') || name.includes('检材')) {
    push(evidenceSampleImages.fingerprint)
  }

  if (
    evidence.type === '遗留物品' ||
    name.includes('刀') ||
    name.includes('凶器') ||
    name.includes('手套')
  ) {
    push(evidenceSampleImages.knife)
  }

  if (evidence.type === '工具痕' || name.includes('撬')) {
    push(evidenceSampleImages.fingerprint)
    push(evidenceSampleImages.knife)
  }

  if (evidence.type === '足迹') {
    push(evidenceSampleImages.fingerprint)
  }

  // 保底：按类型给一张
  if (!urls.length) {
    const byType: Partial<Record<EvidenceType, string | undefined>> = {
      血迹: evidenceSampleImages.blood,
      足迹: evidenceSampleImages.fingerprint,
      工具痕: evidenceSampleImages.knife,
      遗留物品: evidenceSampleImages.knife,
      生物检材: evidenceSampleImages.fingerprint
    }
    push(byType[evidence.type])
  }

  return urls.filter(Boolean) as string[]
}
