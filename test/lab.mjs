const $ = (id) => document.getElementById(id);
const icons = {
  cube: 'M12 2 22 7.5V17L12 22 2 17V7.5ZM2 7.5 12 13l10-5.5M12 13v9M7 5l10 5M6 13v1m12 0v1',
  check: 'M20 12a8 8 0 1 1-4-7M9 11l3 3 9-10',
  arrow: 'M6 18 18 6M7 6h11v11',
  controls: 'M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zM13 15h4v4h-4z',
  reset: 'M3 5v6h6M3 11a9 9 0 1 1 2 7',
  box: 'M3 3h18v14H3zM8 21h8M12 17v4',
  split: 'M3 4h18v16H3zM12 4v16',
  dice: 'M6 3h12q3 0 3 3v12q0 3-3 3H6q-3 0-3-3V6q0-3 3-3M8 8h.4M16 8h.4M12 12h.4M8 16h.4M16 16h.4',
  stop: 'M6 6h12v12H6z',
  grid: 'M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18',
  trash: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
};
for (const i of document.querySelectorAll('[data-icon]'))
  i.outerHTML =
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><path d="' +
    icons[i.dataset.icon] +
    '"/></svg>';
function tabs(group, id) {
  if (group === 'settings')
    $('launchLabel').textContent = id === 'builder' ? 'Save & roll' : 'Roll dice';
  for (const b of $(group).querySelectorAll('button')) {
    const active = b.dataset.tab === id;
    b.classList.toggle('active', active);
    b.setAttribute('aria-pressed', active);
    $(b.dataset.tab).hidden = !active;
  }
}
for (const group of ['settings', 'reports'])
  for (const b of $(group).querySelectorAll('button')) b.onclick = () => tabs(group, b.dataset.tab);
function safe(fn) {
  return (...args) => {
    $('error').textContent = '';
    try {
      return fn(...args);
    } catch (e) {
      $('error').textContent = e.message;
    }
  };
}
const el = (tag, text) => {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
};
let engines = {},
  mode = 'both',
  active = [],
  last = null,
  pending = false,
  timer,
  image = null;
const records = [];
const primary = () => engines[mode === 'both' ? 'css' : mode];
const names = () => (mode === 'both' ? ['css', 'canvas'] : [mode]);
function configure() {
  for (const d of Object.values(engines)) {
    d.canvasInteraction = $('interaction').checked;
    d.canvasPolyhedra = $('polyhedra').checked;
    d.canvasModels = Array.from(document.querySelectorAll('input[name=model]:checked'), modelId);
    d.maxValue = $('max').valueAsNumber;
    d.allowZero = $('zero').checked;
    d.stopTime = $('duration').valueAsNumber;
    d.rdChangerAmount = $('changes').valueAsNumber;
  }
}
function skin() {
  for (const d of Object.values(engines)) {
    d.bgSkin = $('transparent').checked ? 'transparent' : $('fill').value;
    d.borderSkin = $('border').value;
    d.textSkin = $('ink').value;
    d.selectionBgSkin = $('selection').value;
    d.selectionTextSkin = $('selected').value;
    d.autoResizeImages = $('resizeImages').checked;
    d.setBgImg(image);
    if ($('target').value === 'all') d.updateDicesSkin();
    else d.updateDiceSkin(Number($('target').value));
  }
}
// One logical die can have two renderers in Compare mode.
let controls = [];
function selectedDice() {
  const target = $('spinTarget').value;
  return controls.filter(
    (entry, i) => !entry.stopped && (target === 'all' || i === Number(target)),
  );
}
function stopDice(entries) {
  for (const entry of entries) {
    for (const batch of active) batch.dice[entry.index].stop();
    entry.stopped = true;
  }
  if (controls.every((entry) => entry.stopped)) finish(false);
  else {
    const left = controls.filter((entry) => !entry.stopped).length;
    $('status').textContent = left + ' of ' + controls.length + ' still active';
    refreshControls();
  }
}
function updateSpin(change) {
  for (const entry of selectedDice()) {
    if (!entry.spin?.active) continue;
    const settings = change(entry);
    for (const batch of active) batch.dice[entry.index].spin?.set(settings);
    entry.settings = entry.spin.settings;
  }
  refreshSpin();
}
const sliders = [
  ['speed', 'spinSpeed', 'speedOut', '×'],
  ['transitionMs', 'spinTransition', 'transitionOut', ' ms'],
  ['x', 'spinX', 'xOut', '°/s'],
  ['y', 'spinY', 'yOut', '°/s'],
];
function refreshSpin() {
  const entries = selectedDice();
  const adjustable = entries.filter((entry) => entry.spin?.active);
  $('stopSelected').textContent = $('spinTarget').value === 'all' ? 'Stop all' : 'Stop selected';
  $('spinSettings').hidden = !adjustable.length;
  $('spinHint').textContent = adjustable.length
    ? 'Canvas only · Negative rates reverse an axis. Pause keeps the result hidden.'
    : 'Use an infinite Canvas roll for live speed and direction controls.';
  if (!adjustable.length) return;
  $('pauseSpin').textContent = adjustable.every((e) => e.spin.settings.speed === 0)
    ? 'Resume'
    : 'Pause';
  for (const [key, id, out, unit] of sliders) {
    const first = adjustable[0].spin.settings[key];
    $(id).value = first;
    $(out).textContent = adjustable.every((e) => e.spin.settings[key] === first)
      ? first + unit
      : 'Mixed';
  }
}
function refreshControls() {
  $('spinControls').hidden = !pending || !active.length;
  if ($('spinControls').hidden) return;
  const previous = $('spinTarget').value;
  $('spinTarget').replaceChildren(new Option('All active dice', 'all'));
  for (const entry of controls) {
    const i = entry.index;
    const option = new Option(
      'Die ' + (i + 1) + ' · d' + last.sides[i] + (entry.stopped ? ' · stopped' : ''),
      i,
    );
    option.disabled = entry.stopped;
    $('spinTarget').add(option);
    if (!entry.stopped && previous === String(i)) option.selected = true;
    entry.spin = active.find((batch) => batch.dice[i].spin)?.dice[i].spin;
    if (entry.spin) {
      entry.initial ??= entry.spin.settings;
      if (entry.settings) entry.spin.set(entry.settings);
      entry.settings = entry.spin.settings;
    }
  }
  refreshSpin();
}
$('spinTarget').onchange = refreshSpin;
$('stopSelected').onclick = () => stopDice(selectedDice());
$('stopNext').onclick = () => stopDice([controls.find((e) => !e.stopped)]);
for (const [key, id] of sliders) {
  $(id).oninput = () => updateSpin(() => ({ [key]: $(id).valueAsNumber }));
}
$('pauseSpin').onclick = () => {
  const resume = $('pauseSpin').textContent === 'Resume';
  updateSpin((entry) => {
    const { speed } = entry.spin.settings;
    if (speed) entry.previousSpeed = speed;
    return { speed: resume ? entry.previousSpeed || 1 : 0 };
  });
};
$('reverseSpin').onclick = () =>
  updateSpin(({ spin }) => ({ x: -spin.settings.x, y: -spin.settings.y }));
