/* PlanAsk (PlanZ V2) agent replay.
   A scripted walk through the three flows of tmkhang1999/PlanAsk (/try, /schedule, /chat).
   No model calls: every step below is written by hand from that repo's README, docs,
   code and saved eval runs.
   Mounts into <div class="demo" data-demo="planz">; anything inside (the fallback
   image) is replaced. Plain JS, no dependencies. */
(function () {
  'use strict';

  var SVGNS = 'http://www.w3.org/2000/svg';
  var instanceCount = 0;

  /* ---------- Script data ----------
     PlanAsk (PlanZ V2). Node roles follow the README figures: role 'code' = plain code
     (lavender), 'out' = the answer (mint), 'note' = a question back or plain reply
     (butter), no role = a model call (peach). Code outputs come from running PlanAsk's own
     code (intake check) or from a saved held-out run (chat, h61-t1, qa-heldout-gpt6luna);
     the budget numbers come from docs/architecture.md. Model steps are described in plain
     words, not quoted. kind: 'tool' = dashed box, 'text' = a plain label. */
  var TASKS = [
    {
      id: 'suggest',
      title: 'Suggest an event',
      agent: '/try, Event Suggester',
      request: 'Wedding in Ha Noi, 300 guests, budget 15-20tr.',
      graphLabel: 'Event Suggester. Classify the request, extract details, intake check in code, ' +
        'then suggest options. General questions get a plain reply.',
      nodes: [
        { id: 'classify', label: 'Classify', wide: [0, 0], narrow: [0, 0] },
        { id: 'extract', label: 'Extract details', wide: [1, 0], narrow: [0, 1] },
        { id: 'intake', label: 'Intake check', role: 'code', wide: [2, 0], narrow: [0, 2] },
        { id: 'suggest', label: 'Suggest options', wide: [3, 0], narrow: [0, 3] },
        { id: 'general', label: 'Plain reply', role: 'note', wide: [0, 1], narrow: [1, 1] }
      ],
      edges: [
        { from: 'start', to: 'classify' },
        { from: 'classify', to: 'extract', label: 'event' },
        { from: 'classify', to: 'general', label: 'general' },
        { from: 'extract', to: 'intake' },
        { from: 'intake', to: 'suggest' }
      ],
      steps: [
        {
          kind: 'Model', node: 'classify', from: 'start',
          text: 'Is this a general question or an event request? An event request, so it goes on.'
        },
        {
          kind: 'Model', node: 'extract', from: 'classify',
          text: 'Pull out only the details the user gave. The rest stays empty.',
          code: '{"purpose": "Wedding", "guests": "300", "budget": "15-20tr",\n "location": "Ha Noi", "deadline": null}'
        },
        {
          kind: 'Code', node: 'intake', from: 'extract',
          text: 'Code finds the wedding template and reads every detail. 15-20tr is a range, so it checks the upper end against the cost of the feast alone.',
          code: 'template: wedding_north\nbudget floor: 150,000,000 VND (feast, 500,000 per guest)\nshort by: 130,000,000 VND\noptions: at most 40 guests, or a budget of 150,000,000\nnext detail to ask: date (ready: false)'
        },
        {
          kind: 'Model', node: 'suggest', from: 'intake',
          text: 'Keep the given details as they are and suggest options for the empty ones.'
        },
        {
          kind: 'Answer', node: 'suggest',
          text: 'The form goes back with the intake block from code: ask for the date next, and show the budget warning with its two options.'
        }
      ]
    },
    {
      id: 'schedule',
      title: 'Build a schedule',
      agent: '/schedule, Event Planner',
      request: 'Company offsite, budget 15,000 USD.',
      graphLabel: 'Event Planner. Budget advice, write schedule, then two checks in code: ' +
        'check schedule and fit budget, each able to send the plan back for a revision. Then sum up.',
      nodes: [
        { id: 'budget', label: 'Budget advice', wide: [0, 0], narrow: [0, 0] },
        { id: 'schedule', label: 'Write schedule', wide: [1, 0], narrow: [0, 1] },
        { id: 'check', label: 'Check schedule', role: 'code', wide: [2, 0], narrow: [0, 2] },
        { id: 'fit', label: 'Fit budget', role: 'code', wide: [3, 0], narrow: [0, 3] },
        { id: 'summary', label: 'Sum up', wide: [4, 0], narrow: [0, 4] }
      ],
      edges: [
        { from: 'start', to: 'budget' },
        { from: 'budget', to: 'schedule' },
        { from: 'schedule', to: 'check' },
        { from: 'check', to: 'fit' },
        { from: 'fit', to: 'summary' },
        { from: 'check', to: 'schedule', label: 'revise', lane: 1 },
        { from: 'fit', to: 'schedule', label: 'revise', lane: 2 }
      ],
      steps: [
        {
          kind: 'Model', node: 'budget', from: 'start',
          text: 'Compare the budget with typical costs. The user\'s budget always stays; an estimate is only advice.'
        },
        {
          kind: 'Model', node: 'schedule', from: 'budget',
          text: 'Write tasks for before, during and after the event, each with an effort, a deadline and a cost.'
        },
        {
          kind: 'Code', node: 'check', from: 'schedule',
          text: 'Check every row: costs that are not numbers, deadlines that cannot be read or fall on the wrong side of the event, tasks already due, duplicates. Code fixes exact duplicates itself; the rest goes back to the model, up to 2 rounds.'
        },
        {
          kind: 'Code', node: 'fit', from: 'check',
          text: 'The plan uses 1,150 of 15,000 USD. Under 30% of the budget usually means tasks left at 0, so the model gets one round to price them. Code keeps the round only if the total goes up, stays within budget and no line goes down.',
          code: 'budget check: within_budget, warning: far_under_budget\nafter one round: 7,950 of 15,000 USD\nbudget fit: priced_after_revision'
        },
        {
          kind: 'Model', node: 'summary', from: 'fit',
          text: 'Pick a category and write a short summary of the plan.'
        },
        {
          kind: 'Answer', node: 'summary',
          text: 'The tables, the budget check and the absolute due dates go back to the app.'
        }
      ]
    },
    {
      id: 'chat',
      title: 'Ask about an event',
      agent: '/chat, text-to-SQL',
      request: 'what have I got due next week on production',
      graphLabel: 'Chat. Grounding in code, then one action step picks a query spec, its own SQL, ' +
        'or a question back. Specs become SQL in code; model SQL passes a guard. ' +
        'The query runs on project views, rows are checked, then the answer is written.',
      nodes: [
        { id: 'ground', label: 'Grounding', role: 'code', wide: [0, 0], narrow: [0, 0] },
        { id: 'action', label: 'Action step', wide: [1, 0], narrow: [0, 1] },
        { id: 'build', label: 'Build SQL', role: 'code', wide: [2, 0], narrow: [0, 2] },
        { id: 'run', label: 'Run and check', role: 'code', wide: [3, 0], narrow: [0, 3] },
        { id: 'answer', label: 'Answer', role: 'out', wide: [4, 0], narrow: [0, 4] },
        { id: 'guard', label: 'SQL guard', role: 'code', wide: [2, 1], narrow: [1, 2.5] },
        { id: 'ask', label: 'Ask back', kind: 'tool', role: 'note', wide: [1, 1], narrow: [1, 1] }
      ],
      edges: [
        { from: 'start', to: 'ground' },
        { from: 'ground', to: 'action' },
        { from: 'action', to: 'build', label: 'spec' },
        { from: 'build', to: 'run' },
        { from: 'run', to: 'answer' },
        { from: 'action', to: 'guard', label: 'SQL' },
        { from: 'guard', to: 'run' },
        { from: 'action', to: 'ask' }
      ],
      steps: [
        {
          kind: 'Code', node: 'ground', from: 'start',
          text: 'Look up the words of the message in this event\'s own data and hand the matches to the model.',
          code: '\'next week\' = 2026-12-07 to 2026-12-13\nexpense \'C\u1ecdc s\u00e2n kh\u1ea5u \u0111\u1ee3t 1\' (106,000,000, stage and sound)'
        },
        {
          kind: 'Model', node: 'action', from: 'ground',
          text: 'One model call decides. A plain task question, so it returns a typed query spec, not SQL.',
          code: '{"subject": "tasks", "person": "me",\n "category": "S\u00e2n kh\u1ea5u, \u00e2m thanh, \u00e1nh s\u00e1ng v\u00e0 LED",\n "date_from": "2026-12-07", "date_to": "2026-12-13"}'
        },
        {
          kind: 'Code', node: 'build', from: 'action',
          text: 'Code writes the SQL itself, binds every value as a parameter, and counts tasks he leads and tasks he helps on.',
          code: 'WHERE t.project_id = :project_id AND t.deleted = 0\n  AND (t.assigned_to = :uid\n       OR FIND_IN_SET(:uid_text, t.collaborators) > 0)\n  AND t.budget_id IN (:c0)\n  AND DATE(t.deadline) BETWEEN :dfrom AND :dto'
        },
        {
          kind: 'Code', node: 'run', from: 'build',
          text: 'Run it on views limited to this event. The rows pass the checks, so nothing goes back to the model.',
          code: 'Power distribution plan, leads, Dec 7\nDuy\u1ec7t s\u01a1 \u0111\u1ed3 \u00e1nh s\u00e1ng, helps, Dec 8\nCh\u1ed1t v\u1ecb tr\u00ed b\u00e0n FOH, helps, Dec 9'
        },
        {
          kind: 'Answer', node: 'answer', from: 'run',
          text: 'You lead 1 task due next week in production and also help on 2. Each task follows with its deadline, status and people.'
        }
      ]
    }
  ];

  var CAPTION = 'Scripted replay of PlanAsk, the V2 backend. Peach steps call a model, lavender steps are plain code, mint is the answer. ' +
    'Code outputs and the chat answer come from PlanAsk\'s code and a saved test run; nothing is called here.';

  // Timing (ms). One thing moves at a time: edge, then text, then the code block.
  var T = { gap: 380, edge: 620, tick: 22, chunk: 3, code: 320, after: 260, firstDelay: 300 };

  /* ---------- Small DOM helpers ---------- */
  function h(tag, attrs, kids) {
    var node = document.createElement(tag);
    setAttrs(node, attrs);
    appendKids(node, kids);
    return node;
  }

  function s(tag, attrs, kids) {
    var node = document.createElementNS(SVGNS, tag);
    setAttrs(node, attrs);
    appendKids(node, kids);
    return node;
  }

  function setAttrs(node, attrs) {
    if (!attrs) return;
    Object.keys(attrs).forEach(function (k) {
      if (attrs[k] === null || attrs[k] === undefined || attrs[k] === false) return;
      if (k === 'text') node.textContent = attrs[k];
      else node.setAttribute(k, attrs[k]);
    });
  }

  function appendKids(node, kids) {
    if (!kids) return;
    (Array.isArray(kids) ? kids : [kids]).forEach(function (k) {
      if (k === null || k === undefined) return;
      node.appendChild(typeof k === 'string' ? document.createTextNode(k) : k);
    });
  }

  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }

  function reducedMotionQuery() {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)'); }
    catch (e) { return { matches: false }; }
  }

  /* ---------- Graph layout ----------
     The SVG viewBox always equals its rendered pixel size, so 13px text stays 13px
     on every screen. Wide and narrow layouts come from each node's grid cells. */
  var NODE_H = 48;

  function layoutGraph(task, width) {
    var narrow = width < 480;
    var mode = narrow ? 'narrow' : 'wide';
    var lanes = 0;
    task.edges.forEach(function (e) { if (e.lane) lanes = Math.max(lanes, laneNo(e)); });
    var g = narrow
      ? { ml: 2, mr: 2 + (lanes ? 20 + 12 * (lanes - 1) : 0), mt: 22, mb: 2, gapX: 16, gapY: 26 }
      : { ml: 34, mr: 2, mt: 2, mb: 2 + (lanes ? 30 + 16 * (lanes - 1) : 0), gapX: 44, gapY: 30 };

    var maxC = 0, maxR = 0;
    task.nodes.forEach(function (n) {
      maxC = Math.max(maxC, n[mode][0]);
      maxR = Math.max(maxR, n[mode][1]);
    });
    var cols = Math.ceil(maxC) + 1;
    var colW = (width - g.ml - g.mr - g.gapX * (cols - 1)) / cols;
    var pitchX = colW + g.gapX;
    var pitchY = NODE_H + g.gapY;

    var boxes = {};
    task.nodes.forEach(function (n) {
      var c = n[mode][0], r = n[mode][1];
      boxes[n.id] = { x: g.ml + c * pitchX, y: g.mt + r * pitchY, w: colW, h: NODE_H };
    });

    var height = g.mt + maxR * pitchY + NODE_H + g.mb;

    // Start dot sits beside (wide) or above (narrow) the entry nodes.
    var entries = task.edges.filter(function (e) { return e.from === 'start'; })
      .map(function (e) { return boxes[e.to]; });
    var start;
    if (narrow) {
      start = { x: avg(entries, function (b) { return b.x + b.w / 2; }), y: 7 };
    } else {
      start = { x: 7, y: avg(entries, function (b) { return b.y + b.h / 2; }) };
    }

    return {
      narrow: narrow, width: width, height: height, boxes: boxes, start: start,
      laneY: g.mt + maxR * pitchY + NODE_H + 24,
      laneX: width - 8
    };
  }

  function laneNo(e) { return e.lane === true ? 1 : (e.lane | 0); }

  function avg(list, fn) {
    if (!list.length) return 0;
    var t = 0;
    list.forEach(function (x) { t += fn(x); });
    return t / list.length;
  }

  // Point where the line from the box centre towards (tx, ty) leaves the box, plus a gap.
  function clipToBox(b, tx, ty, gap) {
    var cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    var dx = tx - cx, dy = ty - cy;
    if (dx === 0 && dy === 0) return { x: cx, y: cy };
    var sx = dx === 0 ? Infinity : (b.w / 2 + gap) / Math.abs(dx);
    var sy = dy === 0 ? Infinity : (b.h / 2 + gap) / Math.abs(dy);
    var k = Math.min(sx, sy);
    return { x: cx + dx * k, y: cy + dy * k };
  }

  function edgeGeometry(L, e) {
    var tb = L.boxes[e.to];
    var tc = { x: tb.x + tb.w / 2, y: tb.y + tb.h / 2 };
    if (e.from === 'start') {
      var p = clipToBox(tb, L.start.x, L.start.y, 3);
      return { d: 'M' + L.start.x + ' ' + L.start.y + ' L' + p.x + ' ' + p.y, mid: null };
    }
    var sb = L.boxes[e.from];
    var sc = { x: sb.x + sb.w / 2, y: sb.y + sb.h / 2 };
    if (e.lane) {
      // Routed around the main path: below it (wide) or to its right (narrow).
      // Lane k sits one track further out, and meets the target a little off centre.
      var k = laneNo(e) - 1;
      if (L.narrow) {
        var x = L.laneX - 12 * k, x1 = sb.x + sb.w + 3, x2 = tb.x + tb.w + 3, ty = tc.y + 8 * k;
        return {
          d: 'M' + x1 + ' ' + sc.y + ' L' + x + ' ' + sc.y + ' L' + x + ' ' + ty + ' L' + x2 + ' ' + ty,
          mid: null
        };
      }
      var y = L.laneY + 16 * k, y1 = sb.y + sb.h + 3, y2 = tb.y + tb.h + 3, tx = tc.x - 10 * k;
      return {
        d: 'M' + sc.x + ' ' + y1 + ' L' + sc.x + ' ' + y + ' L' + tx + ' ' + y + ' L' + tx + ' ' + y2,
        mid: { x: (sc.x + tx) / 2, y: y - 4, anchor: 'middle' }
      };
    }
    var a = clipToBox(sb, tc.x, tc.y, 3);
    var b = clipToBox(tb, sc.x, sc.y, 3);
    var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    var mid;
    if (Math.abs(a.y - b.y) < 1) mid = { x: mx, y: my - 7, anchor: 'middle' };
    else mid = { x: mx + 7, y: my + 4, anchor: 'start' };
    return { d: 'M' + a.x + ' ' + a.y + ' L' + b.x + ' ' + b.y, mid: mid };
  }

  // Split a label onto two lines when it does not fit the box.
  function nodeLines(label, boxW) {
    var maxChars = Math.floor((boxW - 16) / 6.9);
    if (label.length <= maxChars || label.indexOf(' ') < 0) return [label];
    var mid = label.length / 2, best = -1;
    for (var i = 0; i < label.length; i++) {
      if (label[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
    }
    return [label.slice(0, best), label.slice(best + 1)];
  }

  /* ---------- One mounted demo ---------- */
  function mount(container) {
    if (container.getAttribute('data-demo-ready') === '1') return;
    container.setAttribute('data-demo-ready', '1');
    var uid = 'dp' + (++instanceCount);
    var rmq = reducedMotionQuery();

    var state = {
      task: 0,
      step: -1,          // index of the step being played; steps.length = finished
      phase: 'idle',     // idle | playing | done
      visible: false,
      started: false,
      paused: null,      // a function to resume with when the demo comes back into view
      timer: 0,
      anim: null,        // current edge animation, so it can be cut short
      visited: {},
      doneEdges: {},
      active: null
    };

    /* Build static DOM (the fallback image is replaced only once everything is built) */

    var pickerButtons = TASKS.map(function (t, i) {
      var btn = h('button', { type: 'button', class: 'dp-pick', 'aria-pressed': i === 0 ? 'true' : 'false' }, [
        h('span', { class: 'dp-pick-title', text: t.title }),
        h('span', { class: 'dp-pick-agent', text: t.agent })
      ]);
      btn.addEventListener('click', function () { pickTask(i); });
      return btn;
    });
    var picker = h('div', { class: 'dp-picker', role: 'group', 'aria-label': 'Pick a request' }, pickerButtons);

    var requestText = h('span', { class: 'dp-request-text' });
    var request = h('p', { class: 'dp-request' }, [h('span', { class: 'dp-kind', text: 'Request' }), requestText]);

    var graphWrap = h('div', { class: 'dp-graph' });

    var replayBtn = h('button', { type: 'button', class: 'dp-btn dp-btn-main', text: 'Replay' });
    var skipBtn = h('button', { type: 'button', class: 'dp-btn', text: 'Skip to end' });
    replayBtn.addEventListener('click', function () { play(); });
    skipBtn.addEventListener('click', function () { if (state.phase !== 'done') finish(); });
    var controls = h('div', { class: 'dp-controls' }, [replayBtn, skipBtn]);

    var list = h('ol', { class: 'dp-steps', 'aria-label': 'Steps' });
    // Screen readers hear each finished step once, not every streamed character.
    var live = h('div', { class: 'dp-sr', 'aria-live': 'polite', 'aria-atomic': 'true' });

    var panel = h('div', { class: 'dp-panel' }, [request, graphWrap, controls, list, live]);
    var caption = h('p', { class: 'dp-caption', text: CAPTION });

    var region = h('section', { class: 'dp-region', 'aria-label': 'PlanAsk agent replay' }, [picker, panel]);
    container.innerHTML = '';
    container.classList.add('dp');
    container.appendChild(region);
    container.appendChild(caption);

    /* Graph rendering */
    var svgRefs = null;
    var lastWidth = 0;

    function renderGraph() {
      var task = TASKS[state.task];
      var width = Math.floor(graphWrap.clientWidth);
      if (width < 120) width = 311; // hidden or not laid out yet: assume a phone width
      lastWidth = width;
      cancelAnim();
      var L = layoutGraph(task, width);

      var defs = s('defs', null, [
        s('marker', { id: uid + '-arr', viewBox: '0 0 8 8', refX: '7', refY: '4', markerWidth: '7', markerHeight: '7', orient: 'auto-start-reverse' },
          s('path', { d: 'M0 0 L8 4 L0 8 z', class: 'dp-arrow' })),
        s('marker', { id: uid + '-arr-on', viewBox: '0 0 8 8', refX: '7', refY: '4', markerWidth: '7', markerHeight: '7', orient: 'auto-start-reverse' },
          s('path', { d: 'M0 0 L8 4 L0 8 z', class: 'dp-arrow-on' }))
      ]);

      var svg = s('svg', {
        class: 'dp-svg', width: L.width, height: L.height,
        viewBox: '0 0 ' + L.width + ' ' + L.height,
        role: 'img', 'aria-label': task.graphLabel
      }, defs);

      var edgeRefs = {};
      var edgeLayer = s('g', { class: 'dp-edges' });
      var labelLayer = s('g', { class: 'dp-edge-labels', 'aria-hidden': 'true' });
      task.edges.forEach(function (e) {
        var geo = edgeGeometry(L, e);
        var key = e.from + '>' + e.to;
        var base = s('path', { d: geo.d, class: 'dp-edge', 'marker-end': 'url(#' + uid + '-arr)' });
        var over = s('path', { d: geo.d, class: 'dp-edge-on' });
        edgeLayer.appendChild(base);
        edgeLayer.appendChild(over);
        edgeRefs[key] = { base: base, over: over };
        if (e.label && geo.mid && !L.narrow) {
          labelLayer.appendChild(s('text', {
            x: geo.mid.x, y: geo.mid.y, 'text-anchor': geo.mid.anchor, class: 'dp-edge-label', text: e.label
          }));
        }
      });
      svg.appendChild(edgeLayer);
      svg.appendChild(labelLayer);

      var startDot = s('circle', { cx: L.start.x, cy: L.start.y, r: 4, class: 'dp-start' });
      svg.appendChild(startDot);

      var nodeRefs = {};
      var nodeLayer = s('g', { class: 'dp-nodes', 'aria-hidden': 'true' });
      task.nodes.forEach(function (n) {
        var b = L.boxes[n.id];
        var grp = s('g', { class: 'dp-node' + (n.kind ? ' is-' + n.kind : '') + (n.role ? ' is-' + n.role : '') });
        if (n.kind !== 'text') {
          grp.appendChild(s('rect', { x: b.x + 0.75, y: b.y + 0.75, width: b.w - 1.5, height: b.h - 1.5, rx: 5 }));
        }
        var lines = n.kind === 'text' ? [n.label] : nodeLines(n.label, b.w);
        var cx = b.x + b.w / 2, cy = b.y + b.h / 2;
        var text = s('text', { x: cx, y: cy, 'text-anchor': 'middle' });
        // One line: nudge to optical centre. Two lines: 16px apart around the centre.
        lines.forEach(function (line, i) {
          var dy = lines.length === 1 ? 4.5 : (i === 0 ? -3.5 : 16);
          text.appendChild(s('tspan', { x: cx, dy: dy, text: line }));
        });
        grp.appendChild(text);
        nodeLayer.appendChild(grp);
        nodeRefs[n.id] = grp;
      });
      svg.appendChild(nodeLayer);

      var dot = s('circle', { r: 4.5, class: 'dp-dot', cx: -20, cy: -20 });
      svg.appendChild(dot);

      graphWrap.innerHTML = '';
      graphWrap.appendChild(svg);
      svgRefs = { svg: svg, edges: edgeRefs, nodes: nodeRefs, dot: dot, start: startDot };
      applyGraphState();
    }

    function applyGraphState() {
      if (!svgRefs) return;
      Object.keys(svgRefs.nodes).forEach(function (id) {
        var g = svgRefs.nodes[id];
        g.classList.toggle('is-visited', !!state.visited[id]);
        g.classList.toggle('is-active', state.active === id);
      });
      Object.keys(svgRefs.edges).forEach(function (key) {
        var r = svgRefs.edges[key];
        var on = !!state.doneEdges[key];
        r.over.style.transition = 'none';
        r.over.style.strokeDasharray = 'none';
        r.over.style.strokeDashoffset = '0';
        r.over.classList.toggle('is-on', on);
        r.base.setAttribute('marker-end', 'url(#' + uid + (on ? '-arr-on' : '-arr') + ')');
      });
      svgRefs.start.classList.toggle('is-on', state.step >= 0 || state.phase === 'done');
    }

    function cancelAnim() {
      if (state.anim) {
        var a = state.anim;
        state.anim = null;
        cancelAnimationFrame(a.raf);
        clearTimeout(a.safety);
        a.done(); // finish its bookkeeping so the state stays whole
      }
    }

    // Draw the edge in and move a dot along it, then call done.
    function animateEdge(key, done) {
      var refs = svgRefs && svgRefs.edges[key];
      if (!refs) { done(); return; }
      var path = refs.over;
      var len = 0;
      try { len = path.getTotalLength(); } catch (e) { len = 0; }
      if (!len) { state.doneEdges[key] = true; applyGraphState(); done(); return; }

      path.classList.add('is-on');
      path.style.transition = 'none';
      path.style.strokeDasharray = len + ' ' + len;
      path.style.strokeDashoffset = String(len);
      void path.getBoundingClientRect(); // commit the start state before the transition
      path.style.transition = 'stroke-dashoffset ' + T.edge + 'ms ease-out';
      path.style.strokeDashoffset = '0';

      var dot = svgRefs.dot;
      var t0 = performance.now();
      var anim = {
        raf: 0,
        done: function () {
          dot.setAttribute('cx', -20); dot.setAttribute('cy', -20);
          dot.classList.remove('is-on');
          state.doneEdges[key] = true;
          applyGraphState();
          done();
        }
      };
      dot.classList.add('is-on');
      function frame(now) {
        if (state.anim !== anim) return;
        var t = Math.min(1, (now - t0) / T.edge);
        var p;
        try { p = path.getPointAtLength(len * easeOut(t)); } catch (e) { p = null; }
        if (p) { dot.setAttribute('cx', p.x); dot.setAttribute('cy', p.y); }
        if (t < 1) anim.raf = requestAnimationFrame(frame);
        else { state.anim = null; clearTimeout(anim.safety); anim.done(); }
      }
      state.anim = anim;
      anim.raf = requestAnimationFrame(frame);
      // Frames stop in background tabs; this makes sure the run never hangs on an edge.
      anim.safety = setTimeout(function () {
        if (state.anim === anim) { state.anim = null; cancelAnimationFrame(anim.raf); anim.done(); }
      }, T.edge + 400);
    }

    /* Step list rendering */
    function nodeLabel(task, id) {
      for (var i = 0; i < task.nodes.length; i++) if (task.nodes[i].id === id) return task.nodes[i].label;
      return '';
    }

    function makeStepItem(task, step) {
      var body = h('p', { class: 'dp-step-body' + (step.kind === 'Answer' ? ' is-answer' : '') });
      var li = h('li', { class: 'dp-step' }, [
        h('p', { class: 'dp-step-head' }, [
          h('span', { class: 'dp-kind', text: step.kind }),
          h('span', { class: 'dp-node-name', text: nodeLabel(task, step.node) })
        ]),
        body
      ]);
      var code = null;
      if (step.code) {
        code = h('pre', { class: 'dp-code', text: step.code });
        li.appendChild(code);
      }
      return { li: li, body: body, code: code };
    }

    function announce(task, step) {
      live.textContent = step.kind + ', ' + nodeLabel(task, step.node) + '. ' + step.text;
    }

    /* Playback engine. Timers stop while the demo is off screen and resume on return. */
    function later(fn, ms) {
      clearTimeout(state.timer);
      state.timer = setTimeout(function () {
        if (!state.visible) { state.paused = fn; return; }
        fn();
      }, ms);
    }

    function resetRun() {
      clearTimeout(state.timer);
      state.paused = null;
      cancelAnim();
      state.step = -1;
      state.visited = {};
      state.doneEdges = {};
      state.active = null;
      list.innerHTML = '';
      live.textContent = '';
    }

    function setControls() {
      // aria-disabled, not disabled, so keyboard focus stays on the button after a skip
      skipBtn.setAttribute('aria-disabled', state.phase === 'done' ? 'true' : 'false');
      replayBtn.textContent = state.started ? 'Replay' : 'Play';
    }

    function play() {
      state.started = true;
      resetRun();
      if (rmq.matches || document.documentElement.classList.contains('still')) { finish(); return; }
      state.phase = 'playing';
      setControls();
      applyGraphState();
      later(function () { runStep(0); }, T.firstDelay);
    }

    function runStep(i) {
      var task = TASKS[state.task];
      if (i >= task.steps.length) { endRun(); return; }
      state.step = i;
      var step = task.steps[i];
      var item = makeStepItem(task, step);
      item.li.classList.add('is-current');
      if (item.code) item.code.classList.add('is-hidden');
      var prev = list.lastElementChild;
      if (prev) prev.classList.remove('is-current');
      list.appendChild(item.li);

      function showNode() {
        if (state.active) state.visited[state.active] = true;
        state.active = step.node;
        applyGraphState();
        streamText(item, step, 0);
      }

      later(function () {
        if (step.from) animateEdge(step.from + '>' + step.node, showNode);
        else showNode();
      }, i === 0 ? 0 : T.gap);
    }

    function streamText(item, step, n) {
      var full = step.text;
      if (n >= full.length) {
        item.body.textContent = full;
        if (item.code) {
          later(function () {
            item.code.classList.remove('is-hidden');
            announce(TASKS[state.task], step);
            later(function () { runStep(state.step + 1); }, T.code + T.after);
          }, 120);
        } else {
          announce(TASKS[state.task], step);
          later(function () { runStep(state.step + 1); }, T.after);
        }
        return;
      }
      item.body.textContent = full.slice(0, n);
      later(function () { streamText(item, step, n + T.chunk); }, T.tick);
    }

    function endRun() {
      var last = list.lastElementChild;
      if (last) last.classList.remove('is-current');
      state.phase = 'done';
      state.step = TASKS[state.task].steps.length;
      setControls();
      applyGraphState();
    }

    // Final still frame: every step written out, every travelled edge lit.
    function finish() {
      state.started = true;
      var task = TASKS[state.task];
      clearTimeout(state.timer);
      state.paused = null;
      cancelAnim();
      list.innerHTML = '';
      state.visited = {};
      state.doneEdges = {};
      task.steps.forEach(function (step) {
        var item = makeStepItem(task, step);
        item.body.textContent = step.text;
        list.appendChild(item.li);
        if (step.from) state.doneEdges[step.from + '>' + step.node] = true;
        state.visited[step.node] = true;
      });
      var lastStep = task.steps[task.steps.length - 1];
      state.active = lastStep.node;
      live.textContent = 'Replay finished. ' + task.steps.length + ' steps shown.';
      endRun();
    }

    function pickTask(i) {
      if (i === state.task && state.phase === 'playing') return;
      state.task = i;
      pickerButtons.forEach(function (b, j) { b.setAttribute('aria-pressed', j === i ? 'true' : 'false'); });
      requestText.textContent = TASKS[i].request;
      resetRun();
      state.phase = 'idle';
      renderGraph();
      play();
    }

    /* Initial frame */
    requestText.textContent = TASKS[0].request;
    setControls();
    renderGraph();

    // Re-layout when the box changes width (phone rotation, sidebar, D's grid).
    if ('ResizeObserver' in window) {
      var rafId = 0;
      new ResizeObserver(function () {
        cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(function () {
          var w = Math.floor(graphWrap.clientWidth);
          if (w >= 120 && Math.abs(w - lastWidth) > 1) renderGraph();
        });
      }).observe(graphWrap);
    } else {
      window.addEventListener('resize', function () { renderGraph(); });
    }

    // Webfont swap changes nothing in layout (labels are measured by length), but
    // re-render once fonts are in so any wrap estimate matches the real font.
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { renderGraph(); }).catch(function () { /* keep first render */ });
    }

    // Play the first time the demo scrolls into view; pause while it is off screen.
    function onVisible(v) {
      state.visible = v;
      if (!v) return;
      if (!state.started) { play(); return; }
      if (state.paused) { var fn = state.paused; state.paused = null; fn(); }
    }
    var inView = false;
    function syncVisible() { onVisible(inView && document.visibilityState !== 'hidden'); }
    document.addEventListener('visibilitychange', syncVisible);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { inView = en.isIntersecting; });
        syncVisible();
      }, { threshold: 0.25 }).observe(container);
    } else {
      inView = true;
      syncVisible();
    }

    // If the user turns on reduced motion mid-run, jump to the still frame.
    window.addEventListener('motionchange', () => { if (document.documentElement.classList.contains('still') && state.phase === 'playing') finish(); });
    if (rmq.addEventListener) {
      rmq.addEventListener('change', function () { if (rmq.matches && state.phase === 'playing') finish(); });
    }
  }

  function init() {
    var nodes = document.querySelectorAll('.demo[data-demo="planz"]');
    for (var i = 0; i < nodes.length; i++) {
      var box = nodes[i];
      // Keep the fallback (the <img> D leaves inside) so it can go back if the build throws.
      var saved = Array.prototype.slice.call(box.childNodes);
      try { mount(box); }
      catch (e) {
        box.innerHTML = '';
        box.classList.remove('dp');
        box.removeAttribute('data-demo-ready');
        saved.forEach(function (n) { box.appendChild(n); });
        if (window.console) console.warn('demo-planz: could not build the replay, restored the fallback image. Reason:', e && e.message ? e.message : e);
      }
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
