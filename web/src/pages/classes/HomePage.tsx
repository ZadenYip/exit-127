import { useAuth } from '../auth/AuthContext'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api, errorMessage, type ClassRoom } from '../../services/api'
import { ErrorPanel, LoadingInline, Notice } from '../../components/common/ui'

export default function HomePage() {
  const teacher = useAuth().user?.role === 2
  const [classes, setClasses] = useState<ClassRoom[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [createError, setCreateError] = useState('')
  const [createdName, setCreatedName] = useState('')
  const [creating, setCreating] = useState(false)
  const [query, setQuery] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)

  async function loadClasses() {
    setLoading(true)
    setLoadError('')
    try {
      setClasses(await api.classes())
    } catch (caught) {
      setLoadError(errorMessage(caught))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void loadClasses() }, [])

  const normalizedQuery = query.trim().toLowerCase()
  const visibleClasses = classes.filter((classroom) => classroom.name.toLowerCase().includes(normalizedQuery))

  function openCreateDialog() {
    setName('')
    setDescription('')
    setCreateError('')
    setCreatedName('')
    dialog.current?.showModal()
  }

  async function createClass(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (creating || !name.trim()) return
    setCreating(true)
    setCreateError('')
    try {
      const created = await api.createClass(name.trim(), description.trim() || null)
      setClasses((current) => [created, ...current])
      setQuery('')
      setCreatedName(created.name)
      dialog.current?.close()
    } catch (caught) {
      setCreateError(errorMessage(caught))
    } finally {
      setCreating(false)
    }
  }

  return (
    <main className="page-content class-home">
      <div className="dashboard-heading">
        <h1>我的班级</h1>
        {teacher && <button className="button button-primary" disabled={loading || !!loadError} onClick={openCreateDialog}>
          <span aria-hidden="true">＋</span> 创建班级
        </button>}
      </div>

      {loading ? <LoadingInline label="正在读取班级" /> : loadError ? (
        <ErrorPanel message={loadError} onRetry={loadClasses} />
      ) : (
        <>
          <div className="classes-toolbar">
            <label className="search-box">
              <span className="search-icon" aria-hidden="true" />
              <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索班级" aria-label="搜索班级" />
            </label>
            <span className="class-count">{visibleClasses.length} 个班级</span>
          </div>
          {createdName && <Notice tone="success">已创建「{createdName}」</Notice>}
          {classes.length === 0 ? (
            <div className="empty-state class-empty">
              <h2>还没有班级</h2>
              <p>{teacher ? '创建班级后，就可以布置阅读任务。' : '加入班级后，就可以查看阅读任务。'}</p>
            </div>
          ) : visibleClasses.length === 0 ? (
            <div className="empty-state class-empty" role="status"><p>没有找到匹配的班级</p></div>
          ) : (
            <div className="class-grid">
              {visibleClasses.map((classroom) => (
                <Link className="class-card" key={classroom.id} to={`/classes/${classroom.id}`}>
                  <div className="class-card-topline">
                    <span className="class-chip">班级</span>
                    <span className="class-card-menu" aria-hidden="true">•••</span>
                  </div>
                  <h2>{classroom.name}</h2>
                  {classroom.description && <p>{classroom.description}</p>}
                  <div className="class-card-footer"><span>进入班级</span><span className="class-card-arrow" aria-hidden="true">→</span></div>
                </Link>
              ))}
            </div>
          )}
        </>
      )}

      {teacher && <dialog
        ref={dialog}
        className="create-dialog"
        aria-labelledby="create-class-title"
        onCancel={(event) => { if (creating) event.preventDefault() }}
      >
        <h2 id="create-class-title">创建班级</h2>
        <form className="create-class-form" onSubmit={createClass}>
          <label className="form-field">
            <span>班级名称</span>
            <input required autoFocus maxLength={16} value={name} onChange={(event) => setName(event.target.value)} placeholder="例如：高一英语 A 班" />
          </label>
          <label className="form-field">
            <span>班级说明 <em>选填</em></span>
            <input maxLength={128} value={description} onChange={(event) => setDescription(event.target.value)} />
          </label>
          {createError && <Notice tone="error">{createError}</Notice>}
          <div className="dialog-actions">
            <button type="button" className="button button-quiet" disabled={creating} onClick={() => dialog.current?.close()}>取消</button>
            <button className="button button-primary" disabled={creating || !name.trim()}>{creating ? '正在创建…' : '创建班级'}</button>
          </div>
        </form>
      </dialog>}
    </main>
  )
}