$('resetSpin').onclick = () => updateSpin((entry) => entry.initial);
$('spinDemo').onclick = safe(() => {
  if (primary().destroyed) create();
  if (!names().includes('canvas')) selectMode('canvas');
  $('expression').value = 'd6,d12,d20';
  $('operation').value = 'roll';
  $('infinite').checked = true;
  sync();
  launch();
});
function clear() {
  controls = [];
  $('spinControls').hidden = true;
  clearTimeout(timer);
  for (const d of Object.values(engines)) d.clearDiceArea();
  active = [];
  last = null;
  pending = false;
  $('target').length = 1;
  $('status').textContent = 'Waiting for a roll';
  $('error').textContent = '';
  $('stop').disabled = true;
  $('result').replaceChildren(el('p', 'No dice to display.'));
  document.querySelector('pre').textContent = '';
}
function destroy() {
  clear();
  for (const d of Object.values(engines)) d.destroy();
  $('status').textContent = 'Instances destroyed';
  $('launch').disabled = true;
}
function create() {
  destroy();
  engines = {};
  for (const renderer of ['css', 'canvas', 'auto']) {
    const d = new TinyDices($(renderer), undefined, { renderer });
    for (const [name, mesh] of customMeshes) d.registerCanvasModel(name, mesh);
    engines[renderer] = d;
  }
  $('launch').disabled = false;
  updateAutoLabel();
  $('status').textContent = 'Ready to roll';
  configure();
  skin();
}
function json(data, show = true) {
  document.querySelector('pre').textContent = JSON.stringify(data, null, 2);
  if (show) tabs('reports', 'json');
}
function updateAutoLabel() {
  if (mode === 'auto')
    $('autoLabel').textContent =
      engines.auto.resolvedRenderer === 'canvas' ? 'Auto · Canvas' : 'Auto · CSS 3D';
}
function snapshot() {
  updateAutoLabel();
  if (pending) {
    json({ input: last.input, method: last.method, status: 'Rolling' }, false);
    return;
  }
  json(
    {
      ...last,
      selectedRenderers: names().map((name) => engines[name].resolvedRenderer),
      renderers: Object.fromEntries(
        active.map(({ name, dice }) => [
          name,
          dice.map((d) => ({ result: d.result, sequence: d.sequence })),
        ]),
      ),
    },
    false,
  );
}
function summary() {
  const box = el('div', '');
  box.className = 'summary';
  const info = el('div', last.input);
  info.append(
    el(
      'p',
      last.method + ' · ' + last.values.length + (last.values.length === 1 ? ' die' : ' dice'),
    ),
  );
  if (last.method === 'rollText') {
    box.append(el('b', last.total), info);
    $('result').replaceChildren(box);
    return;
  }
  const calc = el('div', '');
  calc.className = 'calc';
  for (const step of last.steps ?? [{ tokens: [last.values.join(' + ')], total: last.total }]) {
    const line = el('div', '');
    const expression = step.rawTokensP?.join(' ') ?? '';
    const formula = step.tokens.join('');
    const resolved = last.input.includes('|') ? expression + ' → ' : '';
    line.append(el('code', resolved + formula), el('b', '= ' + step.total));
    calc.append(line);
  }
  box.append(el('b', last.total), info);
  const chips = el('div', '');
  chips.className = 'chips';
  last.values.forEach((v, i) => chips.append(el('span', 'd' + last.sides[i] + '  ·  ' + v)));
  $('result').replaceChildren(box, chips, calc);
}
function history() {
  $('count').textContent = records.length;
  $('entries').replaceChildren();
  for (const r of records) {
    const entry = el('div', '');
    entry.className = 'entry';
    const button = el('button', r.input);
    button.title = 'View roll details';
    button.onclick = () => json(r);
    entry.append(el('time', r.time), button, el('b', r.total));
    if (['rollExpression', 'roll', 'rollDices', 'rollText'].includes(r.method)) {
      const reuse = el('button', 'Edit');
      reuse.className = 'reuse';
      reuse.onclick = () => loadRoll(r, false);
      entry.append(reuse);
    }
    $('entries').append(entry);
  }
  if (!records.length) $('entries').append(el('p', 'No rolls yet.'));
}
function finish(manual) {
  $('spinControls').hidden = true;
  clearTimeout(timer);
  if (manual) for (const { dice } of active) for (const d of dice) d.stop();
  if (pending) {
    pending = false;
    records.unshift(last);
    records.length = Math.min(records.length, 50);
    summary();
    history();
  }
  $('stop').disabled = true;
  $('status').textContent = active.length === 2 ? 'Same roll in both modes' : 'Roll complete';
  snapshot();
}
function mirror(name) {
  if (last.method === 'rollText') {
    const die = engines[name].rollText(last.labels, last.infinite, last.index);
    return { name, dice: [die] };
  }
  const dice = last.values.map((result, i) => ({
    ...engines[name].insertDiceElement(result, last.sides[i], last.zero, last.infinite),
    result,
  }));
  return { name, dice };
}
function selectMode(value) {
  mode = value;
  for (const b of $('modes').querySelectorAll('button')) {
    b.classList.toggle('active', b.dataset.mode === mode);
    b.setAttribute('aria-pressed', b.dataset.mode === mode);
  }
  for (const key of ['css', 'canvas', 'auto']) $(key + 'Pane').hidden = !names().includes(key);
  updateAutoLabel();
  if (!last || last.method === 'rollNumber') return;
  for (const { name } of active) if (!names().includes(name)) engines[name].clearDiceArea();
  active = names().map((name) => {
    const existing = active.find((item) => item.name === name);
    if (existing) return existing;
    const copy = mirror(name);
    copy.dice.forEach((die, i) => {
      if (!pending || controls[i]?.stopped) die.stop();
    });
    return copy;
  });
  refreshControls();
  if ($('stop').disabled) finish(false);
  else if (!last.infinite) {
    clearTimeout(timer);
    timer = setTimeout(() => finish(true), last.duration);
  }
  snapshot();
}
function launch(preview = false) {
  const d = primary();
  if (d.destroyed) throw Error('Recreate the instances in the API tab.');
  configure();
  const { input, method } = rollRequest();
  const labels = method === 'rollText' ? parseLabels(input) : undefined;
  const zero = labels ? false : d.allowZero,
    infinite = $('infinite').checked;
  const fixed = $('fixed').valueAsNumber;
  if (
    method === 'insertDiceElement' &&
    (!Number.isInteger(fixed) || fixed > d.maxValue || fixed < (zero || !d.maxValue ? 0 : 1))
  )
    throw Error('Fixed result is out of range.');
  let sizes;
  if (['roll', 'rollDices'].includes(method)) {
    if (!input || (!/d\d/i.test(input) && !/^\d+(\s*,\s*\d+)*$/.test(input)))
      throw Error('Enter a list such as 6,8,20 or dice notation such as 2d6.');
    sizes = d.parseRollConfig(input);
    if (!sizes.length || sizes.some((v) => v < 0) || sizes.length > 1000)
      throw Error('Invalid list. Use up to 1,000 dice.');
  }
  if (method === 'rollExpression' && !/d\d/i.test(input))
    throw Error('Enter an expression such as 2d6 + 3.');
  // roll() and rollExpression() replace their own dice. Keep the current
  // frames available until the next batch is ready, including in Compare.
  const sides = [];
  // Capture the actual sizes after the library resolves random choices exactly once.
  const insert = d.insertDiceElement;
  d.insertDiceElement = function (result, max, ...args) {
    sides.push(max);
    return insert.call(this, result, max, ...args);
  };
  let dice = [],
    total,
    steps,
    values;
  try {
    switch (method) {
      case 'rollText':
        dice = d.replaceDice(() => [d.rollText(labels, infinite)]);
        total = dice[0].result;
        break;
      case 'rollExpression':
        ({ dice, final: total, steps } = d.rollExpression(input, zero, infinite));
        break;
      case 'roll':
        dice = d.roll(sizes, zero, infinite);
        break;
      case 'rollDices':
        dice = d.replaceDice(() => d.rollDices(sizes, zero, infinite));
        break;
      case 'rollDice':
        dice = d.replaceDice(() => [d.rollDice(undefined, zero, infinite)]);
        break;
      case 'rollNumber':
        clear();
        values = [d.rollNumber()];
        sides.push(d.maxValue);
        break;
      case 'insertDiceElement':
        dice = d.replaceDice(() => [
          { ...d.insertDiceElement(fixed, d.maxValue, zero, infinite), result: fixed },
        ]);
        break;
    }
  } finally {
    delete d.insertDiceElement;
  }
  clearTimeout(timer);
  $('target').length = 1;
  active = [];
  values ??= dice.map((item) => item.result);
  total ??= values.reduce((a, b) => a + b, 0);
  last = {
    time: new Date().toLocaleTimeString('en-US'),
    method,
    labels,
    index: labels ? dice[0].index : undefined,
    input: sizes || steps || labels ? input : method + '(' + d.maxValue + ')',
    sides,
    values,
    total,
    steps,
    zero,
    infinite,
    duration: d.stopTime,
  };
  if (dice.length) {
    active = [{ name: d.renderer, dice }];
    if (mode === 'both') active.push(engines.canvas.replaceDice(() => mirror('canvas')));
    sides.forEach((max, i) => $('target').add(new Option('Die ' + (i + 1) + ' · d' + max, i)));
  }
  pending = true;
  controls = dice.map((_, index) => ({ index, stopped: false }));
  $('spinTarget').value = 'all';
  refreshControls();
  $('result').replaceChildren(el('p', infinite ? 'Stop the dice to see the result.' : 'Rolling…'));
  tabs('reports', 'result');
  snapshot();
  $('status').textContent = infinite ? 'Infinite spin' : 'Rolling…';
  $('stop').disabled = false;
  if (!dice.length) {
    finish(false);
    $('status').textContent = 'Number only · no rendering';
  } else if (!infinite) {
    if (preview) finish(true);
    else timer = setTimeout(() => finish(false), d.stopTime + 30);
  }
}
$('config').onsubmit = (e) => {
  e.preventDefault();
  safe($('builder').hidden ? launch : saveMesh)();
};
$('stop').onclick = () => finish(true);
$('clear').onclick = clear;
$('create').onclick = safe(create);
$('destroy').onclick = destroy;
$('erase').onclick = () => {
  records.length = 0;
  history();
};
$('reset').onclick = () => {
  $('config').reset();
  editMesh('');
  $('fill').disabled = false;
  image = null;
  $('imageStatus').textContent = '';
  $('surface').value = '#11141e';
  $('surface').oninput();
  $('stage').className = 'dots';
  sync();
  create();
  selectMode('both');
  tabs('settings', 'roll');
  safe(launch)(true);
};
for (const b of $('modes').querySelectorAll('button'))
  b.onclick = safe(() => selectMode(b.dataset.mode));
