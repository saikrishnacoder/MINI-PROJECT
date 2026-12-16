import ProductExperience from '../components/ProductExperience.jsx'
import WaitlistImpactPreview from '../components/WaitlistImpactPreview.jsx'

export default function HomePage() {
  return (
    <ProductExperience
      description="Shorten a waitlist hold and see which requirements, components, and tests need review."
      heroPreview={<WaitlistImpactPreview />}
    />
  )
}
