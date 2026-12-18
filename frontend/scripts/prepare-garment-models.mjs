import { readFile, writeFile } from 'node:fs/promises'
import { Box3, DoubleSide, Euler, Group, LatheGeometry, Matrix4, Mesh, MeshStandardMaterial, Raycaster, Scene, Vector2, Vector3 } from 'three'
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

// GLTFExporter uses FileReader for its binary output.
globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then(result => {
      this.result = result
      this.onloadend?.()
    })
  }
}

function leftArmRay(meshes, bounds) {
  // The garment faces +Z. The wearer's left is +X, matching the chest mark.
  const ray = new Raycaster(new Vector3(3, .39, 0), new Vector3(-1, 0, 0))
  const samples = Array.from({ length: 65 }, (_, index) => {
    ray.ray.origin.z = bounds.min.z + (bounds.max.z - bounds.min.z) * index / 64
    return ray.intersectObjects(meshes, false)[0]
  }).filter(Boolean)
  const edge = Math.max(...samples.map(hit => hit.point.x))
  const shoulder = samples.filter(hit => hit.point.x >= edge - .12)
  ray.ray.origin.z = shoulder.length ? (shoulder[0].point.z + shoulder.at(-1).point.z) / 2 : .08
  return ray
}

function addPrint(group, meshes, material, name, ray, width, height, depth) {
  const hit = ray.intersectObjects(meshes, false)[0]
  if (!hit?.face) throw new Error('Could not place garment print: ' + name)
  const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld)
  const right = new Vector3().crossVectors(new Vector3(0, 1, 0), normal).normalize()
  const up = new Vector3().crossVectors(normal, right).normalize()
  const rotation = new Euler().setFromRotationMatrix(new Matrix4().makeBasis(right, up, normal))
  const geometry = new DecalGeometry(hit.object, hit.point, rotation, new Vector3(width, height, depth))
  const print = new Mesh(mergeVertices(geometry, 1e-6), material)
  print.name = name
  group.add(print)
}

function prepare(body, bottoms) {
  const material = new MeshStandardMaterial({ color: '#090909', side: DoubleSide })
  const meshes = []
  body.name = 'PRVLG_Body'
  body.traverse(object => {
    if (!object.isMesh) return
    object.geometry.deleteAttribute('uv')
    object.geometry = mergeVertices(object.geometry, 1e-6)
    object.material = material
    meshes.push(object)
  })
  const bounds = new Box3().setFromObject(body)
  const center = bounds.getCenter(new Vector3())
  const size = bounds.getSize(new Vector3())
  const scale = 2.8 / size.y
  const shoulderBottom = bounds.min.y + size.y * .72
  const shoulderTop = bounds.min.y + size.y * .85
  let left = Infinity, right = -Infinity
  const vertex = new Vector3()
  for (const mesh of meshes) {
    const positions = mesh.geometry.getAttribute('position')
    for (let i = 0; i < positions.count; i++) {
      vertex.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld)
      if (vertex.y < shoulderBottom || vertex.y > shoulderTop) continue
      left = Math.min(left, vertex.x)
      right = Math.max(right, vertex.x)
    }
  }
  const shoulderOffset = left <= right ? (center.x - (left + right) / 2) * scale : 0
  size.multiplyScalar(scale)
  size.x += 2 * Math.abs(shoulderOffset)
  body.scale.setScalar(scale)
  body.position.copy(center).multiplyScalar(-scale)
  body.updateMatrixWorld(true)

  const group = new Group()
  group.name = 'PRVLG_Studio'
  group.userData = { size: size.toArray(), shoulderOffset }
  group.add(body)
  const back = new Raycaster(new Vector3(bottoms ? -.3 : 0, bottoms ? .86 : .38, -3), new Vector3(0, 0, 1))
  const chest = new Raycaster(new Vector3(.28, bottoms ? .85 : .42, 3), new Vector3(0, 0, -1))
  const printMaterial = new MeshStandardMaterial()
  addPrint(group, meshes, printMaterial, 'front', leftArmRay(meshes, new Box3().setFromObject(body)), .32, .32, .3)
  const logoWidth = bottoms ? .34 : 1
  const monogramWidth = bottoms ? .25 : .65
  addPrint(group, meshes, printMaterial, 'back', back, logoWidth, logoWidth * .588, .18)
  addPrint(group, meshes, printMaterial, 'backMonogram', back, monogramWidth, monogramWidth * 1166 / 1046, .18)
  addPrint(group, meshes, printMaterial, 'chest', chest, .38, .38 * 194 / 330, .18)
  addPrint(group, meshes, printMaterial, 'chestMonogram', chest, .28, .28 * 1166 / 1046, .18)
  return group
}

function joggers() {
  const body = new Group()
  const section = (profile, x, depth) => {
    const mesh = new Mesh(new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), 48))
    mesh.position.x = x
    mesh.scale.z = depth
    body.add(mesh)
  }
  section([[0,.20],[.47,.22],[.63,.39],[.65,.68],[.59,.91],[.57,1.08],[0,1.08]], 0, .58)
  for (const x of [-.30, .30]) {
    section([[0,-1.22],[.15,-1.22],[.15,-1.12],[.19,-1.03],[.20,-.72],[.23,-.3],[.28,.12],[.31,.40],[0,.42]], x, .79)
  }
  body.updateMatrixWorld(true)
  return body
}

for (const name of ['t-shirt', 'hoodie', 'sweater', 'joggers']) {
  const sourcePath = new URL(`../assets/garment-models/${name}/${name}.obj`, import.meta.url)
  const bottoms = name === 'joggers'
  const outputPath = new URL(bottoms ? '../public/images/joggers.glb' : `../public/images/${name}-obj/${name}.glb`, import.meta.url)
  const body = bottoms ? joggers() : new OBJLoader().parse(await readFile(sourcePath, 'utf8'))
  const scene = new Scene()
  scene.add(prepare(body, bottoms))
  const result = await new GLTFExporter().parseAsync(scene, { binary: true })
  await writeFile(outputPath, Buffer.from(result))
  console.log(name, result.byteLength, 'bytes')
}
