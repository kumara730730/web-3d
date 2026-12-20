const range = (length: number, draw: (i: number) => string) =>
  Array.from({ length }, (_, i) => draw(i)).join('')

function mesh() {
  const pt = (i: number, j: number) => {
    const lat = ((i - 3) * Math.PI) / 6,
      lon = ((j + i * 0.5) * Math.PI) / 5
    return [22 + 19.4 * Math.cos(lat) * Math.sin(lon), 22 + 19.4 * Math.sin(lat)].join(',')
  }
  return range(6, (i) =>
    range(5, (k) => {
      const j = k - 2 - Math.floor(i * 0.5)
      return `<path d="M${pt(i, j)}L${pt(i + 1, j)} ${pt(i, j + 1)}Z"/>`
    }),
  )
}

function cloud() {
  return range(114, (i) => {
    const r = 19 * Math.sqrt((i + 0.5) / 114)
    const theta = i * 2.39996 + Math.sin(i) * 0.08
    return `<circle cx="${22 + r * Math.sin(theta)}" cy="${22 + r * Math.cos(theta)}" r="${0.56 + 0.6 * (0.5 + 0.5 * Math.sin(i * 5))}"/>`
  })
}

const designs = [
  `<defs><radialGradient id="sphere" cx=".28" cy=".23" r=".83">
  <stop stop-color="white"/><stop offset=".32" stop-color="#e7f3f6"/><stop offset=".67" stop-color="#8a9ba4"/>
  <stop offset=".92" stop-color="#2a353d"/><stop offset="1" stop-color="#5e6d73"/></radialGradient></defs>
  <circle cx="22" cy="22" r="19" fill="url(#sphere)" stroke="#f6fdff" stroke-opacity=".65"/>`,
  `<g transform="rotate(-30 22 22)">${range(11, (i) => {
    const k = (i - 5) / 5.25
    return `<ellipse cx="22" cy="${22 + k * 18.9}" rx="${19 * Math.sqrt(1 - k * k)}" ry="${1.35 * Math.sqrt(1 - k * k)}" fill="currentColor" stroke="none"/>`
  })}</g>`,
  `<circle cx="22" cy="22" r="19.5"/><g transform="rotate(22 22 22)">${mesh()}</g>`,
  `<g fill="currentColor" stroke="none">${cloud()}</g>`,
  `<g transform="rotate(-32 22 22)">${range(7, (i) => `<ellipse cx="22" cy="${22 - i * 1.55}" rx="${19 - i * 2.7}" ry="${19 - i * 2.63}" stroke-width="1.55"/>`)}</g>`,
  `<circle cx="22" cy="22" r="10" stroke-width="1.6"/>${range(20, (i) => `<path d="M22 2v5" stroke-width="1.6" transform="rotate(${18 * i} 22 22)"/>`)}`,
]

export const orb = (i: number) => `<svg aria-hidden="true" viewBox="0 0 44 44">${designs[i]}</svg>`
