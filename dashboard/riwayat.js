/**
 * RAILSAFE - Riwayat Peringatan Page
 */
(() => {
  const {
    state,
    statusLabel,
    vcapToBatteryPct,
    clearLogs,
    subscribe,
    notify,
    bindCommonUi,
    connectBackend,
  } = window.RAILSAFE;

  let activeFilter = 'ALL';
  const logTableBody = document.getElementById('logTableBody');
  const btnClearLogs = document.getElementById('btnClearLogs');

  function render() {
    const filtered = state.logs.filter((row) => {
      if (activeFilter === 'BAHAYA') return row.status === 'BAHAYA';
      if (activeFilter === 'ALERT') return row.status === 'WASPADA' || row.status === 'BAHAYA';
      return true;
    });

    logTableBody.innerHTML = '';
    if (filtered.length === 0) {
      logTableBody.innerHTML =
        '<tr><td colspan="8" style="text-align:center;color:#72544D;">No alert history found for this filter.</td></tr>';
      return;
    }

    filtered.forEach((row) => {
      const pct = row.batteryPct ?? vcapToBatteryPct(row.vcap);
      const t = String(row.time || '-').slice(0, 5);
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${t === '-' ? '-' : `${t} WIB`}</td>
        <td><strong>${row.id}</strong></td>
        <td>${row.loc}</td>
        <td><strong>${row.delta}°</strong></td>
        <td>${row.pitch}° / ${row.roll}°</td>
        <td>${pct}%</td>
        <td><span class="status-pill status-${String(row.status || 'normal').toLowerCase()}">${statusLabel(row.status)}</span></td>
        <td><span class="reason-tag">${row.reason || 'SLOPE_CHANGE'}</span></td>
      `;
      logTableBody.appendChild(tr);
    });
  }

  document.querySelectorAll('.filter-group [data-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeFilter = btn.dataset.filter;
      document.querySelectorAll('.filter-group [data-filter]').forEach((b) => b.classList.remove('active-filter'));
      btn.classList.add('active-filter');
      render();
    });
  });

  btnClearLogs.addEventListener('click', clearLogs);

  bindCommonUi();
  subscribe(render);
  notify();
  connectBackend();
})();
