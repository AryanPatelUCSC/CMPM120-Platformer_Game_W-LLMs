// Spawner.js — Utility class to read Tiled object layer data and create
// game entities (enemies, keys, locks, portals, flags, signs, exit zone)

class Spawner {
    constructor(scene) {
        this.scene = scene;
    }

    // Parse all objects from the "Spawns" object layer and group by entity type
    spawnAll(map) {
        const spawnLayer = map.getObjectLayer('Spawns');
        if (!spawnLayer) return null;

        const groups = {
            enemies: [],
            saws: [],
            flies: [],
            fish: [],
            frogs: [],
            keys: [],
            locks: [],
            flags: [],
            portals: [],
            playerSpawn: null,
            levelExit: null,
            storySign: null
        };

        for (const obj of spawnLayer.objects) {
            switch (obj.name) {
                case 'playerSpawn': groups.playerSpawn = obj; break;
                case 'enemySpawn': groups.enemies.push(obj); break;
                case 'sawSpawn': groups.saws.push(obj); break;
                case 'flySpawn': groups.flies.push(obj); break;
                case 'fishSpawn': groups.fish.push(obj); break;
                case 'frogSpawn': groups.frogs.push(obj); break;
                case 'key_red': case 'key_green': case 'key_yellow': case 'key_blue':
                    groups.keys.push(obj); break;
                case 'lock_red': case 'lock_green': case 'lock_yellow': case 'lock_blue':
                    groups.locks.push(obj); break;
                case 'flag_red': case 'flag_green': case 'flag_blue': case 'flag_yellow':
                    groups.flags.push(obj); break;
                case 'portalA_start': case 'portalA_end':
                case 'portalB_start': case 'portalB_end':
                    groups.portals.push(obj); break;
                case 'levelExit': groups.levelExit = obj; break;
                case 'storySign': groups.storySign = obj; break;
            }
        }

        return groups;
    }

    // Convert Tiled object coordinates to centered world position.
    // Tile objects (with gid) have Y at the bottom edge;
    // rectangle objects have Y at the top edge.
    centerCoords(obj) {
        let cx, cy;
        if (obj.gid !== undefined) {
            cx = obj.x + obj.width / 2;
            cy = obj.y - obj.height / 2;
        } else {
            cx = obj.x + obj.width / 2;
            cy = obj.y + obj.height / 2;
        }
        return { x: cx, y: cy };
    }

    // --- Enemy factories ---

    // Create a slime guard that patrols and bounces off walls/ladders
    createSlime(obj, platforms, ladders) {
        const pos = this.centerCoords(obj);
        const slime = this.scene.physics.add.sprite(pos.x, pos.y, 'enemies', 'slime_normal_walk_a');
        slime.setScale(0.8);
        slime.body.setCollideWorldBounds(true);
        slime.body.setVelocityX(80);
        slime.anims.play('guard_walk', true);
        slime.damage = 1.0;

        this.scene.physics.add.collider(slime, platforms);
        this.scene.physics.add.collider(slime, ladders);

        // AI: reverse direction on wall collision
        slime.update = () => {
            if (slime.body.blocked.left || slime.body.touching.left) {
                slime.body.setVelocityX(80);
                slime.setFlipX(false);
            }
            if (slime.body.blocked.right || slime.body.touching.right) {
                slime.body.setVelocityX(-80);
                slime.setFlipX(true);
            }
        };

        return slime;
    }

    // Create a frog that patrols and randomly jumps
    createFrog(obj, platforms) {
        const pos = this.centerCoords(obj);
        const frog = this.scene.physics.add.sprite(pos.x, pos.y, 'enemies', 'frog_idle');
        frog.setScale(0.8);
        frog.body.setCollideWorldBounds(true);
        frog.body.setVelocityX(25);
        frog.anims.play('frog_anim', true);
        frog.damage = 1.0;

        this.scene.physics.add.collider(frog, platforms);

        frog.update = () => {
            if (frog.body.blocked.left || frog.body.touching.left) {
                frog.body.setVelocityX(25);
                frog.setFlipX(false);
            }
            if (frog.body.blocked.right || frog.body.touching.right) {
                frog.body.setVelocityX(-25);
                frog.setFlipX(true);
            }
            // 2% chance per frame to jump when on the ground
            if (frog.body.blocked.down && Math.random() < 0.02) {
                frog.body.setVelocityY(-350);
                this.scene.sound.play('sfx_jump_high', { volume: 0.6 });
            }
        };

        return frog;
    }

