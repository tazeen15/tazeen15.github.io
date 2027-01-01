/* ------------------------------------------------------------------
   HPE 3PAR storage path demo
   1. PATHS and FAULTS describe the network.
   2. getNetworkState() works out what still functions.
   3. drawDiagram() and the show...() functions display the result.
   ------------------------------------------------------------------ */

// 1. THE NETWORK: an ESXi host, two Brocade fabrics and a two-node HPE 3PAR.
// 3PAR ports are written node:slot:port. Each port's partner is the same
// slot and port on the other node, so 0:1:1 and 1:1:1 are partners.
const PATHS = [
  { hba: 'HBA 1', fabric: 'A', node: 0, port: '0:1:1' },
  { hba: 'HBA 1', fabric: 'A', node: 1, port: '1:1:1' },
  { hba: 'HBA 2', fabric: 'B', node: 0, port: '0:1:2' },
  { hba: 'HBA 2', fabric: 'B', node: 1, port: '1:1:2' },
];

// Each fault says which paths it blocks, and how I would diagnose it.
const FAULTS = {
  cable: {
    title: 'Cable pulled: HBA 1 to Fabric A',
    reason: 'no link',
    blocks: (path) => path.fabric === 'A',
    sees: 'HBA 1 reports link down, so both of its paths are dead. The Fabric A switch and the 3PAR are healthy.',
    find: 'On ESXi, <code>esxcli storage core adapter list</code> shows link-down. On the switch, <code>switchshow</code> shows no light on that port. That leaves the cable, an optic or a port.',
    prove:
      'The link is up, both paths are active, <code>showhost</code> on the 3PAR lists HBA 1 on both nodes, and <code>porterrshow</code> counters are not rising.',
  },
  zone: {
    title: 'Zoning broken: Fabric B',
    reason: 'not zoned',
    blocks: (path) => path.fabric === 'B',
    sees: 'HBA 2 still shows link up, but both of its paths are gone. A healthy port light can mislead you here.',
    find: '<code>nsshow</code> lists devices logged in to that switch, and <code>nscamshow</code> lists those on other switches. If the host and 3PAR ports are both there, <code>cfgactvshow</code> shows whether the active zone still holds them.',
    prove:
      'Correct the zone, enable the configuration and rescan the host. Both paths return, and <code>showhost</code> lists HBA 2 on both nodes.',
  },
  node: {
    title: 'Node 1 failed on the 3PAR',
    blocks: () => false, // Persistent Ports keeps these paths alive on Node 0
    sees: 'Almost nothing. Persistent Ports moves the identities of 1:1:1 and 1:1:2 to their partner ports on Node 0, so no path is lost because of the node. Checking only the host would miss this fault.',
    find: 'On the 3PAR, <code>shownode</code> shows Node 1 is missing from the cluster. In <code>showport</code>, the FailoverState column shows its ports as failed_over. <code>showalert</code> gives the hardware alert.',
    prove:
      'Node 1 has rejoined the cluster, its ports have failed back and are ready, and <code>checkhealth</code> reports no node or port problems.',
  },
};

// 2. THE LOGIC
// A path works when no active fault blocks it. If Node 1 is down, Node 0 serves its paths.
function getNetworkState(activeFaults) {
  const nodeOk = !activeFaults.includes('node');
  const paths = PATHS.map((path) => {
    const causes = activeFaults.filter((id) => FAULTS[id].blocks(path));
    return {
      ...path,
      works: causes.length === 0,
      reasons: causes.map((id) => FAULTS[id].reason),
      servedBy: nodeOk ? path.node : 0,
    };
  });
  return {
    paths,
    working: paths.filter((path) => path.works).length,
    cableOk: !activeFaults.includes('cable'),
    zoneOk: !activeFaults.includes('zone'),
    nodeOk,
  };
}

// 3. THE DISPLAY
const byId = (id) => document.getElementById(id);
const faultButtons = [...document.querySelectorAll('[data-fault]')];
const narrowScreen = window.matchMedia('(max-width: 900px)');
let activeFaults = [];

// Box positions: [x, y, width, height]
const WIDE = {
  size: [760, 430],
  host: [2, 95, 176, 240],
  fabricA: [270, 40, 176, 92],
  fabricB: [270, 298, 176, 92],
  node0: [560, 40, 180, 92],
  node1: [560, 298, 180, 92],
  volume: [560, 175, 180, 80],
};
const NARROW = {
  size: [380, 640],
  host: [30, 4, 320, 122],
  fabricA: [2, 224, 172, 84],
  fabricB: [206, 224, 172, 84],
  node0: [2, 440, 172, 84],
  node1: [206, 440, 172, 84],
  volume: [60, 572, 260, 62],
};

