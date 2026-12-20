import { Spring } from './spring'

export class Input {
  x = new Spring()
  y = new Spring()
  lightX = new Spring()
  lightY = new Spring()
  influence = new Spring()
  pointer = { x: 0, y: 0 }
  private last = -Infinity
  private touch = false

  constructor(canvas: HTMLCanvasElement, signal: AbortSignal) {
    const track = (e: PointerEvent) => {
      if (!e.isPrimary) return
      this.touch = e.pointerType !== 'mouse'
      this.last = performance.now()
      // A captured drag can continue outside the viewport.
      const x = Math.max(-1, Math.min(1, (e.clientX / innerWidth) * 2 - 1)),
        y = Math.max(-1, Math.min(1, 1 - (e.clientY / innerHeight) * 2))
      this.pointer = { x, y }
      this.lightX.target = this.x.target = x
      this.lightY.target = this.y.target = y
      this.influence.target = 1
    }
    canvas.addEventListener(
      'pointerdown',
      (e) => {
        if (e.isPrimary) canvas.setPointerCapture(e.pointerId)
        track(e)
      },
      { signal },
    )
    canvas.addEventListener('pointermove', track, { signal })
    canvas.addEventListener(
      'pointerup',
      (e) => {
        if (e.pointerType !== 'mouse') this.reset()
      },
      { signal },
    )
    for (const event of ['pointercancel', 'pointerleave'])
      canvas.addEventListener(event, this.reset, { signal })
    window.addEventListener('blur', this.reset, { signal })
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.target instanceof HTMLInputElement || document.querySelector('dialog[open]')) return
        if (e.key === 'Escape') this.reset()
        if (!['ArrowUp', 'ArrowDown', 'ArrowRight', 'ArrowLeft'].includes(e.key)) return
        this.last = performance.now()
        this.touch = false
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
          this.x.target = e.key === 'ArrowLeft' ? -0.85 : 0.85
        else this.y.target = e.key === 'ArrowUp' ? 0.85 : -0.85
        this.lightX.target = this.x.target
        this.lightY.target = this.y.target
      },
      { signal },
    )
  }
  reset = () => {
    this.x.target = this.y.target = this.lightX.target = this.lightY.target = 0
    this.influence.target = 0
    this.touch = false
    this.last = -Infinity
  }
  step(time: number, dt: number, reduced: boolean) {
    if (!this.touch && time - this.last > 2100) this.reset()
    this.x.step(dt, 10, reduced)
    this.y.step(dt, 10, reduced)
    this.lightX.step(dt, 16, reduced)
    this.lightY.step(dt, 16, reduced)
    this.influence.step(dt, this.influence.target ? 18 : 6, reduced)
  }
}
