import { Navigate, Outlet } from 'react-router-dom'
import { useCaseStore } from '@/stores/caseStore'

/** 未选择案件时强制回到工作台 */
export function RequireCase(): React.JSX.Element {
  const currentCaseId = useCaseStore((s) => s.currentCaseId)
  if (!currentCaseId) {
    return <Navigate to="/" replace />
  }
  return <Outlet />
}

export default RequireCase
