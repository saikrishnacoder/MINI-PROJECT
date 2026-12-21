import { useOutletContext } from 'react-router-dom'

/** ProjectLayout provides the authenticated project returned by FastAPI. */
export default function useProject() {
  return /** @type {ApiModels['ProjectDetail']} */ (useOutletContext())
}
