// Shared by the solid portrait and the surface samples.
uniform vec2 uFrame;   // clip units / capture pixel
uniform vec2 uLook;
uniform float uCenter;
uniform float uReveal;
uniform float uMotion;
varying vec2 vUv;
varying float vDepth;

vec3 projectSurface(vec3 pixel) {
  vUv = pixel.xy / 1080.;
  vDepth = pixel.z;
  vec2 xy = vec2(pixel.x-510., 400.-pixel.y);
  float head = 1.-smoothstep(613.,805.,pixel.y);
  float focal = 1950.;
  // Back-project through the reference camera. Neutral projection reproduces every UV.
  vec3 p = vec3(xy*(1.-pixel.z/focal),pixel.z + 73.);
  vec2 angle = uLook * vec2(.125,.079) * head * uMotion;
  vec2 c = cos(angle), s = sin(angle);
  p.xz = mat2(c.x,-s.x,s.x,c.x)*p.xz;
  p.yz = mat2(c.y,-s.y,s.y,c.y)*p.yz;
  p.z -= 73.;
  float zoom = 1.+.036*uMotion*(1.-smoothstep(.2,1.,uReveal));
  vec2 clip = p.xy * (focal/(focal-p.z)) * uFrame * zoom;
  return vec3(clip.x,clip.y+uCenter,-p.z/500.);
}
