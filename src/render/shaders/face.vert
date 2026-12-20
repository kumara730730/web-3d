attribute vec3 barycentric;
varying vec3 vBary;
void main() {
  vBary = barycentric;
  gl_Position = vec4(projectSurface(position),1.);
}
