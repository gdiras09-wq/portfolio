(function () {
  'use strict';

  const stage = document.getElementById('lanyard-stage');
  const lanyard = document.getElementById('lanyard');
  const card = document.getElementById('id-card');
  const lace = document.getElementById('lace');
  const path = document.getElementById('lace-path');
  const lettering = lace.querySelector('.lace-lettering');
  const textPath = lettering.querySelector('textPath');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const count = 20;
  const STEP = 1000 / 60;
  // Hanging still, the simulated lace sags this far past its nominal length.
  const SAG = 3.7;
  // How far the card can be pulled below its resting place, as a share of the lace length.
  const REACH_DOWN = .65;
  // Rebound: an elastic band in two directions. Both are gone in about two seconds.
  const BOUNCE_X = { speed: 8.5, damping: .28 };
  const BOUNCE_Y = { speed: 13.5, damping: .21 };
  const KEY_STEPS = 16;
  // A finger has to rest this long, or move sideways, to take the card. Other swipes scroll the page.
  const HOLD_MS = 160;
  const SLOP = 8;
  const points = [];
  let anchor;
  let length;
  let segment;
  let cardWidth;
  let natural;
  let reachX;
  let heldTilt;
  let friction;
  let letterGap;
  let letterAdvance;
  let dragging = false;
  let pointerId = null;
  let press = null;
  let holdTimer;
  let finger;
  let grabOffset;
  let slip;
  let target;
  let stretch = 1;
  let spot;
  let rebound = null;
  let keyPull = null;
  let frame;
  let lastTime = 0;
  let accumulator = 0;
  let visible = true;
  let awake = 0;
  let rotation = 0;

  function reset() {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
    lastTime = accumulator = 0;
    dragging = false;
    pointerId = null;
    dropPress();
    stretch = 1;
    rebound = keyPull = null;
    friction = .985;
    card.classList.remove('dragging');
    const bounds = stage.getBoundingClientRect();
    anchor = { x: bounds.width / 2, y: -30 };
    length = window.matchMedia('(max-width: 640px)').matches ? 112 : 135;
    natural = length + SAG;
    segment = length / count;
    cardWidth = card.offsetWidth;
    measureReach();
    lace.setAttribute('viewBox', `0 0 ${bounds.width} ${bounds.height}`);
    measureLettering();
    points.length = 0;
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const x = anchor.x + (motion.matches ? 0 : Math.sin(t * 1.5) * 28);
      const y = anchor.y + length * t;
      points.push({ x, y, px: x, py: y });
    }
    rotation = 0;
    awake = 180;
    paint();
    start();
  }

  // Sideways travel: a hard pull may take up to a third of the card past the screen edge.
  function measureReach() {
    heldTilt = cardWidth < 230 ? 5 : 8;
    const center = stage.getBoundingClientRect().left + anchor.x;
    const edge = document.documentElement.clientWidth - center - cardWidth / 2;
    const corner = Math.sin(heldTilt * Math.PI / 180) * card.offsetHeight;
    reachX = Math.max(60, Math.min(160, edge - corner + cardWidth * .3));
  }

  function measureLettering() {
    lettering.style.letterSpacing = '';
    const style = getComputedStyle(lettering);
    letterGap = parseFloat(style.letterSpacing) || 0;
    const ruler = document.createElement('canvas').getContext('2d');
    ruler.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const text = textPath.textContent;
    letterAdvance = ruler.measureText(text).width / text.length + letterGap;
  }

  // Follows one to one up to `free`, then ever more slowly, and never passes free + room.
  function resist(value, free, room) {
    return value <= free ? value : free + room * (1 - Math.exp((free - value) / room));
  }

  // Where the lace lets the end go when the finger asks for (x, y), measured from the anchor.
  // Sideways and downward pulls resist separately, so either one makes the lace longer.
  function reachable(x, y) {
    return {
      x: Math.sign(x) * resist(Math.abs(x), reachX * .5, reachX * .5),
      y: resist(Math.max(60, y), natural, length * REACH_DOWN)
    };
  }

  // The chain is simulated at its resting length. Stretch then scales it from the
  // anchor, so the lace, its lettering, the clip and the card always move together.
  function stretched(p) {
    return { x: anchor.x + (p.x - anchor.x) * stretch, y: anchor.y + (p.y - anchor.y) * stretch };
  }

  // The end of the lace is placed directly while it is dragged, pulled by a key or bouncing.
  // Otherwise the chain swings freely.
  function held() {
    return dragging || keyPull !== null || rebound !== null;
  }

  function shownEnd() {
    const end = stretched(points[count]);
    return { x: end.x - anchor.x, y: end.y - anchor.y };
  }

  function pin() {
    Object.assign(points[0], anchor);
    if (held()) Object.assign(points[count], target);
  }

  function follow() {
    slip.x *= .8;
    slip.y *= .8;
    const goal = reachable(finger.x - grabOffset.x - anchor.x, finger.y - grabOffset.y - anchor.y);
    place(goal.x + slip.x, goal.y + slip.y);
  }

  // Puts the end of the lace at (x, y) from the anchor and stretches the lace to fit.
  function place(x, y) {
    const taut = Math.hypot(x, y) / natural;
    // A dragged lace folds when it is slack. A bouncing one shortens like elastic.
    const shortest = dragging ? Math.min(1, stretch + (1 - stretch) * .2 + .002) : stretch - .2;
    stretch = Math.max(shortest, taut);
    const end = points[count];
    end.px = end.x;
    end.py = end.y;
    target = { x: anchor.x + x / stretch, y: anchor.y + y / stretch };
    spot = { x, y, vx: (x - spot.x) * 1000 / STEP, vy: (y - spot.y) * 1000 / STEP };
  }

  function pullByKey() {
    place(spot.x + (keyPull.x - spot.x) * .22, spot.y + (keyPull.y - spot.y) * .22);
    if (--keyPull.steps <= 0) { keyPull = null; letGo(); }
  }

  function bounce() {
    const dt = STEP / 1000;
    const offX = rebound.x;
    const offY = rebound.y;
    rebound.vx -= (BOUNCE_X.speed ** 2 * offX + 2 * BOUNCE_X.damping * BOUNCE_X.speed * rebound.vx) * dt;
    rebound.vy -= (BOUNCE_Y.speed ** 2 * offY + 2 * BOUNCE_Y.damping * BOUNCE_Y.speed * rebound.vy) * dt;
    rebound.x += rebound.vx * dt;
    rebound.y += rebound.vy * dt;
    place(rebound.x, natural + rebound.y);
    if (Math.hypot(rebound.x, rebound.y) < .6 && Math.hypot(rebound.vx, rebound.vy) < 8) {
      rebound = null;
      stretch = 1;
    }
  }

  // Lets the lace spring back from wherever it is now.
  function letGo() {
    friction = .94;
    const limit = (speed, off) => speed * off > 0 ? 0 : Math.max(-500, Math.min(500, speed));
    const y = spot.y - natural;
    if (Math.hypot(spot.x, spot.y) < natural * .97) return; // slack: it simply drops
    rebound = { x: spot.x, y, vx: limit(spot.vx, spot.x), vy: limit(spot.vy, y) };
  }

  // Tension takes the bends out of a stretched lace. Moving the previous position
  // as well adds no speed.
  function straighten() {
    const pull = held() && !dragging ? .3 : Math.min(.3, (stretch - 1) * 1.5);
    if (pull <= 0) return;
    const end = points[count];
    for (let i = 1; i < count; i++) {
      const p = points[i];
      const x = (anchor.x + (end.x - anchor.x) * i / count - p.x) * pull;
      const y = (anchor.y + (end.y - anchor.y) * i / count - p.y) * pull;
      p.x += x; p.px += x;
      p.y += y; p.py += y;
    }
  }

  // Verlet integration preserves momentum in each section of the fabric.
  // Length constraints hold its resting length, but never force it to stay straight.
  function simulate() {
    let movement = 0;
    if (dragging) follow();
    else if (keyPull) pullByKey();
    else if (rebound) bounce();
    else stretch = Math.abs(stretch - 1) < .002 ? 1 : stretch + (1 - stretch) * .2;
    const fixed = held();
    points.forEach((p, i) => {
      if (i === 0 || (fixed && i === count)) return;
      const vx = (p.x - p.px) * friction;
      const vy = (p.y - p.py) * friction;
      p.px = p.x;
      p.py = p.y;
      p.x += vx;
      p.y += vy + .38;
      movement += Math.abs(vx) + Math.abs(vy);
    });
    for (let iteration = 0; iteration < 40; iteration++) {
      pin();
      for (let i = 0; i < count; i++) {
        const a = points[i];
        const b = points[i + 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distance = Math.hypot(dx, dy) || .001;
        const correction = (distance - segment) / distance;
        const wa = i === 0 ? 0 : 1;
        // The badge is heavier than the individual lace segments.
        const wb = i + 1 === count ? (fixed ? 0 : .08) : 1;
        const total = wa + wb;
        if (!total) continue;
        a.x += dx * correction * wa / total;
        a.y += dy * correction * wa / total;
        b.x -= dx * correction * wb / total;
        b.y -= dy * correction * wb / total;
      }
    }
    pin();
    straighten();
    const end = points[count];
    const previous = points[count - 2];
    const tangent = -Math.atan2(end.x - previous.x, Math.max(5, end.y - previous.y)) * 180 / Math.PI;
    // The card tilts less than the lace, so it stays readable and on screen.
    const most = dragging ? heldTilt : 20;
    rotation += (most * Math.tanh(tangent / most) - rotation) * .14;
    if (movement > .35 || fixed || stretch !== 1) awake = 60;
    else awake--;
  }

  function paint() {
    // Quadratic midpoints turn the simulated chain into a smooth ribbon,
    // including loose bends and folds when the badge moves toward the anchor.
    const shown = points.map(stretched);
    let d = `M ${shown[0].x} ${shown[0].y}`;
    for (let i = 1; i < count; i++) {
      const p = shown[i];
      const next = shown[i + 1];
      d += ` Q ${p.x} ${p.y} ${(p.x + next.x) / 2} ${(p.y + next.y) / 2}`;
    }
    const end = shown[count];
    d += ` L ${end.x} ${end.y}`;
    path.setAttribute('d', d);
    // Longer means narrower, with the letters spread along the same stretch.
    lace.style.setProperty('--lace-w', Math.min(1.06, 1 / Math.sqrt(stretch)).toFixed(4));
    textPath.setAttribute('startOffset', 20 * stretch);
    lettering.style.letterSpacing = `${Math.max(0, letterGap + letterAdvance * (stretch - 1))}px`;
    lanyard.style.transform = `translate3d(${end.x - cardWidth / 2}px, ${end.y}px, 0) rotate(${rotation}deg)`;
  }

  function tick(time) {
    frame = undefined;
    if (!visible || document.hidden) { lastTime = 0; return; }
    accumulator += lastTime ? Math.min(time - lastTime, 50) : STEP;
    lastTime = time;
    while (accumulator >= STEP) {
      simulate();
      accumulator -= STEP;
    }
    paint();
    if (dragging || (!motion.matches && awake > 0)) frame = requestAnimationFrame(tick);
    else lastTime = 0;
  }

  function start() {
    if (!frame && visible && !document.hidden && (dragging || !motion.matches)) {
      frame = requestAnimationFrame(tick);
    }
  }

  function locate(event) {
    const bounds = stage.getBoundingClientRect();
    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
  }

  function dropPress() {
    clearTimeout(holdTimer);
    press = null;
  }

  function grab(id, at) {
    dropPress();
    measureReach();
    const end = shownEnd();
    finger = at;
    grabOffset = { x: at.x - anchor.x - end.x, y: at.y - anchor.y - end.y };
    // Any difference between where the card is and where the lace would hold it fades out.
    const goal = reachable(end.x, end.y);
    slip = { x: end.x - goal.x, y: end.y - goal.y };
    spot = { ...end, vx: 0, vy: 0 };
    rebound = keyPull = null;
    target = { x: points[count].x, y: points[count].y };
    dragging = true;
    pointerId = id;
    try { card.setPointerCapture(id); } catch (error) { /* the pointer is already gone */ }
    card.classList.add('dragging');
    start();
  }

  card.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || !event.isPrimary) return;
    const at = locate(event);
    if (event.pointerType !== 'touch') { grab(event.pointerId, at); return; }
    dropPress();
    press = { id: event.pointerId, x: event.clientX, y: event.clientY, at };
    holdTimer = setTimeout(() => { if (press) grab(press.id, press.at); }, HOLD_MS);
  });

  // Listening on the window keeps the drag going even if the browser drops the pointer capture.
  window.addEventListener('pointermove', (event) => {
    if (press && event.pointerId === press.id) {
      const dx = Math.abs(event.clientX - press.x);
      const dy = Math.abs(event.clientY - press.y);
      if (Math.max(dx, dy) < SLOP) return;
      if (dx > dy) grab(event.pointerId, locate(event));
      else dropPress();
      return;
    }
    if (!dragging || event.pointerId !== pointerId) return;
    if (event.pointerType === 'mouse' && !(event.buttons & 1)) { release(); return; }
    finger = locate(event);
    awake = 180;
    start();
  });

  // Once the card is held, the same finger must not scroll the page too.
  card.addEventListener('touchmove', (event) => {
    if (dragging && event.cancelable) event.preventDefault();
  }, { passive: false });
  card.addEventListener('dragstart', (event) => event.preventDefault());
  document.addEventListener('selectstart', (event) => { if (dragging) event.preventDefault(); });
  card.addEventListener('contextmenu', (event) => {
    if (dragging || press) event.preventDefault();
  });

  function release() {
    dropPress();
    if (!dragging) return;
    dragging = false;
    pointerId = null;
    card.classList.remove('dragging');
    if (motion.matches) { reset(); return; }
    // Preserve a small release impulse for a slack lace without launching the badge.
    const end = points[count];
    end.px = end.x - Math.max(-4, Math.min(4, end.x - end.px));
    end.py = end.y - Math.max(-4, Math.min(4, end.y - end.py));
    letGo();
    awake = 180;
    start();
  }
  function releasePointer(event) {
    if (event.pointerId === pointerId || (press && event.pointerId === press.id)) release();
  }
  window.addEventListener('pointerup', releasePointer);
  window.addEventListener('pointercancel', releasePointer);
  card.addEventListener('lostpointercapture', (event) => {
    if (!(event.buttons & 1)) releasePointer(event);
  });

  card.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowDown', 'Home'].includes(event.key)) return;
    event.preventDefault();
    if (dragging) return;
    if (event.key === 'Home') { reset(); return; }
    if (event.repeat) return;
    measureReach();
    const side = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: 0 }[event.key];
    const goal = side
      ? { x: side * reachX * .55, y: natural * 1.05 }
      : { x: 0, y: natural * 1.4 };
    spot = { ...shownEnd(), vx: 0, vy: 0 };
    // Reduced motion: longer while the key is down, back when it is let go.
    if (motion.matches) {
      place(goal.x, goal.y);
      points.forEach((p, i) => {
        p.x = p.px = anchor.x + (target.x - anchor.x) * i / count;
        p.y = p.py = anchor.y + (target.y - anchor.y) * i / count;
      });
      paint();
      return;
    }
    rebound = null;
    keyPull = { ...goal, steps: KEY_STEPS };
    awake = 180;
    start();
  });
  function endKeyPull() {
    if (motion.matches && !dragging && stretch !== 1) reset();
  }
  card.addEventListener('keyup', endKeyPull);
  card.addEventListener('blur', endKeyPull);

  new ResizeObserver(reset).observe(stage);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    lastTime = 0;
    if (visible) start();
  }).observe(stage);
  document.addEventListener('visibilitychange', () => {
    lastTime = 0;
    if (document.hidden) release();
    else start();
  });
  motion.addEventListener('change', reset);
  if (document.fonts) document.fonts.ready.then(() => { measureLettering(); paint(); });
  reset();
})();
