# Game Design Document — Echoes of the Vanguard

## 1. Overview

**Genre:** 2D side-scrolling platformer with key-collection puzzle mechanics
**Perspective:** Side view, camera follows the player with a deadzone
**Canvas resolution:** 800 × 600 pixels
**Pixel art scaling:** Nearest-neighbor (pixel-art mode)
**World gravity:** 1500 px/s² (downward)

The player controls a lone adventurer navigating a dark fantasy world, collecting four colored keys to unlock sealed passages, reach portals, and ultimately breach a fortress. The single level spans an overworld and an underground, connected by ladders. Enemies patrol set routes and deal contact damage. The game ends when the player reaches the exit zone with all keys obtained, or when health reaches zero.

---

## 2. Scene Flow

```
Load → Menu → Play → GameOver
                  ↑       │
                  └───────┘  (R key restarts into Play)
```

| Scene | Purpose | Transition In | Transition Out |
|---|---|---|---|
| **Load** | Preload all assets and register all animation definitions | Game start | → Menu (automatic after assets load) |
| **Menu** | Title screen with controls display | From Load | → Play (SPACE key) |
| **Play** | Core gameplay | From Menu or GameOver | → GameOver (on death or reaching exit) |
| **GameOver** | Win or death screen | From Play | → Play (R key) |

Scene data is passed from Play to GameOver as `{ outcome: "win" | "death" }`.

---

## 3. Player Avatar

### 3.1 Physics Properties

| Property | Value |
|---|---|
| Sprite scale | 0.5 (half-size of source art) |
| Horizontal acceleration | 600 px/s² |
| Horizontal drag (deceleration when no input) | 800 px/s² |
| Jump velocity | −700 px/s (upward) |
| Climbing velocity | ±250 px/s (up/down) |
| Gravity | Normal (1500 px/s²) — disabled while on ladders |
| Collide with world bounds | Yes |

### 3.2 Health

- Starting health: **3.0** (represented as 3 hearts)
- Health is a floating-point value allowing half-heart increments
- On damage: health decreases by the damage amount; if health ≤ 0, the player dies

### 3.3 Movement States

The player has four mutually exclusive movement states, with priority:

**1. Climbing** (highest priority)
- Activated when the player overlaps a ladder tile AND the up or down key is held
- Gravity is disabled; the player moves at 250 px/s vertically
- If on a ladder but not pressing up/down, the player hangs in place (velocity = 0, gravity off) **only if not standing on ground**. If standing on ground near a ladder, gravity is re-enabled and the player walks normally.
- Horizontal movement works while climbing; the player plays the "climb" animation regardless of horizontal direction
- Jump is disabled while climbing

**2. Crouching**
- Activated when down is held AND the player is on the ground AND not climbing
- Horizontal velocity and acceleration are zeroed; the player is stationary
- Jump is disabled while crouching

**3. Walking**
- Left/Right applies acceleration of 600 px/s² in the pressed direction
- The sprite flips horizontally to face the direction of movement
- When no horizontal key is pressed, acceleration is zeroed and drag (800 px/s²) decelerates the player
- Jump is available while walking on the ground

**4. Jumping**
- Triggered by pressing up while on the ground and not crouching or climbing
- Sets vertical velocity to −700 px/s
- Jump is a single-frame input check (not held — only triggers on key-press frame)
- The "jump" animation plays whenever the player is airborne and not climbing (this overrides walk/idle)

### 3.4 Damage & Invulnerability

When the player overlaps an enemy or hazard:
- **If not currently invulnerable and physics body is enabled**: take damage
- The player becomes invulnerable (cannot take damage again until the flash cycle ends)
- The health HUD is redrawn immediately
- A "sfx_hurt" sound plays
- A floating heart indicator image spawns at the player's position and tweens upward 64px while fading out over 600ms, then is destroyed
  - If damage = 0.5, the indicator uses the "hud_heart_half" frame; otherwise "hud_heart"
