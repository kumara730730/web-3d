import { Texture, LinearFilter, LinearMipmapLinearFilter } from 'three'
import { unpack } from './mesh'

async function resource(name: string, signal: AbortSignal) {
  const response = await fetch(
    `${import.meta.env.BASE_URL}portrait/${name}`,
    { signal }
  )
  if (!response.ok) throw Error('Missing asset ' + name)
  return response
}

async function texture(name: string, signal: AbortSignal, mip: boolean) {
  const blob = await (await resource(name, signal)).blob()
  const image = new Image()
  image.src = URL.createObjectURL(blob)
  try {
    await image.decode()
  } finally {
    URL.revokeObjectURL(image.src)
  }
  const map = new Texture(image)
  map.minFilter = mip ? LinearMipmapLinearFilter : LinearFilter
  map.generateMipmaps = mip
  // Assets use top-left UVs and the shaders work in display-referred values.
  map.flipY = false
  map.needsUpdate = true
  return map
}

export async function loadPortrait(compact: boolean, signal: AbortSignal) {
  const [geometry, color, surface] = await Promise.all([
    resource(compact ? 'compact.bin' : 'portrait.bin', signal)
      .then((r) => r.arrayBuffer())
      .then(unpack),
    texture(compact ? 'compact.webp' : 'color.webp', signal, true),
    texture('surface.webp', signal, false),
  ])
  return { geometry, color, surface }
}
