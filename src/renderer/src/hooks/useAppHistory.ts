import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

/**
 * 监听 React Router 路由变化，维护一个历史栈与游标，
 * 用于驱动 Go Back / Go Forward 按钮的可用状态。
 *
 * React Router v7 未直接暴露 canGoBack/canForward，
 * 这里用 pathname 维护自己的栈：
 *  - 正向跳转：push 并截断 forward 分支
 *  - back()/forward()：调用 navigate(-1)/(1) 并同步游标
 */
export function useAppHistory(): {
  canBack: boolean
  canForward: boolean
  back: () => void
  forward: () => void
} {
  const navigate = useNavigate()
  const location = useLocation()
  const key = location.pathname

  const stackRef = useRef<string[]>([key])
  const cursorRef = useRef(0)
  // 记录上一次主动发起的方向，便于在 location 变更回调里区分 push / back / forward
  const pendingRef = useRef<'push' | 'back' | 'forward' | null>(null)

  const [state, setState] = useState(() => ({
    canBack: cursorRef.current > 0,
    canForward: cursorRef.current < stackRef.current.length - 1
  }))

  const sync = useCallback(() => {
    setState({
      canBack: cursorRef.current > 0,
      canForward: cursorRef.current < stackRef.current.length - 1
    })
  }, [])

  useEffect(() => {
    const stack = stackRef.current
    const cursor = cursorRef.current
    const dir = pendingRef.current
    pendingRef.current = null

    if (dir === 'back') {
      // 游标已经在 back() 中下移，这里仅同步状态
      sync()
      return
    }
    if (dir === 'forward') {
      // 游标已经在 forward() 中上移，这里仅同步状态
      sync()
      return
    }

    // 普通跳转（push）
    if (stack[cursor] === key) {
      // 首次挂载或同路径重复，忽略
      return
    }
    // 截断 forward 分支并压栈
    stackRef.current = [...stack.slice(0, cursor + 1), key]
    cursorRef.current = stackRef.current.length - 1
    sync()
  }, [key, sync])

  const back = useCallback(() => {
    if (cursorRef.current <= 0) return
    pendingRef.current = 'back'
    cursorRef.current -= 1
    sync()
    navigate(-1)
  }, [navigate, sync])

  const forward = useCallback(() => {
    if (cursorRef.current >= stackRef.current.length - 1) return
    pendingRef.current = 'forward'
    cursorRef.current += 1
    sync()
    navigate(1)
  }, [navigate, sync])

  return { canBack: state.canBack, canForward: state.canForward, back, forward }
}
