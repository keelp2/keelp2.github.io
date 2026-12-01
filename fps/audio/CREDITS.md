# Audio credits

All recorded sound effects below are **CC0 (public domain)**, downloaded from OpenGameArt.org. They were trimmed, made mono,
peak-normalised and faded for the game; nothing else was changed. Attribution isn't required by CC0, but we give it gladly.

| Files in `audio/sfx/` | Source | Author |
|---|---|---|
| `gun_rifle` (AR-15), `gun_ak` (AK-47), `gun_smg` (Carl Gustav M45), `gun_lmg` (Savage 10 .300 Blackout), `gun_shotgun_a/b` (Benelli Nova, Winchester Model 12), `gun_sniper_a/b` (Tikka T3, Mosin Nagant), `gun_dmr` (Norinco SKS), `gun_pistol_a/b` (Walther PPQ, Colt 1911), `gun_revolver` (S&W 642) | [The Free Firearm Sound Library](https://opengameart.org/content/the-free-firearm-sound-library) — "near distance" single shots, plus the "mid distance" takes as `gun_*_far` | The Free Firearm Sound Library team (posted to OpenGameArt by bart) |
| `magin_a`, `magin_b`, `shell` | [Gun Reload Sound Effects](https://opengameart.org/content/gun-reload-sound-effects) | Brian MacIntosh (BMacZero) |
| `pump_a` | [Gun Reload Sounds](https://opengameart.org/content/gun-reload-sounds) | SpringySpringo |
| `pump_b` | [Shotgun Reload Sound Effects](https://opengameart.org/content/shotgun-reload-sound-effects) | zer0_sol |

| `step_stone_*`, `step_sand_*` (also used for dirt) | [Fantozzi's Footsteps (Grass/Sand & Stone)](https://opengameart.org/content/fantozzis-footsteps-grasssand-stone) | Fantozzi (posted by qubodup) |
| `step_concrete_*` | [Footsteps](https://opengameart.org/content/footsteps-0) | GboxMikeFozzy |
| `step_metal_*` | [Metal footsteps on concrete](https://opengameart.org/content/metal-footsteps-on-concrete) | Thimras |

Everything else in the game's audio (suppressed shots, mag-out, charging handles, wood and grass footsteps, explosions, UI)
is synthesised at runtime in `src/04-audio.js`; guns without a recording also fall back to the synthesiser.
