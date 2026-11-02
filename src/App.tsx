import { lazy, type ReactNode } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { Button, Result, Spin } from 'antd'
import { useAuth } from './store/auth'
import AdminLayout from './layouts/AdminLayout'
import StudentLayout from './layouts/StudentLayout'
import LoginPage from './pages/LoginPage'
import NotFoundPage from './pages/NotFoundPage'
import ErrorBoundary from './components/common/ErrorBoundary'
import { homePath } from './utils/roleHome'

// 路由级懒加载：首屏只加载登录页与布局，其余页面按需拉取
const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const BuildingsPage = lazy(() => import('./pages/BuildingsPage'))
const RoomsPage = lazy(() => import('./pages/RoomsPage'))
const AssignmentsPage = lazy(() => import('./pages/AssignmentsPage'))
const TicketsPage = lazy(() => import('./pages/TicketsPage'))
const TicketDetailPage = lazy(() => import('./pages/TicketDetailPage'))
const UtilityMetersPage = lazy(() => import('./pages/UtilityMetersPage'))
const UtilityBillsPage = lazy(() => import('./pages/UtilityBillsPage'))
const UtilityPricesPage = lazy(() => import('./pages/UtilityPricesPage'))
const NoticesPage = lazy(() => import('./pages/NoticesPage'))
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'))
const ThreadsPage = lazy(() => import('./pages/ThreadsPage'))
const CollegesPage = lazy(() => import('./pages/CollegesPage'))
const ClassesPage = lazy(() => import('./pages/ClassesPage'))
const StudentsPage = lazy(() => import('./pages/StudentsPage'))
const TeachersPage = lazy(() => import('./pages/TeachersPage'))
const KnowledgeDocumentsPage = lazy(() => import('./pages/KnowledgeDocumentsPage'))
const KnowledgeCategoriesPage = lazy(() => import('./pages/KnowledgeCategoriesPage'))
const AiChatPage = lazy(() => import('./pages/AiChatPage'))
const PermissionsPage = lazy(() => import('./pages/PermissionsPage'))
const StudentProfilePage = lazy(() => import('./pages/StudentProfilePage'))
const StudentDormPage = lazy(() => import('./pages/StudentDormPage'))
const StudentRepairPage = lazy(() => import('./pages/StudentRepairPage'))
const StudentBillsPage = lazy(() => import('./pages/StudentBillsPage'))
const StudentMessagesPage = lazy(() => import('./pages/StudentMessagesPage'))
const StudentNoticesPage = lazy(() => import('./pages/StudentNoticesPage'))

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth()
  const location = useLocation()

  if (!ready) {
    return (
      <div style={{ height: '100vh', display: 'grid', placeItems: 'center' }}>
        <Spin size="large" />
      </div>
    )
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }
  return <>{children}</>
}

/** 路由级权限守卫：权限码一律看登录返回的 permissions，不认角色名 */
function RequirePerm({ perm, children }: { perm: string; children: ReactNode }) {
  const { can, permissions } = useAuth()
  const navigate = useNavigate()
  if (!can(perm)) {
    return (
      <Result
        status="403"
        title="没有访问权限"
        subTitle={`当前账号缺少权限码 ${perm}，如需开通请联系系统管理员`}
        extra={
          <Button type="primary" onClick={() => navigate(homePath(permissions), { replace: true })}>
            返回首页
          </Button>
        }
      />
    )
  }
  return <>{children}</>
}

function HomeRedirect() {
  const { permissions } = useAuth()
  return <Navigate to={homePath(permissions)} replace />
}

