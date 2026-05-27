// Menu.js — Title screen scene with game title, controls display, and start prompt
// Transitions to Play scene when SPACE is pressed

class Menu extends Phaser.Scene {
    constructor() {
        super('Menu');
    }

    create() {
        const cx = 400;  // Center X of canvas

        // Dark background
        this.cameras.main.setBackgroundColor('#1a1a24');

        // --- Title Panel ---
        const titlePanel = this.add.nineslice(cx, 95, 'ui_panel', undefined, 640, 110, 20, 20, 20, 20)
            .setOrigin(0.5);
        this.add.text(cx, 95, 'Echoes of the Vanguard', {
            fontFamily: 'MedievalSharp',
            fontSize: '38px',
            fontStyle: 'bold',
            color: '#8b0000'
        }).setOrigin(0.5);

        // --- Controls Panel ---
        const ctrlPanel = this.add.nineslice(cx, 290, 'ui_panel', undefined, 540, 220, 20, 20, 20, 20)
            .setOrigin(0.5);

        const controlsText = [
            'CONTROLS:',
            '',
            '\u2190 / \u2192  :  Move Left / Right',
            '\u2191  :  Jump / Climb Up Ladder',
            '\u2193  :  Crouch / Climb Down Ladder',
            'E  :  Interact (Portals / Signs)'
        ];

        this.add.text(cx - 240, 195, controlsText.join('\n'), {
            fontFamily: 'MedievalSharp',
            fontSize: '18px',
            color: '#1a1a1a',
            lineSpacing: 4
        });

        // --- Start Button ---
        const startBtn = this.add.nineslice(cx, 475, 'ui_button', undefined, 320, 60, 15, 15, 15, 15)
            .setOrigin(0.5);
        this.add.text(cx, 475, 'Begin Journey', {
            fontFamily: 'MedievalSharp',
            fontSize: '20px',
            fontStyle: 'bold',
            color: '#1a1a1a'
        }).setOrigin(0.5);

        // --- Prompt text ---
        this.add.text(cx, 525, "Press SPACEBAR to Continue", {
            fontFamily: 'MedievalSharp',
            fontSize: '16px',
            fontStyle: 'bold',
            color: '#ffffff'
        }).setOrigin(0.5);

        // --- Attribution ---
        this.add.text(cx, 570, 'Framework: Phaser 3/4 | Assets Pack: Kenney (kenney.nl) / Font: MedievalSharp by Wojciech Kalinowski', {
            fontFamily: 'MedievalSharp',
            fontSize: '12px',
            color: '#555555'
        }).setOrigin(0.5);

        // --- Input: SPACE to start ---
        this.input.keyboard.once('keydown-SPACE', () => {
            this.sound.play('sfx_select');
            this.scene.start('Play');
        });
    }
}
