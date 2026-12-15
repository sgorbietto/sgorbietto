// Films the pond of 0effort.cloud (scene.js, run here without a browser) and prints it as one animated SVG.
// node tools/pond.mjs <scene.js> <fonts.json> <out.svg>      fonts.json: see tools/fonts.py
import { readFileSync, writeFileSync } from 'node:fs'

const [sceneFile, fontsFile, out] = process.argv.slice(2)
const FS = 10, CW = 6, CH = 13, W = 200, H = 39 // one character cell, and the grid
const VW = 1200, VH = Math.round(H * CH)
const LOOP = 8 / 0.42 // eight breaths, so the breathing closes the loop too
const BLEND = 0.8, WARM = 6, FPS = 30
const CX = 0.585 // where the frog's pad sits across the picture: the name is on the left

// ---- the engine, steered by hand ---------------------------------------------------------------------------
const patch = (src, a, b) => { if (src.split(a).length !== 2) throw new Error('scene.js changed, not found once: ' + a); return src.replace(a, () => b) }
function engine(seed, size) {
  let s = seed
  const math = Object.create(Math, Object.getOwnPropertyDescriptors(Math))
  math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  // a DOM that answers anything with itself and draws nothing
  const nil = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'textContent' ? '' : nil), set: () => true, apply: () => nil })
  const ctx2d = new Proxy({}, { get: (_, k) => (k === 'measureText' ? t => ({ width: t.length * CW }) : () => nil), set: () => true, has: () => false })
  const el = () => new Proxy({}, { get: (_, k) => (k === 'getContext' ? type => (type === '2d' ? ctx2d : null) : nil), set: () => true })
  let src = readFileSync(sceneFile, 'utf8')
  src = patch(src, 'cx = W * 0.5\n', `W = ${W}; H = ${H}; A = ${CH / CW}; code = new Uint16Array(W * H); colr = new Uint16Array(W * H); cx = W * ${CX}\n`)
  src = patch(src, 'const K = 0.42', `const K = ${size}`)
  src = patch(src, 'B0 = baseB0 = W * 0.85', 'B0 = baseB0 = W * 0.66') // a step back: the jump stays in the picture
  src = patch(src, 'frog.jh = 0.1 + dist * 0.22', 'frog.jh = 0.1 + dist * 0.14')
  src = patch(src, 'camX += ((tall', 'if (0) camX += ((tall') // the camera stands still
  src = patch(src, '    drawReeds(t, true)\n    render(t)\n', '')
  src = patch(src, '    for (const f of flies) if (f.Z > frog.Z) drawFly(f, t)\n', '    drawReeds(t, true)\n    window.back = grab()\n    for (const f of flies) if (f.Z > frog.Z) drawFly(f, t)\n')
  src = patch(src, "  let started = false\n", "  const grab = () => Array.from(code, (c, i) => (c && c !== 32 ? [c, palRGB[colr[i]]] : null))\n  window.grab = grab\n  window.ev = s => eval(s)\n  window.frame = frame\n  let started = false\n")
  const window = { innerWidth: VW, innerHeight: VH, devicePixelRatio: 1, location: { search: '' }, Math: math, console, performance,
    document: { getElementById: el, createElement: el, documentElement: { style: nil }, body: nil }, requestAnimationFrame() {}, addEventListener() {}, setTimeout() {} }
  window.window = window
  new Function(...Object.keys(window), src)(...Object.values(window))
  // the stage: a small frog's pad between and behind the two big ones Forg jumps across
  window.ev(`for (const [i, X, Z, r] of [[1, .74, 1.62, .28], [4, .47, 2.1, .2], [3, -.1, 3.1, .2], [6, 1.3, 2.7, .17], [8, .5, 1.17, .09]]) Object.assign(pads[i], { X0: X, Z0: Z, r })
    frog.lastTongue = 1e9; frog.until = frog.lookAt = frog.nextLure = 1e9; fish.next = 1e9; sky.ph = 0`)
  return window
}