export default function App() {
  return (
    // 任何页面渲染抛错都在这里兜住，避免整页白屏
    <ErrorBoundary>
      <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/"
        element={
          <RequireAuth>
            <AdminLayout />
          </RequireAuth>
        }
      >
        <Route index element={<HomeRedirect />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route
          path="dorm/buildings"
          element={
            <RequirePerm perm="dorm:building:read">
              <BuildingsPage />
            </RequirePerm>
          }
        />
        <Route
          path="dorm/rooms"
          element={
            <RequirePerm perm="dorm:room:read">
              <RoomsPage />
            </RequirePerm>
          }
        />
        <Route
          path="dorm/assignments"
          element={
            <RequirePerm perm="dorm:assignment:manage">
              <AssignmentsPage />
            </RequirePerm>
          }
        />
        <Route
          path="tickets"
          element={
            <RequirePerm perm="ticket:read">
              <TicketsPage />
            </RequirePerm>
          }
        />
        <Route
          path="tickets/:id"
          element={
            <RequirePerm perm="ticket:read">
              <TicketDetailPage />
            </RequirePerm>
          }
        />
        <Route
          path="utility/meters"
          element={
            <RequirePerm perm="utility:read">
              <UtilityMetersPage />
            </RequirePerm>
          }
        />
        <Route
          path="utility/bills"
          element={
            <RequirePerm perm="utility:read">
              <UtilityBillsPage />
            </RequirePerm>
          }
        />
        <Route
          path="utility/prices"
          element={
            <RequirePerm perm="utility:read">
              <UtilityPricesPage />
            </RequirePerm>
          }
        />
        <Route
          path="messages/notices"
          element={
            <RequirePerm perm="msg:read">
              <NoticesPage />
            </RequirePerm>
          }
        />
        <Route
          path="messages/notifications"
          element={
            <RequirePerm perm="msg:read">
              <NotificationsPage />
            </RequirePerm>
          }
        />
        <Route
          path="messages/threads"
          element={
            <RequirePerm perm="msg:read">
              <ThreadsPage />
            </RequirePerm>
          }
        />
        <Route
          path="org/colleges"
          element={
            <RequirePerm perm="college:read">
              <CollegesPage />
            </RequirePerm>
          }
        />
        <Route
          path="org/classes"
          element={
            <RequirePerm perm="class:read">
              <ClassesPage />
            </RequirePerm>
          }
        />
        <Route
          path="org/students"
          element={
            <RequirePerm perm="student:read">
              <StudentsPage />
            </RequirePerm>
          }
        />
        <Route
          path="org/teachers"
          element={
            <RequirePerm perm="teacher:read">
              <TeachersPage />
            </RequirePerm>
          }
        />
        <Route
          path="knowledge/documents"
          element={
            <RequirePerm perm="kb:read">
              <KnowledgeDocumentsPage />
            </RequirePerm>
          }
        />
        <Route
          path="knowledge/categories"
          element={
            <RequirePerm perm="kb:read">
              <KnowledgeCategoriesPage />
            </RequirePerm>
          }
        />
        <Route
          path="ai/chat"
          element={
            <RequirePerm perm="kb:read">
              <AiChatPage />
            </RequirePerm>
          }
        />
        <Route
          path="rbac/roles"
          element={
            <RequirePerm perm="sys:role:view">
              <PermissionsPage />
            </RequirePerm>
          }
        />
        {/* 管理端兜底：地址无效时留在布局里显示 404，不再静默跳 /dashboard */}
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      <Route
        path="/student"
        element={
          <RequireAuth>
            <StudentLayout />
          </RequireAuth>
        }
      >
        <Route index element={<Navigate to="/student/profile" replace />} />
        <Route
          path="profile"
          element={
            <RequirePerm perm="student:read">
              <StudentProfilePage />
            </RequirePerm>
          }
        />
        <Route path="dorm" element={<StudentDormPage />} />
        <Route
          path="repair"
          element={
            <RequirePerm perm="ticket:read">
              <StudentRepairPage />
            </RequirePerm>
          }
        />
        <Route
          path="bills"
          element={
            <RequirePerm perm="utility:read">
              <StudentBillsPage />
            </RequirePerm>
          }
        />
        <Route
          path="messages"
          element={
            <RequirePerm perm="msg:read">
              <StudentMessagesPage />
            </RequirePerm>
          }
        />
        <Route
          path="notices"
          element={
            <RequirePerm perm="msg:read">
              <StudentNoticesPage />
            </RequirePerm>
          }
        />
        <Route
          path="notices"
          element={
            <RequirePerm perm="msg:read">
              <StudentNoticesPage />
            </RequirePerm>
          }
        />
        <Route
          path="ai"
          element={
            <RequirePerm perm="kb:read">
              <AiChatPage />
            </RequirePerm>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      </Routes>
    </ErrorBoundary>
  )
}
