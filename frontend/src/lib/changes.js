export const changeCode = (number) => `CR-${String(number).padStart(3, '0')}`

export const changeStatus = {
  draft: ['Draft', 'draft'],
  analyzed: ['Analyzed', 'suggested'],
  approved: ['Approved', 'approved'],
  applied: ['Applied', 'approved'],
  rejected: ['Rejected', 'danger'],
}
