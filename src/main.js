// Modern-ish Phaser 3 top-down zombie shooter prototype
// Features: responsive scaling, generated placeholder textures, mobile touch controls (virtual joystick + tap-to-shoot), waves, HUD, particles, localStorage high score.

const WIDTH = 900;
const HEIGHT = 600;

class BootScene extends Phaser.Scene {
  constructor() { super('BootScene'); }
  preload() {}
  create() {
    // Scale manager
    this.scale.scaleMode = Phaser.Scale.FIT;
    this.scale.pageAlignHorizontally = true;
    this.scale.pageAlignVertically = true;

    this.scene.start('PreloadScene');
  }
}

class PreloadScene extends Phaser.Scene {
  constructor() { super('PreloadScene'); }

  preload() {
    // Generate simple textures for player, bullet, zombie, particles
    const g = this.make.graphics({ x: 0, y: 0, add: false });

    // Player texture (circle with gun muzzle)
    g.clear();
    g.fillStyle(0x00aaff, 1);
    g.fillCircle(16, 16, 12);
    g.fillStyle(0x00334d, 1);
    g.fillRect(18, 14, 8, 4); // muzzle stub
    g.generateTexture('player', 32, 32);

    // Bullet
    g.clear();
    g.fillStyle(0xffff66, 1);
    g.fillRect(0, 0, 6, 6);
    g.generateTexture('bullet', 6, 6);

    // Zombie
    g.clear();
    g.fillStyle(0x77bb55, 1);
    g.fillRect(0, 0, 28, 28);
    g.fillStyle(0x335522, 1);
    g.fillRect(4, 6, 8, 6); // eye patch look
    g.generateTexture('zombie', 28, 28);

    // Particle
    g.clear();
    g.fillStyle(0xff4444, 1);
    g.fillCircle(3, 3, 3);
    g.generateTexture('blood', 6, 6);

    // Simple button texture
    g.clear();
    g.fillStyle(0x333333, 0.95);
    g.fillRoundedRect(0, 0, 220, 46, 8);
    g.lineStyle(2, 0xffffff, 0.06);
    g.strokeRoundedRect(1, 1, 218, 44, 8);
    g.generateTexture('btn', 220, 46);

    // Load audio placeholders (silence) - user can replace files later
    // We'll not include audio files to keep repo small; code supports audio if added to assets/.

    // Loading text
    this.add.text(WIDTH/2, HEIGHT/2, 'Loading...', { font: '20px Arial', fill: '#ffffff' }).setOrigin(0.5);
  }

  create() {
    this.scene.start('MenuScene');
  }
}

class MenuScene extends Phaser.Scene {
  constructor() { super('MenuScene'); }
  create() {
    this.add.text(WIDTH/2, 120, 'Zombie Assault', { font: '48px Arial', fill: '#ffdddd' }).setOrigin(0.5);

    const startBtn = this.add.image(WIDTH/2, 260, 'btn').setInteractive({ useHandCursor: true }).setOrigin(0.5);
    const startText = this.add.text(startBtn.x, startBtn.y, 'Start Game', { font: '20px Arial', fill: '#fff' }).setOrigin(0.5);

    const info = this.add.text(WIDTH/2, HEIGHT-80, 'WASD or arrows • Click/tap to shoot • Virtual joystick on mobile', { font: '14px Arial', fill: '#ccc' }).setOrigin(0.5);

    startBtn.on('pointerdown', () => this.scene.start('GameScene'));

    // Show high score
    const hs = localStorage.getItem('zombie_highscore') || 0;
    this.add.text(WIDTH/2, 200, `High score: ${hs}`, { font: '18px Arial', fill: '#ffee33' }).setOrigin(0.5);
  }
}

class GameScene extends Phaser.Scene {
  constructor() { super('GameScene'); }

