// Play.js — Core gameplay scene. Builds the level from Tiled data, spawns
// entities, manages HUD, camera, zones, key/lock system, portals, story sign,
// and the main game loop.

class Play extends Phaser.Scene {
    constructor() {
        super('Play');
    }

    init() {
        // Reset all game state for a fresh start each time
        this.inventory = { red: false, green: false, yellow: false, blue: false };
        this.locksActive = { red: true, green: true, yellow: true, blue: true };
        this.isReadingSign = false;
        this.nearSign = false;
        this.nearPortal = null;
        this.portalCooldown = false;
        this.lastDiscoveredLocation = '';
        this.levelExitReached = false;
    }

    create() {
        // ---- Tilemap & Layers ----
        this._buildTilemap();

        // ---- Backgrounds (parallax sky & clouds) ----
        this._buildBackgrounds();

        // ---- Spawn entities from Tiled object layer ----
        const spawner = new Spawner(this);
        const groups = spawner.spawnAll(this.map);
        if (!groups) return;

        // ---- Player ----
        this._createPlayer(groups.playerSpawn);

        // ---- Enemies & Hazards ----
        this._createEnemies(groups, spawner);

        // ---- Keys, Locks, Flags ----
        this._createKeyLockSystem(groups, spawner);

        // ---- Force Field Barrier ----
        this._createForceField();

        // ---- Portals ----
        this._createPortals(groups, spawner);

        // ---- Story Sign ----
        this._createStorySign(groups.storySign, spawner);

        // ---- Level Exit ----
        this._createLevelExit(groups.levelExit, spawner);

        // ---- Camera ----
        this._setupCamera();

        // ---- HUD (health hearts, inventory panel) ----
        this._buildHUD();

        // ---- Location Discovery Banner ----
        this._buildLocationBanner();

        // ---- Prompt Box (interaction prompts) ----
        this._buildPromptBox();

        // ---- Portal cooldown on session start (prevents accidental interaction) ----
        this.portalCooldown = true;
        this.time.delayedCall(500, () => { this.portalCooldown = false; });

        // ---- E key for interactions ----
        this.eKey = this.input.keyboard.addKey('E');

        // ---- Set up physics overlaps for key pickup, enemy damage, exit ----
        this._setupOverlaps();
    }

    // =====================================================================
    // TILEMAP
    // =====================================================================

    _buildTilemap() {
        this.map = this.make.tilemap({ key: 'level1' });

        // Add tileset: name from Tiled, image key, tile size, margin=0, spacing=1
        const tileset = this.map.addTilesetImage(
            'kenney_tilemap_packed', 'tiles', 64, 64, 0, 1
        );

        // Render the Platforms layer
        this.platformsLayer = this.map.createLayer('Platforms', tileset, 0, 0);
        this.platformsLayer.setCollisionByProperty({ collides: true });

        // Render the Ladders layer (solid for enemies, overlap for player)
        this.laddersLayer = this.map.createLayer('Ladders', tileset, 0, 0);
        this.laddersLayer.setCollisionByProperty({ collides: true });

        // Constrain physics world to the map dimensions
        this.physics.world.setBounds(
            0, 0, this.map.widthInPixels, this.map.heightInPixels
        );
    }

    // =====================================================================
    // BACKGROUNDS
    // =====================================================================

    _buildBackgrounds() {
        // Sky — slow parallax, covers the full map
        this.skyBg = this.add.image(0, 0, 'backgrounds', 'background_solid_sky')
            .setOrigin(0)
            .setDisplaySize(this.map.widthInPixels, this.map.heightInPixels)
            .setScrollFactor(0.1)
            .setDepth(-2);

        // Clouds — medium parallax, positioned at y=100
        this.cloudsBg = this.add.tileSprite(
            0, 100, this.map.widthInPixels, 256, 'backgrounds', 'background_clouds'
        ).setOrigin(0).setScrollFactor(0.3).setDepth(-1);
    }

