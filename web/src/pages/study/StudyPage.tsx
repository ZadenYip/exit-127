import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, ApiError, errorMessage, type StudyOverview } from '../../services/api'
import { ErrorPanel, LoadingInline } from '../../components/common/ui'
import { useAuth } from '../auth/AuthContext'
import ReviewSession from './ReviewSession'
import './study.css'

export default function StudyPage() {
  const { setUser } = useAuth()
  const [revision, setRevision] = useState(0)
  const [counts, setCounts] = useState<StudyOverview>()
  const [error, setError] = useState('')
  const [mode, setMode] = useState<'normal' | 'early'>()

  function refresh() {
    setCounts(undefined)
    setError('')
    setRevision(value => value + 1)
  }

  useEffect(() => {
    let active = true
    api.studyOverview().then(data => {
      if (active) setCounts(data)
    }).catch(cause => {
      if (!active) return
      if (cause instanceof ApiError && cause.status === 401) setUser(null)
      else setError(errorMessage(cause))
    })
    return () => { active = false }
  }, [revision, setUser])

  if (mode) return <ReviewSession mode={mode} finish={() => { setMode(undefined); refresh() }} />
  return <main className="page-content study-page">
    <div className="page-heading">
      <h1>学习概览</h1>
      {counts && <button className="button button-quiet button-small" onClick={refresh}>刷新</button>}
    </div>
    {error ? <ErrorPanel message={error} onRetry={refresh} /> : !counts
      ? <LoadingInline label="正在读取学习进度" />
      : counts.totalCount === 0 ? <section className="empty-state">
        <h2>还没有学习卡片</h2>
        <p>在阅读任务中选中单词，查词后点击释义旁的「加入学习」。</p>
        <Link className="button button-primary" to="/">我的班级</Link>
      </section> : <>
        <Summary counts={counts} />
        {counts.dueCount + counts.newCount > 0
          ? <button className="button button-primary" onClick={() => setMode('normal')}>开始学习</button>
          : counts.earlyCount > 0 && <button className="button button-primary" onClick={() => setMode('early')}>提前复习</button>}
      </>}
  </main>
}

function Summary({ counts }: { counts: StudyOverview }) {
  const pending = counts.dueCount + counts.newCount
  return <section aria-live="polite">
    <p>共 {counts.totalCount} 张学习卡片</p>
    <h2>{pending ? `当前待学习 ${pending} 张` : '当前没有待学习的卡片'}</h2>
    <dl>
      <div><dt>已到期</dt><dd>{counts.dueCount}</dd></div>
      <div><dt>新卡</dt><dd>{counts.newCount}</dd></div>
      <div><dt>今天稍后到期的学习与重学卡</dt><dd>{counts.earlyCount}</dd></div>
    </dl>
    {!pending && counts.earlyCount > 0 && <p>今天有 {counts.earlyCount} 张卡片符合提前复习条件。</p>}
    <p>每日按北京时间零点划分。</p>
  </section>
}
