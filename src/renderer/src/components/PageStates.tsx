import { Skeleton, Spin } from 'antd'
import type { ReactNode } from 'react'

export function PageSkeleton(): React.JSX.Element {
  return (
    <div style={{ padding: 8 }}>
      <Skeleton active title={{ width: 200 }} paragraph={{ rows: 1 }} />
      <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 16, marginTop: 16 }}>
        <Skeleton.Node active style={{ width: '100%', height: 280 }} />
        <Skeleton active paragraph={{ rows: 8 }} />
      </div>
    </div>
  )
}

export function PanelLoading({ tip = '加载中…' }: { tip?: string }): React.JSX.Element {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 120,
        color: '#9aa8c0'
      }}
    >
      <Spin tip={tip} />
    </div>
  )
}

export function EmptyHint({ children }: { children: ReactNode }): React.JSX.Element {
  return (
    <div style={{ padding: 24, textAlign: 'center', color: '#9aa8c0', fontSize: 13 }}>{children}</div>
  )
}
