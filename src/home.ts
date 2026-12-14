import './classic'

const root = document.documentElement

/** Returns to the plain page if the 3D campus cannot start or stops working. */
function showClassic(reason?: unknown) {
  if (reason) console.warn('Showing the Classic View instead of the 3D campus.', reason)
  root.classList.remove('campus', 'campus-ready', 'campus-free')
  document.body.style.cursor = ''
  scrollTo(0, 0)
}

if (root.classList.contains('campus')) {
  import('./campus/main').then(({ startCampus }) => startCampus(showClassic)).catch(showClassic)
}
