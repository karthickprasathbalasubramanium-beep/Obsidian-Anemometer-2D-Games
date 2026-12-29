export const GRAVITY = 1450;
export const MOVE_ACCELERATION = 1750;
export const MAX_SPEED = 285;
export const JUMP_SPEED = 610;
export const FRICTION = 0.82;

export function getWind(worldX, time) {
  const region = Math.floor(worldX / 620);
  const direction = region % 2 === 0 ? 1 : -1;
  const gust = Math.sin(time * 1.15 + region * 1.7) * 0.55
    + Math.sin(time * 2.4 + region) * 0.22;
  return direction * (0.25 + gust);
}

export function movePlayer(player, platforms, input, wind, dt) {
  const direction = Number(input.isDown('right')) - Number(input.isDown('left'));
  player.vx += direction * MOVE_ACCELERATION * dt;
  player.vx += wind * 175 * dt;

  if (direction === 0) player.vx *= Math.pow(FRICTION, dt * 60);
  player.vx = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, player.vx));

  if (input.wasPressed('jump') && player.onGround) {
    player.vy = -JUMP_SPEED;
    player.onGround = false;
  }

  const oldX = player.x;
  player.x += player.vx * dt;
  for (const platform of platforms) {
    if (!overlaps(player, platform)) continue;
    if (player.vx > 0 && oldX + player.width <= platform.x + 2) {
      player.x = platform.x - player.width;
      player.vx = 0;
    } else if (player.vx < 0 && oldX >= platform.x + platform.width - 2) {
      player.x = platform.x + platform.width;
      player.vx = 0;
    }
  }

  const oldY = player.y;
  player.vy += GRAVITY * dt;
  player.y += player.vy * dt;
  player.onGround = false;
  for (const platform of platforms) {
    if (!overlaps(player, platform)) continue;
    if (player.vy >= 0 && oldY + player.height <= platform.y + 3) {
      player.y = platform.y - player.height;
      player.vy = 0;
      player.onGround = true;
    } else if (player.vy < 0 && oldY >= platform.y + platform.height - 3) {
      player.y = platform.y + platform.height;
      player.vy = 0;
    }
  }
}

function overlaps(a, b) {
  return a.x < b.x + b.width
    && a.x + a.width > b.x
    && a.y < b.y + b.height
    && a.y + a.height > b.y;
}
