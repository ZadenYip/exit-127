import { useCallback, useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { api, errorMessage, formatDate, formatDuration, type ReadingTask, type StudentStats } from '../../services/api'
import { ErrorPanel, LoadingInline, Pagination } from '../../components/common/ui'

export default function StatsPage() {
  const { classId: classIdParam, taskId: taskIdParam } = useParams()
  const classId = Number(classIdParam)
  const taskId = Number(taskIdParam)
  const [searchParams, setSearchParams] = useSearchParams()
  const page = Math.max(1, Number(searchParams.get('page') || 1))
  const [rows, setRows] = useState<StudentStats[]>([])
  const [totalPages, setTotalPages] = useState(0)
  const [task, setTask] = useState<ReadingTask | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [result, detail] = await Promise.all([api.stats(classId, taskId, page), api.taskDetail(classId, taskId)])
      setRows(result.studentStats)
      setTotalPages(result.totalPages)
      setTask(detail)
      setError('')
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setLoading(false)
    }
  }, [classId, page, taskId])

  useEffect(() => { void load() }, [load])

  return (
    <main className="page-content">
      <div className="breadcrumbs"><Link to={`/classes/${classId}`}>班级任务</Link><span>/</span><Link to={`/classes/${classId}/tasks/${taskId}/edit`}>{task?.title || '任务'}</Link><span>/</span><span>学生统计</span></div>
      <div className="page-heading stats-heading"><div><div className="eyebrow">STUDENT PROGRESS · TASK {String(taskId).padStart(5, '0')}</div><h1>阅读统计</h1><p>{task?.title || '正在读取任务'}{task?.publishTime ? ` · 发布于 ${formatDate(task.publishTime)}` : ''}</p></div><Link className="button button-quiet" to={`/classes/${classId}/tasks/${taskId}/edit`}>编辑任务 <span aria-hidden="true">↗</span></Link></div>
      <section className="section-block stats-block">
        <div className="section-title-row"><div><div className="eyebrow">CLASS ROSTER</div><h2>学生进度</h2></div><span className="muted-label">按学生编号排序 · 每页 10 人</span></div>
        {error ? <ErrorPanel message={error} onRetry={load} /> : loading ? <LoadingInline label="正在读取学生统计" /> : rows.length === 0 ? <div className="empty-state compact"><h3>当前页没有学生记录</h3><p>在班学生会显示为零值，已有阅读记录的退班学生也会保留。</p></div> : (
          <div className="table-scroll"><table className="stats-table"><thead><tr><th>学生</th><th>阅读时长</th><th>查词次数</th><th>新学习释义</th></tr></thead><tbody>{rows.map((row) => <tr key={row.studentId}><td><span className="student-name">{row.nickname || '未设置昵称'}</span>{row.hasLeftClass && <span className="left-badge">已退班</span>}</td><td>{formatDuration(row.readingDurationSeconds)}</td><td>{row.lookupCount}</td><td>{row.newSenseCount}</td></tr>)}</tbody></table></div>
        )}
        {totalPages > 0 && <Pagination page={page} totalPages={totalPages} onChange={(next) => setSearchParams({ page: String(next) })} />}
      </section>
    </main>
  )
}