- **If health > 0 after damage**: the player sprite flashes (alpha oscillates between 1.0 and 0.3, 100ms per half-cycle, 4 repetitions = ~800ms total). After the flash, invulnerability ends and alpha returns to 1.0.
- **If health ≤ 0 after damage**: the player's physics body is disabled (can no longer move or collide), the "hit" animation plays, particle trail stops, and after a 500ms delay the scene transitions to GameOver with outcome "death".

### 3.5 Particle Effects

| Effect | Type | Trigger | Behavior |
|---|---|---|---|
| **Run trail** | Continuous emitter | While moving left/right on ground | White dust particles, slight upward drift, 100ms lifespan, 30ms frequency. Emitter positioned at foot offset (x ± 8, y + 24 relative to sprite origin) depending on direction. |
| **Jump dust** | Burst (12 particles) | On jump initiation | White dust particles, radial speed 30–120 px/s, downward gravity 100, 250ms lifespan, scale 1→0. Emitted at foot position (y + 24). |

The dust particle texture is a procedurally generated 8×8 white circle (fill color 0xffffff at 0.8 alpha, radius 4, centered in an 8×8 canvas).

---

## 4. Controls

| Input | Action |
|---|---|
| ← / → | Move left / right |
| ↑ | Jump (when on ground) / Climb up (when on ladder) |
| ↓ | Crouch (when on ground) / Climb down (when on ladder) |
| E | Interact: read/close story sign, enter portal |
| SPACE | Start game from menu |
| R | Restart from GameOver screen |

---

## 5. Level Structure

### 5.1 Tilemap

- **File:** `platformer-level-1.json` (Tiled JSON export)
- **Tileset name:** `kenney_tilemap_packed` (loaded as atlas key `"tiles"`)
- **Tile size:** 64 × 64 px
- **Tile spacing:** 1px (margin between tiles in the spritesheet)
- **Map dimensions:** 60 tiles wide × 20 tiles tall = 3840 × 1280 world pixels
- **Orientation:** Orthogonal
- **Render order:** Right-down

### 5.2 Tile Layers

| Layer Name | Purpose | Collision |
|---|---|---|
| **Platforms** | Solid ground, walls, and ceilings | Tiles with custom property `collides: true` are solid for the player and for ground-walking enemies |
| **Ladders** | Climbing surfaces | Tiles with `collides: true` are solid for guards (slimes). For the player, ladders are detected via overlap — the player does NOT collide with ladder tiles, but instead checks whether a ladder tile exists at the player's world position each frame to enable climbing state. |

**Collision property:** Each tile in the tileset has a boolean custom property named `collides`. Only tiles where `collides = true` generate physics colliders. This is not based on tile index — it is a per-tile property set in the Tiled editor.

**Key tile IDs with `collides = true`** (from the tileset): IDs 9, 29, 30, and others. The full list is defined per-tile in the tileset definition within the JSON.

### 5.3 Backgrounds

| Layer | Atlas Key | Frame | Scroll Factor | Position |
|---|---|---|---|---|
| Sky | `"backgrounds"` | `"background_solid_sky"` | 0.1 (slow parallax) | (0, 0), full map size |
| Clouds | `"backgrounds"` | `"background_clouds"` | 0.3 (medium parallax) | (0, 100), 256px tall |

- In **underground zones** (player Y > 50% of map height AND player X > 35% of map width): the sky is tinted dark (`0x1a1a24`) and clouds are hidden.
- In **overworld zones**: the sky tint is cleared and clouds are visible.
- These transitions are instant (no fade).

### 5.4 World Bounds

The physics world bounds are set to the full tilemap dimensions (3840 × 1280). The player cannot move outside these bounds. The camera is also bounded to the map.

---

## 6. Entity Spawning from Tiled

All interactive objects are placed in a Tiled object layer named **"Spawns"**. The object's `name` property determines what type of entity to create. Objects may be tile objects (with a `gid`) or plain rectangles.