const forg = engine(11, 0.42), small = engine(5, 0.33)
forg.ev('flies.length = 13; for (const f of flies) f.X = Math.max(f.X, -.25 * f.Z)')
small.ev('flies.length = 0; frog.pad = 4; frog.yaw = 0.85')
// a firefly that wanders in front of a frog's face; `bite`: from then on the tongue is free to go
const lure = (e, from) => e.ev(`{ const c = Math.cos(frog.yaw), s = Math.sin(frog.yaw)
  const f = newFly(); f.born = simT - 2; f.X = frog.X + ${from[0]}; f.Y = ${from[1]}; f.Z = frog.Z + ${from[2]}
  f.seek = [frog.X + 1.2 * c * K, .8 * K, frog.Z - 1.2 * s * K]; f.seekUntil = simT + 9; flies.push(f) }`)
const bite = e => e.ev('frog.lastTongue = -9')
const full = e => e.ev('frog.lastTongue = 1e9; for (const f of flies) if (!f.on) f.back = 1e9')
const jump = (e, pad) => e.ev(`{ frog.to = ${pad}; const d = angDiff(frog.yaw, yawTo(pads[${pad}].X - frog.X, pads[${pad}].Z - frog.Z))
  if (Math.abs(d) > .7) turnHops(simT, d - Math.sign(d) * .35, 'crouch'); else { frog.state = 'crouch'; frog.t0 = simT } }`)
const turn = (e, yaw) => e.ev(`turnHops(simT, angDiff(frog.yaw, ${yaw}), 'sit')`)
const still = e => e.ev('frog.until = frog.lookAt = frog.nextLure = 1e9')
const blink = e => e.ev('frog.blink = 0')
const script = [
  [0.2, () => lure(forg, [0.42, 0.42, -0.1])], [1.4, () => blink(forg)], [2.6, () => bite(forg)], [4.4, () => full(forg)],
  [1.8, () => lure(small, [0.5, 0.45, -0.1])], [3.4, () => blink(small)], [4.6, () => bite(small)], [5.8, () => { full(small); still(small) }],
  [6, () => jump(forg, 1)], [8.6, () => { still(forg); turn(forg, 2.45) }], [9.4, () => blink(small)], [11.2, () => blink(forg)],
  [10.4, () => forg.ev('fish.a = { X: -.2, Z: 2.1, dx: .3, dz: .05, h: .2, t0: simT, dur: .8 }; splash(-.2, 2.1, 7, .55, simT)')], [11.5, () => forg.ev('fish.next = 1e9')],
  [12.6, () => jump(forg, 0)], [15.2, () => { still(forg); turn(forg, 0.75); turn(small, 0.85) }], [17.6, () => blink(forg)],
]

// ---- filming: per moment, the scenery and what moves in front of it --------------------------------------------
const same = (a, b) => a === b || (!!a && !!b && a[0] === b[0] && a[1].join() === b[1].join())
const lift = c => { const m = Math.max(...c, 1), k = (255 * (m / 255) ** 0.62) / m; return c.map(v => v * k) } // the shaded side of a frog must read at this size
const warm = ([r, g, b]) => [r * 1.25, g * 0.92, b * 0.6]
const shots = []
const states = []
for (let n = 1, todo = [...script].sort((a, b) => a[0] - b[0]); n <= Math.ceil((WARM + LOOP + BLEND) * FPS) + 3; n++) {
  const u = n / FPS - WARM
  while (todo.length && u >= todo[0][0]) todo.shift()[1]()
  for (const e of [forg, small]) e.ev('frog.nextBlink = 1e9')
  forg.frame(n * 1000 / FPS ); small.frame(n * 1000 / FPS)
  if (u < -1e-6) continue
  const a = forg.grab(), b = small.grab()
  const front = a.map((c, i) => (!same(c, forg.back[i]) ? c ?? 0 : !same(b[i], small.back[i]) ? b[i] ? [b[i][0], warm(lift(b[i][1]))] : 0 : undefined)).map(c => c && [c[0], lift(c[1])]) // 0: a dark cell
  shots.push({ back: forg.back, front })
  states.push(`${u.toFixed(1)} ${forg.ev('frog.state + frog.pad + " " + frog.yaw.toFixed(2) + (frog.tongue ? " TONGUE" : "")')} | ${small.ev('frog.yaw.toFixed(2) + (frog.tongue ? " TONGUE" : "")')}`)
}
if (process.env.STATES) console.log(states.filter((_, i) => i % 6 === 0).join('\n'))

