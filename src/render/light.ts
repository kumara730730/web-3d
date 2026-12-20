import type { Vector3 } from 'three'

export const defaultLight = { angle: -51, power: 1, color: '#fff6e8' }
export type Light = typeof defaultLight

export function aim(
  controls: Light,
  target: { uLamp: { value: Vector3 }; uTint: { value: Vector3 }; uPower: { value: number } },
  x: number,
  y: number,
) {
  const angle = ((controls.angle + 38 * x) * Math.PI) / 180
  target.uLamp.value.set(Math.sin(angle), 0.41 + 0.85 * y, Math.cos(angle))
  const hex = parseInt(controls.color.slice(1), 16)
  target.uTint.value.set(hex >>> 16, (hex >> 8) & 255, hex & 255).multiplyScalar(1 / 255)
  target.uPower.value = controls.power
}