### 6.1 Object Name Reference

| Object Name | Entity Type | Count in Level |
|---|---|---|
| `playerSpawn` | Player start position | 1 |
| `enemySpawn` | Slime guard | 2 |
| `sawSpawn` | Saw blade | 6 |
| `blockHazardSpawn` | Static hazard block | (none in current level) |
| `flySpawn` | Flying enemy | 2 |
| `fishSpawn` | Fish enemy | 2 |
| `frogSpawn` | Frog | 2 |
| `key_red` | Red key | 1 |
| `key_green` | Green key | 1 |
| `key_yellow` | Yellow key | 1 |
| `key_blue` | Blue key | 1 |
| `lock_red` | Red lock block | 1 |
| `lock_green` | Green lock block | 1 |
| `lock_blue` | Blue lock block | 1 |
| `lock_yellow` | Yellow lock block | 1 |
| `flag_red` | Red flag indicator | 1 |
| `flag_green` | Green flag indicator | 1 |
| `flag_blue` | Blue flag indicator | 1 |
| `flag_yellow` | Yellow flag indicator | 1 |
| `portalA_start` | Portal A entrance | 1 |
| `portalA_end` | Portal A exit | 1 |
| `portalB_start` | Portal B entrance | 1 |
| `portalB_end` | Portal B exit | 1 |
| `levelExit` | Win zone | 1 |
| `storySign` | Story signpost | 1 |

### 6.2 Coordinate Centering

Tiled objects with `width` and `height` must be centered before spawning:
- **Center X:** `obj.x + obj.width / 2`
- **Center Y:** depends on whether the object has a `gid` (tile object):
  - With `gid`: `obj.y - obj.height / 2` (Tiled stores tile objects with Y at the bottom edge)
  - Without `gid`: `obj.y + obj.height / 2` (rectangle objects have Y at the top edge)

For the player spawn specifically, the centering follows the `gid` rule (it is a tile object with height 128).

---

## 7. Enemies & Hazards

All enemies deal contact damage on overlap with the player. There is no attack button — the only player-enemy interaction is taking damage.

### 7.1 Slime Guard

| Property | Value |
|---|---|
| Atlas frame (initial) | `"enemies"`, `"slime_normal_walk_a"` |
| Animation | `"guard_walk"` — 2-frame walk cycle at 6 fps, looping |
| Gravity | Normal (1500 px/s²) |
| Collide with world bounds | Yes |
| Initial horizontal velocity | 80 px/s (rightward) |
| Horizontal drag | None — constant velocity |
| Damage to player | **1.0** (full heart) |
| AI behavior | Walks in current direction. Reverses direction on collision with a wall or platform edge (checks `body.blocked.left` and `body.blocked.right`). Velocity magnitude stays at 80 px/s. Sprite flips to face movement direction. |
| Colliders | Collides with **Platforms** layer and **Ladders** layer (ladders act as solid for guards) |

### 7.2 Frog

| Property | Value |
|---|---|
| Atlas frame (initial) | `"enemies"`, `"frog_idle"` |
| Animation | `"frog_anim"` — 2-frame cycle at 4 fps, looping |
| Gravity | Normal |
| Collide with world bounds | Yes |
| Initial horizontal velocity | 25 px/s (rightward) |
| Damage to player | **1.0** |
| AI behavior — walking | Same wall-bounce patrol as guards, but at 25 px/s |
| AI behavior — jumping | When on the ground (`body.blocked.down`), there is a **2% chance per frame** of jumping. Jump velocity: −350 px/s (upward). When a frog jumps, a "sfx_jump_high" sound plays at 0.6 volume. |
| Colliders | Collides with **Platforms** layer only |

### 7.3 Flying Enemy (Fly)

