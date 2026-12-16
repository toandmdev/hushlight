// Keyboard and mouse: WASD/arrows to move, Shift to run, C or Ctrl to crouch, E to snuff,
// left click to throw a pebble, Esc to pause. Edge-triggered keys are consumed once per frame.

export class Input {
  constructor(target) {
    this.down = new Set();
    this.pressed = new Set();
    this.clicks = [];
    this.mouse = { x: 0, y: 0 };
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!this.down.has(e.code)) this.pressed.add(e.code);
      this.down.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    window.addEventListener('blur', () => this.down.clear());
    target.addEventListener('mousemove', (e) => { this.mouse.x = e.offsetX; this.mouse.y = e.offsetY; });
    target.addEventListener('mousedown', (e) => {
      if (e.button === 0) this.clicks.push({ x: e.offsetX, y: e.offsetY });
    });
    target.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  was(code) {
    return this.pressed.has(code);
  }

  /** Reads this frame's controls for the mission. pick(x,y) turns a click into a floor point. */
  read(pick) {
    const d = this.down;
    const moveX = (d.has('KeyD') || d.has('ArrowRight') ? 1 : 0) - (d.has('KeyA') || d.has('ArrowLeft') ? 1 : 0);
    const moveZ = (d.has('KeyS') || d.has('ArrowDown') ? 1 : 0) - (d.has('KeyW') || d.has('ArrowUp') ? 1 : 0);
    const click = this.clicks.shift();
    return {
      moveX,
      moveZ,
      run: d.has('ShiftLeft') || d.has('ShiftRight'),
      crouchToggled: this.was('KeyC') || this.was('ControlLeft') || this.was('ControlRight'),
      interact: this.was('KeyE') || this.was('Space'),
      throwAt: click ? pick(click.x, click.y) : null,
    };
  }

  endFrame() {
    this.pressed.clear();
  }
}
