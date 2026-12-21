import { api, ApiError } from './client.js'

export async function createProject(input) {
  let project
  try {
    project = await api.post('/projects', input)
  } catch (error) {
    if (!(error instanceof ApiError) || error.status >= 400) throw error
  }
  // A lost response can follow a committed write. Never retry creation automatically.
  if (typeof project?.id !== 'string' || !/^[a-z0-9-]+$/i.test(project.id)) {
    throw new Error(
      'Could not confirm project creation. Check My projects before trying again. Your draft has been kept.',
    )
  }
  return project
}
