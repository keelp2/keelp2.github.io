# Call of Doodie — CoD-level roadmap

The scheduled build runs read this file first, do the **next unchecked item**, then tick it here (with a one-line note) in the same commit.
Work in order. Do one piece well per run rather than many pieces badly.

## Standing rules
- CoD feel everywhere. Equal hitboxes. Bots never get stuck. PvP K/D counts PvP only. Voices off by default.
- Online mode (PeerJS) must keep working; killcam online-only and skippable; replays faithful.
- Every optional visual gets a well-designed Settings switch.
- Only touch `fps/`. Source is `fps/src/*.js` (order in `src/ORDER`), built into `fps/game.js` by `node fps/tools/build.js`.

## Each run
1. `node fps/tools/build.js` then `node fps/tools/check.js` — must print `[] true`.
2. Render what changed and look at it. Guns: `G=<case> [HANDS=1] OUT=<scratchpad>/g.jpg node fps/tools/gunstudio.js`. In-game first person: `W=<weapon id> Q=medium [CROP=1] [ADS=1] OUT=<scratchpad>/fp.jpg node fps/tools/fpshot.js` (headless runs ~1 FPS, so it waits 9 s).
3. `node fps/tools/build.js --check`, bump `game.js?v=` in `fps/index.html`.
4. Commit (usual attribution lines), push to `claude/loving-brahmagupta-eti379`, then `git fetch origin main && git merge --no-edit origin/main` and `git push origin HEAD:main`.

## List
### #38 Gun shapes (`src/22-weapons.js` buildGun) — place details just outside the bevelled surfaces
- [x] AR / DMR — flat-top upper, port, forward assist, M-LOK handguard, PMAG, birdcage
- [x] AK — ribbed dust cover, selector lever, carrier, rivets, grooved handguard, ribbed mag, slant brake
- [x] SMG — fluted receiver, port, cocking handle, selector, grooved handguard, ribbed mag
- [x] LMG — feed-cover hinge + latch, port, charging handle, rivets, linked belt, perforated heat shield, gas block, pouch straps, slotted flash hider
- [x] Shotgun — shell in the port, loading port + lifter, pins, tang safety, action bars, mag cap + swivel, barrel clamp, bead, ribbed pad
- [x] Sniper — fluted barrel, receiver seams, recoil lug, port, forend vents, bipod rail, ribbed mag, cheek riser, monopod, ribbed pad
- [x] Pistol / revolver — pistol port + chamber, extractor, front serrations, rail slots, trigger blade, slide stop, takedown, mag release, grip stippling; revolver chambers + rims, stop notches, vent rib, ejector rod, release, screws, checkered hammer
- [x] RPG — flared venturi, tube bands, warhead fins, fuze tip, wooden heat guard, trigger + guard, sling swivels

### #39 First-person hands and arms
- [x] Gloved hands with fingers wrapping the grip and foregrip, knuckles, sleeves with folds, watch/strap detail — jointed fingers + thumb wrapped round each grip axis (index on the trigger, pistol support hand cups the shooting hand), rubber knuckle armour, sculpted sleeve folds, capped sleeves, wristwatch; one merged mesh per hand. Also fixed the camo texture (noise period bug blacked out its bottom rows)

