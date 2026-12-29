import type { CSSProperties } from 'react'
import type { Gift } from '../app/gifts.ts'

export type Pose = 'sit' | 'walk' | 'run' | 'sniff' | 'lie' | 'desk'
export type Mood = 'happy' | 'joy' | 'calm' | 'sleepy' | 'asleep' | 'listen' | 'jam' | 'think'

type Props = {
  /** how wide the drawing is, in pixels. He is drawn 160 wide. */
  size?: number
  pose?: Pose
  mood?: Mood
  bone?: boolean
  wears?: string | null
  barking?: boolean
  /** his mouth moves, for as long as he explains something */
  talking?: boolean
  /** a small thing he does by himself while nothing happens */
  idle?: string | null
  className?: string
  style?: CSSProperties
}

const BONE = 'M-18-6L18-6C19-16 33-14 30-4C29.33-2 28-.67 26 0C28 .67 29.33 2 30 4C33 14 19 16 18 6L-18 6C-19 16-33 14-30 4C-29.33 2-28 .67-26 0C-28-.67-29.33-2-30-4C-33-14-19-16-18-6Z'

/** A bone, drawn around its middle: 61 wide, 24 high. */
export const BonePath = ({ dashed = false }: { dashed?: boolean }) => <path className={dashed ? 'bone-dashed' : 'bone'} d={BONE} />

export function Bone({ size = 61, turn = 0, dashed = false, className }: { size?: number; turn?: number; dashed?: boolean; className?: string }) {
  return (
    <svg className={className} width={size} height={size * 0.42} viewBox="-32 -13.4 64 26.8" aria-hidden="true">
      <g transform={`rotate(${turn})`}>
        <BonePath dashed={dashed} />
      </g>
    </svg>
  )
}

/** The leg reaches from the hip to wherever the paw is, so the two can never come apart. */
const Leg = ({ name }: { name: string }) => (
  <g className={`b-leg b-${name}`}>
    <g className="b-shin">
      <path className="b-step" d={name.endsWith('back') ? 'M-12-1A12 12 0 0 1 12-1C12 9 6.8 13 6.6 22A6.6 6.6 0 0 1-6.6 22C-6.8 14-12 9-12-1Z' : 'M-8.6 0A8.6 8.6 0 0 1 8.6 0C8.6 9 6.8 14 6.6 22A6.6 6.6 0 0 1-6.6 22C-6.8 14-8.6 9-8.6 0Z'} />
    </g>
    <g className="b-foot">
      <ellipse className="b-paw" cy="26" rx="13" ry="8" />
    </g>
  </g>
)

/**
 * Biscuit. One drawing with joints: every part has a place for each pose, and CSS moves it there.
 * Sitting is exactly the drawing of the design. He walks to the left; to walk right he is mirrored.
 */
