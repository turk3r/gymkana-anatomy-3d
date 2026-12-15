import * as THREE from '../vendor/three.module.min.js';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';

export function lightScene(scene) {
  scene.add(new THREE.HemisphereLight(0xfff6e9, 0x7d9eb1, 2.05));
  const main = new THREE.DirectionalLight(0xffead9, 2.12);
  main.position.set(.31, 1.95, .52);
  scene.add(main);
  const fill = new THREE.DirectionalLight(0x9ddcfc, 1.27);
  fill.position.set(-.4, 1.64, -.3);
  scene.add(fill);
}

function materialFor(mesh) {
  const color = mesh.material.color.clone();
  return new THREE.MeshStandardMaterial({
    color, roughness:.79, side:THREE.DoubleSide, metalness:0
  });
}

export async function openViewer(host, onSelect, onFailure, signal) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, .002, 8);
  const renderer = new THREE.WebGLRenderer({antialias:true, alpha:true, powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const canvas = renderer.domElement;
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = false;
  controls.minDistance = .026;
  controls.maxDistance = 1.45;
  controls.touches.ONE = THREE.TOUCH.ROTATE;
  controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
  controls.saveState();
  lightScene(scene);

  let meshes = [];
  let observer;
  let disposed = false;
  let frame = 0;
  let pointer;
  let multitouch = false;
  const activePointers = new Set();
  function render() {
    if (!disposed && !frame) frame = requestAnimationFrame(() => {
      frame = 0;
      if (host.clientWidth && host.clientHeight && !disposed) renderer.render(scene,camera);
    });
  }
  function resize() {
    const { clientWidth:w, clientHeight:h } = host;
    if (!w || !h) return;
    renderer.setSize(w,h,false);
    camera.aspect = w/h;
    camera.updateProjectionMatrix();
    render();
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(frame);
    observer?.disconnect();
    controls.dispose();
    canvas.removeEventListener('webglcontextlost', contextLost);
    canvas.remove();
    for (const mesh of meshes) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    renderer.forceContextLoss();
    renderer.dispose();
  }
  function contextLost(event) {
    event.preventDefault();
    dispose();
    onFailure('La vista 3D perdió el acceso a WebGL. Puedes continuar con las láminas.');
  }
  signal.addEventListener('abort', dispose, {once:true});

  try {
    const response = await fetch('./assets/atlas.glb', {signal});
    if (!response.ok) throw new Error('El modelo no se pudo leer.');
    const buffer = await response.arrayBuffer();
    if (signal.aborted) throw new DOMException('Vista cerrada', 'AbortError');
    const gltf = await new GLTFLoader().parseAsync(buffer, './assets/');
    gltf.scene.traverse((piece) => {
      if (!piece.isMesh || !piece.userData.aid) return;
      piece.material = materialFor(piece);
      piece.userData.baseColor = piece.material.color.clone();
      meshes.push(piece);
    });
    if (signal.aborted) {
      for (const piece of meshes) { piece.geometry.dispose(); piece.material.dispose(); }
      throw new DOMException('Vista cerrada', 'AbortError');
    }
    scene.add(gltf.scene);
    scene.updateMatrixWorld(true);
    host.appendChild(canvas);
    canvas.addEventListener('webglcontextlost', contextLost);
    observer = new ResizeObserver(resize);
    observer.observe(host);
    controls.addEventListener('change', render);
  } catch (error) {
    dispose();
    throw error;
  }

  const initialDirection = new THREE.Vector3(.53,.08,.85).normalize();
  function position(target, distance, direction) {
    controls.target.copy(target);
    camera.position.copy(target).addScaledVector(direction,distance);
    controls.update();
    render();
  }
  function reset(direction = initialDirection) {
    const visibleContext = new THREE.Vector3(0,1.565,.012);
    position(visibleContext, camera.aspect < .86 ? .55 : .49, direction);
  }
  function focus(id) {
    const bounds = new THREE.Box3();
    for (const mesh of meshes) if (mesh.visible && (mesh.userData.aid === id || (id === 'orbicular-ojo' && mesh.userData.aid === 'orbicular-palpebral'))) bounds.expandByObject(mesh);
    if (bounds.isEmpty()) return;
    const sphere = bounds.getBoundingSphere(new THREE.Sphere());
    const direction = camera.position.clone().sub(controls.target).normalize();
    const distance = THREE.MathUtils.clamp(sphere.radius * 3.9 / Math.min(1,camera.aspect), .055, .67);
    position(sphere.center, distance, direction);
  }
  function zoom(factor) {
    const delta = camera.position.clone().sub(controls.target);
    const distance = THREE.MathUtils.clamp(delta.length() * factor, controls.minDistance, controls.maxDistance);
    position(controls.target.clone(), distance, delta.normalize());
  }
  function setView(layers, groupOf, selected, isolated = false) {
    for (const mesh of meshes) {
      const id = mesh.userData.aid;
      mesh.visible = isolated ? id === selected || (selected === 'orbicular-ojo' && id === 'orbicular-palpebral')
        : layers.has(groupOf(id));
      const highlighted = id === selected || (selected === 'orbicular-ojo' && id === 'orbicular-palpebral');
      mesh.material.color.copy(highlighted ? new THREE.Color(0xffca79) : mesh.userData.baseColor);
      mesh.material.emissive.set(highlighted ? 0xa3550e : 0);
      mesh.material.emissiveIntensity = highlighted ? .43 : 0;
    }
    render();
  }
  const raycaster = new THREE.Raycaster();
  canvas.addEventListener('pointerdown', (event) => {
    if (event.isPrimary && event.button === 0) {
      activePointers.clear();
      multitouch = false;
      pointer = [event.clientX,event.clientY];
    }
    activePointers.add(event.pointerId);
    if (activePointers.size > 1) multitouch = true;
  });
  function endPointer(event, cancelled) {
    activePointers.delete(event.pointerId);
    if (!cancelled && event.isPrimary && pointer && !multitouch
      && Math.hypot(pointer[0]-event.clientX,pointer[1]-event.clientY) <= 5) {
      const box = canvas.getBoundingClientRect();
      camera.updateMatrixWorld();
      raycaster.setFromCamera(new THREE.Vector2(
        (event.clientX-box.left)/box.width*2-1, 1-(event.clientY-box.top)/box.height*2
      ),camera);
      const hit = raycaster.intersectObjects(meshes.filter((piece) => piece.visible),false)[0];
      if (hit) onSelect(hit.object.userData.aid);
    }
    if (event.isPrimary) pointer = null;
    if (!activePointers.size) multitouch = false;
  }
  canvas.addEventListener('pointerup',(event) => endPointer(event,false));
  canvas.addEventListener('pointercancel',(event) => endPointer(event,true));
  resize();
  reset();
  return {setView, focus, reset, zoom, front:() => reset(new THREE.Vector3(0,0,1)),
    side:() => reset(new THREE.Vector3(1,.01,.02))};
}
