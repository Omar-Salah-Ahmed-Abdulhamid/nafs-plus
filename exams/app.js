/* ============================================================
   نافس+ | محرك اللعبة التفاعلية
   ============================================================ */
(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const app = () => document.getElementById("app");

  /* ---------- أدوات ---------- */
  const AR = "٠١٢٣٤٥٦٧٨٩";
  const toAr = (n) => String(n).replace(/\d/g, (d) => AR[+d]);
  const shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem("nafs." + k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem("nafs." + k, JSON.stringify(v)); } catch {} },
  };

  /* ---------- الصوت ---------- */
  let audioCtx = null;
  let muted = store.get("muted", false);
  const ensureCtx = () => {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  };
  const beep = (freq, dur = 0.12, type = "sine", gain = 0.05, when = 0) => {
    if (muted) return;
    const ctx = ensureCtx();
    if (!ctx) return;
    const t0 = ctx.currentTime + when;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t0); o.stop(t0 + dur + 0.02);
  };
  const sfx = {
    ok() { beep(660, .12, "sine", .05); beep(990, .16, "sine", .045, .09); },
    no() { beep(220, .16, "sawtooth", .035); beep(165, .2, "sawtooth", .03, .12); },
    tick() { beep(1200, .05, "square", .012); },
    help() { beep(520, .09, "triangle", .04); beep(780, .12, "triangle", .035, .08); },
    win() { [523, 659, 784, 1047].forEach((f, i) => beep(f, .2, "sine", .05, i * .12)); },
  };

  /* ---------- مؤثرات بصرية ---------- */
  const fxCanvas = document.getElementById("fx");
  const fxc = fxCanvas?.getContext("2d");
  let particles = [];
  const resizeFx = () => {
    if (!fxCanvas) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    fxCanvas.width = innerWidth * dpr;
    fxCanvas.height = innerHeight * dpr;
    fxCanvas.style.width = innerWidth + "px";
    fxCanvas.style.height = innerHeight + "px";
    fxc.setTransform(dpr, 0, 0, dpr, 0, 0);
    seedParticles();
  };
  const seedParticles = () => {
    const n = innerWidth < 640 ? 16 : 30;
    particles = Array.from({ length: n }, () => ({
      x: Math.random() * innerWidth,
      y: Math.random() * innerHeight,
      r: 1 + Math.random() * 2.2,
      vx: (Math.random() - .5) * .18,
      vy: -.12 - Math.random() * .22,
      a: .12 + Math.random() * .28,
      hue: Math.random() > .5 ? 150 : 42,
    }));
  };
  const fxLoop = () => {
    if (!fxc) return;
    fxc.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of particles) {
      p.x += p.vx; p.y += p.vy;
      if (p.y < -10) { p.y = innerHeight + 10; p.x = Math.random() * innerWidth; }
      if (p.x < -10) p.x = innerWidth + 10;
      if (p.x > innerWidth + 10) p.x = -10;
      fxc.beginPath();
      fxc.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      fxc.fillStyle = `hsla(${p.hue}, 55%, 42%, ${p.a})`;
      fxc.fill();
    }
    requestAnimationFrame(fxLoop);
  };

  /* ---------- الكونفيتي ---------- */
  const confCanvas = document.getElementById("confetti");
  const cfc = confCanvas?.getContext("2d");
  let confs = [];
  const resizeConf = () => {
    if (!confCanvas) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    confCanvas.width = innerWidth * dpr;
    confCanvas.height = innerHeight * dpr;
    confCanvas.style.width = innerWidth + "px";
    confCanvas.style.height = innerHeight + "px";
    cfc.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  const burst = (x, y, count = 46, power = 9) => {
    if (!cfc) return;
    const colors = ["#006C35", "#12795A", "#7ED9A8", "#C09A3E", "#E4C983", "#F3E5C2"];
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = Math.random() * power + 2;
      confs.push({
        x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 3,
        w: 4 + Math.random() * 6, h: 3 + Math.random() * 5,
        rot: Math.random() * Math.PI, vr: (Math.random() - .5) * .3,
        c: colors[(Math.random() * colors.length) | 0], life: 1,
      });
    }
    if (!confLooping) { confLooping = true; requestAnimationFrame(confFrame); }
  };
  let confLooping = false;
  const confFrame = () => {
    if (!cfc) { confLooping = false; return; }
    cfc.clearRect(0, 0, innerWidth, innerHeight);
    confs = confs.filter((p) => p.life > 0 && p.y < innerHeight + 40);
    for (const p of confs) {
      p.vy += .22; p.vx *= .995; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life -= .006;
      cfc.save();
      cfc.translate(p.x, p.y);
      cfc.rotate(p.rot);
      cfc.globalAlpha = Math.max(0, p.life);
      cfc.fillStyle = p.c;
      cfc.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      cfc.restore();
    }
    if (confs.length) requestAnimationFrame(confFrame);
    else { confLooping = false; cfc.clearRect(0, 0, innerWidth, innerHeight); }
  };

  /* ---------- QR ---------- */
  const qrSvg = (text, opts = {}) => {
    try {
      if (typeof qrcode !== "function") return "";
      const qr = qrcode(0, "M");
      qr.addData(text);
      qr.make();
      return qr.createSvgTag({ cellSize: opts.cellSize || 3, margin: 0, scalable: true });
    } catch (e) { return ""; }
  };
  const lessonUrl = (id) => location.origin + location.pathname + "#/play/" + id;
  const baseUrl = () => location.origin + location.pathname;

  /* ---------- الحالة ---------- */
  const state = {
    view: "home",
    lesson: null,
    queue: [],
    idx: 0,
    score: 0,
    streak: 0,
    best: 0,
    correct: 0,
    answered: false,
    picked: -1,
    t: 30,
    timer: null,
    helps: { fifty: true, time: true },
  };

  const lessonById = (id) => LESSONS.find((l) => l.id === id);
  const codeHtml = (c) => `<bdi>${c}</bdi>`;

  /* ---------- تثبيت ترتيب الاختيارات (حتى لا تكون الإجابة دائمًا أولًا) ---------- */
  const mulberry32 = (seed) => () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const hashStr = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

  LESSONS.forEach((l) => {
    const rnd = mulberry32(hashStr(l.id));
    l.questions.forEach((q, qi) => {
      const order = [0, 1, 2, 3];
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      const oldA = q.a;
      q.o = order.map((i) => q.o[i]);
      q.a = order.indexOf(oldA);
    });
  });

  /* ---------- شاشة البداية ---------- */
  function viewHome() {
    state.view = "home";
    stopTimer();
    const totalQ = LESSONS.reduce((s, l) => s + l.questions.length, 0);
    const bestAll = LESSONS.reduce((s, l) => s + (store.get("best." + l.id, 0) || 0), 0);
    app().innerHTML = `
      <div class="hero">
        <span class="kicker"><i class="dot"></i> بنك أسئلة تفاعلي • مدارس الريان الأهلية العالمية</span>
        <h1>تحدّي نافس+ للرياضيات</h1>
        <p>اسحب جوّالك على رمز أي درس، والعب ١٠ أسئلة بزمن محدّد، واجمع النقاط والنجوم. كل إجابة فيها شرح قصير يثبّت الفكرة.</p>
        <div class="stats">
          <span class="stat"><b>${toAr(LESSONS.length)}</b> دروس</span>
          <span class="stat"><b>${toAr(totalQ)}</b> سؤالًا</span>
          <span class="stat"><b>${toAr(30)}</b> ثانية للسؤال</span>
          <span class="stat"><b>${toAr(bestAll)}</b> أفضل نقاطك</span>
        </div>
      </div>

      <div class="section-head">
        <h2>اختر الدرس</h2>
        <span>الأسئلة من خطة الدرس المعتمدة — إعداد أ. صلاح أحمد</span>
      </div>

      <div class="grid">
        ${LESSONS.map((l) => cardHtml(l)).join("")}
      </div>
    `;
    paintQrs();
  }

  function cardHtml(l) {
    const best = store.get("best." + l.id, 0);
    return `
      <article class="card theme-${l.theme}">
        <div class="card-top">
          <div class="badge" aria-hidden="true">${l.icon}</div>
          <div>
            <div class="card-code">${codeHtml(l.code)}</div>
            <div class="card-meta">${l.grade} • ${l.chapter}</div>
          </div>
        </div>
        <h3>${l.title}</h3>
        <div class="sub">${l.subtitle}</div>

        <div class="qr-row">
          <div class="qr-box" data-qr="${l.id}" role="img" aria-label="رمز الاستجابة السريعة للدرس ${l.title}"></div>
          <div class="qr-hint">
            <b>امسح الرمز</b>
            افتح الدرس واللعبة على الجوال مباشرة${best ? ` • أفضل نتيجة: ${toAr(best)}` : ""}
          </div>
        </div>

        <div class="card-actions">
          <button class="btn btn-primary" data-action="play" data-id="${l.id}">▶ ابدأ التحدي</button>
          <button class="btn btn-ghost" data-action="print" data-id="${l.id}">🖨 ورقة الأسئلة</button>
        </div>
      </article>`;
  }

  function paintQrs() {
    document.querySelectorAll("[data-qr]").forEach((box) => {
      const svg = qrSvg(lessonUrl(box.dataset.qr), { cellSize: 3 });
      box.innerHTML = svg || '<span class="hint-small">QR</span>';
    });
  }

  /* ---------- بدء اللعبة ---------- */
  function startGame(id) {
    const lesson = lessonById(id);
    if (!lesson) return viewHome();
    state.lesson = lesson;
    state.queue = shuffle(lesson.questions).slice(0, 10);
    state.idx = 0;
    state.score = 0;
    state.streak = 0;
    state.correct = 0;
    state.helps = { fifty: true, time: true };
    state.view = "play";
    history.replaceState(null, "", "#/play/" + id);
    renderQuestion();
  }

  function renderQuestion() {
    const l = state.lesson;
    const q = state.queue[state.idx];
    state.answered = false;
    state.picked = -1;
    state.t = 30;
    app().innerHTML = `
      <div class="stage">
        <div class="hud">
          <span class="hud-chip">${codeHtml(l.code)} • ${l.grade}</span>
          <span class="hud-chip score">النقاط <b id="scoreVal">${toAr(state.score)}</b></span>
          <span class="hud-chip streak" id="streakChip" style="${state.streak ? "" : "display:none"}">🔥 <b>${toAr(state.streak)}</b> متتالية</span>
          <span class="hud-spacer"></span>
          <div class="ring" id="ring" style="--p:1"><span id="tval">${toAr(30)}</span></div>
        </div>

        <div class="progress-dots" id="dots">
          ${state.queue.map((_, i) => `<span class="pdot ${i < state.idx ? "ok" : i === state.idx ? "now" : ""}"><i></i></span>`).join("")}
        </div>

        <div class="qbox">
          <span class="qtag">سؤال ${toAr(state.idx + 1)} من ${toAr(state.queue.length)}</span>
          <h2 class="qtext">${q.q}</h2>
          <div class="opts" id="opts">
            ${q.o.map((opt, i) => `
              <button class="opt" data-action="pick" data-i="${i}">
                <span class="k">${"أبجد"[i]}</span><span>${opt}</span>
              </button>`).join("")}
          </div>
          <div class="feedback" id="fb"></div>
        </div>

        <div class="footer-bar">
          <button class="btn help" data-action="fifty" ${state.helps.fifty ? "" : "disabled"}>✂️ حذف إجابتين</button>
          <button class="btn help" data-action="time" ${state.helps.time ? "" : "disabled"}>⏱ +١٥ ثانية</button>
          <span class="spacer"></span>
          <span class="hint-small">اختصارات: ١-٤ للاختيار</span>
          <button class="btn btn-ghost" data-action="home">خروج</button>
        </div>
      </div>
    `;
    startTimer();
  }

  /* ---------- المؤقت ---------- */
  function startTimer() {
    stopTimer();
    const ring = $("#ring");
    const tval = $("#tval");
    const tick = () => {
      state.t -= 0.1;
      const p = clamp(state.t / 30, 0, 1);
      if (ring) {
        ring.style.setProperty("--p", p.toFixed(3));
        ring.classList.toggle("low", p < .34);
      }
      if (tval) tval.textContent = toAr(Math.max(0, Math.ceil(state.t)));
      if (state.t <= 3.05 && state.t > 0 && Math.abs(state.t % 1) < .06) sfx.tick();
      if (state.t <= 0) { stopTimer(); timeUp(); }
    };
    state.timer = setInterval(tick, 100);
  }
  function stopTimer() {
    if (state.timer) { clearInterval(state.timer); state.timer = null; }
  }

  function timeUp() {
    if (state.answered) return;
    answer(-1, true);
  }

  /* ---------- الإجابة ---------- */
  function answer(i, byTimeout = false) {
    if (state.answered) return;
    state.answered = true;
    state.picked = i;
    stopTimer();

    const q = state.queue[state.idx];
    const ok = i === q.a;
    const opts = [...document.querySelectorAll("#opts .opt")];
    opts.forEach((el, k) => {
      el.disabled = true;
      if (k === q.a) el.classList.add("correct");
      if (k === i && !ok) el.classList.add("wrong");
      if (k !== q.a && k !== i) el.classList.add("dim");
    });

    const dot = document.querySelectorAll("#dots .pdot")[state.idx];
    if (dot) { dot.classList.remove("now"); dot.classList.add(ok ? "ok" : "bad"); }

    if (ok) {
      const timeBonus = Math.round(clamp(state.t, 0, 30) * 2);
      const streakBonus = Math.min(state.streak * 10, 50);
      state.score += 100 + timeBonus + streakBonus;
      state.streak += 1;
      state.correct += 1;
      sfx.ok();
      const r = opts[q.a]?.getBoundingClientRect();
      if (r) burst(r.left + r.width / 2, r.top + r.height / 2, 30, 8);
      popScore();
    } else {
      state.streak = 0;
      sfx.no();
    }

    const scoreEl = $("#scoreVal");
    if (scoreEl) scoreEl.textContent = toAr(state.score);
    const streakChip = $("#streakChip");
    if (streakChip) {
      streakChip.style.display = state.streak ? "" : "none";
      streakChip.querySelector("b").textContent = toAr(state.streak);
    }

    const fb = $("#fb");
    if (fb) {
      fb.className = "feedback show " + (ok ? "good" : "bad");
      fb.innerHTML = ok
        ? `<b>✅ إجابة صحيحة${state.streak > 1 ? ` • ${toAr(state.streak)} متتالية 🔥` : ""}</b>${q.e}`
        : `<b>${byTimeout ? "⏰ انتهى الوقت" : "❌ إجابة غير صحيحة"}</b>الإجابة الصحيحة: <b style="display:inline">${q.o[q.a]}</b><br>${q.e}`;

      const last = state.idx === state.queue.length - 1;
      const act = document.createElement("div");
      act.className = "fb-actions";
      const btn = document.createElement("button");
      btn.className = "btn btn-primary";
      btn.dataset.action = last ? "finish" : "next";
      btn.textContent = last ? "🎯 اعرض النتيجة" : "السؤال التالي ←";
      act.appendChild(btn);
      fb.appendChild(act);
      btn.focus({ preventScroll: true });
      fb.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }

  function popScore() {
    const el = $("#scoreVal");
    if (!el) return;
    el.animate(
      [{ transform: "scale(1)" }, { transform: "scale(1.35)", color: "#0B7A45" }, { transform: "scale(1)" }],
      { duration: 420, easing: "cubic-bezier(.2,.9,.3,1)" }
    );
  }

  function nextQ() {
    state.idx += 1;
    if (state.idx >= state.queue.length) return finish();
    renderQuestion();
  }

  /* ---------- النهاية ---------- */
  function finish() {
    stopTimer();
    const l = state.lesson;
    const total = state.queue.length;
    const acc = Math.round((state.correct / total) * 100);
    const stars = acc >= 90 ? 3 : acc >= 70 ? 2 : 1;
    const prevBest = store.get("best." + l.id, 0);
    const isRecord = state.score > prevBest;
    if (isRecord) store.set("best." + l.id, state.score);

    const msg = acc >= 90
      ? "مستوى احترافي! أتقنت الدرس وأسرعت في الحل."
      : acc >= 70
        ? "نتيجة قوية! راجع الأسئلة التي أخطأت فيها ثم أعد المحاولة."
        : "بداية جيدة — اقرأ الشرح أسفل كل سؤال، ثم أعد التحدي وستتحسن بسرعة.";

    state.view = "result";
    app().innerHTML = `
      <div class="stage">
        <div class="result">
          <div class="medal">${stars === 3 ? "🏆" : stars === 2 ? "🥇" : "🎖️"}</div>
          <h2>${acc >= 70 ? "أحسنت!" : "واصل التقدّم!"} ${l.title}</h2>
          <div class="big">${toAr(state.score)} <small>نقطة</small></div>
          <div class="stars">
            ${[1, 2, 3].map((s) => `<span class="${s <= stars ? "on" : ""}">★</span>`).join("")}
          </div>
          <p>${msg}</p>
          <p style="font-size:13px">
            إجابات صحيحة: <b>${toAr(state.correct)}</b> من <b>${toAr(total)}</b>
            • الدقة <b>${toAr(acc)}٪</b>
            ${isRecord ? ' • <b style="color:#0B7A45">رقم قياسي جديد 🎉</b>' : ` • أفضل نتيجة: ${toAr(Math.max(prevBest, state.score))}`}
          </p>
          <div class="result-actions">
            <button class="btn btn-primary" data-action="replay" data-id="${l.id}">↻ العب مرة أخرى</button>
            <button class="btn btn-ghost" data-action="home">كل الدروس</button>
            <button class="btn btn-ghost" data-action="print" data-id="${l.id}">🖨 ورقة الأسئلة</button>
          </div>
        </div>
      </div>`;
    if (acc >= 70) {
      sfx.win();
      burst(innerWidth / 2, innerHeight * 0.35, 90, 12);
      setTimeout(() => burst(innerWidth * 0.25, innerHeight * 0.3, 45, 10), 220);
      setTimeout(() => burst(innerWidth * 0.75, innerHeight * 0.3, 45, 10), 380);
    }
  }

  /* ---------- ورقة الأسئلة ---------- */
  function viewPrint(id) {
    state.view = "print";
    const one = id ? lessonById(id) : null;
    history.replaceState(null, "", "#/print" + (one ? "/" + one.id : ""));
    const list = one ? [one] : LESSONS;
    app().innerHTML = `
      <div class="wrap" style="padding-top:8px">
        <div class="print-only doc-head">
          <div class="school">مدارس الريان الأهلية العالمية — الرياضيات</div>
          <h1>أوراق أسئلة مبادرة نافس+</h1>
          <div class="sub">إعداد: أ. صلاح أحمد عبد الحميد • العام الدراسي ١٤٤٨ هـ • امسح رمز الدرس لفتح اللعبة</div>
        </div>
        <div class="no-print section-head" style="margin-top:8px">
          <h2>أوراق الأسئلة</h2>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn btn-primary" data-action="doPrint">🖨 طباعة / حفظ PDF</button>
            <button class="btn btn-ghost" data-action="qrboard">رموز الدروس</button>
            <button class="btn btn-ghost" data-action="home">رجوع</button>
          </div>
        </div>
        ${list.map((l) => sheetHtml(l)).join("")}
      </div>`;
    paintQrs();
  }

  /* ---------- لوحة رموز الدروس ---------- */
  function viewQrBoard() {
    state.view = "qr";
    history.replaceState(null, "", "#/qr");
    app().innerHTML = `
      <div class="wrap" style="padding-top:8px">
        <div class="print-only doc-head">
          <div class="school">مدارس الريان الأهلية العالمية — الرياضيات</div>
          <h1>لوحة رموز الدروس — مبادرة نافس+</h1>
          <div class="sub">إعداد: أ. صلاح أحمد عبد الحميد • العام الدراسي ١٤٤٨ هـ • امسح أي رمز ليبدأ الطالب التحدّي</div>
        </div>
        <div class="no-print section-head" style="margin-top:8px">
          <h2>لوحة رموز الدروس</h2>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn btn-primary" data-action="doPrint">🖨 طباعة اللوحة</button>
            <button class="btn btn-ghost" data-action="home">رجوع</button>
          </div>
        </div>
        <div class="qrboard">
          ${LESSONS.map((l) => `
            <div class="qrcard">
              <div class="qr-box" data-qr="${l.id}"></div>
              <div class="qrcard-code">${codeHtml(l.code)}</div>
              <div class="qrcard-title">${l.title}</div>
              <div class="qrcard-meta">${l.grade}</div>
            </div>`).join("")}
        </div>
        <p class="no-print hint-small" style="text-align:center;margin-top:18px">
          اطبع اللوحة وعلّقها في الفصل — كل رمز يفتح الدرس ولعبته مباشرة على جوال الطالب.
        </p>
      </div>`;
    paintQrs();
  }

  function sheetHtml(l) {
    const letters = ["أ", "ب", "ج", "د"];
    return `
      <section class="sheet" data-qr-sheet="${l.id}">
        <div class="sheet-head">
          <div class="t">
            <h2>${codeHtml(l.code)} — ${l.title}</h2>
            <div class="m">
              ${l.subtitle}<br>
              ${l.grade} • ${l.chapter} • مدرسة الريان الأهلية العالمية<br>
              إعداد: أ. صلاح أحمد عبد الحميد — ${toAr(l.questions.length)} سؤالًا
            </div>
          </div>
          <div class="qr-box" data-qr="${l.id}" aria-label="QR"></div>
        </div>
        <ol>
          ${l.questions.map((q) => `
            <li>
              ${q.q}
              <div class="choices">${q.o.map((o, i) => `<span>${letters[i]}) ${o}</span>`).join("")}</div>
            </li>`).join("")}
        </ol>
        <div class="key">
          <b>مفتاح الإجابات:</b>
          ${l.questions.map((q, i) => `${toAr(i + 1)}-${letters[q.a]}`).join(" • ")}
        </div>
      </section>`;
  }

  /* ---------- التنقّل ---------- */
  const actions = {
    play: (el) => startGame(el.dataset.id),
    replay: (el) => startGame(el.dataset.id),
    print: (el) => viewPrint(el.dataset.id),
    qrboard: () => viewQrBoard(),
    home: () => { history.replaceState(null, "", location.pathname); viewHome(); },
    next: () => nextQ(),
    finish: () => finish(),
    doPrint: () => window.print(),
    pick: (el) => answer(+el.dataset.i),
    fifty: () => {
      if (!state.helps.fifty || state.answered) return;
      state.helps.fifty = false;
      sfx.help();
      const q = state.queue[state.idx];
      const pool = shuffle([0, 1, 2, 3].filter((i) => i !== q.a)).slice(0, 2);
      document.querySelectorAll("#opts .opt").forEach((o, i) => {
        if (pool.includes(i)) { o.disabled = true; o.classList.add("dim"); }
      });
      document.querySelector('[data-action="fifty"]').disabled = true;
      toast("تم حذف إجابتين — بالتوفيق!");
    },
    time: () => {
      if (!state.helps.time || state.answered) return;
      state.helps.time = false;
      sfx.help();
      state.t = Math.min(45, state.t + 15);
      document.querySelector('[data-action="time"]').disabled = true;
      toast("+١٥ ثانية إضافية ⏱");
    },
  };

  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-action]");
    if (!el) return;
    const fn = actions[el.dataset.action];
    if (fn) { e.preventDefault(); fn(el); }
  });

  document.addEventListener("keydown", (e) => {
    if (state.view !== "play") return;
    const key = e.key;
    if (/^[1-4]$/.test(key) && !state.answered) {
      const q = state.queue[state.idx];
      const i = +key - 1;
      if (i < q.o.length) answer(i);
    }
    if ((key === "Enter" || key === " ") && state.answered) {
      e.preventDefault();
      state.idx === state.queue.length - 1 ? finish() : nextQ();
    }
  });

  /* ---------- توست ---------- */
  let toastTimer = null;
  function toast(msg) {
    let el = document.querySelector(".toast");
    if (!el) {
      el = document.createElement("div");
      el.className = "toast";
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
  }

  /* ---------- زر الصوت ---------- */
  function mountSound() {
    const btn = document.getElementById("soundBtn");
    if (!btn) return;
    const paint = () => { btn.textContent = muted ? "🔇" : "🔊"; btn.setAttribute("aria-label", muted ? "تشغيل الصوت" : "كتم الصوت"); };
    paint();
    btn.addEventListener("click", () => { muted = !muted; store.set("muted", muted); paint(); if (!muted) sfx.help(); });
  }

  /* ---------- التوجيه ---------- */
  function route() {
    const hash = location.hash.replace(/^#\/?/, "");
    const [view, id] = hash.split("/");
    if (view === "play" && id && lessonById(id)) return startGame(id);
    if (view === "print") return viewPrint(id || "");
    if (view === "qr") return viewQrBoard();
    return viewHome();
  }

  /* ---------- التشغيل ---------- */
  window.addEventListener("resize", () => { resizeFx(); resizeConf(); });
  window.addEventListener("hashchange", route);

  resizeFx(); resizeConf(); if (fxc) requestAnimationFrame(fxLoop);
  mountSound();
  route();
})();
