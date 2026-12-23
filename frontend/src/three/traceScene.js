import { dependencyField } from './dependencyField.js'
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
  attribute vec3 destination;
  uniform float clock;
  uniform float density;
  uniform float selected;
  uniform float changed;
  uniform float live;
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
    float morph = smoothstep(0.0, 1.0, live);
    p = mix(p, destination, morph);
    float flash = pow(0.5+0.5*cos(t+clock*0.73),22.0);
    float highlight = selected < 0.0 ? 0.0 : pow(0.5+0.5*cos(t-selected),14.0);
    float strength = (0.94+0.14*wave + flash*(1.5+changed) + highlight*1.7) * (1.0 - morph);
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
const networkVertexShader = `
  attribute vec3 tint;
  uniform float live;
  attribute vec3 meta;
  uniform float clock;
  uniform float density;
  uniform float focus;
  varying vec3 light;
  void main(){
    vec3 p = position;
    float edge = step(2.5, meta.x);
    p.xy = mix(p.xy * 0.72, p.xy, meta.z * 0.35 + 0.65);
    p.z += mix(7.0, 3.0, edge) * sin(clock*1.35 + meta.z*6.283);
    p.y += mix(3.0, 2.0, edge) * cos(clock*1.05 + meta.z*6.283);
    float weight = focus < -0.5 ? mix(0.74, 0.46, edge) : mix(abs(meta.x-focus) < 0.5 ? 1.0 : 0.16, 0.3, edge);
    float pulse = 0.68 + 0.32 * sin(clock*(2.4 + edge) + meta.z*12.566);
    light = smoothstep(0.28, 0.98, live) * tint * weight * (0.52 + meta.y*0.58) * pulse;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = max(1.0, density * mix(2.6, 5.2, clamp(meta.y - 1.0, 0.0, 1.0)));
  }
`

export function mountTrace(host, context, settings, unavailable) {
  const compact = host.clientWidth < 500 || navigator.hardwareConcurrency <= 4
  const field = traceField(compact)
  const frameInterval = 1000 / (compact ? 24 : 30)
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
    live: { value: 0 },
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

  const networkUniforms = {
    clock: uniforms.clock,
    density: uniforms.density,
    focus: { value: -1 },
    live: uniforms.live,
  }
  let networkGeometry = null
  let networkMaterial = null
  let network = null
  if (settings.current.graph) {
    const particles = dependencyField(settings.current.graph)
    // Distribute the larger sculpture across the graph once, then interpolate on the GPU.
    const destinations = new Float32Array(field.position.length)
    for (let i = 0; i < destinations.length; i++) {
      destinations[i] = particles.position[i % particles.position.length]
    }
    geometry.setAttribute('destination', new BufferAttribute(destinations, 3))
    networkGeometry = new BufferGeometry()
    networkGeometry.setAttribute('position', new BufferAttribute(particles.position, 3))
    networkGeometry.setAttribute('tint', new BufferAttribute(particles.tint, 3))
    networkGeometry.setAttribute('meta', new BufferAttribute(particles.meta, 3))
    networkMaterial = new ShaderMaterial({
      vertexShader: networkVertexShader,
      fragmentShader,
      uniforms: networkUniforms,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    })
    network = new Points(networkGeometry, networkMaterial)
    network.visible = false
    scene.add(network)
  }

  host.append(canvas)
  let x = 0,
    y = 0,
    frame = 0,
    last = 0,
    visible = false,
    blend = Number(settings.current.live)
  const render = () => {
    uniforms.selected.value = settings.current.selected
    uniforms.changed.value = Number(settings.current.changed)
    uniforms.live.value = blend
    networkUniforms.focus.value = settings.current.live ? settings.current.focus : -1
    if (network) network.visible = blend > 0.01
    cloud.visible = blend < 1
    renderer.render(scene, camera)
  }
  const tick = (time) => {
    frame = requestAnimationFrame(tick)
    if (time - last < frameInterval - 1) return
    const elapsed = Math.min((time - last) / 1000, 0.08)
    last = time
    uniforms.clock.value += elapsed * (settings.current.changed ? 1.55 : 1)
    const target = settings.current.live ? 1 : 0
    blend += (target - blend) * (1 - Math.exp(-elapsed * 5.2))
    if (Math.abs(target - blend) < 0.001) blend = target
    cloud.rotation.y +=
      (x * 0.19 * (1 - blend) +
        0.055 * Math.sin(uniforms.clock.value * 0.63) * (1 - blend) -
        cloud.rotation.y) *
      0.09
    cloud.rotation.x += (y * 0.15 * (1 - blend) - cloud.rotation.x) * 0.09
    render()
  }
  function manage() {
    cancelAnimationFrame(frame)
    if (!visible || document.hidden) return
    if (settings.current.paused) {
      blend = Number(settings.current.live)
      render()
      return
    }
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    manage()
  })
  const scale = () => {
    const pixelRatio = Math.min(compact ? 1.25 : 1.5, devicePixelRatio || 1)
    const width = Math.min(compact ? 640 : 1024, Math.round(host.clientWidth * pixelRatio))
    const height = Math.round(width * 0.8)
    if (!width || (width === canvas.width && height === canvas.height)) return
    renderer.setSize(width, height, false)
    uniforms.density.value = Math.max(0.8, width / 540)
    if (visible && !document.hidden) render()
  }
  const resize = new ResizeObserver(scale)
  const move = (e) => {
    if (!visible || settings.current.paused || settings.current.live || e.pointerType === 'touch')
      return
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
      networkGeometry?.dispose()
      networkMaterial?.dispose()
      renderer.dispose()
      canvas.remove()
    },
  }
}