| Property | Value |
|---|---|
| Atlas frame (initial) | `"enemies"`, `"fly_a"` |
| Animation | `"fly_anim"` — 2-frame cycle at 8 fps, looping |
| Gravity | Disabled |
| Horizontal velocity | 100 px/s (rightward initially) |
| Damage to player | **1.0** |
| AI behavior | Patrols horizontally ±192 px from its spawn X coordinate. When reaching either boundary, velocity reverses and the sprite flips. No vertical movement. |
| Colliders | None — does not collide with any tile layer |

### 7.4 Fish Enemy

| Property | Value |
|---|---|
| Atlas frame (initial) | `"enemies"`, `"fish_blue_swim_a"` |
| Animation | `"fish_anim"` — 2-frame cycle at 6 fps, looping |
| Gravity | Disabled |
| Horizontal velocity | 90 px/s (rightward initially) |
| Damage to player | **1.0** |
| AI behavior | Same patrol pattern as fly: ±192 px from spawn X. |
| Colliders | None |

### 7.5 Saw Blade

| Property | Value |
|---|---|
| Atlas frame (initial) | `"enemies"`, `"saw_a"` |
| Animation | `"saw_anim"` — 2-frame cycle at 12 fps, looping |
| Gravity | Disabled |
| Immovable | Yes — cannot be pushed by physics |
| Collision shape | Circle with radius 24 px (instead of default rectangle) |
| Damage to player | **0.5** (half-heart) |
| AI behavior | Static — stays at spawn position, does not move |
| Colliders | None — does not collide with tile layers |

### 7.6 Static Hazard Block

| Property | Value |
|---|---|
| Atlas frame (initial) | `"enemies"`, `"block_idle"` |
| Animation | None (single static frame) |
| Gravity | Disabled |
| Immovable | Yes |
| Damage to player | **1.0** |
| AI behavior | None — purely static |
| Colliders | None |

---

## 8. Key & Lock System

### 8.1 Keys

- **Four key colors:** red, green, yellow, blue
- Each key is a floating, gravity-disabled sprite placed in the level via Tiled
- The player picks up a key by overlapping it
- On pickup: a "sfx_coin" sound plays, the key is destroyed, and the inventory is updated to mark that color as collected
- Keys are one-shot — once collected, they are gone from the world

### 8.2 Lock Blocks

- **Four lock blocks**, one per color, placed via Tiled
- Lock blocks are **static** physics bodies — they do not move
- The player collides with lock blocks (they act as solid walls)
- When the player touches a lock block, the game checks if the player has the matching color key in inventory:
  - **If yes:** The lock block is destroyed, the key is consumed (inventory set back to `false` for that color), a "sfx_disappear" sound plays, and the corresponding flag indicator is turned off
  - **If no:** A "sfx_bump" sound plays (but only if the sound is not already playing — prevents audio stacking)
- The flag indicator for a color is turned off by: stopping its animation and setting its frame to `"flag_off"`

### 8.3 Force Field Barrier

An invisible physics zone blocks the player from progressing past the lock-block corridor while any lock blocks remain active.

| Property | Value |
|---|---|
| Position | X = leftmost lock block X + 16, Y = center of bottom half of map |
| Size | 32 px wide × (map height / 2) tall |
| Collision | Left and right sides only — `checkCollision.up = false`, `checkCollision.down = false` |
| Active condition | Lock blocks remain AND player is in the bottom half of the map (`player.y > map.heightInPixels / 2`) |
| Immovable | Yes |
| When all locks destroyed | The force field collider's process callback returns false, so the player passes through freely |

This design ensures the force field only blocks the underground corridor, not the overworld areas above.

### 8.4 Flag Indicators

- Four animated flag sprites placed near the lock blocks
- Each flag has a 2-frame animation at 4 fps, looping
- When the corresponding lock is destroyed, the flag stops animating and shows the `"flag_off"` frame
- Flags are rotated 90 degrees (set via `setAngle(90)`) and offset 64px below their Tiled object position

---

## 9. Portal System

### 9.1 Portal Pairs