for (const b of document.querySelectorAll('#roll .presets button'))
  b.onclick = () => {
    $('expression').value = b.textContent;
    $('max').value = b.textContent.slice(1);
    $('operation').value = 'auto';
    sync();
    safe(launch)();
  };
const packs = TinyDices.canvasModelPacks;
function rollModels(models) {
  if (primary().destroyed) throw Error('Recreate the instances in the API tab.');
  $('polyhedra').checked = true;
  for (const input of document.querySelectorAll('input[name=model]'))
    input.checked = models.includes(modelId(input));
  const sizes = models.map((id) => (typeof id === 'number' ? id : meshCount(customMeshes.get(id))));
  $('expression').value = sizes.join(',');
  $('operation').value = 'roll';
  if (models.length === 1) $('max').value = sizes[0];
  sync();
  selectMode('canvas');
  launch();
}
function modelButton(parent, title, models) {
  const button = el('button', title);
  button.type = 'button';
  button.title = typeof models[0] === 'string' ? title : models.map((n) => 'D' + n).join(', ');
  button.onclick = safe(() => rollModels(models));
  $(parent).append(button);
}
$('allModels').textContent = 'Roll all ' + packs.all.length;
$('allModels').onclick = safe(() => rollModels(packs.all));
for (const [key, title] of Object.entries({
  coin: 'Coin',
  prisms: 'Prisms',
  regular: 'Regular solids',
  trapezohedra: 'Trapezohedra',
  faceted: 'Faceted solids',
}))
  modelButton('modelGroups', title, packs[key]);
