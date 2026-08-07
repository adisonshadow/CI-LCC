const fallbackByRoute: Record<string, string> = {
  default:
    '【本地演示回复】DeepSeek 暂不可用。根据当前 Mock 现场：建议优先核查出入口痕迹与中心现场血迹连贯性，并核对材料流转环节。',
  survey: '【本地演示回复】扫描建模引导：请按 出入口→中心现场→重点痕迹→外围 顺序补扫红色盲区。',
  'scene-3d': '【本地演示回复】已识别多处物证点位。可使用快捷指令高亮血迹或测量入口至中心距离。',
  materials:
    '【本地演示回复】多源材料说明：证言录音/监控/文件/通讯已挂载；部分物证待鉴定结果回传，建议补齐流转环节。',
  evidence:
    '【本地演示回复】多源材料说明：证言录音/监控/文件/通讯已挂载；部分物证待鉴定结果回传，建议补齐流转环节。',
  deduction:
    '【本地演示回复】假设校验报告（Mock）：支撑点含北窗足迹与撬痕；矛盾点需结合时空回溯痕迹基线复核。痕迹自动还原请前往时空回溯页。',
  'timeline-trace':
    '【本地演示回复】时空回溯（Mock）：E2026-0804 已按侧门进入→工位翻动→走廊足迹→财务室撬锁→东窗接触生成序列，可播放嫌疑人行走路径。',
  series: '【本地演示回复】串并建议：与系列A案件相似度较高，建议人工确认串并。',
  forgery:
    '【本地演示回复】伪证检测：亲属不在场证言与北门监控时段冲突（高风险）；邻居证言与足迹高峰存在数分钟偏差（中风险）。',
  consult: '【本地演示回复】会商纪要（Mock）：痕检关注撬痕，法医关注拖拽血迹，待补南门足迹。',
  presentation: '【本地演示回复】示证脚本已按概览→中心→证据→动线生成（本地模板）。',
  compliance: '【本地演示回复】勘查评查：发现必查点/笔录风险，建议补强勘查笔录与盲区闭环记录。',
  dashboard: '【本地演示回复】今日态势：在办案件集中在城南/河东，请关注超期预警与待会商事项。'
}

export function getFallbackReply(pathname: string): string {
  const key = Object.keys(fallbackByRoute).find((k) => k !== 'default' && pathname.includes(k))
  return fallbackByRoute[key ?? 'default']
}

export function buildCaseContextPrompt(caseId: string, pathname: string): string {
  return `当前页面路由: ${pathname}；当前案件ID: ${caseId}。请结合案件上下文简要作答。`
}
