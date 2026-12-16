import { Button } from 'antd'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { api, ApiError, type DictionaryEntry } from '../../services/api'
import { Notice } from '../../components/common/ui'

type Props = {
  classId: number
  taskId: number
  content: string
  title: string
  requirements: ReactNode
  onFailure: (cause: unknown) => void
}

export default function DictionaryText({ classId, taskId, title, content, requirements, onFailure }: Props) {
  const article = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLElement>(null)
  const version = useRef(0)
  const [selection, setSelection] = useState('')
  const [word, setWord] = useState('')
  const [entry, setEntry] = useState<DictionaryEntry | null>()
  const [message, setMessage] = useState('')
  const [states, setStates] = useState<Record<number, 'pending' | 'added'>>({})

  useEffect(() => {
    function select() {
      const range = document.getSelection()
      const value = range?.toString().trim() ?? ''
      const valid = article.current?.contains(range?.anchorNode ?? null)
        && article.current.contains(range?.focusNode ?? null)
        && value.length <= 128 && /^[a-zA-Z]+(?:['’-][a-zA-Z]+)*$/.test(value)
      setSelection(valid ? value : '')
    }
    const invalidate = () => { version.current++ }
    document.addEventListener('selectionchange', select)
    return () => {
      document.removeEventListener('selectionchange', select)
      invalidate()
    }
  }, [])

  function failedAccess(error: unknown) {
    if (error instanceof ApiError && (error.status === 401 || error.code === 'READING_TASK_NOT_FOUND')) {
      setWord('')
      onFailure(error)
      return true
    }
    return false
  }

  async function lookup(value: string) {
    const id = ++version.current
    setWord(value)
    setSelection('')
    setStates({})
    setEntry(undefined)
    setMessage('')
    if (panel.current) {
      panel.current.scrollTop = 0
      if (window.matchMedia('(max-width: 960px)').matches) {
        panel.current.scrollIntoView({ block: 'start' })
      }
    }
    try {
      const result = await api.lookupWord(classId, taskId, value)
      if (id === version.current) setEntry(result)
    } catch (error) {
      if (id === version.current && !failedAccess(error)) setMessage(`暂时无法查询 ${value}，请重试。`)
    }
  }

  async function add(defId: number) {
    const id = version.current
    setMessage('')
    setStates(prev => ({ ...prev, [defId]: 'pending' }))
    try {
      await api.addToLearning(classId, taskId, defId)
      if (id === version.current) setStates(prev => ({ ...prev, [defId]: 'added' }))
    } catch (error) {
      if (id !== version.current || failedAccess(error)) return
      setStates(prev => {
        const next = { ...prev }
        delete next[defId]
        return next
      })
      setMessage(error instanceof ApiError && error.code === 'DEFINITION_NOT_FOUND'
        ? '释义不存在，请重新查词。'
        : '暂时无法确认是否已加入，请再点一次「加入学习」。')
    }
  }

  return <>
    <article>
      <h1>{title}</h1>
      <div ref={article} className="reader-text">{content}</div>
    </article>
    <aside className="reader-side" ref={panel}>
      <section className="dictionary" aria-label="随文词典">
        <h2>随文词典</h2>
        {!word && <p className="dictionary-hint">选中正文中的英文单词，点击「查词典」查看释义和例句。</p>}
        {selection && <Button type="primary" className="dictionary-trigger"
          onMouseDown={event => event.preventDefault()} onClick={() => lookup(selection)}>
          查词典 · {selection}
        </Button>}
        {word && <div aria-live="polite">
          <header>
            <h2 id="dictionary-title">{word}{entry && entry.word !== word && <> → {entry.word}</>}</h2>
            <Button onClick={() => {
              version.current++
              setWord('')
              setSelection('')
              document.getSelection()?.removeAllRanges()
            }}>关闭</Button>
          </header>
          {message && <Notice tone="error">{message}</Notice>}
          {entry === undefined && (message
            ? <Button onClick={() => lookup(word)}>重试</Button>
            : <p role="status">正在查询…</p>)}
          {entry === null && <p>未找到「{word}」</p>}
          {entry?.phoneticSymbol.bre && <p>英 {entry.phoneticSymbol.bre}</p>}
          {entry?.phoneticSymbol.ame && <p>美 {entry.phoneticSymbol.ame}</p>}
          {entry?.senses.length === 0 && <p>暂无释义</p>}
          {entry?.senses.map((group, index) => <section key={group.definitions[0]?.defId ?? `empty-${index}`}>
            {group.partOfSpeech && <h3>{group.partOfSpeech}</h3>}
            {group.definitions.map(({ defId, definition, examples }) => (
              <div className="dictionary-row" key={defId}>
                <div>
                  {definition.src && <p>{definition.src}</p>}
                  {definition.target && <p>{definition.target}</p>}
                  {!definition.src && !definition.target && <p>暂无释义</p>}
                  {examples.length > 0 && <details>
                    <summary>例句（{examples.length}）</summary>
                    {examples.map(({ src, target }, i) => <p key={i}>{src} {target}</p>)}
                  </details>}
                </div>
                <Button disabled={!!states[defId]} onClick={() => add(defId)}>
                  {states[defId] === 'added' ? '已加入' : states[defId] ? '加入中…' : '加入学习'}
                </Button>
              </div>
            ))}
          </section>)}
        </div>}
      </section>
      {requirements}
    </aside>
  </>
}