    // Toggle sky tint and cloud visibility based on overworld/underground zone
    _updateBackgrounds() {
        const p = this.player;
        const mapH = this.map.heightInPixels;
        const mapW = this.map.widthInPixels;
        const underground = p.y > mapH * 0.5 && p.x > mapW * 0.35;

        if (underground) {
            this.skyBg.setTint(0x1a1a24);
            this.cloudsBg.setVisible(false);
        } else {
            this.skyBg.clearTint();
            this.cloudsBg.setVisible(true);
        }
    }

    // =====================================================================
    // PLAYER
    // =====================================================================

    _createPlayer(spawnObj) {
        // Center the player at their Tiled spawn position (tile object with gid)
        let x = 200, y = 600;
        if (spawnObj) {
            x = spawnObj.x + spawnObj.width / 2;
            y = spawnObj.y - spawnObj.height / 2;
        }

        this.player = new Player(this, x, y);
        this.player.cursors = this.input.keyboard.createCursorKeys();
        this.player.eKey = this.eKey;

        // Player collides with Platforms only (ladders use overlap detection)
        this.physics.add.collider(this.player, this.platformsLayer);
    }

    // =====================================================================
    // ENEMIES & HAZARDS
    // =====================================================================

    _createEnemies(groups, spawner) {
        this.enemies = [];

        // Slime guards — patrol and bounce off walls & ladders
        for (const obj of groups.enemies) {
            const slime = spawner.createSlime(obj, this.platformsLayer, this.laddersLayer);
            this.enemies.push(slime);
            this.physics.add.overlap(this.player, slime, () => {
                this.player.takeDamage(slime.damage);
            });
        }

        // Frogs — patrol with random jumping
        for (const obj of groups.frogs) {
            const frog = spawner.createFrog(obj, this.platformsLayer);
            this.enemies.push(frog);
            this.physics.add.overlap(this.player, frog, () => {
                this.player.takeDamage(frog.damage);
            });
        }

        // Flying enemies — patrol horizontally, no gravity
        for (const obj of groups.flies) {
            const fly = spawner.createFly(obj);
            this.enemies.push(fly);
            this.physics.add.overlap(this.player, fly, () => {
                this.player.takeDamage(fly.damage);
            });
        }

        // Fish enemies — patrol horizontally, no gravity
        for (const obj of groups.fish) {
            const fish = spawner.createFish(obj);
            this.enemies.push(fish);
            this.physics.add.overlap(this.player, fish, () => {
                this.player.takeDamage(fish.damage);
            });
        }

        // Saw blades — static spinning hazards
        for (const obj of groups.saws) {
            const saw = spawner.createSaw(obj);
            this.enemies.push(saw);
            this.physics.add.overlap(this.player, saw, () => {
                this.player.takeDamage(saw.damage);
            });
        }
    }

    // =====================================================================
    // KEY / LOCK / FLAG SYSTEM
    // =====================================================================

    _createKeyLockSystem(groups, spawner) {
        this.keySprites = {};
        this.lockSprites = {};
        this.flagSprites = {};

        // Keys — picked up by overlap
        for (const obj of groups.keys) {
            const keySprite = spawner.createKey(obj);
            const color = keySprite.color;
            this.keySprites[color] = keySprite;

            this.physics.add.overlap(this.player, keySprite, () => {
                // Only collect if not already collected
                if (keySprite.active && !this.inventory[color]) {
                    this.inventory[color] = true;
                    this.sound.play('sfx_coin');
                    keySprite.destroy();
                    this.updateInventoryHUD();
                }
            });
        }

        // Lock blocks — collision-based, removed when player has matching key
        for (const obj of groups.locks) {
            const lock = spawner.createLock(obj);
            const color = lock.color;
            this.lockSprites[color] = lock;

            this.physics.add.collider(this.player, lock, () => {
                if (this.inventory[color]) {
                    // Unlock: destroy lock, consume key, turn off flag
                    this.inventory[color] = false;
                    this.locksActive[color] = false;
                    lock.destroy();
                    this.sound.play('sfx_disappear');

                    if (this.flagSprites[color]) {
                        this.flagSprites[color].anims.stop();
                        this.flagSprites[color].setFrame('flag_off');
                    }

                    this.updateInventoryHUD();
                } else {
                    // Locked: play bump sound (prevent stacking)
                    const bumpSnd = this.sound.get('sfx_bump');
                    if (!bumpSnd || !bumpSnd.isPlaying) {
                        this.sound.play('sfx_bump');
                    }
                }
            });
        }

        // Flags — animated indicators near lock blocks
        for (const obj of groups.flags) {
            const flag = spawner.createFlag(obj);
            this.flagSprites[flag.color] = flag;
        }
    }

