varying vec2 vUv;
varying float vDepth;
varying float vSeed;
uniform sampler2D uColor;
uniform float uAmount;
uniform sampler2D uSurface;
void main(){
  vec4 texel = texture2D(uColor,vUv);
  float luma = dot(texel.rgb,vec3(.25,.6,.15));
  vec2 n = texture2D(uSurface,vUv).rg*2.-1.;
  float shape = 1.-smoothstep(.19,.51,length(gl_PointCoord-.5));
  float fade = 1.-smoothstep(.57,.80,vUv.y);
  vec3 color = mix(vec3(.25,.56,.78),vec3(.93,1.,1.),smoothstep(-160.,85.,vDepth));
  float light = pow(luma,2.45)*2.45+.014;
  gl_FragColor = vec4(color,light*(.85-.46*n.x+.22*n.y)*shape*texel.a*fade*uAmount*(.72+.58*vSeed));
}
