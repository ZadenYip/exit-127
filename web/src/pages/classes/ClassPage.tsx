import { useAuth } from '../auth/AuthContext'
import { formatDuration } from '../../services/api'
import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api, errorMessage, formatDate, type ClassRoom, type ReadingTask, taskIdFromName } from '../../services/api'
import { ErrorPanel, Pagination, LoadingScreen } from '../../components/common/ui'

export default function ClassPage() {
  const student = useAuth().user?.role === 1
  const { classId: classIdParam } = useParams()
  const classId = Number(classIdParam)
  const navigate = useNavigate()
  const [classroom, setClassroom] = useState<(ClassRoom & { member_count: number }) | null>(null)
  const [tasks, setTasks] = useState<ReadingTask[]>([])
  const [page, setPage] = useSearchParams()
  const currentPage = Math.max(1, Number(page.get('page') || 1))
  const [totalPages, setTotalPages] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [creatingDraft, setCreatingDraft] = useState(false)

  const load = useCallback(async () => {
    if (!Number.isInteger(classId) || classId < 1) {
      setError('班级不存在或不可访问。')
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const [classData, taskPage] = await Promise.all([api.classDetail(classId), api.tasks(classId, currentPage)])
      setClassroom(classData)
      setTasks(taskPage.readingTasks)
      setTotalPages(taskPage.totalPages)
      setError('')
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setLoading(false)
    }
  }, [classId, currentPage])

  useEffect(() => { void load() }, [load])

  async function openDraft() {
    setCreatingDraft(true)
    setError('')
    try {
      const draft = await api.getOrCreateDraft(classId)
      navigate(`/classes/${classId}/draft?task=${taskIdFromName(draft.name)}`)
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setCreatingDraft(false)
    }
  }

  return (
    <main className="page-content roster-page">
      <div className="breadcrumbs"><Link to="/">我的班级</Link><span aria-hidden="true">/</span><span>{classroom?.name || '班级任务'}</span></div>
      {loading ? <LoadingScreen label="正在读取班级任务" /> : error ? <ErrorPanel message={error} onRetry={load} /> : (
        <>
          <div className="page-heading class-heading">
            <div>
              <div className="class-summary">
                <h1>{classroom?.name}</h1>
                <span className="class-meta">{classroom?.member_count ?? 0} 位学生</span>
              </div>
              {classroom?.description && <p>{classroom.description}</p>}
            </div>
            {!student && <button className="button button-primary" onClick={openDraft} disabled={creatingDraft}><span aria-hidden="true">＋</span> {creatingDraft ? '正在打开草稿…' : '布置阅读任务'}</button>}
          </div>
          <section className="section-block task-list-section">
            <div className="section-title-row"><h2>已发布任务</h2></div>
            {tasks.length === 0 ? <div className="empty-state compact"><h3>暂无已发布任务</h3></div> : (
              <div className="task-list">
                {tasks.map((task) => {
                  const id = taskIdFromName(task.name)
                  if (student) {
                    const stats = task.myStats
                    const path = `/classes/${classId}/tasks/${id}?page=${currentPage}`
                    return <article className="task-row" key={task.name}>
                      <div className="task-row-main">
                        <Link className="task-title" to={path}>{task.title}</Link>
                        <span className="task-date">发布于 {formatDate(task.publishTime)}</span>
                        {stats && <span className="task-date">已读 {formatDuration(stats.readingDurationSeconds)} · 查词 {stats.lookupCount} 次 · 新增 {stats.newSenseCount} 个释义</span>}
                      </div>
                      <Link className="button button-quiet button-small" to={path}>查看任务 →</Link>
                    </article>
                  }
                  return <article className="task-row" key={task.name}>
                    <div className="task-row-main"><Link to={`/classes/${classId}/tasks/${id}/edit`} className="task-title">{task.title}</Link><span className="task-date">发布于 {formatDate(task.publishTime)}</span></div>
                    <Link className="button button-quiet button-small" to={`/classes/${classId}/tasks/${id}/stats`}>查看统计 <span aria-hidden="true">→</span></Link>
                  </article>
                })}
              </div>
            )}
            {totalPages > 0 && <Pagination page={currentPage} totalPages={totalPages} onChange={(next) => setPage({ page: String(next) })} />}
          </section>
        </>
      )}
    </main>
  )
}
