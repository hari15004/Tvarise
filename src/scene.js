import * as THREE from 'three'

const IW = 1672, IH = 941 // hero-clean.png ka size
const AX = 0.69 * IW, AY = 0.31 * IH // group ka center (image pixels me)
const DEBUG = false // true karoge to murti ka laal mask dikhega
const ROCK_DY = 30 // sab rocks neeche: bada number = aur neeche, negative = upar

const canvas = document.getElementById('scene')
const hero = document.getElementById('hero')
const bg = document.getElementById('bg')

let renderer
try {
  renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
} catch (error) {
  canvas.hidden = true
  console.warn('Decorative WebGL scene is unavailable.', error)
}
const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(30, 1, 1, 5000)
camera.position.z = 1000

const group = new THREE.Group()
scene.add(group)

// murti ka mask: iske andar jo ring/pathr piche hai wo chhup jaata hai
const SIL = [[1030,150],[1100,105],[1200,100],[1290,125],[1340,185],[1352,260],[1385,352],[1372,420],[1335,470],[1360,540],[1395,590],[1440,650],[1482,690],[1300,692],[1100,692],[900,692],[700,682],[730,600],[790,520],[850,495],[960,488],[1050,488],[1060,440],[1030,380],[1000,330],[985,260],[1000,200]]
const shape = new THREE.Shape()
SIL.forEach(([x, y], i) => {
  const px = x - AX, py = -(y - AY)
  i ? shape.lineTo(px, py) : shape.moveTo(px, py)
})
const mask = new THREE.Mesh(
  new THREE.ShapeGeometry(shape),
  new THREE.MeshBasicMaterial({ colorWrite: DEBUG, color: 0xff0000, transparent: DEBUG, opacity: 0.4, side: THREE.DoubleSide })
)
mask.renderOrder = -1
group.add(mask)

// ---------- RINGS: glossy gold ribbon bands ----------
function makeGoldTex() {
  const c = document.createElement('canvas')
  c.width = 512; c.height = 8
  const x = c.getContext('2d')
  const g = x.createLinearGradient(0, 0, 512, 0)
  g.addColorStop(0.00, '#7a4a10')
  g.addColorStop(0.12, '#ffe9a8')
  g.addColorStop(0.25, '#c8892a')
  g.addColorStop(0.40, '#5a3208')
  g.addColorStop(0.55, '#ffd36b')
  g.addColorStop(0.68, '#fff3c4')
  g.addColorStop(0.80, '#b9791f')
  g.addColorStop(0.92, '#4a2a06')
  g.addColorStop(1.00, '#7a4a10')
  x.fillStyle = g
  x.fillRect(0, 0, 512, 8)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  return t
}
const goldTex = makeGoldTex()
const bandMat = new THREE.MeshBasicMaterial({ map: goldTex, side: THREE.DoubleSide })
const edgeMat = new THREE.MeshBasicMaterial({ color: 0xffe3a0 })
const glowMat = new THREE.MeshBasicMaterial({
  color: 0xffa626, transparent: true, opacity: 0.16,
  blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
})

// ---------- BIJLI: ring ke upar daudti spark ----------
const bolts = []
// jit = kitni jhatkedar, len = lambai (radian), spd = daudne ki speed
function addBolt(g, color, jit, len, spd, ph) {
  const N = 48
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3))
  const mat = new THREE.LineBasicMaterial({
    color, transparent: true, opacity: 1,
    blending: THREE.AdditiveBlending, depthWrite: false
  })
  const line = new THREE.Line(geo, mat)
  line.frustumCulled = false
  g.add(line)
  bolts.push({ geo, mat, N, jit, len, spd, ph })
}

export const rings = []
// r = radius (image px), w = ribbon chaudai, ox/oy = center (murti ke center se, image px, y neeche +)
function addRing(r, w, ox, oy, rx, rz, speed) {
  const g = new THREE.Group()
  g.rotation.order = 'YXZ'
  const band = new THREE.CylinderGeometry(1, 1, w, 160, 1, true)
  band.rotateX(Math.PI / 2)
  g.add(new THREE.Mesh(band, bandMat))
  const glow = new THREE.CylinderGeometry(1.015, 1.015, w * 2.2, 160, 1, true)
  glow.rotateX(Math.PI / 2)
  g.add(new THREE.Mesh(glow, glowMat))
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.TorusGeometry(1, 0.0045, 6, 200), edgeMat)
    e.position.z = s * w / 2
    g.add(e)
  }
  const ph = Math.random() * 6.28
  addBolt(g, 0xffffff, 0.03, 0.9, 2.4, ph)        // white core spark
  addBolt(g, 0xb06cff, 0.07, 1.1, 2.4, ph + 0.05) // purple glow spark
  g.scale.setScalar(r)
  g.position.set(ox, -oy, 0)
  g.userData = { rx, rz, speed }
  group.add(g); rings.push(g)
}
//        r    w      ox    oy    rx    rz    speed
addRing(250, 0.045,  40, -105,  1.25,  0.30,  0.22) // (a) sir ke level, wide ellipse
addRing(335, 0.035,  85,  -45,  0.55, -0.75, -0.16) // (b) badi tilted, right side
addRing(235, 0.040,  45,   55,  1.05,  1.10,  0.28) // (c) gardan se chhati tak diagonal

