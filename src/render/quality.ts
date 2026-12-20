export class Quality {
  compact = navigator.hardwareConcurrency <= 4 || matchMedia('(pointer: coarse)').matches
  private frames = 0
  private elapsed = 0
  private scale = 1
  get ratio() {
    const budget = this.compact ? 1_900_000 : 3_800_000
    return (
      Math.min(
        devicePixelRatio,
        this.compact ? 1.6 : 2,
        Math.sqrt(budget / (innerWidth * innerHeight)),
      ) * this.scale
    )
  }
  sample(dt: number) {
    if (dt > 0.5) return false
    this.frames++
    this.elapsed += dt
    if (this.elapsed < 2.4) return false
    const fps = this.frames / this.elapsed
    this.frames = this.elapsed = 0
    const old = this.scale
    if (fps < 43) this.scale = Math.max(0.72, this.scale - 0.14)
    if (fps > 57) this.scale = Math.min(1, this.scale + 0.035)
    return Math.abs(old - this.scale) > 0.001
  }
}