    // =====================================================================
    // FORCE FIELD BARRIER
    // =====================================================================

    _createForceField() {
        // Find the leftmost lock block X position
        let minX = Infinity;
        for (const color of Object.keys(this.lockSprites)) {
            const lock = this.lockSprites[color];
            if (lock && lock.active && lock.x < minX) {
                minX = lock.x;
            }
        }
        if (minX === Infinity) minX = 2830;

        const mapH = this.map.heightInPixels;
        const ffX = minX + 16;
        const ffY = mapH * 0.75;       // Center of bottom half
        const ffW = 32;
        const ffH = mapH / 2;

        // Create an invisible rectangle with a static physics body
        this.forceField = this.add.rectangle(ffX, ffY, ffW, ffH, 0x000000, 0);
        this.physics.add.existing(this.forceField, true);  // true = static body
        this.forceField.body.checkCollision.up = false;
        this.forceField.body.checkCollision.down = false;

        // Process callback controls whether the force field is active:
        // blocks only when locks exist AND player is in the bottom half
        this.physics.add.collider(
            this.player, this.forceField,
            null,  // No on-collide callback needed
            (player, ff) => {
                const anyLocksActive = Object.values(this.locksActive).some(v => v);
                const playerInBottomHalf = player.y > mapH / 2;
                return anyLocksActive && playerInBottomHalf;
            },
            this
        );
    }

    // =====================================================================
    // PORTALS
    // =====================================================================

    _createPortals(groups, spawner) {
        this.portals = {};

        for (const obj of groups.portals) {
            const portal = spawner.createPortal(obj);
            this.portals[obj.name] = portal;
        }
    }

    // Check if the player is close enough to any portal to interact
    _checkPortalProximity() {
        for (const [name, portal] of Object.entries(this.portals)) {
            if (!portal.active) continue;
            const dist = Phaser.Math.Distance.Between(
                this.player.x, this.player.y, portal.x, portal.y
            );
            if (dist < 60) return name;
        }
        return null;
    }

    // Handle portal interaction based on proximity and key requirements
    _handlePortalInteraction() {
        const portalName = this._checkPortalProximity();
        if (!portalName || this.portalCooldown) {
            if (!portalName) this.nearPortal = null;
            return;
        }
        this.nearPortal = portalName;

        // Sign interaction has priority over portal interaction
        if (this.nearSign) return;

        // Determine which key(s) this portal requires
        let requiredKeys = [];
        let hasKeys = false;

        if (portalName.startsWith('portalA')) {
            requiredKeys = ['red'];
            hasKeys = this.inventory.red;
        } else if (portalName.startsWith('portalB')) {
            requiredKeys = ['red', 'green', 'yellow', 'blue'];
            hasKeys = this.inventory.red && this.inventory.green
                     && this.inventory.yellow && this.inventory.blue;
        }

        if (hasKeys) {
            this._showPrompt('Press E to Enter Portal', false);

            if (Phaser.Input.Keyboard.JustDown(this.eKey)) {
                // Determine the paired portal endpoint
                let pairedName;
                if (portalName === 'portalA_start') pairedName = 'portalA_end';
                else if (portalName === 'portalA_end') pairedName = 'portalA_start';
                else if (portalName === 'portalB_start') pairedName = 'portalB_end';
                else if (portalName === 'portalB_end') pairedName = 'portalB_start';

                const paired = this.portals[pairedName];
                if (paired) {
                    // Teleport the player to the paired portal
                    this.player.setPosition(paired.x, paired.y);
                    this.sound.play('sfx_magic');

                    // Cooldown prevents re-triggering at the destination
                    this.portalCooldown = true;
                    this.time.delayedCall(800, () => { this.portalCooldown = false; });
                }
            }
        } else {
            // Show error: missing key(s)
            const names = requiredKeys.map(c => c.toUpperCase());
            const msg = names.length === 1
                ? `Requires ${names[0]} Key`
                : `Requires ${names.slice(0, -1).join(', ')}, & ${names[names.length - 1]} Keys`;
            this._showPrompt(msg, true);  // true = error text color
        }
    }

