import { jumpDays, startOver } from '../app/store.ts'
import { go } from '../ui/route.ts'

/** Only in the sample day, and only where there is room: jumps in time, to show what days change. */
export function DemoBar() {
  const jump = (days: number) => {
    jumpDays(days)
    go('door', null, { replace: true })
    go('today', null, { replace: true, way: 1 })
  }
  return (
    <aside className="demo" aria-label="Sample day">
      <button type="button" onClick={() => jump(1)}>
        Next morning
      </button>
      <button type="button" onClick={() => jump(5)}>
        Come back after 5 days
      </button>
      <button
        type="button"
        onClick={() => {
          startOver()
          jump(0)
        }}
      >
        Start over
      </button>
    </aside>
  )
}
