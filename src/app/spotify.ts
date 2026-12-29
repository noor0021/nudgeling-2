const KINDS = ['playlist', 'album', 'track', 'artist', 'episode', 'show']

/** Only real Spotify links become a player. Everything else is turned down with a hint. */
export function spotifyPlayer(link: string): string | null {
  const uri = /^spotify:([a-z]+):([A-Za-z0-9]{10,40})$/.exec(link.trim())
  if (uri && KINDS.includes(uri[1])) return `https://open.spotify.com/embed/${uri[1]}/${uri[2]}`
  try {
    const u = new URL(link.trim())
    const m = /^\/(?:intl-[a-z-]+\/)?([a-z]+)\/([A-Za-z0-9]{10,40})\/?$/.exec(u.pathname)
    return u.hostname === 'open.spotify.com' && m && KINDS.includes(m[1]) ? `https://open.spotify.com/embed/${m[1]}/${m[2]}` : null
  } catch {
    return null
  }
}
