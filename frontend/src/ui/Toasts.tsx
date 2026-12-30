import { hold, hush, release, useToast } from './toast.ts'

/** The short words at the edge. The settings show them too, because nothing under them can be tapped. */
export function Toasts() {
  const t = useToast()
  return (
    <div className="toasts" role="status" aria-live="polite">
      {t && (
        <div key={t.id} className="toast" onPointerEnter={hold} onPointerLeave={release} onFocus={hold} onBlur={release}>
          <span>{t.text}</span>
          {t.undo ? (
            <button type="button" onClick={t.undo}>
              Undo
            </button>
          ) : (
            <button type="button" className="sr" onClick={hush}>
              Close
            </button>
          )}
        </div>
      )}
    </div>
  )
}
