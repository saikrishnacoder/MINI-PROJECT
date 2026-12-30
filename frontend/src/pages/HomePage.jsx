import { lazy, Suspense, useState } from 'react'

import AmbientBackground from '../components/AmbientBackground.jsx'
import HomeBento from '../components/HomeBento.jsx'
import HomeHeader from '../components/HomeHeader.jsx'
import HomeStory from '../components/HomeStory.jsx'
import TraceHero from '../components/TraceHero.jsx'
import '../styles/product-experience.css'
import '../styles/home.css'

const HomeOverview = lazy(() =>
  import('../components/HomeSections.jsx').then((module) => ({ default: module.HomeOverview })),
)
const HomeLowerSections = lazy(() => import('../components/HomeSections.jsx'))
const HomeFooter = lazy(() =>
  import('../components/HomeSections.jsx').then((module) => ({ default: module.HomeFooter })),
)

export default function HomePage() {
  const [shortened, setShortened] = useState(false)
  return (
    <div className="home-experience product-experience" data-home="true">
      <AmbientBackground />
      <HomeHeader />
      <main id="main-content" tabIndex={-1}>
        <TraceHero changed={shortened} />
        <Suspense fallback={null}>
          <HomeOverview />
        </Suspense>
        <HomeStory />
        <HomeBento shortened={shortened} setShortened={setShortened} />
        <Suspense fallback={null}>
          <HomeLowerSections />
        </Suspense>
      </main>
      <Suspense fallback={null}>
        <HomeFooter />
      </Suspense>
    </div>
  )
}