for (const n of packs.all) {
  modelButton('singleModels', 'D' + n, [n]);
  const label = el('label', 'D' + n);
  label.className = 'switch';
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.name = 'model';
  input.value = n;
  input.defaultChecked = true;
  label.append(input);
  $('modelFilters').append(label);
}
function solid(shape, sides, height) {
  if (!Number.isInteger(sides) || sides < 3 || sides > 64 || !(height > 0 && height <= 100))
    throw Error('Use 3–64 base sides and a height above 0 up to 100.');
  const ring = Array.from({ length: sides }, (_, i) => i);
  const vertices = ring.map((i) => {
    const angle = (2 * Math.PI * i) / sides;
    return [Number(Math.cos(angle).toFixed(8)), 0, Number(Math.sin(angle).toFixed(8))];
  });
  const faces = [];
  if (shape === 'Prism') {
    vertices.push(...vertices.map(([x, , z]) => [x, height, z]));
    for (const i of ring) {
      const next = (i + 1) % sides;
      faces.push([i, next, next + sides, i + sides]);
    }
    faces.push(
      ring,
      ring.map((i) => i + sides),
    );
  } else {
    const double = shape === 'Bipyramid';
    vertices.push([0, double ? height / 2 : height, 0]);
    if (double) vertices.push([0, -height / 2, 0]);
    for (const i of ring) {
      const next = (i + 1) % sides;
      faces.push([i, next, sides]);
      if (double) faces.push([i, next, sides + 1]);
    }
    if (!double) faces.push(ring);
  }
  return { vertices, faces };
}

