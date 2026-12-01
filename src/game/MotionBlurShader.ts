import * as THREE from 'three';

export const RadialMotionBlurShader = {
  uniforms: {
    tDiffuse: { value: null },
    uIntensity: { value: 0.0 },
    uCenter: { value: new THREE.Vector2(0.5, 0.45) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uIntensity;
    uniform vec2 uCenter;
    varying vec2 vUv;

    void main() {
      if (uIntensity <= 0.001) {
        gl_FragColor = texture2D(tDiffuse, vUv);
        return;
      }

      vec2 dir = vUv - uCenter;
      float dist = length(dir);
      float radialMask = smoothstep(0.16, 0.72, dist);
      float blurAmount = uIntensity * radialMask * 0.045;

      vec4 sum = vec4(0.0);
      const int SAMPLES = 8;
      for (int i = 0; i < SAMPLES; i++) {
        float t = float(i) / float(SAMPLES - 1) - 0.5;
        vec2 sampleUv = clamp(vUv - dir * (t * blurAmount), 0.001, 0.999);
        sum += texture2D(tDiffuse, sampleUv);
      }
      vec4 blurred = sum / float(SAMPLES);

      if (uIntensity > 0.45) {
        float chroma = (uIntensity - 0.45) * radialMask * 0.008;
        float r = texture2D(tDiffuse, clamp(vUv - dir * chroma, 0.001, 0.999)).r;
        float b = texture2D(tDiffuse, clamp(vUv + dir * chroma, 0.001, 0.999)).b;
        blurred.r = mix(blurred.r, r, 0.55);
        blurred.b = mix(blurred.b, b, 0.55);
      }

      gl_FragColor = blurred;
    }
  `,
};
