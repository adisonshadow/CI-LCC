import { theme, type ThemeConfig } from 'antd'

/** Centralized dark crime-scene theme tokens (Ant Design v6) */
export const darkTheme: ThemeConfig = {
  algorithm: theme.darkAlgorithm,
  cssVar: true,
  token: {
    colorPrimary: '#3B82F6',
    colorInfo: '#3B82F6',
    colorSuccess: '#22C55E',
    colorWarning: '#F59E0B',
    colorError: '#EF4444',
    colorBgBase: '#050608',
    colorBgContainer: '#0B0E14',
    colorBgElevated: '#12161F',
    colorBgLayout: '#050608',
    colorBorder: '#1E2533',
    colorBorderSecondary: '#161C28',
    colorText: '#E8EDF7',
    colorTextSecondary: '#9AA8C0',
    borderRadius: 6,
    borderRadiusLG: 8,
    borderRadiusSM: 4,
    fontSize: 14,
    fontFamily:
      '"DIN Alternate", "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif',
    motionDurationFast: '0.1s',
    motionDurationMid: '0.2s',
    motionDurationSlow: '0.3s'
  },
  components: {
    Layout: {
      headerBg: '#0B0E14',
      siderBg: '#0B0E14',
      bodyBg: '#050608',
      headerHeight: 64
    },
    Menu: {
      darkItemBg: '#0B0E14',
      darkSubMenuItemBg: '#080A10',
      darkItemSelectedBg: '#152238',
      itemBorderRadius: 6
    },
    Card: {
      colorBgContainer: '#0B0E14'
    },
    Table: {
      headerBg: '#12161F'
    }
  }
}

export const evidenceColors: Record<string, string> = {
  血迹: '#EF4444',
  足迹: '#F59E0B',
  工具痕: '#22D3EE',
  遗留物品: '#A3E635',
  生物检材: '#C084FC'
}
