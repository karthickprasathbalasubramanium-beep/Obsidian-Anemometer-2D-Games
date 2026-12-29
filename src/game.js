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

const LAVA_GAPS = [
  { start: 510, end: 620 },
  { start: 990, end: 1100 },
  { start: 1620, end: 1730 },
  { start: 2180, end: 2290 }
];

const CRYSTAL_CLUSTERS = [
  { x: 150, y: 488, color: '#67d6d1', scale: 1 },
  { x: 705, y: 488, color: '#8db7ff', scale: .8 },
  { x: 1020, y: 488, color: '#d487ea', scale: 1.1 },
  { x: 1515, y: 488, color: '#73d9cf', scale: .85 },
  { x: 2115, y: 488, color: '#9ab9ff', scale: 1.05 },
  { x: 2570, y: 488, color: '#df8bd7', scale: .9 }
];

const EMBERS = Array.from({ length: 72 }, (_, index) => ({
  x: (index * 131 + 43) % WORLD_WIDTH,
  y: (index * 79 + 37) % 420,
  size: 1 + (index % 3) * .55,
  speed: 12 + (index * 7) % 28,
  phase: index * 1.73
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
    this.drawVolcanicCliffs(context);
    this.drawAtmosphericFog(context);
    this.drawLavaRivers(context);
    this.drawEmbers(context);
    this.drawPlatforms(context);
    this.drawCrystalClusters(context);
    this.drawShards(context);
    this.drawBeacon(context);
    this.player.draw(context, this.time);
    context.restore();
    this.drawCinematicLighting(context);
    this.drawVignette(context);
  }

  drawSky(context) {
    const sky = context.createLinearGradient(0, 0, 0, HEIGHT);
    sky.addColorStop(0, '#121820');
    sky.addColorStop(.48, '#292a31');
    sky.addColorStop(.82, '#573b39');
    sky.addColorStop(1, '#9a5739');
    context.fillStyle = sky;
    context.fillRect(0, 0, WIDTH, HEIGHT);

    const sunX = 695 - this.cameraX * .08;
    const sun = context.createRadialGradient(sunX, 305, 8, sunX, 305, 270);
    sun.addColorStop(0, 'rgba(255, 171, 91, .3)');
    sun.addColorStop(.4, 'rgba(241, 104, 57, .12)');
    sun.addColorStop(1, 'rgba(231, 94, 48, 0)');
    context.fillStyle = sun;
    context.fillRect(330, 30, 600, 440);

    for (let index = 0; index < 48; index += 1) {
      const x = (index * 137 + 41) % WIDTH;
      const y = 52 + (index * 67) % 235;
      const alpha = .12 + (index % 4) * .05;
      context.fillStyle = `rgba(251, 204, 159, ${alpha})`;
      context.fillRect(x, y, index % 5 === 0 ? 2 : 1, 1);
    }

    this.drawMountainLayer(context, .12, 405, '#292a31', 158, 210);
    this.drawMountainLayer(context, .24, 440, '#202127', 190, 275);
  }

  drawMountainLayer(context, parallax, baseY, color, amplitude, period) {
    const offset = this.cameraX * parallax;
    context.beginPath();
    context.moveTo(-20, HEIGHT);
    for (let x = -20; x <= WIDTH + 20; x += 16) {
      const worldX = x + offset;
      const broadPeak = Math.pow(Math.abs(Math.sin(worldX / period)), 2.4);
      const sharpPeak = Math.pow(Math.max(0, Math.sin(worldX / (period * .43) + .8)), 5);
      const ridge = baseY - broadPeak * amplitude * .58 - sharpPeak * amplitude * .34
        + Math.sin(worldX / 83) * 8;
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
    ground.addColorStop(0, '#17191f');
    ground.addColorStop(1, '#101116');
    context.fillStyle = ground;
    context.fillRect(0, 488, WORLD_WIDTH, HEIGHT - 488);
  }

  drawVolcanicCliffs(context) {
    const ridgeY = (x) => 392
      + Math.sin(x / 147) * 37
      + Math.sin(x / 59 + 1.3) * 24
      + Math.cos(x / 311) * 19;
    const ridge = context.createLinearGradient(0, 315, 0, HEIGHT);
    ridge.addColorStop(0, '#303039');
    ridge.addColorStop(.38, '#211f27');
    ridge.addColorStop(1, '#17161c');

    context.beginPath();
    context.moveTo(0, HEIGHT);
    for (let x = 0; x <= WORLD_WIDTH; x += 18) {
      context.lineTo(x, ridgeY(x));
    }
    context.lineTo(WORLD_WIDTH, HEIGHT);
    context.closePath();
    context.fillStyle = ridge;
    context.fill();

    for (let x = 170; x < WORLD_WIDTH; x += 465) {
      const peak = 270 + ((x / 465) % 3) * 24;
      context.beginPath();
      context.moveTo(x - 145, HEIGHT);
      context.lineTo(x - 122, 430);
      context.lineTo(x - 88, peak + 76);
      context.lineTo(x - 56, peak + 43);
      context.lineTo(x - 20, peak + 55);
      context.lineTo(x + 6, peak);
      context.lineTo(x + 35, peak + 29);
      context.lineTo(x + 72, peak + 20);
      context.lineTo(x + 112, peak + 85);
      context.lineTo(x + 145, 438);
      context.lineTo(x + 158, HEIGHT);
      context.closePath();
      const face = context.createLinearGradient(x - 100, peak, x + 120, HEIGHT);
      face.addColorStop(0, '#302d38');
      face.addColorStop(.42, '#211f29');
      face.addColorStop(1, '#16161d');
      context.fillStyle = face;
      context.fill();

      context.strokeStyle = 'rgba(177, 139, 131, .2)';
      context.lineWidth = 1.5;
      context.beginPath();
      context.moveTo(x + 6, peak + 3);
      context.lineTo(x - 22, peak + 113);
      context.lineTo(x - 9, peak + 165);
      context.stroke();
    }

    for (let x = 0; x < WORLD_WIDTH; x += 118) {
      const peak = ridgeY(x + 32);
      const width = 64 + (x % 3) * 11;
      context.beginPath();
      context.moveTo(x, peak + 18);
      context.lineTo(x + width * .35, peak - 25 - (x % 23));
      context.lineTo(x + width, peak + 4);
      context.lineTo(x + width * .72, HEIGHT);
      context.lineTo(x + width * .2, HEIGHT);
      context.closePath();
      context.fillStyle = x % 2 === 0 ? 'rgba(47, 42, 51, .65)' : 'rgba(18, 19, 25, .48)';
      context.fill();

      context.strokeStyle = 'rgba(151, 110, 102, .16)';
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(x + width * .35, peak - 20);
      context.lineTo(x + width * .44, peak + 40);
      context.lineTo(x + width * .28, peak + 86);
      context.stroke();
    }

    context.strokeStyle = 'rgba(218, 145, 105, .22)';
    context.lineWidth = 1.5;
    context.beginPath();
    for (let x = 0; x <= WORLD_WIDTH; x += 18) {
      const y = ridgeY(x);
      if (x === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.stroke();
  }

  drawAtmosphericFog(context) {
    const left = this.cameraX - 100;
    const width = WIDTH + 200;
    context.save();
    context.globalCompositeOperation = 'screen';

    for (let layer = 0; layer < 3; layer += 1) {
      const y = 350 + layer * 37 + Math.sin(this.time * .18 + layer) * 13;
      const gradient = context.createLinearGradient(0, y, 0, y + 94);
      gradient.addColorStop(0, 'rgba(179, 178, 187, 0)');
      gradient.addColorStop(.5, `rgba(181, 176, 184, ${.075 - layer * .012})`);
      gradient.addColorStop(1, 'rgba(181, 176, 184, 0)');
      context.fillStyle = gradient;
      context.fillRect(left, y, width, 94);
    }

    for (let puff = 0; puff < 7; puff += 1) {
      const x = left + ((puff * 163 + this.time * (9 + puff)) % width);
      const y = 367 + (puff * 41) % 84 + Math.sin(this.time * .27 + puff) * 9;
      const haze = context.createRadialGradient(x, y, 5, x, y, 88);
      haze.addColorStop(0, 'rgba(184, 181, 186, .1)');
      haze.addColorStop(1, 'rgba(184, 181, 186, 0)');
      context.fillStyle = haze;
      context.fillRect(x - 90, y - 70, 180, 140);
    }

    context.restore();
  }

  drawLavaRivers(context) {
    for (const gap of LAVA_GAPS) {
      const center = (gap.start + gap.end) / 2;
      const glow = context.createRadialGradient(center, 524, 4, center, 524, 112);
      glow.addColorStop(0, 'rgba(255, 116, 49, .32)');
      glow.addColorStop(.46, 'rgba(244, 62, 33, .13)');
      glow.addColorStop(1, 'rgba(244, 62, 33, 0)');
      context.fillStyle = glow;
      context.fillRect(gap.start - 92, 443, gap.end - gap.start + 184, 97);

      const lava = context.createLinearGradient(0, 506, 0, HEIGHT);
      lava.addColorStop(0, '#f37236');
      lava.addColorStop(.3, '#d63c22');
      lava.addColorStop(1, '#681c1b');
      context.beginPath();
      context.moveTo(gap.start, HEIGHT);
      for (let x = gap.start; x <= gap.end; x += 8) {
        const surface = 511 + Math.sin(x * .045 + this.time * 1.7) * 3;
        context.lineTo(x, surface);
      }
      context.lineTo(gap.end, HEIGHT);
      context.closePath();
      context.fillStyle = lava;
      context.fill();

      context.save();
      context.lineCap = 'round';
      context.shadowColor = '#ff6b35';
      context.shadowBlur = 20;
      context.strokeStyle = 'rgba(255, 103, 44, .9)';
      context.lineWidth = 7;
      context.beginPath();
      for (let x = gap.start + 3; x <= gap.end - 3; x += 7) {
        const surface = 512 + Math.sin(x * .045 + this.time * 1.7) * 3;
        if (x === gap.start + 3) context.moveTo(x, surface);
        else context.lineTo(x, surface);
      }
      context.stroke();
      context.shadowBlur = 0;
      context.strokeStyle = 'rgba(255, 205, 119, .9)';
      context.lineWidth = 2;
      context.stroke();
      context.restore();
    }
  }

  drawCrystalClusters(context) {
    for (const cluster of CRYSTAL_CLUSTERS) {
      const points = [
        { offset: -18, height: 23, width: 10 },
        { offset: -5, height: 39, width: 13 },
        { offset: 9, height: 29, width: 11 },
        { offset: 20, height: 17, width: 9 }
      ];
      for (const point of points) {
        const x = cluster.x + point.offset * cluster.scale;
        const baseY = cluster.y;
        const tipY = baseY - point.height * cluster.scale;
        const halfWidth = point.width * cluster.scale / 2;
        context.save();
        context.shadowColor = cluster.color;
        context.shadowBlur = 13;
        context.fillStyle = cluster.color;
        context.beginPath();
        context.moveTo(x, tipY);
        context.lineTo(x + halfWidth, tipY + point.height * cluster.scale * .34);
        context.lineTo(x + halfWidth * .72, baseY);
        context.lineTo(x - halfWidth * .72, baseY);
        context.lineTo(x - halfWidth, tipY + point.height * cluster.scale * .34);
        context.closePath();
        context.fill();
        context.shadowBlur = 0;
        context.fillStyle = 'rgba(236, 254, 255, .63)';
        context.beginPath();
        context.moveTo(x - 1, tipY + 4);
        context.lineTo(x + halfWidth * .48, tipY + point.height * cluster.scale * .38);
        context.lineTo(x, baseY - 5);
        context.closePath();
        context.fill();
        context.restore();
      }
    }
  }

  drawEmbers(context) {
    for (const ember of EMBERS) {
      const x = ember.x + Math.sin(this.time * .6 + ember.phase) * 16;
      if (x < this.cameraX - 10 || x > this.cameraX + WIDTH + 10) continue;
      const y = 520 - ((ember.y + this.time * ember.speed) % 430);
      const flicker = .55 + Math.sin(this.time * 3 + ember.phase) * .3;
      context.save();
      context.globalAlpha = flicker;
      context.shadowColor = '#ff783b';
      context.shadowBlur = ember.size * 7;
      context.fillStyle = ember.size > 2 ? '#ffc06a' : '#f47743';
      context.beginPath();
      context.arc(x, y, ember.size, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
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
    gradient.addColorStop(1, 'rgba(8, 9, 14, .55)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, WIDTH, HEIGHT);
  }

  drawCinematicLighting(context) {
    context.save();
    context.globalCompositeOperation = 'screen';
    const bounce = context.createRadialGradient(WIDTH * .52, HEIGHT + 22, 8, WIDTH * .52, HEIGHT + 22, 470);
    bounce.addColorStop(0, 'rgba(255, 105, 47, .12)');
    bounce.addColorStop(.48, 'rgba(224, 67, 45, .045)');
    bounce.addColorStop(1, 'rgba(224, 67, 45, 0)');
    context.fillStyle = bounce;
    context.fillRect(0, 0, WIDTH, HEIGHT);

    const rim = context.createRadialGradient(WIDTH * .74, HEIGHT * .58, 4, WIDTH * .74, HEIGHT * .58, 340);
    rim.addColorStop(0, 'rgba(239, 167, 107, .075)');
    rim.addColorStop(1, 'rgba(239, 167, 107, 0)');
    context.fillStyle = rim;
    context.fillRect(0, 0, WIDTH, HEIGHT);
    context.restore();
  }
}
