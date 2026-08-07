import type { MeasureMode } from '@/stores/sceneStore'
import { useSceneStore } from '@/stores/sceneStore'
import { getCaseById, getEvidencesByCase } from '@/mocks/data'

export interface PageCommand {
  id: string
  label: string
  patterns: RegExp[]
  run: () => string
}

function highlightByType(type: string): string {
  const { setHighlightIds, pushLocalAiLine } = useSceneStore.getState()
  // ids resolved by pages via evidence list — store type filter in highlight via convention
  const caseId = (window as unknown as { __currentCaseId?: string }).__currentCaseId
  if (!caseId) {
    pushLocalAiLine('未选择案件，无法高亮')
    return '未选择案件'
  }
  const ids = getEvidencesByCase(caseId)
    .filter((e) => e.type === type)
    .map((e) => e.id)
  setHighlightIds(ids)
  const msg = `已高亮 ${ids.length} 处${type}点位`
  pushLocalAiLine(msg)
  return msg
}

export function getCommandsForPath(pathname: string): PageCommand[] {
  const common: PageCommand[] = [
    {
      id: 'highlight-blood',
      label: '高亮所有血迹点位',
      patterns: [/高亮.*血迹/, /标注.*血迹/],
      run: () => highlightByType('血迹')
    },
    {
      id: 'hide-walls',
      label: '隐藏所有墙体',
      patterns: [/隐藏.*墙/, /墙体.*透明/],
      run: () => {
        useSceneStore.getState().setWallsHidden(true)
        const msg = '已隐藏墙体'
        useSceneStore.getState().pushLocalAiLine(msg)
        return msg
      }
    },
    {
      id: 'show-walls',
      label: '显示墙体',
      patterns: [/显示.*墙/, /恢复.*墙/],
      run: () => {
        useSceneStore.getState().setWallsHidden(false)
        const msg = '已显示墙体'
        useSceneStore.getState().pushLocalAiLine(msg)
        return msg
      }
    },
    {
      id: 'measure-entry-body',
      label: '测量入口到中心距离',
      patterns: [/测量.*入口.*距离/, /测量.*入口.*尸体/],
      run: () => {
        const store = useSceneStore.getState()
        store.setMeasureMode('distance')
        store.setMeasureResult({
          mode: 'distance',
          value: '6.42 m（入口→中心 Mock）',
          points: [
            { x: -4, y: 0.1, z: 3 },
            { x: 2, y: 0.1, z: -1 }
          ]
        })
        const msg = '入口到中心直线距离约 6.42 m'
        store.pushLocalAiLine(msg)
        return msg
      }
    },
    {
      id: 'fly-entrance',
      label: '飞向出入口',
      patterns: [/飞向.*入口/, /定位.*入口/],
      run: () => {
        useSceneStore.getState().setFlyTo({ x: -4, y: 1.6, z: 3 })
        const msg = '相机已飞向北窗出入口'
        useSceneStore.getState().pushLocalAiLine(msg)
        return msg
      }
    },
    {
      id: 'fps-mode',
      label: '切换第一人称漫游',
      patterns: [/第一人称/, /WASD/, /漫游/],
      run: () => {
        useSceneStore.getState().setCameraMode('fps')
        const msg = '已进入第一人称，WASD 移动，鼠标锁定视角'
        useSceneStore.getState().pushLocalAiLine(msg)
        return msg
      }
    },
    {
      id: 'view-east-wall',
      label: '看向东墙（厨房方向）',
      patterns: [/看向.*东墙/, /转.*东墙/, /看.*厨房/],
      run: () => {
        const { viewApi, pushLocalAiLine } = useSceneStore.getState()
        if (!viewApi) {
          pushLocalAiLine('场景控制器尚未就绪')
          return '场景控制器尚未就绪'
        }
        viewApi.setView({ x: 5.6, y: 1.8, z: 1 }, { x: 0, y: 1.2, z: 1 })
        const msg = '已将视角转向东墙（厨房方向）'
        pushLocalAiLine(msg)
        return msg
      }
    },
    {
      id: 'view-zoom-in',
      label: '拉近视角',
      patterns: [/拉近/, /放大.*视角/, /靠近/],
      run: () => {
        const { viewApi, pushLocalAiLine } = useSceneStore.getState()
        if (!viewApi) return '场景控制器尚未就绪'
        viewApi.zoom(1.5)
        const msg = '已拉近视角'
        pushLocalAiLine(msg)
        return msg
      }
    },
    {
      id: 'view-zoom-out',
      label: '拉远视角',
      patterns: [/拉远/, /缩小.*视角/, /退后/],
      run: () => {
        const { viewApi, pushLocalAiLine } = useSceneStore.getState()
        if (!viewApi) return '场景控制器尚未就绪'
        viewApi.zoom(1 / 1.5)
        const msg = '已拉远视角'
        pushLocalAiLine(msg)
        return msg
      }
    },
    {
      id: 'view-report',
      label: '汇报当前视角',
      patterns: [/当前.*视角/, /视角.*读数/, /在哪里/],
      run: () => {
        const { viewApi, pushLocalAiLine } = useSceneStore.getState()
        if (!viewApi) return '场景控制器尚未就绪'
        const v = viewApi.getView()
        const msg = `当前相机位于 (${v.position.x.toFixed(1)},${v.position.y.toFixed(1)},${v.position.z.toFixed(1)})，看向 (${v.target.x.toFixed(1)},${v.target.y.toFixed(1)},${v.target.z.toFixed(1)})，距离 ${v.zoom.toFixed(1)}`
        pushLocalAiLine(msg)
        return msg
      }
    }
  ]

  if (pathname.includes('scene-3d') || pathname.includes('deduction') || pathname.includes('survey')) {
    return common
  }
  if (pathname.includes('timeline-trace')) {
    return [
      {
        id: 'rebuild-trace',
        label: '按痕迹重新还原时空序列',
        patterns: [/痕迹.*还原/, /时空.*回溯/, /重新还原/],
        run: () => {
          const msg =
            '已按脚印、遗留物、撬锁痕重建时空序列：侧门进入→工位翻动→走廊足迹→财务室撬锁→东窗接触（本地演示）'
          useSceneStore.getState().pushLocalAiLine(msg)
          return msg
        }
      },
      {
        id: 'highlight-blood',
        label: '高亮血迹依据点位',
        patterns: [/高亮.*血迹/, /血迹.*依据/],
        run: () => highlightByType('血迹')
      },
      ...common.slice(0, 2)
    ]
  }
  if (pathname.includes('forgery')) {
    return [
      {
        id: 'detect-forgery',
        label: '重新检测伪证矛盾点',
        patterns: [/伪证/, /矛盾点/, /一致性/],
        run: () => {
          const msg =
            '伪证检测：发现 1 处高风险矛盾（证言 vs 监控时段），2 处中低风险偏差（本地演示）'
          useSceneStore.getState().pushLocalAiLine(msg)
          return msg
        }
      },
      ...common.slice(0, 1)
    ]
  }
  if (pathname.includes('materials') || pathname.includes('evidence')) {
    return [
      {
        id: 'check-chain',
        label: '校验材料链完整性',
        patterns: [/校验.*材料/, /校验.*证据链/, /证据链/, /材料链/],
        run: () => {
          const msg = '材料链检查：2 件物证缺少鉴定环节，通讯材料待补空间挂载（本地演示）'
          useSceneStore.getState().pushLocalAiLine(msg)
          return msg
        }
      },
      ...common.slice(0, 2)
    ]
  }
  return [
    {
      id: 'case-brief',
      label: '概述当前案件',
      patterns: [/概述.*案件/, /案情摘要/],
      run: () => {
        const caseId = (window as unknown as { __currentCaseId?: string }).__currentCaseId
        const c = caseId ? getCaseById(caseId) : undefined
        const msg = c ? `${c.code} ${c.name}：${c.summary}` : '请先选择案件'
        useSceneStore.getState().pushLocalAiLine(msg)
        return msg
      }
    },
    ...common.slice(0, 3)
  ]
}

export type DispatchResult =
  | { kind: 'local'; message: string }
  | { kind: 'ask'; prompt: string }

export function dispatchUserInput(
  text: string,
  pathname: string,
  opts?: { commandId?: string }
): DispatchResult {
  const commands = getCommandsForPath(pathname)
  if (opts?.commandId) {
    const cmd = commands.find((c) => c.id === opts.commandId)
    if (cmd) return { kind: 'local', message: cmd.run() }
  }

  const trimmed = text.trim()
  if (trimmed.startsWith('/ask')) {
    return { kind: 'ask', prompt: trimmed.replace(/^\/ask\s*/, '') || trimmed }
  }

  for (const cmd of commands) {
    if (cmd.patterns.some((p) => p.test(trimmed))) {
      return { kind: 'local', message: cmd.run() }
    }
  }

  return { kind: 'ask', prompt: trimmed }
}

export function setMeasureFromMode(mode: MeasureMode): void {
  useSceneStore.getState().setMeasureMode(mode)
}
