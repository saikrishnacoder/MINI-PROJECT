import * as THREE from 'three'
import { directionFromAngles, LIGHT_RIG } from './environment.js'

/**
 * Procedural anisotropic gold for the meridian.
 *
 * The metal is not a texture: the highlight is computed with an anisotropic GGX
 * lobe whose tangent follows the polishing direction, and the surface carries
 * micro-ridges that break the highlight into moving streaks. Both change with
 * the view vector, so orbiting the camera re-lights the gold rather than sliding
 * a flat map across it.
 */

const vertexShader = /* glsl */ `
  uniform vec3 uTangent;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`

const fragmentShader = /* glsl */ `
  uniform float uTime;
  uniform vec3 uTangent;
  uniform vec3 uGold;
  uniform vec3 uGoldDark;
  uniform vec3 uKeyDir;
  uniform vec3 uKeyColor;
  uniform vec3 uFillDir;
  uniform vec3 uFillColor;
  uniform vec3 uRimDir;
  uniform vec3 uRimColor;
  uniform float uRidgeFrequency;
  uniform float uRidgeScale;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  const float PI = 3.14159265359;

  float ggxAnisotropic(float NoH, float ToH, float BoH, float at, float ab) {
    float a2 = at * ab;
    vec3 d = vec3(ab * ToH, at * BoH, a2 * NoH);
    float d2 = max(dot(d, d), 1e-7);
    float b2 = a2 / d2;
    return a2 * b2 * b2 / PI;
  }

  vec3 fresnelSchlick(vec3 f0, float cosTheta) {
    return f0 + (1.0 - f0) * pow(clamp(1.0 - cosTheta, 0.0, 1.0), 5.0);
  }

  float ridgeHeight(float x) {
    return sin(x) + 0.45 * sin(x * 2.17 + 1.3) + 0.22 * sin(x * 4.63 + 0.4);
  }

  float ridgeSlope(float x) {
    return cos(x) + 0.9765 * cos(x * 2.17 + 1.3) + 1.0186 * cos(x * 4.63 + 0.4);
  }

  vec3 shadeAniso(vec3 N, vec3 T, vec3 B, vec3 V, vec3 L, vec3 lightColor, float at, float ab) {
    float NoL = dot(N, L);
    if (NoL <= 0.0) return vec3(0.0);

    vec3 H = normalize(L + V);
    float NoV = max(dot(N, V), 1e-4);
    float NoH = clamp(dot(N, H), 1e-4, 1.0);
    float VoH = max(dot(V, H), 0.0);

    vec3 F = fresnelSchlick(uGold, VoH);
    float D = ggxAnisotropic(NoH, dot(T, H), dot(B, H), at, ab);
    float vis = 0.5 / (max(NoL, 0.0) + NoV + 1e-4);

    return D * F * vis * lightColor * max(NoL, 0.0);
  }

  void main() {
    vec3 T = normalize(uTangent - vWorldNormal * dot(uTangent, vWorldNormal));
    vec3 B = normalize(cross(vWorldNormal, T));
    vec3 V = normalize(cameraPosition - vWorldPos);

    float ridgeCoord = dot(vWorldPos, T) * uRidgeFrequency;
    float slope = ridgeSlope(ridgeCoord);
    vec3 N = normalize(vWorldNormal - B * slope * uRidgeScale);

    // Slow polish shimmer: roughness breathes along the ridge, never uniform.
    float micro = 0.5 + 0.5 * sin(ridgeHeight(ridgeCoord) * 1.7 + uTime * 0.85);
    float at = mix(0.16, 0.27, micro);
    float ab = mix(0.3, 0.44, micro);

    vec3 color = shadeAniso(N, T, B, V, uKeyDir, uKeyColor, at, ab);
    color += shadeAniso(N, T, B, V, uFillDir, uFillColor, at * 1.4, ab * 1.2);
    color += shadeAniso(N, T, B, V, uRimDir, uRimColor, at * 0.9, ab * 0.8);
    color *= 1.0 + 0.16 * micro;

    float NoV = max(dot(N, V), 1e-4);
    float fres = pow(1.0 - NoV, 3.0);
    color += mix(uGoldDark, uGold, fres) * (0.3 + 0.7 * fres) * 0.9;
    color += uGold * 0.16 * (0.3 + 0.7 * max(dot(N, uKeyDir), 0.0));
    color += uGoldDark * 0.12;

    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

const KEY_DIR = directionFromAngles(LIGHT_RIG.key.azimuth, LIGHT_RIG.key.elevation)
const FILL_DIR = directionFromAngles(LIGHT_RIG.fill.azimuth, LIGHT_RIG.fill.elevation)
const RIM_DIR = directionFromAngles(LIGHT_RIG.rim.azimuth, LIGHT_RIG.rim.elevation)

const KEY_COLOR = new THREE.Color(LIGHT_RIG.key.color).multiplyScalar(LIGHT_RIG.key.intensity)
const FILL_COLOR = new THREE.Color(LIGHT_RIG.fill.color).multiplyScalar(LIGHT_RIG.fill.intensity)
const RIM_COLOR = new THREE.Color(LIGHT_RIG.rim.color).multiplyScalar(LIGHT_RIG.rim.intensity)

/**
 * @param {object} [options]
 * @param {THREE.Vector3} [options.tangent] polishing direction in world space
 * @param {number} [options.ridgeFrequency] ridges per world unit
 * @param {number} [options.ridgeScale] bump depth
 * @returns {THREE.ShaderMaterial}
 */
export function createGoldMeridianMaterial({
  tangent = new THREE.Vector3(0, 1, 0),
  ridgeFrequency = 240,
  ridgeScale = 0.007,
} = {}) {
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uTangent: { value: tangent.clone().normalize() },
      uGold: { value: new THREE.Color(0xffc94d) },
      uGoldDark: { value: new THREE.Color(0x4a2c0a) },
      uKeyDir: { value: KEY_DIR.clone() },
      uKeyColor: { value: KEY_COLOR.clone() },
      uFillDir: { value: FILL_DIR.clone() },
      uFillColor: { value: FILL_COLOR.clone() },
      uRimDir: { value: RIM_DIR.clone() },
      uRimColor: { value: RIM_COLOR.clone() },
      uRidgeFrequency: { value: ridgeFrequency },
      uRidgeScale: { value: ridgeScale },
    },
  })
}
