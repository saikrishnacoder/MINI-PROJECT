import WatchStage from '../three/WatchStage.jsx'
import '../styles/watch.css'

/**
 * Full-bleed macro hero. No application chrome: this is the first three seconds
 * of the site, not a section of the workspace.
 *
 * @returns {import('react').ReactElement}
 */
export default function WatchPage() {
  return (
    <main className="watch-page" id="main-content" tabIndex={-1}>
      <section className="watch-hero" aria-label="Meridian 38 macro study">
        <WatchStage />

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

        <p className="watch-hero__hint">Hover the crown to pull focus.</p>
      </section>

      <footer className="watch-footer">
        <span>Hora Horlogerie</span>
        <span>Rendered live in the browser</span>
      </footer>
    </main>
  )
}
