import { Button, Popover, Spin } from 'antd'
import { SearchOutlined } from '@ant-design/icons'
import { useEffect, useEffectEvent, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react'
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

function WordContext({ content, range }: { content: string; range: Range }) {
  const raw = range.toString()
  const start = range.startOffset + raw.length - raw.trimStart().length
  const word = raw.trim()
  const sentence = new Intl.Segmenter('en', { granularity: 'sentence' }).segment(content).containing(start)
  if (!sentence || sentence.segment.trim() === word) return null
  const offset = start - sentence.index
  const before = sentence.segment.slice(0, offset)
  const after = sentence.segment.slice(offset + word.length)
  return <blockquote className="dictionary-context" lang="en">
    {before.length > 64 && '…'}{before.slice(-64)}<mark>{word}</mark>{after.slice(0, 64)}{after.length > 64 && '…'}
  </blockquote>
}

function measure(range: Range, article: HTMLElement) {
  const rect = Array.from(range.getClientRects()).find(line => line.bottom > 0 && line.top < window.innerHeight)
  if (!rect) return
  const bounds = article.getBoundingClientRect()
  const below = rect.top < window.innerHeight - rect.bottom
  return {
    range, value: range.toString().trim(),
    x: rect.left + rect.width / 2 - bounds.left,
    y: rect.top - bounds.top,
    height: rect.height,
    below, buttonBelow: rect.top < 52,
    available: Math.min(560, (below ? window.innerHeight - rect.bottom : rect.top) - 32),
  }
}

type SelectionAnchor = ReturnType<typeof measure>

export default function DictionaryText({ classId, taskId, title, content, requirements, onFailure }: Props) {
  const article = useRef<HTMLElement>(null)
  const text = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const popup = useRef<HTMLDivElement>(null)
  const cursor = useRef(-1)
  const version = useRef(0)
  const [selection, setSelection] = useState<SelectionAnchor>()
  const [open, setOpen] = useState(false)
  const [entry, setEntry] = useState<DictionaryEntry | null>()
  const [message, setMessage] = useState('')
  const [states, setStates] = useState<Record<number, 'pending' | 'added'>>({})
  const word = selection?.value ?? ''

  function reset(next?: SelectionAnchor) {
    version.current++
    setOpen(false)
    setSelection(next)
  }

  function closeDictionary() {
    reset()
    document.getSelection()?.removeAllRanges()
    text.current?.focus({ preventScroll: true })
  }

  const select = useEffectEvent(() => {
    const current = document.getSelection()
    const value = current?.toString().trim() ?? ''
    if (!current?.rangeCount || !article.current || !text.current?.contains(current.anchorNode)
        || !text.current.contains(current.focusNode) || value.length > 128
        || !/^[a-zA-Z]+(?:['’-][a-zA-Z]+)*$/.test(value)) {
      // Interacting with the floating panel can collapse the native selection.
      if (!open && document.activeElement !== trigger.current) reset()
      return
    }
    const range = current.getRangeAt(0).cloneRange()
    cursor.current = range.startOffset
    reset(measure(range, article.current))
  })

  const reposition = useEffectEvent(() => {
    if (!selection || !article.current) return
    const next = measure(selection.range, article.current)
    if (next) setSelection(next)
    else reset()
  })

  const dismiss = useEffectEvent((event: KeyboardEvent | PointerEvent) => {
    if (!selection) return
    if (event instanceof KeyboardEvent) {
      if (event.key === 'Escape') closeDictionary()
    } else if (event.target instanceof Node && !popup.current?.contains(event.target)
        && !trigger.current?.contains(event.target)) {
      reset()
    }
  })

  useEffect(() => {
    document.addEventListener('selectionchange', select)
    document.addEventListener('keydown', dismiss)
    document.addEventListener('pointerdown', dismiss)
    window.addEventListener('resize', reposition)
    window.addEventListener('scroll', reposition)
    return () => {
      window.removeEventListener('scroll', reposition)
      window.removeEventListener('resize', reposition)
      document.removeEventListener('selectionchange', select)
      document.removeEventListener('keydown', dismiss)
      document.removeEventListener('pointerdown', dismiss)
      version.current = 0
    }
  }, [])

  function navigateWords(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    if (event.key === 'Enter' && selection && !open) {
      event.preventDefault()
      void lookup()
      return
    }
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    const node = text.current?.firstChild
    if (!node) return
    event.preventDefault()
    const words = Array.from(content.matchAll(/[a-zA-Z]+(?:['’-][a-zA-Z]+)*/g))
      .filter(match => match[0].length <= 128)
    const next = event.key === 'ArrowRight'
      ? words.find(match => match.index > cursor.current)
      : words.findLast(match => match.index < cursor.current)
    if (!next) return
    const range = new Range()
    range.setStart(node, next.index)
    range.setEnd(node, next.index + next[0].length)
    const rect = range.getBoundingClientRect()
    if (rect.top < 60 || rect.bottom > window.innerHeight - 60) {
      window.scrollBy(0, rect.top - window.innerHeight / 2)
    }
    const current = document.getSelection()
    current?.removeAllRanges()
    current?.addRange(range)
  }

  function failedAccess(error: unknown) {
    if (error instanceof ApiError && (error.status === 401 || error.code === 'READING_TASK_NOT_FOUND')) {
      reset()
      onFailure(error)
      return true
    }
    return false
  }

  async function lookup() {
    const id = ++version.current
    setOpen(true)
    setStates({})
    setEntry(undefined)
    setMessage('')
    try {
      const result = await api.lookupWord(classId, taskId, word)
      if (id === version.current) setEntry(result)
    } catch (error) {
      if (id === version.current && !failedAccess(error)) setMessage(`暂时无法查询 ${word}，请重试。`)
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

  const dictionaryContent = open && selection && <div ref={popup} className="dictionary-popover" role="dialog" tabIndex={-1}
    aria-labelledby="dictionary-title" style={{ maxHeight: selection.available }}>
    <header>
      <h2 id="dictionary-title">{word}{entry && entry.word !== word && <> → {entry.word}</>}</h2>
      <Button type="text" onClick={closeDictionary}>关闭</Button>
    </header>
    <div className="dictionary-body" aria-live="polite">
      <WordContext content={content} range={selection.range} />
      {message && <Notice tone="error">{message}</Notice>}
      {entry === undefined && (message
        ? <Button onClick={lookup}>重试</Button>
        : <div className="dictionary-loading"><Spin />正在查询…</div>)}
      {entry === null && <p>词典中未找到 {word}。</p>}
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
    </div>
  </div>

  return <>
    <article ref={article}>
      <h1>{title}</h1>
      <div ref={text} className="reader-text" tabIndex={0} aria-describedby="dictionary-help"
        onKeyDown={navigateWords}>{content}</div>
      {selection && <span className="dictionary-anchor" style={{
        left: open ? selection.x : `clamp(64px, ${selection.x}px, 100% - 64px)`,
        top: selection.y, height: selection.height,
      }}>
        {open ? <Popover open content={dictionaryContent} placement={selection.below ? 'bottom' : 'top'}
          trigger="click" styles={{ root: { paddingInline: 16 }, container: { padding: 0 } }}
          afterOpenChange={visible => {
            if (visible && !popup.current?.contains(document.activeElement)) popup.current?.focus({ preventScroll: true })
          }}>
          <span className="dictionary-target" aria-hidden="true" />
        </Popover> : <Button ref={trigger} type="primary" icon={<SearchOutlined />}
          className="dictionary-trigger" aria-haspopup="dialog" data-below={selection.buttonBelow}
          onMouseDown={event => event.preventDefault()} onClick={lookup}>
          查词典
        </Button>}
      </span>}
    </article>
    <aside className="reader-side">
      {requirements}
      <p id="dictionary-help" className="dictionary-hint">
        选中英文单词后点击「查词典」。聚焦正文后也可用 ← → 选词，按 Enter 查词，按 Esc 关闭。
      </p>
    </aside>
  </>
}
