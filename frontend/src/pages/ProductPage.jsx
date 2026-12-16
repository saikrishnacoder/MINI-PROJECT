import { useState } from 'react'

import HomepageMap from '../components/HomepageMap.jsx'
import ProductExperience from '../components/ProductExperience.jsx'
import '../styles/welcome.css'

const traceabilityGuide = {
  heading: 'How change tracing works',
  steps: [
    [
      'Connect requirements to software',
      'Link each requirement to the components that implement it and the tests that verify it. Those links give your team a path to follow when scope changes.',
    ],
    [
      'Record the approved baseline',
      'Seal the reviewed requirements to record a short fingerprint of the approved scope. Compare proposed wording with that baseline to see whether the requirement changed.',
    ],
    [
      'Review what the change reaches',
      'Follow the links from the changed requirement to identify components and tests to review. Try a shorter waitlist hold in the demo to see which test needs a new cutoff.',
    ],
  ],
}

export default function ProductPage() {
  const [signedIn, setSignedIn] = useState(false)
  return (
    <ProductExperience
      accountSignedIn={signedIn}
      preferListOnPhone
      heading="Trace changes."
      description="Connect software requirements to components and tests, then see what a proposed change puts in scope."
      guide={traceabilityGuide}
    >
      <div className="studio studio-wrap experience-account">
        <HomepageMap onAccountStatus={setSignedIn} />
      </div>
    </ProductExperience>
  )
}
