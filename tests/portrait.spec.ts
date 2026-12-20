import { test, expect, type Page } from '@playwright/test'
import { PNG } from 'pngjs'
import { readFileSync } from 'node:fs'
import { unpack, scatter } from '../src/portrait/mesh'
import { Spring } from '../src/motion/spring'
import { Blend } from '../src/render/modes'

function checkErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  return errors
}
async function ready(page: Page) {
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-ready', '')
  await expect(page.locator('#notice')).toBeHidden()
  await expect(page.locator('#intro')).toBeHidden()
}
async function capture(page: Page, name: string) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  )
  const shot = await page.screenshot({ path: test.info().outputPath(name + '.png') })
  return PNG.sync.read(shot)
}
function difference(a: PNG, b: PNG) {
  expect(a.width).toBe(b.width)
  let sum = 0,
    count = 0
  for (let y = Math.round(a.height * 0.25); y < a.height * 0.71; y += 2)
    for (let x = Math.round(a.width * 0.39); x < a.width * 0.61; x += 2) {
      const i = 4 * (y * a.width + x)
      for (let k = i; k < i + 3; k++) {
        sum += Math.abs(a.data[k] - b.data[k])
        count++
      }
    }
  return sum / count
}

test('actual assets encode relief, valid particle samples and both levels of detail', () => {
  for (const file of ['compact', 'portrait']) {
    const raw = readFileSync('public/portrait/' + file + '.bin')
    const mesh = unpack(Uint8Array.from(raw).buffer)
    const xyz = mesh.getAttribute('position')
    expect(xyz.count).toBeGreaterThan(30000)
    const z = (x: number, y: number) => {
      let nearest = Infinity,
        h = 0
      for (let i = 0; i < xyz.count; i++) {
        const d = Math.hypot(x - xyz.getX(i), y - xyz.getY(i))
        if (d < nearest) {
          h = xyz.getZ(i)
          nearest = d
        }
      }
      return h
    }
    const nose = z(511, 472),
      cheek = z(422, 467),
      ear = z(338, 451)
    expect(nose - cheek).toBeGreaterThan(35)
    expect(cheek - ear).toBeGreaterThan(65)
    expect(nose - z(435, 385)).toBeGreaterThan(30)
    const samples = scatter(mesh, 9000)
    expect(samples.getAttribute('position').array.every(Number.isFinite)).toBeTruthy()
  }
})
test('damping and interrupted mode transitions converge without overshoot', () => {
  const s = new Spring(),
    blend = new Blend()
  s.target = 1
  blend.set(3)
  for (let i = 0; i < 120; i++) {
    if (i === 15) blend.set(4)
    blend.update(1 / 60, false)
    expect(blend.weights.reduce((x, y) => x + y)).toBeCloseTo(1)
    expect(s.step(1 / 60, 10)).toBeLessThanOrEqual(1)
  }
  expect(blend.weights[4]).toBe(1)
  expect(s.value).toBeCloseTo(1, 5)
  s.target = 0
  expect(s.step(2, 10)).toBeCloseTo(0, 5)
})
test('all six modes change rendered pixels, studio responds and resets, info and fullscreen work', async ({
  page,
}) => {
  const errors = checkErrors(page)
  await ready(page)
  const first = await capture(page, 'reality')
  let previous = first
  for (const mode of ['Digital Sculpture', 'Wireframe', 'Particles', 'Depth', 'Light Studio']) {
    const button = page.getByRole('button', { name: mode, exact: true })
    await button.click()
    await expect(button).toHaveAttribute('aria-pressed', 'true')
    const image = await capture(page, mode)
    expect(difference(image, previous)).toBeGreaterThan(7)
    if (mode === 'Particles') {
      await page.mouse.move(480, 250)
      expect(difference(image, await capture(page, 'displace'))).toBeGreaterThan(1)
    }
    previous = image
  }
  await page.locator('#angle').fill('70')
  const directed = await capture(page, 'direction')
  expect(difference(directed, previous)).toBeGreaterThan(12)
  await page.locator('#color').fill('#42adff')
  const coloured = await capture(page, 'colour')
  expect(difference(coloured, directed)).toBeGreaterThan(5)
  await page.locator('#power').fill('0.1')
  expect(difference(coloured, await capture(page, 'power'))).toBeGreaterThan(4)
  await page.locator('#reset').click()
  expect(difference(previous, await capture(page, 'reset'))).toBeLessThan(1)
  await page.keyboard.press('1')
  expect(difference(first, await capture(page, 'return'))).toBeLessThan(1)
  await page.locator('#info').click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await page.locator('#full').click()
  await expect(page.getByLabel('Exit fullscreen')).toBeVisible()
  await page.locator('#full').click()
  await expect(page.getByLabel('Enter fullscreen')).toBeVisible()
  expect(errors).toEqual([])
})
test('motion, skip, return, mode transition and frame sample', async ({ page }) => {
  const errors = checkErrors(page)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  await page.locator('#skip').click()
  await expect(page.locator('#modes')).toBeVisible()
  await page.waitForTimeout(1050)
  const neutral = await capture(page, 'neutral')
  await page.mouse.move(880, 175)
  await page.waitForTimeout(690)
  const lit = await capture(page, 'right')
  expect(difference(lit, neutral)).toBeGreaterThan(8)
  await page.mouse.move(80, 240)
  await page.waitForTimeout(690)
  const other = await capture(page, 'left')
  expect(difference(lit, other)).toBeGreaterThan(12)
  await page.waitForTimeout(3550)
  expect(difference(neutral, await capture(page, 'idle'))).toBeLessThan(9)
  await page.keyboard.press('3')
  await page.waitForTimeout(1500)
  expect(difference(neutral, await capture(page, 'wire'))).toBeGreaterThan(18)
  await page.keyboard.press('1')
  await page.waitForTimeout(1800)
  const sample = await page.evaluate(async () => {
    const canvas = document.querySelector('canvas')!
    const gl = canvas.getContext('webgl2')!
    const debug = gl.getExtension('WEBGL_debug_renderer_info')
    let frames = 0
    const start = performance.now()
    while (performance.now() - start < 3500) {
      await new Promise(requestAnimationFrame)
      frames++
    }
    return {
      fps: (frames * 1000) / (performance.now() - start),
      buffer: [canvas.width, canvas.height],
      renderer: debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : 'WebGL 2',
    }
  })
  console.log('Reality sample', sample)
  expect(sample.fps).toBeGreaterThan(0)
  expect(errors).toEqual([])
})
test('introduction completes unattended', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  await expect(page.locator('#skip')).toBeVisible()
  await page.waitForTimeout(1850)
  await capture(page, 'intro')
  await expect(page.locator('#modes')).toBeVisible()
  await expect(page.locator('#notice')).toBeHidden()
})
test('touch, portrait and landscape layout, light controls inside viewport', async ({ browser }) => {
  const context = await browser.newContext({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  })
  const page = await context.newPage()
  const errors = checkErrors(page)
  await ready(page)
  await expect(page.locator('#drag')).toBeVisible()
  const first = await capture(page, 'phone')
  const cdp = await context.newCDPSession(page)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 180, y: 480 }] })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 348, y: 240 }] })
  expect(difference(first, await capture(page, 'drag'))).toBeGreaterThan(8)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  expect(difference(first, await capture(page, 'end'))).toBeLessThan(1)
  await page.getByRole('button', { name: 'Light Studio' }).tap()
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [844, 390],
    [768, 1024],
    [1024, 768],
    [1280, 720],
  ]) {
    await page.setViewportSize({ width, height })
    await capture(page, width + '-studio')
    const clipped = await page.evaluate(() =>
      [...document.querySelectorAll('button,input')]
        .filter((el) => {
          const b = el.getBoundingClientRect()
          return (
            b.width > 0 &&
            (b.x < 0 || b.y < 0 || b.right > innerWidth + 0.5 || b.bottom > innerHeight + 0.5)
          )
        })
        .map((el) => el.id || el.textContent),
    )
    expect(clipped).toEqual([])
  }
  expect(errors).toEqual([])
  await context.close()
})
test('no WebGL and missing assets both produce a visible fallback', async ({ page }) => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      kind: string,
      ...args: unknown[]
    ) {
      return kind === 'webgl2' ? null : Reflect.apply(get, this, [kind, ...args])
    } as typeof get
  })
  await page.goto('/')
  await expect(page.locator('#notice')).toContainText('Still portrait')
  await expect(page.locator('#still img')).toBeVisible()
  await capture(page, 'still')
  await page.route('**/portrait/*.webp', (r) => r.abort())
  await page.reload()
  await expect(page.locator('#notice')).toContainText('could not load')
})
test('broken geometry exits loading with working fallback and information', async ({ page }) => {
  await page.route('**/portrait/*.bin', (r) => r.abort())
  await page.goto('/')
  await expect(page.locator('#notice')).toContainText('Still portrait')
  await expect(page.locator('#skip')).toBeHidden()
  await page.locator('#info').click()
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('desktop native resolution and the full geometry load together', async ({ page }) => {
  const errors = checkErrors(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 }),
  )
  const mesh = page.waitForResponse('**/portrait/portrait.bin')
  await ready(page)
  expect((await mesh).ok()).toBe(true)
  await page.evaluate(() => document.fonts.ready)
  await capture(page, 'presence')
  await page.keyboard.press('4')
  await capture(page, 'points')
  await page.keyboard.press('2')
  await capture(page, 'sculpture')
  await page.keyboard.press('3')
  await capture(page, 'mesh')
  await page.keyboard.press('5')
  await capture(page, 'depth')
  await page.keyboard.press('6')
  await page.locator('#color').fill('#ff9660')
  await page.locator('#angle').fill('42')
  await capture(page, 'studio')
  expect(errors).toEqual([])
})
test('touch keeps a light moving and releases particles at high pixel density', async ({ browser }) => {
  const context = await browser.newContext({
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 3,
    viewport: { width: 375, height: 740 },
    reducedMotion: 'no-preference',
  })
  const page = await context.newPage()
  const errors = checkErrors(page)
  await page.goto('/')
  await page.locator('#skip').tap()
  await expect(page.locator('#modes')).toBeVisible()
  await page.waitForTimeout(1100)
  const still = await capture(page, 'still-touch')
  const s = await context.newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) =>
    s.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
  await touch('touchStart', 180, 310)
  await touch('touchMove', 360, 170)
  await page.waitForTimeout(850)
  expect(difference(still, await capture(page, 'touch-lit'))).toBeGreaterThan(8)
  await touch('touchEnd')
  await page.getByRole('button', { name: 'Particles' }).tap()
  await page.waitForTimeout(2100)
  const cloud = await capture(page, 'cloud')
  await touch('touchStart', 184, 315)
  await page.waitForTimeout(710)
  const part = await capture(page, 'touch-part')
  expect(difference(cloud, part)).toBeGreaterThan(7)
  await touch('touchEnd')
  await page.waitForTimeout(1650)
  const restored = await capture(page, 'reformed')
  // Points drift at rest. Compare the depleted center to the same region after release.
  const light = (p: PNG) => {
    let total = 0
    for (let x = 480; x < 624; x += 2)
      for (let y = 873; y < 1017; y += 2) total += p.data[(p.width * y + x) * 4 + 1]
    return total
  }
  expect(light(restored)).toBeGreaterThan(light(part) * 1.12)
  expect(errors).toEqual([])
  await context.close()
})
