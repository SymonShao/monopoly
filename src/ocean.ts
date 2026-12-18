import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createPalm } from './village'
import { bake, bead, cylinder, group, hoop, red, snow } from './toys'

const SEA = -0.545
const beaches = [
  [8.94, 4.01, 1.23],
  [-9.92, 5.66, 1.28],
  [-7.84, -6.41, 1.07],
  [4.6, -12.4, 1.21],
  [13.64, -4.03, 1.53],
  [-13.7, 0.32, 1.14],
  [0.6, 11, 1.34],
  [0.32, -15.5, 1.85],
]
function seaMaterial() {
  return new T.ShaderMaterial({
    uniforms: {
      clock: { value: 0 },
      hall: { value: false },
      beaches: { value: beaches.map((b) => new T.Vector3(...b)) },
    },
    vertexShader: `
      varying vec2 p;
      void main(){
        vec4 v=modelMatrix*vec4(position,1.);
        p=v.xz;
        gl_Position=projectionMatrix*viewMatrix*v;
      }`,
    fragmentShader: `
      varying vec2 p;
      uniform float clock;
      uniform bool hall;
      uniform vec3 beaches[8];
      float hash(vec2 p){
        vec3 a=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
        a+=dot(a,a.yzx+19.19);
        return fract((a.x+a.y)*a.z);
      }
      float noise(vec2 p) {
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), f.x),
          mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
      }
      void main(){
        vec2 q=abs(p)-5.45;
        float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.39;
        if(hall) d=length(p*vec2(1.,5.85/3.7))-5.85;
        for(int i=0;i<8;i++){
          vec3 b=beaches[i];
          d=min(d,length((p-b.xy)*vec2(1.,1.28))-b.z);
        }
        float t=clock*.41;
        float a=noise(p*1.47+vec2(t*.36,-t*.31));
        float b=noise(vec2(p.x*2.,p.y*4.5)+t*.69);
        float c=noise(p*.72-vec2(t*.23,0.));
        float pool=smoothstep(-.55,5.85,d+.62*c+.36*a);
        vec3 col=mix(vec3(.22,.885,.871),vec3(.048,.62,.896),pool);
        col+=vec3(.01,.048,.032)*(c+a+b-.99);
        float ripple=noise(p*vec2(1.56,5.66)+vec2(c+1.3,.29*a-t));
        col+=vec3(.078,.077,.054)*smoothstep(.727,.98,ripple);
        float edge=d+.136*(b-.5)+.45*(a-.5);
        col=mix(col,vec3(.53,.989,.897),.56*(1.-smoothstep(.035,1.52,edge)));
        float ring=edge+.15*sin(t*2.6+d*5.+c*4.);
        float lace=1.-smoothstep(.01,.055,abs(ring-.235));
        float glints=smoothstep(.862,.987,ripple)*.33;
        float foam=lace*(.28+b*.51)+(1.-smoothstep(.0,.26,edge))*.53;
        col=mix(col,vec3(.93,1.,1.),min(1.,foam+glints));
        col*=1.-.22*(1.-smoothstep(.0,.21,d));
        if(hall) col=mix(col,vec3(.04,.49,.85),smoothstep(8.,30.,-p.y)*.67);
        gl_FragColor=sRGBTransferEOTF(vec4(col,1.));
        #include <colorspace_fragment>
      }`,
  })
}

function island(parent: T.Scene, x: number, z: number, r: number, seed: number) {
  const rock = group(parent, x, SEA - 0.038, z)
  bead(rock, 0, 0, 0, r * 1.02, r * 0.29, r * 0.795, 0xffe19b)
  bead(rock, 0, 0.076, 0, r * 0.858, r * 0.24, r * 0.663, 0xffdb81)
  for (let j = 0; j < 9; j++) {
    const a = j * 2.4,
      c = j % 2 ? 0x63c934 : 0xabe439
    bead(
      rock,
      Math.cos(a) * r * 0.42,
      0.329,
      Math.sin(a) * r * 0.22,
      r * 0.194,
      0.166 + (j % 3) * 0.092,
      r * 0.188,
      c,
    )
  }
  for (const i of [-1, 1]) {
    const palm = createPalm()
    palm.position.set(i * 0.241, 0.245, i * 0.175)
    palm.rotation.z = (i === -1 ? 0.204 : -0.317) * (seed % 2 === 0 ? -1 : 1)
    palm.rotation.y = i + seed
    palm.scale.setScalar(i === -1 ? 1.23 : 0.879)
    rock.add(palm)
  }
  for (let j = 0; j < 6; j++) {
    const a = j * 2.4,
      s = (j % 3) * 0.065 + 0.109
    const m = new T.Mesh(
      new T.DodecahedronGeometry(s, 0),
      new T.MeshStandardMaterial({ color: [0x8899ad, 0x657e95, 0xb0bbba][j % 3] }),
    )
    m.position.set(Math.cos(a) * r * 0.94, 0.071, Math.sin(a) * r * 0.709)
    rock.add(m)
  }
  bake(rock)
  return rock
}