    // Create a flying enemy that patrols horizontally ±192px from spawn
    createFly(obj) {
        const pos = this.centerCoords(obj);
        const fly = this.scene.physics.add.sprite(pos.x, pos.y, 'enemies', 'fly_a');
        fly.body.setAllowGravity(false);
        fly.body.setVelocityX(100);
        fly.anims.play('fly_anim', true);
        fly.damage = 1.0;
        fly.spawnX = pos.x;
        fly.patrolRange = 192;

        fly.update = () => {
            if (fly.x > fly.spawnX + fly.patrolRange) {
                fly.body.setVelocityX(-100);
                fly.setFlipX(true);
            }
            if (fly.x < fly.spawnX - fly.patrolRange) {
                fly.body.setVelocityX(100);
                fly.setFlipX(false);
            }
        };

        return fly;
    }

    // Create a fish enemy with the same patrol pattern as the fly
    createFish(obj) {
        const pos = this.centerCoords(obj);
        const fish = this.scene.physics.add.sprite(pos.x, pos.y, 'enemies', 'fish_blue_swim_a');
        fish.body.setAllowGravity(false);
        fish.body.setVelocityX(90);
        fish.anims.play('fish_anim', true);
        fish.damage = 1.0;
        fish.spawnX = pos.x;
        fish.patrolRange = 192;

        fish.update = () => {
            if (fish.x > fish.spawnX + fish.patrolRange) {
                fish.body.setVelocityX(-90);
                fish.setFlipX(true);
            }
            if (fish.x < fish.spawnX - fish.patrolRange) {
                fish.body.setVelocityX(90);
                fish.setFlipX(false);
            }
        };

        return fish;
    }

    // Create a saw blade hazard (static, spinning, circle collider)
    createSaw(obj) {
        const pos = this.centerCoords(obj);
        const saw = this.scene.physics.add.sprite(pos.x, pos.y, 'enemies', 'saw_a');
        saw.body.setAllowGravity(false);
        saw.body.setImmovable(true);
        saw.body.setCircle(24, 8, 8);  // Circle shape: radius 24, offset to center
        saw.anims.play('saw_anim', true);
        saw.damage = 0.5;
        return saw;
    }

    // --- Key / Lock / Flag factories ---

    // Create a colored key pickup (gravity-disabled, overlap-collected)
    createKey(obj) {
        const pos = this.centerCoords(obj);
        const color = obj.name.replace('key_', '');
        const key = this.scene.physics.add.sprite(pos.x, pos.y, 'tiles', `key_${color}`);
        key.body.setAllowGravity(false);
        key.color = color;
        return key;
    }

    // Create a lock block (static solid wall, destroyed with matching key)
    createLock(obj) {
        const pos = this.centerCoords(obj);
        const color = obj.name.replace('lock_', '');
        const lock = this.scene.physics.add.sprite(pos.x, pos.y, 'tiles', `lock_${color}`);
        lock.body.setAllowGravity(false);
        lock.body.setImmovable(true);
        lock.color = color;
        return lock;
    }

    // Create a flag indicator (animated, stops when lock is destroyed)
    createFlag(obj) {
        const pos = this.centerCoords(obj);
        const color = obj.name.replace('flag_', '');
        const flag = this.scene.add.sprite(pos.x, pos.y + 64, 'tiles', `flag_${color}_a`);
        flag.setAngle(90);
        flag.anims.play(`flag_${color}_anim`, true);
        flag.color = color;
        return flag;
    }

    // --- Portal factory ---

    // Create a portal zone (gravity-disabled, overlap-based teleporter)
    createPortal(obj) {
        const pos = this.centerCoords(obj);
        const portal = this.scene.physics.add.sprite(pos.x, pos.y, 'tiles', 'door_closed');
        portal.body.setAllowGravity(false);
        portal.body.setSize(64, 64);
        portal.name = obj.name;
        return portal;
    }

    // --- Story Sign factory ---

    createStorySign(obj) {
        const pos = this.centerCoords(obj);
        const sign = this.scene.physics.add.sprite(pos.x, pos.y, 'tiles', 'sign');
        sign.body.setAllowGravity(false);
        sign.body.setImmovable(true);
        return sign;
    }

    // --- Level Exit factory ---

    createLevelExit(obj) {
        const pos = this.centerCoords(obj);
        const exit = this.scene.physics.add.sprite(pos.x, pos.y, 'tiles', 'door_open');
        exit.body.setAllowGravity(false);
        exit.body.setSize(64, 64);
        return exit;
    }
}
