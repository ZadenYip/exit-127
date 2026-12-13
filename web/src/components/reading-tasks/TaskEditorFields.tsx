import type { DraftFields } from '../../pages/reading-tasks/types'

export function DraftFieldsForm({ fields, updateField }: { fields: DraftFields; updateField: <K extends keyof DraftFields>(key: K, value: DraftFields[K]) => void }) {
  return (
    <div className="editor-layout">
      <section className="editor-main">
        <label className="editor-field"><span className="editor-label">任务标题 <span>{fields.title.length} / 50</span></span><input className="title-input" maxLength={50} value={fields.title} onChange={(event) => updateField('title', event.target.value)} placeholder="为这次阅读写一个标题" /></label>
        <label className="editor-field"><span className="editor-label">阅读正文 <span>{fields.content.length.toLocaleString()} / 5,000</span></span><textarea className="content-input" maxLength={5000} value={fields.content} onChange={(event) => updateField('content', event.target.value)} placeholder="粘贴或输入阅读材料，段落和换行会保留。" rows={18} /></label>
      </section>
      <aside className="editor-aside">
        <div className="aside-heading"><span className="aside-index">01</span><h2>阅读要求</h2></div>
        <p>可选。告诉学生阅读时需要关注的内容。</p>
        <textarea className="requirements-input" value={fields.requirements} onChange={(event) => updateField('requirements', event.target.value)} placeholder="例如：标记不熟悉的词语，并准备一个讨论问题。" rows={7} />
        <div className="aside-note"><span className="note-mark">i</span><p>标题最多 50 字，正文最多 5,000 字。标题和正文不能为空白内容才能发布。</p></div>
      </aside>
    </div>
  )
}
