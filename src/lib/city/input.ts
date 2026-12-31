export type MovementInput = { forward: number; right: number };

/** Keyboard and joystick share one camera-relative movement convention. */
export function movementInput(keys: ReadonlySet<string>, joystick: { x: number; y: number }): MovementInput {
  let forward = Number(keys.has("KeyW") || keys.has("ArrowUp")) - Number(keys.has("KeyS") || keys.has("ArrowDown"));
  let right = Number(keys.has("KeyD") || keys.has("ArrowRight")) - Number(keys.has("KeyA") || keys.has("ArrowLeft"));
  const touchLength = Math.hypot(joystick.x, joystick.y);
  if (touchLength > 0.12) {
    const scale = Math.min(1, (touchLength - 0.12) / 0.88) / touchLength;
    right += joystick.x * scale;
    forward -= joystick.y * scale;
  }
  const length = Math.hypot(forward, right);
  if (length > 1) { forward /= length; right /= length; }
  return { forward, right };
}

export function joystickPosition(clientX: number, clientY: number, rect: { left: number; top: number; width: number; height: number }) {
  let x = (clientX - rect.left - rect.width / 2) / (rect.width * 0.34);
  let y = (clientY - rect.top - rect.height / 2) / (rect.height * 0.34);
  const length = Math.hypot(x, y);
  if (length > 1) { x /= length; y /= length; }
  return { x, y };
}