    // =====================================================================
    // STORY SIGN
    // =====================================================================

    _createStorySign(signObj, spawner) {
        if (!signObj) return;
        this.storySignSprite = spawner.createStorySign(signObj);
        this._buildStoryUI();
    }

    _buildStoryUI() {
        // 9-slice panel for story text, hidden until the player reads the sign
        this.storyBox = this.add.nineslice(400, 500, 'ui_panel', undefined, 720, 140, 20, 20, 20, 20)
            .setOrigin(0.5).setScrollFactor(0).setDepth(40).setVisible(false);

        this.storyText = this.add.text(400, 500,
            '"Kaelen, the final echo... The Hollowed forces have seized the cavern gates. ' +
            'Gather the keys scattered across the realm to breach the fortress, before the truth dies here."',
            {
                fontFamily: 'MedievalSharp',
                fontSize: '16px',
                color: '#1a1a1a',
                align: 'center',
                wordWrap: { width: 660 },
                lineSpacing: 6
            }
        ).setOrigin(0.5).setScrollFactor(0).setDepth(41).setVisible(false);
    }

    // Handle sign interaction based on proximity
    _handleSignInteraction() {
        if (!this.storySignSprite || !this.storySignSprite.active) return;

        const dist = Phaser.Math.Distance.Between(
            this.player.x, this.player.y,
            this.storySignSprite.x, this.storySignSprite.y
        );
        this.nearSign = dist < 60;

        if (!this.nearSign) {
            // Player walked away — close the sign if reading
            if (this.isReadingSign) {
                this.isReadingSign = false;
                this.storyBox.setVisible(false);
                this.storyText.setVisible(false);
            }
            return;
        }

        if (this.isReadingSign) {
            this._showPrompt('Press E to Close', false);
            if (Phaser.Input.Keyboard.JustDown(this.eKey)) {
                this.sound.play('sfx_bump');
                this.isReadingSign = false;
                this.storyBox.setVisible(false);
                this.storyText.setVisible(false);
            }
        } else {
            this._showPrompt('Press E to Read Sign', false);
            if (Phaser.Input.Keyboard.JustDown(this.eKey)) {
                this.sound.play('sfx_select');
                this.isReadingSign = true;
                this.storyBox.setVisible(true);
                this.storyText.setVisible(true);
            }
        }
    }

    // =====================================================================
    // LEVEL EXIT
    // =====================================================================

    _createLevelExit(exitObj, spawner) {
        if (!exitObj) return;
        this.levelExitSprite = spawner.createLevelExit(exitObj);

        // Immediately transition to GameOver (win) when the player overlaps the exit
        this.physics.add.overlap(this.player, this.levelExitSprite, () => {
            if (!this.levelExitReached) {
                this.levelExitReached = true;
                this.scene.start('GameOver', { outcome: 'win' });
            }
        });
    }

    // =====================================================================
    // CAMERA
    // =====================================================================

    _setupCamera() {
        this.cameras.main.setBounds(0, 0, this.map.widthInPixels, this.map.heightInPixels);
        this.cameras.main.startFollow(this.player, false, 1.0, 1.0);  // lerp 1.0 = instant
        this.cameras.main.setDeadzone(120, 60);
        this.cameras.main.roundPixels = true;
    }

    // =====================================================================
    // HUD — Health Hearts & Inventory Panel
    // =====================================================================

