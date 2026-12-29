import { Controls } from './controls.js';
import { getWind, movePlayer } from './physics.js';
import { Player } from './player.js';

const WIDTH = 960;
const HEIGHT = 540;
const WORLD_WIDTH = 2760;
const SHARD_COUNT = 6;

const PLATFORMS = [
  { x: 0, y: 488, width: 510, height: 80 },
  { x: 620, y: 488, width: 370, height: 80 },
  { x: 1100, y: 488, width: 520, height: 80 },
  { x: 1730, y: 488, width: 450, height: 80 },
  { x: 2290, y: 488, width: 470, height: 80 },
  { x: 280, y: 382, width: 150, height: 16 },
  { x: 755, y: 365, width: 145, height: 16 },
  { x: 1240, y: 380, width: 155, height: 16 },
  { x: 1870, y: 365, width: 150, height: 16 },
  { x: 2390, y: 355, width: 150, height: 16 }
];

const SHARDS = [
  { x: 345, y: 341 }, { x: 680, y: 440 }, { x: 825, y: 322 },
  { x: 1190, y: 440 }, { x: 1940, y: 322 }, { x: 2450, y: 312 }
];

const WIND_LINES = Array.from({ length: 44 }, (_, index) => ({
  x: (index * 197 + 73) % WORLD_WIDTH,
  y: 95 + (index * 83) % 310,
  length: 18 + (index * 11) % 52,
  speed: 22 + (index * 7) % 35
}));

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d');
    if (!this.context) throw new Error('Canvas 2D is not supported by this browser.');

    this.controls = new Controls();
    this.player = new Player(70, 448);
    this.state = 'ready';
    this.cameraX = 0;
    this.time = 0;
    this.lastTime = 0;
    this.lives = 3;
    this.collected = new Set();
    this.frame = this.frame.bind(this);

    this.elements = {
      overlay: document.querySelector('#screen-overlay'),
      start: document.querySelector('#start-button'),
      pause: document.querySelector('#pause-button'),
      objective: document.querySelector('#objective'),
      shards: document.querySelector('#shards'),
      lives: document.querySelector('#lives'),
      windArrow: document.querySelector('#wind-arrow'),
      windSpeed: document.querySelector('#wind-speed')
    };

    this.elements.start.addEventListener('click', () => this.start());
    this.elements.pause.addEventListener('click', () => this.togglePause());
    window.addEventListener('keydown', (event) => {
      if (event.code === 'KeyP' && !event.repeat && this.state !== 'ready') this.togglePause();
    });
    this.updateHud(0);
    requestAnimationFrame(this.frame);
  }

  start() {
    if (this.state === 'ready' || this.state === 'won' || this.state === 'lost') {
      this.reset();
    }
    this.state = 'running';
    this.elements.overlay.hidden = true;
    this.elements.pause.textContent = 'Ⅱ';
    this.elements.pause.setAttribute('aria-label', 'Pause game');
  }

  reset() {
    this.player.reset(70, 448);
    this.cameraX = 0;
    this.time = 0;
    this.lives = 3;
    this.collected.clear();
    this.updateHud(0);
  }

  togglePause() {
    if (this.state === 'running') {
      this.state = 'paused';
      this.showOverlay('paused');
    } else if (this.state === 'paused') {
      this.state = 'running';
      this.elements.overlay.hidden = true;
    }
  }

  showOverlay(type) {
    const panel = this.elements.overlay.querySelector('.intro-panel');
    if (type === 'paused') {
      panel.innerHTML = '<span class="eyebrow accent">EXPEDITION ON HOLD</span><h1>Catch your<br><em>breath.</em></h1><p>The wind is waiting. Resume when you are ready to continue the climb.</p><button class="primary-button" id="resume-button" type="button">RESUME EXPEDITION <span aria-hidden="true">↗</span></button>';
      panel.querySelector('#resume-button').addEventListener('click', () => this.togglePause());
    } else {
      const won = type === 'won';
      panel.innerHTML = `<span class="eyebrow accent">${won ? 'EXPEDITION COMPLETE' : 'SIGNAL LOST'}</span><h1>${won ? 'The ridge is' : 'The wind has'}<br><em>${won ? 'yours.' : 'too strong.'}</em></h1><p>${won ? 'All shards recovered. The beacon is yours, and the wind has finally found its measure.' : 'Your trail ends here. Gather your bearings and try the ridge again.'}</p><button class="primary-button" id="restart-button" type="button">${won ? 'PLAY AGAIN' : 'TRY AGAIN'} <span aria-hidden="true">↗</span></button>`;
      panel.querySelector('#restart-button').addEventListener('click', () => this.start());
    }
    this.elements.overlay.hidden = false;
  }

  update(dt) {
    if (this.state !== 'running') {
      this.controls.endFrame();
      return;
    }

    this.time += dt;
    const wind = getWind(this.player.x + this.player.width / 2, this.time);
    const inputDirection = Number(this.controls.isDown('right')) - Number(this.controls.isDown('left'));
    this.player.updateFacing(inputDirection);
    movePlayer(this.player, PLATFORMS, this.controls, wind, dt);

    if (this.player.y > HEIGHT + 100) {
      this.lives -= 1;
      if (this.lives <= 0) {
        this.state = 'lost';
        this.updateHud(wind);
        this.showOverlay('lost');
      } else {
        this.player.reset(Math.max(70, this.cameraX + 80), 448);
      }
    }

    for (let index = 0; index < SHARDS.length; index += 1) {
      if (this.collected.has(index)) continue;
      const shard = SHARDS[index];
      if (this.intersects(this.player, { x: shard.x - 10, y: shard.y - 10, width: 20, height: 24 })) {
        this.collected.add(index);
      }
    }

    if (this.player.x > 2670) {
      if (this.collected.size === SHARD_COUNT) {
        this.state = 'won';
        this.showOverlay('won');
      } else {
        this.player.x = 2670;
        this.player.vx = Math.min(0, this.player.vx);
      }
    }

    this.cameraX = Math.max(0, Math.min(WORLD_WIDTH - WIDTH, this.player.x - WIDTH * .38));
    this.updateHud(wind);
    this.controls.endFrame();
  }

  updateHud(wind) {
    this.elements.shards.textContent = String(this.collected.size);
    this.elements.lives.textContent = `${'● '.repeat(this.lives).trim()}${'○ '.repeat(3 - this.lives)}`.trim();
    this.elements.lives.setAttribute('aria-label', `${this.lives} lives`);
    this.elements.objective.textContent = this.collected.size === SHARD_COUNT
      ? 'Reach the beacon'
      : 'Gather the shards';
    this.elements.windArrow.textContent = wind >= 0 ? '→' : '←';
    this.elements.windSpeed.textContent = Math.abs(wind * 10).toFixed(1);
  }

  intersects(a, b) {
    return a.x < b.x + b.width && a.x + a.width > b.x
      && a.y < b.y + b.height && a.y + a.height > b.y;
  }

  frame(timestamp) {
    const dt = this.lastTime === 0 ? 0 : Math.min((timestamp - this.lastTime) / 1000, 1 / 30);
    this.lastTime = timestamp;
    this.update(dt);
    this.draw();
    requestAnimationFrame(this.frame);
  }

  draw() {
    const context = this.context;
    context.clearRect(0, 0, WIDTH, HEIGHT);
    this.drawSky(context);
    context.save();
    context.translate(-this.cameraX, 0);
    this.drawWind(context);
    this.drawLandscape(context);
    this.drawPlatforms(context);
    this.drawShards(context);
    this.drawBeacon(context);
    this.player.draw(context, this.time);
    context.restore();
    this.drawVignette(context);
  }

  drawSky(context) {
    const sky = context.createLinearGradient(0, 0, 0, HEIGHT);
    sky.addColorStop(0, '#222a32');
    sky.addColorStop(.58, '#41484b');
    sky.addColorStop(1, '#77756a');
    context.fillStyle = sky;
    context.fillRect(0, 0, WIDTH, HEIGHT);

    const sun = context.createRadialGradient(690 - this.cameraX * .08, 178, 8, 690 - this.cameraX * .08, 178, 165);
    sun.addColorStop(0, 'rgba(231, 187, 133, .2)');
    sun.addColorStop(1, 'rgba(231, 187, 133, 0)');
    context.fillStyle = sun;
    context.fillRect(350, 0, 520, 390);

    for (let index = 0; index < 70; index += 1) {
      const x = (index * 137 + 41) % WIDTH;
      const y = 52 + (index * 67) % 235;
      const alpha = .18 + (index % 4) * .08;
      context.fillStyle = `rgba(236, 231, 215, ${alpha})`;
      context.fillRect(x, y, index % 5 === 0 ? 2 : 1, 1);
    }

    this.drawMountainLayer(context, .17, 340, '#343b40', 90, 235);
    this.drawMountainLayer(context, .31, 390, '#2b3034', 150, 265);
  }

  drawMountainLayer(context, parallax, baseY, color, amplitude, period) {
    const offset = this.cameraX * parallax;
    context.beginPath();
    context.moveTo(-20, HEIGHT);
    for (let x = -20; x <= WIDTH + 20; x += 16) {
      const worldX = x + offset;
      const ridge = baseY
        + Math.sin(worldX / period) * amplitude * .38
        + Math.sin(worldX / (period * .47) + 1.3) * amplitude * .19;
      context.lineTo(x, ridge);
    }
    context.lineTo(WIDTH + 20, HEIGHT);
    context.closePath();
    context.fillStyle = color;
    context.fill();
  }

  drawWind(context) {
    for (const line of WIND_LINES) {
      const offset = (this.time * line.speed) % (WORLD_WIDTH + 120);
      const x = (line.x + offset) % WORLD_WIDTH;
      const screenX = x;
      if (screenX < this.cameraX - 70 || screenX > this.cameraX + WIDTH + 70) continue;
      const drift = Math.sin(this.time + line.x) * 5;
      context.strokeStyle = 'rgba(220, 224, 218, .12)';
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(screenX, line.y + drift);
      context.lineTo(screenX + line.length, line.y + drift);
      context.stroke();
    }
  }

  drawLandscape(context) {
    const ground = context.createLinearGradient(0, 420, 0, HEIGHT);
    ground.addColorStop(0, '#292d30');
    ground.addColorStop(1, '#1d2125');
    context.fillStyle = ground;
    context.fillRect(0, 488, WORLD_WIDTH, HEIGHT - 488);
  }

  drawPlatforms(context) {
    for (const platform of PLATFORMS) {
      context.fillStyle = platform.y === 488 ? '#292b2c' : '#383b3c';
      context.fillRect(platform.x, platform.y, platform.width, platform.height);
      context.fillStyle = platform.y === 488 ? '#b2936f' : '#888173';
      context.fillRect(platform.x, platform.y, platform.width, 3);
      if (platform.y === 488) {
        context.fillStyle = 'rgba(232, 225, 209, .13)';
        for (let x = platform.x + 14; x < platform.x + platform.width - 10; x += 72) {
          context.fillRect(x, platform.y + 13, 38 + (x % 4) * 8, 2);
        }
      }
      context.fillStyle = 'rgba(232, 225, 209, .09)';
      for (let x = platform.x + 14; x < platform.x + platform.width - 10; x += 42) {
        context.fillRect(x, platform.y + 12 + (x % 18), 13, 2);
      }
    }
  }

  drawShards(context) {
    SHARDS.forEach((shard, index) => {
      if (this.collected.has(index)) return;
      const bob = Math.sin(this.time * 2.5 + index) * 5;
      const x = shard.x;
      const y = shard.y + bob;
      context.save();
      context.translate(x, y);
      context.rotate(Math.sin(this.time * 1.3 + index) * .12);
      context.shadowColor = '#e8a663';
      context.shadowBlur = 16;
      context.fillStyle = '#e5a15e';
      context.beginPath();
      context.moveTo(0, -13);
      context.lineTo(9, -3);
      context.lineTo(5, 11);
      context.lineTo(-5, 11);
      context.lineTo(-9, -3);
      context.closePath();
      context.fill();
      context.shadowBlur = 0;
      context.fillStyle = '#fff0d4';
      context.fillRect(-1, -7, 2, 10);
      context.restore();
    });
  }

  drawBeacon(context) {
    const x = 2672;
    const baseY = 488;
    const pulse = .65 + Math.sin(this.time * 3) * .15;
    context.save();
    context.shadowColor = '#e5aa6b';
    context.shadowBlur = 24 * pulse;
    context.fillStyle = '#e5aa6b';
    context.fillRect(x - 2, baseY - 112, 4, 112);
    context.beginPath();
    context.arc(x, baseY - 112, 8, 0, Math.PI * 2);
    context.fill();
    context.restore();
    context.strokeStyle = 'rgba(237, 191, 134, .52)';
    context.setLineDash([4, 7]);
    context.beginPath();
    context.moveTo(x, baseY - 110);
    context.lineTo(x, baseY - 22);
    context.stroke();
    context.setLineDash([]);
    context.fillStyle = '#ebc393';
    context.font = '10px monospace';
    context.fillText('BEACON', x - 23, baseY - 124);
  }

  drawVignette(context) {
    const gradient = context.createRadialGradient(WIDTH / 2, HEIGHT / 2, 110, WIDTH / 2, HEIGHT / 2, 650);
    gradient.addColorStop(.45, 'rgba(10, 12, 15, 0)');
    gradient.addColorStop(1, 'rgba(10, 12, 15, .37)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, WIDTH, HEIGHT);
  }
}
