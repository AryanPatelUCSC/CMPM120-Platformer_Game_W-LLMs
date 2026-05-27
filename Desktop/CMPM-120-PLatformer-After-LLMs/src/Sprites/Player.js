// Player.js — Player sprite class with movement states, health, damage,
// particle effects, and animation management

class Player extends Phaser.Physics.Arcade.Sprite {
    constructor(scene, x, y) {
        super(scene, x, y, 'characters', 'character_beige_idle');

        // --- Physics properties ---
        this.SCALE = 0.5;
        this.ACCEL = 600;
        this.DRAG = 800;
        this.JUMP_VEL = -700;
        this.CLIMB_VEL = 250;
        this.setScale(this.SCALE);

        // --- Health ---
        this.health = 3.0;
        this.maxHealth = 3.0;

        // --- Movement state ---
        this.isClimbing = false;
        this.isCrouching = false;
        this.isInvulnerable = false;
        this.isDead = false;

        // --- Input references (set by Play scene) ---
        this.cursors = null;
        this.eKey = null;

        scene.add.existing(this);
        scene.physics.add.existing(this);

        this.body.setCollideWorldBounds(true);
        // Adjust hitbox to fit the scaled character (source art is 128×128)
        this.body.setSize(40, 64);
        this.body.setOffset(44, 32);

        // --- Particle effects ---
        this._createParticles(scene);

        // Track jump key to prevent held-input jumping
        this._jumpPressed = false;
    }

    // Create run-trail and jump-dust particle emitters
    _createParticles(scene) {
        // Procedurally generate an 8×8 white circle for dust particles
        if (!scene.textures.exists('dust')) {
            const gfx = scene.make.graphics({ add: false });
            gfx.fillStyle(0xffffff, 0.8);
            gfx.fillCircle(4, 4, 4);
            gfx.generateTexture('dust', 8, 8);
            gfx.destroy();
        }

        // Continuous run trail emitter — emits white dust while running
        this.runEmitter = scene.add.particles(0, 0, 'dust', {
            lifespan: 100,
            speed: { min: 10, max: 30 },
            angle: { min: 250, max: 290 },
            scale: { start: 0.6, end: 0 },
            frequency: 30,
            emitting: false
        });

        // Jump dust burst emitter — fires 12 particles on jump
        this.jumpEmitter = scene.add.particles(0, 0, 'dust', {
            lifespan: 250,
            speed: { min: 30, max: 120 },
            angle: { min: 200, max: 340 },
            gravityY: 100,
            scale: { start: 1, end: 0 },
            frequency: -1   // Manual burst only
        });
    }

    // Called every frame by the Play scene
    update() {
        if (this.isDead) return;

        const onGround = this.body.blocked.down || this.body.touching.down;
        const onLadder = this._isOnLadder();
        const up = this.cursors.up.isDown;
        const down = this.cursors.down.isDown;
        const left = this.cursors.left.isDown;
        const right = this.cursors.right.isDown;

        // ---- Climbing state (highest priority) ----
        // Enter climbing when overlapping a ladder and pressing up/down
        if (onLadder && (up || down)) {
            this.isClimbing = true;
        }
        // Leave climbing if we walk off a ladder
        if (this.isClimbing && !onLadder) {
            this.isClimbing = false;
        }
        // If standing on ground near a ladder and not pressing up/down, walk normally
        if (this.isClimbing && onGround && !up && !down) {
            this.isClimbing = false;
        }

        if (this.isClimbing) {
            this._handleClimbing(up, down, left, right);
            return; // Skip other states while climbing
        }

        // Re-enable gravity when not climbing
        this.body.setAllowGravity(true);

        // ---- Crouching state ----
        if (down && onGround) {
            this.isCrouching = true;
            this._handleCrouching();
            return;
        }
        this.isCrouching = false;

        // ---- Walking / horizontal movement ----
        this._handleWalking(left, right, onGround);

        // ---- Jumping ----
        this._handleJumping(onGround, up);
    }

    // Check if the player overlaps a ladder tile at their current position
    _isOnLadder() {
        const map = this.scene.map;
        if (!map) return false;

        const tileX = Math.floor(this.x / map.tileWidth);
        const tileY = Math.floor((this.y + 8) / map.tileHeight); // Check slightly below center

        const tile = map.getTileAt(tileX, tileY, false, 'Ladders');
        return tile !== null;
    }

