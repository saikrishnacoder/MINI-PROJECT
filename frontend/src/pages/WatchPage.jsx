import { lazy, Suspense, useState } from 'react'

import WatchDial from '../three/WatchDial.jsx'
import '../styles/watch.css'

const WatchStage = lazy(() => import('../three/WatchStage.jsx'))

export default function WatchPage() {
  const [show3d, setShow3d] = useState(false)

  return (
    <main className="watch-page" id="main-content" tabIndex={-1}>
      <section className="watch-hero" aria-label="Meridian 38 macro study">
        <div className="watch-hero__stage" id="watch-study">
          {show3d ? (
            <Suspense fallback={<WatchDial message="Loading the 3D study…" />}>
              <WatchStage />
            </Suspense>
          ) : (
            <WatchDial />
          )}
        </div>

        <div className="watch-hero__top">
          <span className="watch-wordmark">Hora</span>
          <span className="watch-hero__edition">Meridian 38 — macro study</span>
        </div>

        <div className="watch-hero__copy">
          <p className="watch-hero__eyebrow">Calibre H-71 · hand-finished</p>
          <h1>
            The meridian is milled,
            <br />
            never printed.
          </h1>
          <p className="watch-hero__lede">
            The gold meridian at twelve is milled on a rose engine, then polished along the grain,
            so the highlight travels across the metal instead of sitting on it.
          </p>

          <dl className="watch-hero__specs">
            <div>
              <dt>Case</dt>
              <dd>38 mm</dd>
            </div>
            <div>
              <dt>Crystal</dt>
              <dd>Sapphire, ior 1.77</dd>
            </div>
            <div>
              <dt>Reserve</dt>
              <dd>72 h</dd>
            </div>
          </dl>
        </div>

        <div className="watch-hero__controls">
          <button
            type="button"
            className="watch-hero__toggle"
            aria-expanded={show3d}
            aria-controls="watch-study"
            onClick={() => setShow3d((open) => !open)}
          >
            {show3d ? 'Close 3D study' : 'Open 3D study'}
          </button>
          {show3d && <p className="watch-hero__hint">Hover the crown to pull focus.</p>}
        </div>
      </section>

      <footer className="watch-footer">
        <span>Hora Horlogerie</span>
      </footer>
    </main>
  )
}
