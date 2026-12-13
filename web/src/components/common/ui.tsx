import type { ReactNode } from 'react'

export function Notice({ tone, children }: { tone: 'error' | 'success' | 'info'; children: ReactNode }) {
  return <div className={`notice notice-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>{children}</div>
}

export function Pagination({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (page: number) => void }) {
  return <nav className="pagination" aria-label="分页"><button onClick={() => onChange(Math.max(1, page - 1))} disabled={page <= 1} aria-label="上一页">←</button><span>第 <strong>{page}</strong> 页 <span className="pagination-separator">/</span> 共 {totalPages} 页</span><button onClick={() => onChange(Math.min(totalPages, page + 1))} disabled={page >= totalPages} aria-label="下一页">→</button></nav>
}

export function SaveIndicator({ saving, error, dirty }: { saving: boolean; error: string; dirty: boolean }) {
  if (saving) return <span className="save-indicator"><i className="status-dot status-saving" />正在保存</span>
  if (error) return <span className="save-indicator save-error"><i className="status-dot status-error" />保存失败</span>
  if (dirty) return <span className="save-indicator"><i className="status-dot status-pending" />待保存</span>
  return <span className="save-indicator"><i className="status-dot status-saved" />已保存</span>
}

export function ConfirmDialog({ title, description, confirmLabel, disabled, onCancel, onConfirm }: { title: string; description: string; confirmLabel: string; disabled: boolean; onCancel: () => void; onConfirm: () => void }) {
  return <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !disabled) onCancel() }}><section className="confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title"><div className="eyebrow">PUBLISH TASK</div><h2 id="dialog-title">{title}</h2><p>{description}</p><div className="dialog-actions"><button className="button button-quiet" onClick={onCancel} disabled={disabled}>取消</button><button className="button button-primary" onClick={onConfirm} disabled={disabled}>{confirmLabel}</button></div></section></div>
}

export function LoadingScreen({ label }: { label: string }) {
  return <div className="loading-screen"><span className="loading-mark" /><span>{label}</span></div>
}

export function LoadingInline({ label }: { label: string }) {
  return <div className="loading-inline"><span className="loading-mark" /><span>{label}</span></div>
}

export function ErrorPanel({ message, onRetry, retryLabel = '重试' }: { message: string; onRetry: () => void; retryLabel?: string }) {
  return <div className="error-panel"><Notice tone="error">{message}</Notice><button className="button button-quiet" onClick={onRetry}>{retryLabel}</button></div>
}
