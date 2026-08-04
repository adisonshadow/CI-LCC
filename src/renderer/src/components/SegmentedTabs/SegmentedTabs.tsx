import { useMemo, useState, type ReactNode } from 'react'
import { Segmented } from 'antd'
import type { SegmentedProps } from 'antd'
import styles from './SegmentedTabs.module.css'

export interface SegmentedTabItem {
  key: string
  label: ReactNode
  children: ReactNode
  disabled?: boolean
}

export interface SegmentedTabsProps {
  items: SegmentedTabItem[]
  /** 受控当前 tab */
  activeKey?: string
  /** 非受控默认 tab */
  defaultActiveKey?: string
  onChange?: (key: string) => void
  className?: string
  /** 透传给 Segmented，默认 shape="round" */
  segmentedProps?: Omit<SegmentedProps, 'options' | 'value' | 'onChange' | 'shape'>
  shape?: SegmentedProps['shape']
}

/**
 * 基于 Ant Design Segmented 的可复用 Tabs（非 antd Tabs）
 * - header 高度固定
 * - content 自动充满剩余高度并 overflow: auto
 */
export function SegmentedTabs({
  items,
  activeKey,
  defaultActiveKey,
  onChange,
  className,
  segmentedProps,
  shape = 'round'
}: SegmentedTabsProps): React.JSX.Element {
  const firstKey = items[0]?.key ?? ''
  const [innerKey, setInnerKey] = useState(defaultActiveKey ?? firstKey)
  const currentKey = activeKey ?? innerKey

  const options = useMemo(
    () =>
      items.map((item) => ({
        label: item.label,
        value: item.key,
        disabled: item.disabled
      })),
    [items]
  )

  const activeItem = items.find((item) => item.key === currentKey) ?? items[0]

  const handleChange = (value: string | number): void => {
    const key = String(value)
    if (activeKey === undefined) setInnerKey(key)
    onChange?.(key)
  }

  return (
    <div className={`${styles.root}${className ? ` ${className}` : ''}`}>
      <div className={styles.header}>
        <Segmented
          {...segmentedProps}
          className={`${styles.segmented}${segmentedProps?.className ? ` ${segmentedProps.className}` : ''}`}
          shape={shape}
          block
          value={currentKey}
          options={options}
          onChange={handleChange}
          styles={{
            root: {
              backgroundColor: "rgb(92 92 92 / 25%)"
            }
          }}
        />
      </div>
      <div className={styles.content} role="tabpanel" data-tab-key={activeItem?.key}>
        {activeItem?.children}
      </div>
    </div>
  )
}

/**
 * HOC：将「根据 props 生成 tabs」包装为带 SegmentedTabs 的组件
 * @example
 * const Panel = withSegmentedTabs((props) => [
 *   { key: 'a', label: 'A', children: <div>{props.id}</div> }
 * ])(function Shell({ children }) { return <div>{children}</div> })
 */
export function withSegmentedTabs<P extends object>(
  getItems: (props: P) => SegmentedTabItem[],
  tabsProps?: Omit<SegmentedTabsProps, 'items'>
) {
  return function withSegmentedTabsHOC(
    WrappedComponent?: (props: P & { tabs: ReactNode }) => React.JSX.Element
  ) {
    return function SegmentedTabsWrapped(props: P): React.JSX.Element {
      const items = getItems(props)
      const tabs = <SegmentedTabs items={items} {...tabsProps} />
      if (WrappedComponent) {
        return <WrappedComponent {...props} tabs={tabs} />
      }
      return tabs
    }
  }
}

export default SegmentedTabs
