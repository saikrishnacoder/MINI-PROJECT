import { changeSetupSearch } from './changeSetup.js'

export function clientApproval(project) {
  if (project.role !== 'approver' || project.status !== 'active') return null

  const action = project.next_action
  if (action?.kind === 'seal_scope') {
    return {
      section: 'baselines',
      title: 'Baseline ready for approval',
      description: 'Review the proposed scope, then approve it or return it with comments.',
    }
  }
  if (action?.kind === 'review_change' && action.change_id) {
    return {
      section: 'impact',
      changeId: action.change_id,
      title: 'Change ready for approval',
      description: 'Review what would change and which components and tests are affected.',
    }
  }
  return null
}

export function nextStep(project, hasWorkflow) {
  const kind = project.next_action?.kind ?? 'prepare_scope'
  const change = project.next_action?.change_id
  const canWrite = ['owner', 'editor'].includes(project.role)
  const canApprove = ['owner', 'approver'].includes(project.role)
  const canDraftChange = canWrite || project.role === 'developer'
  const setup = changeSetupSearch()
  const steps = {
    prepare_scope: [
      canWrite ? 'Write your first requirement' : 'View requirements',
      `../requirements${setup}`,
      'Start with one action a user needs to complete. Give it a check your team can verify.',
    ],
    review_requirements: [
      canApprove ? 'Review requirements' : canWrite ? 'Refine requirements' : 'View requirements',
      `../requirements${setup}`,
      'Check the wording and acceptance criteria so the first scope can be approved.',
    ],
    resolve_clarification: [
      canWrite ? 'Resolve a blocking question' : 'View blocking clarifications',
      '../clarifications',
      'The scope needs an answer before it can be sealed.',
    ],
    review_audit: [
      'Review audit findings',
      '../audit',
      'Resolve the findings that block approval.',
    ],
    seal_scope: [
      canApprove ? 'Review and seal the first baseline' : 'View baseline readiness',
      `../baselines${setup}`,
      'Record the exact requirements that will be used to assess future changes.',
    ],
    review_architecture: [
      project.role === 'owner'
        ? 'Assign or check the project developer'
        : project.role === 'developer'
          ? 'Review architecture'
          : 'View architecture status',
      project.role === 'owner' ? '../team' : `../architecture${setup}`,
      'A project developer links the sealed requirements to components and planned tests.',
    ],
    draft_change: [
      canDraftChange ? 'Propose your first change' : 'View change requests',
      canDraftChange ? `../changes${changeSetupSearch({ new: '1' })}` : '../changes',
      'Pick one update to approved scope and check what it affects.',
    ],
    analyze_change: [
      canDraftChange ? 'Open the draft and analyze impact' : 'View the change proposal',
      `../changes?change=${change}`,
      'Use the reviewed links to find the components and tests that need attention.',
    ],
    review_change: [
      canApprove ? 'Review the analyzed change' : 'Read the impact report',
      `../impact?change=${change}`,
      'An owner or approver records the decision against this exact report.',
    ],
    share_change: [
      'Open the reviewed change summary',
      `../impact?change=${change}`,
      'Copy the recorded decision, affected components, and planned verification for your team.',
    ],
  }

  if (kind === 'prepare_scope' && hasWorkflow && canWrite) {
    return [
      'Draft requirements from your design',
      null,
      'Review the draft requirements and acceptance checks from your saved workflow.',
    ]
  }
  return steps[kind] ?? steps.prepare_scope
}

export function describeNextStep(project, hasWorkflow) {
  const [action, destination, description] = nextStep(project, hasWorkflow)
  const section = destination?.replace(/^\.\.\//, '').split(/[?#]/)[0] || 'requirements'
  return { action, description, section }
}
