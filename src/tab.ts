const KEY = 'beaver-game-tab'
const me = `${Date.now()}-${Math.random()}`
let lost = false

/** From now on this tab plays, and every other tab of this browser stops. Call this before loading the village. */
export function claimTab(): void {
  try {
    localStorage.setItem(KEY, me)
  } catch {
    // Without storage, tabs cannot overwrite each other here either.
  }
}

/** Whether this tab may still save. An old tab must never write its old village over a newer one. */
export function mayPlay(): boolean {
  if (lost) return false
  try {
    const owner = localStorage.getItem(KEY)
    // Cleared storage has no owner: then nobody else is playing.
    lost = owner !== null && owner !== me
  } catch {
    return true
  }
  return !lost
}

/** Covers a tab that was left behind. */
export function showElsewhere(): void {
  if (document.querySelector('.elsewhere')) return
  const cover = document.createElement('div')
  cover.className = 'elsewhere'
  cover.innerHTML = '<div class="card"><div><h3>Your village is open in another tab</h3><p>This tab is paused, so your progress stays safe.</p></div><button class="btn go">Play here</button></div>'
  // Starting afresh loads the newest village.
  cover.querySelector('button')!.addEventListener('click', () => location.reload())
  document.body.append(cover)
}
