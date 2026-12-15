const state = {
  user: null,
  googleEnabled: false,
  authTab: 'signin', // 'signin' | 'register'
  authError: '',
  authSuccess: '',
  loginIdentifier: '',
  loginRole: '',
  adminTab: 'overview',
  studentTab: 'overview',
  mobileMenuOpen: false,
  adminOverview: null,
  adminExams: [],
  adminQuestionsExamId: null,
  adminQuestions: [],
  adminQuestionSearch: '',
  adminQuestionPage: 1,
  adminUsers: [],
  adminUserRoleFilter: 'STUDENT',
  adminUserSearch: '',
  adminResults: [],
  adminResultExamFilter: 'ALL',
  adminResultSearch: '',
  studentOverview: null,
  availableExams: [],
  studentExamSearch: '',
  studentExamSubject: 'ALL',
  studentExamSchedule: 'ALL',
  studentResults: [],
  studentResultSearch: '',
  studentResultStatus: 'ALL',
  adminTabLoading: false,
  studentTabLoading: false,
  adminAnalyticsUI: {
    studentMetric: 'avg',
    subjectMetric: 'avg',
    passMode: 'outcome',
    activeStudentIdx: 0,
    activeExamIdx: 0,
    activeSubjectIdx: 0,
    activePassIdx: 0
  },
  studentAnalyticsUI: {
    historyMode: 'trend',
    activeHistoryIdx: -1,
    activeSubjectIdx: 0,
    activePassIdx: 0
  },
  examSession: null // { exam, questions, answers: {}, flagged: Set, currentIndex, remainingSeconds, totalSeconds, endTimestampMs, timerId, saveTimerId, submitting }
};

function esc(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmtDate(iso) {
  if (!iso) return '—';
  return String(iso).replace('T', ' ').slice(0, 16);
}

function fmtLocalWindow(iso) {
  if (!iso) return '—';
  const d = new Date(iso.endsWith('Z') ? iso : `${iso}Z`);
  if (Number.isNaN(d.getTime())) return fmtDate(iso);
  return d.toLocaleString([], { year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function toDatetimeLocalVal(iso) {
  if (!iso) return '';
  const d = new Date(iso.endsWith('Z') ? iso : `${iso}Z`);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatCountdownMs(diffMs) {
  if (diffMs <= 0) return '00:00:00';
  const totalSec = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return days > 0
    ? `${days}d ${pad(hrs)}:${pad(mins)}:${pad(secs)}`
    : `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
}

let upcomingTickerId = null;

function syncUpcomingCountdowns(onUnlocked) {
  if (upcomingTickerId) {
    clearInterval(upcomingTickerId);
    upcomingTickerId = null;
  }
  const nodes = Array.from(document.querySelectorAll('[data-countdown-iso]'));
  if (nodes.length === 0) return;
  const update = () => {
    let unlocked = false;
    const now = Date.now();
    document.querySelectorAll('[data-countdown-iso]').forEach((el) => {
      const iso = el.dataset.countdownIso;
      const target = Date.parse(iso.endsWith('Z') ? iso : `${iso}Z`);
      const diff = target - now;
      if (diff <= 0) {
        unlocked = true;
        el.textContent = 'Opening now...';
      } else {
        el.textContent = `Starts in ${formatCountdownMs(diff)}`;
      }
    });
    if (unlocked && typeof onUnlocked === 'function') {
      clearInterval(upcomingTickerId);
      upcomingTickerId = null;
      onUnlocked();
    }
  };
  update();
  upcomingTickerId = setInterval(update, 1000);
}

function fmtTime(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const m = String(Math.floor(s / 60)).padStart(2, '0');
  const r = String(s % 60).padStart(2, '0');
  return `${m}:${r}`;
}

function fmtTimer(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const h = Math.floor(s / 3600);
  const m = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const r = String(s % 60).padStart(2, '0');
  return h > 0 ? `${String(h).padStart(2, '0')}:${m}:${r}` : `${m}:${r}`;
}

function initials(user) {
  const name = (user.fullName || '').trim();
  if (!name) return (user.username || 'U').slice(0, 1).toUpperCase();
  const parts = name.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function showToast(msg) {
  const root = document.getElementById('toast-root');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  root.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

let modalEscHandler = null;
let lastFocusedBeforeModal = null;

function closeModal() {
  if (modalEscHandler) {
    window.removeEventListener('keydown', modalEscHandler);
    modalEscHandler = null;
  }
  document.getElementById('modal-root').innerHTML = '';
  if (lastFocusedBeforeModal && typeof lastFocusedBeforeModal.focus === 'function' && lastFocusedBeforeModal.isConnected) {
    lastFocusedBeforeModal.focus();
  }
  lastFocusedBeforeModal = null;
}

function openModal(title, bodyHtml, footerHtml, wide = false, onCancel = null) {
  lastFocusedBeforeModal = document.activeElement;
  if (modalEscHandler) {
    window.removeEventListener('keydown', modalEscHandler);
  }
  const root = document.getElementById('modal-root');
  root.innerHTML = `
    <div class="modal-backdrop" id="modal-backdrop">
      <div class="modal-card ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="modal-title-heading">
        <div class="modal-header">
          <h3 id="modal-title-heading">${esc(title)}</h3>
          <button type="button" class="btn btn-outline btn-sm" id="modal-close-x" aria-label="Close modal">Close</button>
        </div>
        <div class="modal-body">${bodyHtml}</div>
        <div class="modal-footer">${footerHtml}</div>
      </div>
    </div>
  `;
  const handleDismiss = () => {
    closeModal();
    if (typeof onCancel === 'function') onCancel();
  };
  document.getElementById('modal-close-x').onclick = handleDismiss;
  document.getElementById('modal-backdrop').onclick = (e) => {
    if (e.target.id === 'modal-backdrop') handleDismiss();
  };
  modalEscHandler = (e) => {
    if (e.key === 'Escape') handleDismiss();
  };
  window.addEventListener('keydown', modalEscHandler);
}

function uiConfirm({ title = 'Confirm Action', message, confirmText = 'Confirm', cancelText = 'Cancel', danger = false }) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      closeModal();
      resolve(val);
    };
    openModal(
      title,
      `<p style="margin:0;line-height:1.6;color:var(--text-primary);">${esc(message)}</p>`,
      `<button type="button" class="btn btn-outline" id="confirm-no">${esc(cancelText)}</button><button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" id="confirm-yes">${esc(confirmText)}</button>`,
      false,
      () => { if (!settled) { settled = true; resolve(false); } }
    );
    document.getElementById('confirm-no').onclick = () => finish(false);
    const yesBtn = document.getElementById('confirm-yes');
    yesBtn.onclick = () => finish(true);
    yesBtn.focus();
  });
}

function uiAlert({ title = 'Notice', message }) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      closeModal();
      resolve();
    };
    openModal(
      title,
      `<p style="margin:0;line-height:1.6;color:var(--text-primary);">${esc(message)}</p>`,
      `<button type="button" class="btn btn-primary" id="alert-ok">OK</button>`,
      false,
      () => { if (!settled) { settled = true; resolve(); } }
    );
    const okBtn = document.getElementById('alert-ok');
    okBtn.onclick = finish;
    okBtn.focus();
  });
}

async function api(url, options = {}) {
  const opts = {
    headers: { 'Content-Type': 'application/json' },
    ...options
  };
  if (opts.body && typeof opts.body !== 'string') {
    opts.body = JSON.stringify(opts.body);
  }
  const res = await fetch(url, opts);
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  }
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res;
}

const ICONS = {
  shield: '<path d="M12 2l7 4v6c0 5-3.5 9-7 10-3.5-1-7-5-7-10V6l7-4z"/><path d="M9 12l2 2 4-4"/>',
  grad: '<path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  chart: '<path d="M3 3v18h18"/><path d="M7 16l4-4 4 3 5-6"/>',
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  exams: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
  questions: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  results: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
  profile: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
  plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
  refresh: '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  award: '<circle cx="12" cy="8" r="7"/><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/>',
  menu: '<line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/>',
  brain: '<path d="M9.5 2a3.5 3.5 0 0 0-3.2 4.9A3.5 3.5 0 0 0 4 10.2a3.5 3.5 0 0 0 1.4 2.8A3.5 3.5 0 0 0 7.5 19H9a3 3 0 0 0 3-3V4.5A2.5 2.5 0 0 0 9.5 2z"/><path d="M14.5 2a3.5 3.5 0 0 1 3.2 4.9A3.5 3.5 0 0 1 20 10.2a3.5 3.5 0 0 1-1.4 2.8A3.5 3.5 0 0 1 16.5 19H15a3 3 0 0 1-3-3V4.5A2.5 2.5 0 0 1 14.5 2z"/>'
};

function svgIcon(name, cls = 'icon') {
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}

function renderPctCell(pct) {
  const num = Math.min(100, Math.max(0, Number(pct) || 0));
  return `<div class="pct-cell"><span class="tabular-nums">${num.toFixed(1)}%</span><div class="mini-bar"><span style="width:${num}%"></span></div></div>`;
}

function renderPassFailDonut(passedCount, failedCount, passRatePct, emptyMsg) {
  const passed = Number(passedCount) || 0;
  const failed = Number(failedCount) || 0;
  const total = passed + failed;
  if (total === 0) {
    return `<div class="chart-empty">${esc(emptyMsg)}</div>`;
  }
  const r = 52;
  const c = 2 * Math.PI * r;
  const passArc = (passed / total) * c;
  const failArc = c - passArc;
  return `
    <div class="donut-wrap">
      <div class="donut-svg-box">
        <svg viewBox="0 0 132 132" width="138" height="138" aria-label="Pass and fail distribution chart">
          <circle cx="66" cy="66" r="${r}" fill="none" stroke="#E2E8F0" stroke-width="15"/>
          <circle cx="66" cy="66" r="${r}" fill="none" stroke="#059669" stroke-width="15"
            stroke-dasharray="${passArc.toFixed(2)} ${c.toFixed(2)}" transform="rotate(-90 66 66)" stroke-linecap="butt"/>
          ${failed > 0 ? `<circle cx="66" cy="66" r="${r}" fill="none" stroke="#DC2626" stroke-width="15"
            stroke-dasharray="${failArc.toFixed(2)} ${c.toFixed(2)}" stroke-dashoffset="${(-passArc).toFixed(2)}" transform="rotate(-90 66 66)" stroke-linecap="butt"/>` : ''}
        </svg>
        <div class="donut-center">
          <strong class="tabular-nums">${Math.round(Number(passRatePct) || 0)}%</strong>
          <span>Pass Rate</span>
        </div>
      </div>
      <div class="chart-legend">
        <div class="legend-item">
          <span class="legend-left"><span class="legend-dot" style="background:#059669;"></span>Passed</span>
          <strong class="tabular-nums">${passed}</strong>
        </div>
        <div class="legend-item">
          <span class="legend-left"><span class="legend-dot" style="background:#DC2626;"></span>Failed</span>
          <strong class="tabular-nums">${failed}</strong>
        </div>
        <div class="legend-item">
          <span class="legend-left"><span class="legend-dot" style="background:#2563EB;"></span>Total Attempts</span>
          <strong class="tabular-nums">${total}</strong>
        </div>
      </div>
    </div>
  `;
}