    _buildHUD() {
        // --- Health hearts (top-left of screen) ---
        this.hearts = [];
        for (let i = 0; i < 3; i++) {
            const heart = this.add.image(32 + i * 42, 32, 'tiles', 'hud_heart')
                .setScale(0.6).setScrollFactor(0).setDepth(30);
            this.hearts.push(heart);
        }

        // --- Inventory panel (9-slice, below hearts) ---
        this.add.nineslice(16, 55, 'ui_panel', undefined, 260, 100, 20, 20, 20, 20)
            .setOrigin(0, 0).setScrollFactor(0).setDepth(30);

        this.add.text(146, 62, 'Inventory', {
            fontFamily: 'MedievalSharp', fontSize: '15px',
            fontStyle: 'bold', color: '#1a1a1a'
        }).setOrigin(0.5).setScrollFactor(0).setDepth(31);

        // Four key slots arranged horizontally
        const keyColors = ['red', 'green', 'yellow', 'blue'];
        this.keyIcons = {};
        this.keyLabels = {};

        for (let i = 0; i < 4; i++) {
            const color = keyColors[i];
            const sx = 34 + i * 56;
            const sy = 85;

            // Slot background
            this.add.image(sx + 22, sy + 12, 'ui_slot')
                .setDisplaySize(44, 44).setScrollFactor(0).setDepth(31);

            // Key icon (dimmed when uncollected)
            this.keyIcons[color] = this.add.image(sx + 22, sy + 12, 'tiles', `key_${color}`)
                .setScale(0.7).setAlpha(0.25).setScrollFactor(0).setDepth(32);

            // Quantity label below the icon
            this.keyLabels[color] = this.add.text(sx + 22, sy + 38, '0', {
                fontFamily: 'MedievalSharp', fontSize: '12px', color: '#1a1a1a'
            }).setOrigin(0.5).setScrollFactor(0).setDepth(33);
        }
    }

    // Redraw health hearts based on the player's current health value
    updateHealthHUD() {
        let remainder = this.player.health;
        for (let i = 0; i < 3; i++) {
            if (remainder >= 1.0) {
                this.hearts[i].setFrame('hud_heart');
                remainder -= 1.0;
            } else if (remainder >= 0.5) {
                this.hearts[i].setFrame('hud_heart_half');
                remainder -= 0.5;
            } else {
                this.hearts[i].setFrame('hud_heart_empty');
            }
        }
    }

    // Refresh inventory panel after a key is picked up or consumed
    updateInventoryHUD() {
        for (const color of ['red', 'green', 'yellow', 'blue']) {
            const collected = this.inventory[color];
            this.keyIcons[color].setAlpha(collected ? 1.0 : 0.25);
            this.keyLabels[color].setText(collected ? '1' : '0');
            this.keyLabels[color].setColor(collected ? '#8b0000' : '#1a1a1a');
        }
    }

    // =====================================================================
    // PROMPT BOX — Interaction prompts near the center of the screen
    // =====================================================================

    _buildPromptBox() {
        this.promptBox = this.add.nineslice(400, 250, 'ui_button', undefined, 200, 40, 15, 15, 15, 15)
            .setOrigin(0.5).setScrollFactor(0).setDepth(10).setVisible(false);

        this.promptText = this.add.text(400, 250, '', {
            fontFamily: 'MedievalSharp', fontSize: '16px',
            fontStyle: 'bold', color: '#1a1a1a'
        }).setOrigin(0.5).setScrollFactor(0).setDepth(11).setVisible(false);
    }

    // Show a prompt message; isError uses dark red text instead of dark fill
    _showPrompt(text, isError) {
        this.promptText.setText(text);
        this.promptText.setColor(isError ? '#8b0000' : '#1a1a1a');

        // Dynamically size the panel to fit the text width
        const textWidth = this.promptText.width;
        this.promptBox.setSize(textWidth + 40, 40);

        this.promptBox.setVisible(true);
        this.promptText.setVisible(true);
    }

    _hidePrompt() {
        this.promptBox.setVisible(false);
        this.promptText.setVisible(false);
    }

    // =====================================================================
    // LOCATION DISCOVERY SYSTEM
    // =====================================================================