// ---------- pathr (rocks): 8 alag PNG, asli shape ----------
// [file, width (photo px), center x, center y (photo px)]
const ROCKS = [
  ['rock1.png', 175,  137, 432], // left badi chattan
  ['rock2.png', 132,  892, 434], // beech ka bada
  ['rock3.png',  68,  866, 325],
  ['rock4.png',  96, 1562, 244], // top right lamba
  ['rock5.png',  68, 1536, 450],
  ['rock6.png',  50,  763, 432],
  ['rock7.png',  40,  708, 508],
  ['rock8.png',  48, 1614, 387],
]
const rocks = []
const loader = new THREE.TextureLoader()
ROCKS.forEach(([file, w, px, py]) => {
  loader.load('/rocks/' + file, (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace
    const h = w * tex.image.height / tex.image.width // aspect same, stretch nahi
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true })
    )
    const cx = px - AX, cy = -(py + ROCK_DY - AY)
    m.position.set(cx, cy, 40)
    m.userData = { x: cx, y: cy, sp: 0.4 + Math.random() * 0.6, ph: Math.random() * 6.28, amp: 6 + Math.random() * 10, rs: 0.03 + Math.random() * 0.06 }
    group.add(m)
    rocks.push(m)
  })
})

let bgPx = 0.5
let isMobile = false
function layout() {
  const W = hero.clientWidth, H = hero.clientHeight
  renderer?.setSize(W, H, false)
  camera.aspect = W / H
  camera.fov = (2 * Math.atan(H / 2 / 1000) * 180) / Math.PI
  camera.updateProjectionMatrix()
  bgPx = parseFloat(getComputedStyle(bg).backgroundPositionX) / 100
  isMobile = window.innerWidth <= 768 // phone par rocks hide
}
layout(); addEventListener('resize', layout)

function place() {
  const r = bg.getBoundingClientRect(), h = hero.getBoundingClientRect()
  const u = Math.max(r.width / IW, r.height / IH)
  const dx = r.left + (r.width - IW * u) * bgPx + AX * u - h.left
  const dy = r.top + (r.height - IH * u) * 0.5 + AY * u - h.top
  group.position.set(dx - h.width / 2, -(dy - h.height / 2), 0)
  group.scale.setScalar(u)
}

let visible = true
new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(hero)
const clock = new THREE.Clock()
function loop() {
  if (!renderer) return
  requestAnimationFrame(loop)
  if (!visible) return
  const t = clock.getElapsedTime()
  place()
  goldTex.offset.x = (t * 0.05) % 1 // ribbon ki chamak ghoomti hai
  rings.forEach(g => {
    const { rx, rz, speed } = g.userData
    g.rotation.set(rx + Math.sin(t * 0.4) * 0.12, t * speed, rz)
  })
  // bijli: ring par daudti, har frame thodi jhatkedar
  bolts.forEach(b => {
    const pos = b.geo.attributes.position
    const a0 = t * b.spd + b.ph
    for (let i = 0; i < b.N; i++) {
      const k = i / (b.N - 1)
      const a = a0 - k * b.len
      const j = b.jit * Math.sin(k * Math.PI)
      const rr = 1 + (Math.random() - 0.5) * j
      pos.setXYZ(i, Math.cos(a) * rr, Math.sin(a) * rr, (Math.random() - 0.5) * j * 1.5)
    }
    pos.needsUpdate = true
    b.mat.opacity = Math.random() > 0.15 ? 0.6 + Math.random() * 0.4 : 0.1
  })
  rocks.forEach(m => {
    m.visible = !isMobile
    const { x, y, sp, ph, amp, rs } = m.userData
    m.position.set(x + Math.sin(t * sp * 0.7 + ph) * amp * 0.8, y + Math.sin(t * sp + ph) * amp, 40)
    m.rotation.z = Math.sin(t * sp * 0.5 + ph) * rs
  })
  renderer.render(scene, camera)
}
if (renderer) loop()