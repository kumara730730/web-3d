export const labels = [
  'Reality',
  'Sculpture',
  'Wireframe',
  'Particles',
  'Depth',
  'Light Studio',
] as const
export const modes = {
  reality: 0,
  sculpture: 1,
  wireframe: 2,
  particles: 3,
  depth: 4,
  studio: 5,
} as const

export class Blend {
  weights = [1, 0, 0, 0, 0, 0]
  private from = [...this.weights]
  private elapsed = 1
  private target = 0
  set(index: number) {
    this.from = [...this.weights]
    this.elapsed = 0
    this.target = index
  }
  update(dt: number, reduced: boolean) {
    this.elapsed = reduced ? 1 : Math.min(1, this.elapsed + dt / 0.8)
    const t = this.elapsed * this.elapsed * (3 - 2 * this.elapsed)
    for (let i = 0; i < this.weights.length; i++) {
      this.weights[i] = this.from[i] * (1 - t) + (i === this.target ? t : 0)
    }
  }
}
