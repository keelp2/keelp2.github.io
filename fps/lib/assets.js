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
  const files = [['coalition', ['ca', 'cs', 'cr', 'cg']], ['guard', ['ga', 'gs', 'gr', 'gg']], ['coalition_heavy', ['ch', 'cb']], ['guard_heavy', ['gh', 'gb']]]; let left = files.length; /* heavies and breachers wear armour */
  const done = () => { if (--left === 0) { for (const id of ids) if (!window.BP_TROOPS[id]) window.BP_TROOPS[id] = window.BP_TROOPS[id[0] + 'a']; window.dispatchEvent(new Event('bp-troops')); } };
  for (const [f, list] of files) loader.load('models/troops/' + f + '.glb?v=4', g => { g.kitless = true; for (const id of list) window.BP_TROOPS[id] = g; done(); }, undefined, e => { console.warn('troop model failed', f, e); done(); });
}