| Pair | Entrance | Exit | Key Requirement |
|---|---|---|---|
| **A** | `portalA_start` | `portalA_end` | Red key |
| **B** | `portalB_start` | `portalB_end` | All four keys (red, green, yellow, blue) |

Portals are bidirectional — each endpoint teleports to the other. Each portal is a gravity-disabled physics zone. Portals are detected by overlap with the player.

### 9.2 Portal Interaction

- When the player overlaps a portal AND the portal cooldown is not active:
  - **If key requirement met:** Display "Press E to Enter Portal". Pressing E teleports the player to the paired portal's position, plays "sfx_magic", and activates an 800ms cooldown (prevents re-triggering immediately on arrival).
  - **If key requirement NOT met:** Display an error message in dark red text: "Requires RED Key" (for portal A) or "Requires RED, GREEN, YELLOW, & BLUE Keys" (for portal B).
- Portal cooldown is also active for the first 500ms of each play session (prevents accidental immediate interaction).

### 9.3 Exit Zone

- A single gravity-disabled physics zone at the `levelExit` Tiled object position (64 × 64 px)
- When the player overlaps this zone, the scene transitions immediately to GameOver with outcome `"win"`

---

## 10. Story Sign Interaction

- A single story signpost exists in the level, placed via a `storySign` Tiled object
- The sign is a gravity-disabled, immovable physics sprite using the `"sign"` frame from the tiles atlas
- The player interacts with the sign via overlap detection (not collision)

### Interaction Flow

1. **Player overlaps sign and is NOT currently reading:**
   - Display "Press E to Read Sign"
   - If E pressed: play "sfx_select", set reading state to true, show story text box and story text

2. **Player overlaps sign and IS currently reading:**
   - Display "Press E to Close"
   - If E pressed: play "sfx_bump", set reading state to false, hide story box and text

3. **Player stops overlapping sign:**
   - Reading state is reset to false, story box and text are hidden immediately

### Story Text

> "Kaelen, the final echo... The Hollowed forces have seized the cavern gates. Gather the keys scattered across the realm to breach the fortress, before the truth dies here."

### Story UI

- A 9-slice panel (720 × 140 px) positioned at screen center-bottom (y=500)
- Text is centered, 16px MedievalSharp font, with word wrap at 660px width and 6px line spacing

### Interaction Priority

Portal interaction is suppressed while the player is near the story sign. This prevents conflicting "Press E" prompts.

---

## 11. Location Discovery System

### 11.1 Zone Definitions

The map is divided into named zones based on the player's position as a percentage of the total map dimensions. Zones are checked in priority order (first matching zone wins):

| Priority | Zone Name | Condition (player position relative to map) | Atmosphere |
|---|---|---|---|
| 1 | Vane's Sunken Crypts | Y > 50% AND X > 35% AND X < 60% | Underground (dark sky, no clouds) |
| 2 | The Hollowed Bastion | Y > 50% AND X ≥ 60% | Underground (dark sky, no clouds) |
| 3 | Village of Aethel | X < 28% | Overworld (normal sky, clouds visible) |
| 4 | Moat of the Whispering Falls | X ≥ 28% AND X < 60% | Overworld (normal sky, clouds visible) |
| 5 | Fortress of Aethelred | X ≥ 60% (and Y ≤ 50%) | Overworld (normal sky, clouds visible) |

### 11.2 Discovery Animation

When the player enters a zone for the first time (or re-enters a zone after being in a different zone), a location banner appears:

1. Kill any active tweens on the banner elements
2. Set the location name text
3. Position decorative dividers flanking the "Location discovered" subtitle
4. All banner elements: set visible, alpha = 0, scale = 1.0
5. **Fade in:** Tween alpha to 1.0 over 600ms
6. **Hold:** Wait 2000ms at full opacity
7. **Dissolve out:** Tween alpha to 0, scaleY to 0.2, scaleX to 0.8 over 800ms with Quad ease-out
8. **Cleanup:** Set all elements to invisible

