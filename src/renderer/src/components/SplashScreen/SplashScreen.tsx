import { useEffect, useState } from 'react'
import { APP_NAME, APP_TAGLINE } from '@/constants/brand'
import logoUrl from '@/assets/GAlogo.png'
import styles from './SplashScreen.module.css'

interface SplashScreenProps {
  /** 最短展示时长 ms */
  minDuration?: number
  onFinish?: () => void
}

export function SplashScreen({
  minDuration = 2200,
  onFinish
}: SplashScreenProps): React.JSX.Element | null {
  const [visible, setVisible] = useState(true)
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    const leaveTimer = window.setTimeout(() => setLeaving(true), minDuration)
    const removeTimer = window.setTimeout(() => {
      setVisible(false)
      onFinish?.()
    }, minDuration + 480)
    return () => {
      window.clearTimeout(leaveTimer)
      window.clearTimeout(removeTimer)
    }
  }, [minDuration, onFinish])

  if (!visible) return null

  return (
    <div className={`${styles.root} ${leaving ? styles.leaving : ''}`} aria-busy="true">
      <svg
        className={styles.bg}
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden
      >
        <defs>
          <radialGradient id="splashGlow" cx="50%" cy="42%" r="55%">
            <stop offset="0%" stopColor="#1d4ed8" stopOpacity="0.35" />
            <stop offset="45%" stopColor="#0b1a33" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#050608" stopOpacity="1" />
          </radialGradient>
          <linearGradient id="scanGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0" />
            <stop offset="50%" stopColor="#60a5fa" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
          </linearGradient>
          <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse">
            <path
              d="M 48 0 L 0 0 0 48"
              fill="none"
              stroke="#1e3a5f"
              strokeWidth="1"
              opacity="0.45"
            />
          </pattern>
        </defs>

        <rect width="1440" height="900" fill="#050608" />
        <rect width="1440" height="900" fill="url(#splashGlow)" />
        <rect width="1440" height="900" fill="url(#grid)" className={styles.gridDrift} />

        <g className={styles.horizon} opacity="0.5">
          <path d="M0 620 Q720 520 1440 620" fill="none" stroke="#1e40af" strokeWidth="1.5" />
          <path d="M120 900 L720 560 L1320 900" fill="none" stroke="#1e3a5f" strokeWidth="1" />
          <path d="M360 900 L720 580 L1080 900" fill="none" stroke="#1e3a5f" strokeWidth="1" />
        </g>

        <g className={styles.radar} transform="translate(720 400)">
          <circle r="180" fill="none" stroke="#1e40af" strokeWidth="1" opacity="0.35" />
          <circle r="120" fill="none" stroke="#2563eb" strokeWidth="1" opacity="0.4" />
          <circle r="60" fill="none" stroke="#3b82f6" strokeWidth="1.2" opacity="0.55" />
          <line x1="-200" y1="0" x2="200" y2="0" stroke="#1e3a5f" strokeWidth="1" />
          <line x1="0" y1="-200" x2="0" y2="200" stroke="#1e3a5f" strokeWidth="1" />
          <path d="M0 0 L0 -180" stroke="#60a5fa" strokeWidth="2" className={styles.radarSweep} />
          <circle r="4" fill="#60a5fa" className={styles.radarPulse} />
        </g>

        <rect
          className={styles.scanLine}
          x="0"
          y="0"
          width="1440"
          height="80"
          fill="url(#scanGrad)"
        />

        <g stroke="#3b82f6" strokeWidth="1.5" fill="none" opacity="0.7">
          <path d="M40 80 L40 40 L80 40" />
          <path d="M1360 40 L1400 40 L1400 80" />
          <path d="M40 820 L40 860 L80 860" />
          <path d="M1360 860 L1400 860 L1400 820" />
        </g>
      </svg>

      <div className={styles.content}>
        <div className={styles.logoWrap}>
          <img src={logoUrl} alt={APP_NAME} className={styles.logoImg} />
        </div>

        <h1 className={styles.title}>{APP_NAME}</h1>
        <p className={styles.subtitle}>{APP_TAGLINE}</p>

        <div className={styles.progressTrack}>
          <div className={styles.progressBar} />
        </div>
        <p className={styles.loadingText}>系统初始化中…</p>
      </div>
    </div>
  )
}

export default SplashScreen
