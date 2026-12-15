export const demoProjectPath = '/demo'

export const demoProject = {
  title: 'Cancellation and waitlist manager',
  requirements: [
    {
      id: 'REQ-01',
      version: 1,
      title: 'Join the waitlist',
      statement: 'Customers can join the waitlist with a service and preferred time.',
    },
    {
      id: 'REQ-02',
      version: 1,
      title: 'Offer an open slot',
      statement: 'Staff can offer a canceled slot to the next matching customer.',
    },
    {
      id: 'REQ-03',
      version: 1,
      title: 'Confirm an offered slot',
      statement: 'Customers have 30 minutes to confirm before the slot is released.',
    },
  ],
  baseline: { id: 'BL-01', title: 'First release scope' },
  change: {
    id: 'CHG-01',
    requirementId: 'REQ-03',
    title: 'Hold a slot for 15 minutes',
    proposed: 'Customers have 15 minutes to confirm before the slot is released.',
    component: {
      title: 'Waitlist service',
      review: 'Update the offer expiration rule that returns unclaimed slots to availability.',
    },
    test: {
      title: 'Release expired offer',
      review: 'Verify the slot is held before 15 minutes and becomes available at expiry.',
    },
  },
}