const customMeshes = new Map([
  ['Tetrahedron', solid('Pyramid', 3, Math.SQRT2)],
  ['Pyramid', solid('Pyramid', 4, 1.4)],
  ['Crystal', solid('Bipyramid', 5, 4)],
  ['Barrel', { ...solid('Prism', 8, 2.6), labelCount: 8 }],
]);
const meshCount = (mesh) => mesh.labelCount ?? mesh.faces.length;
const modelId = (input) => (input.dataset.custom ? input.value : Number(input.value));

function editMesh(name) {
  const mesh = customMeshes.get(name);
  $('meshName').value = name;
  $('meshList').value = name;
  $('deleteMesh').disabled = !mesh;
  $('error').textContent = '';
  writeGeometry(mesh ?? solid('Prism', 5, 2));
}

function writeGeometry(mesh) {
  // Keep each vertex or face on one line in the narrow editor.
  const rows = (items) => items.map((row) => '    ' + JSON.stringify(row)).join(',\n');
  const count = mesh.labelCount === undefined ? '' : ',\n  "labelCount": ' + mesh.labelCount;
  $('meshData').value = `{
  "vertices": [
${rows(mesh.vertices)}
  ],
  "faces": [
${rows(mesh.faces)}
  ]${count}
}`;
  $('meshData').scrollTop = 0;
}

function showMeshes(selected) {
  const checked = new Set(Array.from($('customFilters').querySelectorAll(':checked'), modelId));
  $('customDice').replaceChildren();
  $('customFilters').replaceChildren();
  $('meshList').replaceChildren(new Option('New model', ''));
  for (const [name, mesh] of customMeshes) {
    const title = name + ' · D' + meshCount(mesh);
    modelButton('customDice', title, [name]);
    $('meshList').add(new Option(title, name));
    const label = el('label', title);
    label.className = 'switch';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.name = 'model';
    input.dataset.custom = 'true';
    input.value = name;
    input.checked = checked.has(name);
    label.append(input);
    $('customFilters').append(label);
  }
  editMesh(selected);
}

function saveMesh() {
  if (primary().destroyed) throw Error('Recreate the instances in the API tab.');
  const name = $('meshName').value.trim();
  if (!name) throw Error('Enter a name for your model.');
  if (customMeshes.has(name) && name !== $('meshList').value)
    throw Error('That name is in use. Choose a new name or select the existing model.');
  const mesh = JSON.parse($('meshData').value);
  if (!Array.isArray(mesh?.vertices) || !Array.isArray(mesh?.faces))
    throw Error('Geometry needs both a "vertices" array and a "faces" array.');
  // Validate the draft before replacing any live registration.
  new TinyDices().registerCanvasModel(name, mesh);
  for (const d of Object.values(engines)) {
    d.removeCanvasModel(name);
    d.registerCanvasModel(name, mesh);
  }
  customMeshes.set(name, mesh);
  showMeshes(name);
  rollModels([name]);
}
$('meshList').onchange = () => editMesh($('meshList').value);
$('openMaker').onclick = () => {
  editMesh('');
  tabs('settings', 'builder');
};
$('duplicateMesh').onclick = () => {
  $('meshList').value = '';
  $('deleteMesh').disabled = true;
  $('meshName').value = ($('meshName').value || 'Model') + ' copy';
  $('meshName').select();
};
$('deleteMesh').onclick = () => {
  const name = $('meshList').value;
  for (const d of Object.values(engines)) d.removeCanvasModel(name);
  customMeshes.delete(name);
  showMeshes('');
};
$('generateMesh').onclick = safe(() => {
  const mesh = solid($('solid').value, Number($('sides').value), Number($('heightRatio').value));
  writeGeometry(mesh);
});
showMeshes('Tetrahedron');

