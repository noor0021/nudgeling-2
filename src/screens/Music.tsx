import { useState } from 'react'
import { arrows, Button, Page, Stage } from '../ui/kit.tsx'
import { TRACKS, play, stop, usePlaying, type TrackId } from '../ui/music.ts'
import { Spotify } from './Spotify.tsx'
import { openCare } from './Care.tsx'

export function Music() {
  const playing = usePlaying()
  const [chosen, choose] = useState<TrackId>(playing ?? 'morning')
  const [spotify, setSpotify] = useState(false)
  const track = TRACKS.find((t) => t.id === chosen)!
  const on = playing === chosen
  const pick = (id: TrackId) => {
    choose(id)
    // Already listening: then a tap changes the music. Otherwise it only chooses.
    if (playing && playing !== id) play(id)
  }
  return (
    <Page scene="music" title="Feeling down?" name="Music" sub="Here’s some music. Biscuit will jam too." biscuit={{ mood: playing ? 'jam' : 'happy' }}>
      <Stage />
      <Button onClick={() => (on ? stop() : play(chosen))}>{on ? `Pause ${track.name}` : `Play ${track.name}`}</Button>
      <h2 className="label playlist">App playlist</h2>
      <div className="tracks" role="radiogroup" aria-label="App playlist">
        {TRACKS.map((t, i) => (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={chosen === t.id}
            tabIndex={chosen === t.id ? 0 : -1}
            className="track card pressable"
            onClick={() => pick(t.id)}
            onKeyDown={(e) => arrows(e, i, TRACKS.length, (n) => pick(TRACKS[n].id))}
          >
            <b>{t.name}</b>
            {playing === t.id && <Bars />}
            <span className="note">{t.kind}</span>
          </button>
        ))}
      </div>
      <Button look="line" onClick={() => setSpotify(true)}>
        Connect Spotify
      </Button>
      <p className="note center trust">
        Still heavy?{' '}
        <button type="button" className="inline" onClick={() => openCare()}>
          Tell someone you trust.
        </button>
      </p>
      {spotify && <Spotify onClose={() => setSpotify(false)} />}
    </Page>
  )
}

const Bars = () => (
  <span className="bars" aria-label="Playing">
    <i />
    <i />
    <i />
  </span>
)
