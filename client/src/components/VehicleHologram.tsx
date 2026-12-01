import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { useLang } from '../lang.tsx';

type Motion = { heading: number | null; speed: number | null; climb: number };

/** Mount one local model at a time; a departing vehicle must never replace its successor. */
export default function VehicleHologram({ model, motion }: { model: string; motion: Motion }) {
  const host = useRef<HTMLDivElement>(null);
  const flight = useRef(motion);
  flight.current = motion;
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing'>('loading');
  const { t } = useLang();
  useEffect(() => {
    const el = host.current!;
    const manager = new THREE.LoadingManager();
    let active = true;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true }); }
    catch { setStatus('missing'); return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, .01, 30);
    camera.position.set(1.45, 1.25, 2.3);
    el.prepend(renderer.domElement);
    const orbit = new OrbitControls(camera, renderer.domElement);
    orbit.enablePan = orbit.enableZoom = false;
    orbit.update();
    let dirty = true;
    orbit.addEventListener('change', () => { dirty = true; });
    const pivot = new THREE.Group();
    scene.add(pivot);
    const material = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      vertexShader: `varying vec3 n; varying vec3 eye;
        void main(){ vec4 p=modelViewMatrix*vec4(position,1.); eye=-p.xyz;
        n=normalMatrix*normal; gl_Position=projectionMatrix*p; }`,
      fragmentShader: `varying vec3 n; varying vec3 eye;
        void main(){ vec3 N=normalize(n); float edge=pow(1.-abs(dot(N,normalize(eye))),1.8);
        float light=.18+.4*abs(dot(N,normalize(vec3(.4,.8,.2))))+.65*edge;
        gl_FragColor=vec4(vec3(.12,.78,1.)*light*(.88+.12*sin(gl_FragCoord.y*2.)),1.); }`,
    });
    const dispose = (object: THREE.Object3D) => object.traverse(node => {
      if (node instanceof THREE.Mesh) {
        node.geometry.dispose();
        for (const mat of [node.material].flat()) mat.dispose();
      }
    });
    const resize = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = el;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.zoom = Math.min(1, camera.aspect);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      dirty = true;
    });
    resize.observe(el);
    async function load() {
      // StrictMode can dispose a mount before its successor requests the same URL.
      // FileLoader coalesces in-flight URLs, including a request that was just aborted.
      await Promise.resolve();
      if (!active) return;
      const { scene: ship } = await new GLTFLoader(manager).loadAsync(`/holograms/${model}.glb`);
      if (!active) { dispose(ship); return; }
      const bounds = new THREE.Box3().setFromObject(ship, true);
      const size = bounds.getSize(new THREE.Vector3());
      const scale = 2.15 / (Math.max(size.x, size.y, size.z) || 1);
      ship.traverse(node => {
        if (!(node instanceof THREE.Mesh)) return;
        for (const mat of [node.material].flat()) mat.dispose();
        node.material = material;
      });
      const centered = new THREE.Group();
      centered.add(ship);
      centered.scale.setScalar(scale);
      centered.position.copy(bounds.getCenter(new THREE.Vector3())).multiplyScalar(-scale);
      pivot.add(centered);
      setStatus('ready');
      let previous = flight.current.heading;
      let last = 0, bank = 0;
      renderer.setAnimationLoop(time => {
        if (document.hidden || time - last < 32) return;
        const dt = Math.min(.25, (time - last) / 1000);
        last = time;
        const { heading, speed, climb } = flight.current;
        if (heading != null && previous != null) {
          const turn = ((heading - previous + 540) % 360) - 180;
          bank = THREE.MathUtils.clamp(bank + turn * .045, -.6, .6);
        }
        previous = heading;
        bank *= Math.exp(-dt * 2);
        const pitch = speed && speed > 1 ? THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(climb / speed, -1, 1)), -.7, .7) : 0;
        const x = THREE.MathUtils.damp(pivot.rotation.x, pitch, 3, dt);
        const z = THREE.MathUtils.damp(pivot.rotation.z, -bank, 5, dt);
        if (!dirty && Math.abs(x - pivot.rotation.x) + Math.abs(z - pivot.rotation.z) < .0001) return;
        dirty = false;
        pivot.rotation.set(x, 0, z);
        renderer.render(scene, camera);
      });
    }
    void load().catch(error => {
      if (active) { console.warn('Hologram unavailable:', model, error); setStatus('missing'); }
    });
    return () => {
      active = false; manager.abort(); resize.disconnect(); orbit.dispose(); renderer.setAnimationLoop(null);
      dispose(scene); material.dispose(); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove();
    };
  }, [model]);
  return <div ref={host} className="av-viewer" role="img" aria-label={t('Holograma del vehículo', 'Vehicle hologram')} data-status={status}>
    {status !== 'ready' && <span>{status === 'loading' ? t('Cargando holograma…', 'Loading hologram…') : t('Modelo 3D no disponible', '3D model unavailable')}</span>}
  </div>;
}