function parseLabels(input) {
  const labels = input.split(/[,\n]/).map((s) => s.trim());
  if (labels.some((s) => !s))
    throw Error('Enter one label per face, separated by commas or new lines.');
  return labels;
}
function sync() {
  const text = $('operation').value === 'rollText';
  $('inputLabel').textContent = text ? 'Face labels (comma or line break)' : 'Expression or list';
  $('zero').disabled = text;
  $('max').disabled = text;
  $('time').value = ($('duration').value / 1000).toFixed(1) + ' s';
  $('fixed').disabled = $('operation').value !== 'insertDiceElement';
  $('expression').disabled = ['rollDice', 'rollNumber', 'insertDiceElement'].includes(
    $('operation').value,
  );
  $('duration').disabled = $('infinite').checked;
}
for (const id of ['duration', 'infinite', 'operation']) $(id).oninput = sync;
$('parse').onclick = safe(() => {
  const { input, method } = rollRequest();
  if (method === 'rollText') return json({ labels: parseLabels(input) });
  json(
    method === 'rollExpression'
      ? { expression: primary().parseExpression(input) }
      : { sizes: primary().parseRollConfig(input) },
  );
});
$('inspect').onclick = safe(() => json(primary()[$('parser').value]($('expression').value)));
$('state').onclick = safe(() => {
  configure();
  json(
    Object.values(engines).map((d) => ({
      renderer: d.renderer,
      resolvedRenderer: d.resolvedRenderer,
      canvasSpin: d.canvasSpin,
      canvasInteraction: d.canvasInteraction,
      canvasPolyhedra: d.canvasPolyhedra,
      canvasModels: d.canvasModels,
      destroyed: d.destroyed,
      existsHtml: d.existsHtml(),
      maxValue: d.maxValue,
      allowZero: d.allowZero,
      stopTime: d.stopTime,
      rdChangerAmount: d.rdChangerAmount,
      bgSkin: d.bgSkin,
      borderSkin: d.borderSkin,
      textSkin: d.textSkin,
      selectionBgSkin: d.selectionBgSkin,
      selectionTextSkin: d.selectionTextSkin,
      autoResizeImages: d.autoResizeImages,
      image: !!d.bgImg,
    })),
  );
});
$('faces').onclick = () => {
  for (const { dice } of active) for (const die of dice) die.reRollDice();
  snapshot();
  tabs('reports', 'json');
};
$('restore').onclick = () => {
  if (active.length) finish(true);
};
$('background').onclick = () => {
  const s = $('stage');
  s.className = s.className === 'dots' ? 'checker' : s.className === 'checker' ? '' : 'dots';
};
$('surface').oninput = () => $('stage').style.setProperty('--stage', $('surface').value);
const palettes = [
  $('fill').defaultValue,
  'linear-gradient(135deg, #38bdf8, #1e40af)',
  'linear-gradient(135deg, #fb923c, #be185d)',
  'linear-gradient(135deg, #34d399, #065f46)',
  'linear-gradient(135deg, #ff3399, #33ccff)',
];
document.querySelectorAll('.palettes button').forEach((b, i) => {
  b.style.background = palettes[i];
  b.onclick = () => {
    $('transparent').checked = false;
    $('fill').disabled = false;
    $('fill').value = palettes[i];
    skin();
  };
});
for (const id of ['fill', 'border', 'ink', 'selection', 'selected']) $(id).oninput = safe(skin);
$('transparent').onchange = () => {
  $('fill').disabled = $('transparent').checked;
  skin();
};
$('interaction').onchange = configure;
$('resizeImages').onchange = safe(skin);
$('image').onchange = () => {
  const file = $('image').files[0];
  if (!file) return;
  $('imageStatus').textContent = 'Reading image…';
  const reader = new FileReader();
  reader.onerror = () => {
    if ($('image').files[0] === file) $('imageStatus').textContent = 'Unable to read image.';
  };
  reader.onload = async () => {
    if ($('image').files[0] !== file) return;
    image = reader.result;
    $('imageStatus').textContent = 'Preparing skin…';
    skin();
    await Promise.all(Object.values(engines).map((d) => d.bgImgReady));
    if ($('image').files[0] === file)
      $('imageStatus').textContent = primary().bgImg ? 'Skin ready' : 'Unsupported image.';
  };
  reader.readAsDataURL(file);
};
$('removeImage').onclick = () => {
  image = null;
  $('image').value = '';
  $('imageStatus').textContent = '';
  skin();
};
sync();
create();
selectMode('both');
safe(launch)(true);

// Exercise extension hooks on a detached instance without disturbing the comparison.
$('custom').onclick = safe(() => {
  const report = {};
  const demo = new TinyDices(document.createElement('div'), (result, max, zero) => {
    const container = document.createElement('div');
    const wrapper = container.appendChild(document.createElement('div'));
    report.id = demo.addCubeId();
    const sequence = [result, ...Array.from({ length: 5 }, () => demo.rollNumber(max, zero))];
    const faces = sequence.map((value) => {
      const face = wrapper.appendChild(document.createElement('div'));
      face.textContent = value;
      demo.updateDiceFaceSkin(face);
      return face;
    });
    report.addElement = demo.addElement({ container, wrapper, faces });
    report.faceStyle = faces[0].style.cssText;
    return { cube: container, sequence, stopTimeout: null, stop() {}, reRollDice: () => sequence };
  });
  try {
    demo.bgSkin = $('fill').value;
    demo.textSkin = $('ink').value;
    demo.borderSkin = $('border').value;
    const die = demo.rollDice($('max').valueAsNumber, $('zero').checked);
    json({
      customRenderer: report,
      result: die.result,
      sequence: die.sequence,
      updateDiceSkin: demo.updateDiceSkin(0),
    });
  } finally {
    demo.destroy();
  }
});

