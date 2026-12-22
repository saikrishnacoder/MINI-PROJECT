import { traceField } from './traceField.js'
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  OrthographicCamera,
  Points,
  Scene,
  ShaderMaterial,
  WebGLRenderer,
} from 'three'

// Each particle retains its position along the same closed path. A travelling
// band of light shows the direction of a change without rebuilding geometry.
const vertexShader = `
  attribute vec3 trace;
  attribute vec3 orbit;
  uniform float clock;
  uniform float density;
  uniform float selected;
  uniform float changed;
  varying vec3 light;
  void main(){
    float t = trace.x;
    vec3 p = position;
    float wave = sin(t*3.0-clock*0.9);
    float turn = orbit.z + 0.55*sin(0.75*clock + t*2.0) - 0.55*sin(t*2.0);
    float width = 46.0 + 12.0*sin(3.0*t+0.6);
    p.xy += orbit.xy * width * (cos(turn)-cos(orbit.z));
    p.z += width * (sin(turn)-sin(orbit.z));
    p.x += 10.0 * sin(clock*0.52+t*4.0) + p.z*0.08*wave;
    p.y += 11.0 * cos(clock*0.61+t*3.0);
    p.z += 20.0 * wave;
    float flash = pow(0.5+0.5*cos(t+clock*0.73),22.0);
    float highlight = selected < 0.0 ? 0.0 : pow(0.5+0.5*cos(t-selected),14.0);
    float strength = (0.94+0.14*wave + flash*(1.5+changed) + highlight*1.7);
    vec3 amber = mix(vec3(1.0,0.59,0.21), vec3(1.0,0.87,0.61), smoothstep(-90.0,150.0,p.z));
    light = amber * strength * trace.y;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.0);
    gl_PointSize = max(1.0, density * trace.z * (1.0 + 0.2*flash));
  }
`
const fragmentShader = `
  varying vec3 light;
  void main(){
    float mask=1.0-smoothstep(0.23,0.5,length(gl_PointCoord-0.5));
    gl_FragColor=vec4(light,mask);
  }
`

export function mountTrace(host, context, settings, unavailable) {
  const field = traceField()
  const renderer = new WebGLRenderer({ canvas: context.canvas, context })
  renderer.debug.onShaderError = unavailable
  const canvas = renderer.domElement
  const camera = new OrthographicCamera(-400, 400, 320, -320, 1, 1500)
  camera.position.z = 800
  const scene = new Scene()
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(field.position, 3))
  geometry.setAttribute('orbit', new BufferAttribute(field.orbit, 3))
  geometry.setAttribute('trace', new BufferAttribute(field.style, 3))
  const uniforms = {
    clock: { value: 0 },
    density: { value: 1 },
    selected: { value: -1 },
    changed: { value: 0 },
  }
  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  })
  const cloud = new Points(geometry, material)
  scene.add(cloud)
  host.append(canvas)
  let x = 0,
    y = 0,
    frame = 0,
    last = 0,
    visible = false
  const render = () => {
    uniforms.selected.value = settings.current.selected
    uniforms.changed.value = Number(settings.current.changed)
    renderer.render(scene, camera)
  }
  const tick = (time) => {
    frame = requestAnimationFrame(tick)
    if (time - last < 1000 / 32) return
    const elapsed = Math.min((time - last) / 1000, 0.08)
    last = time
    uniforms.clock.value += elapsed * (settings.current.changed ? 1.55 : 1)
    cloud.rotation.y +=
      (x * 0.19 + 0.055 * Math.sin(uniforms.clock.value * 0.63) - cloud.rotation.y) * 0.09
    cloud.rotation.x += (y * 0.15 - cloud.rotation.x) * 0.09
    render()
  }
  function manage() {
    cancelAnimationFrame(frame)
    if (visible && !document.hidden && !settings.current.paused) {
      last = performance.now()
      frame = requestAnimationFrame(tick)
    }
  }
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    manage()
  })
  const scale = () => {
    const width = Math.min(1240, Math.round(host.clientWidth * Math.min(2, devicePixelRatio || 1)))
    if (!width) return
    renderer.setSize(width, Math.round(width * 0.8), false)
    uniforms.density.value = Math.max(0.8, width / 540)
    render()
  }
  const resize = new ResizeObserver(scale)
  const move = (e) => {
    const bounds = host.getBoundingClientRect()
    x = ((e.clientX - bounds.left) / bounds.width) * 2 - 1
    y = ((e.clientY - bounds.top) / bounds.height) * 2 - 1
  }
  const reset = () => {
    x = 0
    y = 0
  }
  const parent = host.parentElement
  parent.addEventListener('pointermove', move)
  parent.addEventListener('pointerleave', reset)
  document.addEventListener('visibilitychange', manage)
  canvas.addEventListener('webglcontextlost', unavailable)
  resize.observe(host)
  visibility.observe(host)
  scale()
  return {
    manage,
    dispose() {
      cancelAnimationFrame(frame)
      resize.disconnect()
      visibility.disconnect()
      parent.removeEventListener('pointermove', move)
      parent.removeEventListener('pointerleave', reset)
      document.removeEventListener('visibilitychange', manage)
      canvas.removeEventListener('webglcontextlost', unavailable)
      geometry.dispose()
      material.dispose()
      renderer.dispose()
      canvas.remove()
    },
  }
}
