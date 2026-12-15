import * as T from 'three'

/** Small-radius ambient occlusion from the scene's existing depth buffer.
 * The view is perspective and can be off-centre, so sample slopes are in
 * camera space. No secondary geometry or normal pass is required.
 */
export function createShading(renderer: T.WebGLRenderer, camera: T.PerspectiveCamera) {
  const target = new T.WebGLRenderTarget(1, 1, {
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    samples: 4,
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
  })
  const screen = new T.Scene()
  const quadCamera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2)
  const size = new T.Vector2()
  const pass = new T.ShaderMaterial({
    uniforms: {
      pixels: { value: size },
      depth: { value: target.depthTexture },
      albedo: { value: target.texture },
      viewInverse: { value: camera.projectionMatrixInverse },
    },
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      varying vec2 st;
      void main() {
        st=uv;
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader: `
      varying vec2 st;
      uniform sampler2D albedo;
      uniform sampler2D depth;
      uniform vec2 pixels;
      uniform mat4 viewInverse;
      vec3 viewPos(vec2 uv){
        vec4 q=viewInverse*vec4(vec3(uv,texture2D(depth,uv).r)*2.-1.,1.);
        return q.xyz/q.w;
      }
      void main() {
        vec3 p=viewPos(st);
        vec3 n=normalize(cross(dFdx(p),dFdy(p)));
        vec2 scale=.5/(-p.z*vec2(viewInverse[0][0],viewInverse[1][1]));
        float ao=0.;
        vec2 dir=vec2(.954,.3);
        for(int i=0;i<16;i++) {
          dir=mat2(-.737369,-.67549,.67549,-.737369)*dir;
          float r=(float(i)+1.)/16.;
          vec2 delta=dir*max(1.15/pixels.y,scale.y*(.022+.48*r*r));
          vec3 v=viewPos(st+delta*vec2(pixels.y/pixels.x,1.))-p;
          float d2=dot(v,v);
          float slope=max(0.,(dot(n,v)-.006)*inversesqrt(.00001+d2)-.034);
          ao+=slope*max(0.,1.-d2*1.8);
        }
        vec3 col=texture2D(albedo,st).rgb;
        col*=1.-min(.58,ao*.119)*vec3(1.,.96,.78);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  })
  screen.add(new T.Mesh(new T.PlaneGeometry(2, 2), pass))
  return (scene: T.Scene) => {
    renderer.getDrawingBufferSize(size)
    target.setSize(size.x, size.y)
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    renderer.render(screen, quadCamera)
  }
}
