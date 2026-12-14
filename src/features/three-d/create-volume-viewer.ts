import type { VolumeSettings } from './volume-settings';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { VolumeRenderShader1 } from 'three/addons/shaders/VolumeShader.js';
import { NRRDLoader } from 'three/addons/loaders/NRRDLoader.js';
import { getPalette } from '@/visual/get-palette';
import { defaultVolumeSettings } from './volume-settings';

const paletteName: Record<VolumeSettings['colormap'], string> = {
  gray: 'greys',
  viridis: 'viridis',
};

export function createVolumeViewer(host: HTMLDivElement) {
  const scene = new THREE.Scene();
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Interactive 3D rendering of a stent');
  // setSize(..., false) leaves CSS alone, so the canvas must fill the host itself.
  canvas.style.display = 'block';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  const context = canvas.getContext('webgl2');
  if (!context) {
    throw new Error(
      'This demo requires WebGL 2, which is unavailable in this browser.',
    );
  }

  const renderer = new THREE.WebGLRenderer({ canvas, context });
  host.appendChild(canvas);

  const camera = new THREE.OrthographicCamera(-256, 256, 256, -256, 1, 1000);
  camera.position.set(-64, -64, 128);
  camera.up.set(0, 0, 1);

  const controls = new OrbitControls(camera, canvas);
  controls.target.set(64, 64, 128);
  controls.minZoom = 0.5;
  controls.maxZoom = 4;
  controls.enablePan = false;
  controls.update();
  controls.addEventListener('change', render);

  function render() {
    renderer.render(scene, camera);
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = host;
    if (width === 0 || height === 0) return;

    const aspect = width / height;
    const halfHeight = Math.max(256, 128 / aspect);
    camera.left = -halfHeight * aspect;
    camera.right = halfHeight * aspect;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(width, height, false);
    render();
  }

  const observer = new ResizeObserver(resize);
  observer.observe(host);
  window.addEventListener('resize', resize);
  resize();

  let disposed = false;
  let settings = defaultVolumeSettings;
  let applySettings: ((settings: VolumeSettings) => void) | undefined;
  let mesh: THREE.Mesh<THREE.BoxGeometry, THREE.ShaderMaterial> | undefined;
  const textures = new Set<THREE.Texture>();

  function dispose() {
    if (disposed) return;
    disposed = true;
    observer.disconnect();
    window.removeEventListener('resize', resize);
    controls.removeEventListener('change', render);
    controls.dispose();
    if (mesh) {
      scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh = undefined;
    }
    applySettings = undefined;
    for (const texture of textures) texture.dispose();
    textures.clear();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  }

  const baseUrl = import.meta.env.BASE_URL;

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

  async function loadVolume() {
    const volume = await new NRRDLoader().loadAsync(
      `${baseUrl}nrrd/stent.nrrd`,
    );
    if (disposed) return;

    const colormaps = {
      gray: createColormapTexture('gray'),
      viridis: createColormapTexture('viridis'),
    };

    const { xLength, yLength, zLength } = volume;
    const data =
      volume.data instanceof Float32Array
        ? volume.data
        : Float32Array.from(volume.data);
    const texture = new THREE.Data3DTexture(data, xLength, yLength, zLength);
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
    textures.add(texture);

    const shader = VolumeRenderShader1;
    const uniforms = THREE.UniformsUtils.clone(shader.uniforms);
    uniforms.u_data.value = texture;
    uniforms.u_size.value.set(xLength, yLength, zLength);

    const geometry = new THREE.BoxGeometry(xLength, yLength, zLength);
    // The volume shader expects the box to begin at (-0.5, -0.5, -0.5).
    geometry.translate(xLength / 2 - 0.5, yLength / 2 - 0.5, zLength / 2 - 0.5);
    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: shader.vertexShader,
      fragmentShader: shader.fragmentShader,
      side: THREE.BackSide,
    });
    mesh = new THREE.Mesh(geometry, material);
    scene.add(mesh);

    applySettings = ({ clim1, clim2, renderstyle, isothreshold, colormap }) => {
      // Avoid division by zero in the shader when the color limits match.
      uniforms.u_clim.value.set(
        clim1,
        clim1 === clim2 ? clim2 + 0.000001 : clim2,
      );
      uniforms.u_renderstyle.value = renderstyle === 'mip' ? 0 : 1;
      uniforms.u_renderthreshold.value = isothreshold;
      uniforms.u_cmdata.value = colormaps[colormap];
      render();
    };
    applySettings(settings);
  }

  const ready = loadVolume().catch((error: unknown) => {
    dispose();
    throw error;
  });

  return {
    ready,
    setSettings(next: VolumeSettings) {
      settings = next;
      applySettings?.(next);
    },
    dispose,
  };
}
