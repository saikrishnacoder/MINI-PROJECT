export const sampleRequirements = [
  {
    id: 'REQ-001',
    title: 'Search the catalogue',
    baseline:
      'The catalogue must return results quickly when a reader searches by title or author.',
    example:
      'The catalogue must return matching titles within 500 ms for searches by title or author.',
    component: 'Catalogue search',
    test: 'Search by author and verify response time',
  },
  {
    id: 'REQ-002',
    title: 'Reserve a book',
    baseline:
      'A reader must be able to reserve an available book. The hold must expire after 48 hours.',
    example:
      'A reader must be able to reserve an available book. The hold must expire after 24 hours.',
    component: 'Reservations service',
    test: 'Expire an uncollected hold at the configured time',
  },
  {
    id: 'REQ-003',
    title: 'Send a pickup reminder',
    baseline: 'The system must email a reminder to readers 12 hours before their hold expires.',
    example: 'The system must email a reminder to readers 6 hours before their hold expires.',
    component: 'Notification scheduler',
    test: 'Send a reminder at the configured time before expiry',
  },
]
