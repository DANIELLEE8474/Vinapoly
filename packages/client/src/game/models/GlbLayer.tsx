// The WebGL layer for Sculta-built .glb models (D48). The board's 3D view is CSS (D43); this canvas lies over the
// board stage and draws each `.glb-anchor` (kit `Glb`) through a three.js camera that copies the stage's CSS
// perspective, so a model sits on its tile exactly as a CSS part would, through every tilt, turn and lift.
// Loaded lazily with the 3D board only. The canvas is drawn above the board's DOM (pawns included) and takes no
// pointer events.
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const NEAR = 1;

/** The full CSS 3D matrix of `el` in the coordinate space of `stop` (the element with the perspective). */
function cssMatrix(el: HTMLElement, stop: HTMLElement): DOMMatrix {
  let m = new DOMMatrix();
  for (let e: HTMLElement | null = el; e && e !== stop; e = e.offsetParent as HTMLElement | null) {
    const cs = getComputedStyle(e);
    const local = new DOMMatrix().translateSelf(e.offsetLeft, e.offsetTop);
    if (cs.transform && cs.transform !== 'none') {
      // transform-origin may have no z; a missing argument here (undefined) would turn the matrix to NaN.
      const [ox = 0, oy = 0, oz = 0] = cs.transformOrigin.split(' ').map((v) => parseFloat(v) || 0);
      local.translateSelf(ox, oy, oz).multiplySelf(new DOMMatrix(cs.transform)).translateSelf(-ox, -oy, -oz);
    }
    // The `scale` property (a building rising as it is built, `.m-built`) is applied before `transform`.
    if (cs.scale && cs.scale !== 'none') {
      const [sx = 1, sy = sx, sz = 1] = cs.scale.split(' ').map(parseFloat);
      const [ox = 0, oy = 0, oz = 0] = cs.transformOrigin.split(' ').map((v) => parseFloat(v) || 0);
      local.translateSelf(ox, oy, oz).scaleSelf(sx, sy, sz).translateSelf(-ox, -oy, -oz);
    }
    m = local.multiply(m);
  }
  return m;
}

// Building sets (D53) are meshopt-compressed, as the Katan repo ships them.
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const scenes = new Map<string, Promise<THREE.Object3D>>();
function loadModel(src: string): Promise<THREE.Object3D> {
  let p = scenes.get(src);
  if (!p) {
    p = loader.loadAsync(src).then((g) => g.scene);
    scenes.set(src, p);
  }
  return p;
}

export default function GlbLayer() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = canvas?.parentElement;
    if (!canvas || !stage) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    } catch {
      return; // no WebGL: the CSS parts of the models still show
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    const scene = new THREE.Scene();
    // Lights in view space (the camera sits at the origin): a warm room light and a key light from the upper left.
    scene.add(new THREE.HemisphereLight(0xfff4e2, 0x4a2a1c, 1.9));
    const key = new THREE.DirectionalLight(0xffffff, 2.1);
    key.position.set(-0.6, 1, 0.8);
    scene.add(key);
    const camera = new THREE.Camera();
    const placed = new Map<HTMLElement, THREE.Object3D>();
    const view = new THREE.Matrix4();
    const local = new THREE.Matrix4();
    let size = '';
    let last = '';
    let dirty = true;
    let raf = 0;

    const frame = () => {
      raf = requestAnimationFrame(frame);
      const W = stage.clientWidth;
      const H = stage.clientHeight;
      if (!W || !H) return;
      if (`${W}x${H}` !== size) {
        size = `${W}x${H}`;
        renderer.setSize(W, H, false);
        dirty = true;
      }
      const cs = getComputedStyle(stage);
      const P = parseFloat(cs.perspective);
      if (!P) return;
      const [ox, oy] = cs.perspectiveOrigin.split(' ').map(parseFloat);
      // CSS perspective as a projection: screen x = ox + vx * P / -vz (y the same, downwards), view = stage - eye.
      const far = P * 6;
      camera.projectionMatrix.set(
        (2 * P) / W, 0, -((2 * ox) / W - 1), 0,
        0, (2 * P) / H, -(1 - (2 * oy) / H), 0,
        0, 0, -(far + NEAR) / (far - NEAR), (-2 * far * NEAR) / (far - NEAR),
        0, 0, -1, 0,
      );
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      // Stage px (x right, y down, z to the viewer) to view space (y up, the eye at the origin).
      view.set(1, 0, 0, -ox, 0, -1, 0, oy, 0, 0, 1, -P, 0, 0, 0, 1);

      const anchors = new Set(stage.querySelectorAll<HTMLElement>('.glb-anchor'));
      for (const [el, obj] of placed) {
        if (!anchors.has(el)) {
          scene.remove(obj);
          placed.delete(el);
          dirty = true;
        }
      }
      let sig = '';
      for (const el of anchors) {
        let obj = placed.get(el);
        if (!obj) {
          const holder = new THREE.Group();
          holder.matrixAutoUpdate = false;
          placed.set(el, holder);
          scene.add(holder);
          obj = holder;
          const tint = el.dataset.tint;
          const hide = el.dataset.hide?.split(',').filter(Boolean) ?? [];
          loadModel(el.dataset.glb!).then(
            (m) => {
              const copy = m.clone();
              copy.traverse((o) => {
                // Parts a piece leaves out (a capital keeps one of its three flags).
                if (hide.some((h) => o.name.endsWith(h))) o.visible = false;
                // `player...` materials take the owner's colour (D53), on this copy only.
                const mesh = o as THREE.Mesh;
                if (tint && mesh.isMesh) {
                  const paint = (mt: THREE.Material) => {
                    if (!mt.name.startsWith('player')) return mt;
                    const c = mt.clone() as THREE.MeshStandardMaterial;
                    c.color?.set(tint);
                    return c;
                  };
                  mesh.material = Array.isArray(mesh.material) ? mesh.material.map(paint) : paint(mesh.material);
                }
              });
              holder.add(copy);
              dirty = true;
            },
            () => {},
          );
        }
        const css = cssMatrix(el, stage);
        const s = parseFloat(getComputedStyle(el).fontSize) * (Number(el.dataset.scale) || 1);
        // glTF is Y-up (Sculta turns its Z-up into that: glTF +Z = Sculta -Y = the model's south). The CSS model frame
        // has x right, y to the south, z up: x = X, y = Z, z = Y.
        local.set(s, 0, 0, 0, 0, 0, s, 0, 0, s, 0, 0, 0, 0, 0, 1);
        obj.matrix.copy(view).multiply(new THREE.Matrix4().fromArray(css.toFloat64Array())).multiply(local);
        obj.matrixWorldNeedsUpdate = true;
        sig += obj.matrix.elements.map((v) => v.toFixed(2)).join(',');
      }
      if (sig !== last || dirty) {
        last = sig;
        dirty = false;
        renderer.render(scene, camera);
      }
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      renderer.dispose();
    };
  }, []);
  return <canvas ref={canvasRef} className="glb-layer" aria-hidden />;
}