  create() {
    this.running = true;
    this.score = 0;
    this.wave = 1;
    this.playerMaxHp = 5;
    this.playerHp = this.playerMaxHp;

    // Groups
    this.bullets = this.physics.add.group();
    this.zombies = this.physics.add.group();

    // Player sprite (physics-enabled)
    this.player = this.add.sprite(WIDTH/2, HEIGHT/2, 'player');
    this.physics.add.existing(this.player);
    this.player.body.setCollideWorldBounds(true);

    // Player shooting cooldown
    this.lastShot = 0;
    this.fireRate = 220; // ms

    // Controls
    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys('W,A,S,D');

    // Pointer to shoot
    this.input.on('pointerdown', (p) => {
      if (!this.running) return;
      this.shoot(p.worldX, p.worldY);
    });

    // Colliders
    this.physics.add.overlap(this.bullets, this.zombies, this.bulletHitsZombie, null, this);
    this.physics.add.overlap(this.player, this.zombies, this.zombieHitsPlayer, null, this);

    // Particles
    this.particles = this.add.particles('blood');

    // Spawn timer
    this.nextWaveTimer = this.time.addEvent({ delay: 1000, callback: () => {}, loop: true });
    this.spawnTimer = this.time.addEvent({ delay: 1200, callback: this.spawnZombie, callbackScope: this, loop: true });

    // HUD
    this.scoreText = this.add.text(12, 12, 'Score: 0', { font: '18px Arial', fill: '#fff' });
    this.hpText = this.add.text(12, 36, `HP: ${this.playerHp}`, { font: '16px Arial', fill: '#ff6666' });
    this.waveText = this.add.text(WIDTH - 12, 12, `Wave: ${this.wave}`, { font: '16px Arial', fill: '#fff' }).setOrigin(1, 0);

    // Mobile: add simple virtual joystick
    this.createVirtualJoystick();

    // High score
    this.highScore = parseInt(localStorage.getItem('zombie_highscore') || '0', 10);
  }

  update(time, delta) {
    if (!this.running) return;

    const speed = 220;
    let vx = 0, vy = 0;
    if (this.cursors.left.isDown || this.keys.A.isDown) vx = -speed;
    else if (this.cursors.right.isDown || this.keys.D.isDown) vx = speed;
    if (this.cursors.up.isDown || this.keys.W.isDown) vy = -speed;
    else if (this.cursors.down.isDown || this.keys.S.isDown) vy = speed;

    // Virtual joystick overrides
    if (this.joystick && (this.joystick.forceX || this.joystick.forceY)) {
      vx = this.joystick.forceX * speed;
      vy = this.joystick.forceY * speed;
    }

    this.player.body.setVelocity(vx, vy);

    // Rotate towards pointer (visual)
    const pointer = this.input.activePointer;
    const angle = Phaser.Math.Angle.Between(this.player.x, this.player.y, pointer.worldX, pointer.worldY);
    this.player.rotation = angle;

    // Wave difficulty increase
    if (this.score >= this.wave * 100) {
      this.wave += 1;
      this.waveText.setText('Wave: ' + this.wave);
      // Speed up spawn
      this.spawnTimer.delay = Math.max(400, this.spawnTimer.delay - 80);
    }

    // Clean bullets out of bounds
    this.bullets.children.each((b) => {
      if (b && (b.x < -20 || b.x > WIDTH+20 || b.y < -20 || b.y > HEIGHT+20)) b.destroy();
    });
  }

  shoot(tx, ty) {
    const now = this.time.now;
    if (now - this.lastShot < this.fireRate) return;
    this.lastShot = now;

    const bullet = this.physics.add.image(this.player.x, this.player.y, 'bullet');
    bullet.setDepth(1);
    bullet.body.setSize(6,6);
    const angle = Phaser.Math.Angle.Between(this.player.x, this.player.y, tx, ty);
    const speed = 600;
    this.physics.velocityFromRotation(angle, speed, bullet.body.velocity);
    bullet.rotation = angle;
    this.bullets.add(bullet);

    // destroy bullet after 2s
    this.time.delayedCall(2000, () => bullet.destroy());
  }

  spawnZombie() {
    // spawn location on edges
    const edge = Phaser.Math.Between(0, 3);
    let x = 0, y = 0;
    if (edge === 0) { x = Phaser.Math.Between(0, WIDTH); y = -30; }
    else if (edge === 1) { x = Phaser.Math.Between(0, WIDTH); y = HEIGHT + 30; }
    else if (edge === 2) { x = -30; y = Phaser.Math.Between(0, HEIGHT); }
    else { x = WIDTH + 30; y = Phaser.Math.Between(0, HEIGHT); }

    const z = this.physics.add.sprite(x, y, 'zombie');
    z.hp = Phaser.Math.Between(1, Math.min(3, Math.floor(this.wave / 2) + 1));
    z.setDepth(0.5);
    this.zombies.add(z);

    // Move toward player continuously
    const speed = Phaser.Math.Between(40 + this.wave*2, 110 + this.wave*2);
    this.physics.moveToObject(z, this.player, speed);

    // small wander behaviour: every 500-900ms adjust velocity slightly toward player
    z.moveTimer = this.time.addEvent({ delay: Phaser.Math.Between(500, 900), loop: true, callback: () => {
      if (!z.body) return;
      this.physics.moveToObject(z, this.player, Phaser.Math.Between(30 + this.wave*2, speed));
    }});
  }

