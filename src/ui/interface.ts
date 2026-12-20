import { defaultLight, type Light } from '../render/light'
import { labels, modes } from '../render/modes'
import { orb } from './orbs'

export const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T

export function setup(light: Light, select: (index: number) => void, reset: () => void) {
  const nav = el('modes')
  const dialog = el<HTMLDialogElement>('about')
  const studio = el<HTMLFormElement>('studio')
  const full = el('full')
  function choose(index: number) {
    if (nav.hidden) return
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(index === i)))
    studio.hidden = index !== modes.studio
    select(index)
  }
  const buttons = labels.map((name, i) => {
    const button = document.createElement('button')
    const title = name === 'Sculpture' ? 'Digital Sculpture' : name
    button.title = `${i + 1} · ${title}`
    button.setAttribute('aria-label', title)
    button.setAttribute('aria-pressed', String(i === 0))
    button.innerHTML = orb(i) + `<span>${name}</span>`
    button.onclick = () => choose(i)
    nav.append(button)
    return button
  })
  function restore() {
    Object.assign(light, defaultLight)
    studio.reset()
    reset()
  }
  el('reset').onclick = restore
  studio.oninput = () => {
    light.angle = el<HTMLInputElement>('angle').valueAsNumber
    light.power = el<HTMLInputElement>('power').valueAsNumber
    light.color = el<HTMLInputElement>('color').value
  }
  el('info').onclick = () => dialog.showModal()
  el('close').onclick = () => dialog.close()
  dialog.onclick = (e) => {
    if (e.target !== dialog) return
    const box = dialog.getBoundingClientRect()
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)
      dialog.close()
  }
  full.hidden = !document.fullscreenEnabled
  full.onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      full.hidden = true
    }
  }
  document.addEventListener('fullscreenchange', () => {
    const on = !!document.fullscreenElement
    full.title = on ? 'Exit fullscreen' : 'Enter fullscreen'
    full.setAttribute('aria-label', full.title)
    full.classList.toggle('active', on)
  })
  window.addEventListener('keydown', (e) => {
    if (dialog.open || e.altKey || e.ctrlKey || e.metaKey || e.target instanceof HTMLInputElement) return
    if (e.key === 'Escape') el('skip').click()
    if (!document.documentElement.hasAttribute('data-ready')) return
    if (/^[1-6]$/.test(e.key)) choose(Number(e.key) - 1)
    if (e.key.toLowerCase() === 'r') restore()
  })
}
