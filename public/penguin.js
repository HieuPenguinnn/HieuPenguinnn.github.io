(() => {
  if (window.__penguin) return;

  const overlay = document.createElement('div');
  overlay.id = 'penguin-overlay';
  overlay.innerHTML = `
    <button type="button" id="penguin" aria-label="Say hello to the penguin">
      <svg id="penguin-art" viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <linearGradient id="penguin-coat" x2="0" y2="1">
            <stop stop-color="#23364d"/><stop offset="1" stop-color="#050b16"/>
          </linearGradient>
        </defs>
        <g fill="#111c30" stroke="#90b8ce" stroke-width="1.2">
          <path class="penguin-wing" d="M16 31Q6 33 3 47Q3 53 9 50L18 42Z"/>
          <path class="penguin-wing" d="M48 31Q58 33 61 47Q61 53 55 50L46 42Z"/>
        </g>
        <g class="penguin-feet" fill="#ff9c28" stroke="#ea751e" stroke-width="1.2">
          <ellipse cx="21" cy="60" rx="8" ry="3.4"/>
          <ellipse cx="43" cy="60" rx="8" ry="3.4"/>
        </g>
        <path fill="url(#penguin-coat)" stroke="#a4c7dc" stroke-width="1.3"
          d="M12 28C12 2 52 2 52 28C52 37 58 46 50 55C44 63 20 63 14 55C6 46 12 37 12 28Z"/>
        <path fill="#f4fbff" d="M32 24C22 13 13 25 17 36C7 65 57 65 47 36C51 25 42 13 32 24Z"/>
        <g class="penguin-face">
          <g class="penguin-eyes" fill="#0b1626">
            <ellipse cx="24" cy="30" rx="2.7" ry="3.4"/><ellipse cx="40" cy="30" rx="2.7" ry="3.4"/>
            <circle cx="23.3" cy="29" r="1" fill="white"/><circle cx="39.3" cy="29" r="1" fill="white"/>
          </g>
          <path class="penguin-sleep" d="M21 31q3 3 6 0M37 31q3 3 6 0" fill="none" stroke="#172436" stroke-width="2" stroke-linecap="round"/>
          <g fill="#ffadb1"><ellipse cx="21" cy="35" rx="3" ry="1.7"/><ellipse cx="43" cy="35" rx="3" ry="1.7"/></g>
          <path fill="#ff921c" d="M27 34Q32 29 37 34Q32 42 27 34Z"/>
        </g>
        <g class="penguin-cap">
          <path fill="#4768ce" stroke="#a5ceff" d="M14 15Q23 -6 47 5Q55 9 55 18L46 12L48 19Z"/>
          <path fill="#ffe48a" d="M31 4a5 5 0 1 0 6 6a6 6 0 0 1-6-6"/>
          <path stroke="#e4f4ff" stroke-width="6" stroke-linecap="round" fill="none" d="M15 15Q31 11 48 19"/>
          <circle cx="55" cy="18" r="4.5" fill="#fff"/>
        </g>
        <g class="penguin-sleep penguin-z" fill="#e2f7ff" stroke="#234968" stroke-width="2" paint-order="stroke" font-family="system-ui" font-weight="bold">
          <text x="1" y="24" font-size="10">Z</text><text x="3" y="14" font-size="14">Z</text>
        </g>
        <g class="penguin-flag">
          <path stroke="#ceeaff" stroke-width="2" stroke-linecap="round" d="M55 62V21"/>
          <path fill="#ff526e" stroke="#ffb9c4" d="M56 22L72 28L56 34Z"/>
          <circle cx="55" cy="21" r="2" fill="#ffd27a"/>
        </g>
      </svg>
    </button>`;
  const bird = overlay.querySelector('button');
  const art = bird.querySelector('svg');
  const toggle = document.createElement('button');
  toggle.id = 'penguin-toggle';
  toggle.type = 'button';
  toggle.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
    <path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>
    <path class="penguin-hide-mark" d="M3 3L21 21"/></svg>`;
  // ClientRouter replaces the body, so keep both controls on the persistent root.
  document.documentElement.append(overlay, toggle);

  const clamp = (n, low, high) => Math.max(low, Math.min(n, high));
  const random = (low, high) => low + Math.random() * (high - low);
  const size = 64;
  let width, height, ground, left, right, targets;
  let x, y, vx = 0, vy = 0, direction = 1;
  let state, elapsed, duration, perch, arc, thrown = false;
  let pointer, dragged, clicks = 0, celebrated = false, flapTimer;
  let night, hourOverride, frame, lastTime;

  function updateClock() {
    const hour = hourOverride ?? new Date().getHours();
    night = hour >= 22 || hour < 6;
    bird.toggleAttribute('data-night', night);
  }

  function enter(next, seconds = 0) {
    if (state === 'roll') art.style.rotate = '';
    state = bird.dataset.state = next;
    elapsed = 0;
    duration = seconds;
  }

  function render() {
    bird.style.transform = `translate3d(${x}px,${y}px,0)`;
  }

  function walk() {
    enter('walk', perch ? random(12, 18) : random(6, 11));
  }

  function fall(dx = 0, dy = 0, spinning = false) {
    perch = null;
    vx = dx;
    vy = dy;
    thrown = spinning;
    enter('fall');
  }

  function resize() {
    width = document.documentElement.clientWidth;
    height = document.documentElement.clientHeight;
    // Leave room for the visibility control and the blog's mobile sidebar button.
    left = Math.min(44, Math.max(0, width - size));
    right = Math.max(left, width - size - (document.querySelector('#sidebar-toggle')?.offsetWidth ? 76 : 0));
    ground = Math.max(0, height - size);
    x = clamp(x ?? right * .78, left, right);
    if (perch || state === 'jump') fall();
    y = state === 'fall' || state === 'drag' ? clamp(y, 0, ground) : ground;
    render();
  }

  function refreshPage() {
    targets = [...document.querySelectorAll('article.card-hover'), document.querySelector('header')];
    resize();
  }

  // Store the usable portion of the ledge in viewport coordinates. A sticky
  // header at y=0 has no space above it for a visible landing.
  function ledge(element) {
    if (!element?.isConnected) return;
    const rect = element.getBoundingClientRect();
    const start = Math.max(left, rect.left);
    const end = Math.min(right, rect.right - size);
    if (rect.top >= size && rect.top < height && end > start && rect.height) {
      return { element, start, end, top: rect.top };
    }
  }

  function jump(toX, toY, lift) {
    // Split the parabola at its apex so even a high landing has a descent.
    const apex = Math.max(0, Math.min(y, toY) - lift);
    arc = { fromX: x, toX, apex, rise: Math.sqrt(y - apex), drop: Math.sqrt(toY - apex) };
    enter('jump', .65 + Math.hypot(toX - x, toY - y) / 1400);
  }

  function jumpToPerch(first = false) {
    if (overlay.hidden || pointer || state === 'roll') return false;
    const options = targets.map(ledge).filter(Boolean);
    if (!options.length) return false;
    perch = options[first ? 0 : Math.floor(Math.random() * options.length)];
    jump((perch.start + perch.end) / 2, perch.top - size, 96);
    return true;
  }

  function move(distance, start, end) {
    x = clamp(x + direction * distance, start, end);
    if (x <= start) direction = 1;
    if (x >= end) direction = -1;
  }

  let tryPerch = true;
  function chooseAction() {
    if (perch) return fall();
    if (tryPerch && jumpToPerch()) {
      tryPerch = false;
    } else {
      tryPerch = true;
      enter(Math.random() < .45 ? 'flag' : 'idle', 3);
    }
  }

  function advance(dt) {
    elapsed += dt;
    const done = elapsed >= duration;
    switch (state) {
      case 'walk':
        move(dt * (night ? 35 : 62), perch?.start ?? left, perch?.end ?? right);
        if (done) chooseAction();
        break;
      case 'jump': {
        const t = Math.min(elapsed / duration, 1);
        x = arc.fromX + (arc.toX - arc.fromX) * t;
        y = arc.apex + (arc.rise * (1 - t) - arc.drop * t) ** 2;
        if (done) walk();
        break;
      }
      case 'fall':
        vy += 1700 * dt;
        y += vy * dt;
        x += vx * dt;
        if (x < left || x > right) vx *= -.55;
        x = clamp(x, left, right);
        if (y < 0) {
          y = 0;
          vy = 0;
        }
        if (y >= ground) {
          y = ground;
          if (vx) direction = Math.sign(vx);
          if (thrown) enter('roll', .58);
          else if (vy > 260) {
            vy = -Math.min(160, vy * .22);
            vx *= .4;
          } else walk();
        }
        break;
      case 'roll': {
        const remaining = Math.max(0, 1 - elapsed / duration);
        art.style.rotate = `${direction * 360 * (1 - remaining ** 2)}deg`;
        x = clamp(x + direction * 185 * dt * remaining, left, right);
        if (done) walk();
        break;
      }
      case 'idle':
        if (!done) break;
        if (Math.random() < .6) enter('doze', random(4, 7));
        else walk();
        break;
      case 'flag':
      case 'doze':
        if (done) walk();
        break;
    }
  }

  let checkAt = 0;
  function tick(time) {
    const dt = lastTime ? Math.min(.05, (time - lastTime) / 1000) : 0;
    lastTime = time;
    if (!pointer) {
      // Catch layout shifts or disappearing cards without measuring every frame.
      if (perch && time >= checkAt) {
        const now = ledge(perch.element);
        if (!now || Math.abs(now.top - perch.top) > 2 ||
            now.start !== perch.start || now.end !== perch.end) fall();
        checkAt = time + 200;
      }
      advance(dt);
      render();
    }
    frame = requestAnimationFrame(tick);
  }

  function syncLoop() {
    cancelAnimationFrame(frame);
    lastTime = 0;
    if (overlay.hidden) {
      perch = pointer = null;
      y = ground;
      enter('still');
      render();
    } else if (!document.hidden) {
      if (state === 'still') walk();
      frame = requestAnimationFrame(tick);
    }
  }

  function speak() {
    clicks++;
    if (['idle', 'doze', 'flag'].includes(state)) walk();
    // Celebrate once the counter reaches 10. If the penguin is mid-jump/fall/roll
    // at that moment, the pending celebration fires on the next click while walking.
    if (clicks >= 10 && !celebrated && state === 'walk') {
      celebrated = true;
      jump(x, y, 66);
    }
    bird.setAttribute('data-flap', '');
    clearTimeout(flapTimer);
    flapTimer = setTimeout(() => bird.removeAttribute('data-flap'), 900);
    render();
  }

  bird.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || pointer) return;
    event.preventDefault();
    dragged = false;
    art.setPointerCapture(event.pointerId);
    pointer = {
      id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp,
      offsetX: event.clientX - x, offsetY: event.clientY - y,
    };
  });

  bird.addEventListener('pointermove', event => {
    if (event.pointerId !== pointer?.id) return;
    event.preventDefault();
    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    if (!dragged && Math.hypot(dx, dy) < 5) return;
    dragged = true;
    const dt = Math.max(8, event.timeStamp - pointer.time) / 1000;
    vx = clamp(dx / dt, -1100, 1100);
    vy = clamp(dy / dt, -1000, 1000);
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.time = event.timeStamp;
    if (state !== 'drag') {
      perch = null;
      enter('drag');
    }
    x = clamp(event.clientX - pointer.offsetX, left, right);
    y = clamp(event.clientY - pointer.offsetY, 0, ground);
    render();
  });

  function release(event) {
    if (event.pointerId !== pointer?.id) return;
    event.preventDefault();
    if (state === 'drag') {
      const fast = event.type === 'pointerup' && event.timeStamp - pointer.time < 110 && Math.hypot(vx, vy) > 260;
      if (fast) fall(vx, vy, true);
      else fall();
    }
    pointer = null;
  }
  bird.addEventListener('pointerup', release);
  bird.addEventListener('pointercancel', release);
  art.addEventListener('lostpointercapture', release);
  bird.addEventListener('click', event => {
    if (!dragged || event.detail === 0) speak();
  });

  function setHidden(hidden) {
    overlay.hidden = hidden;
    toggle.title = hidden ? 'Show penguin' : 'Hide penguin';
    toggle.setAttribute('aria-label', toggle.title);
    toggle.setAttribute('aria-pressed', String(!hidden));
    syncLoop();
  }
  const storageKey = 'penguin-hidden';
  toggle.addEventListener('click', () => {
    setHidden(!overlay.hidden);
    try { localStorage.setItem(storageKey, String(overlay.hidden)); } catch { /* Storage disabled. */ }
  });

  window.addEventListener('resize', resize);
  window.addEventListener('scroll', () => { if (perch) fall(); }, { passive: true });
  document.addEventListener('astro:after-swap', refreshPage);
  document.addEventListener('visibilitychange', () => {
    updateClock();
    syncLoop();
  });

  refreshPage();
  updateClock();
  setInterval(updateClock, 30000);
  enter('still');
  let hidden = false;
  try { hidden = localStorage.getItem(storageKey) === 'true'; } catch { /* Storage disabled. */ }
  setHidden(hidden);
  window.__penguin = {
    debug: {
      jumpToPerch: () => jumpToPerch(true),
      setHour(hour) {
        hourOverride = hour;
        updateClock();
      },
    },
  };
})();
