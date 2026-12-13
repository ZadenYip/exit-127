import { createBrowserRouter, Link, NavLink, Outlet, RouterProvider } from 'react-router-dom'
import { AuthProvider, useAuth } from './pages/auth/AuthContext'
import StudyPage from './pages/study/StudyPage'
import ReaderPage from './pages/reading-tasks/ReaderPage'
import AuthGate from './pages/auth/AuthGate'
import LogoutPage from './pages/auth/LogoutPage'
import LoginPage from './pages/auth/LoginPage'
import HomePage from './pages/classes/HomePage'
import ClassPage from './pages/classes/ClassPage'
import DraftEditorPage from './pages/reading-tasks/DraftEditorPage'
import PublishedEditorPage from './pages/reading-tasks/PublishedEditorPage'
import StatsPage from './pages/reading-tasks/StatsPage'
import NotFoundPage from './pages/NotFoundPage'
import './App.css'

function App() { return <AuthProvider><RouterProvider router={router} /></AuthProvider> }

function AppFrame() {
  const { user } = useAuth()
  return (
    <div className="app-frame">
      <aside className="app-rail">
        <Link className="brand-mark" to="/" aria-label="阅读任务首页">阅</Link>
        <nav aria-label="主导航">
          <NavLink className="rail-link" to="/" end>
            <span className="rail-grid-icon" aria-hidden="true"><i /><i /><i /><i /></span>
            班级
          </NavLink>
          {user?.role === 1 && <NavLink className="rail-link" to="/study">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14" />
            </svg>
            学习
          </NavLink>}
        </nav>
      </aside>
      <div className="app-workspace">
        <header className="topbar">
          <span className="topbar-title">阅读任务</span>
          <span className="topbar-context">{user?.role === 1 ? '学生阅读' : '教师工作台'}</span>
          <Link className="button button-quiet button-small" to="/logout">退出登录</Link>
        </header>
        <Outlet />
      </div>
    </div>
  )
}


const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  { path: '/logout', element: <LogoutPage /> },
  {
    element: <AuthGate />,
    children: [{
      element: <AppFrame />,
      children: [
        { path: '/', element: <HomePage /> },
        { path: '/classes/:classId', element: <ClassPage /> },
        { element: <AuthGate role={1} />, children: [
          { path: '/study', element: <StudyPage /> },
          { path: '/classes/:classId/tasks/:taskId', element: <ReaderPage /> },
        ] },
        { element: <AuthGate role={2} />, children: [
          { path: '/classes/:classId/draft', element: <DraftEditorPage /> },
          { path: '/classes/:classId/tasks/:taskId/edit', element: <PublishedEditorPage /> },
          { path: '/classes/:classId/tasks/:taskId/stats', element: <StatsPage /> },
        ] },
        { path: '*', element: <NotFoundPage /> },
      ],
    }],
  },
])

export default App
