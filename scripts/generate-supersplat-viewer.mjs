/**
 * 生成 SuperSplat Viewer 静态页（public/supersplat-viewer/）：
 * 1. 从 @playcanvas/supersplat-viewer 的 html/css/js 源码字符串生成可独立服务的静态资源
 * 2. 生成最小有效 settings.json（viewer 启动时 fetch('./settings.json')，缺失会导致
 *    dev server SPA fallback 返回 index.html，JSON 解析报 "Unexpected token '<'"）
 * 运行：node scripts/generate-supersplat-viewer.mjs
 */
import { html, css, js } from '@playcanvas/supersplat-viewer'
import { importSettings } from '@playcanvas/supersplat-viewer/settings'
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'public/supersplat-viewer')
mkdirSync(outDir, { recursive: true })

writeFileSync(join(outDir, 'index.html'), html)
writeFileSync(join(outDir, 'index.css'), css)
writeFileSync(join(outDir, 'index.js'), js)

// 最小有效 settings（v1 输入经 importSettings 迁移为 v2 完整结构）
const settings = importSettings({
  background: { color: [0, 0, 0] },
  camera: { position: [0, 1, 4], target: [0, 0, 0], fov: 75 }
})
writeFileSync(join(outDir, 'settings.json'), JSON.stringify(settings, null, 2))

console.log('SuperSplat Viewer 静态页已生成 ->', outDir)
console.log('  index.html  ', (html.length / 1024).toFixed(0) + 'KB')
console.log('  index.css   ', (css.length / 1024).toFixed(0) + 'KB')
console.log('  index.js    ', (js.length / 1024).toFixed(0) + 'KB')
console.log('  settings.json', JSON.stringify(settings).length + 'B')
