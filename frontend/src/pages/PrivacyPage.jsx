import { ArrowRight, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'

import SiteFrame from '../components/SiteFrame.jsx'
import '../styles/welcome.css'
import '../styles/privacy.css'

export default function PrivacyPage() {
  return (
    <SiteFrame className="studio privacy-shell">
      <main className="studio-wrap privacy-page" id="main-content" tabIndex={-1}>
        <header className="privacy-hero">
          <div>
            <h1>Privacy</h1>
            <p>
              Use a fictional example or remove personal, sensitive and confidential details before
              you draft a design.
            </p>
          </div>
          <div className="detail-dark-panel privacy-action">
            <ShieldCheck size={23} aria-hidden="true" />
            <h2>Control your account data</h2>
            <p>Review what you can download, clear from this device or remove from your account.</p>
            <a href="#your-data">
              See your data options <ArrowRight size={16} aria-hidden="true" />
            </a>
          </div>
        </header>
        <div className="privacy-reading-grid">
          <nav className="privacy-index" aria-labelledby="privacy-index-title">
            <h2 id="privacy-index-title">On this page</h2>
            <ul>
              <li>
                <a href="#drafts">While you write</a>
              </li>
              <li>
                <a href="#gemini">When you choose “Draft my design”</a>
              </li>
              <li>
                <a href="#accounts">Accounts and saved projects</a>
              </li>
              <li>
                <a href="#limits">Request limits</a>
              </li>
              <li>
                <a href="#logs">Service logs</a>
              </li>
              <li>
                <a href="#your-data">Data export and deletion</a>
              </li>
            </ul>
          </nav>
          <article className="privacy-topics">
            <section className="privacy-topic" aria-labelledby="drafts">
              <h2 id="drafts">While you write</h2>
              <p>
                Tenor keeps your project name, brief, review notes and draft design in this tab’s
                session storage. They survive a refresh. Creating a project clears the session
                draft. Closing the tab normally clears it too, but browsers can restore sessions.
              </p>
            </section>
            <section className="privacy-topic" aria-labelledby="gemini">
              <h2 id="gemini">When you choose “Draft my design”</h2>
              <p>
                Your project name and brief go to Tenor’s API on Vercel. It tries to mask email
                addresses, phone numbers and some credentials before sending the text to Google’s
                Gemini API. It can miss details. Gemini proposes users, workflow steps and success
                checks.
              </p>
              <p>
                The guest design endpoint does not save the brief or response in Tenor’s project
                database. Under{' '}
                <a href="https://ai.google.dev/gemini-api/terms#unpaid-services">
                  Google’s unpaid Gemini terms
                </a>
                , Google uses inputs and outputs to improve products and machine learning
                technology. Human reviewers may read and annotate both. The terms give no fixed
                deletion date for this use.
              </p>
              <p>
                Separately, Google’s{' '}
                <a href="https://ai.google.dev/gemini-api/docs/usage-policies">
                  abuse monitoring policy
                </a>{' '}
                says it retains prompts, context and responses for 55 days for safety and legal
                purposes.
              </p>
            </section>
            <section className="privacy-topic" aria-labelledby="accounts">
              <h2 id="accounts">Accounts and saved projects</h2>
              <p>
                Tenor stores your email address, verification time and password hash. Our email
                provider delivers verification and password reset codes. Tenor stores hashes of
                these codes, which expire after 15 minutes. If you enable two-step verification,
                Tenor stores an encrypted authenticator key and hashes of your unused recovery
                codes.
              </p>
              <p>
                To let you review and revoke sign-ins, Tenor records a device label and session
                start and expiry times. Signing out removes the session. Tenor clears expired
                sessions and email codes during sign-in.
              </p>
              <p>
                Your account history keeps the last 20 successful security events, including the
                action, time, device label and whether you used a recovery code. It excludes IP
                addresses and passwords. Our email provider delivers alerts for sign-ins from a
                device type missing from this history, recovery code use, password changes, history
                clearance and updates to two-step verification. You can clear previous events with
                your password and any enabled second factor. Tenor records that action and treats
                the next sign-in as unfamiliar.
              </p>
              <p>
                When you create a project, Tenor stores the name, brief and design in PostgreSQL on
                Supabase. Project members can access saved work according to their roles. Account
                and project records have no automatic expiry.
              </p>
            </section>
            <section className="privacy-topic" aria-labelledby="limits">
              <h2 id="limits">Request limits</h2>
              <p>
                Tenor limits sign-in and registration attempts, guest designs, invitation
                acceptance, prototype access and feedback, and map updates using a coded identifier
                based on your IP address. Project AI requests and outgoing invitations use separate
                coded identifiers based on your account ID. These limits use request times from the
                last minute. Cancelled invitations still count toward the hourly project limit. The
                database removes expired quota records during routine cleanup. If Upstash handles
                design limits, it receives a coded identifier and expires it automatically. Quota
                records contain no names, passwords or project text.
              </p>
            </section>
            <section className="privacy-topic" aria-labelledby="logs">
              <h2 id="logs">Service logs</h2>
              <p>
                A random request ID helps support find slow or failed requests. You can share the
                support ID shown with an error without sending your project text. Vercel processes
                request details such as IP address, time and route. If analytics are enabled, Tenor
                logs named events such as a trial view or project creation without including the
                brief in those events. Observed pilot sessions use a random run code to link
                milestones, without sending project or account identifiers in those events. Log
                retention depends on the hosting and logging settings.
              </p>
              <p>
                If a page fails, you can choose to send an error report. Tenor logs the page
                category, error type, app version and a random support ID. The report omits your
                session cookie, page address, project text and raw error message. Downloaded
                diagnostics stay on your device unless you share the file yourself.
              </p>
            </section>
            <section className="privacy-topic" aria-labelledby="your-data">
              <h2 id="your-data">Download or delete your data</h2>
              <p>
                Open <Link to="/account">Account and privacy</Link> to download a JSON copy of your
                profile, saved map, sign-in history, active device details, invitation dates and
                roles, current projects and personal contributions. Keep the file private. It can
                include sensitive project text.
              </p>
              <p>
                Clear browser data separately to remove local preferences and this tab’s drafts.
                Other tabs and downloaded copies may still contain data. Close other tabs on a
                shared device.
              </p>
              <p>
                Deleting your account ends every session and removes your sign-in credentials,
                profile, saved map, security history, memberships and invitations addressed to you.
                You must transfer each shared project you own to a verified teammate. Solo projects
                are archived without member access, and their invitations and guest preview links
                are revoked.
              </p>
              <p>
                Project content, including personal details you put in text, and a disabled account
                ID remain without automatic expiry to preserve project history. Deletion does not
                erase provider logs, backups, downloaded files or information already sent to
                Google. Contact your Tenor administrator privately for project-specific removal
                requests. Never send your password. For Google’s data practices and request options,
                see <a href="https://policies.google.com/privacy">Google’s privacy policy</a>.
              </p>
            </section>
          </article>
        </div>
      </main>
    </SiteFrame>
  )
}
