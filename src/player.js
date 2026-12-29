export class Player {
  constructor(x, y) {
    this.width = 27;
    this.height = 40;
    this.reset(x, y);
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.onGround = false;
    this.facing = 1;
  }

  updateFacing(direction) {
    if (direction !== 0) this.facing = direction;
  }

  draw(context, time) {
    const bob = this.onGround ? Math.sin(time * 8) * 0.6 : 0;
    const x = Math.round(this.x);
    const y = Math.round(this.y + bob);

    context.save();
    context.translate(x + this.width / 2, y + this.height / 2);
    context.scale(this.facing, 1);
    context.translate(-this.width / 2, -this.height / 2);
    context.fillStyle = 'rgba(0, 0, 0, .3)';
    context.fillRect(4, this.height - 2, 20, 4);
    context.fillStyle = '#d5d2c8';
    context.fillRect(5, 6, 17, 25);
    context.fillStyle = '#e9a563';
    context.fillRect(7, 2, 13, 7);
    context.fillStyle = '#30353a';
    context.fillRect(8, 12, 12, 12);
    context.fillStyle = '#eee9dc';
    context.fillRect(16, 14, 3, 3);
    context.fillStyle = '#9b9b94';
    context.fillRect(5, 29, 7, 9);
    context.fillRect(15, 29, 7, 9);
    context.restore();
  }
}
