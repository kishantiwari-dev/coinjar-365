(function () {
  const THEME_KEY = 'coinjar_365_theme_v2';
  const JAR_ID_KEY = 'coinjar_365_jar_id_v1';
  const MIRROR_PREFIX = 'coinjar_365_mirror_v1_';
  const API_BASE = String(window.COINJAR_API_BASE || '').replace(/\/+$/, '');
  const LINKEDIN_URL = String(window.COINJAR_LINKEDIN_URL || '').trim();
  const CLASSIC_GOAL = 66795;
  const TOTAL_BOXES = 365;

  function generateJarId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return 'cj_' + window.crypto.randomUUID().replace(/-/g, '').slice(0, 24);
    }
    const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let out = 'cj_';
    for (let i = 0; i < 24; i++) {
      out += chars[Math.floor(Math.random() * chars.length)];
    }
    return out;
  }

  function isValidJarId(id) {
    return /^[A-Za-z0-9_-]{12,64}$/.test(String(id || '').trim());
  }

  function getOrCreateJarId() {
    try {
      const existing = localStorage.getItem(JAR_ID_KEY);
      if (isValidJarId(existing)) return existing;
      const fresh = generateJarId();
      localStorage.setItem(JAR_ID_KEY, fresh);
      return fresh;
    } catch (e) {
      return generateJarId();
    }
  }

  let jarId = getOrCreateJarId();
  let localOnlyMode = false;

  const REWARD_CATALOG = [
    { id: 'kurkure', name: 'Kurkure Pack', icon: '🍿', category: 'Snacks', price: 10 },
    { id: 'dairymilk', name: 'Dairy Milk', icon: '🍫', category: 'Snacks', price: 20 },
    { id: 'chai_maggi', name: 'Chai & Maggi', icon: '☕', category: 'Snacks', price: 40 },
    { id: 'icecream', name: 'Cone Ice Cream', icon: '🍦', category: 'Snacks', price: 60 },
    { id: 'momos', name: 'Momos Feast', icon: '🥟', category: 'Food', price: 120 },
    { id: 'movie', name: 'Movie Ticket', icon: '🎬', category: 'Fun', price: 250 },
    { id: 'pizza', name: 'Pizza Night', icon: '🍕', category: 'Food', price: 499 },
    { id: 'tshirt', name: 'Fresh T-Shirt', icon: '👕', category: 'Style', price: 899 },
    { id: 'earbuds', name: 'Wireless Earbuds', icon: '🎧', category: 'Tech', price: 1500 },
    { id: 'sneakers', name: 'Sneakers Pair', icon: '👟', category: 'Style', price: 2999 },
    { id: 'smartwatch', name: 'Smartwatch', icon: '⌚', category: 'Tech', price: 5000 },
    { id: 'trip', name: 'Weekend Trip', icon: '🏖️', category: 'Travel', price: 10000 },
    { id: 'phone', name: 'New Smartphone', icon: '📱', category: 'Tech', price: 20000 },
    { id: 'tablet', name: 'Tablet / Console', icon: '🎮', category: 'Dream', price: 35000 },
    { id: 'laptop', name: 'Laptop Upgrade', icon: '💻', category: 'Dream', price: 50000 },
    { id: 'fulljar', name: 'Dream Goal Fund', icon: '🏆', category: 'Dream', price: CLASSIC_GOAL }
  ];

  const BAND_DEFS = [[1,50],[51,100],[101,150],[151,200],[201,250],[251,300],[301,365]];

  function computeLocalSummary(d) {
    const entries = d.entries || {};
    let cutCount = 0;
    let totalSaved = 0;
    const dates = new Set();
    const daily = {};
    Object.keys(entries).forEach((k) => {
      const n = Number(k);
      if (!Number.isInteger(n) || n < 1 || n > TOTAL_BOXES || !entries[k]) return;
      cutCount++;
      totalSaved += n;
      const dt = entries[k].date || todayISO();
      dates.add(dt);
      daily[dt] = (daily[dt] || 0) + n;
    });
    const remainingGoal = Math.max(0, CLASSIC_GOAL - totalSaved);
    const avg = cutCount > 0 ? totalSaved / cutCount : 0;
    const boxPct = Math.round((cutCount * 1000) / TOTAL_BOXES) / 10;
    const goalPct = Math.round(Math.min(100, (totalSaved * 100) / CLASSIC_GOAL) * 10) / 10;

    let streak = 0;
    const cur = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const isoOf = (dt) => dt.getFullYear() + '-' + pad(dt.getMonth() + 1) + '-' + pad(dt.getDate());
    if (!dates.has(isoOf(cur))) cur.setDate(cur.getDate() - 1);
    while (dates.has(isoOf(cur))) { streak++; cur.setDate(cur.getDate() - 1); }

    const bands = BAND_DEFS.map(([lo, hi]) => {
      let c = 0, s = 0;
      for (let i = lo; i <= hi; i++) if (entries[String(i)]) { c++; s += i; }
      return { start: lo, end: hi, total: hi - lo + 1, cut: c, saved: s };
    });
    let running = 0;
    const curve = Object.keys(daily).sort().map((dt) => {
      running += daily[dt];
      return { date: dt, cumulativeTotal: running };
    });
    const rewards = REWARD_CATALOG.map((r) => {
      const unlocked = totalSaved >= r.price;
      return {
        id: r.id, name: r.name, icon: r.icon, category: r.category, price: r.price,
        unlocked,
        quantity: unlocked ? Math.floor(totalSaved / r.price) : 0,
        amountNeeded: unlocked ? 0 : r.price - totalSaved,
        progressPct: Math.min(100, Math.round((totalSaved * 100) / r.price))
      };
    });
    const ms = (id, label, description, unlocked, curVal, target) => ({
      id, label, description, unlocked,
      progressPct: Math.min(100, Math.round((curVal / target) * 100))
    });
    const milestones = [
      ms('first', 'First Coin!', 'Jar mein pehla coin gira!', cutCount >= 1, cutCount, 1),
      ms('k1', '₹1,000 Club', 'Pehla hazaar complete!', totalSaved >= 1000, totalSaved, 1000),
      ms('streak7', '7-Day Streak', 'Lagatar 1 hafta coin drop!', streak >= 7, streak, 7),
      ms('b50', '50 Days Cut', 'Solid habit ban chuki hai!', cutCount >= 50, cutCount, 50),
      ms('k10', '₹10,000 Milestone', 'Weekend trip unlocked!', totalSaved >= 10000, totalSaved, 10000),
      ms('half', 'Halfway (183 Days)', 'Aadha saal complete!', cutCount >= 183, cutCount, 183),
      ms('b300', '300 Days Club', 'Bas aakhiri padav bacha hai.', cutCount >= 300, cutCount, 300),
      ms('full', 'Full Jar (₹66,795)!', 'Poora 365-day challenge champion!', cutCount >= 365, cutCount, 365)
    ];
    return {
      totalBoxes: TOTAL_BOXES, cutCount, remainingCount: TOTAL_BOXES - cutCount,
      totalSaved, goal: CLASSIC_GOAL, remainingGoal, averagePerCut: avg,
      boxProgressPct: boxPct, goalProgressPct: goalPct, streakDays: streak,
      challengeDay: 1, bands, milestones, curve, rewards
    };
  }

  function applyLocalState(skipSave) {
    if (!skipSave) saveLocalMirror(data);
    summary = computeLocalSummary(data);
    setSync(true, 'Private Jar');
    showError('');
    updateExportLinks();
    renderAll();
  }

  function mirrorKey(id) { return MIRROR_PREFIX + id; }

  function saveLocalMirror(payloadData) {
    try {
      localStorage.setItem(mirrorKey(jarId), JSON.stringify(payloadData));
    } catch (e) {}
  }

  function readLocalMirror() {
    try {
      const raw = localStorage.getItem(mirrorKey(jarId));
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function clearLocalMirror() {
    try { localStorage.removeItem(mirrorKey(jarId)); } catch (e) {}
  }

  function apiUrl(path) {
    return API_BASE + path;
  }

  function updateExportLinks() {
    const q = '?jarId=' + encodeURIComponent(jarId);
    const jsonLink = document.getElementById('exportJsonLink');
    const csvLink = document.getElementById('exportCsvLink');
    if (jsonLink) jsonLink.href = apiUrl('/api/savings/export/json' + q);
    if (csvLink) csvLink.href = apiUrl('/api/savings/export/csv' + q);
  }

  if (LINKEDIN_URL) {
    const li = document.getElementById('linkedinFooterLink');
    if (li) { li.href = LINKEDIN_URL; li.classList.remove('hidden'); }
  }

  let data = {
    settings: {
      title: 'CoinJar 365',
      currency: '₹',
      goal: CLASSIC_GOAL,
      startDate: todayISO(),
      sound: true
    },
    entries: {}
  };
  let summary = null;
  let activeTab = 'board';
  let statusFilter = 'all';
  let rangeFilter = 'all';
  let rewardFilter = 'all';
  let jumpHighlight = null;
  let justCutBox = null;
  let pickedBox = null;
  let modalDay = null;
  let undoAction = null;
  let toastTimer = null;
  let displayedTotal = 0;
  let numAnimId = null;
  let isSpinning = false;
  let spunWinner = null;

  // Theme (defaults to Berry Indigo Dark so coins glow!)
  function applyTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    document.getElementById('sunIcon').classList.toggle('hidden', t !== 'dark');
    document.getElementById('moonIcon').classList.toggle('hidden', t === 'dark');
  }
  const savedTheme = (() => {
    try { return localStorage.getItem(THEME_KEY); } catch (e) { return null; }
  })();
  applyTheme(savedTheme || 'dark');
  document.getElementById('themeToggleBtn').addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
  });

  function todayISO() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function fmtMoney(n) {
    const cur = (data.settings && data.settings.currency) || '₹';
    const val = Math.round(Number(n) || 0);
    return cur + val.toLocaleString(cur === '₹' ? 'en-IN' : 'en-US');
  }

  function fmtDateShort(iso) {
    if (!iso) return '';
    const p = iso.split('-');
    if (p.length !== 3) return iso;
    const d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function setSync(ok, text) {
    const pill = document.getElementById('syncPill');
    pill.textContent = text;
    pill.classList.toggle('error', !ok);
  }

  function showError(msg) {
    const b = document.getElementById('errorBanner');
    b.textContent = msg || '';
    b.classList.toggle('hidden', !msg);
  }

  async function apiFetch(url, options) {
    const headers = Object.assign({
      'Content-Type': 'application/json',
      'X-Jar-Id': jarId,
      'X-Client-Date': todayISO()
    }, (options && options.headers) || {});
    const res = await fetch(apiUrl(url), Object.assign({}, options || {}, { headers }));
    const text = await res.text();
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch (e) {}
    if (!res.ok) {
      throw new Error((json && json.error) ? json.error : ('Request failed (' + res.status + ')'));
    }
    return json;
  }

  // Crisp Coin Clink Audio
  let audioCtx = null;
  function playCoinSound(isUndo) {
    if (!data.settings.sound) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const now = audioCtx.currentTime;
      const notes = isUndo ? [420, 290] : [988, 1318.5, 1760];
      notes.forEach((freq, idx) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = isUndo ? 'sine' : 'triangle';
        const t = now + idx * (isUndo ? 0.06 : 0.045);
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(isUndo ? 0.06 : 0.085, t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0008, t + (isUndo ? 0.14 : 0.24));
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(t);
        osc.stop(t + 0.26);
      });
    } catch (e) {}
  }

  // Confetti burst
  const confettiCanvas = document.getElementById('confettiCanvas');
  const confettiCtx = confettiCanvas.getContext('2d');
  let particles = [];
  let rafId = null;

  function burstConfetti(count) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth, h = window.innerHeight;
    confettiCanvas.width = w * dpr;
    confettiCanvas.height = h * dpr;
    confettiCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const colors = ['#ffe066', '#ffb800', '#ff7a18', '#ff4d79', '#a78bfa', '#2dd4bf'];
    for (let i = 0; i < count; i++) {
      particles.push({
        x: w * 0.5 + (Math.random() - 0.5) * 180,
        y: h * 0.24,
        vx: (Math.random() - 0.5) * 12,
        vy: Math.random() * -10 - 2,
        g: 0.30 + Math.random() * 0.12,
        size: 6 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.28,
        color: colors[i % colors.length],
        life: 1
      });
    }
    if (!rafId) tickConfetti();
  }

  function tickConfetti() {
    const w = window.innerWidth, h = window.innerHeight;
    confettiCtx.clearRect(0, 0, w, h);
    particles = particles.filter((p) => p.life > 0.02 && p.y < h + 24);
    for (const p of particles) {
      p.vy += p.g; p.x += p.vx; p.y += p.vy; p.rot += p.vrot; p.life -= 0.013;
      confettiCtx.save();
      confettiCtx.globalAlpha = Math.max(0, p.life);
      confettiCtx.translate(p.x, p.y);
      confettiCtx.rotate(p.rot);
      confettiCtx.fillStyle = p.color;
      confettiCtx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size * 0.62);
      confettiCtx.restore();
    }
    if (particles.length > 0) rafId = requestAnimationFrame(tickConfetti);
    else { rafId = null; confettiCtx.clearRect(0, 0, w, h); }
  }

  // Smooth number roll-up on Jar Total
  function animateTotalTo(target) {
    if (numAnimId) cancelAnimationFrame(numAnimId);
    const start = displayedTotal;
    const diff = target - start;
    if (Math.abs(diff) < 1) {
      displayedTotal = target;
      document.getElementById('jarTotalValue').textContent = fmtMoney(target);
      return;
    }
    const startTs = performance.now();
    const duration = 520;
    function step(now) {
      const t = Math.min(1, (now - startTs) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const cur = Math.round(start + diff * eased);
      document.getElementById('jarTotalValue').textContent = fmtMoney(cur);
      if (t < 1) {
        numAnimId = requestAnimationFrame(step);
      } else {
        displayedTotal = target;
        numAnimId = null;
      }
    }
    numAnimId = requestAnimationFrame(step);
  }

  // Flying Coin Arc into the Glass Jar!
  function launchCoinToJar(sourceEl, dayNum) {
    const layer = document.getElementById('coinFlightLayer');
    const jarSvg = document.getElementById('savingsJarSvg');
    const jarRect = jarSvg.getBoundingClientRect();
    const endX = jarRect.left + jarRect.width * 0.5;
    const endY = jarRect.top + jarRect.height * 0.22;

    let startX = endX;
    let startY = Math.max(40, endY - 120);
    if (sourceEl) {
      const r = sourceEl.getBoundingClientRect();
      startX = r.left + r.width / 2;
      startY = r.top + r.height / 2;
    }

    const coin = document.createElement('div');
    coin.className = 'flying-coin';
    coin.textContent = (data.settings.currency || '₹') + dayNum;
    coin.style.left = startX + 'px';
    coin.style.top = startY + 'px';
    layer.appendChild(coin);

    const midX = (startX + endX) * 0.5;
    const midY = Math.min(startY, endY) - 110;

    if (coin.animate) {
      const anim = coin.animate([
        { transform: 'translate(0px, 0px) scale(0.95) rotateY(0deg)', opacity: 1 },
        { transform: 'translate(' + (midX - startX) + 'px, ' + (midY - startY) + 'px) scale(1.22) rotateY(180deg)', opacity: 1, offset: 0.45 },
        { transform: 'translate(' + (endX - startX) + 'px, ' + (endY - startY) + 'px) scale(0.88) rotateY(360deg)', opacity: 1, offset: 0.85 },
        { transform: 'translate(' + (endX - startX) + 'px, ' + (endY - startY + 38) + 'px) scale(0.45) rotateY(540deg)', opacity: 0 }
      ], { duration: 640, easing: 'cubic-bezier(0.22, 0.72, 0.34, 1)', fill: 'forwards' });
      anim.onfinish = () => {
        coin.remove();
        triggerJarReaction(dayNum, false);
      };
    } else {
      coin.remove();
      triggerJarReaction(dayNum, false);
    }
  }

  function triggerJarReaction(dayNum, isUndo) {
    const jar = document.getElementById('savingsJarSvg');
    const lid = document.getElementById('jarLidGroup');
    const splash = document.getElementById('jarSplashRing');
    const pop = document.getElementById('jarFloatPop');

    jar.classList.remove('jar-jiggle', 'jar-dip');
    lid.classList.remove('lid-pop');
    splash.classList.remove('jar-splash');
    pop.classList.remove('show');
    void jar.offsetWidth; // restart CSS animation

    if (isUndo) {
      jar.classList.add('jar-dip');
      pop.textContent = '−' + fmtMoney(dayNum);
      pop.style.color = 'var(--coral)';
      pop.classList.add('show');
    } else {
      jar.classList.add('jar-jiggle');
      lid.classList.add('lid-pop');
      splash.classList.add('jar-splash');
      pop.textContent = '+' + fmtMoney(dayNum);
      pop.style.color = 'var(--gold-1)';
      pop.classList.add('show');
    }
  }

  // Update live fill & stacked coins inside the glass jar SVG
  function renderJarVisual(s) {
    const pct = Math.min(100, (s.totalSaved / CLASSIC_GOAL) * 100);
    // Jar body fills from y=250 (empty) up to y=82 (full) => height range 168px
    const fillHeight = s.totalSaved === 0 ? 0 : Math.max(16, (pct / 100) * 168);
    const fillY = 250 - fillHeight;
    document.getElementById('jarFillGroup').setAttribute('transform', 'translate(0, ' + fillY.toFixed(1) + ')');

    // Render stacked coin discs inside the jar proportionally to days cut (up to 42 coins visually)
    const coinsGroup = document.getElementById('jarCoinsGroup');
    const coinCount = Math.min(42, s.cutCount);
    let coinsSvg = '';
    for (let i = 0; i < coinCount; i++) {
      const row = Math.floor(i / 6);
      const col = i % 6;
      const offset = (row % 2 === 1) ? 10 : 0;
      const cx = 56 + col * 24 + offset;
      const cy = 242 - row * 12;
      coinsSvg += '<ellipse cx="' + cx + '" cy="' + cy + '" rx="12" ry="5.5" fill="url(#coinShine)" stroke="rgba(120,45,0,0.45)" stroke-width="0.9"/>' +
        '<ellipse cx="' + (cx - 2) + '" cy="' + (cy - 1) + '" rx="7" ry="2.2" fill="#fff7d6" opacity="0.45"/>';
    }
    coinsGroup.innerHTML = coinsSvg;
  }

  function showToast(msg, undoFn) {
    document.getElementById('toastText').textContent = msg;
    const btn = document.getElementById('toastUndoBtn');
    if (undoFn) { undoAction = undoFn; btn.classList.remove('hidden'); }
    else { undoAction = null; btn.classList.add('hidden'); }
    document.getElementById('toast').classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      document.getElementById('toast').classList.add('hidden');
      undoAction = null;
    }, 4500);
  }

  document.getElementById('toastUndoBtn').addEventListener('click', async () => {
    if (!undoAction) return;
    const fn = undoAction;
    undoAction = null;
    document.getElementById('toast').classList.add('hidden');
    await fn();
  });

  function celebrateMilestone(prevSummary, nextSummary) {
    if (!prevSummary || nextSummary.cutCount <= prevSummary.cutCount) return;
    const prevUnlocked = (prevSummary.milestones || []).filter((m) => m.unlocked).length;
    const nextUnlocked = (nextSummary.milestones || []).filter((m) => m.unlocked).length;
    const prevRewards = (prevSummary.rewards || []).filter((r) => r.unlocked).length;
    const nextRewards = (nextSummary.rewards || []).filter((r) => r.unlocked).length;
    if (nextUnlocked > prevUnlocked) {
      burstConfetti(nextSummary.cutCount === 365 ? 120 : 60);
    } else if (nextRewards > prevRewards) {
      burstConfetti(32);
    }
  }

  function applyServerState(payload, skipMirror) {
    if (payload && payload.data) {
      data = payload.data;
      if (!skipMirror) saveLocalMirror(data);
    }
    if (payload && payload.summary) summary = payload.summary;
    setSync(true, 'Synced');
    showError('');
    updateExportLinks();
    renderAll();
  }

  async function loadInitial() {
    updateExportLinks();
    const wakeTimer = setTimeout(() => setSync(true, 'Waking server…'), 1500);
    try {
      const res = await apiFetch('/api/savings', { method: 'GET' });
      clearTimeout(wakeTimer);
      localOnlyMode = false;
      const local = readLocalMirror();
      const serverEmpty = !res.summary || res.summary.cutCount === 0;
      const localHasEntries = local && local.entries && Object.keys(local.entries).length > 0;

      // Auto-rehydrate user's own jar if Render free-tier restarted & wiped ephemeral disk
      if (serverEmpty && localHasEntries) {
        try {
          const restored = await apiFetch('/api/savings/import', {
            method: 'POST',
            body: JSON.stringify(local)
          });
          applyServerState(restored);
          showToast('Restored your saved jar after server wake-up!');
          return;
        } catch (rehydrateErr) {
          // fall back to server response below
        }
      }
      applyServerState(res);
    } catch (err) {
      clearTimeout(wakeTimer);
      // Graceful standalone private jar mode if Render backend isn't linked yet
      localOnlyMode = true;
      const local = readLocalMirror();
      if (local && local.entries) {
        data = {
          settings: Object.assign({ title: 'CoinJar 365', currency: '₹', goal: CLASSIC_GOAL, startDate: todayISO(), sound: true }, local.settings || {}),
          entries: local.entries
        };
      }
      applyLocalState(true);
    }
  }

  // Render Left Jar + Stats + Next Unlock
  function renderHero() {
    const s = summary || {
      cutCount: 0, remainingCount: 365, totalSaved: 0, goal: CLASSIC_GOAL,
      averagePerCut: 0, goalProgressPct: 0, streakDays: 0, rewards: [], milestones: []
    };
    const st = data.settings;
    document.getElementById('challengeTitle').textContent = st.title || 'CoinJar 365';
    document.title = (st.title || 'CoinJar 365') + ' — Cut a Day, Fill the Jar';

    animateTotalTo(s.totalSaved);
    renderJarVisual(s);

    document.getElementById('jarGoalValue').textContent = fmtMoney(CLASSIC_GOAL);
    document.getElementById('jarPctValue').textContent = s.goalProgressPct.toFixed(1) + '% full';
    document.getElementById('jarBarFill').style.width = Math.max(s.goalProgressPct, s.cutCount > 0 ? 1.5 : 0).toFixed(1) + '%';

    document.getElementById('statCut').textContent = s.cutCount + ' / 365';
    document.getElementById('statLeft').textContent = String(s.remainingCount);
    document.getElementById('statStreak').textContent = s.streakDays + (s.streakDays === 1 ? ' day' : ' days');
    document.getElementById('statAvg').textContent = fmtMoney(s.averagePerCut);

    // Tab counts
    const unlockedCount = (s.rewards || []).filter((r) => r.unlocked).length;
    document.getElementById('unlockedBadge').textContent = String(unlockedCount);
    document.getElementById('logBadge').textContent = String(s.cutCount);

    // Sound icons
    document.getElementById('soundOnIcon').classList.toggle('hidden', !st.sound);
    document.getElementById('soundOffIcon').classList.toggle('hidden', st.sound);

    // Next Unlock Spotlight
    const rewards = s.rewards || [];
    const nextLocked = rewards.find((r) => !r.unlocked);
    const highestUnlocked = rewards.filter((r) => r.unlocked).slice(-1)[0];
    if (nextLocked) {
      document.getElementById('nextUnlockIcon').textContent = nextLocked.icon;
      document.getElementById('nextUnlockTitle').textContent = 'Next: ' + nextLocked.name;
      document.getElementById('nextUnlockSub').textContent = fmtMoney(nextLocked.amountNeeded) + ' more to unlock!';
      document.getElementById('nextUnlockBar').style.width = nextLocked.progressPct + '%';
    } else if (highestUnlocked) {
      document.getElementById('nextUnlockIcon').textContent = '🏆';
      document.getElementById('nextUnlockTitle').textContent = 'Everything Unlocked!';
      document.getElementById('nextUnlockSub').textContent = 'Full jar complete — ' + fmtMoney(s.totalSaved) + ' saved!';
      document.getElementById('nextUnlockBar').style.width = '100%';
    }
  }

  // Live Ribbon above the 365 board
  function renderRibbon() {
    const wrap = document.getElementById('ribbonChips');
    const rewards = (summary && summary.rewards) || [];
    const unlocked = rewards.filter((r) => r.unlocked);
    const nextLocked = rewards.find((r) => !r.unlocked);

    let html = '';
    if (unlocked.length === 0) {
      html += '<span class="buy-chip next">Drop Day #10+ to unlock <strong>🍿 Kurkure Pack</strong>!</span>';
      html += '<span class="buy-chip next"><strong>🍫 Dairy Milk</strong> at ₹20</span>';
      html += '<span class="buy-chip next"><strong>☕ Chai &amp; Maggi</strong> at ₹40</span>';
    } else {
      // Show first 3 everyday snacks + highest big item unlocked
      const showcase = [];
      for (const r of unlocked.slice(0, 3)) showcase.push(r);
      const top = unlocked[unlocked.length - 1];
      if (top && !showcase.some((x) => x.id === top.id)) showcase.push(top);
      html += showcase.map((r) =>
        '<span class="buy-chip"><span>' + esc(r.icon) + '</span><span class="qty tabular">' + r.quantity + '×</span><span>' + esc(r.name) + '</span></span>'
      ).join('');
      if (nextLocked) {
        html += '<span class="buy-chip next">' + esc(nextLocked.icon) + ' Next: ' + esc(nextLocked.name) + ' (' + fmtMoney(nextLocked.amountNeeded) + ' left)</span>';
      }
    }
    wrap.innerHTML = html;
  }

  // Render 1–365 Coin Grid
  function renderGrid() {
    const container = document.getElementById('gridContainer');
    const empty = document.getElementById('emptyGridState');
    let minN = 1, maxN = 365;
    if (rangeFilter !== 'all') {
      const p = rangeFilter.split('-');
      minN = Number(p[0]); maxN = Number(p[1]);
    }
    const entries = data.entries || {};
    const cur = data.settings.currency || '₹';

    let html = '';
    let shown = 0;
    for (let i = 1; i <= TOTAL_BOXES; i++) {
      if (i < minN || i > maxN) continue;
      const entry = entries[String(i)];
      const isCut = !!entry;
      if (statusFilter === 'left' && isCut) continue;
      if (statusFilter === 'cut' && !isCut) continue;
      shown++;

      const tier = i <= 100 ? 't1' : i <= 200 ? 't2' : i <= 300 ? 't3' : 't4';
      const cls = ['tile', tier];
      if (isCut) cls.push('cut');
      if (justCutBox === i) cls.push('just-cut');
      if (pickedBox === i || jumpHighlight === i) cls.push('picked');

      const slash = '<svg class="cut-slash" viewBox="0 0 60 60" preserveAspectRatio="none" aria-hidden="true">' +
        '<line class="slash-line" x1="8" y1="52" x2="52" y2="8" stroke="var(--coral)" stroke-width="3.6" stroke-linecap="round"/></svg>';
      const tip = isCut
        ? 'Day #' + i + ' cut • ' + fmtMoney(i) + ' in jar' + (entry.note ? ' — ' + entry.note : '') + ' (click to edit/uncut)'
        : 'Click to cut Day #' + i + ' & drop ' + fmtMoney(i) + ' coin in jar!';

      html += '<button type="button" data-day="' + i + '" class="' + cls.join(' ') + '" aria-label="' + esc(tip) + '" title="' + esc(tip) + '">' +
        slash +
        '<span class="tile-val tabular">' + i + '</span>' +
        '<span class="tile-sub tabular">' + esc(cur + i) + '</span>' +
        '</button>';
    }

    container.innerHTML = html;
    document.getElementById('gridCountHint').textContent = shown + ' days • 1 tap = drop exact ' + cur + ' coin';
    empty.classList.toggle('hidden', shown > 0);
    container.classList.toggle('hidden', shown === 0);
    setTimeout(() => { justCutBox = null; }, 480);
  }

  // Render Live Rewards Tab
  function renderRewards() {
    const s = summary || { totalSaved: 0, rewards: [] };
    const allRewards = s.rewards || [];
    const unlockedCount = allRewards.filter((r) => r.unlocked).length;
    document.getElementById('rewardsHeroTitle').textContent = 'You Can Buy ' + unlockedCount + ' / ' + allRewards.length + ' Items Right Now!';
    document.getElementById('rewardsHeroSub').textContent = 'Current Jar Balance: ' + fmtMoney(s.totalSaved) + ' — every coin you drop updates these live.';

    const filtered = allRewards.filter((r) => {
      if (rewardFilter === 'unlocked') return r.unlocked;
      if (rewardFilter === 'locked') return !r.unlocked;
      return true;
    });

    const grid = document.getElementById('rewardsGrid');
    if (filtered.length === 0) {
      grid.innerHTML = '<div class="card empty-box" style="grid-column:1/-1;">No items in this filter yet — drop a few more coins into your jar!</div>';
      return;
    }

    grid.innerHTML = filtered.map((r) =>
      '<div class="reward-card' + (r.unlocked ? ' unlocked' : '') + '">' +
      (r.unlocked
        ? '<span class="qty-badge tabular">' + r.quantity + '× afford</span>'
        : '<span class="locked-badge tabular">' + r.progressPct + '%</span>') +
      '<div class="reward-top">' +
      '<div class="reward-emoji">' + esc(r.icon) + '</div>' +
      '<div style="min-width:0;">' +
      '<div class="reward-name">' + esc(r.name) + '</div>' +
      '<div class="reward-meta tabular">' + fmtMoney(r.price) + ' • ' + esc(r.category) + '</div>' +
      '</div></div>' +
      '<div class="mini-track"><div class="mini-fill" style="width:' + r.progressPct + '%"></div></div>' +
      '<div class="muted-sm tabular">' + (r.unlocked
        ? '✅ Unlocked! You can buy <strong>' + r.quantity + '× ' + esc(r.name) + '</strong> right now.'
        : '🔒 Need <strong>' + fmtMoney(r.amountNeeded) + '</strong> more (cut Day #' + Math.min(365, Math.max(1, r.amountNeeded)) + '+!)') +
      '</div></div>'
    ).join('');
  }

  // Render Graph & Badges Tab
  function renderJourney() {
    if (!summary) return;
    const cur = data.settings.currency || '₹';
    const points = summary.curve || [];
    const wrap = document.getElementById('trendChartWrap');

    const W = 680, H = 220, padL = 62, padR = 18, padT = 18, padB = 34;
    const innerW = W - padL - padR, innerH = H - padT - padB;
    const maxY = CLASSIC_GOAL;
    const yPos = (v) => padT + innerH - (Math.min(v, maxY) / maxY) * innerH;

    let svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;min-width:340px;height:auto;" role="img" aria-label="Jar growth chart">' +
      '<defs><linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#ffb800" stop-opacity="0.45"/><stop offset="100%" stop-color="#ff4d79" stop-opacity="0.03"/></linearGradient>' +
      '<linearGradient id="lineGrad" x1="0" y1="0" x2="1" y2="0">' +
      '<stop offset="0%" stop-color="#a78bfa"/><stop offset="50%" stop-color="#ff4d79"/><stop offset="100%" stop-color="#ffe066"/></linearGradient></defs>';

    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const val = Math.round(maxY * t);
      const y = yPos(val);
      const lbl = val >= 1000 ? cur + (val / 1000).toFixed(val % 1000 === 0 ? 0 : 1) + 'k' : cur + val;
      svg += '<line x1="' + padL + '" y1="' + y + '" x2="' + (W - padR) + '" y2="' + y + '" stroke="var(--border)" stroke-width="1"/>';
      svg += '<text x="' + (padL - 8) + '" y="' + (y + 4) + '" text-anchor="end" font-size="12" fill="var(--muted)">' + esc(lbl) + '</text>';
    }
    svg += '<line x1="' + padL + '" y1="' + yPos(0) + '" x2="' + (W - padR) + '" y2="' + yPos(CLASSIC_GOAL) + '" stroke="var(--muted)" stroke-width="1.6" stroke-dasharray="5 5" opacity="0.55"/>';

    if (points.length === 0) {
      svg += '<text x="' + (W / 2) + '" y="' + (H / 2) + '" text-anchor="middle" font-size="13" fill="var(--muted)">Cut your first day coin to see your jar climb!</text>';
    } else {
      const plotPts = [{ date: 'Start', cumulativeTotal: 0 }].concat(points);
      const coords = plotPts.map((pt, idx) => [padL + (idx / Math.max(1, plotPts.length - 1)) * innerW, yPos(pt.cumulativeTotal), pt]);
      const pathD = coords.map((p, i) => (i === 0 ? 'M' : 'L') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
      const areaD = pathD + ' L' + coords[coords.length - 1][0].toFixed(1) + ',' + yPos(0).toFixed(1) + ' L' + padL + ',' + yPos(0).toFixed(1) + ' Z';
      svg += '<path d="' + areaD + '" fill="url(#areaGrad)"/>';
      svg += '<path d="' + pathD + '" fill="none" stroke="url(#lineGrad)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>';
      const last = coords[coords.length - 1];
      svg += '<circle cx="' + last[0].toFixed(1) + '" cy="' + last[1].toFixed(1) + '" r="6" fill="#ffe066" stroke="#271333" stroke-width="2"><title>' + esc(fmtDateShort(last[2].date) + ': ' + fmtMoney(last[2].cumulativeTotal)) + '</title></circle>';
      svg += '<text x="' + padL + '" y="' + (H - 8) + '" text-anchor="start" font-size="12" fill="var(--muted)">' + esc(fmtDateShort(points[0].date)) + '</text>';
      if (points.length > 1) svg += '<text x="' + (W - padR) + '" y="' + (H - 8) + '" text-anchor="end" font-size="12" fill="var(--muted)">' + esc(fmtDateShort(points[points.length - 1].date)) + '</text>';
    }
    svg += '</svg>';
    wrap.innerHTML = svg;

    document.getElementById('bandBreakdown').innerHTML = (summary.bands || []).map((b) => {
      const pct = b.total > 0 ? (b.cut / b.total) * 100 : 0;
      return '<div style="display:flex;flex-direction:column;gap:4px;">' +
        '<div class="row-between" style="font-size:12px;"><strong class="tabular">Days #' + b.start + '–' + b.end + '</strong>' +
        '<span class="muted-sm tabular">' + b.cut + '/' + b.total + ' • ' + fmtMoney(b.saved) + '</span></div>' +
        '<div class="track"><div class="fill-band" style="width:' + pct.toFixed(1) + '%"></div></div></div>';
    }).join('');

    document.getElementById('milestonesList').innerHTML = (summary.milestones || []).map((m) =>
      '<div class="badge-item' + (m.unlocked ? ' unlocked' : '') + '">' +
      '<div class="badge-circle">' + (m.unlocked ? '★' : m.progressPct + '%') + '</div>' +
      '<div style="min-width:0;"><div style="font-size:13px;font-weight:800;">' + esc(m.label) + '</div>' +
      '<div class="muted-sm">' + esc(m.description) + '</div></div></div>'
    ).join('');
  }

  // Render Cut Log
  function renderLog() {
    const q = (document.getElementById('historySearch').value || '').trim().toLowerCase();
    const entries = data.entries || {};
    const items = Object.keys(entries)
      .map((k) => Object.assign({ day: Number(k) }, entries[k]))
      .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.updatedAt || 0) - (a.updatedAt || 0))
      .filter((e) => !q || String(e.day).includes(q) || (e.note || '').toLowerCase().includes(q) || (e.date || '').includes(q));
    document.getElementById('historySummary').textContent = items.length + ' coin' + (items.length === 1 ? '' : 's') + ' dropped';
    const list = document.getElementById('historyList');
    if (items.length === 0) {
      list.innerHTML = '<div class="card empty-box">' + (q ? 'Koi match nahi mila.' : 'Jar khali hai! 365 Board par jaake pehla coin drop karo.') + '</div>';
      return;
    }
    list.innerHTML = items.map((e) =>
      '<div class="log-row">' +
      '<div class="log-left"><div class="coin-pill tabular">+' + fmtMoney(e.day) + '</div>' +
      '<div style="min-width:0;"><div style="font-size:14px;font-weight:800;">Day #' + e.day + '</div>' +
      '<div class="muted-sm">' + esc(fmtDateShort(e.date)) + (e.note ? ' • ' + esc(e.note) : '') + '</div></div></div>' +
      '<div class="btn-row">' +
      '<button type="button" data-edit-day="' + e.day + '" class="btn btn-ghost">Note</button>' +
      '<button type="button" data-uncut-day="' + e.day + '" class="btn btn-danger-soft">Uncut</button></div></div>'
    ).join('');
  }

  function renderAll() {
    renderHero();
    renderRibbon();
    if (activeTab === 'board') renderGrid();
    if (activeTab === 'rewards') renderRewards();
    if (activeTab === 'journey') renderJourney();
    if (activeTab === 'log') renderLog();
  }

  // Server Mutations — STRICT: NO custom amount ever sent or accepted!
  async function cutDayOnServer(day, sourceEl, date, note, skipAnim) {
    const prevSummary = summary || computeLocalSummary(data);
    if (!skipAnim) {
      launchCoinToJar(sourceEl, day);
      playCoinSound(false);
    }
    if (localOnlyMode) {
      const key = String(day);
      const prev = data.entries[key] ? Object.assign({}, data.entries[key]) : null;
      data.entries[key] = { amount: day, date: date || todayISO(), note: (note || '').trim().slice(0, 80), updatedAt: Date.now() };
      justCutBox = day; pickedBox = null;
      applyLocalState(false);
      if (!skipAnim) celebrateMilestone(prevSummary, summary);
      showToast(prev ? ('Day #' + day + ' note updated!') : ('Day #' + day + ' cut • +' + fmtMoney(day) + ' dropped in jar!'), prev ? null : async () => {
        await uncutDayOnServer(day, true);
      });
      return;
    }
    try {
      const res = await apiFetch('/api/savings/boxes/' + day, {
        method: 'PUT',
        body: JSON.stringify({ date: date || todayISO(), note: note || '' })
      });
      justCutBox = day;
      pickedBox = null;
      applyServerState(res);
      if (!skipAnim) celebrateMilestone(prevSummary, res.summary);
      if (!res.previous) {
        showToast('Day #' + day + ' cut • +' + fmtMoney(day) + ' dropped in jar!', async () => {
          await uncutDayOnServer(day, true);
        });
      } else {
        showToast('Day #' + day + ' note updated!');
      }
    } catch (err) {
      setSync(false, 'Error');
      showError(err.message);
    }
  }

  async function uncutDayOnServer(day, silent) {
    if (localOnlyMode) {
      const key = String(day);
      const prev = data.entries[key] ? Object.assign({}, data.entries[key]) : null;
      delete data.entries[key];
      applyLocalState(false);
      playCoinSound(true);
      triggerJarReaction(day, true);
      if (!silent && prev) {
        showToast('Day #' + day + ' restored (−' + fmtMoney(day) + ')', async () => {
          await cutDayOnServer(day, null, prev.date, prev.note, false);
        });
      }
      return;
    }
    try {
      const res = await apiFetch('/api/savings/boxes/' + day, { method: 'DELETE' });
      applyServerState(res);
      playCoinSound(true);
      triggerJarReaction(day, true);
      if (!silent && res.previous) {
        const prev = res.previous;
        showToast('Day #' + day + ' restored (−' + fmtMoney(day) + ')', async () => {
          await cutDayOnServer(day, null, prev.date, prev.note, false);
        });
      }
    } catch (err) {
      setSync(false, 'Error');
      showError(err.message);
    }
  }

  async function saveSettingsPatch(patch, toastMsg) {
    if (localOnlyMode) {
      data.settings = Object.assign({}, data.settings, patch, { goal: CLASSIC_GOAL });
      applyLocalState(false);
      if (toastMsg) showToast(toastMsg);
      return;
    }
    try {
      const merged = Object.assign({}, data.settings, patch);
      const res = await apiFetch('/api/savings/settings', {
        method: 'PUT',
        body: JSON.stringify(merged)
      });
      applyServerState(res);
      if (toastMsg) showToast(toastMsg);
    } catch (err) {
      showError(err.message);
    }
  }

  // Day Detail Modal (for already-cut days — edit date/note or uncut; NO amount input!)
  function openDayModal(day) {
    modalDay = day;
    const entry = (data.entries || {})[String(day)];
    if (!entry) return;
    document.getElementById('dayModalTitle').textContent = 'Day #' + day;
    document.getElementById('dayModalCoin').textContent = fmtMoney(day);
    document.getElementById('dayModalSummary').textContent = 'Exact ' + fmtMoney(day) + ' added to jar';
    document.getElementById('dayModalMeta').textContent = 'Cut on ' + fmtDateShort(entry.date);
    document.getElementById('dayDateInput').value = entry.date || todayISO();
    document.getElementById('dayNoteInput').value = entry.note || '';
    document.getElementById('dayModal').classList.remove('hidden');
  }
  function closeDayModal() {
    document.getElementById('dayModal').classList.add('hidden');
    modalDay = null;
  }

  // Settings modal
  function openSettingsModal() {
    document.getElementById('settingTitle').value = data.settings.title || 'CoinJar 365';
    document.getElementById('settingCurrency').value = data.settings.currency || '₹';
    document.getElementById('settingStartDate').value = data.settings.startDate || todayISO();
    document.getElementById('jarIdDisplay').value = jarId;
    document.getElementById('switchJarInput').value = '';
    updateExportLinks();
    document.getElementById('resetStep1').classList.remove('hidden');
    document.getElementById('resetStep2').classList.add('hidden');
    document.getElementById('settingsModal').classList.remove('hidden');
  }
  function closeSettingsModal() { document.getElementById('settingsModal').classList.add('hidden'); }

  // Grid click — ONE TAP cuts day immediately and launches flying coin!
  document.getElementById('gridContainer').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-day]');
    if (!btn) return;
    const day = Number(btn.getAttribute('data-day'));
    if (data.entries && data.entries[String(day)]) {
      openDayModal(day);
    } else {
      cutDayOnServer(day, btn, todayISO(), '', false);
    }
  });

  // Lucky Day Slot Spinner!
  document.getElementById('spinBtn').addEventListener('click', async () => {
    if (isSpinning) return;
    isSpinning = true;
    const btnText = document.getElementById('spinBtnText');
    const resRow = document.getElementById('spinResultRow');
    resRow.classList.add('hidden');

    let minN = 1, maxN = 365;
    if (rangeFilter !== 'all') { const p = rangeFilter.split('-'); minN = Number(p[0]); maxN = Number(p[1]); }

    let winner;
    if (localOnlyMode) {
      const candidates = [];
      for (let i = minN; i <= maxN; i++) if (!data.entries[String(i)]) candidates.push(i);
      if (candidates.length === 0) {
        isSpinning = false;
        showToast('Saare days is range mein already cut ho chuke hain!');
        return;
      }
      winner = candidates[Math.floor(Math.random() * candidates.length)];
    } else {
      try {
        const res = await apiFetch('/api/savings/boxes/random?min=' + minN + '&max=' + maxN, { method: 'POST' });
        winner = res.day;
      } catch (err) {
        isSpinning = false;
        showToast(err.message);
        return;
      }
    }

    // Play snappy slot reel animation
    let ticks = 0;
    const spinTimer = setInterval(() => {
      const fake = Math.floor(Math.random() * (maxN - minN + 1)) + minN;
      btnText.textContent = 'Spinning… #' + fake;
      ticks++;
      if (ticks >= 12) {
        clearInterval(spinTimer);
        isSpinning = false;
        spunWinner = winner;
        btnText.textContent = '🎲 Spin Again';
        document.getElementById('spinWinnerLabel').textContent = 'Day #' + winner + ' (' + fmtMoney(winner) + ')';
        document.getElementById('spinDropBtn').textContent = 'Drop ' + fmtMoney(winner) + '!';
        resRow.classList.remove('hidden');

        if (activeTab !== 'board') switchTab('board');
        statusFilter = 'all';
        document.querySelectorAll('[data-filter]').forEach((b) => b.classList.toggle('active', b.getAttribute('data-filter') === 'all'));
        pickedBox = winner;
        renderGrid();
        const el = document.querySelector('[data-day="' + winner + '"]');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 55);
  });

  document.getElementById('spinDropBtn').addEventListener('click', () => {
    if (!spunWinner) return;
    const d = spunWinner;
    spunWinner = null;
    document.getElementById('spinResultRow').classList.add('hidden');
    document.getElementById('spinBtnText').textContent = '🎲 Spin Lucky Day';
    const tileEl = document.querySelector('[data-day="' + d + '"]');
    cutDayOnServer(d, tileEl, todayISO(), 'Lucky spin', false);
  });

  // Tab switcher
  function switchTab(tab) {
    activeTab = tab;
    document.querySelectorAll('[data-tab]').forEach((b) => {
      const on = b.getAttribute('data-tab') === tab;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    ['board', 'rewards', 'journey', 'log'].forEach((id) => {
      document.getElementById('tab-' + id).classList.toggle('hidden', id !== tab);
    });
    renderAll();
  }
  document.querySelectorAll('[data-tab]').forEach((b) => {
    b.addEventListener('click', () => switchTab(b.getAttribute('data-tab')));
  });
  document.getElementById('buyRibbon').addEventListener('click', () => switchTab('rewards'));
  document.getElementById('buyRibbon').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); switchTab('rewards'); }
  });

  // Filters
  document.querySelectorAll('[data-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      statusFilter = btn.getAttribute('data-filter');
      document.querySelectorAll('[data-filter]').forEach((b) => b.classList.toggle('active', b === btn));
      renderGrid();
    });
  });
  document.getElementById('rangeFilter').addEventListener('change', (e) => { rangeFilter = e.target.value; renderGrid(); });
  document.getElementById('moreFiltersBtn').addEventListener('click', () => {
    document.getElementById('secondaryControls').classList.toggle('mobile-collapsed');
  });
  document.getElementById('jumpInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const val = Number(e.target.value);
      if (val >= 1 && val <= 365) {
        statusFilter = 'all'; rangeFilter = 'all';
        document.getElementById('rangeFilter').value = 'all';
        document.querySelectorAll('[data-filter]').forEach((b) => b.classList.toggle('active', b.getAttribute('data-filter') === 'all'));
        jumpHighlight = val; renderGrid();
        const el = document.querySelector('[data-day="' + val + '"]');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTimeout(() => { jumpHighlight = null; renderGrid(); }, 1800);
      }
    }
  });
  document.getElementById('clearFiltersBtn').addEventListener('click', () => {
    statusFilter = 'all'; rangeFilter = 'all';
    document.getElementById('rangeFilter').value = 'all';
    document.querySelectorAll('[data-filter]').forEach((b) => b.classList.toggle('active', b.getAttribute('data-filter') === 'all'));
    renderGrid();
  });

  document.querySelectorAll('[data-reward-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      rewardFilter = btn.getAttribute('data-reward-filter');
      document.querySelectorAll('[data-reward-filter]').forEach((b) => b.classList.toggle('active', b === btn));
      renderRewards();
    });
  });

  // Sound toggle
  document.getElementById('soundToggleBtn').addEventListener('click', () => {
    saveSettingsPatch({ sound: !data.settings.sound });
  });

  // Day modal handlers
  document.getElementById('dayNoteForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!modalDay) return;
    const d = modalDay;
    const dt = document.getElementById('dayDateInput').value || todayISO();
    const note = document.getElementById('dayNoteInput').value || '';
    closeDayModal();
    await cutDayOnServer(d, null, dt, note, true);
  });
  document.getElementById('dayUncutBtn').addEventListener('click', async () => {
    if (!modalDay) return;
    const d = modalDay;
    closeDayModal();
    await uncutDayOnServer(d, false);
  });
  document.getElementById('closeDayModalBtn').addEventListener('click', closeDayModal);
  document.getElementById('cancelDayModalBtn').addEventListener('click', closeDayModal);
  document.getElementById('dayModal').addEventListener('click', (e) => { if (e.target.id === 'dayModal') closeDayModal(); });

  // Log tab handlers
  document.getElementById('historySearch').addEventListener('input', renderLog);
  document.getElementById('historyList').addEventListener('click', async (e) => {
    const eb = e.target.closest('[data-edit-day]');
    if (eb) { openDayModal(Number(eb.getAttribute('data-edit-day'))); return; }
    const ub = e.target.closest('[data-uncut-day]');
    if (ub) await uncutDayOnServer(Number(ub.getAttribute('data-uncut-day')), false);
  });

  // Settings modal handlers
  document.getElementById('openSettingsBtn').addEventListener('click', openSettingsModal);
  document.getElementById('closeSettingsBtn').addEventListener('click', closeSettingsModal);
  document.getElementById('settingsModal').addEventListener('click', (e) => { if (e.target.id === 'settingsModal') closeSettingsModal(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeDayModal(); closeSettingsModal(); }
  });

  document.getElementById('saveSettingsBtn').addEventListener('click', () => {
    saveSettingsPatch({
      title: (document.getElementById('settingTitle').value || '').trim() || 'CoinJar 365',
      currency: document.getElementById('settingCurrency').value || '₹',
      startDate: document.getElementById('settingStartDate').value || todayISO()
    }, 'Settings saved!');
    closeSettingsModal();
  });

  document.getElementById('importJsonInput').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const res = await apiFetch('/api/savings/import', { method: 'POST', body: JSON.stringify(parsed) });
        applyServerState(res);
        closeSettingsModal();
        showToast('Backup restored (' + res.summary.cutCount + ' coins)!');
      } catch (err) {
        showToast('Import failed: ' + err.message);
      }
      e.target.value = '';
    };
    reader.readAsText(file);
  });

  document.getElementById('printChartBtn').addEventListener('click', () => {
    closeSettingsModal();
    switchTab('board');
    setTimeout(() => window.print(), 140);
  });

  document.getElementById('resetInitBtn').addEventListener('click', () => {
    document.getElementById('resetStep1').classList.add('hidden');
    document.getElementById('resetStep2').classList.remove('hidden');
  });
  document.getElementById('resetCancelBtn').addEventListener('click', () => {
    document.getElementById('resetStep2').classList.add('hidden');
    document.getElementById('resetStep1').classList.remove('hidden');
  });
  document.getElementById('copyJarIdBtn').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(jarId);
      showToast('Private Jar Sync Code copied!');
    } catch (e) {
      const el = document.getElementById('jarIdDisplay');
      el.select();
      document.execCommand('copy');
      showToast('Private Jar Sync Code copied!');
    }
  });

  document.getElementById('switchJarBtn').addEventListener('click', async () => {
    const candidate = (document.getElementById('switchJarInput').value || '').trim();
    if (!isValidJarId(candidate)) {
      showToast('Enter a valid Jar Sync Code (12–64 letters, numbers, _ or -).');
      return;
    }
    jarId = candidate;
    try { localStorage.setItem(JAR_ID_KEY, jarId); } catch (e) {}
    closeSettingsModal();
    await loadInitial();
    showToast('Switched to Jar ' + jarId.slice(0, 10) + '…');
  });

  document.getElementById('resetConfirmBtn').addEventListener('click', async () => {
    const backup = JSON.parse(JSON.stringify(data));
    if (localOnlyMode) {
      data.entries = {};
      clearLocalMirror();
      closeSettingsModal();
      applyLocalState(true);
      showToast('Jar emptied! All 365 days restored.', async () => {
        data = backup;
        applyLocalState(false);
      });
      return;
    }
    try {
      const res = await apiFetch('/api/savings/reset', { method: 'POST' });
      clearLocalMirror();
      closeSettingsModal();
      applyServerState(res, true);
      showToast('Jar emptied! All 365 days restored.', async () => {
        const restored = await apiFetch('/api/savings/import', { method: 'POST', body: JSON.stringify(backup) });
        applyServerState(restored);
      });
    } catch (err) {
      showError(err.message);
    }
  });

  loadInitial();
})();
