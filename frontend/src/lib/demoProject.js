import { traceSampleImpact } from './sampleImpact.js'
import { sampleWorkflows, waitlistRehearsal } from './sampleWorkflows.js'

export const demoProjectPath = '/demo'
export const proposedDemoPath = `${demoProjectPath}?hold=${waitlistRehearsal.proposedMinutes}`

const workflow = sampleWorkflows.find(({ slug }) => slug === waitlistRehearsal.workflowSlug)
const requirementKeys = { join: 'REQ-001', offer: 'REQ-002', hold: 'REQ-003' }
const requirements = workflow.nodes
  .filter(({ kind }) => kind === 'requirement')
  .map((node) => ({ ...node, key: requirementKeys[node.id], version: 1 }))
  .sort((a, b) => a.key.localeCompare(b.key))
const changedRequirement = requirements.find(({ id }) => id === waitlistRehearsal.requirementId)
const impact = traceSampleImpact(workflow.nodes, workflow.links, changedRequirement.id)
const affected = workflow.nodes.filter(({ id }) => impact.depth.has(id))

export const demoProject = {
  workflow,
  requirements,
  changedRequirement,
  impact,
  approvedImpact: traceSampleImpact(workflow.nodes, [], changedRequirement.id),
  components: affected.filter(({ kind }) => kind === 'component'),
  tests: affected.filter(({ kind }) => kind === 'test'),
  baseline: { id: 'BL-01', title: 'First release scope' },
  nextBaseline: 'BL-02',
  change: { id: 'CHG-01', title: `Hold a slot for ${waitlistRehearsal.proposedMinutes} minutes` },
}
