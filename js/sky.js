// The sky: a Schwarzschild black hole with a thin accretion disk, ray-traced
// per pixel. Each ray is a photon path integrated backwards from the camera.
//
// In units of the Schwarzschild radius, a photon follows
//     d2r/dl2 = -(3/2) h^2 r / |r|^5 ,   h = |r x dr/dl|
// which reproduces the photon sphere at 1.5 and a shadow of radius 2.6.
// The disk is flat, thin and Keplerian. No spin, no real gas dynamics.

import * as THREE from 'three';

const vertex = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position = p.xyww;
  }
`;

const fragment = /* glsl */ `
  precision highp float;
  varying vec3 vDir;
  uniform vec3 uCam;
  uniform vec3 uHole;
  uniform float uRs;
  uniform vec3 uAxis;
  uniform vec3 uE1;
  uniform vec3 uE2;
  uniform float uTime;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float noise(vec3 x) {
    vec3 i = floor(x), f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x),
                   mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x),
                   mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) {
    float a = 0.5, s = 0.0;
    for (int i = 0; i < 4; i++) { s += a * noise(p); p *= 2.07; a *= 0.5; }
    return s;
  }

  vec3 starLayer(vec3 d, float scale, float cut) {
    vec3 g = d * scale, id = floor(g), f = fract(g) - 0.5;
    float h = hash(id);
    if (h < cut) return vec3(0.0);
    vec3 o = (vec3(hash(id + 1.3), hash(id + 2.7), hash(id + 4.1)) - 0.5) * 0.6;
    float s = smoothstep(0.11, 0.0, length(f - o));
    vec3 tint = mix(vec3(1.0, 0.82, 0.66), vec3(0.72, 0.84, 1.0), hash(id + 7.7));
    return s * s * tint * (0.4 + 2.6 * hash(id + 9.1));
  }
  vec3 stars(vec3 d) {
    vec3 c = starLayer(d, 70.0, 0.972) * 1.5 + starLayer(d, 150.0, 0.962) + starLayer(d, 310.0, 0.95) * 0.5;
    float band = fbm(d * 3.2 + 4.0) * smoothstep(0.55, 0.0, abs(dot(d, normalize(vec3(0.35, 0.86, 0.36)))));
    c += vec3(0.05, 0.06, 0.11) * band + vec3(0.09, 0.05, 0.08) * band * band;
    return c + vec3(0.004, 0.005, 0.011);
  }

  vec4 disk(vec3 hit, vec3 dir) {
    float r = length(hit);
    if (r < 2.7 || r > 10.5) return vec4(0.0);
    float ang = atan(dot(hit, uE2), dot(hit, uE1));
    float turn = ang + uTime * 1.9 * pow(r, -1.5);
    float streak = fbm(vec3(cos(turn) * r * 1.3, sin(turn) * r * 1.3, r * 2.6));
    streak = 0.35 + 1.3 * streak * streak;
    vec3 flow = normalize(cross(uAxis, hit));
    float doppler = 1.0 / (1.0 + sqrt(0.5 / r) * dot(flow, dir));
    float heat = pow(3.0 / r, 1.9);
    float edge = smoothstep(2.7, 3.3, r) * smoothstep(10.5, 6.2, r);
    float glow = heat * edge * streak * doppler * doppler * doppler;
    vec3 col = mix(vec3(1.0, 0.30, 0.05), vec3(1.0, 0.86, 0.66), clamp(heat * doppler * 0.85, 0.0, 1.0));
    return vec4(col * glow * 2.6, clamp(edge * (0.45 + 0.55 * streak), 0.0, 0.96));
  }

  void main() {
    vec3 rd = normalize(vDir);
    vec3 ro = (uCam - uHole) / uRs;
    float along = -dot(ro, rd);
    vec3 near = ro + rd * along;
    float b = length(near);
    vec3 col = vec3(0.0);

    if (along > 0.0 && b < 17.0) {
      float reach = 20.0;
      vec3 p = ro + rd * max(along - sqrt(max(reach * reach - b * b, 0.0)), 0.0);
      vec3 v = rd;
      vec3 L = cross(p, v);
      float h2 = dot(L, L);
      float side = dot(p, uAxis);
      float seen = 0.0;
      bool swallowed = false;
      for (int i = 0; i < 110; i++) {
        float r2 = dot(p, p);
        if (r2 < 1.0) { swallowed = true; break; }
        if (r2 > 460.0 && dot(p, v) > 0.0) break;
        float r = sqrt(r2);
        float dt = clamp(0.14 * r, 0.035, 1.1);
        v += -1.5 * h2 * p / (r2 * r2 * r) * dt;
        vec3 q = p + v * dt;
        float s2 = dot(q, uAxis);
        if (s2 * side < 0.0) {
          vec4 d = disk(mix(p, q, side / (side - s2)), normalize(v));
          col += (1.0 - seen) * d.rgb * d.a;
          seen += (1.0 - seen) * d.a;
        }
        side = s2;
        p = q;
      }
      if (!swallowed) col += (1.0 - seen) * stars(normalize(v));
    } else {
      if (along > 0.0) rd = normalize(rd - normalize(near) * (2.0 / b));
      col = stars(rd);
    }

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createSky({ hole, radius, axis }) {
  const n = axis.clone().normalize();
  const e1 = new THREE.Vector3(1, 0, 0).cross(n).normalize();
  const e2 = n.clone().cross(e1).normalize();
  const material = new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    uniforms: {
      uCam: { value: new THREE.Vector3() },
      uHole: { value: hole.clone() },
      uRs: { value: radius },
      uAxis: { value: n.clone() },
      uE1: { value: e1 },
      uE2: { value: e2 },
      uTime: { value: 0 },
    },
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), material);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return {
    mesh,
    // Angle above the disk, measured from the telescope. Keep the apparent
    // position angle of the disk fixed as its normal rotates toward the eye.
    tilt(eye, degrees) {
      const axis = material.uniforms.uAxis.value;
      if (degrees == null) {
        axis.copy(n);
      } else {
        const view = eye.clone().sub(hole).normalize();
        const angle = THREE.MathUtils.degToRad(degrees);
        axis.copy(n).addScaledVector(view, -n.dot(view)).normalize();
        axis.multiplyScalar(Math.cos(angle)).addScaledVector(view, Math.sin(angle));
      }
      e1.set(1, 0, 0).cross(axis).normalize();
      e2.crossVectors(axis, e1).normalize();
    },
    update(camera, time) {
      mesh.position.copy(camera.position);
      material.uniforms.uCam.value.copy(camera.position);
      material.uniforms.uTime.value = time;
    },
  };
}
