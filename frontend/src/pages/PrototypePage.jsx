import { Link, useSearchParams } from 'react-router-dom'
import useProject from '../hooks/useProject.js'
import ArchitectureRevisionPicker from '../components/ArchitectureRevisionPicker.jsx'
import PageHeader from '../components/PageHeader.jsx'
import useArchitecture from '../hooks/useArchitecture.js'
import { prototypeSetupSearch } from '../lib/prototypeSetup.js'
import '../styles/prototype.css'
import { PrototypeWorkspace } from '../components/PrototypeWorkspace.jsx'
import { CapturedPrototype } from '../components/CapturedPrototype.jsx'

export default function PrototypePage() {
  const project = useProject()
  const [params] = useSearchParams()
  const issueId = params.get('issue')
  const retestId = params.get('retest')
  const workspace = useArchitecture({ latestOnly: Boolean(retestId) })
  const { projectId, baseline, selected, revision, revisions, setup } = workspace
  return (
    <div className="section-stack">
      <PageHeader
        title="Prototype"
        description="Test an editable user flow and inspect the approved requirements linked to each screen."
      />
      {!retestId && <ArchitectureRevisionPicker workspace={workspace} />}
      {baseline && revisions.isSuccess && revisions.data.length === 0 && (
        <p>
          <Link
            to={`../architecture${setup ? prototypeSetupSearch({ baseline: baseline.id }) : `?baseline=${baseline.id}`}`}
          >
            Review and save architecture
          </Link>{' '}
          for this baseline to start a prototype.
        </p>
      )}
      {selected && revision.isPending && <p role="status">Loading reviewed architecture…</p>}
      {revision.isError && <p role="alert">{revision.error.message}</p>}
      {baseline && revision.data && issueId && (
        <CapturedPrototype
          projectId={projectId}
          issueId={issueId}
          requestedScreenId={params.get('screen')}
          baseline={baseline}
          revision={revision.data}
        />
      )}
      {baseline && revision.data && !issueId && (
        <PrototypeWorkspace
          key={`${revision.data.id}:${retestId ?? ''}`}
          projectId={projectId}
          baseline={baseline}
          baselines={workspace.baselines.data}
          revision={revision.data}
          canEdit={project.role !== 'viewer'}
          retestId={retestId}
          requestedScreen={params.get('screen')}
        />
      )}
    </div>
  )
}
