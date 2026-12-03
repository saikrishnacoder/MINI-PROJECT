const VARIANTS = new Set(['draft', 'approved', 'suspect', 'suggested', 'danger'])

/**
 * Small bordered text label for a status.
 *
 * @param {object} props
 * @param {'draft'|'approved'|'suspect'|'suggested'|'danger'} [props.variant]
 * @param {import('react').ReactNode} props.children
 * @returns {import('react').ReactElement}
 */
export default function StatusLabel({ variant = 'draft', children }) {
  const resolved = VARIANTS.has(variant) ? variant : 'draft'
  return <span className={`status-label status-label--${resolved}`}>{children}</span>
}
