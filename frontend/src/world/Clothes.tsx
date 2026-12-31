import type { ReactNode } from 'react'
import type { Gift } from '../app/gifts.ts'

/**
 * What Biscuit wears, all flat shapes in the colours of the app. Each thing hangs on the joint it belongs
 * to (Biscuit.tsx), so it comes along in every pose. What lies around his neck or on his back is there
 * twice: once from the front, and once from the side for when he stands on four legs.
 */
type Wears = { id: string | null }
/** `winter`: the cap and the muffler of the winter world. They are no gift: they come and go with the snow. */
type Thing = Gift | 'winter'
const pick = (id: string | null, things: Partial<Record<Thing, ReactNode>>, else_: ReactNode = null) => (id !== null && Object.hasOwn(things, id) ? things[id as Thing] : else_)

/** The same shape on both sides. */
const Both = ({ children }: { children: ReactNode }) => (
  <>
    {children}
    <g transform="scale(-1 1)">{children}</g>
  </>
)

/* ---------- head ---------- */

/** Behind the head, so that it seems to go around it. */
export const BehindHead = ({ id }: Wears) => pick(id, { cap: <path className="g-cap-back" d="M-27-22C-20-34 20-34 27-22Z" /> })

export const OnHead = ({ id }: Wears) =>
  pick(id, {
    beanie: (
      <g className="g-beanie">
        <path className="g-wool" d="M-26.5-21C-25-46 25-46 26.5-21C10-28.5-10-28.5-26.5-21Z" />
        <path className="g-cuff" d="M-27-19.5C-10-28.5 10-28.5 27-19.5" />
        <circle className="g-puff" cy="-42.5" r="6.5" />
      </g>
    ),
    flower: (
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
    ),
    cap: (
      <g className="g-cap">
        <path className="g-cap-base" d="M-20-24.5C-19-33 19-33 20-24.5C8-29.5-8-29.5-20-24.5Z" />
        <path className="g-cap-top" d="M0-47L36-35L0-24L-36-35Z" />
        <path className="g-string" d="M0-35.5C12-36.5 24-34 28-30.5V-17" />
        <circle className="g-tassel" cx="28" cy="-15" r="3.2" />
      </g>
    ),
    headphones: (
      <g className="g-phones">
        <path className="g-band" d="M-33.5-7C-36-46.6 36-46.6 33.5-7" />
        <path className="g-pad" d="M-13-35.4C-6-37.4 6-37.4 13-35.4" />
        <Both>
          <g transform="translate(35 -3) rotate(-9)">
            <ellipse className="g-cup" rx="9" ry="13.5" />
            <ellipse className="g-ear" cx="1.4" rx="4.6" ry="8.4" />
          </g>
        </Both>
      </g>
    ),
    frog: (
      <g className="g-frog">
        <path className="g-frog-skin" d="M-31.5-12C-33-49 33-49 31.5-12C18-24.5-18-24.5-31.5-12Z" />
        <Both>
          <circle className="g-frog-skin" cx="15.5" cy="-40.5" r="9" />
          <circle className="g-frog-white" cx="15.5" cy="-41" r="6" />
          <circle className="g-frog-eye" cx="14.6" cy="-40.4" r="3.2" />
          <ellipse className="g-frog-cheek" cx="21.5" cy="-24.6" rx="3.6" ry="2.3" transform="rotate(24 21.5 -24.6)" />
        </Both>
        <path className="g-frog-smile" d="M-7.5-29.5C-4-25.7 4-25.7 7.5-29.5" />
      </g>
    ),
    crown: (
      <g className="g-crown">
        <path className="g-gold" d="M-19.5-28L-23.5-45L-11.5-36.5L0-50L11.5-36.5L23.5-45L19.5-28C9-35.5-9-35.5-19.5-28Z" />
        <path className="g-rim" d="M-19.5-28.5C-9-36-0-34.6 0-34.6C0-34.6 9-36 19.5-28.5" />
        <circle className="g-pearl" cy="-51" r="2.9" />
        <Both>
          <circle className="g-pearl" cx="24" cy="-46" r="2.6" />
          <circle className="g-gem-b" cx="10.5" cy="-32.6" r="1.9" />
        </Both>
        <circle className="g-gem" cy="-34" r="2.5" />
      </g>
    ),
    winter: (
      <g className="g-santa">
        {/* The top of it falls to one side, and to the other when he turns round. */}
        <g className="g-tip">
          <g className="g-flop">
            <path className="g-red" d="M-9-50C1-61.5 23-60 33-44.5C36-39.5 37-35 37-31.5L31-25L21-26L13-41.5Z" />
            <path className="g-fold-red" d="M28.5-29.5C28-37.5 23.5-43.5 14.5-46" />
            <circle className="g-pom" cx="33.6" cy="-27.6" r="6.7" />
          </g>
        </g>
        <path className="g-red" d="M-25.5-21C-25-43-14-55.5 1-55.5C16-55.5 25-43 25.5-21C10-28.5-10-28.5-25.5-21Z" />
        <path className="g-fold-red" d="M-13.5-45C-8-49.5-2-51 4-50" />
        <path className="g-trim" d="M-26.5-19.5C-10-28.5 10-28.5 26.5-19.5" />
      </g>
    ),
  })

