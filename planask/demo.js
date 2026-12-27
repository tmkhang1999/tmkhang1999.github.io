/* PlanAsk replay page. Plays saved runs from planask/data.js (built by build_data.py):
   1 brief and intake, 2 plan, 3 questions on the live project with the sheet beside them.
   No model is called. Each act starts when it scrolls into view
   and can be replayed; "Play the whole story" runs all of them in order (handy for recording).
   With prefers-reduced-motion every act is drawn in its final state at once. */
(function () {
  'use strict';

  // Top of the page: two finished exchanges in plain HTML, so they work even if the saved runs do not load.
  ['budget', 'tuan'].forEach(function (name, i, all) {
    document.getElementById('ex-tab-' + name).addEventListener('click', function () {
      all.forEach(function (n) {
        document.getElementById('ex-' + n).hidden = n !== name;
        document.getElementById('ex-tab-' + n).setAttribute('aria-pressed', n === name ? 'true' : 'false');
      });
    });
  });
  // Links from other pages point at the folded replay, and a hash alone does not open a <details>.
  function openFold() {
    var fold = document.getElementById('interactive-demo');
    if (location.hash === '#interactive-demo' && !fold.open) { fold.open = true; fold.scrollIntoView(); }
  }
  window.addEventListener('hashchange', openFold);
  openFold();

  var D = window.PLANASK_DATA;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  try { reduce = reduce || localStorage.getItem('pauseMotion') === 'yes'; } catch {}
  var speed = 1;

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) { e.className = cls; }
    if (text !== undefined && text !== null) { e.textContent = text; }
    return e;
  }
  function fmt(n) { return Number(n).toLocaleString('en-US', { maximumFractionDigits: 0 }); }
  function vnd(n) { return fmt(n) + ' VND'; }

  if (!D) {
    // data.js failed to load: say so on the page instead of leaving empty boxes.
    var head = document.querySelector('.pa-status');
    if (head) { head.textContent = 'The saved runs could not be loaded (planask/data.js is missing), so the replay cannot play.'; }
    if (window.console) { console.error('planask demo: window.PLANASK_DATA is missing'); }
    return;
  }

  /* ---------- timing with cancel: starting an act again stops its previous run ---------- */
  var tokens = {};
  function Cancelled() {}
  function waiter(act) {
    var my = tokens[act] = (tokens[act] || 0) + 1;
    return function (ms) {
      return new Promise(function (resolve, reject) {
        var wait = reduce ? 0 : ms / speed;
        setTimeout(function () { if (tokens[act] !== my) { reject(new Cancelled()); } else { resolve(); } }, wait);
      });
    };
  }
  function typeInto(node, text, wait, perChar) {
    if (reduce) { node.textContent = text; return Promise.resolve(); }
    node.textContent = '';
    node.classList.add('pa-caret');
    var i = 0;
    function next() {
      if (i >= text.length) { node.classList.remove('pa-caret'); return Promise.resolve(); }
      i = Math.min(text.length, i + 2);
      node.textContent = text.slice(0, i);
      emit('key');
      return wait(perChar).then(next);
    }
    return next();
  }
  // Progress events for the recording mode (video.js moves its camera on them); nothing else listens.
  function emit(what, detail) { document.dispatchEvent(new CustomEvent('planask', { detail: Object.assign({ what: what }, detail || {}) })); }
  // The recording mode can pause a turn at a step (onStep returns a promise) and rename the steps.
  var hooks = { onStep: null, labels: null, afterAnswerMs: 1600 };
  function quiet(p) { return p.catch(function (e) { if (!(e instanceof Cancelled)) { throw e; } }); }

  /* ---------- act 1: brief, intake check, follow-up questions ---------- */
  function slotRows() {
    var s = D.try.intake.slots || {};
    var rows = [];
    function add(label, slot, show) {
      if (!slot) { return; }
      var filled = slot.status === 'filled';
      rows.push([label, filled ? show(slot) : 'missing, asked next', filled]);
    }
    add('Purpose', s.purpose, function (x) { return x.parsed; });
    add('Guests', s.guests, function (x) { return String(x.parsed); });
    add('Budget', s.budget, function (x) { return vnd(x.parsed[0]); });
    add('Date', s.deadline, function (x) {
      var d = new Date(x.parsed + 'T12:00:00');
      return x.parsed + ' (' + d.toLocaleDateString('en-US', { weekday: 'long' }) + ')';
    });
    add('Place', s.location, function (x) { return x.parsed; });
    add('Length', s.duration, function (x) { return x.parsed; });
    add('Theme', s.theme, function (x) { return x.parsed; });
    return rows;
  }

  function playBrief() {
    var wait = waiter('brief');
    var text = $('brief-text'), table = $('brief-slots'), qs = $('brief-questions');
    table.innerHTML = ''; qs.innerHTML = ''; $('brief-time').textContent = '';
    var picks = D.picks || {};
    return typeInto(text, D.brief, wait, 45).then(function () {
      emit('brief-typed');
      var rows = slotRows(), chain = wait(250);
      rows.forEach(function (r) {
        chain = chain.then(function () {
          var tr = el('tr');
          tr.appendChild(el('td', null, r[0]));
          tr.appendChild(el('td', r[2] ? 'ok' : 'miss', r[1]));
          table.appendChild(tr);
          return wait(220);
        });
      });
      return chain;
    }).then(function () {
      $('brief-time').textContent = 'recorded ' + D.try.s.toFixed(1) + ' s, ' + D.plan_model;
      var resp = D.try.response, keys = Object.keys(resp).filter(function (k) {
        return k !== 'Command' && Array.isArray(resp[k]) && resp[k].length > 1;
      });
      var lead = el('p', 'pa-bubble pa-bot', resp.Command);
      qs.appendChild(lead);
      emit('brief-questions');
      var chain = wait(500);
      keys.forEach(function (k) {
        chain = chain.then(function () {
          var q = el('div', 'pa-q');
          q.appendChild(el('p', null, k));
          var opts = el('div', 'pa-opts');
          var want = [].concat(picks[k] || []);
          resp[k].forEach(function (o) {
            var chip = el('span', 'pa-opt', o);
            chip.dataset.pick = want.indexOf(o) >= 0 ? '1' : '';
            opts.appendChild(chip);
          });
          q.appendChild(opts);
          qs.appendChild(q);
          return wait(450);
        });
      });
      return chain.then(function () {
        var chosen = qs.querySelectorAll('.pa-opt[data-pick="1"]'), c2 = wait(300);
        Array.prototype.forEach.call(chosen, function (chip) {
          c2 = c2.then(function () { chip.classList.add('picked'); return wait(350); });
        });
        return c2;
      });
    });
  }

  /* ---------- act 2: plan tables and code checks ---------- */
  function planColumn(title, table) {
    var col = el('div');
    col.appendChild(el('h3', null, title));
    var ul = el('ul');
    col.appendChild(ul);
    var body = table.slice(1), total = null, items = [];
    body.forEach(function (r) { if (/^(total|tong)/i.test(r[0])) { total = r; } else { items.push(r); } });
    return { node: col, ul: ul, items: items, total: total };
  }
  function playPlan() {
    var wait = waiter('plan'), box = $('plan-tables'), checks = $('plan-checks'), S = D.schedule;
    box.innerHTML = ''; checks.innerHTML = ''; $('plan-time').textContent = '';
    var cols = [planColumn('Before the event day', S.before), planColumn('On the day', S.on), planColumn('After the event', S.after)];
    cols.forEach(function (c) { box.appendChild(c.node); });
    var chain = wait(300);
    emit('plan-start');
    cols.forEach(function (c) {
      c.items.forEach(function (r) {
        chain = chain.then(function () {
          var li = el('li');
          var left = el('span', null, r[0]);
          var money = parseInt(String(r[3]).replace(/[^0-9]/g, ''), 10);
          if (money > 0) { left.appendChild(document.createTextNode(' ')); left.appendChild(el('span', 'money', vnd(money))); }
          li.appendChild(left);
          li.appendChild(el('span', 'due', r[2]));
          c.ul.appendChild(li);
          return wait(140);
        });
      });
    });
    return chain.then(function () {
      emit('plan-checks');
      $('plan-time').textContent = 'recorded ' + S.s.toFixed(1) + ' s, ' + D.plan_model;
      var b = S.budget_check, sc = S.schedule_check, r1 = (sc.rounds || [])[0];
      var c1 = el('div', 'pa-check');
      c1.innerHTML = '<span class="pa-role pa-role-code">code</span> Budget check: ';
      c1.appendChild(el('b', null, vnd(b.planned_total) + ' planned'));
      c1.appendChild(document.createTextNode(' against ' + vnd(b.budget_limit) + ', ' + vnd(b.difference) + ' left'));
      checks.appendChild(c1);
      return wait(400).then(function () {
        if (!r1) { return; }
        var c2 = el('div', 'pa-check');
        c2.innerHTML = '<span class="pa-role pa-role-code">code</span> Schedule check: ';
        c2.appendChild(el('b', null, r1.issues_before + ' issues found'));
        c2.appendChild(document.createTextNode(', sent back to the model, ' + r1.issues_after + ' left after ' + r1.round + ' revision'));
        checks.appendChild(c2);
      });
    });
  }

  /* ---------- the project sheet ---------- */
  var P = D.project;
  var TABS = {
    tasks: { label: 'Tasks', cols: ['Task', 'Owner', 'Due', 'Status', 'Category'], rows: function () {
      return P.tasks.slice().sort(function (a, b) { return a.deadline < b.deadline ? -1 : 1; }).map(function (t) {
        return { key: t.title, cells: [t.title, t.assignee, t.deadline, t.status, t.category], status: t.status };
      });
    } },
    budget: { label: 'Budget', cols: ['Category', 'Planned', 'Spent', 'Left'], num: [1, 2, 3], rows: function () {
      return P.budget.map(function (b) { return { key: b.title, cells: [b.title, fmt(b.planned), fmt(b.spent), fmt(b.planned - b.spent)] }; });
    } },
    expenses: { label: 'Expenses', cols: ['Expense', 'Amount', 'Date', 'Category'], num: [1], rows: function () {
      return P.expenses.map(function (e) { return { key: e.category, cells: [e.title, fmt(e.amount), e.date, e.category] }; });
    } },
    people: { label: 'People', cols: ['Name', 'Role'], rows: function () {
      return P.people.map(function (p) { return { key: p.name, cells: [p.name, p.role] }; });
    } },
    milestones: { label: 'Milestones', cols: ['Milestone', 'Due'], rows: function () {
      return P.milestones.map(function (m) { return { key: m.title, cells: [m.title, m.due] }; });
    } }
  };
  var tabButtons = {};

  function showTab(name, hits) {
    var spec = TABS[name], sheet = $('sheet');
    Object.keys(tabButtons).forEach(function (k) { tabButtons[k].setAttribute('aria-selected', k === name ? 'true' : 'false'); });
    var table = el('table'), thead = el('thead'), hr = el('tr');
    spec.cols.forEach(function (c) { hr.appendChild(el('th', null, c)); });
    thead.appendChild(hr); table.appendChild(thead);
    var tbody = el('tbody'), first = null;
    spec.rows().forEach(function (r) {
      var tr = el('tr');
      r.cells.forEach(function (c, i) {
        var td = el('td', (spec.num && spec.num.indexOf(i) >= 0) ? 'num' : null, c);
        td.title = String(c);
        if (r.status === 'deleted' && i === 0) { td.classList.add('st-deleted'); }
        tr.appendChild(td);
      });
      if (hits && hits.indexOf(r.key) >= 0) { tr.classList.add('hit'); if (!first) { first = tr; } }
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    sheet.innerHTML = '';
    sheet.appendChild(table);
    if (first) { sheet.scrollTop = Math.max(0, first.offsetTop - 60); } else { sheet.scrollTop = 0; }
  }
  function buildTabs() {
    var bar = $('sheet-tabs');
    Object.keys(TABS).forEach(function (k) {
      var b = el('button', 'pa-tab', TABS[k].label);
      b.type = 'button'; b.setAttribute('role', 'tab');
      b.addEventListener('click', function () { showTab(k, null); });
      tabButtons[k] = b; bar.appendChild(b);
    });
    showTab('tasks', null);
  }

  /* ---------- act 3: questions, pipeline, under the hood ---------- */
  var STEPS = [
    ['ground', 'Grounding', 'code'], ['action', 'Action step', 'model'], ['lookup', 'Pick the record', 'model'],
    ['builder', 'Query builder', 'code'],
    ['sql', 'Model SQL', 'model'], ['guard', 'Guard', 'code'], ['run', 'Run + check rows', 'code'],
    ['ask', 'Ask back', 'note'], ['answer', 'Answer', 'out']
  ];
  var ROUTES = {
    builder: ['ground', 'action', 'builder', 'run', 'answer'],
    lookup: ['ground', 'action', 'lookup', 'run', 'answer'],
    sql: ['ground', 'action', 'sql', 'guard', 'run', 'answer'],
    clarify: ['ground', 'action', 'ask'],
    reply: ['ground', 'action', 'answer']
  };
  // Share of the recorded reply time given to each step on screen. Only the total is recorded.
  var SHARE = { ground: 0.08, action: 0.34, lookup: 0.14, builder: 0.12, sql: 0.3, guard: 0.04, run: 0.1, ask: 0.1, answer: 0.14 };

  function pipeReset() {
    var pipe = $('pipe');
    pipe.innerHTML = '';
    STEPS.forEach(function (s) {
      var li = el('li', s[2], (hooks.labels && hooks.labels[s[0]]) || s[1]);
      li.dataset.step = s[0]; pipe.appendChild(li);
    });
  }
  function pipeOn(step) { var li = $('pipe').querySelector('[data-step="' + step + '"]'); if (li) { li.classList.add('on'); } }
  function pipeRoute(route) {
    Array.prototype.forEach.call($('pipe').children, function (li) {
      li.classList.remove('on'); li.classList.toggle('skip', route.indexOf(li.dataset.step) < 0);
    });
  }
  function routeOf(t) {
    if (t.action === 'clarify') { return 'clarify'; }
    if (t.action === 'reply') { return 'reply'; }
    return ROUTES[t.path] ? t.path : 'builder';
  }

  function hitsFor(t, tab) {
    var m = t.marks || {};
    if (tab === 'people') { return m.name || []; }
    if (tab === 'expenses') { return m.expense_category || []; }
    return m.title || [];
  }
  function underHood(t, stage) {
    var body = $('under-body');
    if (stage === 'ground') {
      body.innerHTML = '';
      body.appendChild(el('p', 'meta', 'Grounding: code matched words in the message to the data'));
      var ul = el('ul');
      (t.grounding.length ? t.grounding : ['nothing new to match; the earlier turn names the task']).slice(0, 5).forEach(function (g) { ul.appendChild(el('li', null, g)); });
      body.appendChild(ul);
    } else if (stage === 'action') {
      var txt = t.action === 'clarify' ? 'Decision: the name is ambiguous, so ask back instead of guessing'
        : t.path === 'sql' ? 'Decision: no fixed query fits, so write SQL'
        : t.path === 'lookup' ? 'Decision: this is about one record, so find it and read it'
        : 'Decision: query spec ' + JSON.stringify(t.spec || {});
      body.appendChild(el('p', 'meta', txt));
    } else if (stage === 'lookup') {
      var lk = t.lookup || {};
      body.appendChild(el('p', 'meta', 'Code listed ' + (lk.candidates || []).length + ' candidate records; the model picked: ' + (lk.used || []).join(', ')));
    } else if (stage === 'query') {
      body.appendChild(el('p', 'meta', t.path === 'sql' ? 'SQL written by the model; the guard allows one SELECT on this project only:' : 'SQL written by code from the spec:'));
      body.appendChild(el('pre', null, t.sql));
    } else if (stage === 'run') {
      body.appendChild(el('p', 'meta', t.rows.length + ' row' + (t.rows.length === 1 ? '' : 's') + ' read, checked, then turned into an answer'));
    } else if (stage === 'done') {
      body.appendChild(el('p', 'meta', 'Recorded reply time ' + t.s.toFixed(1) + ' s, ' + fmt(t.tok_in) + ' tokens in, ' + fmt(t.tok_out) + ' out, gpt-6-luna. Answer checked against the event data.'));
    }
  }

  function playTurn(t, wait, prevSession) {
    var chat = $('chat');
    if (prevSession && prevSession !== t.session) { chat.appendChild(el('div', 'pa-divider', 'new conversation')); }
    chat.appendChild(el('p', 'pa-who r', t.user));
    var q = el('div', 'pa-bubble pa-user');
    chat.appendChild(q);
    emit('question', { id: t.id, node: q });
    chat.scrollTop = chat.scrollHeight;
    var route = ROUTES[routeOf(t)], ms = t.s * 1000;
    pipeRoute(route);
    return typeInto(q, t.text, wait, 30).then(function () {
      var clock = el('p', 'pa-clock', '0.0 s');
      chat.appendChild(clock);
      // Reply time only runs while the replay runs; a hold from the recording mode stops it.
      var started = Date.now(), paused = 0, pausedAt = 0;
      function shown() { return Math.min(t.s, ((pausedAt || Date.now()) - started - paused) / 1000 * speed); }
      var timer = reduce ? null : setInterval(function () {
        clock.textContent = shown().toFixed(1) + ' s' + (pausedAt ? '  (paused)' : '');
      }, 100);
      function hold(step) {
        var h = hooks.onStep && hooks.onStep(t, step);
        if (!h) { return Promise.resolve(); }
        pausedAt = Date.now();
        return Promise.resolve(h).then(function () { paused += Date.now() - pausedAt; pausedAt = 0; });
      }
      var chain = Promise.resolve();
      route.forEach(function (step) {
        chain = chain.then(function () {
          pipeOn(step);
          emit('step', { id: t.id, step: step });
          if (step === 'ground') {
            underHood(t, 'ground');
            if (t.action === 'clarify') { showTab('people', hitsFor(t, 'people')); emit('sheet', { id: t.id, tab: 'people' }); }
          }
          if (step === 'action') { underHood(t, 'action'); }
          if (step === 'lookup') { underHood(t, 'lookup'); }
          if (step === 'builder' || step === 'sql') { underHood(t, 'query'); }
          if (step === 'run') {
            underHood(t, 'run');
            showTab(t.tab, hitsFor(t, t.tab));
            emit('sheet', { id: t.id, tab: t.tab });
            if (t.marks && t.marks.expense_category) {
              return hold('run').then(function () { return wait(ms * SHARE.run); }).then(function () {
                showTab('expenses', hitsFor(t, 'expenses'));
                emit('sheet', { id: t.id, tab: 'expenses' });
                return hold('run-expenses');
              }).then(function () { return wait(ms * SHARE.run); });
            }
          }
          return hold(step).then(function () { return wait(ms * (SHARE[step] || 0.1)); });
        });
      });
      return chain.then(function () {
        if (timer) { clearInterval(timer); }
        clock.textContent = t.s.toFixed(1) + ' s';
        chat.appendChild(el('p', 'pa-who', 'PlanAsk'));
        var a = el('div', 'pa-bubble pa-bot');
        a.innerHTML = t.answer; // static answers from data.js, built from saved runs
        chat.appendChild(a);
        chat.scrollTop = chat.scrollHeight;
        underHood(t, 'done');
        emit('answer', { id: t.id, node: a, s: t.s });
        return hold('done').then(function () { return wait(hooks.afterAnswerMs); });
      }, function (e) { if (timer) { clearInterval(timer); } throw e; });
    });
  }

  function playAsk(ids) {
    var wait = waiter('ask');
    $('chat').innerHTML = '';
    pipeReset();
    showTab('tasks', null);
    var chain = wait(300), prev = null;
    D.chat.filter(function (t) { return !ids || ids.indexOf(t.id) >= 0; }).forEach(function (t) {
      chain = chain.then(function () { var p = prev; prev = t.session; return playTurn(t, wait, p); });
    });
    return chain;
  }

  /* ---------- wiring ---------- */
  var ACTS = { brief: playBrief, plan: playPlan, ask: playAsk };
  var started = {};
  function run(act) { started[act] = true; return quiet(ACTS[act]()); }

  $('bridge-counts').textContent = P.tasks.length + ' tasks, ' + P.people.length + ' people, ' + P.budget.length +
    ' budget lines, ' + P.expenses.length + ' expenses and ' + P.milestones.length + ' milestones.';
  buildTabs();
  pipeReset();

  Array.prototype.forEach.call(document.querySelectorAll('.pa-replay'), function (b) {
    b.addEventListener('click', function () { run(b.dataset.act); });
  });
  $('pa-speed').addEventListener('click', function () {
    speed = speed === 1 ? 2 : 1;
    this.textContent = 'Speed: ' + speed + 'x';
    this.setAttribute('aria-pressed', speed === 2 ? 'true' : 'false');
  });
  $('pa-play').addEventListener('click', function () {
    var order = ['brief', 'plan', 'ask'], chain = Promise.resolve();
    order.forEach(function (a) {
      chain = chain.then(function () {
        var sec = $('run-' + a);
        sec.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
        return run(a);
      });
    });
  });

  window.PlanAskDemo = {
    playBrief: function () { return quiet(playBrief()); },
    playPlan: function () { return quiet(playPlan()); },
    playAsk: function (ids) { return quiet(playAsk(ids)); },
    setSpeed: function (s) { speed = s; },
    hooks: hooks,
    data: D
  };

  // Start each act the first time it is mostly on screen.
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var act = e.target.id.replace('run-', '');
        if (e.isIntersecting && !started[act] && ACTS[act]) { run(act); io.unobserve(e.target); }
      });
    }, { threshold: 0.35 });
    ['brief', 'plan', 'ask'].forEach(function (a) { io.observe($('run-' + a)); });
  } else {
    ['brief', 'plan', 'ask'].forEach(function (a) { run(a); });
  }
})();
