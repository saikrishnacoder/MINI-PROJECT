// FastAPI minimum_role="editor" includes approvers but excludes developers.
// Explicit editor/owner operations (e.g. requirements) have separate policies.
export function hasEditorLevel(role) {
  return ['editor', 'approver', 'owner'].includes(role)
}
