/* Procrastify — app shell, routing, screens, timers. */
(function (global) {
  'use strict';

  const { $, esc, haptic, toast, openSheet, closeSheet, sheetOpen, openModal, closeModal, modalOpen,
    confetti, ringSVG, animateRing, fmtMMSS, shareCard } = global.UI;
  const St = global.Store;
  const PC = global.PC;

  const state = {
    screen: 'splash',
    tab: 'home',
    ob: { step: 0, tune: false, data: null },
    rescue: { phase: 'pick', reason: null, endsAt: 0, timer: null },
    focus: { duration: 25, taskId: null, quote: '', quoteAt: 0, lastStatus: '' },
    booted: false
  };

  /* ============================ BOOT ============================ */
  function boot() {
    const score = St.focusScore();
    St.patchMeta({ lastSplashScore: score });
    $('#splash-quote').textContent = St.line('splash') || 'Kyun nahi ho rahi padhai?';
    document.addEventListener('click', onClick);
    document.addEventListener('input', onInput);
    document.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(true); });
    global.addEventListener('resize', () => { const c = $('#confetti'); if (c) { c.width = c.clientWidth; c.height = c.clientHeight; } });
    setInterval(tick, 400);
    setTimeout(() => {
      const p = St.S.profile;
      if (p && p.name && p.onboarded_at) goApp('home');
      else startOnboarding(false);
    }, 2500);
    if ('serviceWorker' in navigator) {
      global.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
    }
  }

  function showScreen(id) {
    ['splash', 'onboarding', 'app'].forEach(s => {
      const el = document.getElementById(s);
      el.classList.toggle('active', s === id);
    });
    state.screen = id;
  }

  function goApp(tab) {
    showScreen('app');
    if (!state.lastLevel) state.lastLevel = St.levelFor(St.S.meta.xp || 0).level;
    St.evaluateBadges();
    setTab(tab || state.tab);
  }

  function setTab(tab) {
    state.tab = tab;
    document.querySelectorAll('.nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
    $('#fab-wrap').classList.toggle('hidden', tab !== 'home');
    if (tab !== 'rescue') stopRescueTimer(true);
    render();
    $('#view').scrollTop = 0;
  }

  /* ============================ RENDER ============================ */
  function render() {
    const view = $('#view');
    const exam = St.examInfo();
    $('#frame').classList.toggle('exam-mode', !!(exam && !exam.expired && exam.daysLeft <= 14));
    if (state.tab === 'home') view.innerHTML = renderHome();
    else if (state.tab === 'focus') view.innerHTML = renderFocus();
    else if (state.tab === 'rescue') view.innerHTML = renderRescue();
    else view.innerHTML = renderProfile();
    if (state.tab === 'home') animateRing();
    if (state.tab === 'profile') requestAnimationFrame(() => {
      const bar = document.getElementById('xp-fill');
      if (bar) bar.style.width = bar.dataset.w;
    });
    state.focus.lastStatus = '';
    tick(true);
  }

  /* ---------- HOME ---------- */
  function renderHome() {
    const p = St.S.profile || {};
    const stats = St.todayStats();
    const score = St.focusScore();
    const lvl = St.levelFor(St.S.meta.xp || 0);
    const tasks = St.sortedTasks();
    const bp = St.battlePlan();
    const exam = St.examInfo();
    const cb = St.comebackInfo();
    const contract = St.todayContract();
    const t = St.S.timer;
    const goal = (PC.GOALS.find(g => g.id === p.goal) || {});
    const pressure = (PC.PRESSURES.find(x => x.id === p.pressure_level) || {});
    const toneObj = (PC.TONES.find(x => x.id === p.motivation_tone) || {});
    const empty = St.emptyState();
    const weekReady = isWeeklyReady();

    let html = '<div class="stack">';

    // header
    html += '<div class="dash-head">' +
      '<div><h2 class="h-xl">' + esc(St.greeting()) + '</h2>' +
      '<div class="who">' + esc(p.name || 'Student') + ' · target: <strong>' + esc(p.target_name || 'Not set') + '</strong></div></div>' +
      '<div style="display:flex;flex-direction:column;gap:8px;align-items:flex-end">' +
      '<button class="icon-btn" data-action="tab" data-tab="profile" aria-label="Profile and settings">⚡</button>' +
      '<span class="lvl-tag">Lv ' + lvl.level + ' · ' + esc(lvl.title) + '</span>' +
      '</div></div>';

    if (!St.S.storageAvailable || !St.S.storageAvailable()) {
      html += '<div class="card stripe gold"><div class="kicker">Heads up</div><div class="body" style="margin-top:4px">Storage is blocked in this preview frame, so progress resets on reload. Installed/deployed app saves everything.</div></div>';
    }

    // exam mode banner
    if (exam) {
      if (exam.expired) {
        html += '<div class="card stripe"><div class="row between"><div><div class="kicker">Exam mode</div>' +
          '<div class="h-md" style="margin-top:4px">' + esc(exam.name) + ' is done ✅</div>' +
          '<div class="small">Kaise gaya? Turn it off or set the next one.</div></div>' +
          '<button class="btn sm" data-action="open-exam">Update</button></div></div>';
      } else {
        const roast = (St.pick(PC.COPY.examRoasts) || '').replace('{days}', exam.daysLeft);
        const perDay = exam.subjects && exam.subjects.length ? Math.max(1, Math.ceil(exam.subjects.length / Math.max(1, exam.daysLeft))) : 0;
        html += '<div class="exam-banner"><div class="row between" style="align-items:flex-start">' +
          '<div><div class="kicker" style="color:rgba(255,255,255,.8)">Exam mode · ' + esc(exam.name) + '</div>' +
          '<div class="d" style="margin-top:6px">' + exam.daysLeft + (exam.daysLeft === 1 ? ' day left' : ' days left') + '</div>' +
          '<div style="font-size:13px;font-weight:700;opacity:.92;margin-top:6px">' + esc(roast) + '</div>' +
          (perDay ? '<div style="font-size:12.5px;font-weight:800;margin-top:8px;opacity:.95">Daily target: ' + perDay + ' topic' + (perDay > 1 ? 's' : '') + '/day</div>' : '') +
          '</div><button class="icon-btn" data-action="open-exam" aria-label="Edit exam mode">⚙</button>' +
          '</div></div>';
      }
    }

    // comeback
    if (cb.active) {
      html += '<div class="card stripe purple"><div class="row between"><div><div class="kicker">Comeback score</div>' +
        '<div class="h-md" style="margin-top:4px">' + esc(cb.label) + '</div>' +
        '<div class="small">Wapas aa gaya. That is what matters. 👑</div></div><div style="font-size:28px">👑</div></div></div>';
    }

    // running session banner
    if (t && (t.status === 'running' || t.status === 'paused')) {
      html += '<button class="card stripe gold" data-action="tab" data-tab="focus" style="width:100%;text-align:left">' +
        '<div class="row between"><div><div class="kicker">' + (t.status === 'running' ? 'Session running' : 'Session paused') + '</div>' +
        '<div class="h-md mono-num" style="margin-top:4px" id="home-timer">' + fmtMMSS(remainingMs()) + ' left</div></div>' +
        '<div style="font-size:26px">' + (t.status === 'running' ? '⏱' : '⏸') + '</div></div></button>';
    }

    // weekly report ready
    if (weekReady) {
      html += '<button class="card stripe purple" data-action="open-weekly" style="width:100%;text-align:left">' +
        '<div class="row between"><div><div class="kicker">Weekly report</div><div class="h-md" style="margin-top:4px">Your report card is ready 📊</div>' +
        '<div class="small">Dekh le, dar mat.</div></div><div style="font-size:26px">→</div></div></button>';
    }

    // score ring
    html += '<div class="card raised score-wrap">' + ringSVG(score) +
      '<div class="score-line">' + esc(St.line('scoreLine')) + '</div>' +
      '<div class="small" style="margin-top:4px">' + stats.done + '/' + stats.total + ' missions cleared · ' + (St.S.meta.xp || 0) + ' XP</div></div>';

    // mode card
    html += '<div class="card"><div class="row between">' +
      '<div><div class="kicker">Current mode</div>' +
      '<div class="h-md" style="margin-top:6px">' + esc((goal.emoji || '🎯') + ' ' + (goal.label || 'Fix routine')) + '</div>' +
      '<div class="row" style="margin-top:8px;gap:6px;flex-wrap:wrap">' +
      '<span class="badge ' + (pressure.color || 'grey') + '">' + esc((pressure.emoji || '') + ' ' + (pressure.label || 'Chill')) + '</span>' +
      '<span class="badge purple">' + esc((toneObj.emoji || '') + ' ' + (toneObj.label || 'Strict')) + '</span>' +
      '</div></div>' +
      '<button class="btn sm" data-action="tune">Tune ⚙</button></div></div>';

    // quick banners
    html += '<div class="quick">' +
      '<button class="q1" data-action="tab" data-tab="focus"><div class="e">⏱</div><div class="t">Deep Focus →</div><div class="s">15 / 25 / 45 min</div></button>' +
      '<button class="q2" data-action="tab" data-tab="rescue"><div class="e">🛟</div><div class="t">2-Min Rescue →</div><div class="s">Stuck? Start here</div></button>' +
      '</div>';

    // stat pills
    html += '<div class="stat-pills">' +
      '<div class="stat-pill"><div class="n mono-num">' + stats.pending + '</div><div class="l">Pending</div></div>' +
      '<div class="stat-pill green"><div class="n mono-num">' + stats.doneToday + '</div><div class="l">Done</div></div>' +
      '<div class="stat-pill pink"><div class="n mono-num">' + stats.overdue + '</div><div class="l">Overdue</div></div>' +
      '</div>';

    // accountability contract
    html += '<div class="card stripe purple">' + renderContract(contract, stats) + '</div>';

    // battle plan
    html += '<div class="card"><div class="row between"><div class="kicker">Daily battle plan</div>' +
      '<button class="btn sm ghost" data-action="refresh-bp">Refresh ↻</button></div>';
    if (!bp.length) {
      html += '<div class="body" style="margin-top:10px">No pending missions, so no battle plan. Add one and we will pick your fights.</div>';
    } else {
      const tags = [
        { t: '⚡ Urgent', cls: 'badge pink' },
        { t: '🧠 Important', cls: 'badge purple' },
        { t: '🎯 Quick win', cls: 'badge green' }
      ];
      html += '<div style="margin-top:8px">';
      bp.forEach((task, i) => {
        html += '<div class="bp-item"><span class="' + tags[i].cls + '">' + tags[i].t + '</span>' +
          '<div class="grow"><div class="bp-title">' + esc(task.title) + '</div>' +
          '<div class="small">' + esc(task.category) + ' · ' + St.fmtDate(task.deadline) + '</div></div>' +
          '<button class="mini" data-action="focus-task" data-id="' + task.task_id + '" aria-label="Focus on this mission">⏱</button></div>';
      });
      html += '</div>';
    }
    html += '</div>';

    // mission list
    html += '<div class="sec-head"><div class="kicker">Missions · auto-ranked</div><div class="small">' + tasks.length + ' total</div></div>';
    if (!tasks.length) {
      html += '<div class="card empty"><div class="e">' + empty.emoji + '</div><h3>' + esc(empty.title) + '</h3>' +
        '<p class="body">' + esc(empty.body) + '</p>' +
        '<button class="btn primary" style="margin-top:14px" data-action="open-new-mission">+ Add your first mission</button></div>';
    } else {
      html += '<div class="task-list">' + tasks.map(taskCard).join('') + '</div>';
    }

    html += '</div>';
    return html;
  }

  function renderContract(contract, stats) {
    if (!contract) {
      return '<div class="kicker">Accountability contract</div>' +
        '<div class="h-md" style="margin-top:6px">What will you get done today?</div>' +
        '<div class="small" style="margin-top:2px">Likh de. Phir peeche nahi hat sakta.</div>' +
        '<input class="field" id="contract-input" style="margin-top:10px" maxlength="120" placeholder="e.g. Finish DBMS unit 3 notes">' +
        '<button class="btn primary block" style="margin-top:10px" data-action="save-contract">Lock it in 🤝</button>';
    }
    if (contract.fulfilled) {
      return '<div class="kicker">Contract kept</div>' +
        '<div class="h-md" style="margin-top:6px">You kept your word. 🔥</div>' +
        '<div class="body" style="margin-top:4px">“' + esc(contract.commitment_text) + '”</div>';
    }
    const late = new Date().getHours() >= 21;
    const nudge = late
      ? 'You said you would finish this. Clock is running out — remember this feeling next time you promise.'
      : 'Promise pending. Ab kar ke dikha.';
    return '<div class="kicker">Today\'s contract</div>' +
      '<div class="h-md" style="margin-top:6px">“' + esc(contract.commitment_text) + '”</div>' +
      '<div class="small" style="margin-top:4px">' + esc(nudge) + (stats.doneToday ? ' · ' + stats.doneToday + ' done today' : '') + '</div>' +
      '<div class="row" style="margin-top:10px;gap:8px">' +
      '<button class="btn green sm grow" data-action="fulfil-contract">I kept my word ✅</button>' +
      '<button class="btn ghost sm" data-action="edit-contract">Edit</button></div>';
  }

  function taskCard(task) {
    const u = St.urgency(task);
    const done = task.status === 'completed';
    const dots = [1, 2, 3, 4, 5].map(n => '<i class="' + (n <= task.complexity ? 'on' : '') + '"></i>').join('');
    return '<div class="card stripe task ' + (done ? 'done ' : '') + (u.key === 'overdue' ? 'overdue ' : '') +
      (u.tone === 'gold' || u.tone === 'goldlight' ? 'gold' : (u.tone === 'green' ? 'green' : (u.tone === 'purple' ? 'purple' : ''))) + '">' +
      '<button class="tick" data-action="toggle-task" data-id="' + task.task_id + '" aria-label="' + (done ? 'Mark as pending' : 'Complete mission') + '">✓</button>' +
      '<div class="grow"><div class="t-title">' + esc(task.title) + '</div>' +
      '<div class="t-meta"><span class="badge ' + u.tone + '">' + u.label + '</span>' +
      '<span class="badge grey">' + esc(task.category) + '</span>' +
      '<span class="small">' + St.fmtDate(task.deadline) + '</span>' +
      '<span class="dot-cx" title="Complexity ' + task.complexity + '/5">' + dots + '</span>' +
      (task.sessions ? '<span class="small">· ' + task.sessions + ' session' + (task.sessions > 1 ? 's' : '') + '</span>' : '') +
      '</div></div>' +
      '<div class="task-actions">' +
      (done ? '' : '<button class="mini" data-action="focus-task" data-id="' + task.task_id + '" aria-label="Focus on this mission">⏱</button>') +
      '<button class="mini" data-action="delete-task" data-id="' + task.task_id + '" aria-label="Delete mission">🗑</button>' +
      '</div></div>';
  }

  /* ---------- FOCUS ---------- */
  function renderFocus() {
    const t = St.S.timer;
    const status = t ? t.status : 'idle';
    const linked = state.focus.taskId ? St.S.tasks.find(x => x.task_id === state.focus.taskId) : null;
    const dur = t ? t.duration : state.focus.duration;
    const sessions = St.S.sessions.filter(s => s.completed);
    const todayMins = sessions.filter(s => St.dayKey(s.end_time) === St.dayKey())
      .reduce((n, s) => n + (s.minutes_focused || s.duration_minutes || 0), 0);

    let html = '<div class="stack">';
    html += '<div><div class="kicker">Guilt-trip focus</div><h2 class="h-xl" style="margin-top:4px">Deep Focus</h2>' +
      '<div class="body">' + (status === 'idle' ? 'Start the timer. Stop the excuses.' : (status === 'done' ? 'Session complete. Legend.' : 'Phone door. Eyes here.')) + '</div></div>';

    if (linked) {
      html += '<div class="card stripe"><div class="row between"><div><div class="kicker">Linked mission</div>' +
        '<div class="h-md" style="margin-top:4px">' + esc(linked.title) + '</div></div>' +
        '<button class="btn sm ghost" data-action="unlink-task">Unlink</button></div></div>';
    }

    html += '<div class="timer-wrap">';
    html += '<div class="orb ' + orbClass(status) + '" id="orb"><div><div class="tt mono-num" id="timer-time">' +
      fmtMMSS(t ? remainingMs() : dur * 60000) + '</div><div class="ts" id="timer-sub">' + subText(status, dur) + '</div></div></div>';
    html += '<div class="timer-quote" id="timer-quote">' + esc(status === 'running' ? (state.focus.quote || St.line('timerMotivation')) : '') + '</div>';

    if (status === 'idle' || !t) {
      html += '<div class="seg">' + [15, 25, 45].map(m =>
        '<button class="chip ' + (dur === m ? 'on' : '') + '" data-action="set-duration" data-min="' + m + '">' + m + ' min</button>').join('') + '</div>';
      html += '<button class="btn primary block" data-action="start-timer">START FOCUS →</button>';
    } else if (status === 'running') {
      html += '<div class="row" style="gap:10px;width:100%"><button class="btn ghost grow" data-action="pause-timer">Pause ⏸</button>' +
        '<button class="btn gold grow" data-action="add-five">+5 min</button></div>';
    } else if (status === 'paused') {
      html += '<div class="row" style="gap:10px;width:100%"><button class="btn primary grow" data-action="resume-timer">Resume 💪</button>' +
        '<button class="btn danger" data-action="quit-timer">Give up</button></div>';
    } else if (status === 'done') {
      html += '<div class="row" style="gap:10px;width:100%"><button class="btn green grow" data-action="restart-timer">One more 🔁</button>' +
        '<button class="btn ghost" data-action="tab" data-tab="home">Missions</button></div>';
    }
    html += '</div>';

    // link a mission
    const pending = St.sortedTasks().filter(x => x.status !== 'completed').slice(0, 4);
    if (!linked && pending.length && (status === 'idle' || !t)) {
      html += '<div class="card"><div class="kicker">Focus on a mission</div><div class="stack" style="margin-top:10px;gap:8px">' +
        pending.map(x => '<button class="chip wide" data-action="link-task" data-id="' + x.task_id + '"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(x.title) + '</span></button>').join('') +
        '</div></div>';
    }

    html += '<div class="stat-pills">' +
      '<div class="stat-pill gold"><div class="n mono-num">' + todayMins + '</div><div class="l">Min today</div></div>' +
      '<div class="stat-pill"><div class="n mono-num">' + sessions.length + '</div><div class="l">Sessions</div></div>' +
      '<div class="stat-pill green"><div class="n mono-num">' + St.streak() + '</div><div class="l">Streak 🔥</div></div>' +
      '</div>';
    html += '</div>';
    return html;
  }
  function orbClass(status) {
    if (status === 'running') return remainingMs() <= 60000 ? 'critical' : 'running';
    if (status === 'paused') return 'paused';
    if (status === 'done') return 'done';
    return 'idle';
  }
  function subText(status, dur) {
    if (status === 'running') return remainingMs() <= 60000 ? 'Almost there' : dur + ' min session';
    if (status === 'paused') return 'Paused';
    if (status === 'done') return 'Complete 🔥';
    return 'Ready · ' + dur + ' min';
  }

  /* ---------- RESCUE ---------- */
  function renderRescue() {
    const counts = St.rescueCountsByReason();
    let html = '<div class="stack">';
    if (state.rescue.phase === 'pick') {
      html += '<div><div class="kicker">Procrastination rescue</div><h2 class="h-xl" style="margin-top:4px">Why are you stuck?</h2>' +
        '<div class="body">2 minutes. Ek chhota step. That is the whole deal.</div></div>';
      html += '<div class="stack" style="gap:10px">' + PC.RESCUE_REASONS.map(r =>
        '<button class="card stripe ' + accentClass(r.accent) + ' rescue-card" data-action="pick-reason" data-id="' + r.id + '">' +
        '<div class="re">' + r.emoji + '</div><div class="grow"><div class="rl">' + esc(r.label) + '</div>' +
        '<div class="rr">' + esc(r.roast) + '</div>' +
        '<div class="small" style="margin-top:6px">' + (counts[r.id] || 0) + ' rescue win' + ((counts[r.id] || 0) === 1 ? '' : 's') + '</div></div>' +
        '<div style="font-size:18px;color:var(--ink-3)">→</div></button>').join('') + '</div>';
      html += '<div class="card"><div class="kicker">Total rescue wins</div><div class="h-xl" style="margin-top:4px">' + (St.S.meta.rescueWins || 0) + ' 🛟</div>' +
        '<div class="small">Every rescue = +10 XP and one broken loop.</div></div>';
    } else if (state.rescue.phase === 'running') {
      const r = reasonById(state.rescue.reason);
      html += '<div class="center"><div class="kicker">Rescue in progress</div><h2 class="h-lg" style="margin-top:4px">' + r.emoji + ' ' + esc(r.label) + '</h2></div>';
      html += '<div class="pulse-orb ' + gradClass(r.accent) + '"><div><div class="tt mono-num" id="rescue-time">' + fmtMMSS(Math.max(0, state.rescue.endsAt - Date.now())) + '</div>' +
        '<div style="font-size:11.5px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;opacity:.85">2-min rescue</div></div></div>';
      html += '<div class="card stripe ' + accentClass(r.accent) + '"><div class="kicker">' + esc(r.action) + '</div>' +
        '<div class="h-md" style="margin-top:8px;line-height:1.35">' + esc(r.micro) + '</div>' +
        '<div class="body" style="margin-top:8px">' + esc(r.roast) + '</div></div>';
      html += '<button class="btn green block" data-action="rescue-done">I did the tiny step ✅</button>';
      html += '<button class="btn ghost block" data-action="rescue-cancel">Not now</button>';
    } else {
      const r = reasonById(state.rescue.reason);
      html += '<div class="card raised center" style="padding:26px 18px"><div style="font-size:52px">🔥</div>' +
        '<h2 class="h-lg" style="margin-top:10px">Rescue complete</h2>' +
        '<p class="body">You broke the procrastination loop. ' + esc(r.label) + ' ko haraya. +10 XP.</p>' +
        '<div class="stat-pills" style="margin-top:16px">' +
        '<div class="stat-pill green"><div class="n mono-num">' + (St.S.meta.rescueWins || 0) + '</div><div class="l">Wins</div></div>' +
        '<div class="stat-pill gold"><div class="n mono-num">' + (St.S.meta.xp || 0) + '</div><div class="l">XP</div></div>' +
        '<div class="stat-pill pink"><div class="n mono-num">' + St.streak() + '</div><div class="l">Streak</div></div>' +
        '</div></div>';
      html += '<button class="btn primary block" data-action="rescue-handoff">START REAL FOCUS →</button>';
      html += '<button class="btn ghost block" data-action="rescue-reset">Back to missions</button>';
    }
    html += '</div>';
    return html;
  }
  const reasonById = id => PC.RESCUE_REASONS.find(r => r.id === id) || PC.RESCUE_REASONS[0];
  const accentClass = a => (a === 'gold' ? 'gold' : a === 'green' ? 'green' : a === 'purple' ? 'purple' : '');
  const gradClass = a => (a === 'gold' ? 'g-gold' : a === 'green' ? 'g-green' : a === 'purple' ? 'g-purple' : 'g-pink');

  /* ---------- PROFILE ---------- */
  function renderProfile() {
    const p = St.S.profile || {};
    const meta = St.S.meta;
    const lvl = St.levelFor(meta.xp || 0);
    const stats = St.todayStats();
    const st = St.streak();
    const ms = St.nextMilestone();
    const sessions = St.S.sessions.filter(s => s.completed);
    const earned = new Map(St.S.badges.map(b => [b.badge_id, b]));
    const exam = St.examInfo();
    const goal = (PC.GOALS.find(g => g.id === p.goal) || {});
    const pressure = (PC.PRESSURES.find(x => x.id === p.pressure_level) || {});
    const toneObj = (PC.TONES.find(x => x.id === p.motivation_tone) || {});
    const wr = St.weeklyReport();

    let html = '<div class="stack">';
    html += '<div class="row" style="gap:14px"><div class="avatar">' + esc((p.name || 'S').trim().charAt(0).toUpperCase()) + '</div>' +
      '<div class="grow"><h2 class="h-lg">' + esc(p.name || 'Student') + '</h2>' +
      '<div class="small">Local profile · target: ' + esc(p.target_name || '—') + '</div></div></div>';

    // level / xp
    html += '<div class="card raised"><div class="row between"><div><div class="kicker">Level ' + lvl.level + '</div>' +
      '<div class="h-lg" style="margin-top:4px">' + esc(lvl.title) + '</div></div>' +
      '<div style="text-align:right"><div class="h-md mono-num">' + (meta.xp || 0) + ' XP</div>' +
      '<div class="small">' + (lvl.next ? lvl.toNext + ' XP to ' + esc(lvl.next.title) : 'Max level 👑') + '</div></div></div>' +
      '<div class="xp-bar" style="margin-top:12px"><i id="xp-fill" data-w="' + Math.round(lvl.progress * 100) + '%" style="width:0"></i></div></div>';

    // streak
    html += '<div class="card stripe gold"><div class="row between"><div><div class="kicker">Current streak</div>' +
      '<div class="h-hero" style="margin-top:2px">' + st + ' 🔥</div>' +
      '<div class="small">' + esc(st >= 1 ? St.toneLine('streakAlive') : St.toneLine('streakBreak')) + '</div></div>' +
      (st >= 7 ? '<span class="badge pink">On fire!</span>' : '') + '</div>' +
      '<div style="margin-top:12px"><div class="row between"><span class="small">Next: ' + ms.target + ' days</span><span class="small">' + ms.toGo + ' to go</span></div>' +
      '<div class="progress" style="margin-top:6px"><i style="width:' + Math.round(ms.progress * 100) + '%"></i></div></div></div>';

    // stats row
    html += '<div class="stat-pills">' +
      '<div class="stat-pill green"><div class="n mono-num">' + stats.doneToday + '</div><div class="l">Done</div></div>' +
      '<div class="stat-pill pink"><div class="n mono-num">' + (meta.rescueWins || 0) + '</div><div class="l">Rescues</div></div>' +
      '<div class="stat-pill gold"><div class="n mono-num">' + sessions.length + '</div><div class="l">Sessions</div></div>' +
      '</div>';

    // weekly report card
    html += '<div class="card"><div class="row between"><div class="kicker">This week</div>' +
      '<button class="btn sm ghost" data-action="open-weekly">Full report →</button></div>' +
      '<div class="wk-bars" style="margin-top:14px">' + wr.byDay.map(d => {
        const h = Math.min(100, Math.round((d.total / 60) * 100));
        const label = new Date(d.key + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'narrow' });
        return '<div><div class="bar" style="height:' + Math.max(3, h) + '%"></div><div class="lab">' + esc(label) + '</div></div>';
      }).join('') + '</div>' +
      '<div class="row between" style="margin-top:12px"><span class="small">' + wr.tasksDone + ' tasks · ' + wr.minutes + ' min focus</span>' +
      '<span class="small">' + wr.xp + ' XP</span></div></div>';

    // mode
    html += '<div class="card"><div class="row between"><div><div class="kicker">Current mode</div>' +
      '<div class="h-md" style="margin-top:6px">' + esc((goal.emoji || '🎯') + ' ' + (goal.label || '—')) + '</div>' +
      '<div class="row" style="margin-top:8px;gap:6px;flex-wrap:wrap">' +
      '<span class="badge ' + (pressure.color || 'grey') + '">' + esc(pressure.label || '—') + '</span>' +
      '<span class="badge purple">' + esc(toneObj.label || '—') + '</span></div></div></div>' +
      '<button class="btn block" style="margin-top:12px" data-action="tune">Tune Your Mode →</button></div>';

    // exam mode
    html += '<div class="card stripe"><div class="row between"><div><div class="kicker">Exam mode</div>' +
      '<div class="h-md" style="margin-top:4px">' + (exam ? esc(exam.name) + ' · ' + (exam.expired ? 'finished' : exam.daysLeft + ' days left') : 'Not active') + '</div>' +
      '<div class="small">' + (exam ? 'Dashboard is in high-pressure mode.' : 'Countdown + intense dashboard.') + '</div></div>' +
      '<button class="btn sm primary" data-action="open-exam">' + (exam ? 'Edit' : 'Activate') + '</button></div></div>';

    // badges
    html += '<div class="card"><div class="row between"><div class="kicker">Badges</div>' +
      '<span class="small">' + earned.size + '/' + PC.BADGES.length + '</span></div>' +
      '<div class="badge-grid" style="margin-top:12px">' + PC.BADGES.map(b =>
        '<button class="badge-cell ' + (earned.has(b.id) ? 'earned' : '') + '" data-action="badge-info" data-id="' + b.id + '">' +
        '<div class="bi">' + b.icon + '</div><div class="bn">' + esc(b.name) + '</div></button>').join('') + '</div></div>';

    // heatmap
    const cells = St.heatmap(12);
    const today = St.dayKey();
    html += '<div class="card"><div class="kicker">Activity heatmap · 12 weeks</div>' +
      '<div class="heat" style="margin-top:12px">' + cells.map(c =>
        '<i class="' + heatLevel(c.total) + (c.key === today ? ' today' : '') + '" data-action="day-info" data-key="' + c.key + '" title="' + c.key + '"></i>').join('') + '</div>' +
      '<div class="row between" style="margin-top:10px"><span class="small">Tap a day for details</span>' +
      '<span class="row" style="gap:3px"><i style="width:9px;height:9px;border-radius:2px;background:#EDEBF2;display:block"></i>' +
      '<i style="width:9px;height:9px;border-radius:2px;background:#8CE6B4;display:block"></i>' +
      '<i style="width:9px;height:9px;border-radius:2px;background:#00A845;display:block"></i></span></div></div>';

    // quick actions
    html += '<div class="card"><div class="kicker">Quick actions</div><div class="stack" style="margin-top:12px;gap:8px">' +
      '<button class="btn block" data-action="share-progress">Share progress 📸</button>' +
      '<button class="btn block" data-action="parent-report">Parent-proof report 🧾</button>' +
      '<button class="btn block ghost" data-action="install-help">How to install 📲</button>' +
      '<button class="btn block danger" data-action="reset-data">Reset all data</button></div></div>';

    html += '<div class="center small" style="padding:6px 0 4px">Procrastify v1 · works offline · data stays on your device</div>';
    html += '</div>';
    return html;
  }
  function heatLevel(total) {
    if (total <= 0) return '';
    if (total < 20) return 'l1';
    if (total < 45) return 'l2';
    if (total < 80) return 'l3';
    return 'l4';
  }

  /* ============================ ONBOARDING ============================ */
  const OB_STEPS = 5;
  function startOnboarding(tune) {
    const p = St.S.profile || {};
    state.ob = {
      step: 0, tune: !!tune,
      data: {
        name: p.name || '', goal: p.goal || null, target_name: p.target_name || '',
        pressure_level: p.pressure_level || null, motivation_tone: p.motivation_tone || null
      }
    };
    showScreen('onboarding');
    $('#ob-close').classList.toggle('hidden', !tune);
    renderOb();
  }
  function renderOb() {
    const d = state.ob.data;
    const step = state.ob.step;
    $('#ob-progress').style.width = Math.round(((step + 1) / OB_STEPS) * 100) + '%';
    $('#ob-step-label').textContent = (step + 1) + '/' + OB_STEPS;
    $('#ob-back').classList.toggle('hidden', step === 0);
    const next = $('#ob-next');
    next.textContent = step === OB_STEPS - 1 ? (state.ob.tune ? 'Save changes ✓' : "Let's go 🚀") : 'Continue →';

    let html = '';
    if (step === 0) {
      html = obHead('👋', 'First things first', 'What should we call you?') +
        '<input class="field" id="ob-name" maxlength="24" placeholder="Your name" value="' + esc(d.name) + '" autocomplete="off">' +
        '<div class="err" id="ob-err"></div>' +
        '<div class="card" style="margin-top:6px"><div class="kicker">Privacy</div><div class="body" style="margin-top:4px">No sign-up, no email. Everything stays on this device.</div></div>';
    } else if (step === 1) {
      html = obHead('🎯', 'Step 1', "What's your main mission?") +
        '<div class="chips">' + PC.GOALS.map(g =>
          '<button class="chip wide tall ' + (d.goal === g.id ? 'on' : '') + '" data-action="ob-pick" data-field="goal" data-val="' + g.id + '">' +
          '<span>' + g.emoji + ' ' + esc(g.label) + '</span></button>').join('') + '</div>' +
        '<div class="err" id="ob-err"></div>';
    } else if (step === 2) {
      html = obHead('🏁', 'Step 2', 'Name your target') +
        '<input class="field" id="ob-target" maxlength="28" placeholder="Finals, DBMS, JEE, Coding…" value="' + esc(d.target_name) + '" autocomplete="off">' +
        '<div class="err" id="ob-err"></div>' +
        '<div class="small" style="margin-top:10px">We will keep reminding you about this. Har screen pe.</div>';
    } else if (step === 3) {
      html = obHead('🌡', 'Step 3', 'How much pressure are you feeling?') +
        '<div class="chips">' + PC.PRESSURES.map(x =>
          '<button class="chip wide tall ' + (d.pressure_level === x.id ? 'on' : '') + '" data-action="ob-pick" data-field="pressure_level" data-val="' + x.id + '">' +
          '<span>' + x.emoji + ' ' + esc(x.label) + '</span></button>').join('') + '</div>' +
        '<div class="err" id="ob-err"></div>';
    } else {
      html = obHead('🎤', 'Step 4', 'How should Procrastify talk to you?') +
        '<div class="chips">' + PC.TONES.map(x =>
          '<button class="chip wide tall ' + (d.motivation_tone === x.id ? 'on' : '') + '" data-action="ob-pick" data-field="motivation_tone" data-val="' + x.id + '">' +
          '<span>' + x.emoji + ' ' + esc(x.label) + '</span><span class="c-sub">' + esc(x.desc) + '</span></button>').join('') + '</div>' +
        '<div class="err" id="ob-err"></div>';
    }
    $('#ob-body').innerHTML = html;
  }
  function obHead(emoji, kicker, title) {
    return '<div class="ob-emoji">' + emoji + '</div>' +
      '<div class="kicker" style="margin-top:10px">' + kicker + '</div>' +
      '<h2 class="h-xl" style="margin:6px 0 16px">' + esc(title) + '</h2>';
  }
  function obErr(msg) { const e = document.getElementById('ob-err'); if (e) e.textContent = msg; haptic('error'); }
  function obNext() {
    const d = state.ob.data;
    const step = state.ob.step;
    if (step === 0) {
      const v = (document.getElementById('ob-name').value || '').trim();
      if (v.length < 2) return obErr('Naam toh bata do — at least 2 characters.');
      d.name = v;
    }
    if (step === 1 && !d.goal) return obErr('Pick one mission to continue.');
    if (step === 2) {
      const v = (document.getElementById('ob-target').value || '').trim();
      if (!v) return obErr('Give your target a name (e.g. "Finals").');
      d.target_name = v;
    }
    if (step === 3 && !d.pressure_level) return obErr('Choose your pressure level.');
    if (step === 4 && !d.motivation_tone) return obErr('Pick a tone. Full Roast is the fun one.');
    haptic('medium');
    if (step < OB_STEPS - 1) { state.ob.step++; renderOb(); return; }
    const prev = St.S.profile || {};
    St.S.profile = Object.assign({}, prev, d, {
      onboarded_at: prev.onboarded_at || new Date().toISOString(),
      updated_at: new Date().toISOString()
    });
    const wasTune = state.ob.tune;
    goApp(wasTune ? state.tab : 'home');
    toast(wasTune ? 'Mode updated ⚙' : 'Welcome to Procrastify, ' + esc(d.name) + ' 🔥', 'win');
    if (!wasTune) confetti({ count: 70 });
  }

  /* ============================ FOCUS TIMER ENGINE ============================ */
  function remainingMs() {
    const t = St.S.timer;
    if (!t) return (state.focus.duration || 25) * 60000;
    if (t.status === 'running') return Math.max(0, t.endsAt - Date.now());
    return Math.max(0, t.remainingMs || 0);
  }
  function elapsedSec() {
    const t = St.S.timer;
    if (!t) return 0;
    return Math.max(0, Math.round((t.duration * 60000 - remainingMs()) / 1000));
  }
  function startTimer(duration, taskId) {
    const now = Date.now();
    St.S.timer = {
      status: 'running', duration: duration, startedAt: new Date(now).toISOString(),
      endsAt: now + duration * 60000, remainingMs: duration * 60000, taskId: taskId || null
    };
    state.focus.quote = St.line('timerMotivation');
    state.focus.quoteAt = now;
    haptic('medium');
    render();
  }
  function pauseTimer() {
    const t = St.S.timer;
    if (!t || t.status !== 'running') return;
    St.S.timer = Object.assign({}, t, { status: 'paused', remainingMs: remainingMs() });
    haptic('error');
    render();
  }
  function resumeTimer() {
    const t = St.S.timer;
    if (!t || t.status !== 'paused') return;
    St.S.timer = Object.assign({}, t, { status: 'running', endsAt: Date.now() + (t.remainingMs || 0) });
    state.focus.quote = St.line('timerMotivation');
    haptic('medium');
    render();
  }
  function quitTimer() {
    const t = St.S.timer;
    if (!t) return;
    St.saveSession({ duration: t.duration, completed: false, startedAt: t.startedAt, elapsedSec: elapsedSec(), taskId: t.taskId });
    St.S.timer = null;
    state.focus.duration = t.duration;
    haptic('error');
    toast('Session logged as incomplete. Kal se pakka? 💀');
    render();
  }
  function completeTimer() {
    const t = St.S.timer;
    if (!t) return;
    const session = St.saveSession({ duration: t.duration, completed: true, startedAt: t.startedAt, elapsedSec: t.duration * 60, taskId: t.taskId });
    St.S.timer = Object.assign({}, t, { status: 'done', remainingMs: 0 });
    haptic('success');
    confetti({ count: 120 });
    toast('+' + session.xp_earned + ' XP · ' + St.pick(PC.COPY.sessionDoneCheers), 'xp');
    afterProgress();
    render();
  }
  function addFive() {
    const t = St.S.timer;
    if (!t || t.status !== 'running') return;
    St.S.timer = Object.assign({}, t, { duration: t.duration + 5, endsAt: t.endsAt + 5 * 60000 });
    haptic('light');
    toast('+5 minutes. Respect. 🔥');
    render();
  }

  function tick(force) {
    const t = St.S.timer;
    if (t && t.status === 'running' && remainingMs() <= 0) { completeTimer(); return; }
    // home banner
    const hb = document.getElementById('home-timer');
    if (hb && t) hb.textContent = fmtMMSS(remainingMs()) + ' left';
    if (state.tab === 'focus' && state.screen === 'app') {
      const timeEl = document.getElementById('timer-time');
      const orb = document.getElementById('orb');
      const sub = document.getElementById('timer-sub');
      const q = document.getElementById('timer-quote');
      const status = t ? t.status : 'idle';
      if (timeEl) timeEl.textContent = fmtMMSS(t ? remainingMs() : (state.focus.duration || 25) * 60000);
      if (orb) orb.className = 'orb ' + orbClass(status);
      if (sub) sub.textContent = subText(status, t ? t.duration : state.focus.duration);
      if (q && status === 'running') {
        if (force || Date.now() - state.focus.quoteAt > 14000) {
          state.focus.quote = St.line('timerMotivation');
          state.focus.quoteAt = Date.now();
          q.textContent = state.focus.quote;
        }
      }
    }
    if (state.rescue.phase === 'running') {
      const left = Math.max(0, state.rescue.endsAt - Date.now());
      const el = document.getElementById('rescue-time');
      if (el) el.textContent = fmtMMSS(left);
      if (left <= 0) finishRescue();
    }
  }

  function guiltDialog() {
    const t = St.S.timer;
    if (!t) return;
    const body = St.toneLine('pauseGuilt').replace('{t}', fmtMMSS(elapsedSec() * 1000));
    openModal('<div style="font-size:44px">💀</div>' +
      '<h3 class="h-lg" style="margin-top:8px">Giving up already?</h3>' +
      '<p class="body" style="margin-top:8px">' + esc(body) + '</p>' +
      '<div class="stack" style="margin-top:18px;gap:8px">' +
      '<button class="btn primary block" data-action="guilt-stay">Keep Going 💪</button>' +
      '<button class="btn danger block" data-action="guilt-pause">I\'m weak 😔</button></div>');
    haptic('heavy');
  }

  /* ============================ RESCUE ENGINE ============================ */
  function startRescue(id) {
    state.rescue = { phase: 'running', reason: id, endsAt: Date.now() + 120000, timer: null };
    haptic('medium');
    render();
  }
  function finishRescue() {
    if (state.rescue.phase !== 'running') return;
    St.saveRescue(state.rescue.reason, false);
    state.rescue.phase = 'done';
    haptic('success');
    confetti({ count: 90 });
    toast('+10 XP · Loop toota 🛟', 'xp');
    afterProgress();
    render();
  }
  function stopRescueTimer(reset) {
    if (reset && state.rescue.phase === 'running') state.rescue = { phase: 'pick', reason: null, endsAt: 0, timer: null };
  }

  /* ============================ SHARED PROGRESS HOOKS ============================ */
  function afterProgress() {
    const before = St.levelFor(St.S.meta.xp || 0);
    const newBadges = St.evaluateBadges();
    if (newBadges.length) {
      const b = PC.BADGES.find(x => x.id === newBadges[0].badge_id);
      setTimeout(() => {
        openModal('<div style="font-size:52px">' + (b ? b.icon : '🏅') + '</div>' +
          '<div class="kicker" style="margin-top:8px">Badge unlocked</div>' +
          '<h3 class="h-lg" style="margin-top:6px">' + esc(b ? b.name : 'New badge') + '</h3>' +
          '<p class="body">' + esc(b ? b.desc : '') + (newBadges.length > 1 ? ' · +' + (newBadges.length - 1) + ' more unlocked' : '') + '</p>' +
          '<button class="btn primary block" style="margin-top:16px" data-action="close-modal">Let\'s go 🔥</button>');
        confetti({ count: 80 });
      }, 700);
    }
    const lvl = St.levelFor(St.S.meta.xp || 0);
    const prevLevel = state.lastLevel || before.level || 1;
    if (lvl.level > prevLevel) {
      setTimeout(() => {
        toast('LEVEL UP · ' + esc(lvl.title) + ' ⚡', 'xp');
        confetti({ count: 70 });
      }, 1100);
    }
    state.lastLevel = lvl.level;
  }

  /* ============================ SHEETS ============================ */
  const sheetState = { category: 'Study', complexity: 3, deadline: 0, customDate: '' };
  function openNewMission() {
    sheetState.category = 'Study'; sheetState.complexity = 3; sheetState.deadline = 0; sheetState.customDate = '';
    renderMissionSheet();
    setTimeout(() => { const i = document.getElementById('m-title'); if (i) i.focus(); }, 220);
  }
  function renderMissionSheet() {
    const presets = [{ l: 'Today', d: 0 }, { l: 'Tomorrow', d: 1 }, { l: '3 days', d: 3 }, { l: '1 week', d: 7 }, { l: 'Custom', d: -1 }];
    const title = (document.getElementById('m-title') || {}).value || '';
    openSheet('<div class="grabber"></div>' +
      '<div class="row between"><div><div class="kicker">New mission</div><h3 class="h-lg" style="margin-top:4px">What needs doing?</h3></div>' +
      '<button class="icon-btn" data-action="close-sheet" aria-label="Close">✕</button></div>' +
      '<div class="stack" style="margin-top:16px">' +
      '<input class="field" id="m-title" maxlength="140" placeholder="Finish DBMS assignment" value="' + esc(title) + '" autocomplete="off">' +
      '<div><div class="kicker">Category</div><div class="chips" style="margin-top:8px">' +
      PC.CATEGORIES.map(c => '<button class="chip ' + (sheetState.category === c ? 'on' : '') + '" data-action="m-cat" data-val="' + c + '">' + c + '</button>').join('') + '</div></div>' +
      '<div><div class="kicker">Deadline</div><div class="chips" style="margin-top:8px">' +
      presets.map(p => '<button class="chip ' + (sheetState.deadline === p.d ? 'on' : '') + '" data-action="m-dl" data-val="' + p.d + '">' + p.l + '</button>').join('') + '</div>' +
      (sheetState.deadline === -1 ? '<input class="field" type="date" id="m-date" style="margin-top:10px" value="' + esc(sheetState.customDate || St.dayKey()) + '">' : '') + '</div>' +
      '<div><div class="kicker">Complexity</div><div class="chips" style="margin-top:8px">' +
      PC.COMPLEXITY.map((c, i) => '<button class="chip ' + (sheetState.complexity === i + 1 ? 'on' : '') + '" data-action="m-cx" data-val="' + (i + 1) + '">' + c + '</button>').join('') + '</div></div>' +
      '<div class="err" id="m-err"></div>' +
      '<button class="btn primary block" data-action="save-mission">Add mission ⚡</button>' +
      '</div>');
  }
  function saveMission() {
    const input = document.getElementById('m-title');
    const title = (input ? input.value : '').trim();
    const err = document.getElementById('m-err');
    if (title.length < 2) { if (err) err.textContent = 'Mission ka naam likho (min 2 characters).'; haptic('error'); return; }
    let deadline;
    if (sheetState.deadline === -1) {
      const dv = (document.getElementById('m-date') || {}).value;
      if (!dv) { if (err) err.textContent = 'Pick a custom date or choose a preset.'; haptic('error'); return; }
      deadline = new Date(dv + 'T00:00:00');
      if (isNaN(deadline.getTime())) { if (err) err.textContent = 'That date does not look right.'; haptic('error'); return; }
    } else {
      deadline = St.addDays(sheetState.deadline);
    }
    St.addTask({ title, category: sheetState.category, complexity: sheetState.complexity, deadline });
    St.battlePlan(true);
    closeSheet();
    haptic('success');
    toast('Mission added 🎯', 'win');
    render();
  }

  function openExamSheet() {
    const e = St.S.meta.exam || { name: '', date: '', subjects: [] };
    openSheet('<div class="grabber"></div>' +
      '<div class="row between"><div><div class="kicker">Exam mode</div><h3 class="h-lg" style="margin-top:4px">Set the countdown</h3></div>' +
      '<button class="icon-btn" data-action="close-sheet" aria-label="Close">✕</button></div>' +
      '<div class="stack" style="margin-top:16px">' +
      '<div><div class="kicker">Exam name</div><input class="field" id="ex-name" style="margin-top:8px" maxlength="30" placeholder="Finals / JEE / DBMS mid-sem" value="' + esc(e.name) + '"></div>' +
      '<div><div class="kicker">Exam date</div><input class="field" type="date" id="ex-date" style="margin-top:8px" value="' + esc(e.date || '') + '"></div>' +
      '<div><div class="kicker">Subjects / topics</div><textarea class="field" id="ex-subs" style="margin-top:8px" placeholder="DBMS, OS, CN, Maths — comma separated">' + esc((e.subjects || []).join(', ')) + '</textarea></div>' +
      '<div class="err" id="ex-err"></div>' +
      '<button class="btn primary block" data-action="save-exam">Activate exam mode 🔥</button>' +
      (St.S.meta.exam ? '<button class="btn danger block" data-action="clear-exam">Turn off exam mode</button>' : '') +
      '</div>');
  }
  function saveExam() {
    const name = ((document.getElementById('ex-name') || {}).value || '').trim();
    const date = ((document.getElementById('ex-date') || {}).value || '').trim();
    const subs = ((document.getElementById('ex-subs') || {}).value || '').split(',').map(s => s.trim()).filter(Boolean);
    const err = document.getElementById('ex-err');
    if (!name) { if (err) err.textContent = 'Exam ka naam?'; haptic('error'); return; }
    if (!date) { if (err) err.textContent = 'Pick the exam date.'; haptic('error'); return; }
    const d = new Date(date + 'T00:00:00');
    if (isNaN(d.getTime())) { if (err) err.textContent = 'That date is not valid.'; haptic('error'); return; }
    St.setExam({ name: name, date: St.dayKey(d), subjects: subs });
    closeSheet();
    haptic('success');
    toast('Exam mode ON. No excuses now. 🔥', 'win');
    render();
  }

  function isWeeklyReady() {
    const now = new Date();
    const wr = St.S.meta.weeklyReportSeen;
    const weekKey = St.dayKey(St.addDays(-now.getDay()));
    return now.getDay() === 0 && now.getHours() >= 18 && wr !== weekKey;
  }
  function openWeekly() {
    const r = St.weeklyReport();
    const summaryTpl = (PC.COPY.weekly[St.persona()] || {})[St.tone()] || PC.COPY.weekly.motivator.strict;
    const summary = summaryTpl.replace('{done}', r.tasksDone).replace('{overdue}', r.overdue).replace('{mins}', r.minutes);
    const best = r.bestDay ? new Date(r.bestDay.key + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'long' }) : '—';
    const now = new Date();
    St.patchMeta({ weeklyReportSeen: St.dayKey(St.addDays(-now.getDay())) });
    openModal('<div class="kicker">Weekly report card</div>' +
      '<h3 class="h-xl" style="margin-top:6px">Last 7 days</h3>' +
      '<p class="body" style="margin-top:8px">' + esc(summary) + '</p>' +
      '<div class="stat-pills" style="margin-top:16px">' +
      '<div class="stat-pill gold"><div class="n mono-num">' + r.minutes + '</div><div class="l">Min focus</div></div>' +
      '<div class="stat-pill green"><div class="n mono-num">' + r.tasksDone + '</div><div class="l">Tasks done</div></div>' +
      '<div class="stat-pill pink"><div class="n mono-num">' + r.streak + '</div><div class="l">Streak</div></div>' +
      '</div>' +
      '<div class="card" style="margin-top:14px;text-align:left"><div class="row between"><span class="small">Tasks created</span><strong>' + r.tasksCreated + '</strong></div>' +
      '<div class="divider"></div><div class="row between"><span class="small">Sessions</span><strong>' + r.sessions + '</strong></div>' +
      '<div class="divider"></div><div class="row between"><span class="small">Rescue wins</span><strong>' + r.rescues + '</strong></div>' +
      '<div class="divider"></div><div class="row between"><span class="small">XP earned</span><strong>' + r.xp + '</strong></div>' +
      '<div class="divider"></div><div class="row between"><span class="small">Best day</span><strong>' + esc(best) + '</strong></div>' +
      '<div class="divider"></div><div class="row between"><span class="small">Still overdue</span><strong>' + r.overdue + '</strong></div></div>' +
      '<div class="stack" style="margin-top:16px;gap:8px">' +
      '<button class="btn primary block" data-action="share-weekly">Share as image 📸</button>' +
      '<button class="btn ghost block" data-action="close-modal">Close</button></div>');
  }

  function openDayInfo(key) {
    const d = St.dayActivity(key);
    const label = new Date(key + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' });
    openModal('<div class="kicker">Activity</div><h3 class="h-lg" style="margin-top:6px">' + esc(label) + '</h3>' +
      '<div class="stat-pills" style="margin-top:16px">' +
      '<div class="stat-pill gold"><div class="n mono-num">' + d.minutes + '</div><div class="l">Minutes</div></div>' +
      '<div class="stat-pill green"><div class="n mono-num">' + d.tasks + '</div><div class="l">Tasks</div></div>' +
      '<div class="stat-pill pink"><div class="n mono-num">' + d.rescues + '</div><div class="l">Rescues</div></div>' +
      '</div>' +
      '<p class="body" style="margin-top:14px">' + (d.total > 0 ? esc(d.sessions + ' focus session' + (d.sessions === 1 ? '' : 's') + ' logged. Solid.') : 'Nothing logged that day. Chalta hai — aaj kar le.') + '</p>' +
      '<button class="btn ghost block" style="margin-top:14px" data-action="close-modal">Close</button>');
  }

  function openBadgeInfo(id) {
    const b = PC.BADGES.find(x => x.id === id);
    if (!b) return;
    const got = St.S.badges.find(x => x.badge_id === id);
    openModal('<div style="font-size:52px;' + (got ? '' : 'filter:grayscale(1);opacity:.45') + '">' + b.icon + '</div>' +
      '<div class="kicker" style="margin-top:8px">' + (got ? 'Unlocked' : 'Locked') + '</div>' +
      '<h3 class="h-lg" style="margin-top:6px">' + esc(b.name) + '</h3>' +
      '<p class="body">' + esc(b.desc) + '</p>' +
      (got ? '<p class="small">Earned ' + St.fmtDate(got.earned_at) + '</p>' : '') +
      '<button class="btn ghost block" style="margin-top:14px" data-action="close-modal">Close</button>');
  }

  function openInstallHelp() {
    openModal('<div style="font-size:46px">📲</div><h3 class="h-lg" style="margin-top:8px">Install Procrastify</h3>' +
      '<p class="body" style="margin-top:8px">Android Chrome: menu ⋮ → <strong>Add to Home screen</strong>. iPhone Safari: Share → <strong>Add to Home Screen</strong>. It then opens fullscreen and works offline.</p>' +
      '<button class="btn primary block" style="margin-top:16px" data-action="close-modal">Got it</button>');
  }

  function confirmReset() {
    openModal('<div style="font-size:46px">⚠️</div><h3 class="h-lg" style="margin-top:8px">Reset everything?</h3>' +
      '<p class="body" style="margin-top:8px">Missions, sessions, XP, badges, streak — sab delete. Yeh wapas nahi aayega.</p>' +
      '<div class="stack" style="margin-top:16px;gap:8px">' +
      '<button class="btn danger block" data-action="do-reset">Yes, wipe it</button>' +
      '<button class="btn ghost block" data-action="close-modal">Cancel</button></div>');
  }

  /* ============================ EVENTS ============================ */
  function onClick(e) {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const a = el.dataset.action;
    const id = el.dataset.id;

    switch (a) {
      case 'tab': haptic('light'); if (modalOpen()) closeModal(); if (sheetOpen()) closeSheet(); setTab(el.dataset.tab); break;
      case 'close-sheet': closeSheet(); break;
      case 'close-modal': closeModal(); break;

      // onboarding
      case 'ob-next': obNext(); break;
      case 'ob-back': if (state.ob.step > 0) { state.ob.step--; renderOb(); haptic('light'); } break;
      case 'ob-close': if (state.ob.tune) { goApp(state.tab); haptic('light'); } break;
      case 'ob-pick': {
        const f = el.dataset.field;
        state.ob.data[f] = el.dataset.val;
        haptic('light');
        renderOb();
        break;
      }
      case 'tune': haptic('light'); startOnboarding(true); break;

      // tasks
      case 'toggle-task': {
        const task = St.S.tasks.find(t => t.task_id === id);
        if (!task) break;
        if (task.status === 'completed') {
          St.uncompleteTask(id);
          haptic('light');
          render();
        } else {
          St.completeTask(id);
          const xp = St.getLastXP();
          haptic('heavy');
          const r = el.getBoundingClientRect();
          const fr = $('#frame').getBoundingClientRect();
          confetti({ count: 90, x: r.left - fr.left + r.width / 2, y: r.top - fr.top });
          toast('+' + (xp ? xp.gained : 20) + ' XP · ' + St.pick(PC.COPY.taskDoneCheers), 'xp');
          St.battlePlan(true);
          afterProgress();
          render();
        }
        break;
      }
      case 'delete-task': {
        const task = St.S.tasks.find(t => t.task_id === id);
        if (!task) break;
        openModal('<div style="font-size:44px">🗑</div><h3 class="h-lg" style="margin-top:8px">Delete this mission?</h3>' +
          '<p class="body" style="margin-top:6px">“' + esc(task.title) + '”</p>' +
          '<div class="stack" style="margin-top:16px;gap:8px">' +
          '<button class="btn danger block" data-action="confirm-delete" data-id="' + id + '">Delete</button>' +
          '<button class="btn ghost block" data-action="close-modal">Keep it</button></div>');
        break;
      }
      case 'confirm-delete':
        St.deleteTask(id);
        St.battlePlan(true);
        closeModal(); haptic('medium'); toast('Mission deleted 🗑'); render();
        break;
      case 'open-new-mission': haptic('medium'); openNewMission(); break;
      case 'm-cat': sheetState.category = el.dataset.val; haptic('light'); renderMissionSheet(); break;
      case 'm-dl': sheetState.deadline = Number(el.dataset.val); haptic('light'); renderMissionSheet(); break;
      case 'm-cx': sheetState.complexity = Number(el.dataset.val); haptic('light'); renderMissionSheet(); break;
      case 'save-mission': saveMission(); break;
      case 'refresh-bp': St.battlePlan(true); haptic('light'); toast('Battle plan refreshed ↻'); render(); break;

      // contract
      case 'save-contract': {
        const v = ((document.getElementById('contract-input') || {}).value || '').trim();
        if (v.length < 3) { toast('Thoda detail likho 🙂'); haptic('error'); break; }
        St.setContract(v); haptic('success'); toast('Contract locked 🤝', 'win'); render();
        break;
      }
      case 'edit-contract': {
        const c = St.todayContract();
        openModal('<div class="kicker">Edit contract</div><h3 class="h-lg" style="margin-top:6px">Change today\'s promise</h3>' +
          '<input class="field" id="contract-edit" style="margin-top:14px" maxlength="120" value="' + esc(c ? c.commitment_text : '') + '">' +
          '<div class="stack" style="margin-top:14px;gap:8px"><button class="btn primary block" data-action="save-contract-edit">Save</button>' +
          '<button class="btn ghost block" data-action="close-modal">Cancel</button></div>');
        break;
      }
      case 'save-contract-edit': {
        const v = ((document.getElementById('contract-edit') || {}).value || '').trim();
        if (v.length < 3) { toast('Thoda detail likho 🙂'); break; }
        St.setContract(v); closeModal(); toast('Contract updated 🤝'); render();
        break;
      }
      case 'fulfil-contract':
        St.fulfilContract(true); haptic('success'); confetti({ count: 70 });
        toast('You kept your word 🔥', 'win'); render();
        break;

      // focus
      case 'set-duration': state.focus.duration = Number(el.dataset.min); haptic('light'); render(); break;
      case 'start-timer': startTimer(state.focus.duration, state.focus.taskId); break;
      case 'pause-timer': guiltDialog(); break;
      case 'guilt-stay': closeModal(); haptic('medium'); toast('Attaboy. Chalte raho 💪'); break;
      case 'guilt-pause': closeModal(); pauseTimer(); break;
      case 'resume-timer': resumeTimer(); break;
      case 'quit-timer': quitTimer(); break;
      case 'add-five': addFive(); break;
      case 'restart-timer': St.S.timer = null; state.focus.duration = 25; render(); break;
      case 'focus-task':
        state.focus.taskId = id;
        haptic('medium');
        setTab('focus');
        break;
      case 'link-task': state.focus.taskId = id; haptic('light'); render(); break;
      case 'unlink-task': state.focus.taskId = null; haptic('light'); render(); break;

      // rescue
      case 'pick-reason': startRescue(el.dataset.id); break;
      case 'rescue-done': finishRescue(); break;
      case 'rescue-cancel': state.rescue = { phase: 'pick', reason: null, endsAt: 0, timer: null }; haptic('light'); render(); break;
      case 'rescue-handoff': {
        const rs = St.S.rescues.slice();
        if (rs.length) { rs[rs.length - 1].transitioned_to_focus = true; St.S.rescues = rs; }
        state.rescue = { phase: 'pick', reason: null, endsAt: 0, timer: null };
        state.focus.duration = 25;
        setTab('focus');
        startTimer(25, state.focus.taskId);
        toast('Momentum hai. Use it. ⏱');
        break;
      }
      case 'rescue-reset': state.rescue = { phase: 'pick', reason: null, endsAt: 0, timer: null }; setTab('home'); break;

      // profile
      case 'open-exam': haptic('medium'); openExamSheet(); break;
      case 'save-exam': saveExam(); break;
      case 'clear-exam': St.setExam(null); closeSheet(); toast('Exam mode off 😮‍💨'); render(); break;
      case 'open-weekly': haptic('medium'); openWeekly(); break;
      case 'share-weekly': {
        const r = St.weeklyReport();
        shareCard('weekly report', [
          { label: 'Focus minutes', value: r.minutes },
          { label: 'Tasks completed', value: r.tasksDone },
          { label: 'Current streak', value: r.streak + ' days' },
          { label: 'XP earned', value: r.xp }
        ], 'procrastify-weekly.png');
        break;
      }
      case 'share-progress': {
        const lvl = St.levelFor(St.S.meta.xp || 0);
        shareCard('progress', [
          { label: 'Level', value: lvl.level + ' · ' + lvl.title },
          { label: 'Total XP', value: St.S.meta.xp || 0 },
          { label: 'Streak', value: St.streak() + ' days' },
          { label: 'Focus score', value: St.focusScore() + '%' }
        ], 'procrastify-progress.png');
        break;
      }
      case 'parent-report': {
        const r = St.weeklyReport();
        const hours = (r.minutes / 60).toFixed(1);
        openModal('<div class="kicker">Progress report</div><h3 class="h-lg" style="margin-top:6px">' + esc((St.S.profile || {}).name || 'Student') + '</h3>' +
          '<p class="small">Study summary · last 7 days</p>' +
          '<div class="card" style="margin-top:14px;text-align:left">' +
          '<div class="row between"><span class="small">Study hours</span><strong>' + hours + ' h</strong></div><div class="divider"></div>' +
          '<div class="row between"><span class="small">Tasks completed</span><strong>' + r.tasksDone + '</strong></div><div class="divider"></div>' +
          '<div class="row between"><span class="small">Focus sessions</span><strong>' + r.sessions + '</strong></div><div class="divider"></div>' +
          '<div class="row between"><span class="small">Study streak</span><strong>' + r.streak + ' days</strong></div><div class="divider"></div>' +
          '<div class="row between"><span class="small">Average focus score</span><strong>' + St.focusScore() + '%</strong></div></div>' +
          '<div class="stack" style="margin-top:16px;gap:8px">' +
          '<button class="btn primary block" data-action="share-parent">Share as image 🧾</button>' +
          '<button class="btn ghost block" data-action="close-modal">Close</button></div>');
        break;
      }
      case 'share-parent': {
        const r = St.weeklyReport();
        shareCard('progress report', [
          { label: 'Study hours (7 days)', value: (r.minutes / 60).toFixed(1) + ' h' },
          { label: 'Tasks completed', value: r.tasksDone },
          { label: 'Focus sessions', value: r.sessions },
          { label: 'Study streak', value: r.streak + ' days' }
        ], 'procrastify-report.png');
        break;
      }
      case 'badge-info': openBadgeInfo(el.dataset.id); break;
      case 'day-info': openDayInfo(el.dataset.key); break;
      case 'install-help': openInstallHelp(); break;
      case 'reset-data': confirmReset(); break;
      case 'do-reset':
        St.resetAll ? St.resetAll() : St.S.resetAll();
        closeModal();
        state.focus = { duration: 25, taskId: null, quote: '', quoteAt: 0, lastStatus: '' };
        state.rescue = { phase: 'pick', reason: null, endsAt: 0, timer: null };
        state.lastLevel = 1;
        toast('Everything wiped. Fresh start 🌱');
        startOnboarding(false);
        break;
      default: break;
    }
  }

  function onInput(e) {
    if (e.target.id === 'm-date') sheetState.customDate = e.target.value;
  }

  function onKey(e) {
    if (e.key === 'Escape') {
      if (modalOpen()) closeModal();
      else if (sheetOpen()) closeSheet();
    }
    if (e.key === 'Enter') {
      if (state.screen === 'onboarding' && (e.target.id === 'ob-name' || e.target.id === 'ob-target')) { e.preventDefault(); obNext(); }
      if (e.target.id === 'm-title') { e.preventDefault(); saveMission(); }
      if (e.target.id === 'contract-input') { e.preventDefault(); document.querySelector('[data-action="save-contract"]').click(); }
    }
  }

  /* pull-to-refresh (touch) */
  (function pullToRefresh() {
    let startY = null;
    document.addEventListener('touchstart', e => {
      const v = $('#view');
      if (!v || state.screen !== 'app') return;
      startY = v.scrollTop <= 0 ? e.touches[0].clientY : null;
    }, { passive: true });
    document.addEventListener('touchend', e => {
      if (startY === null) return;
      const dy = e.changedTouches[0].clientY - startY;
      startY = null;
      if (dy > 90) { haptic('light'); render(); toast('Refreshed ↻'); }
    }, { passive: true });
  })();

  St.S.profile; // touch
  boot();
  global.__procrastify = { state, Store: St };
})(window);
