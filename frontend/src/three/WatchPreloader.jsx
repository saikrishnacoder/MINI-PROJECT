/**
 * Branded load: a gear turning under a meridian sweep, with the real percentage
 * of scene work completed. It stays up until the stage reports a painted frame.
 *
 * @param {{percent: number, done: boolean, failed?: boolean}} props
 * @returns {import('react').ReactElement}
 */
export default function WatchPreloader({ percent, done, failed = false }) {
  const teeth = Array.from({ length: 16 }, (_, index) => index * 22.5)

  return (
    <div
      className="watch-preloader"
      data-hidden={done}
      role="status"
      aria-busy={!done}
      aria-label={
        failed ? 'The 3D study could not load' : done ? 'Watch ready' : 'Loading the watch'
      }
    >
      <div className="watch-preloader__mark" aria-hidden="true">
        <svg viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="55" className="watch-preloader__ring" />
          <g className="watch-preloader__gear">
            {teeth.map((angle) => (
              <rect
                key={angle}
                x="58.3"
                y="1.5"
                width="3.4"
                height="10"
                transform={`rotate(${angle} 60 60)`}
              />
            ))}
            <circle cx="60" cy="60" r="35" className="watch-preloader__body" />
            <circle cx="60" cy="60" r="12" className="watch-preloader__hub" />
          </g>
          <g className="watch-preloader__sweep">
            <line x1="60" y1="60" x2="60" y2="8" />
          </g>
          <circle cx="60" cy="60" r="2.6" className="watch-preloader__pin" />
        </svg>
      </div>

      <p className="watch-preloader__wordmark">Hora</p>
      <p className="watch-preloader__model">Meridian 38</p>

      <div className="watch-preloader__meter" aria-hidden="true">
        <span style={{ width: `${percent}%` }} />
      </div>
      <p className="watch-preloader__percent" aria-hidden="true">
        {String(percent).padStart(3, '0')}
        <span>%</span>
      </p>
    </div>
  )
}
