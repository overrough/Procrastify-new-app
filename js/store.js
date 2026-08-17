/* Procrastify — persistence + domain logic. localStorage with in-memory fallback
   (sandboxed previews can block storage; the app must still work). */
(function (global) {
  'use strict';

  const NS = 'procrastify_v1_';
  const mem = {};
  let storageOK = true;
  try {
    global.localStorage.setItem(NS + 'probe', '1');
    global.localStorage.removeItem(NS + 'probe');
  } catch (e) { storageOK = false; }

  function rawGet(key) {
    if (storageOK) {
      try { return global.localStorage.getItem(NS + key); } catch (e) { storageOK = false; }
    }
    return Object.prototype.hasOwnProperty.call(mem, key) ? mem[key] : null;
  }
  function rawSet(key, val) {
    mem[key] = val;
    if (storageOK) {
      try { global.localStorage.setItem(NS + key, val); } catch (e) { storageOK = false; }
    }
  }
  function read(key, fallback) {
    const raw = rawGet(key);
    if (raw === null || raw === undefined) return fallback;
    try {
      const parsed = JSON.parse(raw);
      return parsed === null || parsed === undefined ? fallback : parsed;
    } catch (e) { return fallback; }
  }
  function write(key, value) { rawSet(key, JSON.stringify(value)); }

  const uid = () => 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  // ---------- date helpers ----------
  function dayKey(d) {
    const x = d ? new Date(d) : new Date();
    if (isNaN(x.getTime())) return dayKey(new Date());
    return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
  }
  function startOfDay(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
  function daysBetween(a, b) {
    return Math.round((startOfDay(b) - startOfDay(a)) / 86400000);
  }
  function addDays(n, from) { const x = startOfDay(from || new Date()); x.setDate(x.getDate() + n); return x; }
  function fmtDate(iso) {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  }

  // ---------- defaults ----------
  const DEFAULT_META = {
    xp: 0,
    rescueWins: 0,
    battlePlan: null,        // { date, taskIds: [] }
    exam: null,              // { name, date, subjects:[] }
    lastActiveDay: null,
    comeback: null,          // { multiplier, since, gapDays }
    seenBadges: [],
    weeklyReportSeen: null,
    lastSplashScore: 0
  };

  const S = {
    get profile() { return read('profile', null); },
    set profile(v) { write('profile', v); },
    get tasks() { const t = read('tasks', []); return Array.isArray(t) ? t : []; },
    set tasks(v) { write('tasks', v); },
    get sessions() { const t = read('sessions', []); return Array.isArray(t) ? t : []; },
    set sessions(v) { write('sessions', v); },
    get rescues() { const t = read('rescues', []); return Array.isArray(t) ? t : []; },
    set rescues(v) { write('rescues', v); },
    get badges() { const t = read('badges', []); return Array.isArray(t) ? t : []; },
    set badges(v) { write('badges', v); },
    get contracts() { const t = read('contracts', []); return Array.isArray(t) ? t : []; },
    set contracts(v) { write('contracts', v); },
    get meta() { return Object.assign({}, DEFAULT_META, read('meta', {})); },
    set meta(v) { write('meta', Object.assign({}, DEFAULT_META, v)); },
    get timer() { return read('timer', null); },
    set timer(v) { if (v === null) write('timer', null); else write('timer', v); },
    storageAvailable: () => storageOK,
    resetAll() {
      ['profile', 'tasks', 'sessions', 'rescues', 'badges', 'contracts', 'meta', 'timer'].forEach(k => {
        write(k, null);
        if (storageOK) { try { global.localStorage.removeItem(NS + k); } catch (e) {} }
        delete mem[k];
      });
    }
  };

  function patchMeta(patch) { S.meta = Object.assign({}, S.meta, patch); }

  // ---------- priority engine (F5) ----------
  function priorityScore(task) {
    const days = daysBetween(new Date(), new Date(task.deadline));
    return days * 10 - (Number(task.complexity) || 1) * 5;
  }
  function urgency(task) {
    if (task.status === 'completed') return { key: 'completed', label: 'COMPLETED ✓', tone: 'green' };
    const days = daysBetween(new Date(), new Date(task.deadline));
    if (days < 0) return { key: 'overdue', label: 'OVERDUE', tone: 'pink' };
    if (days === 0) return { key: 'today', label: 'DUE TODAY', tone: 'gold' };
    if (days <= 2) return { key: 'urgent', label: 'URGENT', tone: 'orange' };
    if (days <= 5) return { key: 'soon', label: 'SOON', tone: 'goldlight' };
    return { key: 'mission', label: 'MISSION', tone: 'green' };
  }
  function sortedTasks() {
    return S.tasks.slice().map(t => Object.assign({}, t, { priority_score: priorityScore(t) }))
      .sort((a, b) => {
        if ((a.status === 'completed') !== (b.status === 'completed')) return a.status === 'completed' ? 1 : -1;
        if (a.priority_score !== b.priority_score) return a.priority_score - b.priority_score;
        const da = new Date(a.deadline).getTime() || 0, db = new Date(b.deadline).getTime() || 0;
        if (da !== db) return da - db;
        return (new Date(a.created_at).getTime() || 0) - (new Date(b.created_at).getTime() || 0);
      });
  }

  // ---------- tasks ----------
  function addTask({ title, category, complexity, deadline }) {
    const task = {
      task_id: uid(),
      title: String(title || '').trim().slice(0, 140),
      category: category || 'Study',
      complexity: Number(complexity) || 3,
      deadline: dayKey(deadline),
      status: 'pending',
      completed_at: null,
      created_at: new Date().toISOString(),
      sessions: 0
    };
    task.priority_score = priorityScore(task);
    S.tasks = S.tasks.concat([task]);
    return task;
  }
  function deleteTask(id) { S.tasks = S.tasks.filter(t => t.task_id !== id); }
  function completeTask(id) {
    let changed = null;
    S.tasks = S.tasks.map(t => {
      if (t.task_id === id && t.status !== 'completed') {
        changed = Object.assign({}, t, { status: 'completed', completed_at: new Date().toISOString() });
        return changed;
      }
      return t;
    });
    if (changed) awardXP(20, 'task');
    return changed;
  }
  function uncompleteTask(id) {
    S.tasks = S.tasks.map(t => t.task_id === id ? Object.assign({}, t, { status: 'pending', completed_at: null }) : t);
  }

  function todayStats() {
    const tasks = S.tasks;
    const today = dayKey();
    const doneToday = tasks.filter(t => t.status === 'completed' && dayKey(t.completed_at) === today).length;
    const pending = tasks.filter(t => t.status !== 'completed').length;
    const overdue = tasks.filter(t => t.status !== 'completed' && daysBetween(new Date(), new Date(t.deadline)) < 0).length;
    const done = tasks.filter(t => t.status === 'completed').length;
    return { pending, done, doneToday, overdue, total: tasks.length };
  }

  // ---------- focus score (F9) ----------
  function focusScore() {
    const total = S.tasks.length;
    if (!total) return 0;
    const done = S.tasks.filter(t => t.status === 'completed').length;
    return Math.round((done / total) * 100);
  }

  // ---------- XP / levels (A3) ----------
  function levelFor(xp) {
    const L = global.PC.LEVELS;
    let cur = L[0];
    for (const l of L) if (xp >= l.xp) cur = l;
    const next = L.find(l => l.xp > xp) || null;
    const span = next ? next.xp - cur.xp : 1;
    const into = next ? xp - cur.xp : 1;
    return { level: cur.level, title: cur.title, xp, next, progress: next ? Math.min(1, into / span) : 1, toNext: next ? next.xp - xp : 0 };
  }
  function awardXP(base, source) {
    const mult = comebackMultiplier();
    const gained = Math.round(base * mult);
    const meta = S.meta;
    patchMeta({ xp: Math.max(0, (meta.xp || 0) + gained) });
    lastXP = { gained, mult, source };
    return lastXP;
  }
  let lastXP = null;
  const getLastXP = () => lastXP;

  // ---------- sessions (F7) ----------
  function saveSession({ duration, completed, startedAt, elapsedSec, taskId }) {
    const xpTable = { 15: 15, 25: 30, 45: 50 };
    const pct = Math.min(100, Math.round((elapsedSec / (duration * 60)) * 100));
    const xp = completed ? (xpTable[duration] || Math.round(duration)) : 0;
    const session = {
      session_id: uid(),
      start_time: startedAt,
      end_time: new Date().toISOString(),
      duration_minutes: duration,
      minutes_focused: Math.round(elapsedSec / 60),
      completed: !!completed,
      focus_score: completed ? 100 : pct,
      linked_task_id: taskId || null,
      xp_earned: 0
    };
    if (completed) {
      const res = awardXP(xp, 'session');
      session.xp_earned = res.gained;
    }
    S.sessions = S.sessions.concat([session]);
    if (taskId) {
      S.tasks = S.tasks.map(t => t.task_id === taskId ? Object.assign({}, t, { sessions: (t.sessions || 0) + 1 }) : t);
    }
    if (completed) touchActivity();
    return session;
  }

  // ---------- rescues (F8) ----------
  function saveRescue(reason, transitioned) {
    const rec = { rescue_id: uid(), reason, completed_at: new Date().toISOString(), transitioned_to_focus: !!transitioned };
    S.rescues = S.rescues.concat([rec]);
    patchMeta({ rescueWins: (S.meta.rescueWins || 0) + 1 });
    awardXP(10, 'rescue');
    touchActivity();
    return rec;
  }
  function rescueCountsByReason() {
    const counts = {};
    S.rescues.forEach(r => { counts[r.reason] = (counts[r.reason] || 0) + 1; });
    return counts;
  }

  // ---------- streaks (F10) + comeback (A7) ----------
  function activeDays() {
    const set = new Set();
    S.sessions.filter(s => s.completed).forEach(s => set.add(dayKey(s.end_time || s.start_time)));
    return Array.from(set).sort();
  }
  function streak() {
    const days = new Set(activeDays());
    if (!days.size) return 0;
    let count = 0;
    let cursor = new Date();
    if (!days.has(dayKey(cursor))) {
      cursor = addDays(-1, cursor);
      if (!days.has(dayKey(cursor))) return 0;
    }
    while (days.has(dayKey(cursor))) { count++; cursor = addDays(-1, cursor); }
    return count;
  }
  function nextMilestone() {
    const s = streak();
    const m = global.PC.MILESTONES.find(x => x > s) || null;
    const prev = global.PC.MILESTONES.filter(x => x <= s).pop() || 0;
    return m ? { target: m, toGo: m - s, progress: Math.max(0, Math.min(1, (s - prev) / (m - prev))) }
             : { target: 365, toGo: 0, progress: 1 };
  }
  function touchActivity() {
    const meta = S.meta;
    const today = dayKey();
    if (meta.lastActiveDay === today) return;
    let comeback = null;
    if (meta.lastActiveDay) {
      const gap = daysBetween(new Date(meta.lastActiveDay), new Date());
      if (gap > 1) {
        comeback = { gapDays: gap, since: today, multiplier: gap === 2 ? 2 : (gap <= 4 ? 1.5 : 1.25) };
      }
    }
    patchMeta({ lastActiveDay: today, comeback: comeback || (meta.comeback && meta.comeback.since === today ? meta.comeback : null) });
  }
  function comebackMultiplier() {
    const cb = S.meta.comeback;
    if (cb && cb.since === dayKey()) return cb.multiplier;
    return 1;
  }
  function comebackInfo() {
    const cb = S.meta.comeback;
    if (cb && cb.since === dayKey()) {
      const label = cb.multiplier >= 2 ? 'Quick recovery! 2x XP today' : (cb.multiplier >= 1.5 ? 'Back on track! 1.5x XP today' : 'Welcome back! 1.25x XP today');
      return { active: true, label: label, multiplier: cb.multiplier };
    }
    return { active: false, multiplier: 1 };
  }

  // ---------- badges (A4) ----------
  function evaluateBadges() {
    const have = new Set(S.badges.map(b => b.badge_id));
    const newly = [];
    const add = id => { if (!have.has(id)) { newly.push({ badge_id: id, earned_at: new Date().toISOString() }); have.add(id); } };

    const tasksDone = S.tasks.filter(t => t.status === 'completed');
    if (tasksDone.length >= 1) add('first_blood');

    const doneSessions = S.sessions.filter(s => s.completed);
    doneSessions.forEach(s => {
      const h = new Date(s.end_time || s.start_time).getHours();
      if (h < 8) add('early_bird');
      if (h >= 23) add('night_owl');
      if (s.duration_minutes >= 45) add('beast_mode');
    });

    const st = streak();
    if (st >= 3) add('streak_starter');
    if (st >= 7) add('week_warrior');
    if (st >= 30) add('month_master');

    if ((S.meta.rescueWins || 0) >= 10) add('rescue_hero');

    const today = dayKey();
    const todays = S.tasks.filter(t => t.deadline === today || dayKey(t.created_at) === today);
    if (todays.length >= 1 && todays.every(t => t.status === 'completed')) add('zero_inbox');

    const cb = S.meta.comeback;
    if (cb && cb.gapDays >= 2) add('comeback_king');

    if (newly.length) S.badges = S.badges.concat(newly);
    return newly;
  }

  // ---------- battle plan (A1) ----------
  function battlePlan(force) {
    const meta = S.meta;
    const today = dayKey();
    const pending = sortedTasks().filter(t => t.status !== 'completed');
    if (!force && meta.battlePlan && meta.battlePlan.date === today) {
      const ids = meta.battlePlan.taskIds.filter(id => pending.some(t => t.task_id === id));
      if (ids.length) return ids.map(id => pending.find(t => t.task_id === id));
    }
    const picks = [];
    if (pending[0]) picks.push(pending[0]);
    const rest = pending.filter(t => !picks.includes(t));
    const important = rest.slice().sort((a, b) => (b.complexity - a.complexity) || (a.priority_score - b.priority_score))[0];
    if (important) picks.push(important);
    const rest2 = pending.filter(t => !picks.includes(t));
    const quick = rest2.slice().sort((a, b) => (a.complexity - b.complexity) || (a.priority_score - b.priority_score))[0];
    if (quick) picks.push(quick);
    patchMeta({ battlePlan: { date: today, taskIds: picks.map(t => t.task_id) } });
    return picks;
  }

  // ---------- exam mode (A2) ----------
  function setExam(exam) { patchMeta({ exam: exam }); }
  function examInfo() {
    const e = S.meta.exam;
    if (!e || !e.date) return null;
    const days = daysBetween(new Date(), new Date(e.date));
    return Object.assign({}, e, { daysLeft: days, expired: days < 0 });
  }

  // ---------- accountability contract (A11) ----------
  function todayContract() { return S.contracts.find(c => c.date === dayKey()) || null; }
  function setContract(text) {
    const today = dayKey();
    const existing = todayContract();
    if (existing) {
      S.contracts = S.contracts.map(c => c.date === today ? Object.assign({}, c, { commitment_text: text }) : c);
    } else {
      S.contracts = S.contracts.concat([{ contract_id: uid(), commitment_text: text, date: today, fulfilled: false }]);
    }
    return todayContract();
  }
  function fulfilContract(val) {
    const today = dayKey();
    S.contracts = S.contracts.map(c => c.date === today ? Object.assign({}, c, { fulfilled: !!val }) : c);
  }

  // ---------- heatmap (A12) ----------
  function dayActivity(key) {
    const sessions = S.sessions.filter(s => s.completed && dayKey(s.end_time || s.start_time) === key);
    const minutes = sessions.reduce((n, s) => n + (s.minutes_focused || s.duration_minutes || 0), 0);
    const tasks = S.tasks.filter(t => t.status === 'completed' && dayKey(t.completed_at) === key).length;
    const rescues = S.rescues.filter(r => dayKey(r.completed_at) === key).length;
    return { key, minutes, sessions: sessions.length, tasks, rescues, total: minutes + tasks * 10 + rescues * 5 };
  }
  function heatmap(weeks) {
    weeks = weeks || 12;
    const cells = [];
    const end = startOfDay(new Date());
    // align so last column ends today; walk back weeks*7 days
    for (let i = weeks * 7 - 1; i >= 0; i--) cells.push(dayActivity(dayKey(addDays(-i, end))));
    return cells;
  }

  // ---------- weekly report (A5) ----------
  function weeklyReport() {
    const start = addDays(-6);
    const inRange = iso => { const d = new Date(iso); return !isNaN(d) && startOfDay(d) >= start; };
    const sessions = S.sessions.filter(s => s.completed && inRange(s.end_time || s.start_time));
    const minutes = sessions.reduce((n, s) => n + (s.minutes_focused || s.duration_minutes || 0), 0);
    const done = S.tasks.filter(t => t.status === 'completed' && inRange(t.completed_at));
    const created = S.tasks.filter(t => inRange(t.created_at));
    const overdue = S.tasks.filter(t => t.status !== 'completed' && daysBetween(new Date(), new Date(t.deadline)) < 0).length;
    const rescues = S.rescues.filter(r => inRange(r.completed_at)).length;
    const xp = sessions.reduce((n, s) => n + (s.xp_earned || 0), 0) + done.length * 20 + rescues * 10;
    const byDay = {};
    for (let i = 6; i >= 0; i--) {
      const k = dayKey(addDays(-i));
      byDay[k] = dayActivity(k);
    }
    const bestDay = Object.values(byDay).sort((a, b) => b.total - a.total)[0];
    return {
      minutes, sessions: sessions.length, tasksDone: done.length, tasksCreated: created.length,
      overdue, rescues, xp, streak: streak(), byDay: Object.values(byDay),
      bestDay: bestDay && bestDay.total > 0 ? bestDay : null
    };
  }

  // ---------- personality ----------
  function persona() {
    const s = focusScore();
    const st = streak();
    if (s >= 80 || st >= 7) return 'topper';
    if (s >= 40) return 'motivator';
    return 'roaster';
  }
  function tone() {
    const p = S.profile;
    return (p && p.motivation_tone) || 'strict';
  }
  function pick(arr, seedKey) {
    if (!arr || !arr.length) return '';
    return arr[Math.floor(Math.random() * arr.length)];
  }
  function line(bankName) {
    const bank = global.PC.COPY[bankName];
    if (!bank) return '';
    const p = bank[persona()] || bank;
    const t = p[tone()] || p.strict || p;
    return Array.isArray(t) ? pick(t) : t;
  }
  function toneLine(bankName) {
    const bank = global.PC.COPY[bankName];
    const t = bank[tone()] || bank.strict;
    return Array.isArray(t) ? pick(t) : t;
  }
  function emptyState() {
    const bank = global.PC.COPY.emptyState[persona()];
    return bank[tone()] || bank.strict;
  }
  function greeting() {
    const h = new Date().getHours();
    return (global.PC.COPY.greeting.find(g => h < g.until) || global.PC.COPY.greeting[0]).text;
  }

  global.Store = {
    S, patchMeta, uid, dayKey, daysBetween, addDays, fmtDate, startOfDay,
    priorityScore, urgency, sortedTasks, addTask, deleteTask, completeTask, uncompleteTask,
    todayStats, focusScore, levelFor, awardXP, getLastXP, saveSession, saveRescue, rescueCountsByReason,
    streak, nextMilestone, activeDays, touchActivity, comebackInfo, comebackMultiplier,
    evaluateBadges, battlePlan, setExam, examInfo, todayContract, setContract, fulfilContract,
    heatmap, dayActivity, weeklyReport, persona, tone, line, toneLine, emptyState, greeting, pick
  };
})(window);
