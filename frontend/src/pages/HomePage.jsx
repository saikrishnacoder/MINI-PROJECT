/**
 * Landing page. Intentionally empty until the workspace feature lands.
 *
 * @returns {import('react').ReactElement}
 */
export default function HomePage() {
  return (
    <main className="shell">
      <header className="masthead">
        <span className="brand">Tenor</span>
        <span className="phase">Skeleton</span>
      </header>

      <section className="intro">
        <p className="eyebrow">Requirements governance</p>
        <h1>Tenor</h1>
        <p className="lede">
          Requirements, baselines and change impact — audited, versioned and traceable.
        </p>
        <p className="note">
          The workspace is empty. Intake, audit and baseline modules arrive in the next phase.
        </p>
      </section>
    </main>
  )
}