export function createOcean(scene: T.Scene) {
  const mat = seaMaterial()
  const sea = new T.Mesh(new T.PlaneGeometry(250, 250), mat)
  sea.position.y = SEA
  sea.rotation.x = -Math.PI / 2
  scene.add(sea)
  const islets = beaches.map(([x, z, r], i) => island(scene, x, z, r, i))
  // In the lower lobby camera, leave open water behind the tower and the waving characters.
  const hallCoast = new Map([[2, [-10, -7]], [3, [9.35, -17]], [7, [-11, -19]]])
  const boats: T.Group[] = []
  new GLTFLoader().load(import.meta.env.BASE_URL + 'sailboat.glb', (gltf) => {
    const model = gltf.scene
    model.traverse((obj) => {
      if (obj instanceof T.Mesh) obj.castShadow = true
    })
    const course = [
      [8.83, -3.67, -0.45, 0.955],
      [-5.85, 7.26, 0.26, 0.81],
      [-1.98, -9.1, 2.8, 0.61],
      [13.36, 0.25, 1.7, 0.65],
      [-13, -5.67, -0.68, 0.81],
    ]
    for (const [x, z, angle, k] of course) {
      const craft = group(scene, x, SEA, z)
      craft.scale.setScalar(k)
      craft.rotation.y = angle
      craft.add(model.clone())
      const wake = hoop(
        craft,
        1,
        0.056,
        new T.MeshBasicMaterial({ color: 0xe1fff8, transparent: true, opacity: 0.76 }),
        0,
        0.016,
      )
      wake.rotation.x = -Math.PI / 2
      wake.scale.set(1.06, 0.467, 0.22)
      craft.userData = { x, z, angle }
      boats.push(craft)
    }
  })

  const buoy = group(new T.Group())
  cylinder(buoy, 0.177, 0.173, red, 0, 0.14, 0.094)
  cylinder(buoy, 0.129, 0.17, snow, 0, 0.274, 0.177)
  cylinder(buoy, 0.059, 0.17, red, 0, 0.431, 0.131)
  cylinder(buoy, 0.027, 0.287, 0x643c26, 0, 0.577)
  bead(buoy, 0, 0.72, 0, 0.061, 0.061, 0.061, red)
  hoop(buoy, 0.237, 0.026, 0xcdffff, 0, 0.043).rotation.x = -Math.PI / 2
  bake(buoy)
  const buoys = [
    [-6.84, 2.13],
    [6.85, 1.1],
    [3.74, 6.89],
    [-12.8, 0.98],
  ].map(([x, z]) => {
    const clone = buoy.clone()
    clone.position.set(x, SEA, z)
    scene.add(clone)
    return clone
  })
  let seed = 1751
  const rnd = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const sparkGeo = new T.SphereGeometry(1, 7, 4)
  const sparkles = new T.InstancedMesh(
    sparkGeo,
    new T.MeshBasicMaterial({ color: 0xe5fff8, transparent: true, opacity: 0.82 }),
    580,
  )
  const positions = Array.from({ length: 290 }, () => [
    rnd() * 35 - 17.5,
    rnd() * 26 - 13,
    rnd() * 0.111 + 0.047,
    rnd() * 9,
  ])
  scene.add(sparkles)
  const m = new T.Object3D()
  return (time: number, hall = false) => {
    mat.uniforms.clock.value = time
    if (mat.uniforms.hall.value !== hall) {
      mat.uniforms.hall.value = hall
      for (const [i, offset] of hallCoast) {
        const [x, z] = hall ? offset : beaches[i]
        islets[i].position.x = x
        islets[i].position.z = z
        mat.uniforms.beaches.value[i].set(x, z, beaches[i][2])
      }
    }
    buoys.forEach((b, i) => {
      b.position.y = SEA + 0.019 * Math.cos(3 * time + i)
      b.rotation.z = 0.13 * Math.sin(time * 2 + i * 7)
    })
    boats.forEach((b, i) => {
      const { x, z, angle } = b.userData
      const s = 0.61 * Math.sin(time * 0.28 + i)
      b.position.set(
        (hall && i === 2 ? -6.94 : x) + Math.cos(angle) * s,
        SEA + 0.018 * Math.cos(time * 2.51 + i),
        (hall && i === 2 ? -14.2 : z) - Math.sin(angle) * s,
      )
      b.rotation.set(
        0.058 * Math.sin(time * 2.2 + i * 6),
        angle + 0.119 * Math.sin(time * 0.22),
        0.042 * Math.sin(time * 1.71 + i),
        'YXZ',
      )
    })
    positions.forEach(([x, z, r, p], i) => {
      const s = r * (0.58 + Math.sin(time * 2 + p) * 0.415)
      m.position.set(x, SEA + 0.005, z + 0.065 * Math.sin(time + p))
      m.scale.set(s, 0.009, 0.019)
      m.updateMatrix()
      sparkles.setMatrixAt(i * 2, m.matrix)
      const f = i % 5 === 0 && s > 0.11 ? s * 0.618 : 0
      m.scale.set(0.016, 0.006, f)
      m.updateMatrix()
      sparkles.setMatrixAt(i * 2 + 1, m.matrix)
    })
    sparkles.instanceMatrix.needsUpdate = true
  }
}
