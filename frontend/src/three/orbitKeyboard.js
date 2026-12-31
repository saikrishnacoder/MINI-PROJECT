const step = Math.PI / 12

/** @param {KeyboardEvent} event
 * @param {import('three/addons/controls/OrbitControls.js').OrbitControls} controls */
export function orbitWithKeys(event, controls, reset = () => controls.reset()) {
  if (!controls.enabled || event.altKey || event.ctrlKey || event.metaKey) return false
  switch (event.key) {
    case 'ArrowLeft':
      controls.rotateLeft(step)
      break
    case 'ArrowRight':
      controls.rotateLeft(-step)
      break
    case 'ArrowUp':
      controls.rotateUp(step)
      break
    case 'ArrowDown':
      controls.rotateUp(-step)
      break
    case 'Home':
      reset()
      break
    default:
      return false
  }
  event.preventDefault()
  return true
}
