import { useMemo } from 'react'
import { qr } from '../app/qr.ts'

/** A link as a code to scan, on a white card. Around it stay the four light squares that a camera needs. */
export function Code({ link }: { link: string }) {
  const { size, path } = useMemo(() => {
    const dots = qr(link)
    return { size: dots.length + 8, path: dots.flatMap((row, y) => row.flatMap((on, x) => (on ? [`M${x + 4} ${y + 4}h1v1h-1z`] : []))).join('') }
  }, [link])
  return (
    <div className="code">
      <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Code to scan with a phone camera" shapeRendering="crispEdges">
        <path fill="#fff" d={`M0 0h${size}v${size}H0z`} />
        <path fill="#3d405b" d={path} />
      </svg>
    </div>
  )
}
