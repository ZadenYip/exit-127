import { useEffect, useRef, useState } from 'react'
import { api, ApiError, errorMessage, type StudyCard } from '../../services/api'
import { LoadingInline, Notice } from '../../components/common/ui'
import { useAuth } from '../auth/AuthContext'

type Props = { mode: 'normal' | 'early'; finish: () => void }

export default function ReviewSession({ mode, finish }: Props) {
  const { setUser } = useAuth()
  const [card, setCard] = useState<StudyCard>()
  const [round, setRound] = useState(0)
  const [answer, setAnswer] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const start = useRef(0)

  useEffect(() => {
    let active = true
    api.draw(round ? 'normal' : mode).then(result => {
      if (!active) return
      if (!result.card) return finish()
      start.current = performance.now()
      setCard(result.card)
    }).catch(cause => {
      if (!active) return
      if (cause instanceof ApiError && cause.status === 401) setUser(null)
      else setError(errorMessage(cause))
    })
    return () => { active = false }
  }, [mode, round, finish, setUser])

  async function rate(rating: number) {
    if (!card || saving || error) return
    setSaving(true)
    try {
      await api.review(card.cardId, rating, Math.round(performance.now() - start.current))
      setCard(undefined)
      setExpanded(false)
      setAnswer(false)
      setRound(n => n + 1)
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) setUser(null)
      else setError('无法确认评分是否保存，请结束学习并刷新概览。')
    } finally {
      setSaving(false)
    }
  }

  const content = card?.content
  return <main className="page-content study-page">
    <div className="page-heading">
      <h1>{round === 0 && mode === 'early' ? '提前复习' : '学习'}</h1>
      <button className="button button-quiet button-small" disabled={saving} onClick={finish}>结束学习</button>
    </div>
    {error && <Notice tone="error">{error}</Notice>}
    {!content && !error && <LoadingInline label="正在取卡" />}
    {content && <article className="study-word" aria-live="polite">
      <h2>{content.word}</h2>
      <p>{content.phonetic.bre && <>英 {content.phonetic.bre} </>}{content.phonetic.ame && <>美 {content.phonetic.ame}</>}</p>
      {answer && <section>
        <h3>{content.partOfSpeech}</h3>
        <strong>{content.targetDefinition}</strong>
        <p>{content.sourceDefinition}</p>
      </section>}
      {content.contexts.slice(0, expanded ? undefined : 3).map((context, i) =>
        <div key={i}>{context.text}{answer && context.translation && <p>{context.translation}</p>}</div>
      )}
      {!expanded && content.contexts.length > 3 &&
        <button className="button button-quiet button-small" onClick={() => setExpanded(true)}>查看更多例句</button>}
      <footer>
        {!answer ? <button className="button button-primary" onClick={() => setAnswer(true)}>查看答案</button>
          : ['忘记了', '困难', '记住了', '很轻松'].map((label, i) =>
            <button key={label} className="button button-quiet" disabled={saving || !!error} onClick={() => rate(i + 1)}>{label}</button>)}
      </footer>
    </article>}
  </main>
}
