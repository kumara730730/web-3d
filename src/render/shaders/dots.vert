attribute float seed;
uniform float uTime;
uniform float uRatio;
uniform vec2 uCursor;
uniform float uForce;
uniform vec3 uTrail[6];
uniform float uAmount;
varying float vSeed;
void main() {
  vec3 p = projectSurface(position);
  vec2 delta = (p.xy-uCursor)/uFrame;
  float falloff = (1.-smoothstep(0.,100.,length(delta)))*uForce;
  for (int i=0;i<6;i++){
    vec2 fromTrail = (p.xy-uTrail[i].xy)/uFrame;
    float strength = (1.-smoothstep(0.,100.,length(fromTrail)))*uTrail[i].z;
    if (strength>falloff) { delta=fromTrail; falloff=strength; }
  }
  float angle = seed*93.45+uTime*.4;
  vec2 direction = vec2(cos(angle),sin(angle));
  vec2 radial = delta/max(2.,length(delta));
  p.xy += uFrame*((radial*54.+direction*18.)*falloff
                 +direction*(1.-uAmount)*(20.+87.*seed)
                 + direction*.32*uMotion);
  gl_PointSize = uRatio*(1.3+1.38*seed*seed+.75*falloff);
  gl_Position = vec4(p,1.);
  vSeed = seed;
}
