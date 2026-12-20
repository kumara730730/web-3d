import { AdditiveBlending, BufferAttribute, BufferGeometry, Points, ShaderMaterial } from 'three'

/** Small backlit motes. Their parallax and defocus depend on distance. */
export function atmosphere(count: number, uniforms: Record<string, { value: unknown }>) {
  const geometry = new BufferGeometry()
  const xyz = new Float32Array(count * 3)
  let seed = 917
  for (let i = 0; i < xyz.length; i++) {
    seed = (seed * 16807) % 2147483647
    xyz[i] = seed / 2147483647
  }
  geometry.setAttribute('position', new BufferAttribute(xyz, 3))
  const dust = new Points(
    geometry,
    new ShaderMaterial({
      uniforms,
      vertexShader: `
      uniform float uTime, uRatio, uMotion;
      uniform vec2 uLook;
      varying float strength;
      void main() {
        float z = position.z;
        vec2 uv = position.xy;
        uv.y = fract(uv.y+uTime*.006*(.2+.8*z));
        uv.x += sin(uTime*.13+z*42.)*.015*uMotion;
        gl_Position = vec4(uv*2.12-1.06-uLook*.046*z*uMotion,.96,1.);
        gl_PointSize = uRatio*(1.4+z*1.9+pow(z,18.)*10.);
        strength = (.13+.23*(.5+.5*sin(z*232.+uTime*.6)))*(1.-smoothstep(.88,1.,z)*.84);
      }`,
      fragmentShader: `
      varying float strength;
      uniform float uReveal;
      void main(){
        float a = 1.-smoothstep(.0,.50,length(gl_PointCoord-.5));
        gl_FragColor=vec4(.66,.85,1.,a*strength*uReveal);
      }`,
      depthWrite: false,
      transparent: true,
      blending: AdditiveBlending,
    }),
  )
  dust.renderOrder = -1
  dust.frustumCulled = false
  return dust
}
