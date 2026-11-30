/* PlanZ agent replay.
   A scripted walk through the LangGraph agents in the public early version of the
   PlanZ backend (tmkhang1999/Event-Planning-Multi-Agents). No model calls: every
   step below is written by hand from that repo's graphs, prompts and example files.
   Mounts into <div class="demo" data-demo="planz">; anything inside (the fallback
   image) is replaced. Plain JS, no dependencies. */
(function () {
  'use strict';

  var SVGNS = 'http://www.w3.org/2000/svg';
  var instanceCount = 0;

  /* ---------- Script data ----------
     Graph nodes use the real node names from the repo (noted per node). Each node has
     a grid cell for the wide layout and one for the narrow (phone) layout.
     kind: 'tool' = separate endpoint, drawn dashed; 'text' = a plain label, no box. */
  var TASKS = [
    {
      id: 'suggest',
      title: 'Suggest an event',
      agent: 'Event Suggester',
      request: 'Plan a product launch in Ho Chi Minh City for 120 guests next month.',
      graphLabel: 'Event Suggester graph. Classify request, then either a general reply, ' +
        'or extract details and then suggest options.',
      nodes: [
        { id: 'classify', label: 'Classify request', wide: [0, 0], narrow: [0, 0] },   // classify_query
        { id: 'extract', label: 'Extract details', wide: [1, 0], narrow: [0, 1] },     // extract_event_details
        { id: 'suggest', label: 'Suggest options', wide: [2, 0], narrow: [0, 2] },     // generate_event_suggestions
        { id: 'general', label: 'General reply', wide: [0, 1], narrow: [1, 1] }        // handle_general_query
      ],
      edges: [
        { from: 'start', to: 'classify' },
        { from: 'classify', to: 'extract', label: 'event' },
        { from: 'classify', to: 'general', label: 'general' },
        { from: 'extract', to: 'suggest' }
      ],
      steps: [
        {
          kind: 'Plan', node: 'classify', from: 'start',
          text: 'Is this a general question or an event request? Also note the language.',
          code: '{"category": "EVENT_RELATED", "language": "English"}'
        },
        {
          kind: 'Result', node: 'extract', from: 'classify',
          text: 'Pull out only the details the user gave. Everything else stays empty (null).',
          code: '{"purpose": "Product launch", "guests": "120",\n "deadline": "Next month", "location": "Ho Chi Minh City",\n "budget": null, "duration": null, "theme": null, "activities": null}'
        },
        {
          kind: 'Plan', node: 'suggest', from: 'extract',
          text: 'Keep the given details as they are. For each empty one, suggest three options, guided by the two most similar examples.'
        },
        {
          kind: 'Answer', node: 'suggest',
          text: 'Alright, let\'s plan your product launch in Ho Chi Minh City for 120 guests next month. Please select one option for each question below.',
          code: '{"How long should the event last?": ["Half-day", "Full day", "Evening"],\n "Do you have any specific theme in mind?": ["Modern and sleek", "Tech showcase", "Local culture"],\n "Any specific activities or entertainment?": ["Live product demo", "Networking hour", "Photo booth"]}'
        }
      ]
    },
    {
      id: 'schedule',
      title: 'Build a schedule',
      agent: 'Event Planner',
      request: 'Product launch, 120 guests, Ho Chi Minh City, next month, half-day, tech showcase, budget $10,000.',
      graphLabel: 'Event Planner graph. A first request goes to check budget, write schedule, ' +
        'then sum up event. New information goes to read new info, then update tables. ' +
        'Budget categories and task dependencies are separate tools.',
      nodes: [
        { id: 'budget', label: 'Check budget', wide: [0, 0], narrow: [0, 0] },         // recommend_new_budget
        { id: 'schedule', label: 'Write schedule', wide: [1, 0], narrow: [0, 1] },     // generate_schedules
        { id: 'summary', label: 'Sum up event', wide: [2, 0], narrow: [0, 2] },        // summarize_event
        { id: 'info', label: 'Read new info', wide: [0, 1], narrow: [1, 0] },          // process_additional_info
        { id: 'update', label: 'Update tables', wide: [1, 1], narrow: [1, 1] },        // apply_table_updates
        { id: 'tools', label: 'Separate tools', kind: 'text', wide: [0, 2], narrow: [0.5, 3] },
        { id: 'category', label: 'Budget categories', kind: 'tool', wide: [1, 2], narrow: [0, 3.6] },  // BudgetCategorizer
        { id: 'depend', label: 'Task dependencies', kind: 'tool', wide: [2, 2], narrow: [1, 3.6] }     // DependencyDetector
      ],
      edges: [
        { from: 'start', to: 'budget' },
        { from: 'start', to: 'info' },
        { from: 'budget', to: 'schedule' },
        { from: 'schedule', to: 'summary' },
        { from: 'info', to: 'update' }
      ],
      steps: [
        {
          kind: 'Plan', node: 'budget', from: 'start',
          text: 'A first request, so start with the budget. Compare it with typical costs for this kind of event; keep it if it is fair.',
          code: '{"original_budget": "$10,000", "new_budget": null, "currency": "USD"}'
        },
        {
          kind: 'Result', node: 'schedule', from: 'budget',
          text: 'Write three task tables. Each row has a task, effort, deadline and budget, and the last row is the total.',
          code: 'Before the event day: Venue booking, Speaker invitations, Catering arrangement\nOn the event day: Stage and sound setup, Guest check-in, Product demo\nAfter the event day: Vendor payments, Feedback survey'
        },
        {
          kind: 'Result', node: 'summary', from: 'schedule',
          text: 'Pick a category and write a short summary of the plan.',
          code: '{"category": "Corporate",\n "command": "Plan a half-day product launch in Ho Chi Minh City for 120 guests next month, with a budget of $10,000."}'
        },
        {
          kind: 'Answer', node: 'summary',
          text: 'The summary, category, currency and the three tables go back to the app.'
        },
        {
          kind: 'Tool', node: 'category',
          text: 'A separate endpoint gives each task a budget category from a set list.',
          code: '{"0": "Venue", "1": "Staffing", "2": "Food and Drinks"}'
        },
        {
          kind: 'Tool', node: 'depend',
          text: 'Another endpoint finds the one task each task depends on most.',
          code: '{"1": null, "2": 1, "3": 1}'
        }
      ]
    },
    {
      id: 'database',
      title: 'Ask about an event',
      agent: 'Event Database',
      request: 'Show the in-progress tasks of everyone on our product launch.',
      graphLabel: 'Event Database graph. Classify question, then write SQL, run query and answer in words. ' +
        'A query that does not run goes to pick tables and back to write SQL. ' +
        'Non-project questions go straight to the answer.',
      nodes: [
        { id: 'classify', label: 'Classify question', wide: [0, 1], narrow: [0, 0] },  // classify
        { id: 'write', label: 'Write SQL', wide: [1, 1], narrow: [0, 1] },             // generate_query
        { id: 'run', label: 'Run query', wide: [2, 1], narrow: [0, 2] },               // execute_query
        { id: 'answer', label: 'Answer in words', wide: [3, 1], narrow: [0, 3] },      // generate_answer
        { id: 'pick', label: 'Pick tables', wide: [1.5, 0], narrow: [1, 1.5] }         // select_relevant_schemas
      ],
      edges: [
        { from: 'start', to: 'classify' },
        { from: 'classify', to: 'write' },
        { from: 'write', to: 'run' },
        { from: 'run', to: 'answer' },
        { from: 'run', to: 'pick', label: 'retry' },
        { from: 'pick', to: 'write' },
        { from: 'classify', to: 'answer', label: 'non-project', lane: true }
      ],
      steps: [
        {
          kind: 'Plan', node: 'classify', from: 'start',
          text: 'Sort the question into one type: general, budget, task, milestone or non-project. Ask back if it is unclear.',
          code: '{"question_type": "task_request", "requires_clarification": false}'
        },
        {
          kind: 'Tool', node: 'write', from: 'classify',
          text: 'A task question, so first look up the names of people with tasks on this event, to match any name the user gives.',
          code: 'SELECT DISTINCT u.first_name, u.last_name\nFROM planz_users u\nJOIN planz_tasks t ON u.id = t.assigned_to\nWHERE t.project_id = %s'
        },
        {
          kind: 'Plan', node: 'write',
          text: 'Write one read-only MySQL query, guided by the two most similar examples. It must filter by this project.',
          code: 'SELECT title, deadline, description,\n  CONCAT(\'{workspace_link}\', id) AS task_link,\n  COUNT(*) OVER () AS total_in_progress_tasks\nFROM planz_tasks\nWHERE status_id = 2 AND project_id = X\n  AND deleted = 0 ORDER BY deadline ASC;'
        },
        {
          kind: 'Tool', node: 'run', from: 'write',
          text: 'Check that the query only reads (SELECT), then run it on the event database. Each row also has a deadline, description and link.',
          code: '[{"title": "Venue booking"},\n {"title": "Speaker invitations"},\n {"title": "Stage and sound setup"}]'
        },
        {
          kind: 'Answer', node: 'answer', from: 'run',
          text: 'Total in-progress tasks: 3. Venue booking, Speaker invitations, and Stage and sound setup. Each title links to its task page.'
        }
      ]
    }
  ];

  var CAPTION = 'Scripted replay based on the public early version of the PlanZ backend. No model calls.';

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
    var hasLane = task.edges.some(function (e) { return e.lane; });
    var g = narrow
      ? { ml: 2, mr: 2 + (hasLane ? 20 : 0), mt: 22, mb: 2, gapX: 16, gapY: 26 }
      : { ml: 34, mr: 2, mt: 2, mb: 2 + (hasLane ? 30 : 0), gapX: 44, gapY: 30 };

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
      if (L.narrow) {
        var x = L.laneX, x1 = sb.x + sb.w + 3, x2 = tb.x + tb.w + 3;
        return {
          d: 'M' + x1 + ' ' + sc.y + ' L' + x + ' ' + sc.y + ' L' + x + ' ' + tc.y + ' L' + x2 + ' ' + tc.y,
          mid: null
        };
      }
      var y = L.laneY, y1 = sb.y + sb.h + 3, y2 = tb.y + tb.h + 3;
      return {
        d: 'M' + sc.x + ' ' + y1 + ' L' + sc.x + ' ' + y + ' L' + tc.x + ' ' + y + ' L' + tc.x + ' ' + y2,
        mid: { x: (sc.x + tc.x) / 2, y: y - 6, anchor: 'middle' }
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

    var region = h('section', { class: 'dp-region', 'aria-label': 'PlanZ agent replay' }, [picker, panel]);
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
        var grp = s('g', { class: 'dp-node' + (n.kind ? ' is-' + n.kind : '') });
        if (n.kind !== 'text') {
          grp.appendChild(s('rect', { x: b.x + 0.75, y: b.y + 0.75, width: b.w - 1.5, height: b.h - 1.5, rx: 9 }));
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
      if (rmq.matches) { finish(); return; }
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
