const KEY_BINDINGS = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'jump',
  KeyW: 'jump',
  Space: 'jump'
};

export class Controls {
  constructor() {
    this.down = new Set();
    this.pressed = new Set();
    this.onKeyDown = this.onKeyDown.bind(this);
    this.onKeyUp = this.onKeyUp.bind(this);
    this.onBlur = this.onBlur.bind(this);
    this.onPointerDown = this.onPointerDown.bind(this);
    this.onPointerUp = this.onPointerUp.bind(this);

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.querySelectorAll('[data-control]').forEach((button) => {
      button.addEventListener('pointerdown', this.onPointerDown);
      button.addEventListener('pointerup', this.onPointerUp);
      button.addEventListener('pointercancel', this.onPointerUp);
      button.addEventListener('lostpointercapture', this.onPointerUp);
    });
  }

  onKeyDown(event) {
    const action = KEY_BINDINGS[event.code];
    if (!action) return;
    event.preventDefault();
    if (!this.down.has(action)) this.pressed.add(action);
    this.down.add(action);
  }

  onKeyUp(event) {
    const action = KEY_BINDINGS[event.code];
    if (action) this.down.delete(action);
  }

  onPointerDown(event) {
    const action = event.currentTarget.dataset.control;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    if (!this.down.has(action)) this.pressed.add(action);
    this.down.add(action);
  }

  onPointerUp(event) {
    this.down.delete(event.currentTarget.dataset.control);
  }

  onBlur() {
    this.down.clear();
    this.pressed.clear();
  }

  isDown(action) {
    return this.down.has(action);
  }

  wasPressed(action) {
    return this.pressed.has(action);
  }

  endFrame() {
    this.pressed.clear();
  }
}
