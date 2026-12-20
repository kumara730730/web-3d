uniform sampler2D uColor;
uniform sampler2D uSurface;
uniform vec2 uLook;
uniform vec2 uLight;
uniform vec3 uTint;
uniform float uPower;
uniform vec3 uLamp;
uniform float uWeights[6];
uniform float uReveal;
uniform float uMotion;
uniform float uRatio;
varying vec2 vUv;
varying float vDepth;
varying vec3 vBary;

float noise(vec2 p) {
  return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));
}
float iris(vec2 pixel, vec2 center) {
  vec2 d = pixel-center;
  float socket = length(d/vec2(37.,14.));
  return (1.-smoothstep(.55,1.15,socket))*(1.-smoothstep(14.,27.,length(d)));
}
void main() {
  vec2 pixel = vUv*1080.;
  float gaze = iris(pixel, vec2(434.,389.)) + iris(pixel, vec2(585.,381.));
  vec2 gazeOffset = vec2(1.95,-.9)*uLook*gaze*uMotion;
  vec4 texel = texture2D(uColor, vUv-gazeOffset/1080.);
  vec3 surface = texture2D(uSurface,vUv).rgb;
  float edge = surface.b;
  vec2 xy = surface.rg*2.-1.;
  vec3 n = normalize(vec3(xy,sqrt(max(.001,1.-dot(xy,xy)))) + vec3(uLook*vec2(.115,.08)*uMotion,0.));
  vec2 at = (pixel-vec2(510.,414.))/vec2(184.,-265.);
  float luma = dot(texel.rgb,vec3(.24,.63,.13));
  float level = smoothstep(.24,.68,luma);
  float grain = noise(gl_FragCoord.xy)-.5;
  float studio = uWeights[5];
  float awake = smoothstep(.16,.95,uReveal);
  vec3 lamp = mix(vec3(-.74+uLight.x*1.32,.41+.71*uLight.y,.72),uLamp,studio);
  lamp.x -= (1.-awake)*.95;
  vec3 L = normalize(lamp);
  vec3 h = normalize(L+vec3(0.,0.,1.));
  float nl = dot(n,L);
  float diffuse = smoothstep(-.26,1.,nl);
  float field = dot(at,L.xy);
  float focus = smoothstep(-.62,.56,field+.32*L.z);
  float chin = 1.-smoothstep(585.,820.,pixel.y);
  float key = (.14+.86*focus)*(.27+.73*diffuse);
  float shade = 1.-.19*(1.-smoothstep(-10.,60.,vDepth))*(1.-diffuse);
  // Soft fill under the brow, rear strips on the hair and cheek, broad skin highlight.
  float fresnel = pow(1.-n.z,2.);
  float rim = pow(max(0.,dot(n,normalize(vec3(.94,.24,-.25)))),2.2);
  float silhouette = (1.-smoothstep(.0,.38,edge))*(.26+.74*abs(at.x));
  float hair = 1.-smoothstep(.15,.49,luma);
  float specular = pow(max(dot(n,h),0.),26.)*(.19+.81*focus)*(.24+.76*level);
  vec3 skin = max(vec3(0.),(texel.rgb-.076)*1.105);
  skin = mix(vec3(dot(skin,vec3(.24,.63,.13))),skin,.89);
  vec3 tint = mix(vec3(1.03,1.01,.98),uTint,studio);
  float power = mix(1.,uPower,studio);
  vec3 fill = vec3(.242,.29,.35)*(.68+.32*n.z);
  vec3 reflected = vec3(.48,.76,.93)*(rim*.12+silhouette*.21+fresnel*.03)
                   *(.51+.44*hair)*(.5+.5*chin);
  reflected += vec3(.79,.89,.97)*pow(1.-edge,7.)*.16;
  skin *= 1.-.21*hair;
  reflected *= (.55+.45*smoothstep(.05,.33,luma));
  vec3 real = skin*(fill+tint*key*.975*power)*shade + reflected;
  real += tint*power*(specular*.068 + gaze*level*.105);
  real += vec3(.012,.027,.038)*(1.-focus)*level;
  vec3 color = real*(uWeights[0]+studio);
  // These branches are uniform across the draw. Skip secondary texture reads in Reality.
  if (uWeights[1] > 0.) {
    float detail = luma-dot(texture2D(uColor,vUv,3.4).rgb,vec3(.24,.63,.13));
    float plaster = .145+.70*diffuse+.17*specular;
    vec3 clay = vec3(.91,.945,.97)*plaster*(.32+.73*smoothstep(.08,.77,luma))
                + .29*detail + .75*reflected;
    color += clay*uWeights[1];
  }
  float depth = smoothstep(-171.,91.,vDepth);
  if (uWeights[2] > 0.) {
    // Antialias using each triangle's true screen-space barycentric gradients.
    vec3 width = max(fwidth(vBary),vec3(.0001));
    vec3 line = smoothstep(vec3(0.),width*(.42+.34*uRatio),vBary);
    float wire = 1.-min(min(line.x,line.y),line.z);
    vec3 net = vec3(.53,.85,.99)*(.05+wire*.95)*(.16+.70*diffuse+.32*level)*(.37+.63*depth);
    net += .08*reflected + vec3(.10,.16,.19)*luma*diffuse;
    color += net*uWeights[2];
  }
  if (uWeights[4] > 0.) {
    vec3 scan = mix(vec3(.028,.048,.074),vec3(.9,.97,1.),depth);
    color += scan*(.74+.26*n.z)*uWeights[4];
  }
  float solid = 1.-uWeights[3];
  color /= max(.001,solid);
  float reveal = smoothstep(.18,.92,uReveal+.08*field-.12*(1.-focus));
  color = mix(reflected*smoothstep(.05,.42,uReveal),color,reveal);
  float fade = (1.-smoothstep(640.,926.,pixel.y));
  color *= (.30+.70*chin);
  color += grain*.018;
  float dissolve = smoothstep(.0,.25,solid*1.25-grain*.24-.12);
  gl_FragColor = vec4(color, texel.a*fade*solid*dissolve);
}