// Category, name, input, explanation and optional roll settings.
const examples = [
  [
    'RPG text',
    'Fate oracle',
    'Yes, No, Maybe, Yes and, No but, Twist',
    'Ask a question and roll for a narrative answer.',
    { method: 'rollText' },
  ],
  [
    'RPG text',
    'Weighted encounter',
    'Quiet, Quiet, Quiet, Tracks, Patrol, Ambush',
    'Quiet occupies three of the six slots.',
    { method: 'rollText' },
  ],
  [
    'RPG text',
    'Damage type',
    'Fire, Ice, Poison, Shock, Acid, Light, Dark, Wind',
    'Roll an eight-sided elemental die.',
    { method: 'rollText' },
  ],
  ['RPG text', 'Coin toss', 'Heads, Tails', 'A two-sided decision.', { method: 'rollText' }],
  [
    'Arithmetic',
    'Split damage',
    '(2d6 + 3) * (d4 - 1), d20 + 0.5',
    'Multiply two pools, then add a separate fractional subtotal.',
  ],
  [
    'Arithmetic',
    'Nested modifiers',
    '((3d6 + d8) * 2 - (d4 + 1)) / 3',
    'Evaluate the innermost groups before dividing the result.',
  ],
  [
    'Arithmetic',
    'Opposed teams',
    '(2d12 + 4) - (3d8 + 2)',
    'Compare two rolls. A negative total means the second team wins.',
  ],
  [
    'Arithmetic',
    'Powers and remainders',
    '(d12 % 5) + d6 ^ 2 - d4',
    'Combine modulo, exponentiation and subtraction.',
  ],
  [
    'Arithmetic',
    'Weighted score',
    '(d20 * 0.5) + (2d8 * 1.25) - 2.5',
    'Mix decimal multipliers and a flat penalty.',
  ],
  [
    'Arithmetic',
    'Repeated pools',
    '2d6 + 2d6 - 2d6',
    'Check that identical dice groups get independent values.',
  ],
  [
    'Random choices',
    'Branching damage',
    '((2d6|d8) + 3) * (d4 + 1), d20 - 2d10',
    'Choose a pool, apply a multiplier and subtract a defense roll.',
  ],
  [
    'Random choices',
    'Three paths',
    '(d20|2d10|3d6) + (d4|d8|d12)',
    'Choose each pool independently. The number of visible dice varies.',
  ],
  [
    'Random choices',
    'Random modifier',
    'd20 + (2|5|10) - (d4|d6)',
    'Pick one bonus and one penalty. Check the choices in the result.',
  ],
  [
    'Random choices',
    'Two encounters',
    '(d8|2d4) + 1, (d12|2d6) * (1|2)',
    'Resolve two choices and a random multiplier across separate subtotals.',
  ],
  [
    'Random choices',
    'Changing divisor',
    '(3d10 + 5) / (2|4|5)',
    'Divide by a random nonzero constant.',
  ],
  [
    'Subtotals',
    'Three attacks',
    'd20 + 5, 2d6 + 3, d8 * 2',
    'Inspect each hit separately and add all three subtotals.',
  ],
  [
    'Subtotals',
    'Flat bonus vs. die',
    '2d6, 10, d4',
    'In expression mode, 10 is a constant. Compare with the list example.',
  ],
  [
    'Subtotals',
    'Credits and penalties',
    '3d6 + 2, -5, d12 / 2, 1.5',
    'Include positive, negative and fractional constants.',
  ],
  [
    'Subtotals',
    'Party initiative',
    'D20 + 3, d20 - 1, D20 + 5, d20',
    'Mix uppercase and lowercase dice notation across four rolls.',
  ],
  [
    'Lists',
    'Coins and prisms',
    '2,3,5,7,9',
    'Compare a coin with four numbered prisms.',
    { method: 'roll' },
  ],
  ['Lists', 'Trapezohedra', '10,14,16,18', 'Inspect the kite-shaped faces.', { method: 'roll' }],
  [
    'Lists',
    'High face counts',
    '24,30,50,60,100,1000',
    'Compare large solids and d1000 on a D100.',
    { method: 'roll' },
  ],
  [
    'Lists',
    'Classic dice set',
    '4,6,8,10,12,20,100',
    'Compare classic shapes and the 100-sided sphere.',
    { method: 'roll' },
  ],
  [
    'Lists',
    'Die vs. flat bonus',
    '2d6, 10, d4',
    'List mode treats 10 as a d10 instead of a constant.',
    { method: 'roll' },
  ],
  [
    'Lists',
    'Mixed sizes',
    '6, 2D8, d20, 100',
    'Expand counts and plain sizes before calling rollDices.',
    { method: 'rollDices' },
  ],
  [
    'Edge cases',
    'Zero and one',
    'd0 + d1 + 2d2',
    'Inspect a guaranteed zero, a guaranteed one and two binary rolls.',
  ],
  [
    'Edge cases',
    'Coin flips',
    '6d1',
    'Allow zero to count heads across six independent flips.',
    { zero: true },
  ],
  [
    'Edge cases',
    'Large labels',
    'd100 + d10000 + d999999',
    'Check text alignment and scaling on high-value faces.',
  ],
  [
    'Edge cases',
    'Exactly zero',
    '(2d20 + 4) * 0',
    'The total stays zero even as the faces change.',
  ],
  [
    'Animation',
    'Manual stop',
    '(d20|2d10) + 2d6',
    'Spin until you press Stop. Switch renderers during the roll.',
    { infinite: true },
  ],
  [
    'Animation',
    'Rapid batch',
    '4d4, 4d6, 4d8, 4d12',
    'Render sixteen dice with a short animation.',
    { duration: 300 },
  ],
  [
    'Animation',
    'Slow comparison',
    '2d20 - d10',
    'Watch a five-second rotation and compare the final faces.',
    { duration: 5000 },
  ],
  ['Validation', 'Missing operand', '2d6 +', 'Expected error. The final operator needs a value.'],
  [
    'Validation',
    'Empty dice pool',
    '0d8 + 3',
    'Expected error. A pool must contain at least one die.',
  ],
  [
    'Validation',
    'Expansion limit',
    '1000d6 + d4',
    'Expected error. This exceeds the 1,000-die limit.',
  ],
  [
    'Validation',
    'Unbalanced parentheses',
    '(d20 + 4) * (2d6 - 1',
    'Expected error. Add the missing closing parenthesis to fix it.',
  ],
];

