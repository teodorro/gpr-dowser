import type { VolumeSettings } from './volume-settings';
import type { VolumeData } from './get-3d-array';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { VolumeRenderShader1 } from 'three/addons/shaders/VolumeShader.js';
import { getPalette } from '@/visual/get-palette';
import { defaultVolumeSettings } from './volume-settings';

const paletteName: Record<VolumeSettings['colormap'], string> = {
  gray: 'greys',
  viridis: 'viridis',
};

type VolumeMesh = THREE.Mesh<THREE.BoxGeometry, THREE.ShaderMaterial>;

export type VolumeViewer = ReturnType<typeof createVolumeViewer>;

export function createVolumeViewer(host: HTMLDivElement) {
  const scene = new THREE.Scene();
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Interactive 3D rendering of B-scans');
  // setSize(..., false) leaves CSS alone, so the canvas must fill the host itself.
  canvas.style.display = 'block';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  const context = canvas.getContext('webgl2');
  if (!context) {
    throw new Error(
      'The 3D view requires WebGL 2, which is unavailable in this browser.',
    );
  }

  const renderer = new THREE.WebGLRenderer({ canvas, context });
  host.appendChild(canvas);

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 1000);
  camera.up.set(0, 0, 1);

  const controls = new OrbitControls(camera, canvas);
  controls.minZoom = 0.5;
  controls.maxZoom = 8;
  controls.enablePan = false;
  controls.addEventListener('change', render);

  // Radius of the sphere around the current volume, used to frame it.
  let radius = 1;

  function render() {
    renderer.render(scene, camera);
  }

  function updateFrustum() {
    const { clientWidth: width, clientHeight: height } = host;
    if (width === 0 || height === 0) return;
    const aspect = width / height;
    const halfHeight = (radius * 1.1) / Math.min(1, aspect);
    camera.left = -halfHeight * aspect;
    camera.right = halfHeight * aspect;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.updateProjectionMatrix();
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = host;
    if (width === 0 || height === 0) return;
    updateFrustum();
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(width, height, false);
    render();
  }

  const observer = new ResizeObserver(resize);
  observer.observe(host);
  window.addEventListener('resize', resize);

  const textures = new Set<THREE.Texture>();

  function createColormapTexture(name: VolumeSettings['colormap']) {
    const lut = getPalette(paletteName[name]);
    const texture = new THREE.DataTexture(lut, 256, 1);
    // The volume shader samples texel centers, then blends neighbors.
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearFilter;
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.needsUpdate = true;
    textures.add(texture);
    return texture;
  }

  const colormaps = {
    gray: createColormapTexture('gray'),
    viridis: createColormapTexture('viridis'),
  };

  let disposed = false;
  let settings = defaultVolumeSettings;
  let mesh: VolumeMesh | undefined;
  let framedSize: string | undefined;

  function applySettings() {
    if (!mesh) return;
    const { clim1, clim2, renderstyle, isothreshold, colormap } = settings;
    const { uniforms } = mesh.material;
    // Avoid division by zero in the shader when the color limits match.
    uniforms.u_clim.value.set(
      clim1,
      clim1 === clim2 ? clim2 + 0.000001 : clim2,
    );
    uniforms.u_renderstyle.value = renderstyle === 'mip' ? 0 : 1;
    uniforms.u_renderthreshold.value = isothreshold;
    uniforms.u_cmdata.value = colormaps[colormap];
  }

  function removeVolume() {
    if (!mesh) return;
    scene.remove(mesh);
    mesh.geometry.dispose();
    mesh.material.uniforms.u_data.value?.dispose();
    mesh.material.dispose();
    mesh = undefined;
  }

  // Orbit around the volume from a corner, keeping time pointing down.
  function frame(object: THREE.Object3D) {
    object.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(object);
    const center = box.getCenter(new THREE.Vector3());
    radius = Math.max(box.getSize(new THREE.Vector3()).length() / 2, 1);
    controls.target.copy(center);
    camera.position
      .copy(center)
      .addScaledVector(
        new THREE.Vector3(-1, -1.4, 0.9).normalize(),
        radius * 3,
      );
    camera.near = radius * 0.01;
    camera.far = radius * 6;
    camera.zoom = 1;
    updateFrustum();
    controls.update();
  }

  function setVolume(volume: VolumeData | null) {
    if (disposed) return;
    removeVolume();
    if (!volume) {
      framedSize = undefined;
      render();
      return;
    }

    const { data, width, height, depth } = volume;
    const texture = new THREE.Data3DTexture(data, width, height, depth);
    texture.format = THREE.RedFormat;
    texture.type = THREE.FloatType;
    // Linear filtering for an R32F texture is optional in WebGL 2.
    texture.minFilter = texture.magFilter = renderer.extensions.has(
      'OES_texture_float_linear',
    )
      ? THREE.LinearFilter
      : THREE.NearestFilter;
    texture.unpackAlignment = 1;
    texture.needsUpdate = true;

    const shader = VolumeRenderShader1;
    const uniforms = THREE.UniformsUtils.clone(shader.uniforms);
    uniforms.u_data.value = texture;
    uniforms.u_size.value.set(width, height, depth);

    const geometry = new THREE.BoxGeometry(width, height, depth);
    // The volume shader expects the box to begin at (-0.5, -0.5, -0.5).
    geometry.translate(width / 2 - 0.5, height / 2 - 0.5, depth / 2 - 0.5);
    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: shader.vertexShader,
      fragmentShader: shader.fragmentShader,
      side: THREE.BackSide,
    });
    mesh = new THREE.Mesh(geometry, material);

    // Turn time samples (x) downwards and lay B-scans (z) side by side.
    mesh.rotation.y = Math.PI / 2;
    // Spacing between profiles is unknown, so spread them across as much
    // ground as the traces cover.
    mesh.scale.z = height / depth;
    scene.add(mesh);
    applySettings();

    // Keep the user's camera while only the data changes.
    const size = `${width}x${height}x${depth}`;
    if (size !== framedSize) {
      framedSize = size;
      frame(mesh);
    }
    render();
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    observer.disconnect();
    window.removeEventListener('resize', resize);
    controls.removeEventListener('change', render);
    controls.dispose();
    removeVolume();
    for (const texture of textures) texture.dispose();
    textures.clear();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  }

  resize();

  return {
    setVolume,
    setSettings(next: VolumeSettings) {
      settings = next;
      applySettings();
      render();
    },
    dispose,
  };
}
