import { useState } from 'react'

import HomepageMap from '../components/HomepageMap.jsx'
import ProductExperience from '../components/ProductExperience.jsx'
import '../styles/welcome.css'

export default function ProductPage() {
  const [signedIn, setSignedIn] = useState(false)
  return (
    <ProductExperience accountSignedIn={signedIn}>
      <div className="studio studio-wrap experience-account">
        <HomepageMap onAccountStatus={setSignedIn} />
      </div>
    </ProductExperience>
  )
}
