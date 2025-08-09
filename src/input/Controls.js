import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';
import { PointerLockControls } from 'https://unpkg.com/three@0.160.0/examples/jsm/controls/PointerLockControls.js?module';

export function createControls(store, { isMobile }) {
  const state = {
    moveForward: false,
    moveBackward: false,
    moveLeft: false,
    moveRight: false,
    velocity: new THREE.Vector3(),
    direction: new THREE.Vector3(),
    speed: 3.2, // m/s
  };

  const controls = new PointerLockControls(store.camera, store.renderer.domElement);

  function onKeyDown(event) {
    switch (event.code) {
      case 'ArrowUp':
      case 'KeyW':
        state.moveForward = true; break;
      case 'ArrowLeft':
      case 'KeyA':
        state.moveLeft = true; break;
      case 'ArrowDown':
      case 'KeyS':
        state.moveBackward = true; break;
      case 'ArrowRight':
      case 'KeyD':
        state.moveRight = true; break;
    }
  }
  function onKeyUp(event) {
    switch (event.code) {
      case 'ArrowUp':
      case 'KeyW':
        state.moveForward = false; break;
      case 'ArrowLeft':
      case 'KeyA':
        state.moveLeft = false; break;
      case 'ArrowDown':
      case 'KeyS':
        state.moveBackward = false; break;
      case 'ArrowRight':
      case 'KeyD':
        state.moveRight = false; break;
    }
  }

  // Mobile dual joystick
  const leftStick = document.getElementById('leftStick');
  const rightStick = document.getElementById('rightStick');
  const overlay = document.getElementById('overlay');

  let lastTime = performance.now();

  function update() {
    const time = performance.now();
    const delta = (time - lastTime) / 1000;
    lastTime = time;

    if (!isMobile) {
      state.velocity.x -= state.velocity.x * 8.0 * delta;
      state.velocity.z -= state.velocity.z * 8.0 * delta;

      state.direction.z = Number(state.moveForward) - Number(state.moveBackward);
      state.direction.x = Number(state.moveRight) - Number(state.moveLeft);
      state.direction.normalize();

      if (state.moveForward || state.moveBackward) state.velocity.z -= state.direction.z * state.speed * delta;
      if (state.moveLeft || state.moveRight) state.velocity.x -= state.direction.x * state.speed * delta;

      const moveX = state.velocity.x * delta;
      const moveZ = state.velocity.z * delta;

      controls.moveRight(-moveX);
      controls.moveForward(-moveZ);
    } else {
      // Mobile move vector from left joystick
      const moveVec = getStickVector(leftStick);
      const lookVec = getStickVector(rightStick);

      // Translate in camera space
      const forward = new THREE.Vector3();
      store.camera.getWorldDirection(forward);
      forward.y = 0; forward.normalize();
      const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0,1,0)).negate();

      const moveSpeed = state.speed * delta;
      const move = new THREE.Vector3();
      move.addScaledVector(forward, moveVec.y * moveSpeed);
      move.addScaledVector(right, moveVec.x * moveSpeed);
      controls.getObject().position.add(move);

      // Look from right joystick
      const lookSpeed = 1.8 * delta;
      controls.getObject().rotation.y -= lookVec.x * lookSpeed;
      const pitchObject = controls.getObject().children[0];
      if (pitchObject) {
        pitchObject.rotation.x -= lookVec.y * lookSpeed;
        const maxPitch = Math.PI / 2 - 0.01;
        pitchObject.rotation.x = Math.max(-maxPitch, Math.min(maxPitch, pitchObject.rotation.x));
      }
    }
  }

  function enter() {
    if (!isMobile) {
      controls.lock();
    }
    // Attach update loop into store's RAF
    const origAnimate = store._animate;
    store._animate = () => {
      if (!store._running) return;
      requestAnimationFrame(store._animate);
      update();
      const delta = store.clock.getDelta();
      for (const mixer of store.mixers) mixer.update(delta);
      store.renderer.render(store.scene, store.camera);
      store.labelRenderer.render(store.scene, store.camera);
    };
  }

  if (!isMobile) {
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);

    // Show overlay until locked
    controls.addEventListener('lock', () => { if (overlay) overlay.style.display = 'none'; });
    controls.addEventListener('unlock', () => { if (overlay) overlay.style.display = ''; });

    store.scene.add(controls.getObject());
  } else {
    // Initialize joysticks
    initStick(leftStick);
    initStick(rightStick);

    // On mobile, hide overlay
    if (overlay) overlay.style.display = 'none';

    store.scene.add(controls.getObject());
  }

  return { enter };
}

function initStick(stick) {
  if (!stick) return;
  const knob = stick.querySelector('.knob');
  const center = { x: 0, y: 0 };
  let active = false;

  function setKnob(dx, dy) {
    const radius = 35; // px movement radius for knob
    const len = Math.hypot(dx, dy);
    const clamped = Math.min(1, len / radius);
    const nx = (dx / (len || 1)) * radius * clamped;
    const ny = (dy / (len || 1)) * radius * clamped;
    knob.style.transform = `translate(calc(-50% + ${nx}px), calc(-50% + ${ny}px))`;
  }

  function onStart(e) {
    active = true;
    const t = e.touches ? e.touches[0] : e;
    const rect = stick.getBoundingClientRect();
    center.x = rect.left + rect.width / 2;
    center.y = rect.top + rect.height / 2;
    setKnob(t.clientX - center.x, t.clientY - center.y);
  }

  function onMove(e) {
    if (!active) return;
    const t = e.touches ? e.touches[0] : e;
    setKnob(t.clientX - center.x, t.clientY - center.y);
  }

  function onEnd() {
    active = false;
    knob.style.transform = 'translate(-50%, -50%)';
  }

  stick.addEventListener('touchstart', onStart, { passive: true });
  stick.addEventListener('touchmove', onMove, { passive: true });
  stick.addEventListener('touchend', onEnd);
}

function getStickVector(stick) {
  if (!stick) return { x: 0, y: 0 };
  const knob = stick.querySelector('.knob');
  const style = window.getComputedStyle(knob);
  // Extract translate values from matrix
  const matrix = new DOMMatrixReadOnly(style.transform);
  const x = matrix.m41; // pixels
  const y = matrix.m42; // pixels
  const radius = 35;
  return { x: Math.max(-1, Math.min(1, x / radius)), y: Math.max(-1, Math.min(1, y / radius)) };
}