The banner only fires when the zone name changes from the previously active zone (deduplicated via `lastDiscoveredLocation`).

---

## 12. HUD & UI

### 12.1 Health Hearts

- 3 heart images displayed at the top-left of the screen (positions: x = 32, 74, 116 at y = 32)
- Each heart is scaled to 0.6, scroll factor 0 (stays on screen), depth 30
- Heart frames from the tiles atlas:
  - Full heart: `"hud_heart"`
  - Half heart: `"hud_heart_half"`
  - Empty heart: `"hud_heart_empty"`
- Hearts update from left to right. The algorithm:
  1. Start with `remainder = player.health`
  2. For each heart slot (0–2):
     - If remainder ≥ 1.0: show full heart, subtract 1.0
     - Else if remainder ≥ 0.5: show half heart, subtract 0.5
     - Else: show empty heart

### 12.2 Inventory Panel

- 9-slice panel at (16, 55), 260 × 100 px, origin top-left
- Title: "Inventory" at (146, 62), 15px bold MedievalSharp, dark fill
- Four key slots arranged horizontally starting at (34, 85), each 56px apart
  - Each slot: a 44 × 44 background image
  - Key icon: the colored key frame from tiles atlas, scaled to 0.7
  - Quantity label: "0" or "1" centered below the icon
