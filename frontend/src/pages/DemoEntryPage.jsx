import { ArrowUpRight } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import DemoRolePicker from '../components/DemoRolePicker.jsx'
import { TenorBrand } from '../components/TenorBrand.jsx'
import { useSessionEmail } from '../hooks/useSession.js'
import useViewRole from '../hooks/useViewRole.js'
import '../styles/demo-roles.css'

export default function DemoEntryPage() {
  const { role, selectRole } = useViewRole()
  const { search, hash } = useLocation()
  const email = useSessionEmail()

  return (
    <div className="role-shell">
      <header className="role-bar">
        <div className="role-wrap role-bar-inner">
          <TenorBrand />
          <div className="role-bar-actions">
            <Link to="/welcome">Product overview</Link>
            <Link to={email ? '/projects' : '/login'}>
              {email ? 'My projects' : 'Sign in'} <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>
      <main id="main-content" tabIndex={-1}>
        <DemoRolePicker onChoose={selectRole} search={role ? search : ''} hash={role ? hash : ''} />
      </main>
    </div>
  )
}
