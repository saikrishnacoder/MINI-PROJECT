import * as THREE from 'three'
import { createGoldMeridianMaterial } from './goldMeridian.js'
import {
  createBackdropTexture,
  createContactShadowTexture,
  createSunrayDialTexture,
} from './textures.js'

/**
 * The piece. Built from lathed profiles and boxes rather than a downloaded GLB,
 * so the macro shot has real bevels to catch light and no asset to load.
 *
 * Local frame: the dial faces +Z, 12 o'clock is +Y, 3 o'clock is +X.
 */

const DIAL_Z = 0.1

/**
 * @param {[number, number][]} points
 * @returns {THREE.LatheGeometry}
 */
function latheFacingViewer(points) {
  const geometry = new THREE.LatheGeometry(
    points.map(([x, y]) => new THREE.Vector2(x, y)),
    128,
  )
  geometry.rotateX(Math.PI / 2)
  geometry.computeVertexNormals()
  return geometry
}

/**
 * @param {number} radius
 * @param {number} height
 * @param {number} depth
 * @param {THREE.Material} material
 * @returns {THREE.Mesh}
 */
function marker(radius, height, depth, material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.042, height, depth), material)
  mesh.castShadow = true
  return mesh
}

/**
 * @param {number} length
 * @param {number} width
 * @param {number} thickness
 * @param {THREE.Material} material
 * @returns {THREE.Mesh}
 */
function hand(length, width, thickness, material) {
  const geometry = new THREE.BoxGeometry(width, length, thickness)
  geometry.translate(0, length / 2 - width * 0.4, 0)
  const mesh = new THREE.Mesh(geometry, material)
  mesh.castShadow = true
  return mesh
}

/**
 * @param {THREE.WebGLRenderer} renderer
 * @returns {{group: THREE.Group, crownRoll: THREE.Group, crownAnchor: THREE.Object3D, goldMaterials: THREE.ShaderMaterial[], sapphire: THREE.MeshPhysicalMaterial, dial: THREE.Mesh, dispose: () => void}}
 */
