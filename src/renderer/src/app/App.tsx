import { useState } from 'react'
import { XProvider } from '@ant-design/x'
import zhCN from 'antd/locale/zh_CN'
import { darkTheme } from './theme'
import { AppRouter } from './router'
import { SplashScreen } from '@/components/SplashScreen'
import './global.css'
import './override.css'

export function App(): React.JSX.Element {
  const [booting, setBooting] = useState(true)

  return (
    <XProvider locale={zhCN} theme={darkTheme}>
      {booting && <SplashScreen onFinish={() => setBooting(false)} />}
      <AppRouter />
    </XProvider>
  )
}

export default App