function loadRoll(settings, run) {
  tabs('settings', 'roll');
  $('expression').value = settings.input;
  $('operation').value = settings.method;
  $('zero').checked = settings.zero;
  $('infinite').checked = settings.infinite;
  $('duration').value = settings.duration;
  $('error').textContent = '';
  sync();
  if (run) safe(launch)();
  if (!run || $('error').textContent) {
    $('expression').focus();
    $('expression').scrollIntoView({ block: 'center' });
  } else if (matchMedia('(max-width:820px)').matches) $('stage').scrollIntoView({ block: 'start' });
}
for (const group of new Set(examples.map((example) => example[0])))
  $('category').add(new Option(group, group));
function showExamples() {
  const query = $('search').value.trim().toLowerCase();
  $('examples').replaceChildren();
  for (const [group, name, input, note, options] of examples) {
    if ($('category').value && $('category').value !== group) continue;
    if (![group, name, input, note].join(' ').toLowerCase().includes(query)) continue;
    const card = el('div', '');
    card.className = 'example';
    const row = el('div', '');
    row.className = 'row';
    row.append(el('span', group));
    for (const run of [false, true]) {
      const button = el('button', run ? 'Roll' : 'Edit');
      if (run) button.className = 'primary';
      button.onclick = () => {
        $('library').close();
        loadRoll(
          {
            input,
            method: 'rollExpression',
            zero: false,
            infinite: false,
            duration: 2000,
            ...options,
          },
          run,
        );
      };
      row.append(button);
    }
    card.append(el('h3', name), el('code', input), el('p', note), row);
    $('examples').append(card);
  }
  if (!$('examples').children.length)
    $('examples').append(el('p', 'No matches. Try a different search or category.'));
  $('examples').scrollTop = 0;
}
$('browse').onclick = () => {
  showExamples();
  $('library').showModal();
};
$('closeLibrary').onclick = () => $('library').close();
$('category').onchange = showExamples;
$('search').oninput = showExamples;
$('expression').onkeydown = (e) => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    $('config').requestSubmit();
  }
};

function rollRequest() {
  const input = $('expression').value.trim();
  let method = $('operation').value;
  if (method === 'auto')
    method = !input
      ? 'rollDice'
      : /d\d/i.test(input) && !input.split(',').some((s) => /^\s*\d+\s*$/.test(s))
        ? 'rollExpression'
        : 'roll';
  return { input, method };
}

function histogram(input, method, values) {
  const output = $('distribution');
  const min = Math.min(...values),
    max = Math.max(...values);
  const average = values.reduce((sum, v) => sum + v, 0) / values.length;
  const format = (n) => n.toLocaleString('en-US', { maximumFractionDigits: 3 });
  output.append(
    el('code', method + ' · ' + input),
    el('p', 'Min ' + format(min) + ' · Mean ' + format(average) + ' · Max ' + format(max)),
  );
  const counts = new Map();
  const discrete = values.every(Number.isInteger) && max - min < 20;
  const width = (max - min) / 10;
  for (const value of values) {
    const bucket = discrete || !width ? value : Math.min(9, Math.floor((value - min) / width));
    counts.set(bucket, (counts.get(bucket) || 0) + 1);
  }
  const peak = Math.max(...counts.values());
  for (const [bucket, count] of [...counts].sort(([a], [b]) => a - b)) {
    const line = el('div', '');
    line.className = 'bin';
    const label =
      discrete || !width
        ? format(bucket)
        : format(min + bucket * width) + '–' + format(min + (bucket + 1) * width);
    const bar = el('progress', '');
    bar.max = peak;
    bar.value = count;
    bar.setAttribute('aria-label', label + ' · ' + count + ' rolls');
    line.append(
      el('span', label),
      bar,
      el('span', ((count / values.length) * 100).toFixed(1) + '%'),
    );
    line.title = count + ' rolls';
    output.append(line);
  }
}
let simulating = false;
$('simulate').onclick = async () => {
  if (simulating) {
    simulating = false;
    $('simulate').disabled = true;
    return;
  }
  const output = $('distribution');
  const { input, method } = rollRequest();
  const total = Number($('samples').value);
  const values = [];
  simulating = true;
  $('simulate').textContent = 'Stop';
  try {
    if (!['roll', 'rollDices', 'rollExpression'].includes(method))
      throw Error('Select an expression or list in the Roll tab.');
    const d = new TinyDices({ allowZero: $('zero').checked });
    if (method !== 'rollExpression' && !/d\d/i.test(input) && !/^\d+(\s*,\s*\d+)*$/.test(input))
      throw Error('Enter a valid dice list.');
    let nextUpdate = performance.now();
    for (let i = 0; i < total; i++) {
      const value =
        method === 'rollExpression'
          ? d.rollExpression(input).final
          : (method === 'rollDices' ? d.rollDices(d.parseRollConfig(input)) : d.roll(input)).reduce(
              (sum, die) => sum + die.result,
              0,
            );
      if (!Number.isFinite(value)) throw Error('The expression produced a non-finite total.');
      values.push(value);
      if (performance.now() >= nextUpdate) {
        output.textContent = values.length + ' / ' + total;
        await new Promise((resolve) => requestAnimationFrame(resolve));
        nextUpdate = performance.now() + 12;
        if (!simulating) {
          output.textContent = 'Simulation stopped.';
          return;
        }
      }
    }
    output.replaceChildren();
    histogram(input, method, values);
  } catch (e) {
    output.textContent = e.message;
  } finally {
    simulating = false;
    $('simulate').disabled = false;
    $('simulate').textContent = 'Simulate';
  }
};
