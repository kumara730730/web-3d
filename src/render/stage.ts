import { Trail } from '../motion/trail'
import {
  AdditiveBlending,
  DoubleSide,
  Mesh,
  OrthographicCamera,
  Points,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import { loadPortrait } from '../portrait/assets'
import { scatter } from '../portrait/mesh'
import { Input } from '../motion/input'
import { atmosphere } from './atmosphere'
import { aim, type Light } from './light'
import { Blend, modes } from './modes'
import { Quality } from './quality'
import projection from './shaders/project.glsl?raw'
import vertex from './shaders/face.vert?raw'
import fragment from './shaders/face.frag?raw'
import dustVertex from './shaders/dots.vert?raw'
import dustFragment from './shaders/dots.frag?raw'

export async function mount(
  canvas: HTMLCanvasElement,
  controls: Light,
  controller: AbortController,
  fail: (e: unknown) => void,
  ready: () => void,
) {
  const { signal } = controller
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: false,
    powerPreference: 'high-performance',
  })
  if (!gl) throw Error('WebGL 2 is unavailable')
  const renderer = new WebGLRenderer({ canvas, context: gl, alpha: true })
  let shaderError = false
  renderer.debug.onShaderError = (ctx, program, vs, fs) => {
    shaderError = true
    console.error(ctx.getProgramInfoLog(program), ctx.getShaderInfoLog(vs), ctx.getShaderInfoLog(fs))
  }
  canvas.addEventListener(
    'webglcontextlost',
    (e) => {
      e.preventDefault()
      fail(Error('Graphics context lost'))
    },
    { signal },
  )
  const quality = new Quality()
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.01, 100)
  const scene = new Scene()
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const input = new Input(canvas, signal)
  const blend = new Blend()
  const trail = new Trail()
  const lights = {
    uLamp: { value: new Vector3() },
    uTint: { value: new Vector3() },
    uPower: { value: 1 },
  }
  let raf = 0,
    dirty = true
  signal.addEventListener(
    'abort',
    () => {
      cancelAnimationFrame(raf)
      scene.traverse((obj) => {
        if (obj instanceof Mesh || obj instanceof Points) {
          obj.geometry.dispose()
          obj.material.dispose()
        }
      })
      renderer.dispose()
    },
    { once: true },
  )
  const { geometry, color, surface } = await loadPortrait(quality.compact, signal)
  if (signal.aborted) return
  signal.addEventListener(
    'abort',
    () => {
      color.dispose()
      surface.dispose()
    },
    { once: true },
  )
  const uniforms = {
    ...lights,
    uColor: { value: color },
    uSurface: { value: surface },
    uWeights: { value: blend.weights },
    uFrame: { value: new Vector2() },
    uLook: { value: new Vector2() },
    uLight: { value: new Vector2() },
    uCenter: { value: 0 },
    uReveal: { value: 0 },
    uMotion: { value: 1 },
    uRatio: { value: 1 },
    uTrail: { value: trail.samples },
    uCursor: { value: new Vector2() },
    uForce: { value: 0 },
    uTime: { value: 0 },
    uAmount: { value: 0 },
  }
  const material = new ShaderMaterial({
    uniforms,
    vertexShader: projection + vertex,
    fragmentShader: fragment,
    transparent: true,
    side: DoubleSide,
    depthWrite: false,
  })
  material.forceSinglePass = true
  const face = new Mesh(geometry, material)
  face.frustumCulled = false
  const dust = atmosphere(quality.compact ? 240 : 540, uniforms)
  scene.add(face, dust)
  let particles: Points | undefined
  let particleCount = 0
  function setMode(index: number) {
    if (index === modes.particles && !particles) {
      particleCount = quality.compact ? 123000 : 245000
      particles = new Points(
        scatter(geometry, particleCount),
        new ShaderMaterial({
          uniforms,
          vertexShader: projection + dustVertex,
          fragmentShader: dustFragment,
          transparent: true,
          depthWrite: false,
          blending: AdditiveBlending,
        }),
      )
      particles.renderOrder = 1
      particles.frustumCulled = false
      scene.add(particles)
    }
    blend.set(index)
  }

  let cachedWidth = 1,
    cachedHeight = 1,
    lastStudio = -1
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas
    cachedWidth = w
    cachedHeight = h
    const ratio = quality.ratio
    uniforms.uRatio.value = ratio
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio)
    if (canvas.width !== Math.floor(w * ratio) || canvas.height !== Math.floor(h * ratio))
      renderer.setSize(w, h, false)
    layout()
    dirty = true
  }
  function layout() {
    const w = cachedWidth,
      h = cachedHeight
    lastStudio = blend.weights[modes.studio]
    let height = Math.min(h * (w / h < 0.88 ? 0.69 : 0.783), w * 1.29)
    let center = h * (w / h < 0.88 ? 0.4625 : 0.436)
    if (w <= 1060 && (h > 560 || w <= h)) {
      // Clear the phone header and ease the portrait up when the studio slides in.
      const top = w / h < 1.2 ? (w <= 600 ? 72 : 90) : h * 0.043
      const bottom = h - (w <= 600 ? 132 : 151) - (w / h < 1.2 ? 61 * lastStudio : 0)
      height = Math.min(height, Math.max(h * 0.4, bottom - top))
      center = Math.max(top + height * 0.505, Math.min(center, bottom - height * 0.495))
    }
    // Preserve the photographic aspect ratio even in split-screen and landscape.
    const scale = height / 570
    uniforms.uFrame.value.set((2 * scale) / w, (2 * scale) / h)
    uniforms.uCenter.value = 1 - (2 * center) / h
    uniforms.uRatio.value = renderer.getPixelRatio() * Math.max(0.8, Math.min(1.3, height / 560))
    if (particles)
      particles.geometry.setDrawRange(
        0,
        Math.round(Math.min(particleCount, Math.max(32000, Math.pow(height, 2) * 0.62))),
      )
  }
  window.addEventListener('resize', resize, { signal })
  resize()
  let origin = 0,
    previous = 0,
    skip = reduced.matches,
    done = false
  const root = document.documentElement

  function draw(now: number) {
    if (!origin) origin = now
    const elapsed = previous ? (now - previous) / 1000 : 0
    previous = now
    const dt = Math.min(0.1, elapsed)
    const instant = reduced.matches
    const reveal = skip || instant || done ? 1 : Math.min(1, (now - origin) / 3850)
    if (!done) {
      uniforms.uReveal.value = reveal
      root.style.setProperty('--glow', String(Math.min(1, reveal * 2.8)))
      if (reveal === 1) {
        done = true
        ready()
      }
    }
    if (done && !instant && quality.sample(elapsed)) resize()
    input.step(now, dt, instant)
    blend.update(dt, instant)
    if (lastStudio !== blend.weights[modes.studio]) layout()
    const x = input.lightX.value,
      y = input.lightY.value
    aim(controls, lights, x, y)
    uniforms.uLook.value.set(input.x.value, input.y.value)
    uniforms.uLight.value.set(x, y)
    uniforms.uMotion.value = instant ? 0 : 1
    uniforms.uCursor.value.set(input.pointer.x, input.pointer.y)
    uniforms.uForce.value = input.influence.value
    if (!instant) uniforms.uTime.value += dt
    const amount = blend.weights[modes.particles]
    uniforms.uAmount.value = amount
    face.visible = amount < 1
    if (particles) {
      particles.visible = amount > 0
      if (particles.visible) trail.update(now, input.pointer, input.influence.value, instant)
    }
    if (instant && !dirty && input.influence.value === 0 && !input.x.value && !input.y.value) return
    dirty = input.influence.value !== 0 || input.x.value !== 0 || input.y.value !== 0
    renderer.render(scene, camera)
    if (shaderError) throw Error('WebGL shader error')
  }
  function frame(now: number) {
    try {
      draw(now)
      raf = requestAnimationFrame(frame)
    } catch (error) {
      fail(error)
    }
  }
  const invalidate = () => {
    dirty = true
  }
  window.addEventListener('input', invalidate, { signal })
  reduced.addEventListener('change', invalidate, { signal })
  raf = requestAnimationFrame(frame)
  return {
    skip: () => {
      skip = true
    },
    reset: () => {
      input.reset()
      invalidate()
    },
    setMode: (index: number) => {
      setMode(index)
      resize()
    },
  }
}
