import { BufferAttribute, BufferGeometry } from 'three'

// Expanded corners provide true triangle distances for the wireframe shader.
export function unpack(buffer: ArrayBuffer) {
  const [count, faces] = new Uint32Array(buffer, 0, 2)
  const packed = new Uint16Array(buffer, 8, count * 3)
  const index = new Uint16Array(buffer, 8 + count * 6)
  if (!count || !faces || index.length !== faces * 3) throw Error('Invalid portrait mesh')
  const xyz = new Float32Array(faces * 9)
  const bary = new Uint8Array(faces * 9)
  index.forEach((id, i) => {
    if (id >= count) throw Error('Invalid vertex')
    const j = 3 * id
    xyz[3 * i] = (packed[j] / 65535) * 1080
    xyz[3 * i + 1] = (packed[j + 1] / 65535) * 1080
    xyz[3 * i + 2] = (packed[j + 2] / 65535) * 512 - 256
    bary[3 * i + (i % 3)] = 1
  })
  const mesh = new BufferGeometry()
  mesh.setAttribute('position', new BufferAttribute(xyz, 3))
  mesh.setAttribute('barycentric', new BufferAttribute(bary, 3))
  return mesh
}

// Weight projected area, fading below the chin to concentrate the budget on the face.
export function scatter(mesh: BufferGeometry, count: number) {
  const data = mesh.getAttribute('position').array
  const areas = new Float64Array(data.length / 9)
  let sum = 0,
    seed = 23167
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  for (let i = 0; i < data.length; i += 9) {
    const density = Math.max(0.025, Math.min(1, (806 - data[i + 1]) / 170))
    sum +=
      density *
      Math.abs(
        (data[i + 3] - data[i]) * (data[i + 7] - data[i + 1]) -
          (data[i + 4] - data[i + 1]) * (data[i + 6] - data[i]),
      )
    areas[i / 9] = sum
  }
  const xyz = new Float32Array(count * 3)
  const random = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    const area = rand() * sum
    let left = 0,
      right = areas.length - 1
    while (left < right) {
      const k = (left + right) >>> 1
      if (areas[k] < area) left = k + 1
      else right = k
    }
    const a = Math.sqrt(rand()),
      b = rand()
    for (let j = 0; j < 3; j++) {
      const k = left * 9 + j
      xyz[3 * i + j] = data[k] * (1 - a) + a * ((1 - b) * data[k + 3] + b * data[k + 6])
    }
    random[i] = rand()
  }
  const points = new BufferGeometry()
  points.setAttribute('position', new BufferAttribute(xyz, 3))
  points.setAttribute('seed', new BufferAttribute(random, 1))
  return points
}