- **Uncollected key:** icon alpha = 0.25, quantity = "0", fill = dark (#1a1a1a)
- **Collected key:** icon alpha = 1.0, quantity = "1", fill = dark red (#8b0000)

### 12.3 Prompt Box

- A 9-slice button panel centered at screen (400, 250), initially hidden
- Displays interaction prompts: "Press E to Read Sign", "Press E to Enter Portal", "Requires RED Key", etc.
- The panel width dynamically adjusts to `textWidth + 40`
- The text uses 16px bold MedievalSharp, dark fill (#1a1a1a) — except for error messages which use dark red (#8b0000)

### 12.4 Location Banner

- Subtitle: "Location discovered" — 14px MedievalSharp, gray (#555555), at (400, 225)
- Title: zone name — 28px bold MedievalSharp, dark red (#8b0000), at (400, 255)
- Two decorative divider images flanking the subtitle

### 12.5 UI Rendering Rules

All HUD elements have **scroll factor 0** (fixed on screen regardless of camera position). Depth ordering:
- HUD hearts and inventory panel: depth 30
- Inventory title and slot contents: depth 31–33
- Prompt box: depth 10–11
- Story box: depth 40–41
- Location banner: depth 40–41

---

## 13. Camera

- **Bounds:** Full tilemap (3840 × 1280)
- **Follow target:** Player sprite
- **Lerp:** 1.0, 1.0 (instantaneous lock — no smooth interpolation)
- **Deadzone:** 120 × 60 px rectangle centered on screen. The camera only moves when the player exits this rectangle.
- **Round pixels:** Enabled — all rendering coordinates are rounded to integers to prevent sub-pixel shimmer

---

## 14. Menu Screen

- **Background:** Solid dark (`#1a1a24`)
- **Title:** "Echoes of the Vanguard" — 38px bold MedievalSharp, dark red (#8b0000), centered at (400, 95) inside a 640 × 110 9-slice panel
- **Controls panel:** 540 × 220 9-slice panel at (400, 290) containing:
  - "CONTROLS:" header
  - ← / → : Move Left / Right
  - ↑ : Jump / Climb Up Ladder
  - ↓ : Crouch / Climb Down Ladder
  - E : Interact (Portals / Signs)
  - Text: 18px MedievalSharp, dark fill (#1a1a1a), left-aligned, 4px line spacing
- **Start button:** 320 × 60 9-slice panel at (400, 475) with "Begin Journey" text (20px bold)
- **Prompt:** "Press SPACEBAR to Continue" — 16px bold white (#ffffff) at (400, 525)
- **Attribution:** "Framework: Phaser 3/4 | Assets Pack: Kenney (kenney.nl) / Font: MedievalSharp by Wojciech Kalinowski" — 12px gray (#555555) at (400, 570)
- **Transition:** SPACE key → play "sfx_select" → start Play scene

---

## 15. GameOver Screen

- **Background:** Solid dark (`#1a1a24`)
- **Main panel:** 620 × 320 9-slice panel at (400, 300)
- **Outcome text** (determined by scene data):
  - **Win:** "The Gate is breached. / Vane will fall." — dark green (#1e4620)
  - **Death:** "The Hollowed claimed you. / The truth dies here." — dark red (#8b0000)
  - 30px bold MedievalSharp, centered, 10px line spacing
- **Restart button:** 360 × 60 9-slice panel at (400, 375) with "Restart Journey" (20px bold, dark fill)
- **Prompt:** "Press 'R' to Confirm Selection" — 14px brown (#4a2c11) at (400, 435)
- **Transition:** R key → play "sfx_select" → restart Play scene (state is fully reset via init)

---

## 16. Sound Effects

| Sound Key | File | Trigger Context |
|---|---|---|
| `sfx_bump` | `sfx_bump.ogg` | Player touches a lock block without the matching key |
| `sfx_coin` | `sfx_coin.ogg` | Player picks up a key |
| `sfx_disappear` | `sfx_disappear.ogg` | Lock block is destroyed (matching key consumed) |
| `sfx_gem` | `sfx_gem.ogg` | (Loaded but not currently used in game logic) |
| `sfx_hurt` | `sfx_hurt.ogg` | Player takes damage |
| `sfx_jump` | `sfx_jump.ogg` | Player jumps |
| `sfx_jump_high` | `sfx_jump-high.ogg` | Frog jumps (at 0.6 volume) |
| `sfx_magic` | `sfx_magic.ogg` | Player teleports through a portal |
| `sfx_select` | `sfx_select.ogg` | Menu/GameOver selection confirmation; sign interaction open |
| `sfx_throw` | `sfx_throw.ogg` | (Loaded but not currently used in game logic) |

---

## 17. Art Assets

### 17.1 Texture Atlases

| Atlas Key | Image File | XML Data File | Content |
|---|---|---|---|
| `"tiles"` | `spritesheet-tiles-default.png` | `spritesheet-tiles-default.xml` | Tilemap tiles, keys, locks, flags, hearts, sign, decorative elements |
| `"characters"` | `spritesheet-characters-default.png` | `spritesheet-characters-default.xml` | Player character (beige astronaut variant) |
| `"enemies"` | `spritesheet-enemies-default.png` | `spritesheet-enemies-default.xml` | Slime guards, saw blades, flies, fish, frogs, hazard blocks |
| `"backgrounds"` | `spritesheet-backgrounds-default.png` | `spritesheet-backgrounds-default.xml` | Sky and cloud background tiles |

All atlases use XML format (Sparrow/Starling compatible).

### 17.2 Character Animation Frames

All frames are from the `"characters"` atlas:

| Animation | Frames | Frame Rate | Loop |
|---|---|---|---|
| `walk` | `character_beige_walk_a`, `character_beige_walk_b` | 10 fps | Yes |
| `climb` | `character_beige_climb_a`, `character_beige_climb_b` | 8 fps | Yes |
| `idle` | `character_beige_idle` | — | No |
| `jump` | `character_beige_jump` | — | No |
| `duck` | `character_beige_duck` | — | No |
| `front` | `character_beige_front` | — | No |
| `hit` | `character_beige_hit` | — | No |

### 17.3 Enemy Animation Frames

All frames are from the `"enemies"` atlas:

| Animation | Frames | Frame Rate | Loop |
|---|---|---|---|
| `guard_walk` | `slime_normal_walk_a`, `slime_normal_walk_b` | 6 fps | Yes |
| `fly_anim` | `fly_a`, `fly_b` | 8 fps | Yes |
| `fish_anim` | `fish_blue_swim_a`, `fish_blue_swim_b` | 6 fps | Yes |
| `saw_anim` | `saw_a`, `saw_b` | 12 fps | Yes |
| `frog_anim` | `frog_idle`, `frog_jump` | 4 fps | Yes |

### 17.4 Flag Animation Frames

All frames are from the `"tiles"` atlas. There are four color variants:

| Animation | Frames | Frame Rate | Loop |
|---|---|---|---|
| `flag_red_anim` | `flag_red_a`, `flag_red_b` | 4 fps | Yes |
| `flag_green_anim` | `flag_green_a`, `flag_green_b` | 4 fps | Yes |
| `flag_blue_anim` | `flag_blue_a`, `flag_blue_b` | 4 fps | Yes |
| `flag_yellow_anim` | `flag_yellow_a`, `flag_yellow_b` | 4 fps | Yes |

Static frame `"flag_off"` is used when a lock is destroyed.

### 17.5 Key & Lock Atlas Frames

All from the `"tiles"` atlas:

| Item | Frame |
|---|---|
| Red key | `key_red` |
| Green key | `key_green` |
| Yellow key | `key_yellow` |
| Blue key | `key_blue` |
| Red lock | `lock_red` |
| Green lock | `lock_green` |
| Yellow lock | `lock_yellow` |
| Blue lock | `lock_blue` |
| Sign | `sign` |

### 17.6 UI Panel Assets

From the Kenney Fantasy UI Borders pack:

| Asset Key | File Path |
|---|---|
| `ui_panel` | `kenney_fantasy-ui-borders/PNG/Default/Transparent center/panel-transparent-center-022.png` |
| `ui_slot` | `kenney_fantasy-ui-borders/PNG/Default/Transparent center/panel-transparent-center-008.png` |
| `ui_button` | `kenney_fantasy-ui-borders/PNG/Default/Transparent center/panel-transparent-center-020.png` |
| `ui_divider` | `kenney_fantasy-ui-borders/PNG/Default/Divider Fade/divider-fade-000.png` |

### 17.7 9-Slice Inset Values

| UI Element | Left | Right | Top | Bottom |
|---|---|---|---|---|
| `ui_panel` | 20 | 20 | 20 | 20 |
| `ui_button` | 15 | 15 | 15 | 15 |
| `ui_slot` | Not sliced (used as a plain image) | | | |

### 17.8 Tilemap File

- **File:** `platformer-level-1.json` (Tiled JSON format, version 1.12.1)
- **Source:** `platformer-level-1.tmx` (Tiled project file, also in assets)

### 17.9 Procedural Texture

The dust particle texture (`"dust"`) is generated at runtime: an 8×8 canvas with a white circle (fill 0xffffff at 0.8 alpha, radius 4).

---

## 18. Typography

- **Font family:** MedievalSharp (Google Fonts)
- The font must be preloaded before the game canvas renders text to avoid a race condition where the canvas falls back to a default font on the first frame. This is done by loading the Google Fonts CSS in the HTML `<head>` and placing a hidden DOM element that uses the font.
- **Colors used:**
  - `#1a1a1a` — primary body text (high contrast on light UI panels)
  - `#8b0000` — dark red for titles, alerts, error messages, inventory count
  - `#1e4620` — dark green for win-state text
  - `#ffffff` — white for menu prompt text
  - `#555555` — gray for subtitles and attribution text
  - `#4a2c11` — brown for GameOver restart prompt

---

## 19. Scene Background Colors

| Scene | Background Color |
|---|---|
| Menu | `#1a1a24` (very dark blue-gray) |
| GameOver | `#1a1a24` |
| Play (overworld) | Determined by background tile sprites |
| Play (underground) | Sky tinted `0x1a1a24`, clouds hidden |
