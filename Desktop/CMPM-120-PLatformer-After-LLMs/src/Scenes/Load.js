// Load.js — Preloads all assets and defines every animation in the game.
// Automatically transitions to Menu scene when loading is complete.

class Load extends Phaser.Scene {
    constructor() {
        super('Load');
    }

    preload() {
        // --- Loading progress bar ---
        const bar = this.add.graphics();
        const box = this.add.graphics();
        box.fillStyle(0x222222, 0.8);
        box.fillRect(240, 270, 320, 50);

        this.load.on('progress', (value) => {
            bar.clear();
            bar.fillStyle(0x8b0000, 1);
            bar.fillRect(250, 280, 300 * value, 30);
        });

        this.load.on('complete', () => {
            bar.destroy();
            box.destroy();
        });

        // --- Texture Atlases (XML/Sparrow format — must use atlasXML, not atlas) ---
        this.load.atlasXML('tiles', 'assets/spritesheet-tiles-default.png', 'assets/spritesheet-tiles-default.xml');
        this.load.atlasXML('characters', 'assets/spritesheet-characters-default.png', 'assets/spritesheet-characters-default.xml');
        this.load.atlasXML('enemies', 'assets/spritesheet-enemies-default.png', 'assets/spritesheet-enemies-default.xml');
        this.load.atlasXML('backgrounds', 'assets/spritesheet-backgrounds-default.png', 'assets/spritesheet-backgrounds-default.xml');

        // --- Tilemap (Tiled JSON export) ---
        this.load.tilemapTiledJSON('level1', 'assets/platformer-level-1.json');

        // --- UI Panel Assets (Kenney Fantasy UI Borders) ---
        this.load.image('ui_panel', 'assets/kenney_fantasy-ui-borders/PNG/Default/Transparent center/panel-transparent-center-022.png');
        this.load.image('ui_slot', 'assets/kenney_fantasy-ui-borders/PNG/Default/Transparent center/panel-transparent-center-008.png');
        this.load.image('ui_button', 'assets/kenney_fantasy-ui-borders/PNG/Default/Transparent center/panel-transparent-center-020.png');
        this.load.image('ui_divider', 'assets/kenney_fantasy-ui-borders/PNG/Default/Divider Fade/divider-fade-000.png');

        // --- Sound Effects ---
        this.load.audio('sfx_bump', 'assets/sfx_bump.ogg');
        this.load.audio('sfx_coin', 'assets/sfx_coin.ogg');
        this.load.audio('sfx_disappear', 'assets/sfx_disappear.ogg');
        this.load.audio('sfx_gem', 'assets/sfx_gem.ogg');
        this.load.audio('sfx_hurt', 'assets/sfx_hurt.ogg');
        this.load.audio('sfx_jump', 'assets/sfx_jump.ogg');
        this.load.audio('sfx_jump_high', 'assets/sfx_jump-high.ogg');
        this.load.audio('sfx_magic', 'assets/sfx_magic.ogg');
        this.load.audio('sfx_select', 'assets/sfx_select.ogg');
        this.load.audio('sfx_throw', 'assets/sfx_throw.ogg');
    }

    create() {
        this._createAnimations();

        // Auto-transition to the Menu scene
        this.scene.start('Menu');
    }

    // Define all game animations using explicit atlas frame names
    _createAnimations() {
        // --- Player animations (characters atlas) ---
        this.anims.create({
            key: 'walk',
            frames: [
                { key: 'characters', frame: 'character_beige_walk_a' },
                { key: 'characters', frame: 'character_beige_walk_b' }
            ],
            frameRate: 10, repeat: -1
        });

        this.anims.create({
            key: 'climb',
            frames: [
                { key: 'characters', frame: 'character_beige_climb_a' },
                { key: 'characters', frame: 'character_beige_climb_b' }
            ],
            frameRate: 8, repeat: -1
        });

        this.anims.create({
            key: 'idle',
            frames: [{ key: 'characters', frame: 'character_beige_idle' }],
            frameRate: 1
        });

        this.anims.create({
            key: 'jump',
            frames: [{ key: 'characters', frame: 'character_beige_jump' }],
            frameRate: 1
        });

        this.anims.create({
            key: 'duck',
            frames: [{ key: 'characters', frame: 'character_beige_duck' }],
            frameRate: 1
        });

        this.anims.create({
            key: 'hit',
            frames: [{ key: 'characters', frame: 'character_beige_hit' }],
            frameRate: 1
        });

        // --- Enemy animations (enemies atlas) ---
        this.anims.create({
            key: 'guard_walk',
            frames: [
                { key: 'enemies', frame: 'slime_normal_walk_a' },
                { key: 'enemies', frame: 'slime_normal_walk_b' }
            ],
            frameRate: 6, repeat: -1
        });

        this.anims.create({
            key: 'fly_anim',
            frames: [
                { key: 'enemies', frame: 'fly_a' },
                { key: 'enemies', frame: 'fly_b' }
            ],
            frameRate: 8, repeat: -1
        });

        this.anims.create({
            key: 'fish_anim',
            frames: [
                { key: 'enemies', frame: 'fish_blue_swim_a' },
                { key: 'enemies', frame: 'fish_blue_swim_b' }
            ],
            frameRate: 6, repeat: -1
        });

        this.anims.create({
            key: 'saw_anim',
            frames: [
                { key: 'enemies', frame: 'saw_a' },
                { key: 'enemies', frame: 'saw_b' }
            ],
            frameRate: 12, repeat: -1
        });

        this.anims.create({
            key: 'frog_anim',
            frames: [
                { key: 'enemies', frame: 'frog_idle' },
                { key: 'enemies', frame: 'frog_jump' }
            ],
            frameRate: 4, repeat: -1
        });

        // --- Flag animations (tiles atlas), one per color ---
        const flagColors = ['red', 'green', 'blue', 'yellow'];
        for (const color of flagColors) {
            this.anims.create({
                key: `flag_${color}_anim`,
                frames: [
                    { key: 'tiles', frame: `flag_${color}_a` },
                    { key: 'tiles', frame: `flag_${color}_b` }
                ],
                frameRate: 4, repeat: -1
            });
        }
    }
}