export const OnEyes = ({ id }: Wears) =>
  pick(id, {
    glasses: (
      <g className="g-glasses">
        <circle cx="-12.5" cy="-7.5" r="8.6" />
        <circle cx="12.5" cy="-7.5" r="8.6" />
        <path d="M-3.9-8.5C-2-10.4 2-10.4 3.9-8.5M-21-9.5L-30-12M21-9.5L30-12" />
      </g>
    ),
    shades: (
      <g className="g-shades">
        <path className="g-frame" d="M-23.5-12.5L-27.5-13.4M23.5-12.5L27.5-13.4M-4-12C-2-13.4 2-13.4 4-12" />
        <Both>
          <path className="g-lens" d="M3.6-13.6C9-15 18-15 23.4-13.6C24.8-13.2 25-12 24.6-10.4C23.2-3.6 19-.2 13.8-.2C8-.2 4.6-4 3-10.8C2.7-12.2 2.8-13.4 3.6-13.6Z" />
        </Both>
        <path className="g-shine" d="M-19.5-11L-15-4.5M-15-11.4L-12.4-7.6M7.5-11L12-4.5M12-11.4L14.6-7.6" />
      </g>
    ),
  })

/* ---------- neck ---------- */

const Bow = () => (
  <>
    <Both>
      <path className="g-silk" d="M2 0C5-6.5 14-10.5 18.6-8C21.4-6.4 21.4 6.4 18.6 8C14 10.5 5 6.5 2 0Z" />
      <path className="g-fold" d="M6.5-1.5L12-3.4M6.5 1.5L12 3.4" />
      <circle className="g-dot" cx="16.3" cy="-4.4" r="1.3" />
      <circle className="g-dot" cx="17" cy="3.6" r="1.3" />
    </Both>
    <rect className="g-knot" x="-4.6" y="-5.2" width="9.2" height="10.4" rx="3.6" />
  </>
)

const STAR = 'M0-7.6L2.3-2.7L7.4-2.2L3.6 1.3L4.7 6.4L0 3.8L-4.7 6.4L-3.6 1.3L-7.4-2.2L-2.3-2.7Z'