// The edge point of a box where a cable plugs in. "offset" slides it along the edge.
function plug(layout, box, side, offset) {
  const [x, y, w, h] = layout[box];
  return layout === NARROW
    ? [x + w / 2 + offset, side === 'out' ? y + h : y]
    : [side === 'out' ? x + w : x, y + h / 2 + offset];
}

function curve(layout, [x1, y1], [x2, y2]) {
  const midX = (x1 + x2) / 2,
    midY = (y1 + y2) / 2;
  return layout === NARROW
    ? `M${x1} ${y1}C${x1} ${midY} ${x2} ${midY} ${x2} ${y2}`
    : `M${x1} ${y1}C${midX} ${y1} ${midX} ${y2} ${x2} ${y2}`;
}

// A link is "live" (carrying data), "idle" (connected, no data) or "broken".
function drawLink(path, colour, status, crossAt) {
  let svg = `<path class="link ${colour} ${status}" d="${path}"/>`;
  if (status === 'live') svg += `<path class="flow" d="${path}"/>`;
  if (crossAt) {
    const [x, y] = crossAt;
    svg +=
      `<circle class="cross-bg" cx="${x}" cy="${y}" r="15"/>` +
      `<path class="cross" d="M${x - 6} ${y - 6}l12 12m0 -12l-12 12"/>`;
  }
  return svg;
}

function drawBox(layout, box, title, detail, ok) {
  const [x, y, w, h] = layout[box];
  return `<g class="${ok ? '' : 'bad'}" data-box="${box}">
    <rect class="box" x="${x}" y="${y}" width="${w}" height="${h}" rx="5"/>
    <circle class="lamp" cx="${x + w - 18}" cy="${y + 18}" r="6"/>
    <text x="${x + 16}" y="${y + h / 2 - 2}">${title}</text>
    <text class="detail" x="${x + 16}" y="${y + h / 2 + 20}">${detail}</text></g>`;
}

function drawDiagram(state) {
  const layout = narrowScreen.matches ? NARROW : WIDE;
  const spread = layout === NARROW ? 102 : 74;
  const works = (fabric, node) =>
    state.paths.some((p) => p.fabric === fabric && (node === undefined || p.servedBy === node) && p.works);
  let svg = '';

  // Host to fabrics
  for (const fabric of ['A', 'B']) {
    const from = plug(layout, 'host', 'out', fabric === 'A' ? -spread : spread);
    const to = plug(layout, 'fabric' + fabric, 'in', 0);
    const pulled = fabric === 'A' && !state.cableOk;
    svg += drawLink(
      curve(layout, from, to),
      `fabric-${fabric.toLowerCase()}`,
      pulled ? 'broken' : works(fabric) ? 'live' : 'idle',
      pulled && [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2],
    );
  }
  // Fabrics to 3PAR nodes
  for (const fabric of ['A', 'B'])
    for (const node of [0, 1]) {
      const from = plug(layout, 'fabric' + fabric, 'out', node === 0 ? -20 : 20);
      const to = plug(layout, 'node' + node, 'in', fabric === 'A' ? -20 : 20);
      const down = node === 1 && !state.nodeOk;
      svg += drawLink(
        curve(layout, from, to),
        `fabric-${fabric.toLowerCase()}`,
        down ? 'broken' : works(fabric, node) ? 'live' : 'idle',
      );
    }
  // Nodes to volume
  const [vx, vy, vw, vh] = layout.volume;
  const inside =
    layout === NARROW
      ? { 0: `M110 524V${vy}`, 1: `M270 524V${vy}` }
      : { 0: `M${vx + vw / 2} 132V${vy}`, 1: `M${vx + vw / 2} 298V${vy + vh}` };
  for (const node of [0, 1]) {
    const down = node === 1 && !state.nodeOk;
    const used = state.paths.some((p) => p.servedBy === node && p.works);
    svg += drawLink(inside[node], 'array-link', down ? 'broken' : used ? 'live' : 'idle');
  }

  const running = state.working > 0;
  svg += drawBox(layout, 'host', 'ESXi host', running ? 'VM running' : 'VM has no storage', running);
  svg += drawBox(layout, 'fabricA', 'Fabric A', 'Switch online', true);
  svg += drawBox(
    layout,
    'fabricB',
    'Fabric B',
    state.zoneOk ? 'Switch online' : 'Zone missing',
    state.zoneOk,
  );
  svg += drawBox(layout, 'node0', '3PAR Node 0', state.nodeOk ? 'Online' : 'Runs Node 1 ports', true);
  svg += drawBox(layout, 'node1', '3PAR Node 1', state.nodeOk ? 'Online' : 'Down', state.nodeOk);
  svg += drawBox(
    layout,
    'volume',
    '3PAR volume',
    running ? 'Host can reach it' : 'Host cannot reach it',
    running,
  );

  // Host port labels
  for (const [name, offset] of [
    ['HBA 1', -spread],
    ['HBA 2', spread],
  ]) {
    const [x, y] = plug(layout, 'host', 'out', offset);
    svg +=
      layout === NARROW
        ? `<text class="detail" text-anchor="middle" x="${x}" y="${y - 9}">${name}</text>`
        : `<text class="detail" text-anchor="end" x="${x - 12}" y="${y + 5}">${name}</text>`;
  }

  const diagram = byId('rig');
  diagram.setAttribute('viewBox', `0 0 ${layout.size.join(' ')}`);
  diagram.setAttribute(
    'aria-label',
    `HPE 3PAR storage diagram. ${state.working} of 4 paths working. Node 1 is ${state.nodeOk ? 'online' : 'down'}.`,
  );
  diagram.innerHTML = svg;
}

