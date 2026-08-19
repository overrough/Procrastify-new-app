/* Procrastify — UI helpers: haptics, toasts, confetti, sheets, modals, share cards. */
(function (global) {
  'use strict';

  const $ = sel => document.querySelector(sel);
  const $$ = sel => Array.prototype.slice.call(document.querySelectorAll(sel));

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function haptic(kind) {
    if (!global.navigator || !navigator.vibrate) return;
    const map = { light: 10, medium: 22, heavy: [30, 20, 45], success: [18, 40, 18], error: [45, 30, 45] };
    try { navigator.vibrate(map[kind] || 12); } catch (e) {}
  }

  let toastTimer = null;
  function toast(msg, kind) {
    const host = $('#toast-host');
    if (!host) return;
    const el = document.createElement('div');
    el.className = 'toast' + (kind ? ' ' + kind : '');
    el.innerHTML = msg;
    host.appendChild(el);
    setTimeout(() => { el.style.transition = 'opacity .3s, transform .3s'; el.style.opacity = '0'; el.style.transform = 'translateY(8px)'; }, 2100);
    setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 2500);
    // cap number of visible toasts
    while (host.children.length > 3) host.removeChild(host.firstChild);
  }

  // ---------- sheets & modals ----------
  function openSheet(html) {
    $('#sheet-body').innerHTML = html;
    $('#sheet-host').classList.add('open');
  }
  function closeSheet() {
    $('#sheet-host').classList.remove('open');
    $('#sheet-body').innerHTML = '';
  }
  function sheetOpen() { return $('#sheet-host').classList.contains('open'); }
  function openModal(html) {
    $('#modal-body').innerHTML = html;
    $('#modal-host').classList.add('open');
  }
  function closeModal() {
    $('#modal-host').classList.remove('open');
    $('#modal-body').innerHTML = '';
  }
  function modalOpen() { return $('#modal-host').classList.contains('open'); }

  // ---------- confetti ----------
  let cfParticles = [];
  let cfRaf = null;
  function confetti(opts) {
    const canvas = $('#confetti');
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(global.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, rect.width * dpr);
    canvas.height = Math.max(1, rect.height * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const colors = (opts && opts.colors) || ['#FF3366', '#FFD700', '#00CC55', '#9B5CFF', '#FF7A2F'];
    const count = (opts && opts.count) || 90;
    const ox = (opts && opts.x != null) ? opts.x : rect.width / 2;
    const oy = (opts && opts.y != null) ? opts.y : rect.height * 0.42;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 3 + Math.random() * 7;
      cfParticles.push({
        x: ox, y: oy,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 3,
        size: 4 + Math.random() * 6, rot: Math.random() * Math.PI, vr: (Math.random() - .5) * .35,
        color: colors[Math.floor(Math.random() * colors.length)], life: 1
      });
    }
    if (cfRaf) return;
    const step = () => {
      ctx.clearRect(0, 0, rect.width, rect.height);
      cfParticles.forEach(p => {
        p.vy += 0.19; p.vx *= 0.995; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life -= 0.008;
      });
      cfParticles = cfParticles.filter(p => p.life > 0 && p.y < rect.height + 40);
      cfParticles.forEach(p => {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
        ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.62);
        ctx.restore();
      });
      if (cfParticles.length) { cfRaf = requestAnimationFrame(step); }
      else { ctx.clearRect(0, 0, rect.width, rect.height); cfRaf = null; }
    };
    cfRaf = requestAnimationFrame(step);
  }

  // ---------- score ring ----------
  function ringSVG(score, size) {
    size = size || 186;
    const stroke = 15;
    const r = (size - stroke) / 2;
    const c = 2 * Math.PI * r;
    const pct = Math.max(0, Math.min(100, score)) / 100;
    const grad = score >= 80 ? ['#4BE58A', '#00CC55'] : (score >= 40 ? ['#FFE066', '#F5A623'] : ['#FF5C7C', '#E01F63']);
    const glow = score >= 80 ? '#00CC55' : (score >= 40 ? '#FFD700' : '#FF3366');
    return '<div class="ring">' +
      '<div class="glow" style="background:' + glow + '"></div>' +
      '<svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '">' +
      '<defs><linearGradient id="ringg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + grad[0] + '"/><stop offset="1" stop-color="' + grad[1] + '"/></linearGradient></defs>' +
      '<circle class="ring-track" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke-width="' + stroke + '"/>' +
      '<circle class="ring-fill" id="ring-fill" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="url(#ringg)" stroke-width="' + stroke + '" stroke-linecap="round" ' +
      'stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + c.toFixed(1) + '" data-target="' + (c * (1 - pct)).toFixed(1) + '"/>' +
      '</svg>' +
      '<div class="val"><div><div class="n mono-num">' + Math.round(score) + '<span>%</span></div><div class="l">Focus score</div></div></div>' +
      '</div>';
  }
  function animateRing() {
    const fill = document.getElementById('ring-fill');
    if (!fill) return;
    requestAnimationFrame(() => { fill.setAttribute('stroke-dashoffset', fill.getAttribute('data-target')); });
  }

  function fmtMMSS(ms) {
    const total = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(total / 60), s = total % 60;
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }

  // ---------- share card (canvas image) ----------
  function shareCard(title, lines, filename) {
    const W = 1080, H = 1350;
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#FFF7F9'); g.addColorStop(1, '#F1ECFB');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // blobs
    const blob = (x, y, r, color) => { ctx.globalAlpha = .28; ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.globalAlpha = 1; };
    blob(120, 160, 200, '#FF3366'); blob(980, 420, 240, '#9B5CFF'); blob(880, 1200, 220, '#FFD700');
    ctx.fillStyle = '#14121A';
    ctx.font = '900 76px Outfit, sans-serif';
    ctx.fillText('Procrastify', 80, 180);
    ctx.font = '800 26px Outfit, sans-serif'; ctx.fillStyle = '#9A94A6';
    ctx.fillText(String(title).toUpperCase(), 80, 235);
    let y = 360;
    lines.forEach(l => {
      ctx.fillStyle = '#5B5768'; ctx.font = '700 30px Outfit, sans-serif';
      ctx.fillText(l.label, 80, y);
      ctx.fillStyle = '#14121A'; ctx.font = '900 66px Outfit, sans-serif';
      ctx.fillText(String(l.value), 80, y + 76);
      y += 150;
    });
    if (lines.note) { /* noop */ }
    ctx.fillStyle = '#FF3366'; ctx.font = '800 28px Outfit, sans-serif';
    ctx.fillText('procrastify · stop scrolling, start studying', 80, H - 70);

    toast('Building your card 🎨');
    canvas.toBlob(blob2 => {
      if (!blob2) { toast('Could not build the image 😕'); return; }
      const file = new File([blob2], filename || 'procrastify.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
        navigator.share({ files: [file], title: 'Procrastify' }).catch(() => downloadBlob(blob2, filename));
      } else {
        downloadBlob(blob2, filename);
      }
    }, 'image/png');
  }
  function downloadBlob(blob, filename) {
    try {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = filename || 'procrastify.png';
      document.body.appendChild(a); a.click();
      setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 1200);
      toast('Saved as an image 📸', 'win');
    } catch (e) { toast('Sharing not supported here 😕'); }
  }

  global.UI = { $, $$, esc, haptic, toast, openSheet, closeSheet, sheetOpen, openModal, closeModal, modalOpen, confetti, ringSVG, animateRing, fmtMMSS, shareCard };
})(window);
