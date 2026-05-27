// Main entry point — creates the Phaser game instance with configuration
// and registers all game scenes

const config = {
    type: Phaser.AUTO,
    width: 800,
    height: 600,
    backgroundColor: '#1a1a24',
    pixelArt: true,          // Nearest-neighbor scaling for pixel art
    roundPixels: true,       // Round all rendering coordinates to integers
    physics: {
        default: 'arcade',
        arcade: {
            gravity: { y: 1500 },  // World gravity: 1500 px/s²
            debug: false
        }
    },
    scene: [Load, Menu, Play, GameOver]
};

const game = new Phaser.Game(config);