function showSummary(state) {
  byId('state').textContent =
    state.working === 0
      ? 'No paths left. The VM can’t reach its storage.'
      : state.working === 2
        ? '2 of 4 paths left. The VM keeps running.'
        : state.nodeOk
          ? 'All 4 paths are up.'
          : 'All 4 paths stay up, but the 3PAR has lost a node.';
  byId('advice').textContent =
    state.working === 0
      ? 'ESXi keeps retrying the VM’s I/O, but the VM can hang. I would restore one path first, then repair the rest.'
      : state.working === 2 && !state.nodeOk
        ? 'Both paths now depend on one fabric and one node. One more failure could stop the VM, so this is urgent.'
        : state.working === 2
          ? 'Nothing has stopped yet, but everything now depends on one fabric.'
          : state.nodeOk
            ? 'Losing any one part should not stop the VM. Cause a fault to test that.'
            : 'The host looks healthy, so the array is where you find this one. Node 0 is now carrying everything.';
}

function showPaths(state) {
  byId('routes').innerHTML = state.paths
    .map(
      (path) =>
        `<tr class="${path.works ? '' : 'dead'}"><td>${path.hba}</td><td>${path.fabric}</td><td>${path.port}</td>` +
        `<td>${!path.works ? 'Dead: ' + path.reasons.join(', ') : path.servedBy === path.node ? 'Active' : 'Active on Node\u00a00'}</td></tr>`,
    )
    .join('');
}

// One explanation per active fault. The newest is on top and open.
function showDiagnosis() {
  byId('diag').innerHTML = [...activeFaults]
    .reverse()
    .map((id, index) => {
      const fault = FAULTS[id];
      return `<details ${index === 0 ? 'open' : ''}><summary>${fault.title}</summary><dl>
      <dt>What the host sees</dt><dd>${fault.sees}</dd>
      <dt>How I find it</dt><dd>${fault.find}</dd>
      <dt>How I prove the fix</dt><dd>${fault.prove}</dd></dl></details>`;
    })
    .join('');
}

function update() {
  const state = getNetworkState(activeFaults);
  drawDiagram(state);
  showSummary(state);
  showPaths(state);
  showDiagnosis();
  faultButtons.forEach((button) =>
    button.setAttribute('aria-pressed', activeFaults.includes(button.dataset.fault)),
  );
  byId('fix').disabled = activeFaults.length === 0;
}

// Clicking a fault switches it on. Clicking it again repairs it.
faultButtons.forEach((button) =>
  button.addEventListener('click', () => {
    const id = button.dataset.fault;
    activeFaults = activeFaults.includes(id) ? activeFaults.filter((f) => f !== id) : [...activeFaults, id];
    update();
  }),
);

byId('fix').addEventListener('click', () => {
  activeFaults = [];
  update();
  faultButtons[0].focus();
});

narrowScreen.addEventListener('change', update);
update();
