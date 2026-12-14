export default function WatchDial({ message }) {
  return (
    <div className="watch-stage__fallback">
      <svg viewBox="0 0 200 200" role="img" aria-label="Meridian 38 dial">
        <circle cx="100" cy="100" r="88" />
        <circle cx="100" cy="100" r="72" />
        <line x1="100" y1="100" x2="100" y2="24" className="fallback-meridian" />
        <line x1="100" y1="100" x2="48" y2="100" className="fallback-hand" />
        <line x1="100" y1="100" x2="100" y2="44" className="fallback-hand" />
        <circle cx="100" cy="100" r="4" className="fallback-hub" />
      </svg>
      {message && <p role="status">{message}</p>}
    </div>
  )
}
