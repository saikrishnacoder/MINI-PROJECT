try {
  const role = window.localStorage.getItem('tenor.demo-role.v1')
  if (['founder', 'analyst', 'developer', 'approver', 'all'].includes(role)) {
    document.documentElement.dataset.demoRoleSaved = 'true'
  }
} catch {
  // Keep the server-rendered role chooser available when storage is blocked.
}
