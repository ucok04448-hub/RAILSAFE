/**
 * RAILSAFE - Pemantauan Kemiringan Lereng Jalur Rel
 * - Terhubung ke Backend API (/api/state, /api/telemetry, /api/stream) jika tersedia
 * - Fallback otomatis ke Simulator lokal di browser jika dibuka via file://
 * - Pilihan periode pengecekan sensor: 2 detik, 10 detik, 60 detik, atau hanya saat kemiringan lereng Waspada/Bahaya
 */

(() => {
  const THRESHOLD_WASPADA = 2.0;
  const THRESHOLD_BAHAYA  = 5.0;
  const DEADBAND          = 0.75;
  const MAX_LOGS          = 80;
  const STORAGE_LOGS_KEY  = 'railsafe_logs';

  const state = {
    backendOnline: false,
    soundEnabled: true,
    acknowledgedDanger: false,
    selectedNodeId: 'RAIL-NODE-01',
    sensorPeriod: '10000',
    simHarvesterMw: 14,
    simTargetPitch: 0.0,
    simTargetRoll: 0.0,
    nodes: {
      'RAIL-NODE-01': createDefaultNode('RAIL-NODE-01', 'KM 299 + 8/0', 4.35, 0.10, -0.11),
      'RAIL-NODE-02': createDefaultNode('RAIL-NODE-02', 'KM 304 + 2/5', 4.62, 0.18, 0.09),
      'RAIL-NODE-03': createDefaultNode('RAIL-NODE-03', 'KM 340', 4.10, -0.15, 0.12),
    },
    logs: [],
  };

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

  function createDefaultNode(id, loc, vcap, pitch, roll) {
    const delta = calcDelta(pitch, roll);
    return {
      id,
      loc,
      pitch,
      roll,
      delta,
      vcap,
      status: evalStatus(delta),
      lastTxPitch: pitch,
      lastTxRoll: roll,
      lastTxStatus: evalStatus(delta),
      lastTxTime: formatTimeHm(),
      txCount: 1,
      savedCount: 12,
      txActive: false,
    };
  }

  // -------------------- AUDIO ALARM --------------------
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

  // -------------------- ELEMEN DOM --------------------
  const el = {
    connBadge: document.getElementById('connBadge'),
    connText: document.getElementById('connText'),
    liveClock: document.getElementById('liveClock'),
    historyCountPill: document.getElementById('historyCountPill'),
    btnExportCsv: document.getElementById('btnExportCsv'),
    btnSound: document.getElementById('btnSound'),
    soundState: document.getElementById('soundState'),

    alertBanner: document.getElementById('alertBanner'),
    globalStatusBadge: document.getElementById('globalStatusBadge'),
    globalStatusDesc: document.getElementById('globalStatusDesc'),
    btnAck: document.getElementById('btnAck'),

    nodeCards: document.getElementById('nodeCards'),
    selectedNodeTitle: document.getElementById('selectedNodeTitle'),
    selectedNodeSub: document.getElementById('selectedNodeSub'),
    txPulseBadge: document.getElementById('txPulseBadge'),
    txPulseText: document.getElementById('txPulseText'),
    nodeStatusPill: document.getElementById('nodeStatusPill'),
    detailDelta: document.getElementById('detailDelta'),
    detailAngles: document.getElementById('detailAngles'),
    detailBattery: document.getElementById('detailBattery'),
    capBarFill: document.getElementById('capBarFill'),
    detailBatterySub: document.getElementById('detailBatterySub'),
    detailLastTx: document.getElementById('detailLastTx'),
    detailTxCount: document.getElementById('detailTxCount'),

    simPitchSlider: document.getElementById('simPitchSlider'),
    simRollSlider: document.getElementById('simRollSlider'),
    simPitchVal: document.getElementById('simPitchVal'),
    simRollVal: document.getElementById('simRollVal'),
    periodDesc: document.getElementById('periodDesc'),
  };

  // -------------------- LOG & TELEMETRI --------------------
  function saveLogsLocal() {
    try {
      localStorage.setItem(STORAGE_LOGS_KEY, JSON.stringify(state.logs));
    } catch (_) {}
  }

  function pushLog(entry) {
    state.logs.unshift(entry);
    if (state.logs.length > MAX_LOGS) state.logs.pop();
    saveLogsLocal();
  }

  function applyIncomingPacket(pkt, fromBackend = false) {
    const id = pkt.id || 'RAIL-NODE-01';
    if (!state.nodes[id]) {
      state.nodes[id] = createDefaultNode(id, pkt.loc || 'Sektor Lereng', pkt.vcap || 4.0, pkt.pitch || 0, pkt.roll || 0);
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

    if (status === 'BAHAYA') {
      state.acknowledgedDanger = false;
      playDangerBeep();
    }

    pushLog({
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

    if (id === state.selectedNodeId) {
      triggerTxAnimation(pkt.reason || 'SLOPE_CHANGE');
    }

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

    renderAll();
  }

  let txAnimTimer = null;
  function triggerTxAnimation(reason) {
    const node = state.nodes[state.selectedNodeId];
    if (!node) return;
    node.txActive = true;
    el.txPulseBadge.classList.add('transmitting');
    el.txPulseText.textContent = `KIRIM LAPORAN (${reason})`;

    clearTimeout(txAnimTimer);
    txAnimTimer = setTimeout(() => {
      node.txActive = false;
      el.txPulseBadge.classList.remove('transmitting');
      el.txPulseText.textContent = 'STANDBY';
    }, 1100);
  }

  // -------------------- LOGIKA SENSOR & PERIODE --------------------
  function runSimulationStep(forcePitch = null, forceRoll = null) {
    const node = state.nodes[state.selectedNodeId];
    if (!node) return;

    const jitterP = forcePitch !== null ? 0 : (Math.random() * 0.14 - 0.07);
    const jitterR = forceRoll  !== null ? 0 : (Math.random() * 0.14 - 0.07);
    const newPitch = Number((state.simTargetPitch + jitterP).toFixed(2));
    const newRoll  = Number((state.simTargetRoll + jitterR).toFixed(2));
    const newDelta = calcDelta(newPitch, newRoll);
    const newStatus = evalStatus(newDelta);

    const chargeRate = (state.simHarvesterMw / 30) * 0.045;
    let nextVcap = Math.min(5.5, node.vcap + chargeRate - 0.004);

    const dPitchLast = Math.abs(newPitch - node.lastTxPitch);
    const dRollLast  = Math.abs(newRoll - node.lastTxRoll);
    const deltaFromLastTx = Math.max(dPitchLast, dRollLast);

    const statusChanged = newStatus !== node.lastTxStatus;
    const tiltChanged   = deltaFromLastTx >= DEADBAND;

    let shouldTransmit = false;
    if (state.sensorPeriod === 'event') {
      // Hanya mengirim laporan ketika kemiringan lereng mencapai level Waspada/Bahaya
      const isSlopeAlert = newStatus === 'WASPADA' || newStatus === 'BAHAYA';
      shouldTransmit = isSlopeAlert && (statusChanged || tiltChanged);
    } else {
      shouldTransmit = statusChanged || tiltChanged;
    }

    if (shouldTransmit) {
      nextVcap = Math.max(2.1, nextVcap - 0.08);
      const reason = statusChanged ? 'STATUS_CHANGE' : 'SLOPE_CHANGE';
      applyIncomingPacket({
        id: node.id,
        loc: node.loc,
        pitch: newPitch,
        roll: newRoll,
        delta: newDelta,
        vcap: Number(nextVcap.toFixed(2)),
        status: newStatus,
        reason,
        tx_count: node.txCount + 1,
        saved_count: node.savedCount,
      }, false);
    } else {
      node.pitch = newPitch;
      node.roll = newRoll;
      node.delta = newDelta;
      node.status = newStatus;
      node.vcap = Number(nextVcap.toFixed(2));
      node.savedCount += 1;
      renderAll();
    }
  }

  let periodTimer = null;
  function updateSensorSchedule() {
    clearInterval(periodTimer);
    periodTimer = null;

    if (state.sensorPeriod === 'event') {
      el.periodDesc.textContent =
        'Mode Hemat Daya: laporan hanya dikirim ketika kemiringan lereng mencapai status Waspada (≥ 2.0°) atau Bahaya (≥ 5.0°).';
      return;
    }

    const ms = Number(state.sensorPeriod);
    const sec = Math.round(ms / 1000);
    el.periodDesc.textContent = `Sensor memeriksa kemiringan lereng setiap ${sec} detik.`;
    periodTimer = setInterval(() => {
      runSimulationStep();
    }, ms);
  }

  // -------------------- RENDERING UI --------------------
  function getWorstGlobalStatus() {
    const list = Object.values(state.nodes);
    if (list.some((n) => n.status === 'BAHAYA')) return 'BAHAYA';
    if (list.some((n) => n.status === 'WASPADA')) return 'WASPADA';
    return 'NORMAL';
  }

  function renderBanner() {
    const worst = getWorstGlobalStatus();
    el.alertBanner.className = `alert-banner status-${worst.toLowerCase()}`;
    el.globalStatusBadge.className = `status-pill status-${worst.toLowerCase()}`;
    el.globalStatusBadge.textContent = worst;

    if (worst === 'BAHAYA') {
      const dangerNodes = Object.values(state.nodes)
        .filter((n) => n.status === 'BAHAYA')
        .map((n) => n.loc)
        .join(', ');
      el.globalStatusDesc.textContent = `BAHAYA: Pergeseran kemiringan lereng kritis di ${dangerNodes}!`;
      el.btnAck.classList.remove('hidden');
      playDangerBeep();
    } else if (worst === 'WASPADA') {
      const warnNodes = Object.values(state.nodes)
        .filter((n) => n.status === 'WASPADA')
        .map((n) => n.loc)
        .join(', ');
      el.globalStatusDesc.textContent = `WASPADA: Terdeteksi kemiringan lereng di ${warnNodes}.`;
      el.btnAck.classList.add('hidden');
    } else {
      el.globalStatusDesc.textContent = 'Kondisi lereng aman & stabil. Tidak ada pergeseran signifikan.';
      el.btnAck.classList.add('hidden');
    }
  }

  function renderNodeList() {
    el.nodeCards.innerHTML = '';
    Object.values(state.nodes).forEach((node) => {
      const pct = vcapToBatteryPct(node.vcap);
      const div = document.createElement('div');
      div.className = `node-item ${node.id === state.selectedNodeId ? 'selected' : ''}`;
      div.innerHTML = `
        <div class="node-item-top">
          <span class="node-id">${node.loc}</span>
          <span class="status-pill status-${node.status.toLowerCase()}">${node.status}</span>
        </div>
        <div class="node-loc">${node.id}</div>
        <div class="node-metrics">
          <span>Kemiringan Lereng: <strong>${node.delta.toFixed(2)}°</strong></span>
          <span>Baterai Alat: <strong>${pct}%</strong></span>
        </div>
      `;
      div.addEventListener('click', () => {
        state.selectedNodeId = node.id;
        state.simTargetPitch = node.pitch;
        state.simTargetRoll = node.roll;
        syncSlidersFromState();
        renderAll();
      });
      el.nodeCards.appendChild(div);
    });
  }

  function renderDetail() {
    const node = state.nodes[state.selectedNodeId];
    if (!node) return;
    const pct = vcapToBatteryPct(node.vcap);

    el.selectedNodeTitle.textContent = node.loc;
    el.selectedNodeSub.textContent = `${node.id} • Pengukuran Kemiringan Lereng`;
    el.nodeStatusPill.className = `status-pill status-${node.status.toLowerCase()}`;
    el.nodeStatusPill.textContent = node.status;

    el.detailDelta.textContent = `${node.delta.toFixed(2)}°`;
    el.detailAngles.textContent = `Pitch: ${node.pitch.toFixed(2)}° | Roll: ${node.roll.toFixed(2)}°`;

    el.detailBattery.textContent = `${pct}%`;
    el.capBarFill.style.width = `${pct}%`;
    el.detailBatterySub.textContent = `Tegangan ${node.vcap.toFixed(2)} V`;

    el.detailLastTx.textContent = node.lastTxTime === '-' ? '-' : `${node.lastTxTime} WIB`;
    el.detailTxCount.textContent = `Total laporan: ${node.txCount}`;
    el.historyCountPill.textContent = state.logs.length;
  }

  function renderAll() {
    renderBanner();
    renderNodeList();
    renderDetail();
  }

  // -------------------- KONEKSI BACKEND --------------------
  async function connectBackend() {
    if (window.location.protocol === 'file:') return;
    try {
      const res = await fetch('/api/state', {
        headers: { 'ngrok-skip-browser-warning': 'true' },
      });
      if (!res.ok) return;
      const data = await res.json();
      state.backendOnline = true;
      el.connBadge.classList.remove('offline');
      el.connBadge.classList.add('online');
      el.connText.textContent = 'Terhubung ke Server';

      if (data.nodes && Object.keys(data.nodes).length > 0) {
        Object.entries(data.nodes).forEach(([k, v]) => {
          state.nodes[k] = {
            ...createDefaultNode(k, v.loc || 'Sektor Lereng', v.vcap || 4.2, v.pitch || 0, v.roll || 0),
            ...v,
          };
        });
      }
      if (Array.isArray(data.logs)) {
        state.logs = data.logs;
        saveLogsLocal();
      }
      renderAll();

      const sse = new EventSource('/api/stream');
      sse.onopen = () => {
        state.backendOnline = true;
        el.connBadge.classList.remove('offline');
        el.connBadge.classList.add('online');
        el.connText.textContent = 'Terhubung ke Server';
      };
      sse.onmessage = (ev) => {
        try {
          const pkt = JSON.parse(ev.data);
          applyIncomingPacket(pkt, true);
        } catch (_) {}
      };
      sse.onerror = () => {
        el.connBadge.classList.remove('online');
        el.connBadge.classList.add('offline');
        el.connText.textContent = 'Menghubungkan Ulang...';
      };
    } catch (_) {
      state.backendOnline = false;
    }
  }

  // -------------------- EVENT HANDLERS --------------------
  function syncSlidersFromState() {
    el.simPitchSlider.value = state.simTargetPitch;
    el.simRollSlider.value = state.simTargetRoll;
    el.simPitchVal.textContent = `${Number(state.simTargetPitch).toFixed(2)}°`;
    el.simRollVal.textContent = `${Number(state.simTargetRoll).toFixed(2)}°`;
  }

  el.simPitchSlider.addEventListener('input', (e) => {
    state.simTargetPitch = parseFloat(e.target.value);
    el.simPitchVal.textContent = `${state.simTargetPitch.toFixed(2)}°`;
    runSimulationStep(state.simTargetPitch, state.simTargetRoll);
  });

  el.simRollSlider.addEventListener('input', (e) => {
    state.simTargetRoll = parseFloat(e.target.value);
    el.simRollVal.textContent = `${state.simTargetRoll.toFixed(2)}°`;
    runSimulationStep(state.simTargetPitch, state.simTargetRoll);
  });

  document.querySelectorAll('input[name="sensorPeriod"]').forEach((radio) => {
    radio.addEventListener('change', (e) => {
      state.sensorPeriod = e.target.value;
      updateSensorSchedule();
    });
  });

  document.querySelectorAll('.btn-preset[data-pitch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.simTargetPitch = parseFloat(btn.dataset.pitch);
      state.simTargetRoll = parseFloat(btn.dataset.roll);
      state.simHarvesterMw = parseInt(btn.dataset.vib, 10);
      syncSlidersFromState();
      runSimulationStep(state.simTargetPitch, state.simTargetRoll);
    });
  });

  el.btnSound.addEventListener('click', () => {
    state.soundEnabled = !state.soundEnabled;
    el.soundState.textContent = state.soundEnabled ? 'ON' : 'OFF';
  });

  el.btnAck.addEventListener('click', () => {
    state.acknowledgedDanger = true;
    el.btnAck.classList.add('hidden');
  });

  el.btnExportCsv.addEventListener('click', () => {
    const header = 'Waktu,Node_ID,Sektor,Pitch,Roll,Kemiringan_Lereng_Delta,Baterai_Pct,Status,Alasan_Kirim\n';
    const rows = state.logs
      .map((r) => {
        const pct = r.batteryPct ?? vcapToBatteryPct(r.vcap);
        return `"${r.time} WIB","${r.id}","${r.loc}",${r.pitch},${r.roll},${r.delta},${pct}%,"${r.status}","${r.reason}"`;
      })
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `railsafe_laporan_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  });

  // Jam real-time format nn:nn WIB
  function updateClock() {
    el.liveClock.textContent = `${formatTimeHm()} WIB`;
  }
  updateClock();
  setInterval(updateClock, 1000);

  // Muat log lokal awal jika ada
  try {
    const cached = JSON.parse(localStorage.getItem(STORAGE_LOGS_KEY) || '[]');
    if (Array.isArray(cached) && cached.length > 0) {
      state.logs = cached;
    }
  } catch (_) {}

  syncSlidersFromState();
  renderAll();
  updateSensorSchedule();
  connectBackend();
})();