  bulletHitsZombie(bullet, zombie) {
    if (!bullet.active || !zombie.active) return;
    bullet.destroy();
    zombie.hp -= 1;

    // particle
    this.particles.createEmitter({ x: zombie.x, y: zombie.y, speed: { min: 40, max: 150 }, lifespan: 300, scale: { start: 1, end: 0.2 }, quantity: 6, blendMode: 'ADD' }).explode(6, zombie.x, zombie.y);

    if (zombie.hp <= 0) {
      if (zombie.moveTimer) zombie.moveTimer.remove();
      zombie.destroy();
      this.score += 10;
      this.scoreText.setText('Score: ' + this.score);
    }
  }

  zombieHitsPlayer(player, zombie) {
    if (!zombie.active || !player.active) return;
    // Apply damage and knockback
    if (this.lastPlayerHit && this.time.now - this.lastPlayerHit < 600) return; // brief invuln
    this.lastPlayerHit = this.time.now;

    this.playerHp -= 1;
    this.hpText.setText(`HP: ${this.playerHp}`);

    // blood
    this.particles.createEmitter({ x: player.x, y: player.y, speed: { min: 40, max: 100 }, lifespan: 400, scale: { start: 1, end: 0.2 }, quantity: 8 }).explode(8, player.x, player.y);

    // knockback
    const angle = Phaser.Math.Angle.Between(zombie.x, zombie.y, player.x, player.y);
    this.physics.velocityFromRotation(angle, 200, player.body.velocity);

    // remove zombie
    if (zombie.moveTimer) zombie.moveTimer.remove();
    zombie.destroy();

    if (this.playerHp <= 0) this.endGame();
  }

  endGame() {
    this.running = false;
    this.spawnTimer.remove();
    this.zombies.children.each(z => { if (z.moveTimer) z.moveTimer.remove(); });

    // Check high score
    if (this.score > this.highScore) {
      localStorage.setItem('zombie_highscore', String(this.score));
      this.highScore = this.score;
    }

    // show game over
    const go = this.add.text(WIDTH/2, HEIGHT/2 - 20, 'GAME OVER', { font: '40px Arial', fill: '#ffdddd' }).setOrigin(0.5);
    const info = this.add.text(WIDTH/2, HEIGHT/2 + 30, `Score: ${this.score}\nHigh Score: ${this.highScore}\nClick/Tap to restart`, { font: '18px Arial', fill: '#fff', align: 'center' }).setOrigin(0.5);

    this.input.once('pointerdown', () => this.scene.restart());
  }

  createVirtualJoystick() {
    // Only create on touch-capable devices
    if (!this.sys.game.device.input.touch) {
      this.joystick = null;
      return;
    }

    const base = this.add.circle(90, HEIGHT - 90, 50, 0x000000, 0.25).setScrollFactor(0).setDepth(5);
    const thumb = this.add.circle(90, HEIGHT - 90, 26, 0xffffff, 0.35).setScrollFactor(0).setDepth(6);
    base.setInteractive();

    this.joystick = { base, thumb, forceX: 0, forceY: 0, dragging: false };

    base.on('pointerdown', (p) => {
      this.joystick.dragging = true;
      thumb.x = p.x; thumb.y = p.y;
    });
    this.input.on('pointermove', (p) => {
      if (!this.joystick.dragging) return;
      const dx = p.x - base.x;
      const dy = p.y - base.y;
      const dist = Math.min(Math.sqrt(dx*dx + dy*dy), 48);
      const angle = Math.atan2(dy, dx);
      thumb.x = base.x + Math.cos(angle) * dist;
      thumb.y = base.y + Math.sin(angle) * dist;
      this.joystick.forceX = (Math.cos(angle) * dist) / 48;
      this.joystick.forceY = (Math.sin(angle) * dist) / 48;
    });
    this.input.on('pointerup', () => {
      if (!this.joystick.dragging) return;
      this.joystick.dragging = false;
      thumb.x = base.x; thumb.y = base.y;
      this.joystick.forceX = 0; this.joystick.forceY = 0;
    });

    // Tap to shoot should still work via pointerdown on whole canvas
  }
}

const config = {
  type: Phaser.AUTO,
  parent: 'game',
  width: WIDTH,
  height: HEIGHT,
  backgroundColor: '#111111',
  physics: { default: 'arcade', arcade: { debug: false } },
  scene: [BootScene, PreloadScene, MenuScene, GameScene]
};

window.game = new Phaser.Game(config);