/** Lies over the collar. Without it, his tag hangs there. */
export const OnNeck = ({ id, side = false }: Wears & { side?: boolean }) =>
  pick(
    id,
    {
      bandana: side ? (
        <g className="g-bandana">
          <path d="M-33.5 25C-22 32.5-5 28 5 16C5 30-6 46-19 52C-27 45-33 35-33.5 25Z" />
          <circle cx="-22" cy="36" r="1.8" />
          <circle cx="-9" cy="33" r="1.8" />
          <circle cx="-17" cy="44" r="1.8" />
        </g>
      ) : (
        <g className="g-bandana">
          <path d="M-23 22.5C-8 31.5 8 31.5 23 22.5C19 36 8 47 0 52C-8 47-19 36-23 22.5Z" />
          <circle cx="-7" cy="34" r="1.8" />
          <circle cx="7" cy="34" r="1.8" />
          <circle cy="42" r="1.8" />
        </g>
      ),
      bow: (
        <g className="g-bow" transform={side ? 'translate(-20 34) rotate(-22) scale(.84)' : 'translate(0 32.5)'}>
          <Bow />
        </g>
      ),
      scarf: side ? (
        <g className="g-scarf">
          <g className="g-tail">
            <path className="g-knit" d="M-7 27L4 24L10 47L-2 50Z" />
            <path className="g-stripe" d="M-4.6 34.6L5.8 31.8M-3 41L7.6 38.2" />
            <path className="g-fringe" d="M0 50.5L.8 54M4.4 49.4L5.4 53M8.8 48.2L10 51.6" />
          </g>
          <path className="g-wrap" d="M-30.5 26C-22 31.5-4 27.5 6.5 13.5" />
          <path className="g-stripe" d="M-24 22.8L-26 34M-10.5 21.2L-6.6 31.8M1.4 12.4L9 20.6" />
        </g>
      ) : (
        <g className="g-scarf">
          <g className="g-tail">
            <path className="g-knit" d="M5 31L17 28.5L22 55L9.5 57.4Z" />
            <path className="g-stripe" d="M7.2 40.4L18.6 38.2M8.6 48L20 45.8" />
            <path className="g-fringe" d="M11.4 58L12 61.8M16 57.2L16.7 61M20.6 56.2L21.4 60" />
          </g>
          <path className="g-wrap" d="M-23.5 23C-9 32.5 9 32.5 23.5 23" />
          <path className="g-stripe" d="M-18.4 19.8L-21 31.4M-5.4 23.8L-6.4 35.4M7.8 23.4L10 34.8" />
        </g>
      ),
      cape: <path className="g-star" d={STAR} transform={side ? 'translate(-25 34.5) rotate(-14) scale(.94)' : 'translate(0 33.4)'} />,
      winter: side ? (
        <g className="g-muffler">
          <g className="g-tail">
            <path className="g-knit" d="M-8 26L5 23L12 49L-1.5 52.5Z" />
            <path className="g-stripe" d="M-5.4 34.8L7 31.5M-3.2 43L9.2 39.7" />
            <path className="g-fringe" d="M.3 53L1.2 57M4.8 51.8L5.9 55.8M9.3 50.6L10.5 54.4" />
          </g>
          <path className="g-wrap" d="M-31 25.5C-22 31.5-4 27.5 7 13" />
          <path className="g-stripe" d="M-25.5 21L-28 34.5M-14.5 21.5L-12 34.5M-3 16.5L3.4 28.2" />
        </g>
      ) : (
        <g className="g-muffler">
          <g className="g-tail">
            <path className="g-knit" d="M-14 30L-3 32.5L-7.5 51L-19 48.2Z" />
            <path className="g-stripe" d="M-16.5 39.5L-5 42.3" />
            <path className="g-fringe" d="M-17 49.5L-18 53.3M-13 50.5L-14 54.3M-9 51.5L-10 55.3" />
            <path className="g-knit" d="M1 31L14 28.5L19.5 57L6 59.6Z" />
            <path className="g-stripe" d="M3.3 41L16.3 38.5M5 50L18 47.5" />
            <path className="g-fringe" d="M8 60.5L8.7 64.5M12.6 59.7L13.4 63.7M17.2 58.8L18.1 62.6" />
          </g>
          <path className="g-wrap" d="M-24 22.5C-9 32.5 9 32.5 24 22.5" />
          <path className="g-stripe" d="M-19 18.5L-21.5 32M-6 22.8L-7 36.6M7.5 22.6L9.5 36.4M19.5 18.2L22.5 31.2" />
        </g>
      ),
    },
    <circle className="b-tag" cx={side ? -26 : 0} cy={side ? 35.5 : 34} r="5" />,
  )

/* ---------- body ---------- */

/** Behind him while he sits and looks at us. */
export const Behind = ({ id }: Wears) =>
  pick(id, {
    pack: <rect className="g-pack" x="-39" y="23" width="78" height="52" rx="20" />,
    cape: (
      <g className="g-cape">
        <path className="g-cloth" d="M-18 20C-40 34-52 64-55 88C-47 93-35 89-28 93C-19 89-9 93 0 91C9 93 19 89 28 93C35 89 47 93 55 88C52 64 40 34 18 20Z" />
        <path className="g-crease" d="M-33 46C-40 60-43 74-44 87M33 46C40 60 43 74 44 87" />
      </g>
    ),
  })

/** On his body, under his head: what one sees from the front. */
export const OnBody = ({ id, side = false }: Wears & { side?: boolean }) =>
  pick(id, {
    jumper: side ? (
      <path className="g-stripes" d="M-22 23.9A32 36 0 0 1-15 18.2Q-11 50-15 81.8A32 36 0 0 1-22 76.1Q-18 50-22 23.9ZM-7 14.9A32 36 0 0 1 0 14Q4 50 0 86A32 36 0 0 1-7 85.1Q-3 50-7 14.9ZM8 15.1A32 36 0 0 1 15 18.2Q19 50 15 81.8A32 36 0 0 1 8 84.9Q12 50 8 15.1ZM22 23.9A32 36 0 0 1 28 32.6Q31 50 28 67.4A32 36 0 0 1 22 76.1Q26 50 22 23.9Z" />
    ) : (
      <path className="g-stripes" d="M-29.5 36Q0 44 29.5 36A32 36 0 0 1 31.4 43Q0 51-31.4 43A32 36 0 0 1-29.5 36ZM-32 50Q0 58.4 32 50A32 36 0 0 1 31.4 57Q0 65.4-31.4 57A32 36 0 0 1-32 50ZM-29.5 64Q0 72.4 29.5 64A32 36 0 0 1 26 71Q0 79-26 71A32 36 0 0 1-29.5 64Z" />
    ),
    pack: side ? null : (
      <g className="g-straps">
        <path d="M-17 22C-23 34-24 48-19 64M17 22C23 34 24 48 19 64" />
        <path className="g-clip" d="M-23.6 46.5L-19.4 46.5M23.6 46.5L19.4 46.5" />
      </g>
    ),
    cape: side ? null : <path className="g-cord" d="M-21 24C-8 32 8 32 21 24" />,
  })

