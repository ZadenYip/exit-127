import { Button, Card, Input } from 'antd'
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { api, errorMessage } from '../../services/api'
import { Notice } from '../../components/common/ui'
import { useAuth } from './AuthContext'

export default function LoginPage() {
  const { user, checked, setUser } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [logId, setLogId] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (checked && user) navigate(location.state?.from || '/', { replace: true })
  }, [checked, user, navigate, location.state])

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await api.login(logId, password)
      const currentUser = await api.me()
      setUser(currentUser)
    } catch (caught) {
      setError(errorMessage(caught, '登录失败，请检查登录 ID 和密码。'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="login-page">
      <Card className="login-card">
        <h1>欢迎回来</h1>
        <p className="login-intro">登录后进入班级，查看阅读任务和进度。</p>
        <form className="login-form" onSubmit={submit}>
          <label className="field-label" htmlFor="login-id">登录 ID</label>
          <Input id="login-id" autoComplete="username" required minLength={3} maxLength={16} value={logId} onChange={(event) => setLogId(event.target.value)} />
          <label className="field-label" htmlFor="login-password">密码</label>
          <Input.Password id="login-password" autoComplete="current-password" required minLength={6} maxLength={16} value={password} onChange={(event) => setPassword(event.target.value)} />
          {error && <Notice tone="error">{error}</Notice>}
          <Button type="primary" block htmlType="submit" loading={busy}>
            {busy ? '正在登录…' : '登录'}
          </Button>
        </form>
        <p className="login-footnote">如需账户帮助，请联系系统管理员。</p>
      </Card>
    </main>
  )
}
