/**
 * RAILSAFE - Channel Detail Page
 * Menampilkan ilustrasi Angular Deviation dan metrik channel terpilih
 */
(() => {
  const {
    state,
    statusLabel,
    vcapToBatteryPct,
    subscribe,
    notify,
    saveLocalState,
    bindCommonUi,
    connectBackend,
  } = window.RAILSAFE;

  const params = new URLSearchParams(window.location.search);
  const queryCh = params.get('ch');
  if (queryCh && state.nodes[queryCh]) {
    state.selectedChannelId = queryCh;
    saveLocalState();
  }

  const el = {
    channelSelect: document.getElementById('channelSelect'),
    detailSubtitle: document.getElementById('detailSubtitle'),
    channelStatusPill: document.getElementById('channelStatusPill'),
    slopeAssembly: document.getElementById('slopeAssembly'),
    hazardMarker: document.getElementById('hazardMarker'),
    svgAngleText: document.getElementById('svgAngleText'),
    detailDelta: document.getElementById('detailDelta'),
    detailSegment: document.getElementById('detailSegment'),
    detailBattery: document.getElementById('detailBattery'),
    capBarFill: document.getElementById('capBarFill'),
    detailVcap: document.getElementById('detailVcap'),
    detailLastTx: document.getElementById('detailLastTx'),
    detailTxCount: document.getElementById('detailTxCount'),
    detailPitch: document.getElementById('detailPitch'),
    detailRoll: document.getElementById('detailRoll'),
  };

  function populateSelect() {
    el.channelSelect.innerHTML = '';
    Object.values(state.nodes).forEach((ch) => {
      const opt = document.createElement('option');
      opt.value = ch.id;
      opt.textContent = `${ch.id} — ${ch.loc} (${ch.segment || 'DAOP 2'})`;
      el.channelSelect.appendChild(opt);
    });
    el.channelSelect.value = state.selectedChannelId;
  }

  function render() {
    const ch = state.nodes[state.selectedChannelId] || Object.values(state.nodes)[0];
    if (!ch) return;

    if (el.channelSelect.value !== ch.id) {
      el.channelSelect.value = ch.id;
    }

    const pct = vcapToBatteryPct(ch.vcap);
    el.detailSubtitle.textContent = `${ch.id} • ${ch.loc}`;
    el.channelStatusPill.className = `status-pill status-${ch.status.toLowerCase()}`;
    el.channelStatusPill.textContent = statusLabel(ch.status);

    const visualAngle = Math.max(-25, Math.min(25, ch.pitch * 2.4));
    el.slopeAssembly.setAttribute('transform', `rotate(${visualAngle.toFixed(1)} 190 185)`);
    el.hazardMarker.setAttribute('opacity', ch.status === 'NORMAL' ? '0' : '1');
    el.svgAngleText.textContent = `Angular Deviation Δ ${ch.delta.toFixed(2)}°`;

    el.detailDelta.textContent = `${ch.delta.toFixed(2)}°`;
    el.detailSegment.textContent = ch.segment || 'Cicalengka – Cirahayu Corridor';
    el.detailBattery.textContent = `${pct}%`;
    el.capBarFill.style.width = `${pct}%`;
    el.detailVcap.textContent = `Voltage ${Number(ch.vcap).toFixed(2)} V`;
    el.detailLastTx.textContent = ch.lastTxTime === '-' ? '-' : `${ch.lastTxTime} WIB`;
    el.detailTxCount.textContent = `Total reports: ${ch.txCount}`;
    el.detailPitch.textContent = `${Number(ch.pitch).toFixed(2)}°`;
    el.detailRoll.textContent = `${Number(ch.roll).toFixed(2)}°`;
  }

  el.channelSelect.addEventListener('change', (e) => {
    state.selectedChannelId = e.target.value;
    saveLocalState();
    render();
  });

  populateSelect();
  bindCommonUi();
  subscribe(render);
  notify();
  connectBackend();
})();
