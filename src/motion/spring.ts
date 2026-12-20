// Analytic critically damped spring. Stable even across missed display frames.
export class Spring {
  value = 0
  target = 0
  private speed = 0

  step(dt: number, frequency: number, instant = false) {
    if (instant) {
      this.value = this.target
      this.speed = 0
      return this.value
    }
    const d = this.value - this.target
    const v = this.speed + frequency * d
    const decay = Math.exp(-frequency * dt)
    this.value = this.target + (d + v * dt) * decay
    this.speed = (this.speed - frequency * v * dt) * decay
    return this.value
  }
}