// the last moments turn into the first ones a few characters at a time: no cut
const hash = i => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v) }
const at = u => shots[Math.min(shots.length - 1, Math.round(u * FPS))]
const film = (u, layer) => {
  const now = at(u)[layer]
  if (u >= BLEND) return now
  const old = at(LOOP + u)[layer]
  return now.map((c, i) => (hash(i) < u / BLEND ? c : old[i]))
}

// ---- printing ------------------------------------------------------------------------------------------------
const pal = new Map()
const ink = ([r, g, b], i) => {
  const x = (i % W) / W, k = Math.min(1, Math.max(0, (x - 0.34) / 0.16)), fade = 0.08 + 0.92 * k * k * (3 - 2 * k) // dark behind the name
  const q = [r, g, b].map(v => Math.min(255, Math.round(v * fade * 1.12)))
  return Math.max(...q) < 50 ? null : q
}
const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 26 + 0.22 * Math.max(...q) // too close to tell apart on one thin character
const alike = (a, b) => a === b || (!!a && !!b && a[0] === b[0] && near(a[1], b[1]))
const cls = q => { // the nearest colour already in use, or a new one
  let best = null, bd = 14 + 0.11 * Math.max(...q)
  for (const [p, name] of pal) { const d = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); if (d < bd) { bd = d; best = name } }
  if (!best) pal.set(q, best = 'c' + pal.size.toString(36))
  return best
}
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const num = v => String(+v.toFixed(1))
function print(cells) { // one <text> a row; spaces carry the gaps, so runs of one colour join across them
  let s = ''
  for (let r = 0; r < H; r++) {
    let runs = [], x0 = -1, end = 0
    for (let c = 0; c < W; c++) {
      const cell = cells[r * W + c], q = cell && ink(cell[1], r * W + c)
      if (!q) continue
      if (x0 < 0) x0 = end = c
      const gap = ' '.repeat(c - end), ch = String.fromCharCode(cell[0]), last = runs.at(-1)
      if (last && near(last[0], q)) last[1] += gap + ch
      else { if (last) last[1] += gap; runs.push([q, ch]) }
      end = c + 1
    }
    if (runs.length) s += `<text x="${num(x0 * CW)}" y="${num((r + 0.78) * CH)}">${runs.map(([k, t]) => `<tspan class="${cls(k)}">${esc(t)}</tspan>`).join('')}</text>`
  }
  return s
}
const holes = cells => { // black under what moves, so the scenery does not show through
  let d = ''
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    if (cells[r * W + c] === undefined) continue
    const c0 = c
    while (c < W && cells[r * W + c] !== undefined) c++
    d += `M${c0} ${r}h${c - c0}v1H${c0}`
  }
  return d && `<path transform="scale(${CW} ${CH})" d="${d}"/>`
}
let css = '', ids = 0
const show = (a, b, s) => { // s, visible from a to b
  if (!s) return ''
  const id = 'f' + (ids++).toString(36), from = num2((a / LOOP) * 100), to = num2((b / LOOP) * 100)
  css += `@keyframes ${id}{${a ? '0%{visibility:hidden}' : ''}${from}%{visibility:visible}${b < LOOP ? `${to}%,` : ''}to{visibility:${b < LOOP ? 'hidden' : 'visible'}}}#${id}{animation-name:${id}}`
  return `<g id="${id}" class="f">${s}</g>`
}
// A strip of frames: a whole one now and then (a key), and over it, for each moment, only what differs from it.
function strip(name, times, cellsAt, under) {
  const frames = times.map(u => ({ u, c: cellsAt(u) })), size = c => c.reduce((n, v) => n + (v !== undefined), 0)
  let body = '', keys = 0
  const diff = (f, key) => f.c.map((c, i) => (alike(c, key.c[i]) ? undefined : c === undefined ? under(f.u)[i] ?? 0 : c))
  for (let i = 0; i < frames.length;) {
    const key = frames[i], parts = []
    let j = i + 1, spent = size(key.c), best = Infinity, end = i + 1
    for (let sum = spent; j < frames.length; j++) { // as long as the average cost of a frame keeps falling
      const d = diff(frames[j], key)
      sum += size(d) * 1.1
      parts.push(d)
      if (sum / (j - i + 1) < best) { best = sum / (j - i + 1); end = j + 1 } else if (j - end > 8) break
    }
    if (best > spent) end = i + 1
    const until = k => frames[k]?.u ?? LOOP
    body += show(key.u, until(end), (name === 'w' ? '' : holes(key.c)) + print(key.c))
    for (let k = i + 1; k < end; k++) body += show(frames[k].u, until(k + 1), holes(parts[k - i - 1]) + print(parts[k - i - 1]))
    i = end; keys++
  }
  console.log(name, frames.length, 'frames', keys, 'keys', frames.reduce((n, f) => n + size(f.c), 0) / frames.length | 0, 'cells,', (body.length / 1024 | 0) + ' KB')
  return body
}
const num2 = v => String(+v.toFixed(3))
const range = step => Array.from({ length: Math.ceil(LOOP / step - 1e-6) }, (_, i) => i * step)

