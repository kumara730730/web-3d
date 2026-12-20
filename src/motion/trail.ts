import { Vector3 } from 'three'

/** Short, time-based footprint, shared across all particles in the vertex shader. */
export class Trail {
  samples = Array.from({ length: 6 }, () => new Vector3())
  private next = 0
  private last = -Infinity
  update(time: number, pointer: { x: number; y: number }, force: number, reduced: boolean) {
    const dt = (time - this.last) / 1000
    for (const sample of this.samples) sample.z = reduced ? 0 : Math.max(0, sample.z - dt * 1.6)
    this.last = time
    if (force > 0.01 && time >= this.next && !reduced) {
      this.samples.unshift(this.samples.pop()!.set(pointer.x, pointer.y, force))
      this.next = time + 82
    }
  }
}
