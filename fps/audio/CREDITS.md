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

## Music (`audio/music/`)

All CC BY (credit required), from OpenGameArt.org. Converted to MP3, loudness-normalised; excerpts as noted.

| File | Track | Author | Licence |
|---|---|---|---|
| `menu.mp3` | [Ashbringer (Epic Main Menu Theme)](https://opengameart.org/content/ashbringer-epic-main-menu-theme) | William Hector | CC BY |
| `deploy.mp3` | [Battle March - Epic Orchestral Music Loop](https://opengameart.org/content/battle-march-epic-orchestral-music-loop) (short version, faded) | PlayOnLoop.com | CC BY |
| `victory.mp3` | [Dream Raid (Cinematic Action Soundtrack)](https://opengameart.org/content/dream-raid-cinematic-action-soundtrack), Part I — the closing 24 s | Matthew Pablo (www.matthewpablo.com) | CC BY |
| `defeat.mp3` | [Dream Raid (Cinematic Action Soundtrack)](https://opengameart.org/content/dream-raid-cinematic-action-soundtrack), Part I — the opening 24 s, faded | Matthew Pablo (www.matthewpablo.com) | CC BY |

## Voice lines (`audio/vo/`)

Recorded voice acting by **VoiceBosch** (SoundBiter SFX library), licensed **CC BY-SA 4.0** — these trimmed/normalised clips stay under CC BY-SA 4.0. Source packs on OpenGameArt.org:

| Files | Pack |
|---|---|
| `r_*.mp3` (radio announcer: UAV/chopper/care package/air support/objective lines…) | [RADIO SOLDIER - Video Game Announcer](https://opengameart.org/content/radio-soldier-video-game-announcer) |
| `p_1…22.mp3` (pain / death grunts) | [DAMAGE SOUNDS (Male) - Audio Pack](https://opengameart.org/content/damage-sounds-male-audio-pack) |

### Squad callouts (`audio/vo/c_*.mp3`)

Bot callouts ("Reloading", "Grenade!", "Get down!", "Incoming", "Target acquired", "Over there", "There, do you see it?", "Target has been destroyed",
"They're flanking us", "We've been hit!", "Move", "Fire!", "Charge!", "Hurry!", "Affirmative", "I need to reload") are from
[Sci-Fi Trooper Voice Pack (54 lines)](https://opengameart.org/content/sci-fi-trooper-voice-pack-54-lines) by **Angus Macnaughton**, licensed **CC BY 4.0**.
Trimmed, made mono, loudness-normalised and converted to MP3; nothing else was changed.