/** On his back while he stands on four legs. */
export const OnBack = ({ id }: Wears) =>
  pick(id, {
    pack: (
      <g className="g-pack-side">
        <path className="g-strap" d="M7 14C0 30 0 52 8 67" />
        <rect className="g-pack" x="3" y="-13" width="40" height="36" rx="13" />
        <path className="g-flap" d="M3-1C3-9 8-13 15-13H31C38-13 43-9 43-1C43 5 36 6 23 6C10 6 3 5 3-1Z" />
        <rect className="g-pocket" x="11" y="9" width="24" height="11" rx="5" />
        <circle className="g-buckle" cx="23" cy="5.4" r="2.6" />
      </g>
    ),
    cape: (
      <g className="g-cape g-cape-side">
        <path className="g-cloth" d="M-15 24C-9 13 4 11 17 14C35 18 50 10 62 5C70 1.8 78 2 85 5.4C80 14 84.6 21 81.6 29C79.4 35 83 41 79 47.6C68 42 58 46 47 49.4C31 54.4 13 50 2 43C-6 38-12 32-15 24Z" />
        <path className="g-crease" d="M7 21C27 27 48 21 74 12.6M4 30C24 38 48 34.6 74 27.4M12 40.6C30 46 50 42 70 38" />
      </g>
    ),
  })

/* ---------- paws ---------- */

export const Boot = () => (
  <>
    <g className="g-shaft">
      <path className="g-rubber" d="M-8.4 8.6C-8.4 6.6 8.4 6.6 8.4 8.6L9 27H-9Z" />
      <path className="g-cuff-b" d="M-8.2 10.2C-4 12.2 4 12.2 8.2 10.2" />
    </g>
    <ellipse className="g-rubber" cy="26" rx="13" ry="8" />
    <path className="g-sole" d="M-12 28.6C-9 34.6 9 34.6 12 28.6" />
  </>
)

/* ---------- in the wardrobe ---------- */

/** Each thing by itself, as it hangs on the rail: the box around it, and what is in there. */
const ALONE: Record<Gift, [box: string, thing: ReactNode]> = {
  bow: ['-22 22 44 21', <OnNeck id="bow" />],
  bandana: ['-24 22 48 31', <OnNeck id="bandana" />],
  shades: ['-29 -16 58 17', <OnEyes id="shades" />],
  glasses: ['-31 -18 62 21', <OnEyes id="glasses" />],
  scarf: ['-26 17 52 46', <OnNeck id="scarf" />],
  beanie: ['-29 -50 58 34', <OnHead id="beanie" />],
  headphones: ['-46 -40 92 52', <OnHead id="headphones" />],
  boots: [
    '-29 5 58 31',
    <>
      <g transform="translate(-14.5 0)">
        <Boot />
      </g>
      <g transform="translate(14.5 0)">
        <Boot />
      </g>
    </>,
  ],
  flower: ['-30 -39 60 24', <OnHead id="flower" />],
  pack: ['1 -15 44 40', <OnBack id="pack" />],
  frog: ['-34 -51 68 40', <OnHead id="frog" />],
  jumper: [
    '-46 16 92 70',
    <g className="g-knitted">
      <path d="M-15 18C-7 25 7 25 15 18L30 23L45 57L31 63L25 48V84H-25V48L-31 63L-45 57L-30 23Z" />
      <path className="g-knit-rows" d="M-25 45H25M-25 58H25M-25 71H25" />
    </g>,
  ],
  cap: [
    '-38 -48 76 37',
    <>
      <BehindHead id="cap" />
      <OnHead id="cap" />
    </>,
  ],
  crown: ['-28 -55 56 29', <OnHead id="crown" />],
  cape: [
    '-57 18 114 77',
    <>
      <Behind id="cape" />
      <OnNeck id="cape" />
    </>,
  ],
}

export const Alone = ({ id }: { id: Gift }) => (
  <svg className="alone" viewBox={ALONE[id][0]} preserveAspectRatio="xMidYMin meet">
    {ALONE[id][1]}
  </svg>
)
