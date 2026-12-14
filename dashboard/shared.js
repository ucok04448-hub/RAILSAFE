/**
 * RAILSAFE Shared Store & Helpers
 * Cicalengka - Cirahayu Railway Corridor (DAOP 2)
 */
(() => {
  const THRESHOLD_WASPADA = 2.0;
  const THRESHOLD_BAHAYA  = 5.0;
  const DEADBAND          = 0.75;
  const MAX_LOGS          = 80;
  const STORAGE_KEY       = 'railsafe_daop2_state_v1';

  const STATIONS = [
    { no: 1,  code: 'CCL',  name: 'Cicalengka Station',    km: 'KM 182+271', kab: 'Bandung Regency' },
    { no: 2,  code: 'NG',   name: 'Nagreg Station',        km: 'KM 190+756', kab: 'Bandung Regency' },
    { no: 3,  code: 'LBJ',  name: 'Lebakjero Station',     km: 'KM 196+560', kab: 'Bandung Regency' },
    { no: 4,  code: 'LL',   name: 'Leles Station',         km: 'KM 203+027', kab: 'Garut Regency' },
    { no: 5,  code: 'KRAI', name: 'Karangsari Station',    km: 'KM 207+404', kab: 'Garut Regency' },
    { no: 6,  code: 'LO',   name: 'Leuwigoong Station',    km: 'KM 210+643', kab: 'Garut Regency' },
    { no: 7,  code: 'CB',   name: 'Cibatu Station',        km: 'KM 213+631', kab: 'Garut Regency' },
    { no: 8,  code: 'WB',   name: 'Warungbandrek Station', km: 'KM 219+463', kab: 'Garut Regency' },
    { no: 9,  code: 'BMW',  name: 'Bumiwaluya Station',    km: 'KM 228+350', kab: 'Garut Regency' },
    { no: 10, code: 'CPD',  name: 'Cipeundeuy Station',    km: 'KM 234+588', kab: 'Garut Regency' },
    { no: 11, code: 'CAA',  name: 'Cirahayu Station',      km: 'KM 242+785', kab: 'Tasikmalaya Regency' },
  ];

  const CHANNEL_META = [
    { id: 'CH-01', loc: 'KM 185+000 - KM 190+000', afterStationCode: 'CCL', segment: 'Cicalengka – Nagreg',       vcap: 4.45, pitch: 0.12,  roll: -0.08, saved: 14 },
    { id: 'CH-02', loc: 'KM 191+500 - KM 195+800', afterStationCode: 'NG',  segment: 'Nagreg – Lebakjero',        vcap: 4.62, pitch: 0.18,  roll: 0.09,  saved: 18 },
    { id: 'CH-03', loc: 'KM 197+000 - KM 201+500', afterStationCode: 'LBJ', segment: 'Lebakjero – Leles',         vcap: 4.30, pitch: -0.15, roll: 0.11,  saved: 11 },
    { id: 'CH-04', loc: 'KM 221+000 - KM 226+500', afterStationCode: 'WB',  segment: 'Warungbandrek – Bumiwaluya', vcap: 4.51, pitch: 0.09,  roll: 0.14,  saved: 16 },
    { id: 'CH-05', loc: 'KM 236+000 - KM 241+800', afterStationCode: 'CPD', segment: 'Cipeundeuy – Cirahayu',     vcap: 4.18, pitch: -0.10, roll: -0.12, saved: 10 },
  ];

  const TRAINS_GAPEKA_2026 = [
    { no: 1,  name: 'KA Argo Wilis',           route: 'Bandung - Surabaya Gubeng PP',               category: 'Executive & Mixed',
      trips: [{ dir: 1, start: '08:05', end: '09:05' }, { dir: -1, start: '16:15', end: '17:15' }] },
    { no: 2,  name: 'KA Turangga',             route: 'Bandung - Surabaya Gubeng PP',               category: 'Executive & Mixed',
      trips: [{ dir: 1, start: '18:40', end: '19:42' }, { dir: -1, start: '04:55', end: '05:55' }] },
    { no: 3,  name: 'KA Pangandaran',          route: 'Gambir - Sidareja PP',                       category: 'Executive & Mixed',
      trips: [{ dir: 1, start: '12:55', end: '14:00' }, { dir: -1, start: '14:25', end: '15:30' }] },
    { no: 4,  name: 'KA Sangkuriang',          route: 'Bandung - Ketapang PP',                      category: 'Executive & Mixed',
      trips: [{ dir: 1, start: '09:35', end: '10:38' }, { dir: -1, start: '21:10', end: '22:12' }] },
    { no: 5,  name: 'KA Malabar (Day/Night)',  route: 'Bandung - Malang PP',                        category: 'Executive & Mixed',
      trips: [{ dir: 1, start: '09:55', end: '11:00' }, { dir: 1, start: '17:50', end: '18:55' }, { dir: -1, start: '05:40', end: '06:45' }, { dir: -1, start: '20:15', end: '21:20' }] },
    { no: 6,  name: 'KA Mutiara Selatan',      route: 'Bandung - Surabaya Gubeng PP',               category: 'Executive & Mixed',
      trips: [{ dir: 1, start: '20:30', end: '21:35' }, { dir: -1, start: '06:15', end: '07:20' }] },
    { no: 7,  name: 'KA Lodaya (Day/Night)',   route: 'Bandung - Solo Balapan PP',                  category: 'Executive & Mixed',
      trips: [{ dir: 1, start: '07:20', end: '08:22' }, { dir: 1, start: '19:30', end: '20:32' }, { dir: -1, start: '13:45', end: '14:50' }, { dir: -1, start: '02:30', end: '03:35' }] },
    { no: 8,  name: 'KA Baturraden Ekspres',   route: 'Bandung - Purwokerto PP',                    category: 'Executive & Mixed',
      trips: [{ dir: 1, start: '08:50', end: '09:55' }, { dir: -1, start: '18:05', end: '19:10' }] },
    { no: 9,  name: 'KA Pasundan',             route: 'Kiaracondong - Surabaya Gubeng PP',          category: 'Economy',
      trips: [{ dir: 1, start: '10:45', end: '11:55' }, { dir: -1, start: '19:00', end: '20:10' }] },
    { no: 10, name: 'KA Kahuripan',            route: 'Kiaracondong - Blitar PP',                   category: 'Economy',
      trips: [{ dir: 1, start: '22:45', end: '23:55' }, { dir: -1, start: '03:50', end: '05:00' }] },
    { no: 11, name: 'KA Kutojaya Selatan',     route: 'Kiaracondong - Kutoarjo PP',                 category: 'Economy',
      trips: [{ dir: 1, start: '21:50', end: '22:58' }, { dir: -1, start: '15:10', end: '16:18' }] },
    { no: 12, name: 'KA Serayu (Day/Night)',   route: 'Pasar Senen - Kiaracondong - Purwokerto PP', category: 'Economy',
      trips: [{ dir: 1, start: '13:20', end: '14:30' }, { dir: 1, start: '01:05', end: '02:15' }, { dir: -1, start: '11:30', end: '12:40' }, { dir: -1, start: '22:10', end: '23:20' }] },
    { no: 13, name: 'KA Parcel Selatan',       route: 'Bandung - Surabaya Kota PP',                 category: 'Freight',
      trips: [{ dir: 1, start: '23:30', end: '00:45' }, { dir: -1, start: '01:40', end: '02:55' }] },
  ];

  function statusLabel(status) {
    if (status === 'BAHAYA') return 'DANGER';
    if (status === 'WASPADA') return 'WARNING';
    return 'NORMAL';
  }

  function formatTimeHm(date = new Date()) {
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  }

  function vcapToBatteryPct(vcap) {
    return Math.max(0, Math.min(100, Math.round(((Number(vcap) - 2.0) / 3.5) * 100)));
  }

  function calcDelta(pitch, roll) {
    return Number(Math.sqrt(pitch * pitch + roll * roll).toFixed(2));
  }

  function evalStatus(delta) {
    if (delta >= THRESHOLD_BAHAYA) return 'BAHAYA';
    if (delta >= THRESHOLD_WASPADA) return 'WASPADA';
    return 'NORMAL';
  }

  function createDefaultChannel(meta) {
    const delta = calcDelta(meta.pitch, meta.roll);
    return {
      id: meta.id,
      loc: meta.loc,
      segment: meta.segment,
      afterStationCode: meta.afterStationCode,
      pitch: meta.pitch,
      roll: meta.roll,
      delta,
      vcap: meta.vcap,
      status: evalStatus(delta),
      lastTxPitch: meta.pitch,
      lastTxRoll: meta.roll,
      lastTxStatus: evalStatus(delta),
      lastTxTime: formatTimeHm(),
      txCount: 1,
      savedCount: meta.saved,
      txActive: false,
    };
  }

  const state = {
    backendOnline: false,
    soundEnabled: true,
    acknowledgedDanger: false,
    selectedChannelId: 'CH-01',
    sensorPeriod: '10000',
    nodes: {},
    logs: [],
  };

  CHANNEL_META.forEach((m) => {
    state.nodes[m.id] = createDefaultChannel(m);
  });

  function loadLocalState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed.selectedChannelId && state.nodes[parsed.selectedChannelId]) {
        state.selectedChannelId = parsed.selectedChannelId;
      }
      if (parsed.sensorPeriod) state.sensorPeriod = parsed.sensorPeriod;
      if (typeof parsed.soundEnabled === 'boolean') state.soundEnabled = parsed.soundEnabled;
      if (parsed.nodes) {
        Object.entries(parsed.nodes).forEach(([k, v]) => {
          if (state.nodes[k]) {
            state.nodes[k] = { ...state.nodes[k], ...v };
          }
        });
      }
      if (Array.isArray(parsed.logs)) {
        state.logs = parsed.logs;
      }
    } catch (_) {}
  }

  function saveLocalState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        selectedChannelId: state.selectedChannelId,
        sensorPeriod: state.sensorPeriod,
        soundEnabled: state.soundEnabled,
        nodes: state.nodes,
        logs: state.logs,
      }));
    } catch (_) {}
  }

  let audioCtx = null;
  let lastBeepAt = 0;
  function playDangerBeep() {
    if (!state.soundEnabled || state.acknowledgedDanger) return;
    const now = Date.now();
    if (now - lastBeepAt < 2500) return;
    lastBeepAt = now;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(880, audioCtx.currentTime);
      osc.frequency.setValueAtTime(660, audioCtx.currentTime + 0.16);
      gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.36);
    } catch (_) {}
  }

  const listeners = new Set();
  function subscribe(fn) {
    listeners.add(fn);
  }
  function notify() {
    listeners.forEach((fn) => {
      try { fn(state); } catch (_) {}
    });
  }

  function applyPacket(pkt, fromBackend = false) {
    const id = pkt.id || 'CH-01';
    if (!state.nodes[id]) {
      state.nodes[id] = createDefaultChannel({
        id,
        loc: pkt.loc || 'Landslide-Prone Zone',
        afterStationCode: '',
        segment: 'Cicalengka – Cirahayu Corridor',
        vcap: pkt.vcap || 4.2,
        pitch: pkt.pitch || 0,
        roll: pkt.roll || 0,
        saved: 0,
      });
    }
    const node = state.nodes[id];
    const pitch = Number(pkt.pitch ?? node.pitch);
    const roll  = Number(pkt.roll ?? node.roll);
    const delta = Number(pkt.delta ?? calcDelta(pitch, roll));
    const vcap  = Number(pkt.vcap ?? node.vcap);
    const status = pkt.status || evalStatus(delta);

    node.loc = pkt.loc || node.loc;
    node.pitch = pitch;
    node.roll = roll;
    node.delta = delta;
    node.vcap = vcap;
    node.status = status;
    node.lastTxPitch = pitch;
    node.lastTxRoll = roll;
    node.lastTxStatus = status;
    node.lastTxTime = (pkt.time || formatTimeHm()).slice(0, 5);
    if (typeof pkt.tx_count === 'number') node.txCount = pkt.tx_count;
    else node.txCount += 1;
    if (typeof pkt.saved_count === 'number') node.savedCount = pkt.saved_count;
    node.txActive = true;

    if (status === 'BAHAYA') {
      state.acknowledgedDanger = false;
      playDangerBeep();
    }

    state.logs.unshift({
      time: node.lastTxTime,
      id: node.id,
      loc: node.loc,
      pitch: pitch.toFixed(2),
      roll: roll.toFixed(2),
      delta: delta.toFixed(2),
      vcap: vcap.toFixed(2),
      batteryPct: vcapToBatteryPct(vcap),
      status,
      reason: pkt.reason || 'SLOPE_CHANGE',
    });
    if (state.logs.length > MAX_LOGS) state.logs.pop();

    saveLocalState();
    notify();

    setTimeout(() => {
      node.txActive = false;
      notify();
    }, 1100);

    if (!fromBackend && state.backendOnline) {
      fetch('/api/telemetry', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'ngrok-skip-browser-warning': 'true',
        },
        body: JSON.stringify({
          id: node.id,
          loc: node.loc,
          pitch,
          roll,
          delta,
          vcap,
          status,
          reason: pkt.reason || 'SLOPE_CHANGE',
          tx_count: node.txCount,
          saved_count: node.savedCount,
        }),
      }).catch(() => {});
    }
  }

  function clearLogs() {
    state.logs = [];
    saveLocalState();
    notify();
    if (state.backendOnline) {
      fetch('/api/logs/clear', {
        method: 'POST',
        headers: { 'ngrok-skip-browser-warning': 'true' },
      }).catch(() => {});
    }
  }

  function exportCsv() {
    const header = 'Time,Channel,Landslide_Zone,Pitch,Roll,Slope_Tilt_Delta,Battery_Pct,Status,Tx_Reason\n';
    const rows = state.logs
      .map((r) => {
        const pct = r.batteryPct ?? vcapToBatteryPct(r.vcap);
        const timeLabel = String(r.time || '-').slice(0, 5);
        return `"${timeLabel} WIB","${r.id}","${r.loc}",${r.pitch},${r.roll},${r.delta},${pct}%,"${statusLabel(r.status)}","${r.reason}"`;
      })
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `railsafe_cicalengka_cirahayu_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function getWorstStatus() {
    const list = Object.values(state.nodes);
    if (list.some((n) => n.status === 'BAHAYA')) return 'BAHAYA';
    if (list.some((n) => n.status === 'WASPADA')) return 'WASPADA';
    return 'NORMAL';
  }

  const PAGE_GUIDES = {
    'index.html': {
      title: 'How to Read the Overview Page',
      steps: [
        '<strong>System Status:</strong> Check the top banner for the overall corridor status (Green = Normal, Yellow = Warning, Red = Danger).',
        '<strong>Interactive Map:</strong> Use the <strong>+ / −</strong> buttons or mouse scroll wheel to Zoom, and drag the map to pan along the Cicalengka–Cirahayu corridor.',
        '<strong>Device Module Spots:</strong> Marker colors indicate slope condition (Green: Normal, Yellow: Warning, Red: Danger). Click any device marker to view channel details and battery level.',
        '<strong>Train Simulation:</strong> Trains on the map move in real time according to the GAPEKA 2026 schedule.',
      ],
    },
    'channel-detail.html': {
      title: 'How to Read the Channel Detail Page',
      steps: [
        '<strong>Select Channel:</strong> Use the dropdown on the right to choose a sensor channel (<strong>CH-01</strong> to <strong>CH-05</strong>).',
        '<strong>Angular Deviation Illustration:</strong> Observe the slope needle on the left across the <strong>Green</strong> (&lt; 2.0° Normal), <strong>Yellow</strong> (2.0°–4.9° Warning), or <strong>Red</strong> (≥ 5.0° Danger) zones.',
        '<strong>Sensor Metrics:</strong> Monitor <strong>Pitch</strong>, <strong>Roll</strong>, <strong>Device Battery (%)</strong>, and the last report timestamp.',
      ],
    },
    'transmission.html': {
      title: 'How to Read the Transmission Activity Page',
      steps: [
        '<strong>Power Summary:</strong> Top cards display <strong>Total Transmissions Sent</strong>, <strong>Transmissions Saved</strong> (radio standby), and <strong>Power Saving Efficiency (%)</strong>.',
        '<strong>Per-Channel Status:</strong> Channel cards show the radio state (<strong>STANDBY</strong> / <strong>SENDING</strong>) and power-saving ratio for each location.',
        '<strong>Transmission Log:</strong> Use the channel filter in the bottom table to inspect packet transmission history.',
      ],
    },
    'simulator.html': {
      title: 'How to Read the Sensor Simulator Page',
      steps: [
        '<strong>Select Target:</strong> Choose the landslide-prone channel you want to test from the dropdown.',
        '<strong>Run Scenarios:</strong> Click <strong>Train Passing (Normal)</strong>, <strong>Minor Change</strong>, <strong>Warning</strong>, or <strong>Danger</strong> — or drag the <strong>Pitch &amp; Roll</strong> sliders manually.',
        '<strong>Sensor Period:</strong> Choose the check interval (<strong>Every 2s</strong>, <strong>10s</strong>, <strong>60s</strong>, or <strong>Only on slope tilt</strong> for maximum power saving).',
      ],
    },
    'riwayat.html': {
      title: 'How to Read the Alert History Page',
      steps: [
        '<strong>History Table:</strong> Displays all transmitted slope tilt reports with timestamp (WIB), channel, KM range, Δ° angle, battery (%), and alert status.',
        '<strong>Filter &amp; Export:</strong> Use the filter buttons (<strong>All</strong>, <strong>Warning &amp; Danger</strong>, <strong>Danger</strong>) or click <strong>Export Report</strong> to download a CSV file.',
      ],
    },
  };

  function setupInfoGuide() {
    const actions = document.querySelector('.topbar-actions');
    const navBar = document.querySelector('.nav-bar');
    if (!actions || !navBar) return;

    const pageName = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
    const guide = PAGE_GUIDES[pageName] || PAGE_GUIDES['index.html'];

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'btnPageInfo';
    btn.className = 'info-btn';
    btn.title = 'How to read this page';
    btn.setAttribute('aria-expanded', 'false');
    btn.textContent = 'i';
    actions.appendChild(btn);

    const minibar = document.createElement('section');
    minibar.id = 'infoMinibar';
    minibar.className = 'info-minibar hidden';
    const itemsHtml = guide.steps.map((s) => `<li>${s}</li>`).join('');
    minibar.innerHTML = `
      <div>
        <div class="info-minibar-title">${guide.title}</div>
        <ol class="info-minibar-list">${itemsHtml}</ol>
      </div>
      <button type="button" class="info-minibar-close" aria-label="Close guide">Close ×</button>
    `;
    navBar.insertAdjacentElement('afterend', minibar);

    const toggle = (forceState) => {
      const show = typeof forceState === 'boolean' ? forceState : minibar.classList.contains('hidden');
      minibar.classList.toggle('hidden', !show);
      btn.classList.toggle('active', show);
      btn.setAttribute('aria-expanded', String(show));
    };

    btn.addEventListener('click', () => toggle());
    minibar.querySelector('.info-minibar-close').addEventListener('click', () => toggle(false));
  }

  function bindCommonUi() {
    setupInfoGuide();
    const clockEl = document.getElementById('liveClock');
    const updateClock = () => {
      if (clockEl) clockEl.textContent = `${formatTimeHm()} WIB`;
    };
    updateClock();
    setInterval(updateClock, 1000);

    const btnExport = document.getElementById('btnExportCsv');
    if (btnExport) btnExport.addEventListener('click', exportCsv);

    const btnSound = document.getElementById('btnSound');
    const soundState = document.getElementById('soundState');
    if (btnSound && soundState) {
      soundState.textContent = state.soundEnabled ? 'ON' : 'OFF';
      btnSound.addEventListener('click', () => {
        state.soundEnabled = !state.soundEnabled;
        soundState.textContent = state.soundEnabled ? 'ON' : 'OFF';
        saveLocalState();
      });
    }

    const btnAck = document.getElementById('btnAck');
    if (btnAck) {
      btnAck.addEventListener('click', () => {
        state.acknowledgedDanger = true;
        btnAck.classList.add('hidden');
      });
    }

    subscribe(() => {
      const pill = document.getElementById('historyCountPill');
      if (pill) pill.textContent = state.logs.length;

      const banner = document.getElementById('alertBanner');
      const badge = document.getElementById('globalStatusBadge');
      const desc = document.getElementById('globalStatusDesc');
      if (banner && badge && desc) {
        const worst = getWorstStatus();
        banner.className = `alert-banner status-${worst.toLowerCase()}`;
        badge.className = `status-pill status-${worst.toLowerCase()}`;
        badge.textContent = statusLabel(worst);
        if (worst === 'BAHAYA') {
          const d = Object.values(state.nodes).filter((n) => n.status === 'BAHAYA').map((n) => `${n.id} (${n.loc})`).join(', ');
          desc.textContent = `DANGER: Critical slope shift detected at ${d}!`;
          if (btnAck) btnAck.classList.remove('hidden');
          playDangerBeep();
        } else if (worst === 'WASPADA') {
          const w = Object.values(state.nodes).filter((n) => n.status === 'WASPADA').map((n) => `${n.id} (${n.loc})`).join(', ');
          desc.textContent = `WARNING: Slope tilt detected at ${w}.`;
          if (btnAck) btnAck.classList.add('hidden');
        } else {
          desc.textContent = 'Cicalengka – Cirahayu corridor (DAOP 2) is safe & stable. All channels normal.';
          if (btnAck) btnAck.classList.add('hidden');
        }
      }
    });
  }

  async function connectBackend() {
    const connBadge = document.getElementById('connBadge');
    const connText = document.getElementById('connText');
    if (window.location.protocol === 'file:') return;

    try {
      const res = await fetch('/api/state', {
        headers: { 'ngrok-skip-browser-warning': 'true' },
      });
      if (!res.ok) return;
      const data = await res.json();
      state.backendOnline = true;
      if (connBadge && connText) {
        connBadge.classList.remove('offline');
        connBadge.classList.add('online');
        connText.textContent = 'Server Connected';
      }

      if (data.nodes) {
        Object.entries(data.nodes).forEach(([k, v]) => {
          if (state.nodes[k]) {
            state.nodes[k] = { ...state.nodes[k], ...v };
          }
        });
      }
      if (Array.isArray(data.logs)) {
        state.logs = data.logs;
      }
      saveLocalState();
      notify();

      const sse = new EventSource('/api/stream');
      sse.onopen = () => {
        state.backendOnline = true;
        if (connBadge && connText) {
          connBadge.classList.remove('offline');
          connBadge.classList.add('online');
          connText.textContent = 'Server Connected';
        }
      };
      sse.onmessage = (ev) => {
        try {
          const pkt = JSON.parse(ev.data);
          applyPacket(pkt, true);
        } catch (_) {}
      };
      sse.onerror = () => {
        if (connBadge && connText) {
          connBadge.classList.remove('online');
          connBadge.classList.add('offline');
          connText.textContent = 'Reconnecting...';
        }
      };
    } catch (_) {
      state.backendOnline = false;
    }
  }

  loadLocalState();
  window.RAILSAFE = {
    THRESHOLD_WASPADA,
    THRESHOLD_BAHAYA,
    DEADBAND,
    STATIONS,
    CHANNEL_META,
    TRAINS_GAPEKA_2026,
    state,
    statusLabel,
    formatTimeHm,
    vcapToBatteryPct,
    calcDelta,
    evalStatus,
    subscribe,
    notify,
    applyPacket,
    clearLogs,
    saveLocalState,
    bindCommonUi,
    connectBackend,
  };
})();
