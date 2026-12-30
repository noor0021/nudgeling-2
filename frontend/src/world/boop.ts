import { EASE, still } from '../ui/motion.ts'

/** The letters of the name jump where his head hits them, and the push runs out to both ends. */
export function boop(name: HTMLElement | null) {
  if (!name || still()) return
  const letters = [...name.querySelectorAll('span')]
  const middle = (letters.length - 1) / 2
  letters.forEach((s, i) => {
    const off = i - middle
    const near = 1 - Math.abs(off) / (middle + 1)
    s.animate(
      [
        { transform: 'none', easing: 'cubic-bezier(.2, .7, .3, 1)' },
        { transform: `translateY(${-0.12 - near * 0.36}em) rotate(${off * 3.2}deg)`, offset: 0.2, easing: EASE.bouncy },
        { transform: 'none' },
      ],
      { duration: 950, delay: Math.abs(off) * 24 },
    )
  })
}
