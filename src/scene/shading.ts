import { ColorManagement } from 'three';

// Colours go to the screen exactly as written. This has to run before any Color is made.
ColorManagement.enabled = false;

/** Shared GLSL: flat three-tone cubes and a crisp shadow projected on the floor. */
export const ROTATE = /* glsl */ `
mat3 rotY(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}
mat3 rotX(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}
`;

export const FRAGMENT = /* glsl */ `
precision highp float;
uniform float uShadow;uniform vec3 uShade;
varying vec3 vColor;varying vec3 vNormal;varying vec2 vUv2;
void main(){
  if(uShadow>.5){gl_FragColor=vec4(uShade,1.);return;}
  vec3 n=normalize(vNormal);
  float light=.80+.24*max(n.y,0.)-.10*max(-n.y,0.)+.10*n.z-.20*n.x;
  vec2 e=min(vUv2,1.-vUv2);
  float line=smoothstep(0.,.10,min(e.x,e.y));
  gl_FragColor=vec4(vColor*light*mix(.93,1.,line),1.);
}`;

/** Shadows fall to the right and slightly back. */
export const PROJECT = /* glsl */ `
vec3 onFloor(vec3 p){return vec3(p.x+p.y*.62,0.,p.z-p.y*.34);}
`;

export const rgb = (hex: number): [number, number, number] => [
  ((hex >> 16) & 255) / 255,
  ((hex >> 8) & 255) / 255,
  (hex & 255) / 255,
];

/** Small seeded generator, so a job always falls apart the same way. */
export function random(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x9e3779b9) >>> 0;
    let t = s ^ (s >>> 16);
    t = Math.imul(t, 0x21f0aaad);
    t ^= t >>> 15;
    t = Math.imul(t, 0x735a2d97);
    return ((t ^ (t >>> 15)) >>> 0) / 4294967296;
  };
}
