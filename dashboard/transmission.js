/**
 * RAILSAFE - Transmission Activity Page
 * Transmission efficiency summary, per-channel status, and activity log
 */
(() => {
  const {
    state,
    statusLabel,
    vcapToBatteryPct,
    subscribe,
    notify,
    bindCommonUi,
    connectBackend,
  } = window.RAILSAFE;

  const el = {
    txSentTotal: document.getElementById('txSentTotal'),
    txSavedTotal: document.getElementById('txSavedTotal'),
    txEfficiency: document.getElementById('txEfficiency'),
    txPeriodInfo: document.getElementById('txPeriodInfo'),
    txChannelGrid: document.getElementById('txChannelGrid'),
    txChannelFilter: document.getElementById('txChannelFilter'),
    txLogBody: document.getElementById('txLogBody'),
  };

  let selectedFilter = 'ALL';

  function periodLabel(val) {
    if (val === 'event') return 'Only when slope tilt occurs';
    return `Every ${Math.round(Number(val) / 1000)} seconds`;
  }

  function populateFilter() {
    el.txChannelFilter.innerHTML = '<option value="ALL">All Channels</option>';
    Object.values(state.nodes).forEach((ch) => {
      const opt = document.createElement('option');
      opt.value = ch.id;
      opt.textContent = `${ch.id} — ${ch.loc}`;
      el.txChannelFilter.appendChild(opt);
    });
    el.txChannelFilter.value = selectedFilter;
  }

  function render() {
    const channels = Object.values(state.nodes);
    const totalTx = channels.reduce((s, c) => s + (c.txCount || 0), 0);
    const totalSaved = channels.reduce((s, c) => s + (c.savedCount || 0), 0);
    const totalCycles = totalTx + totalSaved;
    const eff = totalCycles > 0 ? ((totalSaved / totalCycles) * 100).toFixed(1) : '0.0';

    el.txSentTotal.textContent = totalTx;
    el.txSavedTotal.textContent = totalSaved;
    el.txEfficiency.textContent = `${eff}%`;
    el.txPeriodInfo.textContent = `Active period: ${periodLabel(state.sensorPeriod)}`;

    el.txChannelGrid.innerHTML = '';
    channels.forEach((ch) => {
      const pct = vcapToBatteryPct(ch.vcap);
      const chCycles = (ch.txCount || 0) + (ch.savedCount || 0);
      const chEff = chCycles > 0 ? (((ch.savedCount || 0) / chCycles) * 100).toFixed(0) : '0';

      const card = document.createElement('div');
      card.className = 'node-item';
      card.innerHTML = `
        <div class="node-item-top">
          <span class="node-id">${ch.id}</span>
          <span class="tx-live-indicator ${ch.txActive ? 'transmitting' : ''}">
            <span class="dot"></span>
            ${ch.txActive ? 'SENDING' : 'STANDBY'}
          </span>
        </div>
        <div class="node-loc">${ch.loc}</div>
        <div class="node-metrics">
          <span>TX: <strong>${ch.txCount || 0}</strong></span>
          <span>Saved: <strong>${ch.savedCount || 0} (${chEff}%)</strong></span>
          <span>Battery: <strong>${pct}%</strong></span>
        </div>
      `;
      card.addEventListener('click', () => {
        selectedFilter = ch.id;
        el.txChannelFilter.value = ch.id;
        renderLogs();
      });
      el.txChannelGrid.appendChild(card);
    });

    renderLogs();
  }

  function renderLogs() {
    const rows = state.logs.filter((r) => selectedFilter === 'ALL' || r.id === selectedFilter);
    el.txLogBody.innerHTML = '';
    if (rows.length === 0) {
      el.txLogBody.innerHTML =
        '<tr><td colspan="7" style="text-align:center;color:#72544D;">No transmission activity recorded for this filter.</td></tr>';
      return;
    }

    rows.forEach((row) => {
      const pct = row.batteryPct ?? vcapToBatteryPct(row.vcap);
      const t = String(row.time || '-').slice(0, 5);
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${t === '-' ? '-' : `${t} WIB`}</td>
        <td><strong>${row.id}</strong></td>
        <td>${row.loc}</td>
        <td><strong>${row.delta}°</strong></td>
        <td>${pct}%</td>
        <td><span class="status-pill status-${String(row.status || 'normal').toLowerCase()}">${statusLabel(row.status)}</span></td>
        <td><span class="reason-tag">${row.reason || 'SLOPE_CHANGE'}</span></td>
      `;
      el.txLogBody.appendChild(tr);
    });
  }

  el.txChannelFilter.addEventListener('change', (e) => {
    selectedFilter = e.target.value;
    renderLogs();
  });

  populateFilter();
  bindCommonUi();
  subscribe(render);
  notify();
  connectBackend();
})();