    // Handle climbing movement: vertical on ladder, reduced horizontal speed
    _handleClimbing(up, down, left, right) {
        this.body.setAllowGravity(false);
        this.body.setVelocityY(0);

        if (up) this.body.setVelocityY(-this.CLIMB_VEL);
        if (down) this.body.setVelocityY(this.CLIMB_VEL);

        // Horizontal movement while climbing (slower than walking)
        if (left) {
            this.body.setVelocityX(-this.ACCEL * 0.5);
            this.setFlipX(true);
        } else if (right) {
            this.body.setVelocityX(this.ACCEL * 0.5);
            this.setFlipX(false);
        } else {
            this.body.setVelocityX(0);
        }

        this.anims.play('climb', true);
        this.runEmitter.stop();
    }

    // Handle crouching: stationary on the ground
    _handleCrouching() {
        this.body.setVelocityX(0);
        this.body.setAccelerationX(0);
        this.anims.play('duck', true);
        this.runEmitter.stop();
    }

    // Handle walking: acceleration, drag, sprite flipping, and run particles
    _handleWalking(left, right, onGround) {
        if (left) {
            this.body.setAccelerationX(-this.ACCEL);
            this.setFlipX(true);
        } else if (right) {
            this.body.setAccelerationX(this.ACCEL);
            this.setFlipX(false);
        } else {
            this.body.setAccelerationX(0);
            this.body.setDragX(this.DRAG);
        }

        // Emit run trail particles when moving on the ground
        if (onGround && (left || right) && Math.abs(this.body.velocity.x) > 50) {
            this.runEmitter.emitting = true;
            const offsetX = this.flipX ? -8 : 8;
            this.runEmitter.setPosition(this.x + offsetX, this.y + 24);
        } else {
            this.runEmitter.stop();
        }

        // Select animation based on airborne state
        if (!onGround) {
            this.anims.play('jump', true);
        } else if (left || right) {
            this.anims.play('walk', true);
        } else {
            this.anims.play('idle', true);
        }
    }

    // Handle jumping: only triggers on the frame the key is first pressed
    _handleJumping(onGround, up) {
        if (!up) {
            this._jumpPressed = false;
        }
        if (up && onGround && !this._jumpPressed && !this.isCrouching) {
            this.body.setVelocityY(this.JUMP_VEL);
            this._jumpPressed = true;

            // Burst jump dust at the player's feet
            this.jumpEmitter.setPosition(this.x, this.y + 24);
            this.jumpEmitter.explode(12);

            this.scene.sound.play('sfx_jump');
        }
    }

    // Take damage from an enemy or hazard
    takeDamage(amount) {
        // Skip if already invulnerable, dead, or physics body disabled
        if (this.isInvulnerable || this.isDead || !this.body.enable) return;

        this.health -= amount;
        this.scene.sound.play('sfx_hurt');

        // Spawn a floating heart indicator at the player's position
        this._spawnDamageIndicator(amount);

        // Redraw the health HUD immediately
        this.scene.updateHealthHUD();

        if (this.health <= 0) {
            this._die();
        } else {
            this._flashInvulnerable();
        }
    }

    // Spawn a floating heart sprite that tweens upward and fades out over 600ms
    _spawnDamageIndicator(amount) {
        const frame = amount === 0.5 ? 'hud_heart_half' : 'hud_heart';
        const heart = this.scene.add.image(this.x, this.y - 20, 'tiles', frame)
            .setScale(0.4)
            .setDepth(25);

        this.scene.tweens.add({
            targets: heart,
            y: heart.y - 64,
            alpha: 0,
            duration: 600,
            onComplete: () => heart.destroy()
        });
    }

    // Flash the player sprite between visible (alpha=1) and semi-transparent (alpha=0.3)
    // 100ms per half-cycle, 4 repetitions ≈ 800ms total
    _flashInvulnerable() {
        this.isInvulnerable = true;

        this.scene.tweens.add({
            targets: this,
            alpha: { from: 1.0, to: 0.3 },
            duration: 100,
            yoyo: true,
            repeat: 3,
            onComplete: () => {
                this.setAlpha(1.0);
                this.isInvulnerable = false;
            }
        });
    }

    // Handle player death: disable body, play hit animation, then transition
    _die() {
        this.isDead = true;
        this.body.enable = false;
        this.runEmitter.stop();
        this.anims.play('hit', true);

        this.scene.time.delayedCall(500, () => {
            this.scene.scene.start('GameOver', { outcome: 'death' });
        });
    }

    // Clean up particle emitters on destroy
    destroy() {
        if (this.runEmitter) this.runEmitter.destroy();
        if (this.jumpEmitter) this.jumpEmitter.destroy();
        super.destroy();
    }
}
