// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { fingerprintRequirements, traceSampleImpact } from './sampleImpact.js'
import { sampleWorkflows } from './sampleWorkflows.js'

describe('sample impact', () => {
  it('visits each downstream node once at its shortest depth', () => {
    const waitlist = sampleWorkflows.find(({ slug }) => slug === 'appointment-waitlist')
    const links = [
      ...waitlist.links,
      { from: 'store', to: 'portal' },
      { from: 'hold', to: 'missing' },
    ]
    const result = traceSampleImpact(waitlist.nodes, links, 'hold')
    expect([...result.depth]).toEqual([
      ['hold', 0],
      ['portal', 1],
      ['waitlist', 2],
      ['store', 3],
      ['expiry', 3],
      ['single', 4],
    ])
    expect(result).toMatchObject({ components: 3, tests: 2 })
    expect(traceSampleImpact(waitlist.nodes, links, 'single')).toMatchObject({
      components: 0,
      tests: 1,
    })
    expect(traceSampleImpact(waitlist.nodes, links, 'missing').depth.size).toBe(0)
  })

  it('produces the same SHA-256 fingerprint for reordered scope and changes it when wording changes', async () => {
    const requirements = sampleWorkflows[0].nodes.filter(({ kind }) => kind === 'requirement')
    const original = await fingerprintRequirements(requirements)
    expect(original).toMatch(/^[0-9a-f]{64}$/)
    expect(await fingerprintRequirements([...requirements].reverse())).toBe(original)
    expect(
      await fingerprintRequirements(
        requirements.map((item, i) =>
          i
            ? item
            : {
                ...item,
                detail: item.proposed,
              },
        ),
      ),
    ).not.toBe(original)
  })
})