export function Biscuit({ size = 160, pose = 'sit', mood = 'happy', bone = false, wears = null, barking = false, talking = false, idle = null, className = '', style }: Props) {
  return (
    <svg
      className={`biscuit ${className}`}
      width={size}
      height={size}
      viewBox="-80 -60 160 160"
      data-pose={pose}
      data-mood={mood}
      data-bark={barking || undefined}
      data-talk={talking || undefined}
      data-idle={idle ?? undefined}
      data-bone={bone || undefined}
      style={style}
      aria-hidden="true"
    >
      <g className="b-all">
        <Leg name="far-front" />
        <Leg name="far-back" />
        <g className="b-ride">
          <g className="b-tail">
            <path className="b-wag" d="M26 66C52 62 56 40 50 30" />
          </g>
          <g className="b-body">
            <ellipse className="b-breath b-fur" cy="50" rx="32" ry="36" />
          </g>
          {/* The neck. It goes deep into the head and the chest, so nothing shows between them, however he moves. */}
          <path className="b-nape" d="M0 4V36" />
          <g className="b-belly">
            <ellipse className="b-breath b-cream" cy="58" rx="18" ry="24" />
          </g>
        </g>
        <Leg name="near-back" />
        <g className="b-ride">
        <g className="b-side">
          <path className="b-collar" d="M-31 26.5C-22 31.5-4 27.5 7 13" />
          {wears === 'bandana' ? (
            <g className="g-bandana">
              <path d="M-33.5 25C-22 32.5-5 28 5 16C5 30-6 46-19 52C-27 45-33 35-33.5 25Z" />
              <circle cx="-22" cy="36" r="1.8" />
              <circle cx="-9" cy="33" r="1.8" />
              <circle cx="-17" cy="44" r="1.8" />
            </g>
          ) : (
            <circle className="b-tag" cx="-26" cy="35.5" r="5" />
          )}
        </g>
        <g className="b-head">
          <g className="b-nod">
            <g className="b-tilt">
              {wears === 'cap' && <path className="g-cap-back" d="M-27-22C-20-34 20-34 27-22Z" />}
              <ellipse className="b-fur" cy="-4" rx="34" ry="30" />
              <g className="b-ear b-ear-left">
                <g className="b-swish">
                  <ellipse className="b-flap" cx="-33" rx="12" ry="25" transform="rotate(18 -33 0)" />
                </g>
              </g>
              <g className="b-ear b-ear-right">
                <g className="b-swish">
                  <ellipse className="b-flap" cx="33" rx="12" ry="25" transform="rotate(-18 33 0)" />
                </g>
              </g>
              <g className="b-face">
                <g className="b-snout">
                  <ellipse className="b-cream" cy="8" rx="19" ry="14" />
                </g>
                <g className="b-eyes">
                  <g className="b-open">
                    <circle cx="-12" cy="-8" r="3.2" />
                    <circle cx="12" cy="-8" r="3.2" />
                  </g>
                  <path className="b-smile" d="M-16-6.5C-14.5-10.5-9.5-10.5-8-6.5M8-6.5C9.5-10.5 14.5-10.5 16-6.5" />
                  <path className="b-shut" d="M-16-8.5C-14.5-5.5-9.5-5.5-8-8.5M8-8.5C9.5-5.5 14.5-5.5 16-8.5" />
                </g>
                <g className="b-snout">
                  <g className="b-woof">
                    <ellipse cy="15.5" rx="8" ry="7.5" />
                    <ellipse className="b-tongue" cy="19.5" rx="4.6" ry="3" />
                  </g>
                  <ellipse className="b-nose" cy="2" rx="6.5" ry="4.5" />
                  <g className="b-mouth">
                    <path className="b-lips" d="M-7 11C-4.3 13.7-2 13.7 0 11C2 13.7 4.3 13.7 7 11" />
                    <path className="b-tongue b-lick" d="M-4 15C-1.3 21.7 1.3 21.7 4 15Z" />
                  </g>
                  <g className="b-carry">
                    <g transform="translate(0 17) rotate(-4) scale(.78)">
                      <BonePath />
                    </g>
                  </g>
                </g>
                {wears === 'glasses' && (
                  <g className="g-glasses">
                    <circle cx="-12.5" cy="-7.5" r="8.6" />
                    <circle cx="12.5" cy="-7.5" r="8.6" />
                    <path d="M-3.9-8.5C-2-10.4 2-10.4 3.9-8.5M-21-9.5L-30-12M21-9.5L30-12" />
                  </g>
                )}
              </g>
              <Hat id={wears} />
            </g>
          </g>
        </g>
        <g className="b-neck">
          <path className="b-collar" d="M-22 24C-7.3 32 7.3 32 22 24" />
          {wears === 'bandana' ? (
            <g className="g-bandana">
              <path d="M-23 22.5C-8 31.5 8 31.5 23 22.5C19 36 8 47 0 52C-8 47-19 36-23 22.5Z" />
              <circle cx="-7" cy="34" r="1.8" />
              <circle cx="7" cy="34" r="1.8" />
              <circle cy="42" r="1.8" />
            </g>
          ) : (
            <circle className="b-tag" cy="34" r="5" />
          )}
        </g>
        </g>
        <Leg name="near-front" />
      </g>
    </svg>
  )
}

/** What sits on the head. All flat shapes in the colours of the app. */
function Hat({ id }: { id: string | null }) {
  switch (id as Gift | null) {
    case 'beanie':
      return (
        <g className="g-beanie">
          <path className="g-wool" d="M-26.5-21C-25-46 25-46 26.5-21C10-28.5-10-28.5-26.5-21Z" />
          <path className="g-cuff" d="M-27-19.5C-10-28.5 10-28.5 27-19.5" />
          <circle className="g-puff" cy="-42.5" r="6.5" />
        </g>
      )
    case 'flower':
      return (
        <g className="g-flowers">
          <path d="M-26-20C-12-32 12-32 26-20" />
          {[
            [-23, -22.5, 4.6],
            [-12.5, -29, 5.4],
            [0, -31.5, 6],
            [12.5, -29, 5.4],
            [23, -22.5, 4.6],
          ].map(([x, y, r], i) => (
            <g key={x} transform={`translate(${x} ${y})`}>
              {[0, 72, 144, 216, 288].map((a) => (
                <circle key={a} className={i % 2 ? 'g-petal-b' : 'g-petal'} r={r * 0.52} cy={-r * 0.62} transform={`rotate(${a})`} />
              ))}
              <circle className="g-heart" r={r * 0.4} />
            </g>
          ))}
        </g>
      )
    case 'cap':
      return (
        <g className="g-cap">
          <path className="g-cap-base" d="M-20-24.5C-19-33 19-33 20-24.5C8-29.5-8-29.5-20-24.5Z" />
          <path className="g-cap-top" d="M0-47L36-35L0-24L-36-35Z" />
          <path className="g-string" d="M0-35.5C12-36.5 24-34 28-30.5V-17" />
          <circle className="g-tassel" cx="28" cy="-15" r="3.2" />
        </g>
      )
    default:
      return null
  }
}
