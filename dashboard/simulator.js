/**
 * RAILSAFE - Sensor Simulator Page
 * Simulasi Normal, Waspada, Bahaya + Pilihan Periode Sensor
 */
(() => {
  const {
    DEADBAND,
    state,
    statusLabel,
    vcapToBatteryPct,
    calcDelta,
    evalStatus,
    applyPacket,
    subscribe,
    notify,
    saveLocalState,
    bindCommonUi,
    connectBackend,
  } = window.RAILSAFE;

  const el = {
    simChannelSelect: document.getElementById('simChannelSelect'),
    simStatusPill: document.getElementById('simStatusPill'),
    simPitchSlider: document.getElementById('simPitchSlider'),
    simRollSlider: document.getElementById('simRollSlider'),
    simPitchVal: document.getElementById('simPitchVal'),
    simRollVal: document.getElementById('simRollVal'),
    periodDesc: document.getElementById('periodDesc'),
    simDelta: document.getElementById('simDelta'),
    simBattery: document.getElementById('simBattery'),
    simLastTx: document.getElementById('simLastTx'),
    txPulseBadge: document.getElementById('txPulseBadge'),
    txPulseText: document.getElementById('txPulseText'),
  };

  let simHarvesterMw = 14;
  let simTargetPitch = 0;
  let simTargetRoll = 0;
  let periodTimer = null;

  function populateChannels() {
    el.simChannelSelect.innerHTML = '';
    Object.values(state.nodes).forEach((ch) => {
      const opt = document.createElement('option');
      opt.value = ch.id;
      opt.textContent = `${ch.id} — ${ch.loc}`;
      el.simChannelSelect.appendChild(opt);
    });
    el.simChannelSelect.value = state.selectedChannelId;
  }

  function syncSlidersFromNode() {
    const ch = state.nodes[state.selectedChannelId];
    if (!ch) return;
    simTargetPitch = Number(ch.pitch);
    simTargetRoll = Number(ch.roll);
    el.simPitchSlider.value = simTargetPitch;
    el.simRollSlider.value = simTargetRoll;
    el.simPitchVal.textContent = `${simTargetPitch.toFixed(2)}°`;
    el.simRollVal.textContent = `${simTargetRoll.toFixed(2)}°`;
  }

  function runSimulationStep(forcePitch = null, forceRoll = null) {
    const ch = state.nodes[state.selectedChannelId];
    if (!ch) return;

    const jitterP = forcePitch !== null ? 0 : (Math.random() * 0.14 - 0.07);
    const jitterR = forceRoll !== null ? 0 : (Math.random() * 0.14 - 0.07);
    const newPitch = Number((simTargetPitch + jitterP).toFixed(2));
    const newRoll  = Number((simTargetRoll + jitterR).toFixed(2));
    const newDelta = calcDelta(newPitch, newRoll);
    const newStatus = evalStatus(newDelta);

    const chargeRate = (simHarvesterMw / 30) * 0.045;
    let nextVcap = Math.min(5.5, Number(ch.vcap) + chargeRate - 0.004);

    const dPitchLast = Math.abs(newPitch - ch.lastTxPitch);
    const dRollLast  = Math.abs(newRoll - ch.lastTxRoll);
    const deltaFromLastTx = Math.max(dPitchLast, dRollLast);

    const statusChanged = newStatus !== ch.lastTxStatus;
    const tiltChanged = deltaFromLastTx >= DEADBAND;

    let shouldTransmit = false;
    if (state.sensorPeriod === 'event') {
      const isSlopeAlert = newStatus === 'WASPADA' || newStatus === 'BAHAYA';
      shouldTransmit = isSlopeAlert && (statusChanged || tiltChanged);
    } else {
      shouldTransmit = statusChanged || tiltChanged;
    }

    if (shouldTransmit) {
      nextVcap = Math.max(2.1, nextVcap - 0.08);
      const reason = statusChanged ? 'STATUS_CHANGE' : 'SLOPE_CHANGE';
      applyPacket({
        id: ch.id,
        loc: ch.loc,
        pitch: newPitch,
        roll: newRoll,
        delta: newDelta,
        vcap: Number(nextVcap.toFixed(2)),
        status: newStatus,
        reason,
        tx_count: ch.txCount + 1,
        saved_count: ch.savedCount,
      }, false);
    } else {
      ch.pitch = newPitch;
      ch.roll = newRoll;
      ch.delta = newDelta;
      ch.status = newStatus;
      ch.vcap = Number(nextVcap.toFixed(2));
      ch.savedCount += 1;
      saveLocalState();
      notify();
    }
  }

  function updateSchedule() {
    clearInterval(periodTimer);
    periodTimer = null;

    document.querySelectorAll('input[name="sensorPeriod"]').forEach((r) => {
      r.checked = r.value === state.sensorPeriod;
    });

    if (state.sensorPeriod === 'event') {
      el.periodDesc.textContent =
        'Power Saving Mode: reports are only sent when slope tilt reaches Warning (≥ 2.0°) or Danger (≥ 5.0°).';
      return;
    }

    const ms = Number(state.sensorPeriod);
    el.periodDesc.textContent = `Sensor checks slope tilt every ${Math.round(ms / 1000)} seconds.`;
    periodTimer = setInterval(() => runSimulationStep(), ms);
  }

  function render() {
    const ch = state.nodes[state.selectedChannelId];
    if (!ch) return;

    if (el.simChannelSelect.value !== ch.id) {
      el.simChannelSelect.value = ch.id;
    }
    el.simStatusPill.className = `status-pill status-${ch.status.toLowerCase()}`;
    el.simStatusPill.textContent = statusLabel(ch.status);
    el.simDelta.textContent = `${ch.delta.toFixed(2)}°`;
    el.simBattery.textContent = `${vcapToBatteryPct(ch.vcap)}%`;
    el.simLastTx.textContent = ch.lastTxTime === '-' ? '-' : `${ch.lastTxTime} WIB`;

    if (ch.txActive) {
      el.txPulseBadge.classList.add('transmitting');
      el.txPulseText.textContent = 'SENDING REPORT';
    } else {
      el.txPulseBadge.classList.remove('transmitting');
      el.txPulseText.textContent = 'STANDBY';
    }
  }

  el.simChannelSelect.addEventListener('change', (e) => {
    state.selectedChannelId = e.target.value;
    saveLocalState();
    syncSlidersFromNode();
    render();
  });

  el.simPitchSlider.addEventListener('input', (e) => {
    simTargetPitch = parseFloat(e.target.value);
    el.simPitchVal.textContent = `${simTargetPitch.toFixed(2)}°`;
    runSimulationStep(simTargetPitch, simTargetRoll);
  });

  el.simRollSlider.addEventListener('input', (e) => {
    simTargetRoll = parseFloat(e.target.value);
    el.simRollVal.textContent = `${simTargetRoll.toFixed(2)}°`;
    runSimulationStep(simTargetPitch, simTargetRoll);
  });

  document.querySelectorAll('.btn-preset[data-pitch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      simTargetPitch = parseFloat(btn.dataset.pitch);
      simTargetRoll = parseFloat(btn.dataset.roll);
      simHarvesterMw = parseInt(btn.dataset.vib, 10);
      el.simPitchSlider.value = simTargetPitch;
      el.simRollSlider.value = simTargetRoll;
      el.simPitchVal.textContent = `${simTargetPitch.toFixed(2)}°`;
      el.simRollVal.textContent = `${simTargetRoll.toFixed(2)}°`;
      runSimulationStep(simTargetPitch, simTargetRoll);
    });
  });

  document.querySelectorAll('input[name="sensorPeriod"]').forEach((radio) => {
    radio.addEventListener('change', (e) => {
      state.sensorPeriod = e.target.value;
      saveLocalState();
      updateSchedule();
    });
  });

  populateChannels();
  syncSlidersFromNode();
  updateSchedule();
  bindCommonUi();
  subscribe(render);
  notify();
  connectBackend();
})();
