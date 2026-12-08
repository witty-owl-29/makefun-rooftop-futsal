// Keyboard and mouse input: movement, passing, charged shooting, sprinting,
// player switching and tackling. Produces one intent object per tick for the match.

export function makeInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const state = {
    mx: 0, my: 0, sprint: false,
    passPressed: false, throughPressed: false,
    shootHeld: false, shootReleased: false,
    switchPressed: false, tacklePressed: false,
    skillPressed: false, formationPressed: false, subPressed: false,
    upPressed: false, downPressed: false,
    pausePressed: false, confirmPressed: false,
    leftPressed: false, rightPressed: false,
    mouseX: 0, mouseY: 0, mouseDown: false,
  };

  const down = (e) => {
    const k = e.key.toLowerCase();
    if (!keys.has(k)) pressed.add(k);
    keys.add(k);
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  };
  const up = (e) => keys.delete(e.key.toLowerCase());
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    state.mouseX = ((e.clientX - r.left) / r.width) * canvas.width;
    state.mouseY = ((e.clientY - r.top) / r.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', () => { state.mouseDown = true; pressed.add('mouse'); });
  window.addEventListener('mouseup', () => { state.mouseDown = false; });

  let shootWasHeld = false;
  return {
    read() {
      const left = keys.has('arrowleft') || keys.has('a');
      const right = keys.has('arrowright') || keys.has('d');
      const upK = keys.has('arrowup') || keys.has('w');
      const downK = keys.has('arrowdown') || keys.has('s');
      state.mx = (right ? 1 : 0) - (left ? 1 : 0);
      state.my = (downK ? 1 : 0) - (upK ? 1 : 0);
      state.sprint = keys.has('shift');
      state.passPressed = pressed.has('z') || pressed.has('mouse');
      state.throughPressed = pressed.has('x');
      state.shootHeld = keys.has('c');
      state.shootReleased = shootWasHeld && !state.shootHeld;
      shootWasHeld = state.shootHeld;
      state.switchPressed = pressed.has(' ');
      state.skillPressed = pressed.has('e');
      state.formationPressed = pressed.has('q');
      state.subPressed = pressed.has('t');
      state.upPressed = pressed.has('arrowup') || pressed.has('w');
      state.downPressed = pressed.has('arrowdown') || pressed.has('s');
      state.tacklePressed = pressed.has('v') || pressed.has('z');
      state.pausePressed = pressed.has('p') || pressed.has('tab');
      state.confirmPressed = pressed.has('enter') || pressed.has(' ');
      state.leftPressed = pressed.has('arrowleft') || pressed.has('a');
      state.rightPressed = pressed.has('arrowright') || pressed.has('d');
      pressed.clear();
      return state;
    },
  };
}
