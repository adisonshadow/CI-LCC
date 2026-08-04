import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './app/App'

// 全局标记平台，便于 CSS 针对平台差异化样式（如 macOS 为红黄绿按钮让位）
if (typeof window !== 'undefined' && window.electron?.process?.platform) {
  document.documentElement.setAttribute('data-platform', window.electron.process.platform)
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
