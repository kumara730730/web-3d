import { el, setup } from './ui/interface'
import { defaultLight } from './render/light'
import type { mount } from './render/stage'

const root = document.documentElement
type Stage = Awaited<ReturnType<typeof mount>>
const canvas = el<HTMLCanvasElement>('stage')
const light = { ...defaultLight }
const controller = new AbortController()
let stage: Stage
let skipped = false

setup(
  light,
  (i) => stage?.setMode(i),
  () => stage?.reset(),
)
el('skip').onclick = () => {
  skipped = true
  stage?.skip()
  el('skip').textContent = 'Loading…'
}

function ready() {
  clearTimeout(timeout)
  root.setAttribute('data-ready', '')
  el('intro').hidden = true
  el('modes').removeAttribute('inert')
}

function fallback(error: unknown) {
  if (controller.signal.aborted) return
  console.warn('Using photographic fallback.', error)
  controller.abort()
  for (const id of ['modes', 'hint', 'stage', 'studio', 'reset', 'keys']) el(id).hidden = true
  root.classList.add('fallback')
  const notice = el('notice')
  const still = el('still')
  const image = new Image()
  image.alt = 'Photographic portrait'
  image.onerror = () => {
    notice.textContent = 'The portrait could not load. Check your connection and reload.'
  }
  image.src = `${import.meta.env.BASE_URL}portrait/compact.webp`
  still.append(image)
  still.hidden = false
  notice.textContent = 'Still portrait · Interactive view unavailable'
  notice.hidden = false
  ready()
}

el('modes').setAttribute('inert', '')
const timeout = window.setTimeout(() => fallback(Error('Loading timed out')), 14000)
import('./render/stage')
  .then(async ({ mount }) => {
    if (controller.signal.aborted) return
    stage = await mount(canvas, light, controller, fallback, ready)
    if (skipped) stage?.skip()
  })
  .catch(fallback)
window.addEventListener('pagehide', (e) => {
  if (!e.persisted) controller.abort()
})
