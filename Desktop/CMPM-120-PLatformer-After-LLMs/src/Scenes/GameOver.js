// GameOver.js — Win or death screen shown after the Play scene ends
// Receives { outcome: "win" | "death" } as scene data
// Transitions back to Play when R is pressed

class GameOver extends Phaser.Scene {
    constructor() {
        super('GameOver');
    }

    init(data) {
        this.outcome = data.outcome || 'death';
    }

    create() {
        const cx = 400;

        this.cameras.main.setBackgroundColor('#1a1a24');

        // --- Main Panel ---
        this.add.nineslice(cx, 300, 'ui_panel', undefined, 620, 320, 20, 20, 20, 20)
            .setOrigin(0.5);

        // --- Outcome text ---
        const isWin = this.outcome === 'win';
        const outcomeText = isWin
            ? 'The Gate is breached.\nVane will fall.'
            : 'The Hollowed claimed you.\nThe truth dies here.';
        const outcomeColor = isWin ? '#1e4620' : '#8b0000';

        this.add.text(cx, 265, outcomeText, {
            fontFamily: 'MedievalSharp',
            fontSize: '30px',
            fontStyle: 'bold',
            color: outcomeColor,
            align: 'center',
            lineSpacing: 10
        }).setOrigin(0.5);

        // --- Restart Button ---
        this.add.nineslice(cx, 375, 'ui_button', undefined, 360, 60, 15, 15, 15, 15)
            .setOrigin(0.5);
        this.add.text(cx, 375, 'Restart Journey', {
            fontFamily: 'MedievalSharp',
            fontSize: '20px',
            fontStyle: 'bold',
            color: '#1a1a1a'
        }).setOrigin(0.5);

        // --- Prompt ---
        this.add.text(cx, 435, "Press 'R' to Confirm Selection", {
            fontFamily: 'MedievalSharp',
            fontSize: '14px',
            color: '#4a2c11'
        }).setOrigin(0.5);

        // --- Input: R to restart ---
        this.input.keyboard.once('keydown-R', () => {
            this.sound.play('sfx_select');
            this.scene.start('Play');
        });
    }
}
