/**
 * RAILSAFE - Overview Page
 * Peta interaktif Cicalengka - Cirahayu (kontur topografi, zoom/pan, device spot, simulasi kereta GAPEKA 2026 real-time)
 */
(() => {
  const {
    STATIONS,
    TRAINS_GAPEKA_2026,
    state,
    statusLabel,
    vcapToBatteryPct,
    subscribe,
    notify,
    saveLocalState,
    bindCommonUi,
    connectBackend,
  } = window.RAILSAFE;

  const STATION_COORDS = {
    CCL:  { x: 105,  y: 155, dy: -22 },
    NG:   { x: 235,  y: 212, dy: -22 },
    LBJ:  { x: 330,  y: 248, dy: -22 },
    LL:   { x: 455,  y: 248, dy: -22 },
    KRAI: { x: 570,  y: 270, dy: -22 },
    LO:   { x: 690,  y: 276, dy: -22 },
    CB:   { x: 810,  y: 295, dy: -22 },
    WB:   { x: 915,  y: 322, dy: -22 },
    BMW:  { x: 1005, y: 356, dy: -22 },
    CPD:  { x: 1078, y: 367, dy: -22 },
    CAA:  { x: 1150, y: 382, dy: -22 },
  };

  const DEVICE_COORDS = {
    'CH-01': { x: 170,  y: 184 },
    'CH-02': { x: 282,  y: 232 },
    'CH-03': { x: 392,  y: 249 },
    'CH-04': { x: 862,  y: 312 },
    'CH-05': { x: 1114, y: 374 },
  };

  const el = {
    mapViewport: document.getElementById('mapViewport'),
    mapStage: document.getElementById('mapStage'),
    mapStationsLayer: document.getElementById('mapStationsLayer'),
    mapDevicesLayer: document.getElementById('mapDevicesLayer'),
    mapTrainsLayer: document.getElementById('mapTrainsLayer'),
    mainRailPath: document.getElementById('mainRailPath'),
    gapekaLiveInfo: document.getElementById('gapekaLiveInfo'),

    btnZoomIn: document.getElementById('btnZoomIn'),
    btnZoomOut: document.getElementById('btnZoomOut'),
    btnZoomReset: document.getElementById('btnZoomReset'),
    zoomLabel: document.getElementById('zoomLabel'),

    mapSelId: document.getElementById('mapSelId'),
    mapSelStatus: document.getElementById('mapSelStatus'),
    mapSelLoc: document.getElementById('mapSelLoc'),
    mapSelDelta: document.getElementById('mapSelDelta'),
    mapSelAngles: document.getElementById('mapSelAngles'),
    mapSelBattery: document.getElementById('mapSelBattery'),
    mapSelTime: document.getElementById('mapSelTime'),
    mapDetailLink: document.getElementById('mapDetailLink'),
  };

  function statusColor(status) {
    if (status === 'BAHAYA') return '#DC2626';
    if (status === 'WASPADA') return '#EAB308';
    return '#16A34A';
  }

  function renderStationsOnMap() {
    const svgNS = 'http://www.w3.org/2000/svg';
    el.mapStationsLayer.innerHTML = '';
    STATIONS.forEach((st) => {
      const pos = STATION_COORDS[st.code];
      if (!pos) return;
      const g = document.createElementNS(svgNS, 'g');
      g.setAttribute('transform', `translate(${pos.x},${pos.y})`);

      const circle = document.createElementNS(svgNS, 'circle');
      circle.setAttribute('r', '7');
      circle.setAttribute('fill', '#FFFFFF');
      circle.setAttribute('stroke', '#0B2E4E');
      circle.setAttribute('stroke-width', '3');

      const nameText = document.createElementNS(svgNS, 'text');
      nameText.setAttribute('x', '0');
      nameText.setAttribute('y', String(pos.dy - 14));
      nameText.setAttribute('text-anchor', 'middle');
      nameText.setAttribute('fill', '#0B2E4E');
      nameText.setAttribute('font-size', '11');
      nameText.setAttribute('font-weight', '800');
      nameText.textContent = `${st.name.replace(' Station', '')} (${st.code})`;

      const kmText = document.createElementNS(svgNS, 'text');
      kmText.setAttribute('x', '0');
      kmText.setAttribute('y', String(pos.dy - 2));
      kmText.setAttribute('text-anchor', 'middle');
      kmText.setAttribute('fill', '#1F3A2E');
      kmText.setAttribute('font-size', '9.5');
      kmText.setAttribute('font-weight', '700');
      kmText.textContent = st.km;

      g.appendChild(circle);
      g.appendChild(nameText);
      g.appendChild(kmText);
      el.mapStationsLayer.appendChild(g);
    });
  }

  function renderDevicesOnMap() {
    const svgNS = 'http://www.w3.org/2000/svg';
    el.mapDevicesLayer.innerHTML = '';

    Object.values(state.nodes).forEach((ch) => {
      const pos = DEVICE_COORDS[ch.id];
      if (!pos) return;
      const isSelected = ch.id === state.selectedChannelId;
      const col = statusColor(ch.status);

      const g = document.createElementNS(svgNS, 'g');
      g.setAttribute('class', 'map-device-node');
      g.setAttribute('transform', `translate(${pos.x},${pos.y})`);

      if (isSelected || ch.status !== 'NORMAL') {
        const ring = document.createElementNS(svgNS, 'circle');
        ring.setAttribute('r', isSelected ? '17' : '14');
        ring.setAttribute('fill', col);
        ring.setAttribute('fill-opacity', '0.24');
        ring.setAttribute('stroke', col);
        ring.setAttribute('stroke-width', isSelected ? '2' : '1.2');
        g.appendChild(ring);
      }

      const pin = document.createElementNS(svgNS, 'g');
      pin.setAttribute('class', 'device-pin-bg');

      const box = document.createElementNS(svgNS, 'rect');
      box.setAttribute('x', '-10');
      box.setAttribute('y', '-12');
      box.setAttribute('width', '20');
      box.setAttribute('height', '14');
      box.setAttribute('rx', '3');
      box.setAttribute('fill', col);
      box.setAttribute('stroke', '#FFFFFF');
      box.setAttribute('stroke-width', '1.5');

      const ant = document.createElementNS(svgNS, 'line');
      ant.setAttribute('x1', '0');
      ant.setAttribute('y1', '-12');
      ant.setAttribute('x2', '0');
      ant.setAttribute('y2', '-19');
      ant.setAttribute('stroke', '#FFFFFF');
      ant.setAttribute('stroke-width', '1.8');

      const lbl = document.createElementNS(svgNS, 'text');
      lbl.setAttribute('x', '0');
      lbl.setAttribute('y', '15');
      lbl.setAttribute('text-anchor', 'middle');
      lbl.setAttribute('fill', '#0B2E4E');
      lbl.setAttribute('font-size', '9.5');
      lbl.setAttribute('font-weight', '800');
      lbl.textContent = ch.id;

      pin.appendChild(ant);
      pin.appendChild(box);
      g.appendChild(pin);
      g.appendChild(lbl);

      g.addEventListener('click', (ev) => {
        ev.stopPropagation();
        state.selectedChannelId = ch.id;
        saveLocalState();
        notify();
      });

      el.mapDevicesLayer.appendChild(g);
    });
  }

  function renderSelectedDeviceCard() {
    const ch = state.nodes[state.selectedChannelId] || Object.values(state.nodes)[0];
    if (!ch) return;
    const pct = vcapToBatteryPct(ch.vcap);

    el.mapSelId.textContent = ch.id;
    el.mapSelStatus.className = `status-pill status-${ch.status.toLowerCase()}`;
    el.mapSelStatus.textContent = statusLabel(ch.status);
    el.mapSelLoc.textContent = `${ch.loc} (${ch.segment || 'Cicalengka – Cirahayu Corridor'})`;
    el.mapSelDelta.textContent = `${ch.delta.toFixed(2)}°`;
    el.mapSelAngles.textContent = `${Number(ch.pitch).toFixed(2)}° / ${Number(ch.roll).toFixed(2)}°`;
    el.mapSelBattery.textContent = `${pct}%`;
    el.mapSelTime.textContent = ch.lastTxTime === '-' ? '-' : `${ch.lastTxTime} WIB`;
    el.mapDetailLink.href = `channel-detail.html?ch=${encodeURIComponent(ch.id)}`;
  }

  function render() {
    renderDevicesOnMap();
    renderSelectedDeviceCard();
  }

  // -------------------- ZOOM & PAN PETA --------------------
  let zoom = 1;
  let panX = 0;
  let panY = 0;
  let dragging = false;
  let startX = 0;
  let startY = 0;

  function applyMapTransform() {
    const rect = el.mapViewport.getBoundingClientRect();
    const maxPanX = Math.max(0, rect.width * (zoom - 1));
    const maxPanY = Math.max(0, rect.height * (zoom - 1));
    panX = Math.min(0, Math.max(-maxPanX, panX));
    panY = Math.min(0, Math.max(-maxPanY, panY));
    el.mapStage.style.transform = `translate(${panX}px, ${panY}px) scale(${zoom})`;
    el.zoomLabel.textContent = `${Math.round(zoom * 100)}%`;
  }

  function setZoom(nextZoom) {
    zoom = Math.min(2.6, Math.max(1, Number(nextZoom.toFixed(2))));
    if (zoom === 1) {
      panX = 0;
      panY = 0;
    }
    applyMapTransform();
  }

  el.btnZoomIn.addEventListener('click', () => setZoom(zoom + 0.25));
  el.btnZoomOut.addEventListener('click', () => setZoom(zoom - 0.25));
  el.btnZoomReset.addEventListener('click', () => setZoom(1));

  el.mapViewport.addEventListener('wheel', (e) => {
    e.preventDefault();
    setZoom(zoom + (e.deltaY < 0 ? 0.15 : -0.15));
  }, { passive: false });

  el.mapViewport.addEventListener('mousedown', (e) => {
    if (zoom <= 1) return;
    dragging = true;
    startX = e.clientX - panX;
    startY = e.clientY - panY;
  });

  window.addEventListener('mousemove', (e) => {
    if (!dragging) return;
    panX = e.clientX - startX;
    panY = e.clientY - startY;
    applyMapTransform();
  });

  window.addEventListener('mouseup', () => {
    dragging = false;
  });

  // -------------------- SIMULASI KERETA REAL-TIME GAPEKA 2026 --------------------
  function hmToMin(hhmm) {
    const [h, m] = hhmm.split(':').map(Number);
    return h * 60 + m;
  }

  function getActiveRealtimeTrains(now) {
    const nowMin = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
    const active = [];
    let nextTrip = null;
    let bestWait = Infinity;

    TRAINS_GAPEKA_2026.forEach((tr) => {
      (tr.trips || []).forEach((trip) => {
        const s = hmToMin(trip.start);
        let e = hmToMin(trip.end);
        let cur = nowMin;
        if (e < s) {
          e += 1440;
          if (cur < s) cur += 1440;
        }
        if (cur >= s && cur <= e) {
          const ratio = (cur - s) / Math.max(1, e - s);
          const t = trip.dir === 1 ? ratio : 1 - ratio;
          active.push({ train: tr, trip, t });
        } else {
          let wait = s - nowMin;
          if (wait < 0) wait += 1440;
          if (wait < bestWait) {
            bestWait = wait;
            nextTrip = { train: tr, trip, waitMin: Math.round(wait) };
          }
        }
      });
    });

    return { active, nextTrip };
  }

  function createTrainSvgElement(train, dir, x, y, angleDeg) {
    const svgNS = 'http://www.w3.org/2000/svg';
    const g = document.createElementNS(svgNS, 'g');
    g.setAttribute('transform', `translate(${x.toFixed(1)}, ${y.toFixed(1)})`);

    const body = document.createElementNS(svgNS, 'g');
    body.setAttribute('transform', `rotate(${angleDeg.toFixed(1)})`);

    const isGoods = train.category === 'Freight';
    const bodyColor = isGoods ? '#9A3412' : train.category === 'Economy' ? '#1E40AF' : '#0B3B3C';

    // Rangkaian gerbong belakang + lokomotif
    const car2 = document.createElementNS(svgNS, 'rect');
    car2.setAttribute('x', '-36');
    car2.setAttribute('y', '-8');
    car2.setAttribute('width', '20');
    car2.setAttribute('height', '11');
    car2.setAttribute('rx', '2');
    car2.setAttribute('fill', bodyColor);
    car2.setAttribute('stroke', '#FFFFFF');
    car2.setAttribute('stroke-width', '1.1');

    const loco = document.createElementNS(svgNS, 'rect');
    loco.setAttribute('x', '-14');
    loco.setAttribute('y', '-10');
    loco.setAttribute('width', '28');
    loco.setAttribute('height', '13');
    loco.setAttribute('rx', '3');
    loco.setAttribute('fill', '#CC4B24');
    loco.setAttribute('stroke', '#FFFFFF');
    loco.setAttribute('stroke-width', '1.3');

    const cab = document.createElementNS(svgNS, 'rect');
    cab.setAttribute('x', dir === 1 ? '4' : '-10');
    cab.setAttribute('y', '-7');
    cab.setAttribute('width', '7');
    cab.setAttribute('height', '6');
    cab.setAttribute('rx', '1');
    cab.setAttribute('fill', '#FEF08A');

    body.appendChild(car2);
    body.appendChild(loco);
    body.appendChild(cab);
    g.appendChild(body);

    const arrow = dir === 1 ? '→ CAA' : '← CCL';
    const labelText = `${train.name} (${arrow})`;
    const labelW = Math.max(116, labelText.length * 5.8 + 14);

    const pill = document.createElementNS(svgNS, 'rect');
    pill.setAttribute('x', String(-labelW / 2));
    pill.setAttribute('y', '-32');
    pill.setAttribute('width', String(labelW));
    pill.setAttribute('height', '17');
    pill.setAttribute('rx', '5');
    pill.setAttribute('fill', '#0B3B3C');
    pill.setAttribute('opacity', '0.92');

    const txt = document.createElementNS(svgNS, 'text');
    txt.setAttribute('x', '0');
    txt.setAttribute('y', '-20');
    txt.setAttribute('text-anchor', 'middle');
    txt.setAttribute('fill', '#FFFFFF');
    txt.setAttribute('font-size', '9.5');
    txt.setAttribute('font-weight', '700');
    txt.textContent = labelText;

    g.appendChild(pill);
    g.appendChild(txt);
    return g;
  }

  function renderTrains() {
    if (!el.mainRailPath || !el.mapTrainsLayer) return;
    const totalLen = el.mainRailPath.getTotalLength();
    el.mapTrainsLayer.innerHTML = '';

    const { active, nextTrip } = getActiveRealtimeTrains(new Date());
    if (active.length > 0) {
      const names = active.map((a) => `${a.train.name} (${a.trip.start}–${a.trip.end})`).join(' • ');
      el.gapekaLiveInfo.textContent = `Real-Time GAPEKA 2026: ${active.length} train(s) passing — ${names}`;
    } else if (nextTrip) {
      el.gapekaLiveInfo.textContent =
        `Real-Time GAPEKA 2026: No active train right now • Next: ${nextTrip.train.name} at ${nextTrip.trip.start} WIB (in ${nextTrip.waitMin} min)`;
    }

    active.forEach(({ train, trip, t }) => {
      const dist = Math.max(2, Math.min(totalLen - 2, t * totalLen));
      const p1 = el.mainRailPath.getPointAtLength(dist);
      const p2 = el.mainRailPath.getPointAtLength(Math.min(totalLen, dist + 3));
      const angleDeg = (Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180) / Math.PI;
      el.mapTrainsLayer.appendChild(createTrainSvgElement(train, trip.dir, p1.x, p1.y, angleDeg));
    });
  }

  function animateLoop() {
    renderTrains();
    requestAnimationFrame(animateLoop);
  }

  renderStationsOnMap();
  bindCommonUi();
  subscribe(render);
  notify();
  connectBackend();
  requestAnimationFrame(animateLoop);
})();
