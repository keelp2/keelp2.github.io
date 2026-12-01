// Loads optional 3D assets (glTF). If this fails (e.g. opened from file://), the game uses procedural models.
import { GLTFLoader } from './GLTFLoader.js';
import * as SkeletonUtils from './SkeletonUtils.js';
window.BP_SkeletonUtils = SkeletonUtils;
const loader = new GLTFLoader(); window.BP_GLTF = loader; window.dispatchEvent(new Event('bp-gltf')); /* shared with the game (detailed props) */
loader.load('models/soldier.glb', gltf => {
  window.BP_ASSETS = { soldier: gltf };
  window.dispatchEvent(new Event('bp-assets'));
  loadTroops();
}, undefined, err => { console.warn('Character model failed to load; using fallback models.', err); loadTroops(); });
// realistic soldiers (CC-BY, built from CC0 kits; retargeted onto the game's mocap clips): one model per faction, shared by every class
function loadTroops() {
  const ids = ['ca', 'ga', 'cs', 'gs', 'ch', 'gh', 'cr', 'gr', 'cb', 'gb', 'cg', 'gg']; window.BP_TROOPS = {};
  const files = [['coalition', 'c'], ['guard', 'g']]; let left = files.length;
  for (const [f, pre] of files) loader.load('models/troops/' + f + '.glb?v=4', g => { g.kitless = true; for (const id of ids) if (id[0] === pre) window.BP_TROOPS[id] = g; if (--left === 0) window.dispatchEvent(new Event('bp-troops')); }, undefined, e => { console.warn('troop model failed', f, e); if (--left === 0) window.dispatchEvent(new Event('bp-troops')); });
}