const slow = range(LOOP / 40), backs = slow.map(u => film(u, 'back'))
const fixed = backs[0].map((c, i) => (backs.every(b => same(b[i], c)) ? c : null))
const dark = (c, i) => !c || !ink(c[1], i)
const scenery = print(fixed)
const water = strip('w', slow, u => film(u, 'back').map((c, i) => (fixed[i] || dark(c, i) && backs.every(b => dark(b[i], i)) ? undefined : c ?? 0)))
// the jumps and the tongues at 10 frames a second, the rest at 5
const busy = u => [[2.5, 3.9], [4.6, 5.8], [6, 7.9], [8.6, 9.9], [10.4, 11.6], [12.6, 14.2], [15.2, 16.5]].some(([a, b]) => u >= a && u < b)
const life = strip('m', range(1 / 10).filter((u, i) => busy(u) || i % 2 === 0), u => film(u, 'front'), u => film(u, 'back'))

const fonts = JSON.parse(readFileSync(fontsFile, 'utf8'))
const lines = ['a frog, a pond at night,|and the projects around it.', 'I work hard now, so that|later I barely have to.', 'things should run|on their own.']
const LC = 18
const said = lines.map((l, i) => `<g class="say" style="animation-delay:${i * LC / 3 - 0.6}s">${l.split('|').map((t, k) => `<text x="64" y="${316 + k * 36}">${t}</text>`).join('')}</g>`).join('')

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VW} ${VH}" width="${VW}" height="${VH}" role="img" aria-labelledby="t">
<title id="t">0effort: a frog, a pond at night, and the projects around it. Drawn in characters.</title>
<style>
@font-face{font-family:P;src:url(data:font/woff2;base64,${fonts.mono}) format("woff2")}
text{font-family:P,ui-monospace,Consolas,Menlo,monospace;white-space:pre}
.s{font-size:${FS}px}
.f{visibility:hidden;animation:${num2(LOOP)}s step-end infinite}
.say{font-size:25px;fill:#a9c4b4;opacity:0;animation:say ${LC}s infinite}
@keyframes say{0%{opacity:0;transform:translateY(8px)}4%,30%{opacity:1;transform:none}34%,to{opacity:0;transform:translateY(-6px)}}
${[...pal].map(([k, c]) => `.${c}{fill:#${k.map(v => v.toString(16).padStart(2, '0')).join('')}}`).join('')}
${css}
</style>
<clipPath id="k"><rect width="${VW}" height="${VH}" rx="16"/></clipPath>
<g clip-path="url(#k)"><rect width="${VW}" height="${VH}"/>
<g class="s" xml:space="preserve">${scenery}${water}${life}</g></g>
<path transform="translate(60 246) scale(${150 / fonts.upm} ${-150 / fonts.upm})" fill="#eef5f0" d="${fonts.title}"/>
${said}
<text x="64" y="446" font-size="17" fill="#7a9688"><tspan fill="#d6ff7a">0effort.cloud</tspan>  ·  systems · networks · security</text>
</svg>
`
writeFileSync(out, svg)
console.log(out, (svg.length / 1024 | 0) + ' KB', (svg.match(/<t(ext|span)/g).length) + ' text nodes', pal.size + ' colours')