export function buildWatch(renderer) {
  const group = new THREE.Group()
  group.position.z = 0

  const disposables = []

  const track = (material) => {
    disposables.push(material)
    for (const value of Object.values(material)) {
      if (value?.isTexture) disposables.push(value)
    }
    return material
  }

  const steel = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xd2d6dc,
      metalness: 1,
      roughness: 0.17,
      envMapIntensity: 1.15,
      clearcoat: 0.25,
      clearcoatRoughness: 0.12,
    }),
  )

  const brushedSteel = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x9aa0a8,
      metalness: 1,
      roughness: 0.36,
      envMapIntensity: 1,
    }),
  )

  const dialTexture = createSunrayDialTexture(renderer)
  disposables.push(dialTexture)
  const dialMaterial = track(
    new THREE.MeshStandardMaterial({
      map: dialTexture,
      metalness: 0.34,
      roughness: 0.42,
      envMapIntensity: 1.35,
    }),
  )

  const lume = track(
    new THREE.MeshStandardMaterial({
      color: 0xe8e2cf,
      emissive: 0x6c614a,
      emissiveIntensity: 0.35,
      roughness: 0.55,
      metalness: 0,
    }),
  )

  // --- Case: closed lathe profile with a chamfered top edge -----------------
  const caseProfile = [
    [0.7, -0.19],
    [0.955, -0.145],
    [1.0, -0.03],
    [0.995, 0.085],
    [0.945, 0.155],
    [0.9, 0.168],
    [0.845, 0.14],
    [0.82, 0.06],
    [0.8, -0.06],
    [0.7, -0.19],
  ]
  const caseGeometry = latheFacingViewer(caseProfile)
  const caseMesh = new THREE.Mesh(caseGeometry, brushedSteel)
  caseMesh.castShadow = true
  caseMesh.receiveShadow = true
  group.add(caseMesh)
  disposables.push(caseGeometry)

  // Polished bezel ring, the brightest edge in the frame.
  const bezelProfile = [
    [0.845, 0.135],
    [0.9, 0.168],
    [0.965, 0.15],
    [0.99, 0.115],
    [0.975, 0.075],
    [0.845, 0.075],
    [0.845, 0.135],
  ]
  const bezelGeometry = latheFacingViewer(bezelProfile)
  const bezel = new THREE.Mesh(bezelGeometry, steel)
  bezel.castShadow = true
  group.add(bezel)
  disposables.push(bezelGeometry)

  // Rehaut, the sloped inner wall under the crystal.
  const rehaut = new THREE.Mesh(
    new THREE.CylinderGeometry(0.845, 0.82, 0.07, 128, 1, true),
    track(
      new THREE.MeshStandardMaterial({
        color: 0x1b1f26,
        metalness: 0.9,
        roughness: 0.32,
        side: THREE.DoubleSide,
      }),
    ),
  )
  rehaut.rotation.x = Math.PI / 2
  rehaut.position.z = 0.105
  group.add(rehaut)
  disposables.push(rehaut.geometry)

  // --- Dial ----------------------------------------------------------------
  const dialGeometry = new THREE.CircleGeometry(0.83, 160)
  const dial = new THREE.Mesh(dialGeometry, dialMaterial)
  dial.position.z = DIAL_Z
  group.add(dial)
  disposables.push(dialGeometry)

  // --- Applied markers -----------------------------------------------------
  const markerRadius = 0.63
  for (let hour = 1; hour < 12; hour += 1) {
    const angle = (hour / 12) * Math.PI * 2
    const mesh = marker(markerRadius, hour % 3 === 0 ? 0.135 : 0.1, 0.024, lume)
    mesh.position.set(
      Math.sin(angle) * markerRadius,
      Math.cos(angle) * markerRadius,
      DIAL_Z + 0.022,
    )
    mesh.rotation.z = -angle
    group.add(mesh)
  }

  // --- Gold meridian at 12: baton, radial line, rehaut arc ------------------
  const goldMaterials = []
  const goldBatonMaterial = createGoldMeridianMaterial({
    tangent: new THREE.Vector3(0, 1, 0),
    ridgeFrequency: 240,
    ridgeScale: 0.007,
  })
  const goldLineMaterial = createGoldMeridianMaterial({
    tangent: new THREE.Vector3(0, 1, 0),
    ridgeFrequency: 320,
    ridgeScale: 0.005,
  })
  const goldArcMaterial = createGoldMeridianMaterial({
    tangent: new THREE.Vector3(1, 0, 0),
    ridgeFrequency: 260,
    ridgeScale: 0.006,
  })
  goldMaterials.push(goldBatonMaterial, goldLineMaterial, goldArcMaterial)

  const goldBatonGeometry = new THREE.BoxGeometry(0.062, 0.2, 0.03)
  const goldBaton = new THREE.Mesh(goldBatonGeometry, goldBatonMaterial)
  goldBaton.position.set(0, 0.63, DIAL_Z + 0.028)
  goldBaton.castShadow = true
  group.add(goldBaton)
  disposables.push(goldBatonGeometry)

  const goldLineGeometry = new THREE.BoxGeometry(0.016, 0.5, 0.006)
  const goldLine = new THREE.Mesh(goldLineGeometry, goldLineMaterial)
  goldLine.position.set(0, 0.29, DIAL_Z + 0.012)
  group.add(goldLine)
  disposables.push(goldLineGeometry)

  const goldArcGeometry = new THREE.TorusGeometry(0.79, 0.014, 12, 96, 0.42)
  const goldArc = new THREE.Mesh(goldArcGeometry, goldArcMaterial)
  goldArc.position.z = DIAL_Z + 0.02
  goldArc.rotation.z = Math.PI / 2 - 0.21
  group.add(goldArc)
  disposables.push(goldArcGeometry)

  const handMetal = track(
    new THREE.MeshStandardMaterial({
      color: 0xdfe3ea,
      metalness: 0.95,
      roughness: 0.26,
      envMapIntensity: 1.4,
    }),
  )

  // --- Hands, set to 10:08 ------------------------------------------------
  const hourHand = hand(0.44, 0.05, 0.022, handMetal)
  hourHand.position.z = DIAL_Z + 0.04
  hourHand.rotation.z = -((10 + 8 / 60) / 12) * Math.PI * 2
  group.add(hourHand)

  const hourLume = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.3, 0.004), lume)
  hourLume.position.set(0, 0.23, 0.014)
  hourHand.add(hourLume)

  const minuteHand = hand(0.64, 0.036, 0.02, handMetal)
  minuteHand.position.z = DIAL_Z + 0.058
  minuteHand.rotation.z = -(8 / 60) * Math.PI * 2
  group.add(minuteHand)

  const minuteLume = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.46, 0.004), lume)
  minuteLume.position.set(0, 0.34, 0.013)
  minuteHand.add(minuteLume)

  const secondMaterial = track(
    new THREE.MeshStandardMaterial({ color: 0xd8ab55, metalness: 1, roughness: 0.24 }),
  )
  const secondHand = hand(0.68, 0.012, 0.012, secondMaterial)
  secondHand.position.z = DIAL_Z + 0.072
  secondHand.rotation.z = -(41 / 60) * Math.PI * 2
  group.add(secondHand)

  const counterweight = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.13, 0.012), secondMaterial)
  counterweight.position.set(0, -0.055, DIAL_Z + 0.072)
  counterweight.rotation.z = secondHand.rotation.z
  group.add(counterweight)

  const centreCap = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 32), steel)
  centreCap.rotation.x = Math.PI / 2
  centreCap.position.z = DIAL_Z + 0.085
  group.add(centreCap)
  disposables.push(centreCap.geometry)

  // --- Crown at 3 o'clock -------------------------------------------------
  const crownPivot = new THREE.Group()
  crownPivot.position.set(0.93, 0, 0)
  crownPivot.rotation.z = -Math.PI / 2
  group.add(crownPivot)

  const crownRoll = new THREE.Group()
  crownPivot.add(crownRoll)

  const crownBodyGeometry = new THREE.CylinderGeometry(0.125, 0.125, 0.16, 48)
  const crownBody = new THREE.Mesh(crownBodyGeometry, steel)
  crownBody.position.y = 0.08
  crownBody.castShadow = true
  crownRoll.add(crownBody)
  disposables.push(crownBodyGeometry)

  const fluteGeometry = new THREE.BoxGeometry(0.022, 0.15, 0.03)
  const fluteMaterial = steel
  const fluteCount = 24
  const flutes = new THREE.InstancedMesh(fluteGeometry, fluteMaterial, fluteCount)
  const dummy = new THREE.Object3D()
  for (let i = 0; i < fluteCount; i += 1) {
    const angle = (i / fluteCount) * Math.PI * 2
    dummy.position.set(Math.cos(angle) * 0.122, 0.08, Math.sin(angle) * 0.122)
    dummy.rotation.set(0, -angle, 0)
    dummy.updateMatrix()
    flutes.setMatrixAt(i, dummy.matrix)
  }
  flutes.castShadow = true
  crownRoll.add(flutes)
  disposables.push(fluteGeometry)

  const crownCapGeometry = new THREE.CylinderGeometry(0.1, 0.1, 0.02, 40)
  const crownCap = new THREE.Mesh(crownCapGeometry, steel)
  crownCap.position.y = 0.168
  crownRoll.add(crownCap)
  disposables.push(crownCapGeometry)

  const crownAnchor = new THREE.Object3D()
  crownAnchor.position.set(0, 0.15, 0)
  crownPivot.add(crownAnchor)

  // --- Lugs and strap stubs, fading out of the macro depth of field --------
  const leather = track(
    new THREE.MeshStandardMaterial({ color: 0x1a1210, roughness: 0.72, metalness: 0.06 }),
  )
  for (const sign of [1, -1]) {
    for (const side of [1, -1]) {
      const lug = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.18), brushedSteel)
      lug.position.set(side * 0.42, sign * 0.9, -0.01)
      lug.rotation.x = sign * 0.1
      group.add(lug)
      disposables.push(lug.geometry)
    }

    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.55, 0.12), leather)
    strap.position.set(0, sign * 1.18, -0.2)
    strap.rotation.x = sign * 0.45
    group.add(strap)
    disposables.push(strap.geometry)
  }

  // --- Sapphire: transmission, real thickness, ior 1.77 -------------------
  const crystalProfile = []
  const domeSteps = 14
  for (let i = 0; i <= domeSteps; i += 1) {
    const t = (i / domeSteps) * (Math.PI / 2)
    crystalProfile.push([0.8 * Math.sin(t), 0.152 + 0.098 * Math.cos(t)])
  }
  crystalProfile.push([0.8, 0.145])
  crystalProfile.push([0.002, 0.145])

  const crystalGeometry = latheFacingViewer(crystalProfile)
  const sapphire = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 0,
      roughness: 0.035,
      transmission: 1,
      thickness: 0.35,
      ior: 1.77,
      attenuationColor: new THREE.Color(0xbdd4ff),
      attenuationDistance: 3.2,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      envMapIntensity: 1.35,
      specularIntensity: 1,
    }),
  )
  const crystal = new THREE.Mesh(crystalGeometry, sapphire)
  crystal.renderOrder = 2
  group.add(crystal)
  disposables.push(crystalGeometry)

  // --- Bench dressing -----------------------------------------------------
  const backdropTexture = createBackdropTexture(renderer)
  disposables.push(backdropTexture)
  const backdropMaterial = track(
    new THREE.MeshStandardMaterial({
      map: backdropTexture,
      roughness: 0.95,
      metalness: 0,
      color: 0x3a3a3a,
    }),
  )
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(16, 10), backdropMaterial)
  backdrop.position.set(0, 0, -3.2)
  backdrop.receiveShadow = true
  group.add(backdrop)
  disposables.push(backdrop.geometry)

  const shadowTexture = createContactShadowTexture()
  disposables.push(shadowTexture)
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.6, 4.6),
    track(
      new THREE.MeshBasicMaterial({
        map: shadowTexture,
        transparent: true,
        depthWrite: false,
        opacity: 0.75,
      }),
    ),
  )
  contactShadow.position.set(0, 0, -3.1)
  group.add(contactShadow)
  disposables.push(contactShadow.geometry)

  return {
    group,
    crownRoll,
    crownAnchor,
    goldMaterials,
    sapphire,
    dial,
    dispose() {
      for (const item of disposables) item.dispose?.()
      group.clear()
    },
  }
}
