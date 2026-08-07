import { BrowserRouter, HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from '@/layouts/AppLayout'
import { WorkbenchLayout } from '@/layouts/WorkbenchLayout'
import { RequireCase } from '@/layouts/RequireCase'
import DashboardPage from '@/pages/dashboard'
import SurveyPage from '@/pages/survey'
import Scene3dPage from '@/pages/scene-3d'
import MaterialsPage from '@/pages/materials'
import HumanMachineRecordPage from '@/pages/human-machine-record'
import DeductionPage from '@/pages/deduction'
import SeriesPage from '@/pages/series'
import ConsultPage from '@/pages/consult'
import PresentationPage from '@/pages/presentation'
import CompliancePage from '@/pages/compliance'
import TimelineTracePage from '@/pages/timeline-trace'
import ForgeryPage from '@/pages/forgery'
import SplatViewerPage from '@/pages/splat-viewer'
import ThreejsPlayerPage from '@/pages/threejs-player'

const Router = window.electron ? HashRouter : BrowserRouter

export function AppRouter(): React.JSX.Element {
  return (
    <Router>
      <Routes>
        <Route element={<WorkbenchLayout />}>
          <Route path="/" element={<DashboardPage />} />
        </Route>

        <Route path="/splat-viewer" element={<SplatViewerPage />} />
        <Route path="/threejs-player" element={<ThreejsPlayerPage />} />

        <Route element={<RequireCase />}>
          <Route element={<AppLayout />}>
            <Route path="/survey" element={<SurveyPage />} />
            <Route path="/materials" element={<MaterialsPage />} />
            <Route path="/human-machine-record" element={<HumanMachineRecordPage />} />
            <Route path="/evidence" element={<Navigate to="/materials" replace />} />
            <Route path="/compliance" element={<CompliancePage />} />
            <Route path="/scene-3d" element={<Scene3dPage />} />
            <Route path="/deduction" element={<DeductionPage />} />
            <Route path="/presentation" element={<PresentationPage />} />
            <Route path="/consult" element={<ConsultPage />} />
            <Route path="/timeline-trace" element={<TimelineTracePage />} />
            <Route path="/series" element={<SeriesPage />} />
            <Route path="/forgery" element={<ForgeryPage />} />
            <Route path="/training" element={<Navigate to="/" replace />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  )
}