### #40 Weapon animation
- [x] Per-class reloads (mag out / in, bolt or charging handle), tactical vs empty — the support hand now leaves the gun: grabs and pulls the mag (tactical) or lets the empty one drop free and reaches for the pouch, seats + slaps the fresh mag, racks the charging handle / slide on empty (per-gun rack points), thumbs shells into the shotgun's port; the forearm swings from the elbow. `fpshot.js RL=` freezes any reload moment
- [x] Sway, bob, sprint and ADS transitions with inertia — spring-mass turn lag with overshoot (heavier guns lag more, sub-stepped so frame hitches can't blow it up), gun trails your velocity and rolls into strafes, figure-8 walk roll, lifts/dips through jumps, ADS arc, idle breathing drift
- [x] Inspect animation (key bind + Settings) — I key (or H, or Off in Settings → Controls → Weapon inspect); reloading with a full mag also inspects, which gives controllers X. Roll to the left side, flip to the ejection side, settle; firing/aiming/sprint/switch/reload cancels it smoothly

### #41 Map architecture detail
- [x] Street blocks (`solid()`): window surrounds, sills, lintels, glazing bars, open shutters / security bars, plinth, floor-line string courses, corner quoins, drainpipes — visual only, position-hashed so online clients match
- [x] Door frames + steps, roof gutters and eaves on houses (`house2`), kerbs along streets, hanging signs, wall decals (posters, stains, graffiti) — timber door casings + stone thresholds on every ground opening, fascia + gutters + downpipes on houses, pavement + kerb round street blocks, projecting shop signs on brackets, posters and rising-damp stains. `fpshot.js` takes YAW= / POS= to frame a shot

### #42 Combat VFX
- [x] Muzzle flash with light and smoke, shell ejection polish — crossed ragged forward-flame cone re-rolled every shot (sized by class, shorter with a compensator, none + dim light when suppressed), muzzle smoke wisps that thicken with sustained fire (casings were already ejected per gun)
- [x] Surface-aware impacts (dust, sparks, splinters, decals) — added lingering surface-coloured dust/smoke clouds (kicked-up plume on soft ground) and a white-hot flash on steel to the existing sparks/chips/decals. `fpshot.js FIRE=1` holds a flash on screen
- [x] Explosions (fireball, debris, scorch) and blood — additive fireball puffs that cool yellow→red, a buoyant black smoke column that hangs for seconds, a ground-hugging shockwave dust ring, chunks + embers, a scorch decal (12-deep pool); blood already had mist, spray, droplets and splatter decals

### #43 Character animation
- [x] Hit reactions (flinch by hit zone), better death falls, aim offsets — additive spine snap + twist away from the shooter (headshots whip the head), decaying ~0.3 s, on bots and online players (visual only, hitboxes unchanged); deaths buckle at the knees then topple away from the shooter with a bounce, headshots drop straight; aim pitch offsets already drove the gun

### #44 Weapon audio
- [x] Recorded CC0 gunshots / reloads per class, with credits in `fps/audio/CREDITS.md` — 12 real near-distance recordings from The Free Firearm Sound Library (AR-15, AK-47, M45, .300 BLK, Nova, Model 12, Tikka, Mosin, SKS, PPQ, 1911, S&W 642) + mag-in, shell and pump clips, trimmed/mono/normalised (~850 KB) via `audio/sfx/manifest.json`; suppressed shots, distance tails and anything unrecorded stay synthesised

## Batch 2 — next gaps vs real CoD (added 2026-11-30)
### #45 Distant gunfire
- [x] Mid-distance recordings (same CC0 library) for shots beyond ~25 m, crossfaded with the near clip by distance — 9 `gun_*_far` clips with the long rolling tail; near only under 18 m, blended 18–45 m, far only beyond; aliases follow (battle→AK, hyper→SMG, .50→sniper); suppressed stays synthesised
### #46 Scopes
- [x] Picture-in-picture magnified view in sniper/ACOG lenses (Settings switch, off on Low), plus a scope glint visible to enemies — ACOG eyepiece shows a live 4× render under an etched chevron + stadia reticle with eye-relief vignette, the view itself only zooms 1.25× so you keep your surroundings (Settings → Scope picture-in-picture: Auto = High/Ultra, On, Off = old full-screen scope); snipers keep the full-screen scope; enemy snipers flash a glint toward whoever they face. `fpshot.js OPTIC=acog ADS=1`
### #47 Grenade viewmodel
- [x] Throwing arm: pin pull, cook, overhand throw / underhand lob — jointed fingers wrapped round the grenade with a cuffed sleeve, the support hand swings in on cook to hook the ring and yank the pin away, the spoon flips off spinning on release (existing overhand/underhand throw arcs kept)
### #48 Furnished interiors
- [x] Tables, chairs, shelves, beds, rugs in enterable buildings (visual, position-hashed, never blocks doorways or changes cover) — every two-storey house: rug, sideboard, corner table + two chairs, crates of belongings downstairs; beds with sheets + pillows, chest of drawers, rug upstairs; all low and against walls, clear of doors and the stairwell. Also stopped grass growing through house floors. `fpshot.js MAP= PITCH=`
### #49 Bullet penetration
- [x] Thin wood / sheet metal / doors let rounds through with reduced damage; concrete and stone stop them (same rule for bots and online) — `penetrate()`: wood up to 0.32 m thick (55% damage left), metal up to 0.12 m (45%), measured along the ray, one wall per round (two for piercing guns), exit puff; your shots, remote players (they're hit by your local rays) and bot shots at you all use it
### #50 Lighting
- [x] Warm interior light pools, window light, floating dust motes in sun shafts (Settings switch) — every real window projects a soft-edged sun patch along the sun onto the floor inside (skipped for boarded/shuttered windows and when it would land outdoors), warm bounce pool on house floors, 260 dust motes that follow you and glow when you face the sun; Settings → Window light & dust (Auto = High/Ultra); no extra lights, all additive decals + one points cloud
### #51 Performance
- [x] Draw-call and LOD pass so the new detail holds frame rate on weak laptops; measure before/after — window shutters were 6 meshes (and 6 materials) each; merged into one mesh per colour. Draw calls at High: Old Quarter 664 → 232, Bazaar 450 → 270, Millbrook 463 → 270. `node fps/tools/perf.js` (MAP=, Q=, BREAK=1 lists what the visible objects are)

## Batch 3 — biggest remaining visual gaps (added 2026-12-01)
### #52 Real gun models
- [ ] CC0 3D gun models (OpenGameArt) replacing the procedural ones where a good model exists; keep hands, reload/inspect animations, attachments; procedural stays as fallback. Only CC0, credited in fps/models/guns/CREDITS.md
  - Done: M4A1 (AR-pattern rifles), AKM (AK family), Desert Eagle (.50), 1911-style 9mm pistol, .357 revolver, sawn-off double barrel, lever-action (.45-70), Lee-Enfield (light bolt sniper) — all CC0, fitted with hands/sights/attachments, mags/slides/cylinder animate. Converters: three.js FBX→GLB in the browser; Blender 4 (`--disable-autoexec`) for .blend/.gltf/.obj, rigs baked, JPEG textures ≤1024 px.
  - Checked and rejected (flat-shaded/untextured, worse than the procedural guns): OGA weapons pack MP5/Uzi/shotgun/sniper, MachineGun.fbx, semi-auto shotgun OBJ, smallarms Dragunov/G3, Benelli M1, Sten, Soviet sniper, KSR-29 (no texture in the file), high-poly AK OBJ (single grey mesh). Still procedural: SMGs, LMGs, pump/auto shotguns, .338/.50 snipers, RPG — needs better CC0 sources (Poly Haven has no guns)
### #53 Recorded footsteps
- [x] CC0 footstep recordings per surface (concrete, wood, dirt/grass, metal) through the existing step system — 24 recorded steps (stone, sand/dirt, concrete, metal; 6 each, random pick + pitch jitter) via the sample manifest; wood and grass have no good CC0 take yet so they keep the synthesiser (no more falling back to the concrete sound)
### #54 Viewmodel lighting
- [x] Gun + hands receive the world's sun shadow direction and environment light so they sit in the scene (no flat studio look) — viewmodel key light follows the real sun in view space (rakes across the gun as you turn); a ray toward the sun ~10×/s fades it to 25% in shade with dimmer fill + ambient indoors (measured: street 2.37 → house 0.59)
### #55 Wall decals
- [x] Bullet holes and scorch marks on walls/props, not just floors; capped pools — bullet holes already landed on any surface (90-deep pool); explosions now soot every wall within 1.8× their radius (6 waist-height rays, mark sized by distance, oriented to the wall), scorch pool 12 → 24. Test blast in the Old Quarter lane: 1 floor + 2 wall marks
### #56 Weather & time of day
- [x] Rain variant (wet sheen, streaks, splashes, audio) and a dusk variant for two maps, selectable in match options — Settings → Weather (Clear / Rain / Dusk), on every map: rain = overcast sky, thick grey fog, dim cool sun, glistening wet materials, 600–1500 slanted streaks around you, bandpassed rain hiss, distant thunder with sheet lightning; dusk = low orange sun with long shadows, warm dark sky + fog. Visual/audio only so online play is unaffected. `fpshot.js WEATHER=`

## Batch 4 — everything to CoD level (added 2026-12-01)
### #57 Throwables
- [x] Detailed models (M67-style frag with spoon/pin/fuze, semtex brick with detonator + blinking LED, M18-style smoke can, M84-style perforated flashbang, molotov bottle with liquid + burning rag) in the world and in hand — lathe-turned frag body, taped semtex with detonator + LED that blinks faster with a beep (the frag no longer glows red), banded smoke can, perforated flashbang, glass bottle with fuel + flickering flame on the rag; same models in hand (pin ring hides on cook). `fps/tools/nadestudio.js`
- [x] Molotov: real flames (flickering fire billboards carpeting the area, smoke plume, fire light, glass shards, scorch); semtex beeps; flashbang world flash; smoke grenade billows from the can and rolls
### #58 Soldiers
- [x] Character detail pass: gear (plate carriers, pouches, helmets with NVG mounts), faces/balaclavas, materials matched to the world lighting — uniforms re-tiled at half the blob size with soft edges, 1991 six-colour 'chocolate chip' rocks (Coalition) / speckle (Guard), woven grain + sun-fade mottling on cloth, vest, belt and helmet (built in idle time, cached); goggles + PVS-7 mount on Coalition assault/breacher helmets, radio + whip antenna on assault, canteens; ghillie suits now frayed alpha-tested jute strips (double density); rifle shouldered and angled so the support hand actually reaches the handguard. `fps/tools/troopstudio.js` (ZOOM=1 / head)
### #59 HUD and menus
- [x] CoD-style HUD polish (ammo counter, minimap frame, killfeed, hit markers, scorestreak icons) and menu screens (loadout, scoreboard) with the same art direction — panels replaced by dark fades that run off the screen edge, condensed numerals, a row of brass bullet ticks (red shells for shotguns, fine ticks for belt-fed) that empty as you fire, low-ammo pulse, white equipment silhouettes with counts, slanted score strip, killfeed moved bottom-left sliding in from the edge, framed minimap, scoreboard/inventory restyled to match
### #60 Ground detail
- [x] Ground clutter and wear: debris, litter, puddles, cracks, tyre marks, leaves, kerb rubbish, height-blended dirt at wall bases — new `08b-ground-detail.js`: canvas-painted cracks, oil stains, tyre tracks, rubbish (paper, cans, cardboard, cigarette butts), gravel, wind-blown sand drifts, fallen leaves, damp patches and rain puddles laid as instanced decals (one draw call per kind, ~300–700 per map). Wall bases get rubbish/gravel/drifts turned to the wall; open ground gets cracks/stains/tracks; each kind only goes on surfaces it belongs on (no cracks on wooden decks, tracks only at street level). Settings → Ground detail (Auto: High/Ultra). Also fixed the bounce-light probe, which had silently failed since three r160 (`getBasisAt` no longer returns its array).
### #61 Killstreak vehicles
- [x] Better helicopter, jets, predator missile and UAV models and effects (rotor blur, contrails, missile exhaust) — F-16-style fighters (lathe fuselage, extruded wings/strakes/tailplanes, gold canopy, chin intake, wingtip missiles, Mk-84s on pylons, flickering afterburner), B-52-style bomber (swept wing, paired engine pods), AH-64-style gunship (tandem faceted canopy, engine nacelles, stub wings with rocket pods + Hellfires, chin gun, wheels, 4-blade rotor with a streaked blur disc + tail-rotor blur), all in panel-lined paint; wingtip vapour + engine smoke ribbons behind every jet; UAV now an MQ-1-style drone circling high over the map with a blinking beacon while it's up. The Predator is ridden in first person so its body/exhaust are never in view (unchanged). `fps/tools/ksstudio.js`; `check.js` now flies an airstrike, a carpet bombing and the UAV
### #62 Remaining gun models
- [ ] SMGs, LMGs, pump/auto shotguns, .338/.50, RPG — waiting on a source (Sketchfab account, user-supplied models, or keep procedural)

## Batch 5 — closing the gap to CoD (added 2026-12-01)
### #63 Colour grading
- [x] Per-map CoD-style grade (lift/gamma/gain + split-tone LUT built in code), subtle film grain and vignette, tuned so each map has its own mood; Settings switch — grade shader now takes lift/gamma/gain, saturation, contrast, split-tone, vignette and grain as uniforms; `GRADES` gives each of the 8 maps its own look (amber Old Quarter, dusty Bazaar, drained grey-blue Crossroads, sunset Freight Yard, bleached Firebase, crisp Meridian, golden Oasis, green Millbrook), blended with a rain/dusk grade. Settings → Colour grade: Map mood / Neutral / Off (High+, where post-processing runs)
### #64 Foliage and wind
- [x] Grass, bushes and tree canopies sway in the wind (vertex shader), denser grass clumps on soft ground, leaves rustle in rain; no collision changes — all foliage (`leaf`: bushes, tree canopies, palm fronds) now sways in the vertex shader, amplitude growing with height so canopies move more than shrubs, two frequencies + a slow travelling gust; grass and foliage share a wind strength that rises to 1.9× in rain and drops in the still dusk. Purely visual. (Grass density left as is: the desert maps have no soft ground, and the grass maps were tuned for performance.)
### #65 Bullet impacts by surface
- [x] Per-surface impact decals and particles (wood splinters, metal sparks + bright pock, plaster/concrete chips + dust, glass, dirt kick-up, water splash) that persist on walls, pooled — bullet holes now come from a painted 4×2 atlas: chipped concrete/stone crater with hairline cracks, bright steel pock with a blued rim, splintered wood hole, soft dirt/sand scuff, star-cracked glass; sized per surface, lit (not flat black), pool raised 90 → 160 so walls keep their history. Player, bot and melee hits all pass the surface. The per-surface particles (sparks, splinters, chips + dust, dirt kick-up) were already in. Water splash not added: water is only decorative on two maps.
### #66 Environment audio
- [x] Indoor/outdoor reverb (convolution tail chosen by ceiling cover), gunfire slap-back off nearby walls, distant battle ambience per map — a second, short dense room convolver now crossfades with the long open-air tail as a roof comes over you; four slap-back delay lines (left/right/ahead/behind) are re-tuned every ~20 frames to the real raycast distance of the nearest wall (2d/343 s, quieter with distance and indoors), and every close shot is sent into them, so firing in an alley rings off both walls. Distant battle ambience was already running in every match. Verified headless with autoplay forced.
### #67 Killcam and death polish
- [x] Death camera drops and tilts with the body, killcam shows the killer's view with their weapon model, CoD-style "KILLED BY" card with weapon, perks and distance — new "KILLED BY" card (bot matches and online): killer's name in team colour, weapon full name, HEADSHOT tag, distance in metres, the killer's remaining health bar (bots), NEMESIS tag when the same bot has killed you twice in a row; slides in above the HUD, stays up through the killcam, clears on respawn. The death camera (knees buckle, body tips over, bounce) and the online third-person killcam replay were already in; there are no perks in this game, so none are listed.
### #68 Character faces and hands
- [x] Better skin shading (subsurface tint, roughness map), eyes that blink and track the aim point, gloves/watch detail on third-person hands — troop skin is now a shared warmed clone (sun-weathered tint, roughness 0.62 over the model's roughness map, softer reflections, faint red emissive bleed standing in for subsurface scattering); eyes make small saccades on the rig's eye bones instead of a fixed doll stare; goggle lenses are dark tinted glass instead of white blobs. Not done: blinking (the rig has no eyelids — squashing the eyeball exposed the socket) and separate gloves (hands are part of the single skin mesh; the watch is already modelled).

## Batch 6 — next CoD gaps (added 2026-12-01)
### #69 Menus in the HUD's art direction
- [x] Main menu, loadout/create-a-class and post-match screens restyled like MW3 (edge fades, condensed type, olive/white palette, gun preview with stats bars), keeping every control and controller navigation working — weapon thumbnails were specks (hidden muzzle flash / PiP parts inflated the framing box): now framed on visible meshes only, fitted to the card and lit with a key + cool rim light, so every gun card shows a proper side profile; the operator preview gets a create-a-class stat block (class, name, damage / fire rate / range / control / handling bars, mag + fire mode) that follows the selected weapon — visible even on short screens where the card bars hide. The menus themselves were already redesigned (#18/#25) and kept their layout and controller navigation.
### #70 Procedural gun materials
- [x] Remaining procedural guns get worn finishes: edge wear on corners, parkerized/anodized roughness variation, polymer grain, so they sit next to the real models — `gunWear()` patches the shared gun materials (black, parkerized, blued, steel, iron, polymer, FDE, OD): screen-space curvature from fwidth(normal) finds every softened edge and rubs the finish through to polished bare metal (metal parts) or lighter scuffed polymer, with lower roughness there; sits on top of the existing machining/stipple normal + handling-wear roughness maps. No extra textures, one shader variant per finish.
### #71 Mantling
- [x] MW3-style mantle over waist-high cover and window sills (hold jump at a ledge): short vaulting animation for the viewmodel and third-person body, same rules for bots and online players, never through walls — the mantle/vault itself already existed (jump at a ledge up to ~1.85 m: climb on top, or one arc through a window / over a thin wall to the far side, crashing through glass, checked against every box so never through walls). Added the missing viewmodel move: the gun swings down, pitches and rolls out of the way through the climb (eased in and out with the mantle), with a slight camera dip. Online players see each other mantle through normal position sync; bots path around/over cover with the nav grid as before.
### #72 Medium-quality contact shadows
- [x] Cheap ambient occlusion on Medium (baked vertex AO on merged level geometry at map load, or a light SSAO), so corners and props sit on the ground like on High — `contactShadows()` lays a soft rounded-square shadow footprint (padding grows with object height) under every free-standing object on the ground — crates, low walls, pillars, sandbags, ~500 per map — as one instanced draw call, Medium and up (off with Ground detail Off). Vertex AO was rejected: the merged boxes have too few vertices for it to read.

## Batch 7 — realism inventory (audit of every map, 2026-12-01)
Screenshots of all 8 maps at High (`fpshot.js MAP=0..7`), compared item by item against MW3. Ordered by how much each one breaks the illusion.
### #73 Trees
- [x] Broadleaf trees (Millbrook, Oasis edges): replace the low-poly cone canopies and faceted trunks with layered alpha-cut leaf cards on a branched trunk (tapered, bark texture, root flare), 2–3 species, colour variation, wind sway — `canopyTree()` (oak, big tree) and a rebuilt pine: fluted, slightly crooked 16-sided trunk with root flare and limbs to each cluster; every canopy cluster is a dark leafy core wrapped in 10–15 alpha-cut leaf cards (painted leaf-and-twig texture) facing every way, tinted per tree, brighter on top; pines are drooping tiers of cards round a dark cone core. New `foliage` material: alpha-tested, double-sided, wind-swayed, with a cut-out shadow depth material so shadows are leaf-shaped. Millbrook: +120k triangles, +8 draw calls.
### #74 Palms
- [x] Palm trees (Oasis, Bazaar, Firebase): curved segmented trunks with ring bark, fronds as drooping alpha-cut leaf cards with leaflets (not flat orange triangles), dead fronds hanging, coconuts — trunk is 9 fluted segments following a curve that leans harder toward the top, with dark leaf-scar rings at every joint; 11–14 fronds, each two alpha-cut `frond` cards (painted rib + leaflets) that arc out and droop, plus 4 dead brown fronds hanging against the trunk, a crown boss and coconuts. Also (toward #81): rocks were jagged icosahedron shards that read as giant spikes; now smooth weathered boulders (low-frequency lumps, flat fracture faces, buried flat base).
### #75 Grass and ground plants
- [x] Grass: muted natural colours (no neon green), thin alpha blades with tip lightening and base darkening, mixed heights, dry/yellow mix on desert maps, small weeds/flowers, denser near walls and fences — new 256 px blade texture: ~95 thin curved blades, each a gradient from dark olive base to sun-bleached tip, ~22% dry straw blades; clumps are three cards at 60° (full from any angle) with a slight random tilt, per-clump brightness variation and 30% sun-dried tint. Density unchanged (performance), flowers kept.
### #76 Shipping containers
- [x] Freight Yard containers: corrugated side panels (real geometry or normal map), door ends with locking bars and hinges, corner castings, faded paint per container, rust streaks, stencilled IDs/logos — every container now has darker corner posts with black corner castings top and bottom, top and bottom side rails, and one door end with four locking bars, cams, handles and a door seam (all non-colliding decor, so cover and nav are unchanged); the corrugated photo texture and per-container paint colour were already there. Not done: rust streaks and stencilled IDs (would need a per-container decal atlas).
### #77 Wall clutter that reads as placeholders
- [x] Flat white/blank rectangles on walls (posters, signs, AC units, boards) get real content: torn posters, painted shop signs, AC units with grilles, electrical boxes, graffiti, so nothing looks like an untextured box — the white rectangles were the `sign` and `poster` materials, which had no texture. New painted atlases (16 weathered shop signs with names + Arabic-style script, sun fade and rust run-off; 16 torn posters with headlines, emblems, staples, plus graffiti tags) and an atlas mode in the level merge: each sign/poster box gets its own cell on its broad faces and a dark frame on its edges, tint softened so the art keeps its colour. AC units/electrical boxes unchanged (already grey boxes with shading).
### #78 Windows
- [x] Windows: frames with depth and sills, glass with sky reflection + dirt, interiors that read (dark room with curtains/blinds, not a flat colour), shutters with slats — glass now has a painted dirt map (rain streaks, smudges, dust gathering at the bottom), higher reflection (env 1.6) and a touch more opacity, so panes read as glass; glazed and frosted windows get painted muntins (four panes); every window gets a protruding stone sill. All instanced and non-colliding (vaulting/breaking unchanged). Interiors were already real rooms you can see into (#28), shutters already slatted.
### #79 First-person arms
- [x] Viewmodel sleeves: fabric texture at real camo scale (not big blobs), folds/creases (normal), rolled cuff or glove gap, gloves with knuckle panels and stitching, watch — `sleeveFabric()`: a dedicated 512 px sleeve cloth spanning ~25 cm (one turn of the forearm), so the 1991 desert pattern's blotches are a few cm across, with dark/white 'chocolate chip' rocks, a woven grain and soft creases running round the arm; still tinted per class. Gloves, knuckles and the cuff were already modelled (#39).
### #80 Rifle finish
- [x] Real gun models in the viewmodel read as flat black: add proper PBR (roughness/metal maps), edge wear, a touch of dust, so rail, receiver and furniture separate under light — on load every opaque material of the real gun models gets the shared machining normal map; dark/metal parts become gun metal (metalness ≥ 0.55, roughness 0.32–0.6 with the handling-wear roughness map) and all parts get the curvature edge-wear shader (bare metal on metal, scuffed lighter on furniture). Reflections up (env 1.35).
### #81 Debris and rubble
- [x] Rubble piles and broken planks (Firebase, Crossroads): real chunked concrete with rebar, splintered planks with ends, dust at the base, instead of large flat polygons — the 'broken planks' in the audit were the jagged rock shards, now weathered boulders (#74 commit); rubble piles also get new `slab` props: tilted broken floor slabs with rusty rebar sticking out and small chunks around them. Dust at the base comes from the ground-detail gravel/drift decals (#60).
### #82 Terrain and backdrops
- [ ] Distant mountains/dunes: higher-detail silhouettes with erosion texture and atmospheric fade; ground textures break up tiling (macro variation, detail blend)
### #83 Building tops and trim
- [ ] Roof edges, gutters, downpipes, parapet caps, cornices, balconies with rails, power/phone lines between buildings on every town map
### #84 Vehicles
- [ ] Wrecked and parked vehicles (cars, trucks, Humvee-style): proper bodies with wheel arches, glass, burnt variants with rust, instead of boxes
### #85 Lights at night/dusk
- [ ] Street lamps and interior bulbs: real fixtures, light cones on walls/ground (cheap projected decals), moths/dust in the beam at dusk
### #86 Water
- [ ] Rivers/ponds (Millbrook, Oasis): normal-mapped ripples, shoreline foam/wet band, reflections, reeds at the edge

## Batch 8 — maps, weapons, loading, killcam (user request 2026-12-01)
Map rules to design and audit against (from the user's level-design notes): three main lanes with loops between them (no dead-end hallways, no single absolute chokepoint, but not so many paths it becomes a "guess map"); a centre of action that spawns funnel toward; every engagement range covered (long sightlines for snipers/LMGs, mid streets for ARs, tight interiors for SMGs/shotguns); power positions (towers, second floors) that always have a counter — a flank route, a window to grenade, an approach under cover; cover along every route, cover you can peek from; rooms you can clear corner by corner without a hidden blind spot; symmetry or carefully balanced asymmetry for spawns.
### #87 Map audit and fixes
- [ ] Audit each of the 8 maps against the rules above (top-down render + notes in this file): fix dead ends, add missing loops/flanks, give every power position a counter, add cover where routes are bare, remove blind-spot room corners
### #88 New maps
- [ ] At least two new CoD-sized maps built to the rules from the start: a tight 3-lane urban map (MW3 "Resistance"/"Seatown" scale, original layout) and a mid-size industrial/port map, each with a clear centre, power positions with counters, and all three engagement ranges
### #89 No duplicate weapons
- [x] Every weapon looks different: the rifles that currently share the M4 model (carbine, tactical, burst, short carbine, bullpup/heavy variants) each get their own receiver/handguard/stock/muzzle/magazine silhouette; SMGs, LMG, shotguns, snipers likewise; check every pair in the gun studio side by side — six rifles and two AKs were wearing the same real model: now only the 5.56 Carbine uses the M4 and only the 7.62 AR the AKM. `RIFLEV` builds the rest to their own pattern (battle rifle: quad-rail, folding skeleton stock, 20-rd steel box; tactical: long M-LOK; burst: A2 ribbed handguard, carry handle, fixed stock; short carbine: integral suppressor, PDW stock; bullpup: short quad-rail + drum; 7.62 Marksman: wood, A2 stock, straight box), 6.8 heavy = procedural black AK. SMGs each their own body (classic: fixed stock; compact .45: boxy polymer + skeleton stock; hyper: angular housing, mag ahead of the grip; PDW: bullpup shell with top magazine; mini: mag through the grip, wire stock). Shotguns: auto has a box mag, rail, black polymer; slug olive with rifled shroud, cantilever rail, ghost rings. LMGs: GPMG long barrel + carry handle + solid stock; light support gun wood club-foot stock + long curved mag. .50: three-port brake, big box, bipod. New `fps/tools/gunlineup.js IDS=…` renders any set side by side.
### #90 Per-weapon animations
- [ ] Each weapon class (and distinct weapons within it) gets its own reload choreography (AK rock-in mag, AR mag + bolt release, bullpup behind-the-grip mag, belt-fed LMG lid + belt, pump/tube shell loading one by one, bolt-action stripper/rounds, revolver speedloader, RPG rocket load), its own sprint pose, inspect, and fire kick feel (bolt carrier movement, ejection, slide lock on empty)
### #91 Loading screens
- [ ] CoD-style loading screen per map: full-bleed map art (a real in-engine render of the map), map name + location + mode, a gameplay tip, objective/intel line, a progress bar that reflects real loading, smooth fade into the match intro
### #92 Killcam
- [ ] Killcam from the killer's eyes: first-person view with their weapon model and aim, slow-motion on the final shot, red "KILLCAM" frame, killer name/weapon card, skippable; final killcam at match end like CoD; works for bots and online
