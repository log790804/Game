// 子彈、彗星、光圈、火焰等大量小圖形：一次繪製完成，形狀由著色器算出。
import { GLSL } from '@/shared/pixel/stage'
import { RAMPS } from '@/shared/pixel/fx'

const MAX = 900
export const TYPE = { shot: 0, bullet: 1, ring: 2, comet: 3, core: 4, flame: 5, warn: 6, bar: 7, orb: 8, missile: 9 }
export const HUE = { fire: 0, ice: 1, foe: 2, gold: 3 }
const FOE = ['#ffffff', '#ffb0f0', '#ff3fa0', '#5a0f5a']

export function createShapes(stage, z) {
  const { THREE, scene, ppm } = stage
  const geo = new THREE.InstancedBufferGeometry()
  const unit = new THREE.PlaneGeometry(1, 1)
  geo.index = unit.index
  geo.setAttribute('position', unit.attributes.position)
  const attr = (name) => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage)
    geo.setAttribute(name, a)
    return a
  }
  const aBox = attr('iBox')
  const aInfo = attr('iInfo')
  geo.instanceCount = 0
  const ramps = [RAMPS.fire, RAMPS.ice, FOE, RAMPS.gold].flat().map((c) => new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace))
  const time = { value: 0 }
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { ppm: { value: ppm }, time, ramps: { value: ramps } },
    vertexShader: `attribute vec4 iBox, iInfo; uniform float ppm; varying vec2 p, s; varying vec4 f;
      void main(){ s = iBox.zw; p = position.xy*s; f = iInfo; float a = iInfo.w, k = cos(a), n = sin(a); vec2 q = vec2(p.x*k - p.y*n, p.x*n + p.y*k);
        gl_Position = projectionMatrix*viewMatrix*vec4((floor(iBox.xy*ppm + .5) + q)/ppm, 0., 1.); }`,
    fragmentShader: `varying vec2 p, s; varying vec4 f; uniform float time; uniform vec3 ramps[16]; ${GLSL}
      vec3 pal(float i){ int b = int(f.y + .5)*4 + int(i); for (int k = 0; k < 16; k++) if (k == b) return ramps[k]; return ramps[0]; }
      const vec3 INK = vec3(.07, .04, .14);
      void main(){ int type = int(f.x + .5); float v = f.z, r = length(p), R = s.x*.5; vec3 c = INK; float a = 1.;
        if (type == 0) { float d = length(vec2(p.x, max(abs(p.y) - s.y*.5 + R, 0.)))/R; if (d > 1.) discard; c = d < .5 ? pal(0.) : d < .8 ? pal(1.) : pal(2.); a = .8; }
        else if (type == 1) { float d = r/R; if (d > 1.) discard; float q = .08*sin(time*22.); c = d < .42 + q ? pal(0.) : d < .62 + q ? pal(1.) : d < .84 ? pal(2.) : pal(3.); }
        else if (type == 2) { float w = 1.6 + v*1.5; float n = vnoise(vec2(atan(p.y, p.x)*4., time*9.)); float e = R - 3. + n*2.; if (abs(r - e) > w || n < .22) { if (r < e && bayer(gl_FragCoord.xy) > .3 - v*.25) { c = pal(2.)*.4; a = 0.; } else discard; } else c = r > e ? pal(1.) : pal(0.); }
        else if (type == 3) { vec2 q = p + vec2(0., s.y*.5 - R); float h = q.y/(s.y - R); float w = R*(h < 0. ? sqrt(max(0., 1. - h*h*(s.y - R)*(s.y - R)/(R*R))) : 1. - h); float n = vnoise(vec2(p.x*.35 + v, p.y*.22 - time*17. + v)); w *= .75 + n*.5*step(0., h) + .25*step(h, 0.);
          float d = abs(q.x)/max(w, .01); if (d > 1.) discard; float k = d*.6 + max(h, 0.)*.75 + n*.25; float rk = length(q)/R; if (rk < .52) { c = q.x*.6 - q.y < R*.02 ? vec3(.23, .14, .32) : vec3(.5, .36, .52); } else c = k < .42 ? pal(0.) : k < .66 ? pal(1.) : k < .95 ? pal(2.) : pal(3.); }
        else if (type == 4) { if (r > R) discard; c = r < R*.6 ? vec3(1.) : pal(2.); }
        else if (type == 5) { float h = .5 - p.y/s.y; float w = R*(1. - h)*(.75 + .4*vnoise(vec2(time*24., p.y*.4 + v*9.))); float d = abs(p.x)/max(w, .01); if (d > 1. || h > v) discard; float k = d*.5 + h; c = k < .45 ? pal(0.) : k < .8 ? pal(1.) : pal(2.); a = .7; }
        else if (type == 6) { float h = p.y/s.y + .5; float w = R*h; if (abs(p.x) > w || fract(time*7.) < .35) discard; c = abs(p.x) > w - 2.5 || h > .8 ? pal(2.) : pal(0.); }
        else if (type == 7) { vec2 q = abs(p) - s*.5; if (max(q.x, q.y) > -1.) c = INK; else if (p.x/s.x + .5 < v) c = p.y > s.y*.12 ? pal(0.) : pal(2.); else c = vec3(.2, .13, .32); }
        else if (type == 8) { float d = r/R; float g = pow(max(0., 1. - d), 1.8); if (d < .3) c = pal(0.); else if (d < .42) c = pal(1.); else { g = ditherStep(g*1.5, 6.); if (g <= 0.) discard; c = pal(2.)*g; a = g*.3; } }
        else { float h = p.y/s.y + .5; float w = h > .72 ? R*(1. - h)/.28 : h < .25 ? R : R*.6; if (abs(p.x) > w) discard; c = h > .72 ? pal(1.) : p.x < -R*.1 ? vec3(.95) : vec3(.62, .58, .74); }
        gl_FragColor = vec4(c, a); }`
  }))
  mesh.frustumCulled = false
  mesh.renderOrder = z
  scene.add(mesh)
  let n = 0
  return {
    begin(dt) { n = 0; time.value = (time.value + dt) % 1000 },
    // 位置為公尺，寬高為像素
    add(type, hue, x, y, w, h = w, v = 0, rot = 0) {
      if (n >= MAX) return
      aBox.setXYZW(n, x, y, w, h)
      aInfo.setXYZW(n, type, hue, v, rot)
      n += 1
    },
    end() { geo.instanceCount = n; aBox.needsUpdate = aInfo.needsUpdate = true }
  }
}
