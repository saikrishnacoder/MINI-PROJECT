export const fundingCategories = [
  { id: 'software', label: 'Software & AI' },
  { id: 'climate', label: 'Climate & agriculture' },
  { id: 'health', label: 'Health & accessibility' },
  { id: 'small-business', label: 'Local businesses' },
  { id: 'community', label: 'Education & community' },
]

const groups = {
  software: ['Developer tools', 'Team productivity', 'Workplace learning', 'Real estate tools'],
  climate: [
    'Agriculture',
    'Circular economy',
    'Energy operations',
    'Environmental monitoring',
    'Sustainability',
    'Waste management',
    'Water conservation',
  ],
  health: ['Accessibility', 'Health operations', 'Animal welfare'],
  'small-business': ['Small business', 'Food operations', 'Facilities', 'Urban logistics'],
  community: [
    'Civic operations',
    'Civic tools',
    'Community logistics',
    'Community services',
    'Education',
    'Transport operations',
    'Transport planning',
    'Workforce training',
  ],
}

const categoryIds = new Map(
  Object.entries(groups).flatMap(([id, categories]) => categories.map((name) => [name, id])),
)

export function fundingCategoryFor(category) {
  return fundingCategories.find(({ id }) => id === categoryIds.get(category))
}

export function fundingPath(categoryId = '', typeId = '') {
  const params = new URLSearchParams()
  if (categoryId) params.set('category', categoryId)
  if (typeId) params.set('type', typeId)
  return params.size ? '/funding?' + params.toString() : '/funding'
}