    _buildLocationBanner() {
        // Subtitle: "Location discovered"
        this.locSubtitle = this.add.text(400, 225, 'Location discovered', {
            fontFamily: 'MedievalSharp', fontSize: '14px', color: '#555555'
        }).setOrigin(0.5).setScrollFactor(0).setDepth(40).setVisible(false).setAlpha(0);

        // Title: the zone name (set dynamically)
        this.locTitle = this.add.text(400, 255, '', {
            fontFamily: 'MedievalSharp', fontSize: '28px',
            fontStyle: 'bold', color: '#8b0000'
        }).setOrigin(0.5).setScrollFactor(0).setDepth(40).setVisible(false).setAlpha(0);

        // Decorative dividers flanking the subtitle
        this.locDividerL = this.add.image(280, 225, 'ui_divider')
            .setScrollFactor(0).setDepth(40).setVisible(false).setAlpha(0);
        this.locDividerR = this.add.image(520, 225, 'ui_divider')
            .setScrollFactor(0).setDepth(40).setVisible(false).setAlpha(0);
    }

    // Determine the current zone name based on the player's position
    _getCurrentZone() {
        const p = this.player;
        const mw = this.map.widthInPixels;
        const mh = this.map.heightInPixels;
        const px = p.x / mw;   // 0..1 horizontal fraction
        const py = p.y / mh;   // 0..1 vertical fraction

        // Priority order from DESIGN.md §11.1
        if (py > 0.5 && px > 0.35 && px < 0.6) return "Vane's Sunken Crypts";
        if (py > 0.5 && px >= 0.6) return "The Hollowed Bastion";
        if (px < 0.28) return "Village of Aethel";
        if (px >= 0.28 && px < 0.6) return "Moat of the Whispering Falls";
        return "Fortress of Aethelred";
    }

    // Trigger the discovery animation when the player enters a new zone
    _updateLocationDiscovery() {
        const zone = this._getCurrentZone();
        if (zone === this.lastDiscoveredLocation) return;
        this.lastDiscoveredLocation = zone;

        // Kill any existing tweens on banner elements
        this.tweens.killTweensOf([
            this.locSubtitle, this.locTitle,
            this.locDividerL, this.locDividerR
        ]);

        // Set the zone name and reset element state
        this.locTitle.setText(zone);
        const bannerEls = [this.locSubtitle, this.locTitle, this.locDividerL, this.locDividerR];
        bannerEls.forEach(el => el.setVisible(true).setAlpha(0).setScale(1.0));

        // Phase 1: Fade in over 600ms
        this.tweens.add({
            targets: bannerEls,
            alpha: 1.0,
            duration: 600
        });

        // Phase 2: Hold for 2000ms, then dissolve out
        this.time.delayedCall(600 + 2000, () => {
            this.tweens.add({
                targets: bannerEls,
                alpha: 0,
                scaleX: 0.8,
                scaleY: 0.2,
                duration: 800,
                ease: 'Quad.easeOut',
                onComplete: () => bannerEls.forEach(el => el.setVisible(false))
            });
        });
    }

    // =====================================================================
    // PHYSICS OVERLAPS (one-shot or continuous interactions)
    // =====================================================================

    _setupOverlaps() {
        // Enemy damage overlaps are already set up in _createEnemies
        // Key pickup overlaps are already set up in _createKeyLockSystem
        // Level exit overlap is already set up in _createLevelExit
        // Sign & portal use proximity checks in update (no physics overlap needed)
    }

    // =====================================================================
    // MAIN UPDATE LOOP
    // =====================================================================

    update() {
        if (this.player.isDead) return;

        // Reset proximity flags (recalculated each frame)
        this.nearSign = false;
        this.nearPortal = null;

        // Update player movement and animation
        this.player.update();

        // Update enemy AI each frame
        for (const enemy of this.enemies) {
            if (enemy.update) enemy.update();
        }

        // Handle story sign interaction (proximity-based)
        this._handleSignInteraction();

        // Handle portal interaction (proximity-based, suppressed near sign)
        this._handlePortalInteraction();

        // Hide prompt if player is not near any interactable
        if (!this.nearSign && !this.nearPortal) {
            this._hidePrompt();
        }

        // Update parallax backgrounds based on player zone
        this._updateBackgrounds();

        // Check for location zone transitions
        this._updateLocationDiscovery();
    }
}