function renderSubjectBarChart(subjectBreakdown, emptyMsg) {
  const rows = Array.isArray(subjectBreakdown) ? subjectBreakdown : [];
  if (rows.length === 0) {
    return `<div class="chart-empty">${esc(emptyMsg)}</div>`;
  }
  return `
    <div class="bar-chart">
      ${rows.map((s) => {
        const pct = Math.min(100, Math.max(0, Number(s.averagePercentage) || 0));
        return `
          <div class="bar-row">
            <div class="bar-row-meta">
              <span class="bar-row-label">${esc(s.subject)}</span>
              <span class="bar-row-val tabular-nums">${pct.toFixed(1)}% avg • ${s.attempts} attempt${s.attempts === 1 ? '' : 's'}</span>
            </div>
            <div class="h-bar-track"><div class="h-bar-fill" style="width:${pct}%"></div></div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function renderScoreTrendChart(recentResults, emptyMsg, options = {}) {
  const raw = Array.isArray(recentResults) ? recentResults : [];
  const items = options.chronological ? raw.slice(-20) : raw.slice(0, 8).reverse();
  if (items.length === 0) {
    return `<div class="chart-empty">${esc(emptyMsg)}</div>`;
  }
  const w = 540;
  const h = 186;
  const padX = 34;
  const padY = 20;
  const innerW = w - padX * 2;
  const innerH = h - padY * 2 - 18;
  const activeIdx = Number.isInteger(options.activeIdx) && options.activeIdx >= 0 && options.activeIdx < items.length
    ? options.activeIdx
    : items.length - 1;
  const coords = items.map((r, i) => {
    const x = items.length === 1 ? w / 2 : padX + (i / (items.length - 1)) * innerW;
    const pct = Math.min(100, Math.max(0, Number(r.percentage) || 0));
    const y = padY + innerH - (pct / 100) * innerH;
    return { x, y, pct, r };
  });
  const linePts = coords.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPts = `${coords[0].x.toFixed(1)},${(padY + innerH).toFixed(1)} ${linePts} ${coords[coords.length - 1].x.toFixed(1)},${(padY + innerH).toFixed(1)}`;
  const interactive = Boolean(options.interactive);
  return `
    <div class="svg-chart-wrap">
      <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;display:block;min-width:290px;" aria-label="Score progression chart">
        ${[0, 50, 100].map((v) => {
          const y = padY + innerH - (v / 100) * innerH;
          return `<line x1="${padX}" y1="${y}" x2="${w - padX}" y2="${y}" stroke="#E2E8F0" stroke-dasharray="3 3"/><text x="4" y="${y + 4}" fill="#64748B" font-size="10">${v}%</text>`;
        }).join('')}
        ${coords.length > 1 ? `<polygon points="${areaPts}" fill="rgba(37, 99, 235, 0.11)"/>` : ''}
        ${coords.length > 1 ? `<polyline fill="none" stroke="#2563EB" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" points="${linePts}"/>` : ''}
        ${coords.map((p, idx) => {
          const isAct = interactive && idx === activeIdx;
          const color = p.r.passed ? '#059669' : '#DC2626';
          return `
            <g class="${interactive ? `svg-pt ${isAct ? 'is-active' : ''}` : ''}" ${interactive ? `data-trend-idx="${idx}" tabindex="0" role="button" aria-label="${esc(p.r.examTitle)} ${Math.round(p.pct)} percent"` : ''}>
              <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="15" fill="transparent"/>
              ${isAct ? `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="9" fill="rgba(37,99,235,0.16)"/>` : ''}
              <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${isAct ? '5.5' : '4.5'}" fill="#FFFFFF" stroke="${interactive ? color : '#173870'}" stroke-width="2.5"/>
              <text x="${p.x.toFixed(1)}" y="${(p.y - 10).toFixed(1)}" text-anchor="middle" fill="#0F2347" font-size="10" font-weight="700">${Math.round(p.pct)}%</text>
              <text x="${p.x.toFixed(1)}" y="${h - 4}" text-anchor="middle" fill="#64748B" font-size="9.5">#${idx + 1}</text>
            </g>
          `;
        }).join('')}
      </svg>
    </div>
  `;
}

function renderVerticalBarSvg(items, cfg) {
  if (!items || items.length === 0) {
    return `<div class="chart-empty">${esc(cfg.emptyMsg)}</div>`;
  }
  const count = items.length;
  const w = Math.max(460, count * 64);
  const h = 210;
  const padL = 36;
  const padR = 14;
  const padT = 18;
  const padB = 42;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;
  const slotW = innerW / count;
  const barW = Math.min(36, Math.max(18, slotW * 0.56));
  const maxVal = cfg.maxVal || 100;

  return `
    <div class="svg-chart-wrap">
      <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;display:block;min-width:${Math.min(460, count * 58)}px;" aria-label="${esc(cfg.ariaLabel)}">
        ${[0, 50, 100].map((pct) => {
          const valLabel = cfg.unit === '%' ? `${pct}%` : Math.round((pct / 100) * maxVal);
          const y = padT + innerH - (pct / 100) * innerH;
          return `<line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="#E2E8F0" stroke-dasharray="3 3"/><text x="4" y="${y + 4}" fill="#64748B" font-size="10">${valLabel}</text>`;
        }).join('')}
        ${items.map((item, idx) => {
          const rawVal = Math.max(0, Number(cfg.getValue(item)) || 0);
          const ratio = Math.min(1, rawVal / (maxVal || 1));
          const bh = Math.max(4, ratio * innerH);
          const bx = padL + idx * slotW + (slotW - barW) / 2;
          const by = padT + innerH - bh;
          const isAct = idx === cfg.activeIdx;
          const fill = isAct ? '#1D4ED8' : (cfg.getColor ? cfg.getColor(item) : '#3B82F6');
          const shortLbl = String(cfg.getLabel(item) || '').slice(0, 9);
          return `
            <g class="svg-bar ${isAct ? 'is-active' : ''}" data-chart-item="${esc(cfg.key)}" data-idx="${idx}" tabindex="0" role="button" aria-label="${esc(cfg.getLabel(item))}">
              <rect x="${(padL + idx * slotW).toFixed(1)}" y="${padT}" width="${slotW.toFixed(1)}" height="${innerH + padB}" fill="transparent"/>
              <rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="6" fill="${fill}"/>
              <text x="${(bx + barW / 2).toFixed(1)}" y="${(by - 5).toFixed(1)}" text-anchor="middle" fill="#0F2347" font-size="10" font-weight="700">${esc(cfg.formatTop(item))}</text>
              <text x="${(bx + barW / 2).toFixed(1)}" y="${h - 14}" text-anchor="middle" fill="${isAct ? '#0F2347' : '#64748B'}" font-size="10" font-weight="${isAct ? '700' : '600'}">${esc(shortLbl)}</text>
            </g>
          `;
        }).join('')}
      </svg>
    </div>
  `;
}

function renderMultiSegmentDonut(segments, centerValue, centerLabel, activeIdx, dataKey, emptyMsg) {
  const total = segments.reduce((sum, s) => sum + (Number(s.count) || 0), 0);
  if (total === 0) {
    return `<div class="chart-empty">${esc(emptyMsg)}</div>`;
  }
  const r = 52;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return `
    <div class="donut-wrap">
      <div class="donut-svg-box">
        <svg viewBox="0 0 132 132" width="138" height="138" aria-label="${esc(centerLabel)} distribution chart">
          <circle cx="66" cy="66" r="${r}" fill="none" stroke="#E2E8F0" stroke-width="15"/>
          ${segments.map((seg, idx) => {
            if (!seg.count) return '';
            const arc = (seg.count / total) * c;
            const segEl = `<circle class="svg-seg ${idx === activeIdx ? 'is-active' : ''}" data-chart-item="${esc(dataKey)}" data-idx="${idx}" cx="66" cy="66" r="${r}" fill="none" stroke="${seg.color}" stroke-width="${idx === activeIdx ? 18 : 15}" stroke-dasharray="${arc.toFixed(2)} ${c.toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 66 66)" stroke-linecap="butt"/>`;
            offset += arc;
            return segEl;
          }).join('')}
        </svg>
        <div class="donut-center">
          <strong class="tabular-nums">${esc(centerValue)}</strong>
          <span>${esc(centerLabel)}</span>
        </div>
      </div>
      <div class="chart-legend">
        ${segments.map((seg, idx) => `
          <div class="legend-item interactive-seg ${idx === activeIdx ? 'is-active' : ''}" data-chart-item="${esc(dataKey)}" data-idx="${idx}" tabindex="0" role="button">
            <span class="legend-left"><span class="legend-dot" style="background:${seg.color};"></span>${esc(seg.label)}</span>
            <strong class="tabular-nums">${seg.count}</strong>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function wireInteractiveAnalytics(container, key, items, renderInspector, onAction) {
  const inspector = container.querySelector(`[data-inspector="${key}"]`);
  const update = (idx) => {
    const clamped = Math.max(0, Math.min(items.length - 1, Number(idx) || 0));
    container.querySelectorAll(`[data-chart-item="${key}"]`).forEach((el) => {
      el.classList.toggle('is-active', Number(el.dataset.idx) === clamped);
    });
    if (inspector && items[clamped]) {
      inspector.innerHTML = renderInspector(items[clamped], clamped);
      const actBtn = inspector.querySelector('[data-inspector-action]');
      if (actBtn && onAction) actBtn.onclick = () => onAction(items[clamped], clamped);
    }
    return clamped;
  };
  container.querySelectorAll(`[data-chart-item="${key}"]`).forEach((el) => {
    const idx = Number(el.dataset.idx);
    const select = () => {
      update(idx);
      if (key === 'admin-student') state.adminAnalyticsUI.activeStudentIdx = idx;
      else if (key === 'admin-exam') state.adminAnalyticsUI.activeExamIdx = idx;
      else if (key === 'admin-subject') state.adminAnalyticsUI.activeSubjectIdx = idx;
      else if (key === 'admin-pass') state.adminAnalyticsUI.activePassIdx = idx;
      else if (key === 'student-subject') state.studentAnalyticsUI.activeSubjectIdx = idx;
      else if (key === 'student-pass') state.studentAnalyticsUI.activePassIdx = idx;
    };
    el.addEventListener('mouseenter', select);
    el.addEventListener('focus', select);
    el.addEventListener('click', (e) => {
      select();
      if (el.dataset.openModal === 'true' && onAction && items[idx]) {
        e.stopPropagation();
        onAction(items[idx], idx);
      }
    });
  });
  if (items.length > 0) update(0);
}

// ---------------- AUTH VIEW ----------------
function renderAuth() {
  const app = document.getElementById('app');
  const isSignIn = state.authTab === 'signin';
  app.innerHTML = `
    <div class="auth-shell">
      <aside class="auth-brand">
        <div class="brand-header">
          <div class="shield-badge">${svgIcon('shield', 'icon icon-lg')}</div>
          <div class="brand-tag">UNIVERSITY ASSESSMENT SUITE</div>
        </div>
        <h1>Online Examination<br/>Portal</h1>
        <p class="brand-sub">Sign in with your Username, Email, or University Seat Number (USN) — or create a verified student account.</p>
        <div class="feature-card">
          <div class="feature-icon">${svgIcon('lock')}</div>
          <div>
            <strong>Role-Isolated Security</strong>
            <span>Administrator Console and Student Portal protected with PBKDF2 hashing &amp; session revocation.</span>
          </div>
        </div>
        <div class="feature-card">
          <div class="feature-icon">${svgIcon('clock')}</div>
          <div>
            <strong>Server-Backed Exam Timer</strong>
            <span>Resumable progress auto-save, keyboard shortcuts, review flags, and automatic submission.</span>
          </div>
        </div>
        <div class="feature-card">
          <div class="feature-icon">${svgIcon('chart')}</div>
          <div>
            <strong>Live Analytics &amp; Breakdown</strong>
            <span>Real-time score visualizations, per-question explanations, and sanitized CSV exports.</span>
          </div>
        </div>
        <div class="brand-footer">
          <span>Online Examination System</span>
          <span>Web &amp; Java 17 Desktop</span>
        </div>
      </aside>

      <main class="auth-main">
        <div class="auth-card">
          <div class="auth-kicker">EXAMINATION PORTAL</div>
          <h2 class="auth-title">${isSignIn ? 'Sign In to Your Account' : 'Student Registration (USN)'}</h2>
          <p class="auth-sub">${isSignIn
            ? 'Enter your credentials below to continue to your workspace.'
            : 'Register with your official University Seat Number (USN) to take exams.'}</p>

          <div class="tab-switcher" role="tablist">
            <button type="button" id="tab-signin" role="tab" aria-selected="${isSignIn}" class="tab-pill ${isSignIn ? 'active' : ''}">Sign In</button>
            <button type="button" id="tab-register" role="tab" aria-selected="${!isSignIn}" class="tab-pill ${!isSignIn ? 'active' : ''}">Register with USN</button>
          </div>

          ${state.authError ? `<div class="alert alert-error">${esc(state.authError)}</div>` : ''}
          ${state.authSuccess ? `<div class="alert alert-success">${esc(state.authSuccess)}</div>` : ''}

          ${isSignIn ? renderSignInForm() : renderRegisterForm()}
        </div>
      </main>
    </div>
  `;

  document.getElementById('tab-signin').onclick = () => {
    state.authTab = 'signin';
    state.authError = '';
    renderAuth();
  };
  document.getElementById('tab-register').onclick = () => {
    state.authTab = 'register';
    state.authError = '';
    state.authSuccess = '';
    renderAuth();
  };

  if (isSignIn) bindSignInEvents();
  else bindRegisterEvents();
}

function renderSignInForm() {
  return `
    <form id="signin-form">
      <div class="field-group">
        <label for="login-role">Sign In As</label>
        <select id="login-role" class="select">
          <option value="" ${state.loginRole === '' ? 'selected' : ''}>Auto-Detect Role</option>
          <option value="STUDENT" ${state.loginRole === 'STUDENT' ? 'selected' : ''}>Student</option>
          <option value="ADMIN" ${state.loginRole === 'ADMIN' ? 'selected' : ''}>Administrator</option>
        </select>
      </div>
      <div class="field-group">
        <label for="login-id">Username, Email, or USN</label>
        <input id="login-id" class="input" type="text" value="${esc(state.loginIdentifier)}" placeholder="e.g., student_username or 1MS22CS001" required />
      </div>
      <div class="field-group">
        <label for="login-pass">Password</label>
        <input id="login-pass" class="input" type="password" placeholder="Enter your password" required />
      </div>
      <label class="checkbox-row">
        <input type="checkbox" id="login-show-pass" /> Show password
      </label>
      <button type="submit" class="btn btn-primary btn-full" style="margin-bottom:8px;">Login</button>
      <button type="button" id="btn-go-register" class="btn btn-soft btn-full">New Student? Register with USN</button>
    </form>

    ${state.googleEnabled ? `
      <div class="auth-divider"><span>OR</span></div>
      <button type="button" id="btn-google-login" class="btn btn-google btn-full">
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3.01h3.87c2.26-2.08 3.56-5.15 3.56-8.66z"/>
          <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3.01c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.96H1.28v3.1A12 12 0 0 0 12 24z"/>
          <path fill="#FBBC05" d="M5.28 14.27A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.27V6.63H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.37l4-3.1z"/>
          <path fill="#EA4335" d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.63l4 3.1C6.23 6.88 8.88 4.77 12 4.77z"/>
        </svg>
        <span>Continue with Google</span>
      </button>
    ` : ''}

    <div class="demo-box">
      <div>
        <div class="demo-box-title">Quick Student Demo Access</div>
        <div class="demo-box-info">
          <code>alice</code> / <code>1MS22CS001</code> • Password: <code>student123</code>
        </div>
      </div>
      <button type="button" id="fill-student" class="btn btn-outline btn-sm">Fill Student</button>
    </div>
  `;
}

function renderRegisterForm() {
  return `
    <form id="register-form">
      <div class="field-group">
        <label for="reg-name">Full Name</label>
        <input id="reg-name" class="input" type="text" placeholder="e.g., Jane Doe" required />
      </div>
      <div class="field-group">
        <label for="reg-usn">USN (University Seat Number)</label>
        <input id="reg-usn" class="input" type="text" placeholder="e.g., 1MS22CS045" required />
      </div>
      <div class="field-group">
        <label for="reg-email">Email Address</label>
        <input id="reg-email" class="input" type="email" placeholder="e.g., jane@university.edu" required />
      </div>
      <div class="field-group">
        <label for="reg-username">Username (optional)</label>
        <input id="reg-username" class="input" type="text" placeholder="Optional — auto-generated if blank" />
      </div>
      <div class="grid-2">
        <div class="field-group">
          <label for="reg-pass">Password</label>
          <input id="reg-pass" class="input" type="password" placeholder="Min 6 chars" required />
        </div>
        <div class="field-group">
          <label for="reg-confirm">Confirm Password</label>
          <input id="reg-confirm" class="input" type="password" placeholder="Re-enter password" required />
        </div>
      </div>
      <label class="checkbox-row">
        <input type="checkbox" id="reg-show-pass" /> Show passwords
      </label>
      <button type="submit" class="btn btn-primary btn-full" style="margin-bottom:8px;">Create Student Account</button>
      <button type="button" id="btn-back-signin" class="btn btn-outline btn-full">Back to Sign In</button>
    </form>
  `;
}

function bindSignInEvents() {
  const passEl = document.getElementById('login-pass');
  document.getElementById('login-show-pass').onchange = (e) => {
    passEl.type = e.target.checked ? 'text' : 'password';
  };
  document.getElementById('btn-go-register').onclick = () => {
    state.authTab = 'register';
    state.authError = '';
    state.authSuccess = '';
    renderAuth();
  };
  const googleBtn = document.getElementById('btn-google-login');
  if (googleBtn) {
    googleBtn.onclick = () => {
      const expectedRole = document.getElementById('login-role').value || '';
      const qs = expectedRole ? `?expectedRole=${encodeURIComponent(expectedRole)}` : '';
      window.location.href = `/api/auth/google${qs}`;
    };
  }
  document.getElementById('fill-student').onclick = () => {
    document.getElementById('login-role').value = 'STUDENT';
    document.getElementById('login-id').value = 'alice';
    document.getElementById('login-pass').value = 'student123';
  };
  document.getElementById('signin-form').onsubmit = async (e) => {
    e.preventDefault();
    state.authError = '';
    state.authSuccess = '';
    const identifier = document.getElementById('login-id').value;
    const password = document.getElementById('login-pass').value;
    const expectedRole = document.getElementById('login-role').value || null;
    state.loginIdentifier = identifier;
    state.loginRole = expectedRole || '';
    const submitBtn = e.target.querySelector('button[type="submit"]');
    const originalBtnText = submitBtn ? submitBtn.textContent : 'Login';
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Logging in...';
    }
    try {
      const data = await api('/api/auth/login', {
        method: 'POST',
        body: { identifier, password, expectedRole, withOverview: true }
      });
      state.user = data.user;
      await enterDashboard(data.overview || null);
    } catch (err) {
      state.authError = err.message;
      renderAuth();
    } finally {
      if (submitBtn && submitBtn.isConnected) {
        submitBtn.disabled = false;
        submitBtn.textContent = originalBtnText;
      }
    }
  };
}

function bindRegisterEvents() {
  document.getElementById('reg-show-pass').onchange = (e) => {
    const t = e.target.checked ? 'text' : 'password';
    document.getElementById('reg-pass').type = t;
    document.getElementById('reg-confirm').type = t;
  };
  document.getElementById('btn-back-signin').onclick = () => {
    state.authTab = 'signin';
    state.authError = '';
    renderAuth();
  };
  document.getElementById('register-form').onsubmit = async (e) => {
    e.preventDefault();
    state.authError = '';
    const submitBtn = e.target.querySelector('button[type="submit"]');
    const originalText = submitBtn ? submitBtn.textContent : 'Create Student Account';
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Creating account...';
    }
    try {
      const payload = {
        fullName: document.getElementById('reg-name').value,
        usn: document.getElementById('reg-usn').value,
        email: document.getElementById('reg-email').value,
        username: document.getElementById('reg-username').value,
        password: document.getElementById('reg-pass').value,
        confirmPassword: document.getElementById('reg-confirm').value
      };
      const data = await api('/api/auth/register', { method: 'POST', body: payload });
      state.authTab = 'signin';
      state.loginRole = 'STUDENT';
      state.loginIdentifier = data.user.usn || data.user.email;
      state.authSuccess = `Account created for ${data.user.fullName} (USN: ${data.user.usn}). Sign in below.`;
      renderAuth();
    } catch (err) {
      state.authError = err.message;
      renderAuth();
    } finally {
      if (submitBtn && submitBtn.isConnected) {
        submitBtn.disabled = false;
        submitBtn.textContent = originalText;
      }
    }
  };
}

async function enterDashboard(prefetchedOverview = null) {
  if (state.user.role === 'ADMIN') {
    state.adminTab = 'overview';
    if (prefetchedOverview) {
      state.adminOverview = prefetchedOverview;
    } else {
      await loadAdminOverview();
    }
    renderAdminDashboard();
  } else {
    state.studentTab = 'overview';
    if (prefetchedOverview) {
      state.studentOverview = prefetchedOverview;
    } else {
      await loadStudentOverview();
    }
    renderStudentDashboard();
  }
}

function resetCachedSessionData() {
  state.adminOverview = null;
  state.adminExams = [];
  state.adminQuestionsExamId = null;
  state.adminQuestions = [];
  state.adminQuestionSearch = '';
  state.adminQuestionPage = 1;
  state.adminUsers = [];
  state.adminUserRoleFilter = 'STUDENT';
  state.adminUserSearch = '';
  state.adminResults = [];
  state.adminResultExamFilter = 'ALL';
  state.adminResultSearch = '';
  state.studentOverview = null;
  state.availableExams = [];
  state.studentExamSearch = '';
  state.studentExamSubject = 'ALL';
  state.studentExamSchedule = 'ALL';
  state.studentResults = [];
  state.studentResultSearch = '';
  state.studentResultStatus = 'ALL';
  state.adminTabLoading = false;
  state.studentTabLoading = false;
  state.adminAnalyticsUI = {
    studentMetric: 'avg',
    subjectMetric: 'avg',
    passMode: 'outcome',
    activeStudentIdx: 0,
    activeExamIdx: 0,
    activeSubjectIdx: 0,
    activePassIdx: 0
  };
  state.studentAnalyticsUI = {
    historyMode: 'trend',
    activeHistoryIdx: -1,
    activeSubjectIdx: 0,
    activePassIdx: 0
  };
  if (window.MindArena) window.MindArena.resetArenaCache();
}

async function handleLogout() {
  if (state.examSession && !state.examSession.submitting) {
    const ok = await uiConfirm({
      title: 'Log Out During Active Exam',
      message: 'You have an active examination in progress. Logging out will submit your current answers first. Continue?',
      confirmText: 'Submit & Log Out',
      danger: true
    });
    if (!ok) return;
    try {
      await submitActiveExam(true, { suppressBreakdown: true });
    } catch {
      // Proceed with session logout even if background auto-submit errored
    }
  } else {
    const ok = await uiConfirm({
      title: 'Log Out',
      message: 'Are you sure you want to log out of your account?',
      confirmText: 'Log Out'
    });
    if (!ok) return;
  }
  await api('/api/auth/logout', { method: 'POST', keepalive: true }).catch(() => ({}));
  closeModal();
  clearTimeout(state.examSession?.saveTimerId);
  clearInterval(state.examSession?.timerId);
  state.examSession = null;
  state.user = null;
  state.mobileMenuOpen = false;
  state.loginIdentifier = '';
  state.loginRole = '';
  resetCachedSessionData();
  state.authTab = 'signin';
  state.authError = '';
  state.authSuccess = 'You have been logged out successfully.';
  renderAuth();
}

// ---------------- ADMIN DASHBOARD ----------------
async function loadAdminOverview() {
  state.adminOverview = await api('/api/admin/overview');
}

async function loadAdminExams() {
  const data = await api('/api/admin/exams');
  state.adminExams = data.exams;
}

async function loadAdminQuestions(examId) {
  await loadAdminExams();
  const targetExists = examId && state.adminExams.some((e) => e.id === Number(examId));
  const resolvedId = targetExists
    ? Number(examId)
    : (state.adminExams.length > 0 ? state.adminExams[0].id : null);
  state.adminQuestionsExamId = resolvedId;
  if (resolvedId) {
    const qData = await api(`/api/admin/exams/${resolvedId}/questions`);
    state.adminQuestions = qData.questions;
  } else {
    state.adminQuestions = [];
  }
}

async function loadAdminUsers() {
  const data = await api('/api/admin/users');
  state.adminUsers = data.users;
}

async function loadAdminResults() {
  const [, resData] = await Promise.all([
    loadAdminExams(),
    api('/api/admin/results')
  ]);
  state.adminResults = resData.results;
}

function hasCachedAdminTabData(tab) {
  if (tab === 'overview') return Boolean(state.adminOverview);
  if (tab === 'exams') return state.adminExams.length > 0;
  if (tab === 'questions') return state.adminExams.length > 0 && state.adminQuestionsExamId !== null;
  if (tab === 'users') return state.adminUsers.length > 0;
  if (tab === 'results') return state.adminResults.length > 0 && state.adminExams.length > 0;
  if (tab === 'arena') return false;
  return false;
}

async function switchAdminTab(tab) {
  state.adminTab = tab;
  const cached = hasCachedAdminTabData(tab);
  state.adminTabLoading = !cached;
  renderAdminDashboard();
  try {
    if (tab === 'overview') await loadAdminOverview();
    else if (tab === 'exams') await loadAdminExams();
    else if (tab === 'questions') await loadAdminQuestions(state.adminQuestionsExamId);
    else if (tab === 'users') await loadAdminUsers();
    else if (tab === 'results') await loadAdminResults();
    else if (tab === 'arena' && window.MindArena) {
      await window.MindArena.loadAdminArena({ api, user: state.user, uiAlert });
    }
  } catch (err) {
    uiAlert({ title: 'Unable to Load Section', message: err.message });
  } finally {
    if (state.user && state.user.role === 'ADMIN' && state.adminTab === tab) {
      state.adminTabLoading = false;
      renderAdminDashboard();
    }
  }
}

function renderAdminDashboard() {
  const headers = {
    overview: ['Dashboard Overview', 'Monitor examination activity, performance, and platform metrics.'],
    exams: ['Manage Examinations', 'Create, edit, publish, and organize online examinations.'],
    questions: ['Question Bank', 'Author and maintain multiple-choice questions for each exam.'],
    users: ['Student & User Management', 'Search registered students, view student details, and manage accounts.'],
    results: ['Result Management', 'View all examination results, filter by student or exam, and export CSV.'],
    arena: ['Mind Arena Analytics', 'Monitor student brain-training participation, engagement, and XP leaderboards.']
  };
  const [title, subtitle] = headers[state.adminTab];

  document.getElementById('app').innerHTML = `
    <div class="app-shell">
      <div class="mobile-bar">
        <div style="display:flex;align-items:center;gap:10px;">
          <button type="button" id="btn-mobile-menu" class="btn btn-outline btn-sm" style="background:rgba(255,255,255,0.12);color:#fff;border-color:rgba(255,255,255,0.25);">${svgIcon('menu')} <span>Menu</span></button>
          <strong>Online Exam</strong>
        </div>
        <button type="button" id="btn-mobile-logout" class="btn btn-logout-dark btn-sm">${svgIcon('logout')} <span>Log Out</span></button>
      </div>
      <div class="sidebar-backdrop ${state.mobileMenuOpen ? 'open' : ''}" id="sidebar-backdrop"></div>
      <aside class="sidebar ${state.mobileMenuOpen ? 'open' : ''}">
        <div class="sidebar-brand">
          <div class="shield-badge" style="width:38px;height:38px;">${svgIcon('shield', 'icon icon-lg')}</div>
          <div>
            <div class="sidebar-brand-title">Online Exam</div>
            <div class="sidebar-brand-sub">Administrator Console</div>
          </div>
        </div>
        <div class="sidebar-section-label">Administration</div>
        <nav class="sidebar-nav">
          <button class="nav-item ${state.adminTab === 'overview' ? 'active' : ''}" data-tab="overview">${svgIcon('dashboard')} <span>Dashboard Overview</span></button>
          <button class="nav-item ${state.adminTab === 'exams' ? 'active' : ''}" data-tab="exams">${svgIcon('exams')} <span>Manage Exams</span></button>
          <button class="nav-item ${state.adminTab === 'questions' ? 'active' : ''}" data-tab="questions">${svgIcon('questions')} <span>Question Bank</span></button>
          <button class="nav-item ${state.adminTab === 'users' ? 'active' : ''}" data-tab="users">${svgIcon('users')} <span>Student Management</span></button>
          <button class="nav-item ${state.adminTab === 'results' ? 'active' : ''}" data-tab="results">${svgIcon('results')} <span>Result Management</span></button>
          <button class="nav-item ${state.adminTab === 'arena' ? 'active' : ''}" data-tab="arena">${svgIcon('brain')} <span>Mind Arena Analytics</span></button>
        </nav>
        <div class="sidebar-user">
          <div class="user-chip">
            <div class="avatar">${esc(initials(state.user))}</div>
            <div>
              <div class="user-chip-name">${esc(state.user.fullName)}</div>
              <div class="user-chip-meta">@${esc(state.user.username)} • ADMIN</div>
            </div>
          </div>
          <button id="btn-logout" class="btn btn-logout-dark btn-full btn-sm">${svgIcon('logout')} <span>Log Out</span></button>
        </div>
      </aside>

      <div class="main-area">
        <header class="topbar">
          <div>
            <h1>${esc(title)}</h1>
            <p>${esc(subtitle)}</p>
          </div>
          <div class="topbar-actions">
            <div class="role-pill">${svgIcon('shield')} <span>${esc(state.user.fullName)} • Admin</span></div>
            <button id="btn-topbar-logout" class="btn btn-logout btn-sm">${svgIcon('logout')} <span>Log Out</span></button>
          </div>
        </header>
        <main class="content" id="admin-content"></main>
      </div>
    </div>
  `;

  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.onclick = () => {
      state.mobileMenuOpen = false;
      switchAdminTab(btn.dataset.tab);
    };
  });
  document.getElementById('btn-mobile-menu').onclick = () => {
    state.mobileMenuOpen = !state.mobileMenuOpen;
    renderAdminDashboard();
  };
  document.getElementById('sidebar-backdrop').onclick = () => {
    state.mobileMenuOpen = false;
    renderAdminDashboard();
  };
  document.getElementById('btn-mobile-logout').onclick = handleLogout;
  document.getElementById('btn-logout').onclick = handleLogout;
  document.getElementById('btn-topbar-logout').onclick = handleLogout;

  const content = document.getElementById('admin-content');
  if (state.adminTabLoading) {
    content.innerHTML = `<div class="panel-loader"><div class="boot-spinner" aria-hidden="true"></div><div>Loading ${esc(title)}...</div></div>`;
    return;
  }
  if (state.adminTab === 'overview') renderAdminOverview(content);
  else if (state.adminTab === 'exams') renderAdminExams(content);
  else if (state.adminTab === 'questions') renderAdminQuestions(content);
  else if (state.adminTab === 'users') renderAdminUsers(content);
  else if (state.adminTab === 'results') renderAdminResults(content);
  else if (state.adminTab === 'arena' && window.MindArena) window.MindArena.renderAdminArena(content, { api, user: state.user, uiAlert });
}

function renderAdminOverview(container) {
  const {
    stats,
    recentResults = [],
    subjectBreakdown = [],
    studentPerformance = [],
    examParticipation = [],
    scoreBands = { band0_39: 0, band40_59: 0, band60_79: 0, band80_100: 0 }
  } = state.adminOverview;
  const ui = state.adminAnalyticsUI;
  const passedCount = stats.passedCount ?? recentResults.filter((r) => r.passed).length;
  const failedCount = stats.failedCount ?? Math.max(0, stats.totalSubmissions - passedCount);
  const activeStudents = stats.activeStudents ?? stats.totalStudents;
  const avgMarks = Number(stats.averageMarks || 0).toFixed(1);
  const avgTotalMarks = Number(stats.averageTotalMarks || 0).toFixed(1);
  const participationRate = Number(stats.participationRate || 0).toFixed(1);

  const studentIdx = Math.min(Math.max(0, ui.activeStudentIdx), Math.max(0, studentPerformance.length - 1));
  const examIdx = Math.min(Math.max(0, ui.activeExamIdx), Math.max(0, examParticipation.length - 1));
  const subjIdx = Math.min(Math.max(0, ui.activeSubjectIdx), Math.max(0, subjectBreakdown.length - 1));

  const maxSubjAttempts = Math.max(1, ...subjectBreakdown.map((s) => Number(s.attempts) || 0));
  const maxExamAttempts = Math.max(1, ...examParticipation.map((e) => Number(e.totalAttempts) || 0));

  const passSegments = ui.passMode === 'bands'
    ? [
        { label: '80–100% Distinction', count: Number(scoreBands.band80_100) || 0, color: '#059669' },
        { label: '60–79% First Class', count: Number(scoreBands.band60_79) || 0, color: '#2563EB' },
        { label: '40–59% Pass Range', count: Number(scoreBands.band40_59) || 0, color: '#D97706' },
        { label: '0–39% Needs Review', count: Number(scoreBands.band0_39) || 0, color: '#DC2626' }
      ]
    : [
        { label: 'Passed', count: passedCount, color: '#059669' },
        { label: 'Failed', count: failedCount, color: '#DC2626' }
      ];

  container.innerHTML = `
    <div class="kpi-grid">
      <div class="stat-card">
        <div class="stat-top"><span class="stat-label">Total Students</span><span class="stat-icon">${svgIcon('users')}</span></div>
        <span class="stat-value">${stats.totalStudents}</span>
        <span class="stat-sub">${activeStudents} active learner account${activeStudents === 1 ? '' : 's'}</span>
      </div>
      <div class="stat-card">
        <div class="stat-top"><span class="stat-label">Total Examinations</span><span class="stat-icon">${svgIcon('exams')}</span></div>
        <span class="stat-value">${stats.totalExams}</span>
        <span class="stat-sub">${Math.max(0, stats.totalExams - stats.publishedExams)} unpublished draft${Math.max(0, stats.totalExams - stats.publishedExams) === 1 ? '' : 's'}</span>
      </div>
      <div class="stat-card">
        <div class="stat-top"><span class="stat-label">Active Examinations</span><span class="stat-icon">${svgIcon('check')}</span></div>
        <span class="stat-value">${stats.publishedExams}</span>
        <span class="stat-sub">Published assessments</span>
      </div>
      <div class="stat-card">
        <div class="stat-top"><span class="stat-label">Total Questions</span><span class="stat-icon">${svgIcon('questions')}</span></div>
        <span class="stat-value">${stats.totalQuestions}</span>
        <span class="stat-sub">Banked MCQ items</span>
      </div>
    </div>

    <div class="kpi-grid-3">
      <div class="stat-card">
        <div class="stat-top"><span class="stat-label">Average Marks</span><span class="stat-icon">${svgIcon('chart')}</span></div>
        <span class="stat-value">${stats.totalSubmissions > 0 ? `${avgMarks} / ${avgTotalMarks}` : '0'}</span>
        <span class="stat-sub">Mean score: ${Number(stats.averagePercentage || 0).toFixed(1)}% (${stats.totalSubmissions} submissions)</span>
      </div>
      <div class="stat-card">
        <div class="stat-top"><span class="stat-label">Pass Percentage</span><span class="stat-icon">${svgIcon('award')}</span></div>
        <span class="stat-value">${Number(stats.passRatePercentage || 0).toFixed(1)}%</span>
        <span class="stat-sub">${passedCount} passed • ${failedCount} failed</span>
      </div>
      <div class="stat-card">
        <div class="stat-top"><span class="stat-label">Examination Participation</span><span class="stat-icon">${svgIcon('results')}</span></div>
        <span class="stat-value">${participationRate}%</span>
        <span class="stat-sub">${stats.participatingStudents ?? 0} of ${stats.totalStudents} students attempted</span>
      </div>
    </div>

    <div class="charts-grid-equal">
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Student Performance</h2>
            <p class="card-subtitle">Top students ranked by ${ui.studentMetric === 'best' ? 'highest' : 'average'} examination score</p>
          </div>
          <div class="chart-tabs" role="tablist" aria-label="Student metric">
            <button type="button" class="chart-tab ${ui.studentMetric === 'avg' ? 'active' : ''}" data-admin-student-mode="avg">Avg %</button>
            <button type="button" class="chart-tab ${ui.studentMetric === 'best' ? 'active' : ''}" data-admin-student-mode="best">Best %</button>
          </div>
        </div>
        ${studentPerformance.length === 0
          ? `<div class="chart-empty">No student submissions recorded yet.</div>`
          : `<div class="bar-chart">
              ${studentPerformance.map((s, idx) => {
                const val = ui.studentMetric === 'best' ? Number(s.bestPercentage) : Number(s.averagePercentage);
                const pct = Math.min(100, Math.max(0, val || 0));
                return `
                  <div class="bar-row interactive-row ${idx === studentIdx ? 'is-active' : ''}" data-chart-item="admin-student" data-idx="${idx}" tabindex="0" role="button">
                    <div class="bar-row-meta">
                      <span class="bar-row-label">${esc(s.fullName)} ${s.usn ? `<span class="muted">(${esc(s.usn)})</span>` : ''}</span>
                      <span class="bar-row-val tabular-nums">${pct.toFixed(1)}% • ${s.attempts} attempt${s.attempts === 1 ? '' : 's'}</span>
                    </div>
                    <div class="h-bar-track"><div class="h-bar-fill" style="width:${pct}%"></div></div>
                  </div>
                `;
              }).join('')}
            </div>
            <div class="chart-inspector" data-inspector="admin-student"></div>`}
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Examination Participation</h2>
            <p class="card-subtitle">Student turnout (% of learners) and total attempts per exam</p>
          </div>
          <span class="badge badge-info">${svgIcon('users')} ${participationRate}% Turnout</span>
        </div>
        ${renderVerticalBarSvg(examParticipation, {
          key: 'admin-exam',
          emptyMsg: 'No examinations available yet.',
          ariaLabel: 'Examination participation chart',
          maxVal: 100,
          unit: '%',
          activeIdx: examIdx,
          getValue: (e) => Number(e.participationRate) || 0,
          getLabel: (e) => e.title,
          formatTop: (e) => `${Math.round(Number(e.participationRate) || 0)}%`,
          getColor: (e) => (e.published ? '#2563EB' : '#94A3B8')
        })}
        ${examParticipation.length > 0 ? `<div class="chart-inspector" data-inspector="admin-exam"></div>` : ''}
      </div>
    </div>

    <div class="charts-grid-equal">
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Pass / Fail Analysis</h2>
            <p class="card-subtitle">${ui.passMode === 'bands' ? 'Score distribution across grade tiers' : 'Overall pass vs fail ratio across graded attempts'}</p>
          </div>
          <div class="chart-tabs" role="tablist" aria-label="Pass fail mode">
            <button type="button" class="chart-tab ${ui.passMode === 'outcome' ? 'active' : ''}" data-admin-pass-mode="outcome">Pass / Fail</button>
            <button type="button" class="chart-tab ${ui.passMode === 'bands' ? 'active' : ''}" data-admin-pass-mode="bands">Score Bands</button>
          </div>
        </div>
        ${renderMultiSegmentDonut(
          passSegments,
          ui.passMode === 'bands' ? String(stats.totalSubmissions) : `${Math.round(stats.passRatePercentage)}%`,
          ui.passMode === 'bands' ? 'Submissions' : 'Pass Rate',
          Math.min(ui.activePassIdx, Math.max(0, passSegments.length - 1)),
          'admin-pass',
          'No graded submissions yet.'
        )}
        ${stats.totalSubmissions > 0 ? `<div class="chart-inspector" data-inspector="admin-pass"></div>` : ''}
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Subject-Wise Performance</h2>
            <p class="card-subtitle">Compare ${ui.subjectMetric === 'pass' ? 'pass rate' : ui.subjectMetric === 'attempts' ? 'submission volume' : 'average score'} by subject</p>
          </div>
          <div class="chart-tabs" role="tablist" aria-label="Subject metric">
            <button type="button" class="chart-tab ${ui.subjectMetric === 'avg' ? 'active' : ''}" data-admin-subj-mode="avg">Avg %</button>
            <button type="button" class="chart-tab ${ui.subjectMetric === 'pass' ? 'active' : ''}" data-admin-subj-mode="pass">Pass %</button>
            <button type="button" class="chart-tab ${ui.subjectMetric === 'attempts' ? 'active' : ''}" data-admin-subj-mode="attempts">Volume</button>
          </div>
        </div>
        ${subjectBreakdown.length === 0
          ? `<div class="chart-empty">No examination submissions recorded yet.</div>`
          : `<div class="bar-chart">
              ${subjectBreakdown.map((s, idx) => {
                const subPassPct = s.attempts ? (Number(s.passedCount || 0) / s.attempts) * 100 : 0;
                const widthPct = ui.subjectMetric === 'pass'
                  ? subPassPct
                  : ui.subjectMetric === 'attempts'
                    ? ((Number(s.attempts) || 0) / maxSubjAttempts) * 100
                    : Number(s.averagePercentage) || 0;
                const valLabel = ui.subjectMetric === 'pass'
                  ? `${subPassPct.toFixed(1)}% pass • ${s.passedCount || 0}/${s.attempts}`
                  : ui.subjectMetric === 'attempts'
                    ? `${s.attempts} attempt${s.attempts === 1 ? '' : 's'} • ${Number(s.averagePercentage).toFixed(1)}% avg`
                    : `${Number(s.averagePercentage).toFixed(1)}% avg • ${s.attempts} attempt${s.attempts === 1 ? '' : 's'}`;
                return `
                  <div class="bar-row interactive-row ${idx === subjIdx ? 'is-active' : ''}" data-chart-item="admin-subject" data-idx="${idx}" tabindex="0" role="button">
                    <div class="bar-row-meta">
                      <span class="bar-row-label">${esc(s.subject)}</span>
                      <span class="bar-row-val tabular-nums">${valLabel}</span>
                    </div>
                    <div class="h-bar-track"><div class="h-bar-fill" style="width:${Math.min(100, Math.max(0, widthPct))}%"></div></div>
                  </div>
                `;
              }).join('')}
            </div>
            <div class="chart-inspector" data-inspector="admin-subject"></div>`}
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Recent Examination Submissions</h2>
          <p class="card-subtitle">Latest student attempts with instant breakdown</p>
        </div>
        <div class="toolbar-group">
          <button class="btn btn-primary btn-sm" id="ov-go-exams">${svgIcon('exams')} <span>Manage Exams</span></button>
          <button class="btn btn-soft btn-sm" id="ov-go-results">${svgIcon('results')} <span>All Results</span></button>
        </div>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Student</th><th>USN</th><th>Exam</th><th>Score</th><th>Percentage</th><th>Status</th><th>Submitted At</th></tr></thead>
          <tbody>
            ${recentResults.length === 0 ? '<tr><td colspan="7">No submissions yet.</td></tr>' : recentResults.map((r) => `
              <tr>
                <td><strong>${esc(r.studentName)}</strong></td>
                <td>${esc(r.studentUsn || '—')}</td>
                <td>${esc(r.examTitle)}</td>
                <td>${r.score} / ${r.totalMarks}</td>
                <td>${renderPctCell(r.percentage)}</td>
                <td><span class="badge ${r.passed ? 'badge-success' : 'badge-danger'}">${r.passed ? 'PASSED' : 'FAILED'}</span></td>
                <td>${esc(fmtDate(r.submittedAt))}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-admin-student-mode]').forEach((btn) => {
    btn.onclick = () => {
      state.adminAnalyticsUI.studentMetric = btn.dataset.adminStudentMode;
      renderAdminOverview(container);
    };
  });
  container.querySelectorAll('[data-admin-pass-mode]').forEach((btn) => {
    btn.onclick = () => {
      state.adminAnalyticsUI.passMode = btn.dataset.adminPassMode;
      state.adminAnalyticsUI.activePassIdx = 0;
      renderAdminOverview(container);
    };
  });
  container.querySelectorAll('[data-admin-subj-mode]').forEach((btn) => {
    btn.onclick = () => {
      state.adminAnalyticsUI.subjectMetric = btn.dataset.adminSubjMode;
      renderAdminOverview(container);
    };
  });

  if (studentPerformance.length > 0) {
    wireInteractiveAnalytics(container, 'admin-student', studentPerformance, (s) => `
      <div class="chart-inspector-main">
        <strong>${esc(s.fullName)}</strong>
        <span class="meta-chip">Avg ${Number(s.averagePercentage).toFixed(1)}%</span>
        <span class="meta-chip">Best ${Number(s.bestPercentage).toFixed(1)}%</span>
        <span>${s.passedCount}/${s.attempts} passed</span>
      </div>
      <button type="button" class="btn btn-soft btn-sm" data-inspector-action>Student History</button>
    `, (s) => openStudentDetailsModal(s.id));
  }

  if (examParticipation.length > 0) {
    wireInteractiveAnalytics(container, 'admin-exam', examParticipation, (e) => `
      <div class="chart-inspector-main">
        <strong>${esc(e.title)}</strong>
        <span class="meta-chip">${esc(e.subject)}</span>
        <span>${e.uniqueStudents}/${stats.totalStudents} students (${Number(e.participationRate).toFixed(1)}%) • ${e.totalAttempts}/${maxExamAttempts} top attempts</span>
      </div>
      <button type="button" class="btn btn-soft btn-sm" data-inspector-action>View Participation</button>
    `, (e) => openParticipationModal(e.id));
  }

  if (stats.totalSubmissions > 0) {
    wireInteractiveAnalytics(container, 'admin-pass', passSegments, (seg) => {
      const share = stats.totalSubmissions > 0 ? ((seg.count / stats.totalSubmissions) * 100).toFixed(1) : '0.0';
      return `
        <div class="chart-inspector-main">
          <span class="legend-dot" style="background:${seg.color};"></span>
          <strong>${esc(seg.label)}</strong>
          <span>${seg.count} submission${seg.count === 1 ? '' : 's'} (${share}% of total)</span>
        </div>
        <span class="chart-inspector-hint">Hover or tap any slice to inspect</span>
      `;
    });
  }

  if (subjectBreakdown.length > 0) {
    wireInteractiveAnalytics(container, 'admin-subject', subjectBreakdown, (s) => {
      const passPct = s.attempts ? ((Number(s.passedCount || 0) / s.attempts) * 100).toFixed(1) : '0.0';
      return `
        <div class="chart-inspector-main">
          <strong>${esc(s.subject)}</strong>
          <span class="meta-chip">Avg ${Number(s.averagePercentage).toFixed(1)}%</span>
          <span class="meta-chip">Pass ${passPct}%</span>
          <span>${s.attempts} attempt${s.attempts === 1 ? '' : 's'}</span>
        </div>
        <span class="chart-inspector-hint">Hover or tap subject bars to compare</span>
      `;
    });
  }

  document.getElementById('ov-go-exams').onclick = () => switchAdminTab('exams');
  document.getElementById('ov-go-results').onclick = () => switchAdminTab('results');
}

function renderAdminExams(container) {
  const pubCount = state.adminExams.filter((e) => e.published).length;
  const draftCount = state.adminExams.length - pubCount;
  const totalQs = state.adminExams.reduce((sum, e) => sum + (Number(e.questionCount) || 0), 0);
  const totalAttempts = state.adminExams.reduce((sum, e) => sum + (Number(e.attemptCount) || 0), 0);

  container.innerHTML = `
    <div class="kpi-grid">
      <div class="stat-card"><div class="stat-top"><span class="stat-label">Total Exams</span><span class="stat-icon">${svgIcon('exams')}</span></div><span class="stat-value">${state.adminExams.length}</span></div>
      <div class="stat-card"><div class="stat-top"><span class="stat-label">Published</span><span class="stat-icon">${svgIcon('check')}</span></div><span class="stat-value">${pubCount}</span></div>
      <div class="stat-card"><div class="stat-top"><span class="stat-label">Drafts</span><span class="stat-icon">${svgIcon('clock')}</span></div><span class="stat-value">${draftCount}</span></div>
      <div class="stat-card"><div class="stat-top"><span class="stat-label">Total Attempts</span><span class="stat-icon">${svgIcon('users')}</span></div><span class="stat-value">${totalAttempts}</span><span class="stat-sub">${totalQs} total questions</span></div>
    </div>
    <div class="toolbar">
      <div class="toolbar-group"><strong>All Examinations (${state.adminExams.length})</strong></div>
      <div class="toolbar-group">
        <button class="btn btn-primary" id="btn-new-exam">${svgIcon('plus')} <span>Create Exam</span></button>
        <button class="btn btn-outline" id="btn-refresh-exams">${svgIcon('refresh')} <span>Refresh</span></button>
      </div>
    </div>
    <div class="card">
      <div class="table-wrap">
        <table>
          <thead><tr><th>ID</th><th>Title</th><th>Subject</th><th>Duration</th><th>Questions</th><th>Total / Pass</th><th>Schedule</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            ${state.adminExams.map((ex) => {
              const schedPill = ex.startsAt
                ? `<span class="badge ${ex.scheduleStatus === 'UPCOMING' ? 'badge-warning' : (ex.scheduleStatus === 'CLOSED' ? 'badge-danger' : 'badge-info')}">${ex.scheduleStatus}</span>`
                : '<span class="badge badge-info">Always Open</span>';
              return `
              <tr>
                <td>${ex.id}</td>
                <td><strong>${esc(ex.title)}</strong></td>
                <td><span class="meta-chip">${esc(ex.subject)}</span></td>
                <td>${ex.durationMinutes} min</td>
                <td>${ex.questionCount}</td>
                <td>${ex.totalMarks} / ${ex.passingMarks}</td>
                <td>${schedPill}</td>
                <td><span class="badge ${ex.published ? 'badge-success' : 'badge-warning'}">${ex.published ? 'PUBLISHED' : 'DRAFT'}</span></td>
                <td>
                  <div class="toolbar-group">
                    <button class="btn btn-soft btn-sm" data-questions="${ex.id}">Questions</button>
                    <button class="btn btn-outline btn-sm" data-marks="${ex.id}">Marks</button>
                    <button class="btn btn-outline btn-sm" data-part="${ex.id}">Participation (${ex.attemptCount})</button>
                    <button class="btn btn-outline btn-sm" data-report="${ex.id}">Report</button>
                    <button class="btn btn-outline btn-sm" data-edit="${ex.id}">Edit</button>
                    <button class="btn btn-outline btn-sm" data-toggle="${ex.id}">${ex.published ? 'Unpublish' : 'Publish'}</button>
                    <button class="btn btn-danger btn-sm" data-del="${ex.id}">Delete</button>
                  </div>
                </td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  document.getElementById('btn-new-exam').onclick = () => openExamEditorModal(null);
  document.getElementById('btn-refresh-exams').onclick = async () => { await loadAdminExams(); renderAdminDashboard(); };
  container.querySelectorAll('[data-questions]').forEach((b) => {
    b.onclick = () => {
      state.adminQuestionsExamId = Number(b.dataset.questions);
      state.adminQuestionPage = 1;
      switchAdminTab('questions');
    };
  });
  container.querySelectorAll('[data-marks]').forEach((b) => {
    b.onclick = () => openManageMarksModal(state.adminExams.find((x) => x.id === Number(b.dataset.marks)));
  });
  container.querySelectorAll('[data-part]').forEach((b) => {
    b.onclick = () => openParticipationModal(Number(b.dataset.part));
  });
  container.querySelectorAll('[data-report]').forEach((b) => {
    b.onclick = () => openExamReportModal(Number(b.dataset.report));
  });
  container.querySelectorAll('[data-edit]').forEach((b) => {
    b.onclick = () => openExamEditorModal(state.adminExams.find((x) => x.id === Number(b.dataset.edit)));
  });
  container.querySelectorAll('[data-toggle]').forEach((b) => {
    b.onclick = async () => {
      const ex = state.adminExams.find((x) => x.id === Number(b.dataset.toggle));
      try {
        await api(`/api/admin/exams/${ex.id}/publish`, { method: 'PATCH', body: { published: !ex.published } });
        showToast(ex.published ? 'Exam unpublished.' : 'Exam published!');
        await loadAdminExams();
        renderAdminDashboard();
      } catch (err) {
        uiAlert({ title: 'Publish Failed', message: err.message });
      }
    };
  });
  container.querySelectorAll('[data-del]').forEach((b) => {
    b.onclick = async () => {
      const delId = Number(b.dataset.del);
      const ok = await uiConfirm({
        title: 'Delete Examination',
        message: 'Delete this examination and all its questions/results? This cannot be undone.',
        confirmText: 'Delete Exam',
        danger: true
      });
      if (!ok) return;
      try {
        await api(`/api/admin/exams/${delId}`, { method: 'DELETE' });
        if (state.adminQuestionsExamId === delId) {
          state.adminQuestionsExamId = null;
          state.adminQuestions = [];
        }
        state.adminOverview = null;
        showToast('Exam deleted.');
        await loadAdminExams();
        renderAdminDashboard();
      } catch (err) {
        uiAlert({ title: 'Delete Failed', message: err.message });
      }
    };
  });
}

function openExamEditorModal(exam) {
  const isEdit = Boolean(exam);
  openModal(
    isEdit ? `Edit Exam — ${exam.title}` : 'Create New Examination',
    `
      <div id="exam-modal-err"></div>
      <div class="field-group"><label>Exam Title</label><input id="ex-title" class="input" value="${esc(exam?.title || '')}" /></div>
      <div class="field-group"><label>Subject</label><input id="ex-subject" class="input" value="${esc(exam?.subject || '')}" /></div>
      <div class="field-group"><label>Description</label><textarea id="ex-desc" class="textarea">${esc(exam?.description || '')}</textarea></div>
      <div class="grid-2">
        <div class="field-group"><label>Duration (minutes)</label><input id="ex-dur" type="number" class="input" value="${exam?.durationMinutes ?? 15}" /></div>
        <div class="field-group"><label>Passing Marks</label><input id="ex-pass" type="number" class="input" value="${exam?.passingMarks ?? 20}" /></div>
      </div>
      <div class="grid-2">
        <div class="field-group"><label>Scheduled Start (optional — Upcoming)</label><input id="ex-start" type="datetime-local" class="input" value="${esc(toDatetimeLocalVal(exam?.startsAt))}" /></div>
        <div class="field-group"><label>Scheduled End (optional)</label><input id="ex-end" type="datetime-local" class="input" value="${esc(toDatetimeLocalVal(exam?.endsAt))}" /></div>
      </div>
      <label class="checkbox-row"><input id="ex-multi" type="checkbox" ${exam?.allowMultipleAttempts !== false ? 'checked' : ''} /> Allow multiple attempts by students</label>
      ${isEdit ? `<label class="checkbox-row"><input id="ex-pub" type="checkbox" ${exam?.published ? 'checked' : ''} /> Published (visible to students)</label>` : ''}
    `,
    `<button class="btn btn-outline" id="ex-cancel">Cancel</button><button class="btn btn-primary" id="ex-save">${isEdit ? 'Save Changes' : 'Create Exam'}</button>`
  );
  document.getElementById('ex-cancel').onclick = closeModal;
  document.getElementById('ex-save').onclick = async () => {
    const saveBtn = document.getElementById('ex-save');
    const orig = saveBtn.textContent;
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';
    try {
      const startVal = document.getElementById('ex-start').value;
      const endVal = document.getElementById('ex-end').value;
      const payload = {
        title: document.getElementById('ex-title').value,
        subject: document.getElementById('ex-subject').value,
        description: document.getElementById('ex-desc').value,
        durationMinutes: document.getElementById('ex-dur').value,
        passingMarks: document.getElementById('ex-pass').value,
        startsAt: startVal ? new Date(startVal).toISOString() : null,
        endsAt: endVal ? new Date(endVal).toISOString() : null,
        allowMultipleAttempts: document.getElementById('ex-multi').checked,
        published: isEdit ? document.getElementById('ex-pub').checked : false
      };
      if (isEdit) {
        await api(`/api/admin/exams/${exam.id}`, { method: 'PUT', body: payload });
      } else {
        await api('/api/admin/exams', { method: 'POST', body: payload });
      }
      state.adminOverview = null;
      closeModal();
      showToast(isEdit ? 'Exam updated.' : 'Exam saved as Draft. Add questions next.');
      await loadAdminExams();
      renderAdminDashboard();
    } catch (err) {
      document.getElementById('exam-modal-err').innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`;
    } finally {
      if (saveBtn && saveBtn.isConnected) {
        saveBtn.disabled = false;
        saveBtn.textContent = orig;
      }
    }
  };
}

function openManageMarksModal(exam) {
  if (!exam) return;
  const hasQs = exam.questionCount > 0;
  const currentPerQ = hasQs ? Math.max(1, Math.round(exam.totalMarks / exam.questionCount)) : 10;
  openModal(
    `Manage Duration & Total Marks — ${exam.title}`,
    `
      <div id="mm-err"></div>
      <div class="read-only-grid" style="margin-top:0;">
        <div><div class="read-only-label">Questions</div><div class="read-only-val">${exam.questionCount}</div></div>
        <div><div class="read-only-label">Current Total Marks</div><div class="read-only-val" id="mm-preview-total">${exam.totalMarks}</div></div>
        <div><div class="read-only-label">Passing Marks</div><div class="read-only-val">${exam.passingMarks}</div></div>
      </div>
      <div class="field-group"><label>Duration (minutes, 1–300)</label><input id="mm-dur" type="number" class="input" value="${exam.durationMinutes}" /></div>
      ${hasQs
        ? `<div class="field-group"><label>Uniform Marks Per Question (1–100, scales all ${exam.questionCount} questions — leave blank to keep current marks)</label><input id="mm-perq" type="number" class="input" placeholder="e.g., ${currentPerQ} (Total = ${exam.questionCount * currentPerQ})" /></div>`
        : `<div class="field-group"><label>Target Total Marks</label><input id="mm-total" type="number" class="input" value="${exam.totalMarks}" /></div>`}
      <div class="field-group"><label>Passing Marks</label><input id="mm-pass" type="number" class="input" value="${exam.passingMarks}" /></div>
    `,
    `<button type="button" class="btn btn-outline" id="mm-cancel">Cancel</button><button type="button" class="btn btn-primary" id="mm-save">Save Settings</button>`
  );
  const perQEl = document.getElementById('mm-perq');
  if (perQEl) {
    perQEl.oninput = () => {
      const val = Number.parseInt(perQEl.value, 10);
      document.getElementById('mm-preview-total').textContent = Number.isInteger(val) && val > 0 ? `${val * exam.questionCount}` : `${exam.totalMarks}`;
    };
  }
  document.getElementById('mm-cancel').onclick = closeModal;
  document.getElementById('mm-save').onclick = async () => {
    const saveBtn = document.getElementById('mm-save');
    const orig = saveBtn.textContent;
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';
    try {
      const body = {
        durationMinutes: document.getElementById('mm-dur').value,
        passingMarks: document.getElementById('mm-pass').value,
        ...(hasQs
          ? { marksPerQuestion: document.getElementById('mm-perq').value }
          : { totalMarks: document.getElementById('mm-total').value })
      };
      await api(`/api/admin/exams/${exam.id}/marks`, { method: 'PUT', body });
      closeModal();
      showToast('Exam duration and marks updated.');
      await loadAdminExams();
      renderAdminDashboard();
    } catch (err) {
      document.getElementById('mm-err').innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`;
    } finally {
      if (saveBtn && saveBtn.isConnected) {
        saveBtn.disabled = false;
        saveBtn.textContent = orig;
      }
    }
  };
}

async function openParticipationModal(examId) {
  try {
    const { exam, summary, participants, nonParticipants } = await api(`/api/admin/exams/${examId}/participation`);
    openModal(
      `Examination Participation — ${exam.title}`,
      `
        <div class="kpi-grid" style="margin-bottom:16px;">
          <div class="stat-card"><span class="stat-label">Eligible Students</span><span class="stat-value">${summary.eligibleStudents}</span></div>
          <div class="stat-card"><span class="stat-label">Participated</span><span class="stat-value">${summary.participatedCount}</span></div>
          <div class="stat-card"><span class="stat-label">Not Attempted</span><span class="stat-value">${summary.pendingCount}</span></div>
          <div class="stat-card"><span class="stat-label">Participation Rate</span><span class="stat-value">${summary.participationRate}%</span></div>
        </div>
        <h4 style="margin:0 0 8px;color:var(--navy-dark);">Completed Students (${participants.length})</h4>
        <div class="table-wrap" style="margin-bottom:16px;">
          <table>
            <thead><tr><th>Name</th><th>USN</th><th>Attempts</th><th>Best Score</th><th>Best %</th><th>Status</th><th>Last Attempt</th></tr></thead>
            <tbody>
              ${participants.length === 0 ? '<tr><td colspan="7">No students have attempted this exam yet.</td></tr>' : participants.map((p) => `
                <tr>
                  <td><strong>${esc(p.fullName)}</strong></td>
                  <td>${esc(p.usn || p.username)}</td>
                  <td>${p.attempts}</td>
                  <td>${p.bestScore} / ${exam.totalMarks}</td>
                  <td>${renderPctCell(p.bestPercentage)}</td>
                  <td><span class="badge ${p.passed ? 'badge-success' : 'badge-danger'}">${p.passed ? 'PASSED' : 'FAILED'}</span></td>
                  <td>${esc(fmtDate(p.lastSubmittedAt))}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
        <h4 style="margin:0 0 8px;color:var(--navy-dark);">Pending / Not Yet Attempted (${nonParticipants.length})</h4>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Name</th><th>USN</th><th>Username</th><th>Email</th></tr></thead>
            <tbody>
              ${nonParticipants.length === 0 ? '<tr><td colspan="4">All active students have participated!</td></tr>' : nonParticipants.map((s) => `
                <tr>
                  <td><strong>${esc(s.fullName)}</strong></td>
                  <td>${esc(s.usn || '—')}</td>
                  <td>${esc(s.username)}</td>
                  <td>${esc(s.email)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `,
      `<button type="button" class="btn btn-soft" id="part-report-btn">${svgIcon('results')} <span>Full Report</span></button><button type="button" class="btn btn-primary" id="part-close">Close</button>`,
      true
    );
    document.getElementById('part-close').onclick = closeModal;
    document.getElementById('part-report-btn').onclick = () => openExamReportModal(examId);
  } catch (err) {
    uiAlert({ title: 'Participation Unavailable', message: err.message });
  }
}

async function openExamReportModal(examId) {
  try {
    const { exam, metrics, bands, results } = await api(`/api/admin/exams/${examId}/report`);
    const bandTotal = Math.max(1, results.length);
    const bandRows = [
      ['80% – 100% (Distinction)', bands.band80_100, '#059669'],
      ['60% – 79% (First Class)', bands.band60_79, '#2563EB'],
      ['40% – 59% (Pass / Borderline)', bands.band40_59, '#D97706'],
      ['0% – 39% (Needs Attention)', bands.band0_39, '#DC2626']
    ];
    openModal(
      `Examination Report — ${exam.title}`,
      `
        <div class="cta-banner" style="margin-bottom:16px;">
          <div>
            <h2>${esc(exam.title)}</h2>
            <p>${esc(exam.subject)} • Duration: ${exam.durationMinutes} min • Total Marks: ${exam.totalMarks} (Pass: ${exam.passingMarks})</p>
          </div>
          <span class="badge badge-info">Participation: ${metrics.participationRate}% (${metrics.participatedStudents}/${metrics.eligibleStudents})</span>
        </div>
        <div class="kpi-grid" style="margin-bottom:16px;">
          <div class="stat-card"><span class="stat-label">Submissions</span><span class="stat-value">${metrics.totalSubmissions}</span><span class="stat-sub">Avg time ${fmtTime(metrics.avgTimeSeconds)}</span></div>
          <div class="stat-card"><span class="stat-label">Average Score</span><span class="stat-value">${metrics.averagePercentage.toFixed(1)}%</span><span class="stat-sub">Pass rate: ${metrics.passRate}%</span></div>
          <div class="stat-card"><span class="stat-label">Highest Score</span><span class="stat-value">${metrics.highestPercentage.toFixed(1)}%</span></div>
          <div class="stat-card"><span class="stat-label">Lowest Score</span><span class="stat-value">${metrics.lowestPercentage.toFixed(1)}%</span></div>
        </div>
        <div class="charts-grid" style="margin-bottom:16px;">
          <div class="card">
            <h4 class="card-title" style="margin-bottom:10px;">Score Band Distribution</h4>
            <div class="bar-chart">
              ${bandRows.map(([label, cnt, color]) => `
                <div class="bar-row">
                  <div class="bar-row-meta"><span class="bar-row-label">${label}</span><span class="bar-row-val">${cnt} submission${cnt === 1 ? '' : 's'}</span></div>
                  <div class="h-bar-track"><div class="h-bar-fill" style="width:${results.length ? Math.round((cnt * 100) / bandTotal) : 0}%;background:${color};"></div></div>
                </div>
              `).join('')}
            </div>
          </div>
          <div class="card">
            <h4 class="card-title" style="margin-bottom:10px;">Pass vs Fail Outcome</h4>
            ${renderPassFailDonut(metrics.passedCount, metrics.failedCount, metrics.passRate, 'No submissions in this report yet.')}
          </div>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Rank</th><th>Student</th><th>USN</th><th>Score</th><th>Percentage</th><th>Status</th><th>Time</th><th>Submitted</th></tr></thead>
            <tbody>
              ${results.length === 0 ? '<tr><td colspan="8">No submissions recorded for this examination yet.</td></tr>' : results.map((r, i) => `
                <tr>
                  <td>#${i + 1}</td>
                  <td><strong>${esc(r.studentName)}</strong></td>
                  <td>${esc(r.studentUsn || '—')}</td>
                  <td>${r.score} / ${r.totalMarks}</td>
                  <td>${renderPctCell(r.percentage)}</td>
                  <td><span class="badge ${r.passed ? 'badge-success' : 'badge-danger'}">${r.passed ? 'PASSED' : 'FAILED'}</span></td>
                  <td>${fmtTime(r.timeTakenSeconds)}</td>
                  <td>${esc(fmtDate(r.submittedAt))}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `,
      `<a class="btn btn-soft" href="/api/admin/results/csv?examId=${exam.id}">${svgIcon('download')} <span>Download Exam CSV</span></a><button type="button" class="btn btn-outline" id="rep-print">Print Report</button><button type="button" class="btn btn-primary" id="rep-close">Close</button>`,
      true
    );
    document.getElementById('rep-print').onclick = () => window.print();
    document.getElementById('rep-close').onclick = closeModal;
  } catch (err) {
    uiAlert({ title: 'Report Generation Failed', message: err.message });
  }
}

function renderAdminQuestions(container) {
  const currentExam = state.adminExams.find((e) => e.id === state.adminQuestionsExamId);
  const query = state.adminQuestionSearch.trim().toLowerCase();
  const filtered = state.adminQuestions
    .map((q, origIdx) => ({ q, num: origIdx + 1 }))
    .filter(({ q }) => !query
      || q.questionText.toLowerCase().includes(query)
      || q.optionA.toLowerCase().includes(query)
      || q.optionB.toLowerCase().includes(query)
      || q.optionC.toLowerCase().includes(query)
      || q.optionD.toLowerCase().includes(query));

  const pageSize = 25;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  state.adminQuestionPage = Math.min(Math.max(1, state.adminQuestionPage), totalPages);
  const startIdx = (state.adminQuestionPage - 1) * pageSize;
  const pageItems = filtered.slice(startIdx, startIdx + pageSize);

  container.innerHTML = `
    <div class="toolbar">
      <div class="toolbar-group">
        <strong>Exam:</strong>
        <select id="qb-exam-select" class="select" style="width:280px;">
          ${state.adminExams.map((e) => `<option value="${e.id}" ${e.id === state.adminQuestionsExamId ? 'selected' : ''}>${esc(e.title)} (${e.questionCount} Qs)</option>`).join('')}
        </select>
        <input id="qb-search" class="input" style="width:210px;" value="${esc(state.adminQuestionSearch)}" placeholder="Search question or option..." />
        ${currentExam ? `<span class="badge badge-info">Total Marks: ${currentExam.totalMarks}</span>` : ''}
      </div>
      <div class="toolbar-group">
        <button class="btn btn-soft" id="btn-bulk-q" ${!currentExam ? 'disabled' : ''}>${svgIcon('upload')} <span>Bulk Import</span></button>
        <button class="btn btn-primary" id="btn-add-q" ${!currentExam ? 'disabled' : ''}>${svgIcon('plus')} <span>Add Question</span></button>
      </div>
    </div>
    <div class="card">
      <div class="table-wrap">
        <table>
          <thead><tr><th>#</th><th>Question</th><th>Answer Choices (Correct Highlighted)</th><th>Marks</th><th>Actions</th></tr></thead>
          <tbody>
            ${pageItems.length === 0 ? '<tr><td colspan="5">No matching questions in this examination.</td></tr>' : pageItems.map(({ q, num }) => `
              <tr>
                <td><strong>${num}</strong></td>
                <td style="max-width:320px;">
                  <strong>${esc(q.questionText)}</strong>
                  ${q.explanation ? `<div style="margin-top:4px;font-size:11.5px;color:var(--text-muted);">${esc(q.explanation)}</div>` : ''}
                </td>
                <td>
                  <div class="opt-list">
                    ${['A', 'B', 'C', 'D'].map((opt) => `<div class="opt-chip ${q.correctOption === opt ? 'correct' : ''}"><strong>${opt}.</strong> ${esc(q['option' + opt])}</div>`).join('')}
                  </div>
                </td>
                <td><span class="badge badge-info">${q.marks} pts</span></td>
                <td>
                  <div class="toolbar-group">
                    <button class="btn btn-outline btn-sm" data-qedit="${q.id}">Edit</button>
                    <button class="btn btn-danger btn-sm" data-qdel="${q.id}">Delete</button>
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      ${totalPages > 1 ? `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:12px;font-size:12px;color:var(--text-secondary);">
          <span>Showing ${startIdx + 1}–${startIdx + pageItems.length} of ${filtered.length} questions</span>
          <div class="toolbar-group">
            <button type="button" class="btn btn-outline btn-sm" id="qb-prev" ${state.adminQuestionPage <= 1 ? 'disabled' : ''}>← Prev</button>
            <span>Page ${state.adminQuestionPage} / ${totalPages}</span>
            <button type="button" class="btn btn-outline btn-sm" id="qb-next" ${state.adminQuestionPage >= totalPages ? 'disabled' : ''}>Next →</button>
          </div>
        </div>
      ` : ''}
    </div>
  `;

  const sel = document.getElementById('qb-exam-select');
  if (sel) {
    sel.onchange = async () => {
      state.adminQuestionPage = 1;
      await loadAdminQuestions(Number(sel.value));
      renderAdminDashboard();
    };
  }
  const qSearchEl = document.getElementById('qb-search');
  qSearchEl.oninput = (e) => {
    state.adminQuestionSearch = e.target.value;
    state.adminQuestionPage = 1;
    renderAdminQuestions(container);
    const next = document.getElementById('qb-search');
    next.focus();
    next.setSelectionRange(next.value.length, next.value.length);
  };
  document.getElementById('qb-prev')?.addEventListener('click', () => {
    state.adminQuestionPage -= 1;
    renderAdminQuestions(container);
  });
  document.getElementById('qb-next')?.addEventListener('click', () => {
    state.adminQuestionPage += 1;
    renderAdminQuestions(container);
  });
  document.getElementById('btn-bulk-q').onclick = () => openBulkImportModal(currentExam);
  document.getElementById('btn-add-q').onclick = () => openQuestionModal(null);
  container.querySelectorAll('[data-qedit]').forEach((b) => {
    b.onclick = () => openQuestionModal(state.adminQuestions.find((x) => x.id === Number(b.dataset.qedit)));
  });
  container.querySelectorAll('[data-qdel]').forEach((b) => {
    b.onclick = async () => {
      const ok = await uiConfirm({
        title: 'Delete Question',
        message: 'Delete this question from the exam bank?',
        confirmText: 'Delete',
        danger: true
      });
      if (!ok) return;
      try {
        await api(`/api/admin/questions/${b.dataset.qdel}`, { method: 'DELETE' });
        state.adminOverview = null;
        showToast('Question deleted.');
        await loadAdminQuestions(state.adminQuestionsExamId);
        renderAdminDashboard();
      } catch (err) {
        uiAlert({ title: 'Delete Failed', message: err.message });
      }
    };
  });
}

function openBulkImportModal(exam) {
  if (!exam) return;
  const sample = JSON.stringify([
    {
      questionText: 'Which SQL clause filters grouped rows after GROUP BY?',
      optionA: 'WHERE',
      optionB: 'HAVING',
      optionC: 'ORDER BY',
      optionD: 'DISTINCT',
      correctOption: 'B',
      marks: 10,
      explanation: 'HAVING filters aggregated groups while WHERE filters individual rows.'
    }
  ], null, 2);

  openModal(
    `Bulk Import Questions — ${exam.title}`,
    `
      <div id="bulk-err"></div>
      <p style="margin:0 0 10px;font-size:12.5px;color:var(--text-secondary);">Paste a JSON array of up to 100 question objects (<code>questionText</code>, <code>optionA</code>..<code>optionD</code>, <code>correctOption</code>, <code>marks</code>, <code>explanation</code>).</p>
      <textarea id="bulk-json" class="textarea" style="min-height:220px;font-family:ui-monospace,monospace;font-size:12px;">${esc(sample)}</textarea>
    `,
    `<button type="button" class="btn btn-outline" id="bulk-cancel">Cancel</button><button type="button" class="btn btn-primary" id="bulk-import">Import Questions</button>`,
    true
  );
  document.getElementById('bulk-cancel').onclick = closeModal;
  document.getElementById('bulk-import').onclick = async () => {
    const errEl = document.getElementById('bulk-err');
    const impBtn = document.getElementById('bulk-import');
    const orig = impBtn.textContent;
    errEl.innerHTML = '';
    impBtn.disabled = true;
    impBtn.textContent = 'Importing...';
    try {
      let parsed;
      try {
        parsed = JSON.parse(document.getElementById('bulk-json').value);
      } catch {
        throw new Error('Invalid JSON format: please verify brackets, quotes, and commas.');
      }
      const data = await api(`/api/admin/exams/${exam.id}/questions/bulk`, {
        method: 'POST',
        body: { questions: parsed }
      });
      state.adminOverview = null;
      closeModal();
      showToast(`Imported ${data.importedCount} question(s).`);
      await loadAdminQuestions(exam.id);
      renderAdminDashboard();
    } catch (err) {
      errEl.innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`;
    } finally {
      if (impBtn && impBtn.isConnected) {
        impBtn.disabled = false;
        impBtn.textContent = orig;
      }
    }
  };
}

function openQuestionModal(q) {
  const isEdit = Boolean(q);
  openModal(
    isEdit ? 'Edit Question' : 'Add New Question',
    `
      <div id="q-modal-err"></div>
      <div class="field-group"><label>Question Text</label><textarea id="q-text" class="textarea">${esc(q?.questionText || '')}</textarea></div>
      <div class="grid-2">
        <div class="field-group"><label>Option A</label><input id="q-a" class="input" value="${esc(q?.optionA || '')}" /></div>
        <div class="field-group"><label>Option B</label><input id="q-b" class="input" value="${esc(q?.optionB || '')}" /></div>
        <div class="field-group"><label>Option C</label><input id="q-c" class="input" value="${esc(q?.optionC || '')}" /></div>
        <div class="field-group"><label>Option D</label><input id="q-d" class="input" value="${esc(q?.optionD || '')}" /></div>
      </div>
      <div class="grid-2">
        <div class="field-group">
          <label>Correct Option</label>
          <select id="q-correct" class="select">
            ${['A', 'B', 'C', 'D'].map((opt) => `<option value="${opt}" ${q?.correctOption === opt ? 'selected' : ''}>${opt}</option>`).join('')}
          </select>
        </div>
        <div class="field-group"><label>Marks</label><input id="q-marks" type="number" class="input" value="${q?.marks ?? 10}" /></div>
      </div>
      <div class="field-group"><label>Explanation (shown in review)</label><textarea id="q-exp" class="textarea">${esc(q?.explanation || '')}</textarea></div>
    `,
    `<button class="btn btn-outline" id="q-cancel">Cancel</button><button class="btn btn-primary" id="q-save">${isEdit ? 'Save Question' : 'Add Question'}</button>`,
    true
  );
  document.getElementById('q-cancel').onclick = closeModal;
  document.getElementById('q-save').onclick = async () => {
    const qSaveBtn = document.getElementById('q-save');
    const orig = qSaveBtn.textContent;
    qSaveBtn.disabled = true;
    qSaveBtn.textContent = 'Saving...';
    try {
      const payload = {
        questionText: document.getElementById('q-text').value,
        optionA: document.getElementById('q-a').value,
        optionB: document.getElementById('q-b').value,
        optionC: document.getElementById('q-c').value,
        optionD: document.getElementById('q-d').value,
        correctOption: document.getElementById('q-correct').value,
        marks: document.getElementById('q-marks').value,
        explanation: document.getElementById('q-exp').value
      };
      let resData = {};
      if (isEdit) {
        resData = await api(`/api/admin/questions/${q.id}`, { method: 'PUT', body: payload });
      } else {
        await api(`/api/admin/exams/${state.adminQuestionsExamId}/questions`, { method: 'POST', body: payload });
      }
      state.adminOverview = null;
      closeModal();
      showToast(resData.unpublishedDueToMarks
        ? 'Question updated. Exam moved to Draft because passing marks exceed new total marks.'
        : (isEdit ? 'Question updated.' : 'Question added.'));
      await loadAdminQuestions(state.adminQuestionsExamId);
      renderAdminDashboard();
    } catch (err) {
      document.getElementById('q-modal-err').innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`;
    } finally {
      if (qSaveBtn && qSaveBtn.isConnected) {
        qSaveBtn.disabled = false;
        qSaveBtn.textContent = orig;
      }
    }
  };
}

function renderAdminUsers(container) {
  const q = state.adminUserSearch.trim().toLowerCase();
  const filtered = state.adminUsers.filter((u) => {
    const roleOk = state.adminUserRoleFilter === 'ALL' || u.role === state.adminUserRoleFilter;
    const searchOk = !q ||
      u.fullName.toLowerCase().includes(q) ||
      (u.usn && u.usn.toLowerCase().includes(q)) ||
      u.username.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q);
    return roleOk && searchOk;
  });

  container.innerHTML = `
    <div class="toolbar">
      <div class="toolbar-group">
        <strong>Show:</strong>
        <select id="usr-role-filter" class="select" style="width:185px;">
          <option value="STUDENT" ${state.adminUserRoleFilter === 'STUDENT' ? 'selected' : ''}>Registered Students</option>
          <option value="ALL" ${state.adminUserRoleFilter === 'ALL' ? 'selected' : ''}>All Users</option>
          <option value="ADMIN" ${state.adminUserRoleFilter === 'ADMIN' ? 'selected' : ''}>Administrators</option>
        </select>
        <input id="usr-search" class="input" style="width:240px;" value="${esc(state.adminUserSearch)}" placeholder="Search name, USN, username, email..." />
      </div>
      <div class="toolbar-group">
        <button class="btn btn-primary" id="btn-add-user">+ Add User</button>
      </div>
    </div>
    <div class="card">
      <div class="table-wrap">
        <table>
          <thead><tr><th>ID</th><th>Full Name</th><th>USN</th><th>Username</th><th>Email</th><th>Role</th><th>Attempts</th><th>Avg Score</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            ${filtered.map((u) => `
              <tr>
                <td>${u.id}</td>
                <td><strong>${esc(u.fullName)}</strong></td>
                <td>${esc(u.usn || '—')}</td>
                <td>${esc(u.username)}</td>
                <td>${esc(u.email)}</td>
                <td><span class="badge badge-info">${esc(u.role)}</span></td>
                <td>${u.role === 'STUDENT' ? `${u.attemptCount || 0} (${u.passedCount || 0} passed)` : '—'}</td>
                <td>${u.role === 'STUDENT' && (u.attemptCount || 0) > 0 ? renderPctCell(u.avgPercentage) : '—'}</td>
                <td><span class="badge ${u.active ? 'badge-success' : 'badge-danger'}">${u.active ? 'ACTIVE' : 'DISABLED'}</span></td>
                <td>
                  <div class="toolbar-group">
                    <button class="btn btn-accent btn-sm" data-udetails="${u.id}">Performance</button>
                    <button class="btn btn-soft btn-sm" data-utoggle="${u.id}">${u.active ? 'Disable' : 'Activate'}</button>
                    <button class="btn btn-outline btn-sm" data-upass="${u.id}">Reset Pass</button>
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  document.getElementById('usr-role-filter').onchange = (e) => {
    state.adminUserRoleFilter = e.target.value;
    renderAdminDashboard();
  };
  const searchEl = document.getElementById('usr-search');
  searchEl.oninput = (e) => {
    state.adminUserSearch = e.target.value;
    renderAdminUsers(container);
    const next = document.getElementById('usr-search');
    next.focus();
    next.setSelectionRange(next.value.length, next.value.length);
  };
  document.getElementById('btn-add-user').onclick = openAddUserModal;
  container.querySelectorAll('[data-udetails]').forEach((b) => {
    b.onclick = () => openStudentDetailsModal(Number(b.dataset.udetails));
  });
  container.querySelectorAll('[data-utoggle]').forEach((b) => {
    b.onclick = async () => {
      const u = state.adminUsers.find((x) => x.id === Number(b.dataset.utoggle));
      const next = !u.active;
      const ok = await uiConfirm({
        title: `${next ? 'Activate' : 'Deactivate'} Account`,
        message: `${next ? 'Activate' : 'Deactivate'} account for '${u.fullName}'?`,
        confirmText: next ? 'Activate' : 'Deactivate',
        danger: !next
      });
      if (!ok) return;
      try {
        await api(`/api/admin/users/${u.id}/active`, { method: 'PATCH', body: { active: next } });
        showToast('Account status updated.');
        await loadAdminUsers();
        renderAdminDashboard();
      } catch (err) {
        uiAlert({ title: 'Update Failed', message: err.message });
      }
    };
  });
  container.querySelectorAll('[data-upass]').forEach((b) => {
    b.onclick = () => openResetPasswordModal(state.adminUsers.find((x) => x.id === Number(b.dataset.upass)));
  });
}

function openAddUserModal() {
  openModal(
    'Create User Account',
    `
      <div id="add-usr-err"></div>
      <div class="field-group"><label>Full Name</label><input id="au-name" class="input" /></div>
      <div class="field-group"><label>USN (University Seat Number)</label><input id="au-usn" class="input" placeholder="e.g., 1MS22CS045 (optional for Admin)" /></div>
      <div class="field-group"><label>Username</label><input id="au-username" class="input" /></div>
      <div class="field-group"><label>Email</label><input id="au-email" class="input" type="email" /></div>
      <div class="field-group"><label>Role</label><select id="au-role" class="select"><option value="STUDENT">Student</option><option value="ADMIN">Administrator</option></select></div>
      <div class="grid-2">
        <div class="field-group"><label>Password (min 6 chars)</label><input id="au-pass" class="input" type="password" /></div>
        <div class="field-group"><label>Confirm Password</label><input id="au-confirm" class="input" type="password" /></div>
      </div>
    `,
    `<button class="btn btn-outline" id="au-cancel">Cancel</button><button class="btn btn-primary" id="au-save">Create User</button>`
  );
  document.getElementById('au-cancel').onclick = closeModal;
  document.getElementById('au-save').onclick = async () => {
    const btn = document.getElementById('au-save');
    const orig = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Creating...';
    try {
      await api('/api/admin/users', {
        method: 'POST',
        body: {
          fullName: document.getElementById('au-name').value,
          usn: document.getElementById('au-usn').value,
          username: document.getElementById('au-username').value,
          email: document.getElementById('au-email').value,
          role: document.getElementById('au-role').value,
          password: document.getElementById('au-pass').value,
          confirmPassword: document.getElementById('au-confirm').value
        }
      });
      state.adminOverview = null;
      closeModal();
      showToast('User created.');
      await loadAdminUsers();
      renderAdminDashboard();
    } catch (err) {
      document.getElementById('add-usr-err').innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`;
    } finally {
      if (btn && btn.isConnected) {
        btn.disabled = false;
        btn.textContent = orig;
      }
    }
  };
}

function openResetPasswordModal(u) {
  openModal(
    `Reset Password — ${u.username}`,
    `
      <div id="rp-err"></div>
      <div class="field-group"><label>New Password (min 6 chars)</label><input id="rp-pass" class="input" type="password" /></div>
      <div class="field-group"><label>Confirm New Password</label><input id="rp-confirm" class="input" type="password" /></div>
    `,
    `<button class="btn btn-outline" id="rp-cancel">Cancel</button><button class="btn btn-primary" id="rp-save">Update Password</button>`
  );
  document.getElementById('rp-cancel').onclick = closeModal;
  document.getElementById('rp-save').onclick = async () => {
    const btn = document.getElementById('rp-save');
    const orig = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Updating...';
    try {
      await api(`/api/admin/users/${u.id}/password`, {
        method: 'PUT',
        body: {
          newPassword: document.getElementById('rp-pass').value,
          confirmPassword: document.getElementById('rp-confirm').value
        }
      });
      closeModal();
      showToast(`Password updated for ${u.username}.`);
    } catch (err) {
      document.getElementById('rp-err').innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`;
    } finally {
      if (btn && btn.isConnected) {
        btn.disabled = false;
        btn.textContent = orig;
      }
    }
  };
}

async function openStudentDetailsModal(userId) {
  try {
    const { user, results } = await api(`/api/admin/users/${userId}/details`);
    const totalAttempts = results.length;
    const passedCount = results.filter((r) => r.passed).length;
    const avgPct = totalAttempts ? results.reduce((s, r) => s + r.percentage, 0) / totalAttempts : 0;
    const bestPct = totalAttempts ? Math.max(...results.map((r) => r.percentage)) : 0;

    openModal(
      `Student Details — ${user.fullName}`,
      `
        <div class="cta-banner" style="margin-bottom:14px;">
          <div>
            <h2>${esc(user.fullName)}</h2>
            <p>USN: ${esc(user.usn || 'N/A')} &nbsp;•&nbsp; Username: ${esc(user.username)} &nbsp;•&nbsp; Email: ${esc(user.email)}</p>
          </div>
          <div class="toolbar-group">
            <span class="badge badge-info">${esc(user.role)}</span>
            <span class="badge ${user.active ? 'badge-success' : 'badge-danger'}">${user.active ? 'ACTIVE' : 'DISABLED'}</span>
          </div>
        </div>
        <div class="kpi-grid" style="margin-bottom:14px;">
          <div class="stat-card"><span class="stat-label">Total Attempts</span><span class="stat-value">${totalAttempts}</span></div>
          <div class="stat-card"><span class="stat-label">Exams Passed</span><span class="stat-value">${passedCount}</span></div>
          <div class="stat-card"><span class="stat-label">Average Score</span><span class="stat-value">${avgPct.toFixed(1)}%</span></div>
          <div class="stat-card"><span class="stat-label">Best Score</span><span class="stat-value">${bestPct.toFixed(1)}%</span></div>
        </div>
        <div class="card" style="margin-bottom:14px;">
          <h4 class="card-title" style="margin-bottom:8px;">Student Score Progression</h4>
          ${renderScoreTrendChart(results, 'This student has not completed any examinations yet.')}
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Exam</th><th>Score</th><th>Percentage</th><th>Status</th><th>Time</th><th>Action</th></tr></thead>
            <tbody>
              ${results.length === 0 ? '<tr><td colspan="6">No exam attempts yet.</td></tr>' : results.map((r) => `
                <tr>
                  <td>${esc(r.examTitle)}</td>
                  <td>${r.score} / ${r.totalMarks}</td>
                  <td>${Number(r.percentage).toFixed(1)}%</td>
                  <td><span class="badge ${r.passed ? 'badge-success' : 'badge-danger'}">${r.passed ? 'PASSED' : 'FAILED'}</span></td>
                  <td>${fmtTime(r.timeTakenSeconds)}</td>
                  <td><button class="btn btn-soft btn-sm" data-sd-breakdown="${r.id}">Breakdown</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `,
      `<button class="btn btn-primary" id="sd-close">Close</button>`,
      true
    );
    document.getElementById('sd-close').onclick = closeModal;
    document.querySelectorAll('[data-sd-breakdown]').forEach((b) => {
      b.onclick = () => openResultBreakdownModal(Number(b.dataset.sdBreakdown));
    });
  } catch (err) {
    uiAlert({ title: 'Unable to Load Student Details', message: err.message });
  }
}

function renderAdminResults(container) {
  const q = state.adminResultSearch.trim().toLowerCase();
  const filtered = state.adminResults.filter((r) => {
    const examOk = state.adminResultExamFilter === 'ALL' || r.examTitle === state.adminResultExamFilter;
    const textOk = !q ||
      r.studentName.toLowerCase().includes(q) ||
      (r.studentUsn && r.studentUsn.toLowerCase().includes(q)) ||
      r.studentUsername.toLowerCase().includes(q) ||
      r.examTitle.toLowerCase().includes(q);
    return examOk && textOk;
  });

  const filteredAvg = filtered.length > 0 ? filtered.reduce((s, r) => s + Number(r.percentage || 0), 0) / filtered.length : 0;
  const filteredPassRate = filtered.length > 0 ? (filtered.filter((r) => r.passed).length * 100) / filtered.length : 0;

  const selectedExamObj = state.adminExams.find((e) => e.title === state.adminResultExamFilter);
  const csvHref = selectedExamObj ? `/api/admin/results/csv?examId=${selectedExamObj.id}` : '/api/admin/results/csv';

  container.innerHTML = `
    <div class="kpi-grid-3">
      <div class="stat-card"><div class="stat-top"><span class="stat-label">Matching Submissions</span><span class="stat-icon">${svgIcon('results')}</span></div><span class="stat-value">${filtered.length}</span></div>
      <div class="stat-card"><div class="stat-top"><span class="stat-label">Filtered Average Score</span><span class="stat-icon">${svgIcon('chart')}</span></div><span class="stat-value">${filteredAvg.toFixed(1)}%</span></div>
      <div class="stat-card"><div class="stat-top"><span class="stat-label">Filtered Pass Rate</span><span class="stat-icon">${svgIcon('award')}</span></div><span class="stat-value">${Math.round(filteredPassRate)}%</span></div>
    </div>
    <div class="toolbar">
      <div class="toolbar-group">
        <strong>Exam:</strong>
        <select id="res-exam-filter" class="select" style="width:220px;">
          <option value="ALL">All Examinations</option>
          ${state.adminExams.map((e) => `<option value="${esc(e.title)}" ${state.adminResultExamFilter === e.title ? 'selected' : ''}>${esc(e.title)}</option>`).join('')}
        </select>
        <input id="res-search" class="input" style="width:230px;" value="${esc(state.adminResultSearch)}" placeholder="Search student, USN, or exam..." />
      </div>
      <div class="toolbar-group">
        <button class="btn btn-primary" id="btn-gen-report">${svgIcon('chart')} <span>Generate Report</span></button>
        <a class="btn btn-soft" href="${csvHref}">${svgIcon('download')} <span>Export CSV</span></a>
        <button class="btn btn-outline" id="btn-refresh-res">${svgIcon('refresh')} <span>Refresh</span></button>
      </div>
    </div>
    <div class="card">
      <div class="table-wrap">
        <table>
          <thead><tr><th>ID</th><th>Student</th><th>USN</th><th>Username</th><th>Exam</th><th>Score</th><th>%</th><th>Status</th><th>Time</th><th>Submitted</th><th>Action</th></tr></thead>
          <tbody>
            ${filtered.length === 0 ? '<tr><td colspan="11">No results match your filter.</td></tr>' : filtered.map((r) => `
              <tr>
                <td>${r.id}</td>
                <td><strong>${esc(r.studentName)}</strong></td>
                <td>${esc(r.studentUsn || '—')}</td>
                <td>${esc(r.studentUsername)}</td>
                <td>${esc(r.examTitle)}</td>
                <td>${r.score} / ${r.totalMarks}</td>
                <td>${renderPctCell(r.percentage)}</td>
                <td><span class="badge ${r.passed ? 'badge-success' : 'badge-danger'}">${r.passed ? 'PASSED' : 'FAILED'}</span></td>
                <td>${fmtTime(r.timeTakenSeconds)}</td>
                <td>${esc(fmtDate(r.submittedAt))}</td>
                <td><button class="btn btn-primary btn-sm" data-breakdown="${r.id}">Breakdown</button></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  document.getElementById('res-exam-filter').onchange = (e) => {
    state.adminResultExamFilter = e.target.value;
    renderAdminDashboard();
  };
  const searchEl = document.getElementById('res-search');
  searchEl.oninput = (e) => {
    state.adminResultSearch = e.target.value;
    renderAdminResults(container);
    const next = document.getElementById('res-search');
    next.focus();
    next.setSelectionRange(next.value.length, next.value.length);
  };
  document.getElementById('btn-refresh-res').onclick = async () => { await loadAdminResults(); renderAdminDashboard(); };
  document.getElementById('btn-gen-report').onclick = () => {
    if (selectedExamObj) {
      openExamReportModal(selectedExamObj.id);
    } else if (state.adminExams.length > 0) {
      openModal(
        'Select Examination for Report',
        `<div class="field-group"><label>Choose Examination</label><select id="pick-rep-exam" class="select">${state.adminExams.map((e) => `<option value="${e.id}">${esc(e.title)} (${e.attemptCount} attempts)</option>`).join('')}</select></div>`,
        `<button type="button" class="btn btn-outline" id="pick-rep-cancel">Cancel</button><button type="button" class="btn btn-primary" id="pick-rep-go">Generate Report</button>`
      );
      document.getElementById('pick-rep-cancel').onclick = closeModal;
      document.getElementById('pick-rep-go').onclick = () => {
        const chosenId = Number(document.getElementById('pick-rep-exam').value);
        openExamReportModal(chosenId);
      };
    } else {
      uiAlert({ title: 'No Examinations', message: 'Create an examination first to generate a report.' });
    }
  };
  container.querySelectorAll('[data-breakdown]').forEach((b) => {
    b.onclick = () => openResultBreakdownModal(Number(b.dataset.breakdown));
  });
}

// ---------------- STUDENT PORTAL ----------------
async function loadStudentOverview() {
  state.studentOverview = await api('/api/overview/student');
}

async function loadAvailableExams() {
  const data = await api('/api/exams/available');
  state.availableExams = data.exams;
}

async function loadStudentResults() {
  const data = await api('/api/results/mine');
  state.studentResults = data.results;
}

function hasCachedStudentTabData(tab) {
  if (tab === 'overview') return Boolean(state.studentOverview);
  if (tab === 'exams') return state.availableExams.length > 0;
  if (tab === 'results') return state.studentResults.length > 0;
  if (tab === 'arena') return false;
  return true;
}

async function switchStudentTab(tab) {
  state.studentTab = tab;
  if (tab === 'profile') {
    state.studentTabLoading = false;
    renderStudentDashboard();
    return;
  }
  const cached = hasCachedStudentTabData(tab);
  state.studentTabLoading = !cached;
  renderStudentDashboard();
  try {
    if (tab === 'overview') await loadStudentOverview();
    else if (tab === 'exams') await loadAvailableExams();
    else if (tab === 'results') await loadStudentResults();
    else if (tab === 'arena' && window.MindArena) {
      await window.MindArena.loadStudentArena({ api, user: state.user, uiConfirm, uiAlert, showToast });
    }
  } catch (err) {
    uiAlert({ title: 'Unable to Load Section', message: err.message });
  } finally {
    if (state.user && state.user.role === 'STUDENT' && state.studentTab === tab && !state.examSession) {
      state.studentTabLoading = false;
      renderStudentDashboard();
    }
  }
}

function renderStudentDashboard() {
  if (state.examSession) {
    renderExamSession();
    return;
  }

  const headers = {
    overview: ['Student Dashboard', 'View your examination progress and recent results.'],
    exams: ['Available Examinations', 'Select a published examination to begin your timed attempt.'],
    arena: ['Mind Arena — Brain Training Zone', 'Train Your Brain. Challenge Your Limits.'],
    results: ['My Results', 'Review your scores and question-by-question answer breakdowns.'],
    profile: ['My Profile & Security', 'View your account information and update your password.']
  };
  const [title, subtitle] = headers[state.studentTab];

  document.getElementById('app').innerHTML = `
    <div class="app-shell">
      <div class="mobile-bar">
        <div style="display:flex;align-items:center;gap:10px;">
          <button type="button" id="btn-mobile-menu" class="btn btn-outline btn-sm" style="background:rgba(255,255,255,0.12);color:#fff;border-color:rgba(255,255,255,0.25);">${svgIcon('menu')} <span>Menu</span></button>
          <strong>Online Exam</strong>
        </div>
        <button type="button" id="btn-mobile-logout" class="btn btn-logout-dark btn-sm">${svgIcon('logout')} <span>Log Out</span></button>
      </div>
      <div class="sidebar-backdrop ${state.mobileMenuOpen ? 'open' : ''}" id="sidebar-backdrop"></div>
      <aside class="sidebar ${state.mobileMenuOpen ? 'open' : ''}">
        <div class="sidebar-brand">
          <div class="shield-badge" style="width:38px;height:38px;">${svgIcon('grad', 'icon icon-lg')}</div>
          <div>
            <div class="sidebar-brand-title">Online Exam</div>
            <div class="sidebar-brand-sub">Student Portal</div>
          </div>
        </div>
        <div class="sidebar-section-label">Student Workspace</div>
        <nav class="sidebar-nav">
          <button class="nav-item ${state.studentTab === 'overview' ? 'active' : ''}" data-stab="overview">${svgIcon('dashboard')} <span>Dashboard</span></button>
          <button class="nav-item ${state.studentTab === 'exams' ? 'active' : ''}" data-stab="exams">${svgIcon('exams')} <span>Available Exams</span></button>
          <button class="nav-item ${state.studentTab === 'arena' ? 'active' : ''}" data-stab="arena">${svgIcon('brain')} <span>Mind Arena</span></button>
          <button class="nav-item ${state.studentTab === 'results' ? 'active' : ''}" data-stab="results">${svgIcon('results')} <span>My Results</span></button>
          <button class="nav-item ${state.studentTab === 'profile' ? 'active' : ''}" data-stab="profile">${svgIcon('profile')} <span>My Profile</span></button>
        </nav>
        <div class="sidebar-user">
          <div class="user-chip">
            <div class="avatar">${esc(initials(state.user))}</div>
            <div>
              <div class="user-chip-name">${esc(state.user.fullName)}</div>
              <div class="user-chip-meta">${esc(state.user.usn || '@' + state.user.username)} • STUDENT</div>
            </div>
          </div>
          <button id="btn-logout" class="btn btn-logout-dark btn-full btn-sm">${svgIcon('logout')} <span>Log Out</span></button>
        </div>
      </aside>

      <div class="main-area">
        <header class="topbar">
          <div>
            <h1>${esc(title)}</h1>
            <p>${esc(subtitle)}</p>
          </div>
          <div class="topbar-actions">
            <div class="role-pill">${svgIcon('grad')} <span>${esc(state.user.fullName)}${state.user.usn ? ` • ${esc(state.user.usn)}` : ''}</span></div>
            <button id="btn-topbar-logout" class="btn btn-logout btn-sm">${svgIcon('logout')} <span>Log Out</span></button>
          </div>
        </header>
        <main class="content" id="student-content"></main>
      </div>
    </div>
  `;

  document.querySelectorAll('[data-stab]').forEach((btn) => {
    btn.onclick = () => {
      state.mobileMenuOpen = false;
      switchStudentTab(btn.dataset.stab);
    };
  });
  document.getElementById('btn-mobile-menu').onclick = () => {
    state.mobileMenuOpen = !state.mobileMenuOpen;
    renderStudentDashboard();
  };
  document.getElementById('sidebar-backdrop').onclick = () => {
    state.mobileMenuOpen = false;
    renderStudentDashboard();
  };
  document.getElementById('btn-mobile-logout').onclick = handleLogout;
  document.getElementById('btn-logout').onclick = handleLogout;
  document.getElementById('btn-topbar-logout').onclick = handleLogout;

  const content = document.getElementById('student-content');
  if (state.studentTabLoading) {
    content.innerHTML = `<div class="panel-loader"><div class="boot-spinner" aria-hidden="true"></div><div>Loading ${esc(title)}...</div></div>`;
    return;
  }
  if (state.studentTab === 'overview') renderStudentOverview(content);
  else if (state.studentTab === 'exams') renderAvailableExams(content);
  else if (state.studentTab === 'arena' && window.MindArena) window.MindArena.renderStudentArena(content, { api, user: state.user, uiConfirm, uiAlert, showToast });
  else if (state.studentTab === 'results') renderStudentResults(content);
  else if (state.studentTab === 'profile') renderStudentProfile(content);
}

function renderStudentOverview(container) {
  const {
    stats,
    recentResults = [],
    upcomingExams = [],
    performanceHistory = [],
    subjectBreakdown = []
  } = state.studentOverview;
  const ui = state.studentAnalyticsUI;
  const history = performanceHistory.length > 0 ? performanceHistory : recentResults.slice().reverse();
  const passedCount = stats.passedCount ?? recentResults.filter((r) => r.passed).length;
  const failedCount = stats.failedCount ?? Math.max(0, stats.totalSubmissions - passedCount);
  const attemptsCount = stats.distinctExamsAttempted ?? stats.totalSubmissions;
  const highestPct = Number(stats.highestPercentage || 0);
  const activeHistIdx = ui.activeHistoryIdx >= 0 && ui.activeHistoryIdx < history.length
    ? ui.activeHistoryIdx
    : Math.max(0, history.length - 1);
  const studentSegments = [
    { label: 'Passed', count: passedCount, color: '#059669' },
    { label: 'Failed', count: failedCount, color: '#DC2626' }
  ];

  container.innerHTML = `
    <div class="kpi-grid">
      <div class="stat-card">
        <div class="stat-top"><span class="stat-label">Exams Attempted</span><span class="stat-icon">${svgIcon('exams')}</span></div>
        <span class="stat-value">${attemptsCount}</span>
        <span class="stat-sub">${stats.totalSubmissions} total submission${stats.totalSubmissions === 1 ? '' : 's'} • ${stats.publishedExams} available</span>
      </div>
      <div class="stat-card">
        <div class="stat-top"><span class="stat-label">Average Score</span><span class="stat-icon">${svgIcon('chart')}</span></div>
        <span class="stat-value">${Number(stats.averagePercentage || 0).toFixed(1)}%</span>
        <span class="stat-sub">${stats.totalSubmissions > 0 ? `Mean ${Number(stats.averageScore || 0).toFixed(1)} / ${Number(stats.averageTotalMarks || 0).toFixed(1)} marks` : 'Across completed attempts'}</span>
      </div>
      <div class="stat-card">
        <div class="stat-top"><span class="stat-label">Highest Score</span><span class="stat-icon">${svgIcon('award')}</span></div>
        <span class="stat-value">${highestPct.toFixed(1)}%</span>
        <span class="stat-sub">${stats.highestExamTitle ? `${esc(stats.highestExamTitle)} (${stats.highestScore}/${stats.highestTotalMarks})` : 'Complete an exam to set peak'}</span>
      </div>
      <div class="stat-card">
        <div class="stat-top"><span class="stat-label">Pass Rate</span><span class="stat-icon">${svgIcon('check')}</span></div>
        <span class="stat-value">${Math.round(Number(stats.passRatePercentage || 0))}%</span>
        <span class="stat-sub">${passedCount} passed • ${failedCount} failed</span>
      </div>
    </div>

    <div class="cta-banner">
      <div>
        <h2>Welcome back, ${esc(state.user.fullName)}!</h2>
        <p>Launch an open examination, track upcoming countdowns, review past scores, or manage your profile.</p>
      </div>
      <div class="cta-actions">
        <button class="btn btn-accent" id="cta-exams">${svgIcon('exams')} <span>Available Exams</span></button>
        <button class="btn btn-soft" id="cta-arena">${svgIcon('brain')} <span>Mind Arena</span></button>
        <button class="btn btn-soft" id="cta-results">${svgIcon('results')} <span>Previous Results</span></button>
        <button class="btn btn-outline" id="cta-profile">${svgIcon('profile')} <span>My Profile</span></button>
      </div>
    </div>

    <div class="charts-grid">
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Performance History</h2>
            <p class="card-subtitle">${ui.historyMode === 'subject' ? 'Your average & peak scores grouped by subject' : 'Interactive score progression across your examination attempts'}</p>
          </div>
          <div class="chart-tabs" role="tablist" aria-label="Student chart view">
            <button type="button" class="chart-tab ${ui.historyMode === 'trend' ? 'active' : ''}" data-student-hist-mode="trend">Score Trend</button>
            <button type="button" class="chart-tab ${ui.historyMode === 'subject' ? 'active' : ''}" data-student-hist-mode="subject">By Subject</button>
          </div>
        </div>
        ${ui.historyMode === 'subject'
          ? (subjectBreakdown.length === 0
              ? `<div class="chart-empty">Attempt your first examination to compare subject performance.</div>`
              : `<div class="bar-chart">
                  ${subjectBreakdown.map((s, idx) => {
                    const pct = Math.min(100, Math.max(0, Number(s.averagePercentage) || 0));
                    return `
                      <div class="bar-row interactive-row ${idx === Math.min(ui.activeSubjectIdx, subjectBreakdown.length - 1) ? 'is-active' : ''}" data-chart-item="student-subject" data-idx="${idx}" tabindex="0" role="button">
                        <div class="bar-row-meta">
                          <span class="bar-row-label">${esc(s.subject)}</span>
                          <span class="bar-row-val tabular-nums">${pct.toFixed(1)}% avg • Best ${Number(s.highestPercentage || 0).toFixed(1)}%</span>
                        </div>
                        <div class="h-bar-track"><div class="h-bar-fill" style="width:${pct}%"></div></div>
                      </div>
                    `;
                  }).join('')}
                </div>
                <div class="chart-inspector" data-inspector="student-subject"></div>`)
          : `${renderScoreTrendChart(history, 'Attempt your first examination to visualize your score progression.', { interactive: true, chronological: true, activeIdx: activeHistIdx })}
             ${history.length > 0 ? `<div class="chart-inspector" id="student-history-inspector"></div>` : ''}`}
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Pass / Fail Summary</h2>
            <p class="card-subtitle">Outcome distribution across submitted attempts</p>
          </div>
          <span class="badge badge-success">${svgIcon('award')} ${Math.round(Number(stats.passRatePercentage || 0))}% Pass</span>
        </div>
        ${renderMultiSegmentDonut(
          studentSegments,
          `${Math.round(Number(stats.passRatePercentage || 0))}%`,
          'Pass Rate',
          Math.min(ui.activePassIdx, 1),
          'student-pass',
          'No completed attempts yet.'
        )}
        ${stats.totalSubmissions > 0 ? `<div class="chart-inspector" data-inspector="student-pass"></div>` : ''}
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Upcoming Scheduled Examinations</h2>
          <p class="card-subtitle">Future scheduled assessments with live open countdowns</p>
        </div>
        <button type="button" class="btn btn-soft btn-sm" id="ov-browse-open">${svgIcon('exams')} <span>Browse All Exams</span></button>
      </div>
      ${upcomingExams.length === 0
        ? `<div class="chart-empty">No upcoming scheduled exams — all ${stats.publishedExams} published assessments are currently open to start.</div>`
        : `<div class="table-wrap"><table>
            <thead><tr><th>Exam Title</th><th>Subject</th><th>Opens At</th><th>Countdown</th><th>Duration</th><th>Marks</th></tr></thead>
            <tbody>
              ${upcomingExams.map((ex) => `
                <tr>
                  <td><strong>${esc(ex.title)}</strong></td>
                  <td><span class="meta-chip">${esc(ex.subject)}</span></td>
                  <td>${esc(fmtLocalWindow(ex.startsAt))}</td>
                  <td><span class="badge badge-warning tabular-nums" data-countdown-iso="${esc(ex.startsAt)}">Starts soon</span></td>
                  <td>${ex.durationMinutes} min</td>
                  <td>${ex.totalMarks} (Pass: ${ex.passingMarks})</td>
                </tr>
              `).join('')}
            </tbody>
          </table></div>`}
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Recent Examination Results</h2>
          <p class="card-subtitle">Review your latest scores and detailed question breakdowns</p>
        </div>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Exam Title</th><th>Subject</th><th>Score</th><th>Percentage</th><th>Status</th><th>Time Taken</th><th>Submitted At</th><th>Action</th></tr></thead>
          <tbody>
            ${recentResults.length === 0 ? '<tr><td colspan="8">You have not attempted any examinations yet.</td></tr>' : recentResults.map((r) => `
              <tr>
                <td><strong>${esc(r.examTitle)}</strong></td>
                <td><span class="meta-chip">${esc(r.subject)}</span></td>
                <td>${r.score} / ${r.totalMarks}</td>
                <td>${renderPctCell(r.percentage)}</td>
                <td><span class="badge ${r.passed ? 'badge-success' : 'badge-danger'}">${r.passed ? 'PASSED' : 'FAILED'}</span></td>
                <td>${fmtTime(r.timeTakenSeconds)}</td>
                <td>${esc(fmtDate(r.submittedAt))}</td>
                <td><button class="btn btn-soft btn-sm" data-breakdown="${r.id}">Breakdown</button></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-student-hist-mode]').forEach((btn) => {
    btn.onclick = () => {
      state.studentAnalyticsUI.historyMode = btn.dataset.studentHistMode;
      renderStudentOverview(container);
    };
  });

  if (ui.historyMode === 'subject' && subjectBreakdown.length > 0) {
    wireInteractiveAnalytics(container, 'student-subject', subjectBreakdown, (s) => `
      <div class="chart-inspector-main">
        <strong>${esc(s.subject)}</strong>
        <span class="meta-chip">Avg ${Number(s.averagePercentage).toFixed(1)}%</span>
        <span class="meta-chip">Peak ${Number(s.highestPercentage || 0).toFixed(1)}%</span>
        <span>${s.passedCount || 0}/${s.attempts} passed</span>
      </div>
      <span class="chart-inspector-hint">Hover or tap subject bars to compare</span>
    `);
  } else if (ui.historyMode === 'trend' && history.length > 0) {
    const visibleHistory = history.slice(-20);
    const insp = document.getElementById('student-history-inspector');
    const setPoint = (idx) => {
      const clamped = Math.max(0, Math.min(visibleHistory.length - 1, Number(idx) || 0));
      state.studentAnalyticsUI.activeHistoryIdx = clamped;
      container.querySelectorAll('[data-trend-idx]').forEach((pt) => {
        pt.classList.toggle('is-active', Number(pt.dataset.trendIdx) === clamped);
      });
      const r = visibleHistory[clamped];
      if (insp && r) {
        insp.innerHTML = `
          <div class="chart-inspector-main">
            <strong>${esc(r.examTitle)}</strong>
            <span class="meta-chip">${esc(r.subject)}</span>
            <span>${r.score}/${r.totalMarks} (${Number(r.percentage).toFixed(1)}%)</span>
            <span class="badge ${r.passed ? 'badge-success' : 'badge-danger'}">${r.passed ? 'PASSED' : 'FAILED'}</span>
          </div>
          <button type="button" class="btn btn-soft btn-sm" id="btn-insp-breakdown">View Breakdown</button>
        `;
        document.getElementById('btn-insp-breakdown').onclick = () => openResultBreakdownModal(r.id);
      }
    };
    container.querySelectorAll('[data-trend-idx]').forEach((pt) => {
      const idx = Number(pt.dataset.trendIdx);
      pt.addEventListener('mouseenter', () => setPoint(idx));
      pt.addEventListener('focus', () => setPoint(idx));
      pt.addEventListener('click', () => setPoint(idx));
    });
    setPoint(activeHistIdx);
  }

  if (stats.totalSubmissions > 0) {
    wireInteractiveAnalytics(container, 'student-pass', studentSegments, (seg) => {
      const share = stats.totalSubmissions > 0 ? ((seg.count / stats.totalSubmissions) * 100).toFixed(1) : '0.0';
      return `
        <div class="chart-inspector-main">
          <span class="legend-dot" style="background:${seg.color};"></span>
          <strong>${esc(seg.label)}</strong>
          <span>${seg.count} attempt${seg.count === 1 ? '' : 's'} (${share}%)</span>
        </div>
        <span class="chart-inspector-hint">Hover or tap a segment to inspect</span>
      `;
    });
  }

  document.getElementById('cta-exams').onclick = () => switchStudentTab('exams');
  document.getElementById('cta-arena').onclick = () => switchStudentTab('arena');
  document.getElementById('cta-results').onclick = () => switchStudentTab('results');
  document.getElementById('cta-profile').onclick = () => switchStudentTab('profile');
  document.getElementById('ov-browse-open').onclick = () => switchStudentTab('exams');
  syncUpcomingCountdowns(async () => {
    await loadStudentOverview();
    if (state.studentTab === 'overview' && !state.examSession) renderStudentDashboard();
  });
  if (!state.user.usn) {
    const notice = document.createElement('div');
    notice.className = 'alert alert-success';
    notice.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:12px;background:var(--light-blue-bg);border-color:var(--light-blue-border);color:var(--navy-primary);';
    notice.innerHTML = '<span><strong>Complete your profile:</strong> Add your University Seat Number (USN) so it appears on your exam results and exports.</span><button type="button" class="btn btn-primary btn-sm" id="btn-add-usn-now">Add USN</button>';
    container.prepend(notice);
    document.getElementById('btn-add-usn-now').onclick = () => switchStudentTab('profile');
  }
  container.querySelectorAll('[data-breakdown]').forEach((b) => {
    b.onclick = () => openResultBreakdownModal(Number(b.dataset.breakdown));
  });
}

function renderAvailableExams(container) {
  const subjects = [...new Set(state.availableExams.map((e) => e.subject))].sort();
  const q = state.studentExamSearch.trim().toLowerCase();
  const filtered = state.availableExams.filter((ex) => {
    const subjOk = state.studentExamSubject === 'ALL' || ex.subject === state.studentExamSubject;
    const sched = ex.scheduleStatus || 'OPEN';
    const schedOk = state.studentExamSchedule === 'ALL' || sched === state.studentExamSchedule;
    const textOk = !q || ex.title.toLowerCase().includes(q) || ex.subject.toLowerCase().includes(q);
    return subjOk && schedOk && textOk;
  });

  container.innerHTML = `
    <div class="toolbar">
      <div class="toolbar-group">
        <strong>Filter:</strong>
        <select id="stu-ex-sched" class="select" style="width:155px;">
          <option value="ALL">All Schedules</option>
          <option value="OPEN" ${state.studentExamSchedule === 'OPEN' ? 'selected' : ''}>Open Now</option>
          <option value="UPCOMING" ${state.studentExamSchedule === 'UPCOMING' ? 'selected' : ''}>Upcoming</option>
          <option value="CLOSED" ${state.studentExamSchedule === 'CLOSED' ? 'selected' : ''}>Closed</option>
        </select>
        <select id="stu-ex-subject" class="select" style="width:190px;">
          <option value="ALL">All Subjects (${state.availableExams.length})</option>
          ${subjects.map((s) => `<option value="${esc(s)}" ${state.studentExamSubject === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}
        </select>
        <input id="stu-ex-search" class="input" style="width:210px;" value="${esc(state.studentExamSearch)}" placeholder="Search exam title or subject..." />
      </div>
      <div class="toolbar-group">
        <button type="button" class="btn btn-outline btn-sm" id="btn-ref-avexams">${svgIcon('refresh')} <span>Refresh</span></button>
      </div>
    </div>
    <div class="exam-grid">
      ${filtered.length === 0 ? '<div class="card">No published examinations match your filter.</div>' : filtered.map((ex) => {
        const blocked = !ex.allowMultipleAttempts && ex.alreadyAttempted;
        const sched = ex.scheduleStatus || 'OPEN';
        let statusBadge = `<span class="badge ${ex.allowMultipleAttempts ? 'badge-info' : 'badge-warning'}">${ex.allowMultipleAttempts ? 'Retakes Allowed' : 'Single Attempt'}</span>`;
        if (sched === 'UPCOMING') {
          statusBadge = `<span class="badge badge-warning tabular-nums" data-countdown-iso="${esc(ex.startsAt)}">Upcoming</span>`;
        } else if (sched === 'CLOSED') {
          statusBadge = '<span class="badge badge-danger">Window Closed</span>';
        }
        return `
          <div class="exam-card">
            <div style="display:flex;justify-content:space-between;align-items:start;gap:8px;">
              <h3>${esc(ex.title)}</h3>
              ${statusBadge}
            </div>
            <div class="exam-meta">
              <span class="meta-chip">${esc(ex.subject)}</span>
              <span class="meta-chip">${ex.questionCount} Questions</span>
              <span class="meta-chip">${ex.durationMinutes} min</span>
              <span class="meta-chip">Pass: ${ex.passingMarks}/${ex.totalMarks}</span>
            </div>
            ${ex.startsAt ? `<div style="font-size:11.5px;color:var(--text-muted);">Window: ${esc(fmtLocalWindow(ex.startsAt))}${ex.endsAt ? ` → ${esc(fmtLocalWindow(ex.endsAt))}` : ''}</div>` : ''}
            <p style="margin:0;color:var(--text-secondary);font-size:12.5px;">${esc(ex.description || 'Timed online assessment.')}</p>
            <div style="margin-top:auto;padding-top:8px;">
              ${blocked
                ? '<span class="badge badge-success">Already Completed (Single Attempt)</span>'
                : sched === 'UPCOMING'
                  ? `<button class="btn btn-outline btn-full" disabled>Scheduled (${esc(fmtLocalWindow(ex.startsAt))})</button>`
                  : sched === 'CLOSED'
                    ? '<button class="btn btn-outline btn-full" disabled>Examination Closed</button>'
                    : `<button class="btn btn-primary btn-full" data-start-exam="${ex.id}" ${ex.questionCount <= 0 ? 'disabled' : ''}>Start Examination</button>`}
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;

  document.getElementById('stu-ex-sched').onchange = (e) => {
    state.studentExamSchedule = e.target.value;
    renderAvailableExams(container);
  };
  document.getElementById('stu-ex-subject').onchange = (e) => {
    state.studentExamSubject = e.target.value;
    renderAvailableExams(container);
  };
  const exSearchEl = document.getElementById('stu-ex-search');
  exSearchEl.oninput = (e) => {
    state.studentExamSearch = e.target.value;
    renderAvailableExams(container);
    const next = document.getElementById('stu-ex-search');
    next.focus();
    next.setSelectionRange(next.value.length, next.value.length);
  };
  document.getElementById('btn-ref-avexams').onclick = async () => {
    await loadAvailableExams();
    renderStudentDashboard();
  };
  container.querySelectorAll('[data-start-exam]').forEach((btn) => {
    btn.onclick = () => {
      const ex = state.availableExams.find((x) => x.id === Number(btn.dataset.startExam));
      openExamInstructionsModal(ex);
    };
  });
  syncUpcomingCountdowns(async () => {
    await loadAvailableExams();
    if (state.studentTab === 'exams' && !state.examSession) renderStudentDashboard();
  });
}

function setExamSaveIndicator(text, saving = false) {
  const el = document.getElementById('exam-save-status');
  if (!el) return;
  el.textContent = text;
  el.classList.toggle('saving', saving);
}

async function flushProgressSave() {
  const s = state.examSession;
  if (!s || s.submitting) return;
  clearTimeout(s.saveTimerId);
  s.saveTimerId = null;
  setExamSaveIndicator('Saving...', true);
  try {
    const res = await api(`/api/exams/${s.exam.id}/progress`, {
      method: 'PUT',
      keepalive: true,
      body: { answers: s.answers, flagged: [...s.flagged] }
    });
    if (res && res.expired) {
      await submitActiveExam(true);
      return;
    }
    const t = new Date().toTimeString().slice(0, 8);
    s.lastSavedLabel = `Saved ${t}`;
    setExamSaveIndicator(s.lastSavedLabel, false);
  } catch {
    setExamSaveIndicator('Retrying save...', true);
  }
}

function scheduleProgressSave(immediate = false) {
  const s = state.examSession;
  if (!s || s.submitting) return;
  clearTimeout(s.saveTimerId);
  if (immediate) {
    flushProgressSave();
    return;
  }
  setExamSaveIndicator('Auto-saving...', true);
  s.saveTimerId = setTimeout(() => {
    flushProgressSave();
  }, 250);
}

let examKeyHandler = null;

function openExamInstructionsModal(ex) {
  openModal(
    `Exam Instructions — ${ex.title}`,
    `
      <p>Please review the examination rules before starting the countdown timer:</p>
      <ul style="line-height:1.7;color:var(--text-secondary);">
        <li><strong>Subject:</strong> ${esc(ex.subject)}</li>
        <li><strong>Total Questions:</strong> ${ex.questionCount} multiple-choice questions</li>
        <li><strong>Duration:</strong> ${ex.durationMinutes} minutes (auto-submits when timer reaches 00:00)</li>
        <li><strong>Marks:</strong> ${ex.totalMarks} total marks (${ex.passingMarks} required to pass)</li>
        <li><strong>Attempts:</strong> ${ex.allowMultipleAttempts ? 'Multiple attempts allowed' : 'Single attempt only'}</li>
        <li><strong>Shortcuts &amp; Auto-Save:</strong> Selections save automatically to the database. Keys <code>A–D</code> select, <code>←</code>/<code>→</code> navigate, and <code>M</code> or <code>F</code> marks for review.</li>
      </ul>
    `,
    `<button class="btn btn-outline" id="inst-cancel">Cancel</button><button class="btn btn-primary" id="inst-begin">Begin Exam Now</button>`
  );
  document.getElementById('inst-cancel').onclick = closeModal;
  document.getElementById('inst-begin').onclick = async () => {
    const beginBtn = document.getElementById('inst-begin');
    if (beginBtn) { beginBtn.disabled = true; beginBtn.textContent = 'Starting...'; }
    try {
      const data = await api(`/api/exams/${ex.id}/start`, { method: 'POST' });
      closeModal();
      const attempt = data.attempt || {};
      const totalSeconds = data.exam.durationMinutes * 60;
      const remainingSeconds = attempt.remainingSeconds !== undefined ? Number(attempt.remainingSeconds) : totalSeconds;
      const endTimestampMs = Date.now() + remainingSeconds * 1000;
      state.examSession = {
        exam: data.exam,
        questions: data.questions,
        answers: attempt.answers && typeof attempt.answers === 'object' ? { ...attempt.answers } : {},
        flagged: new Set(Array.isArray(attempt.flagged) ? attempt.flagged.map(Number) : []),
        navFilter: 'ALL',
        currentIndex: 0,
        totalSeconds,
        remainingSeconds,
        endTimestampMs,
        lastSavedLabel: attempt.resumed ? 'Restored saved answers' : 'Auto-save active',
        submitting: false,
        saveTimerId: null,
        timerId: null
      };
      if (attempt.resumed) {
        showToast('Resumed your active attempt with saved answers.');
      }
      if (remainingSeconds <= 0) {
        renderExamSession();
        await submitActiveExam(true);
        return;
      }
      state.examSession.timerId = setInterval(() => {
        if (!state.examSession || state.examSession.submitting) return;
        const left = Math.max(0, Math.ceil((state.examSession.endTimestampMs - Date.now()) / 1000));
        state.examSession.remainingSeconds = left;
        const timerEl = document.getElementById('exam-timer-pill');
        if (timerEl) {
          const timeTextEl = document.getElementById('exam-timer-text');
          if (timeTextEl) timeTextEl.textContent = fmtTimer(left);
          else timerEl.textContent = fmtTimer(left);
          timerEl.classList.toggle('urgent', left <= 60);
          timerEl.classList.toggle('warning', left > 60 && left <= 300);
        }
        if (left <= 0) {
          submitActiveExam(true);
        }
      }, 500);
      renderExamSession();
    } catch (err) {
      closeModal();
      uiAlert({ title: 'Unable to Start Exam', message: err.message });
    }
  };
}

function openSubmitConfirmationModal() {
  const s = state.examSession;
  if (!s || s.submitting) return;
  const total = s.questions.length;
  const answeredIndices = [];
  const unansweredIndices = [];
  const flaggedIndices = [];
  s.questions.forEach((item, idx) => {
    const ans = s.answers[item.id] || s.answers[String(item.id)];
    if (ans) answeredIndices.push(idx);
    else unansweredIndices.push(idx);
    if (s.flagged.has(item.id)) flaggedIndices.push(idx);
  });

  openModal(
    'Review & Submit Examination',
    `
      <div class="submit-summary-grid">
        <div class="submit-stat-box"><strong>${total}</strong><span>Questions</span></div>
        <div class="submit-stat-box"><strong>${answeredIndices.length}</strong><span>Answered</span></div>
        <div class="submit-stat-box"><strong>${unansweredIndices.length}</strong><span>Unanswered</span></div>
        <div class="submit-stat-box"><strong>${flaggedIndices.length}</strong><span>For Review</span></div>
      </div>
      ${unansweredIndices.length > 0 || flaggedIndices.length > 0
        ? `<div class="alert alert-error" style="background:var(--warning-bg);border-color:var(--warning-border);color:var(--warning-text);">
            <strong>Attention before submitting:</strong>
            ${unansweredIndices.length > 0 ? `You still have <strong>${unansweredIndices.length}</strong> unanswered question(s). ` : ''}
            ${flaggedIndices.length > 0 ? `You marked <strong>${flaggedIndices.length}</strong> question(s) for review.` : ''}
            <div style="margin-top:8px;font-size:12px;">Click any question below to jump back and review:</div>
            <div class="jump-pill-row">
              ${unansweredIndices.slice(0, 10).map((idx) => `<button type="button" class="jump-pill" data-jump-q="${idx}">Q${idx + 1} (Unanswered)</button>`).join('')}
              ${flaggedIndices.filter((idx) => !unansweredIndices.includes(idx)).slice(0, 8).map((idx) => `<button type="button" class="jump-pill" data-jump-q="${idx}">Q${idx + 1} (Review)</button>`).join('')}
            </div>
          </div>`
        : `<div class="alert alert-success">All ${total} questions are answered! Time remaining: <strong>${fmtTimer(s.remainingSeconds)}</strong>.</div>`}
      <p style="margin:0;color:var(--text-secondary);font-size:13px;">Once submitted, your responses are immediately graded and stored, and cannot be modified.</p>
    `,
    `<button type="button" class="btn btn-outline" id="sub-back">Back to Exam</button><button type="button" class="btn btn-success" id="sub-confirm">${svgIcon('check')} <span>Confirm &amp; Submit</span></button>`
  );

  document.querySelectorAll('[data-jump-q]').forEach((btn) => {
    btn.onclick = () => {
      s.currentIndex = Number(btn.dataset.jumpQ);
      closeModal();
      renderExamSession();
    };
  });
  document.getElementById('sub-back').onclick = closeModal;
  document.getElementById('sub-confirm').onclick = async () => {
    const btn = document.getElementById('sub-confirm');
    if (btn) { btn.disabled = true; btn.textContent = 'Submitting...'; }
    closeModal();
    await submitActiveExam(false);
  };
}

function renderExamSession() {
  const s = state.examSession;
  if (!s) return;
  const q = s.questions[s.currentIndex];
  const selected = s.answers[q.id] || s.answers[String(q.id)] || null;
  const isFlagged = s.flagged.has(q.id);
  const answeredCount = s.questions.reduce((acc, item) => acc + ((s.answers[item.id] || s.answers[String(item.id)]) ? 1 : 0), 0);
  const unansweredCount = Math.max(0, s.questions.length - answeredCount);
  const flaggedCount = s.flagged.size;
  const progressPct = s.questions.length > 0 ? Math.round((answeredCount * 100) / s.questions.length) : 0;
  const timerStateCls = s.remainingSeconds <= 60 ? 'urgent' : (s.remainingSeconds <= 300 ? 'warning' : '');
  const navFilter = s.navFilter || 'ALL';
  const isLastQuestion = s.currentIndex >= s.questions.length - 1;

  const filteredNavItems = s.questions
    .map((item, idx) => ({ item, idx, ans: Boolean(s.answers[item.id] || s.answers[String(item.id)]), flag: s.flagged.has(item.id) }))
    .filter((entry) => {
      if (navFilter === 'UNANSWERED') return !entry.ans;
      if (navFilter === 'ANSWERED') return entry.ans;
      if (navFilter === 'REVIEW') return entry.flag;
      return true;
    });

  document.getElementById('app').innerHTML = `
    <div class="exam-session-shell">
      <header class="exam-session-header">
        <div class="exam-title-group">
          <div class="exam-meta-line">
            <span>${esc(s.exam.subject)}</span>
            <span>•</span>
            <span>${esc(state.user.fullName)}${state.user.usn ? ` (${esc(state.user.usn)})` : ''}</span>
            <span class="exam-save-pill" id="exam-save-status">${esc(s.lastSavedLabel || 'Auto-save ready')}</span>
          </div>
          <div class="exam-main-title">${esc(s.exam.title)}</div>
        </div>
        <div class="toolbar-group">
          <div id="exam-timer-pill" class="timer-pill ${timerStateCls}" aria-live="polite" title="Time remaining">
            ${svgIcon('clock')}
            <span id="exam-timer-text" class="tabular-nums">${fmtTimer(s.remainingSeconds)}</span>
          </div>
          <button type="button" id="btn-exam-fullscreen" class="btn btn-outline btn-sm" style="background:rgba(255,255,255,0.08);color:#fff;border-color:rgba(147,197,253,0.3);">${document.fullscreenElement ? 'Exit Full Screen' : 'Focus Mode'}</button>
          <button type="button" id="btn-submit-exam" class="btn btn-success">${svgIcon('check')} <span>Submit Exam</span></button>
          <button type="button" id="btn-exam-logout" class="btn btn-logout-dark btn-sm">${svgIcon('logout')} <span>Exit</span></button>
        </div>
      </header>
      <div class="exam-progress-bar" aria-label="Completion progress ${progressPct}%">
        <div class="exam-progress-fill" style="width:${progressPct}%"></div>
      </div>

      <main class="exam-session-body">
        <section class="card exam-question-card" aria-label="Active question workspace">
          <div class="exam-q-head">
            <div class="exam-q-badges">
              <span class="badge badge-info">Question ${s.currentIndex + 1} of ${s.questions.length}</span>
              <span class="meta-chip">${q.marks} Mark${q.marks === 1 ? '' : 's'}</span>
              <span class="badge ${selected ? 'badge-success' : 'badge-warning'}">${selected ? `Answered (${selected})` : 'Unanswered'}</span>
              ${isFlagged ? `<span class="badge badge-warning">${svgIcon('flag')} Marked for Review</span>` : ''}
            </div>
            <button type="button" id="btn-flag-q" class="btn ${isFlagged ? 'btn-soft' : 'btn-outline'} btn-sm">${svgIcon('flag')} <span>${isFlagged ? 'Marked for Review' : 'Mark for Review'}</span></button>
          </div>

          <h2 class="exam-question-text">${esc(q.questionText)}</h2>

          <div role="radiogroup" aria-label="Answer choices">
            ${['A', 'B', 'C', 'D'].map((opt) => {
              const isChosen = selected === opt;
              return `
                <button type="button" role="radio" aria-checked="${isChosen ? 'true' : 'false'}" class="option-item ${isChosen ? 'selected' : ''}" data-opt="${opt}">
                  <span class="option-left">
                    <span class="opt-key">${opt}</span>
                    <span>${esc(q['option' + opt])}</span>
                  </span>
                  ${isChosen ? `<span class="option-check">Selected</span>` : ''}
                </button>
              `;
            }).join('')}
          </div>

          <div class="exam-q-footer">
            <div class="toolbar-group">
              <button type="button" id="btn-prev-q" class="btn btn-outline" ${s.currentIndex === 0 ? 'disabled' : ''}>← Previous</button>
              <button type="button" id="btn-clear-q" class="btn btn-outline btn-sm" ${!selected ? 'disabled' : ''}>Clear Answer</button>
            </div>
            <div class="toolbar-group">
              ${isLastQuestion
                ? `<button type="button" id="btn-last-submit" class="btn btn-success">${svgIcon('check')} <span>Review &amp; Submit →</span></button>`
                : `<button type="button" id="btn-next-q" class="btn btn-primary">Next Question →</button>`}
            </div>
          </div>

          <div class="kbd-hint-row">
            <span>Shortcuts:</span>
            <span><kbd>A–D</kbd> or <kbd>1–4</kbd> Select/Modify</span>
            <span><kbd>←</kbd> <kbd>→</kbd> Previous / Next</span>
            <span><kbd>M</kbd> / <kbd>F</kbd> Mark Review</span>
            <span><kbd>C</kbd> Clear</span>
          </div>
        </section>

        <aside class="card exam-nav-panel" aria-label="Question navigation panel">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <h3 style="margin:0;color:var(--navy-dark);font-size:15px;">Question Navigator</h3>
            <span class="meta-chip tabular-nums">${progressPct}% Done</span>
          </div>

          <div class="nav-summary-grid">
            <div class="nav-stat-chip answered"><span>Answered</span><strong class="tabular-nums">${answeredCount}</strong></div>
            <div class="nav-stat-chip unanswered"><span>Unanswered</span><strong class="tabular-nums">${unansweredCount}</strong></div>
            <div class="nav-stat-chip flagged"><span>Review</span><strong class="tabular-nums">${flaggedCount}</strong></div>
            <div class="nav-stat-chip"><span>Total</span><strong class="tabular-nums">${s.questions.length}</strong></div>
          </div>

          <div class="nav-filter-row" role="tablist" aria-label="Filter question grid">
            ${[
              ['ALL', `All (${s.questions.length})`],
              ['UNANSWERED', `Skip (${unansweredCount})`],
              ['REVIEW', `Review (${flaggedCount})`],
              ['ANSWERED', `Done (${answeredCount})`]
            ].map(([key, label]) => `<button type="button" class="nav-filter-btn ${navFilter === key ? 'active' : ''}" data-nav-filter="${key}">${label}</button>`).join('')}
          </div>

          ${filteredNavItems.length === 0
            ? `<div class="chart-empty" style="padding:16px 10px;">No questions match this filter.</div>`
            : `<div class="nav-grid">
                ${filteredNavItems.map(({ item, idx, ans, flag }) => {
                  const cls = [
                    'q-dot',
                    ans ? 'answered' : '',
                    flag ? 'flagged' : '',
                    idx === s.currentIndex ? 'current' : ''
                  ].filter(Boolean).join(' ');
                  return `<button type="button" class="${cls}" data-nav="${idx}" aria-label="Question ${idx + 1}${ans ? ' answered' : ' unanswered'}${flag ? ' marked for review' : ''}">${idx + 1}</button>`;
                }).join('')}
              </div>`}

          <div class="nav-legend-row">
            <span><span class="badge badge-success">■</span> Answered</span>
            <span><span class="badge badge-info" style="background:#fff;border-color:var(--border-strong);color:var(--text-secondary);">□</span> Unanswered</span>
            <span><span class="badge badge-warning">★</span> Review</span>
            <span><span class="badge badge-info">▣</span> Current</span>
          </div>

          <button type="button" id="btn-nav-submit-exam" class="btn btn-success btn-full" style="margin-top:14px;">${svgIcon('check')} <span>Submit Examination</span></button>
        </aside>
      </main>
    </div>
  `;

  if (examKeyHandler) {
    window.removeEventListener('keydown', examKeyHandler);
  }
  examKeyHandler = (e) => {
    if (!state.examSession || state.examSession.submitting || document.getElementById('modal-root').innerHTML !== '') return;
    if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    const keyMap = { '1': 'A', '2': 'B', '3': 'C', '4': 'D', a: 'A', b: 'B', c: 'C', d: 'D' };
    const k = e.key.toLowerCase();
    if (keyMap[k]) {
      s.answers[q.id] = keyMap[k];
      scheduleProgressSave(false);
      renderExamSession();
    } else if (e.key === 'ArrowLeft' && s.currentIndex > 0) {
      s.currentIndex -= 1;
      renderExamSession();
    } else if (e.key === 'ArrowRight' && s.currentIndex < s.questions.length - 1) {
      s.currentIndex += 1;
      renderExamSession();
    } else if (k === 'f' || k === 'm') {
      if (s.flagged.has(q.id)) s.flagged.delete(q.id);
      else s.flagged.add(q.id);
      scheduleProgressSave(false);
      renderExamSession();
    } else if (k === 'c' && (s.answers[q.id] || s.answers[String(q.id)])) {
      delete s.answers[q.id];
      delete s.answers[String(q.id)];
      scheduleProgressSave(false);
      renderExamSession();
    }
  };
  window.addEventListener('keydown', examKeyHandler);

  document.querySelectorAll('[data-opt]').forEach((el) => {
    el.onclick = () => {
      s.answers[q.id] = el.dataset.opt;
      scheduleProgressSave(false);
      renderExamSession();
    };
  });
  document.getElementById('btn-clear-q').onclick = () => {
    delete s.answers[q.id];
    delete s.answers[String(q.id)];
    scheduleProgressSave(false);
    renderExamSession();
  };
  document.getElementById('btn-flag-q').onclick = () => {
    if (s.flagged.has(q.id)) s.flagged.delete(q.id);
    else s.flagged.add(q.id);
    scheduleProgressSave(false);
    renderExamSession();
  };
  document.getElementById('btn-prev-q').onclick = () => {
    if (s.currentIndex > 0) {
      s.currentIndex -= 1;
      if (s.saveTimerId) flushProgressSave();
      renderExamSession();
    }
  };
  const nextBtn = document.getElementById('btn-next-q');
  if (nextBtn) {
    nextBtn.onclick = () => {
      if (s.currentIndex < s.questions.length - 1) {
        s.currentIndex += 1;
        if (s.saveTimerId) flushProgressSave();
        renderExamSession();
      }
    };
  }
  const lastSubmitBtn = document.getElementById('btn-last-submit');
  if (lastSubmitBtn) {
    lastSubmitBtn.onclick = openSubmitConfirmationModal;
  }
  document.querySelectorAll('[data-nav-filter]').forEach((btn) => {
    btn.onclick = () => {
      s.navFilter = btn.dataset.navFilter;
      renderExamSession();
    };
  });
  document.querySelectorAll('[data-nav]').forEach((b) => {
    b.onclick = () => {
      s.currentIndex = Number(b.dataset.nav);
      if (s.saveTimerId) flushProgressSave();
      renderExamSession();
    };
  });
  document.getElementById('btn-submit-exam').onclick = openSubmitConfirmationModal;
  document.getElementById('btn-nav-submit-exam').onclick = openSubmitConfirmationModal;
  document.getElementById('btn-exam-fullscreen').onclick = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
      renderExamSession();
    } catch {
      showToast('Fullscreen mode is blocked by browser permissions.', true);
    }
  };
  document.getElementById('btn-exam-logout').onclick = handleLogout;
}

async function submitActiveExam(autoSubmitted, opts = {}) {
  const s = state.examSession;
  if (!s || s.submitting) return;
  s.submitting = true;
  clearTimeout(s.saveTimerId);
  clearInterval(s.timerId);
  if (examKeyHandler) {
    window.removeEventListener('keydown', examKeyHandler);
    examKeyHandler = null;
  }
  const submitBtn = document.getElementById('btn-submit-exam');
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = autoSubmitted ? 'Auto-Submitting...' : 'Submitting...';
  }
  const elapsed = Math.max(0, s.totalSeconds - Math.max(0, s.remainingSeconds));
  try {
    const data = await api(`/api/exams/${s.exam.id}/submit`, {
      method: 'POST',
      body: { answers: s.answers, timeTakenSeconds: elapsed }
    });
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    state.examSession = null;
    if (opts.suppressBreakdown) {
      return;
    }
    state.studentTab = 'results';
    await loadStudentResults();
    renderStudentDashboard();
    showToast(autoSubmitted ? 'Time expired — exam automatically submitted and saved!' : 'Examination submitted and graded!');
    openResultBreakdownModal(data.result.id);
  } catch (err) {
    s.submitting = false;
    renderExamSession();
    uiAlert({ title: 'Submission Error', message: err.message });
  }
}

function renderStudentResults(container) {
  const q = state.studentResultSearch.trim().toLowerCase();
  const filtered = state.studentResults.filter((r) => {
    const statusOk = state.studentResultStatus === 'ALL'
      || (state.studentResultStatus === 'PASSED' && r.passed)
      || (state.studentResultStatus === 'FAILED' && !r.passed);
    const textOk = !q || r.examTitle.toLowerCase().includes(q) || r.subject.toLowerCase().includes(q);
    return statusOk && textOk;
  });
  const avgPct = filtered.length > 0 ? filtered.reduce((s, r) => s + Number(r.percentage || 0), 0) / filtered.length : 0;
  const passedCnt = filtered.filter((r) => r.passed).length;

  container.innerHTML = `
    <div class="kpi-grid-3">
      <div class="stat-card"><div class="stat-top"><span class="stat-label">Matching Attempts</span><span class="stat-icon">${svgIcon('results')}</span></div><span class="stat-value">${filtered.length}</span></div>
      <div class="stat-card"><div class="stat-top"><span class="stat-label">Average Score</span><span class="stat-icon">${svgIcon('chart')}</span></div><span class="stat-value">${avgPct.toFixed(1)}%</span></div>
      <div class="stat-card"><div class="stat-top"><span class="stat-label">Passed Attempts</span><span class="stat-icon">${svgIcon('award')}</span></div><span class="stat-value">${passedCnt}</span></div>
    </div>
    <div class="toolbar">
      <div class="toolbar-group">
        <strong>Filter:</strong>
        <select id="stu-res-status" class="select" style="width:160px;">
          <option value="ALL">All Statuses</option>
          <option value="PASSED" ${state.studentResultStatus === 'PASSED' ? 'selected' : ''}>Passed</option>
          <option value="FAILED" ${state.studentResultStatus === 'FAILED' ? 'selected' : ''}>Failed</option>
        </select>
        <input id="stu-res-search" class="input" style="width:220px;" value="${esc(state.studentResultSearch)}" placeholder="Search exam or subject..." />
      </div>
      <div class="toolbar-group">
        <button class="btn btn-outline btn-sm" id="btn-ref-myres">${svgIcon('refresh')} <span>Refresh</span></button>
      </div>
    </div>
    <div class="card">
      <div class="table-wrap">
        <table>
          <thead><tr><th>ID</th><th>Exam Title</th><th>Subject</th><th>Score</th><th>Percentage</th><th>Correct/Wrong</th><th>Status</th><th>Time</th><th>Submitted At</th><th>Action</th></tr></thead>
          <tbody>
            ${filtered.length === 0 ? '<tr><td colspan="10">No examination results match your filter.</td></tr>' : filtered.map((r) => `
              <tr>
                <td>${r.id}</td>
                <td><strong>${esc(r.examTitle)}</strong></td>
                <td><span class="meta-chip">${esc(r.subject)}</span></td>
                <td>${r.score} / ${r.totalMarks}</td>
                <td>${renderPctCell(r.percentage)}</td>
                <td>${r.correctCount} ✓ / ${r.wrongCount} ✗ / ${r.unansweredCount} —</td>
                <td><span class="badge ${r.passed ? 'badge-success' : 'badge-danger'}">${r.passed ? 'PASSED' : 'FAILED'}</span></td>
                <td>${fmtTime(r.timeTakenSeconds)}</td>
                <td>${esc(fmtDate(r.submittedAt))}</td>
                <td><button class="btn btn-primary btn-sm" data-breakdown="${r.id}">Answer Breakdown</button></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
  document.getElementById('stu-res-status').onchange = (e) => {
    state.studentResultStatus = e.target.value;
    renderStudentResults(container);
  };
  const rSearchEl = document.getElementById('stu-res-search');
  rSearchEl.oninput = (e) => {
    state.studentResultSearch = e.target.value;
    renderStudentResults(container);
    const next = document.getElementById('stu-res-search');
    next.focus();
    next.setSelectionRange(next.value.length, next.value.length);
  };
  document.getElementById('btn-ref-myres').onclick = async () => { await loadStudentResults(); renderStudentDashboard(); };
  container.querySelectorAll('[data-breakdown]').forEach((b) => {
    b.onclick = () => openResultBreakdownModal(Number(b.dataset.breakdown));
  });
}

function renderStudentProfile(container) {
  const u = state.user;
  const needsPassSetup = Boolean(u.needsPasswordSetup);
  container.innerHTML = `
    <div class="profile-hero">
      <div class="profile-identity">
        <div class="avatar-lg">${esc(initials(u))}</div>
        <div>
          <h2 style="margin:0 0 4px;font-size:19px;color:var(--navy-dark);">${esc(u.fullName)}</h2>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;font-size:12.5px;color:var(--text-secondary);">
            <span>${esc(u.email)}</span>
            <span class="badge badge-info">${u.usn ? `USN: ${esc(u.usn)}` : 'USN Pending'}</span>
            <span class="badge badge-success">ACTIVE STUDENT</span>
          </div>
        </div>
      </div>
      <div class="toolbar-group">
        <button type="button" id="btn-hero-exams" class="btn btn-soft btn-sm">${svgIcon('exams')} <span>Available Exams</span></button>
      </div>
    </div>

    <div class="grid-2" style="gap:18px;align-items:start;">
      <div class="card">
        <h2 class="card-title" style="margin-bottom:4px;">Personal &amp; Academic Identity</h2>
        <p style="margin:0 0 16px;font-size:12px;color:var(--text-secondary);">Keep your University Seat Number (USN) and contact email current.</p>
        <div id="prof-msg"></div>
        <form id="profile-form">
          <div class="field-group"><label>Full Name</label><input id="prof-name" class="input" value="${esc(u.fullName)}" required /></div>
          <div class="field-group"><label>USN (University Seat Number)</label><input id="prof-usn" class="input" value="${esc(u.usn || '')}" placeholder="e.g., 1MS22CS045" /></div>
          <div class="field-group"><label>Email Address</label><input id="prof-email" class="input" type="email" value="${esc(u.email)}" required /></div>
          <div class="read-only-grid">
            <div>
              <div class="read-only-label">Username</div>
              <div class="read-only-val">${esc(u.username)}</div>
            </div>
            <div>
              <div class="read-only-label">Role</div>
              <div class="read-only-val">Student</div>
            </div>
            <div>
              <div class="read-only-label">Member Since</div>
              <div class="read-only-val">${esc(fmtDate(u.createdAt))}</div>
            </div>
          </div>
          <button type="submit" class="btn btn-primary">${svgIcon('check')} <span>Save Profile Changes</span></button>
        </form>
      </div>

      <div class="card">
        <h2 class="card-title" style="margin-bottom:16px;">${needsPassSetup ? 'Set Account Password' : 'Password &amp; Session Security'}</h2>
        <div id="pass-msg"></div>
        <form id="password-form">
          ${needsPassSetup
            ? '<p style="margin:0 0 12px;font-size:12px;color:var(--text-secondary);">You signed in with Google. Set a password if you also want to sign in with USN or email.</p>'
            : '<div class="field-group"><label>Current Password</label><input id="cp-current" class="input" type="password" required /></div>'}
          <div class="field-group"><label>New Password (min 6 chars)</label><input id="cp-new" class="input" type="password" required /></div>
          <div class="field-group"><label>Confirm New Password</label><input id="cp-confirm" class="input" type="password" required /></div>
          <button type="submit" class="btn btn-soft">${svgIcon('lock')} <span>${needsPassSetup ? 'Set Password' : 'Update Password'}</span></button>
        </form>
        <div style="border-top:1px solid var(--border-subtle);margin-top:20px;padding-top:16px;display:flex;justify-content:space-between;align-items:center;gap:12px;">
          <div>
            <strong style="color:var(--navy-dark);">Active Session</strong>
            <div style="font-size:12px;color:var(--text-secondary);">Log out and revoke current browser cookie immediately.</div>
          </div>
          <button type="button" id="btn-profile-logout" class="btn btn-logout">${svgIcon('logout')} <span>Log Out</span></button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('btn-hero-exams').onclick = () => switchStudentTab('exams');

  document.getElementById('profile-form').onsubmit = async (e) => {
    e.preventDefault();
    const ok = await uiConfirm({
      title: 'Save Profile',
      message: 'Save changes to your profile details?',
      confirmText: 'Save Changes'
    });
    if (!ok) return;
    try {
      const data = await api('/api/profile', {
        method: 'PUT',
        body: {
          fullName: document.getElementById('prof-name').value,
          usn: document.getElementById('prof-usn').value,
          email: document.getElementById('prof-email').value
        }
      });
      state.user = data.user;
      renderStudentDashboard();
      showToast('Profile updated.');
    } catch (err) {
      document.getElementById('prof-msg').innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`;
    }
  };

  document.getElementById('password-form').onsubmit = async (e) => {
    e.preventDefault();
    try {
      const currentEl = document.getElementById('cp-current');
      const res = await api('/api/profile/password', {
        method: 'PUT',
        body: {
          ...(currentEl ? { currentPassword: currentEl.value } : {}),
          newPassword: document.getElementById('cp-new').value,
          confirmNewPassword: document.getElementById('cp-confirm').value
        }
      });
      if (res.user) state.user = res.user;
      document.getElementById('password-form').reset();
      showToast('Password saved securely.');
      renderStudentProfile(container);
    } catch (err) {
      document.getElementById('pass-msg').innerHTML = `<div class="alert alert-error">${esc(err.message)}</div>`;
    }
  };
  document.getElementById('btn-profile-logout').onclick = handleLogout;
}

async function openResultBreakdownModal(resultId) {
  try {
    const { result, answers } = await api(`/api/results/${resultId}/answers`);
    openModal(
      `Result Breakdown — ${result.examTitle}`,
      `
        <div class="cta-banner" style="margin-bottom:14px;">
          <div>
            <h2>${esc(result.examTitle)}</h2>
            <p>${esc(result.studentName)}${result.studentUsn ? ` • USN: ${esc(result.studentUsn)}` : ''} • Score: ${result.score}/${result.totalMarks} (${Number(result.percentage).toFixed(1)}%)</p>
          </div>
          <span class="badge ${result.passed ? 'badge-success' : 'badge-danger'}">${result.passed ? 'PASSED' : 'FAILED'}</span>
        </div>
        ${answers.map((a, idx) => {
          const q = a.question;
          const badgeCls = a.correct ? 'badge-success' : (a.selectedOption ? 'badge-danger' : 'badge-warning');
          const badgeTxt = a.correct ? 'CORRECT' : (a.selectedOption ? 'WRONG' : 'UNANSWERED');
          return `
            <div class="breakdown-item">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                <strong>Q${idx + 1}. ${esc(q.questionText)}</strong>
                <span class="badge ${badgeCls}">${badgeTxt} (${q.marks}m)</span>
              </div>
              <div style="font-size:12.5px;color:var(--text-secondary);">
                Your Answer: <strong>${esc(a.selectedOption ? `${a.selectedOption}. ${q['option' + a.selectedOption]}` : 'Not Answered')}</strong><br/>
                Correct Answer: <strong style="color:var(--success-text);">${esc(q.correctOption)}. ${esc(q['option' + q.correctOption])}</strong>
                ${q.explanation ? `<div style="margin-top:6px;color:var(--navy-primary);"><em>Explanation: ${esc(q.explanation)}</em></div>` : ''}
              </div>
            </div>
          `;
        }).join('')}
      `,
      `<button class="btn btn-soft" id="bd-print">Print Summary</button><button class="btn btn-primary" id="bd-close">Close</button>`,
      true
    );
    document.getElementById('bd-print').onclick = () => window.print();
    document.getElementById('bd-close').onclick = closeModal;
  } catch (err) {
    uiAlert({ title: 'Unable to Load Breakdown', message: err.message });
  }
}

window.addEventListener('beforeunload', (e) => {
  if (state.examSession && !state.examSession.submitting) {
    e.preventDefault();
    e.returnValue = '';
  }
});

window.addEventListener('pagehide', () => {
  const s = state.examSession;
  if (s && !s.submitting && typeof navigator.sendBeacon === 'function') {
    const blob = new Blob(
      [JSON.stringify({ answers: s.answers, flagged: [...s.flagged] })],
      { type: 'application/json' }
    );
    navigator.sendBeacon(`/api/exams/${s.exam.id}/progress`, blob);
  }
});

// ---------------- BOOTSTRAP ----------------
async function bootstrap() {
  const params = new URLSearchParams(window.location.search);
  const authError = params.get('authError');
  if (authError) {
    state.authError = authError;
    window.history.replaceState({}, '', window.location.pathname);
  }
  try {
    const meRes = await api('/api/auth/me?withOverview=1');
    state.googleEnabled = Boolean(meRes?.googleEnabled);
    state.user = meRes.user;
    if (state.user) {
      await enterDashboard(meRes.overview || null);
    } else {
      renderAuth();
    }
  } catch (err) {
    renderAuth();
  }
}

bootstrap();
