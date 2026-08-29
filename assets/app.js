/* Moins — suivi de consommation de cigarettes.
   Tout est local : aucune donnée ne quitte l'appareil. */
(function () {
  'use strict';

  var STORAGE_KEY = 'moins.v1';
  var RING_CIRCUMFERENCE = 2 * Math.PI * 52; // rayon 52 dans le viewBox du SVG
  var MAX_CIG_ICONS = 40;

  /* ============================================================
     Données
     ============================================================ */

  function defaultState() {
    return {
      version: 1,
      settings: {
        baseline: 15,          // conso quotidienne de départ
        reductionPerWeek: 1,   // cigarettes retirées à l'objectif chaque semaine
        startDate: today(),    // début du plan
        pricePerPack: 12.5,
        cigsPerPack: 20
      },
      days: {},                // "AAAA-MM-JJ" -> [timestamps ms]
      configured: false
    };
  }

  var state = load();

  function load() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      var parsed = JSON.parse(raw);
      var base = defaultState();
      return {
        version: 1,
        settings: Object.assign(base.settings, parsed.settings || {}),
        days: parsed.days || {},
        configured: !!parsed.configured
      };
    } catch (e) {
      return defaultState();
    }
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      toast('Impossible d\'enregistrer (stockage plein ?)');
    }
  }

  /* ============================================================
     Dates
     ============================================================ */

  function dayKey(date) {
    var d = date || new Date();
    return d.getFullYear() + '-' +
      String(d.getMonth() + 1).padStart(2, '0') + '-' +
      String(d.getDate()).padStart(2, '0');
  }

  function today() { return dayKey(new Date()); }

  function parseKey(key) {
    var p = key.split('-');
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }

  function addDays(date, n) {
    var d = new Date(date.getTime());
    d.setDate(d.getDate() + n);
    return d;
  }

  function daysBetween(fromKey, toKey) {
    var a = parseKey(fromKey), b = parseKey(toKey);
    return Math.round((b - a) / 86400000);
  }

  /* ============================================================
     Plan & calculs
     ============================================================ */

  // Objectif d'un jour : la conso de départ moins la réduction hebdomadaire
  // accumulée depuis le début du plan, plancher à 0.
  function goalFor(key) {
    var s = state.settings;
    var elapsed = daysBetween(s.startDate, key);
    if (elapsed < 0) elapsed = 0;
    var weeks = Math.floor(elapsed / 7);
    var goal = s.baseline - weeks * s.reductionPerWeek;
    return Math.max(0, Math.round(goal));
  }

  function countFor(key) {
    var list = state.days[key];
    return list ? list.length : 0;
  }

  function pricePerCig() {
    var s = state.settings;
    if (!s.cigsPerPack) return 0;
    return s.pricePerPack / s.cigsPerPack;
  }

  function recordedKeys() {
    return Object.keys(state.days).sort();
  }

  // Tous les jours du plan effectivement suivis : du premier jour enregistré
  // (ou du début du plan) jusqu'à aujourd'hui.
  function trackedKeys() {
    var keys = recordedKeys();
    var first = keys.length ? keys[0] : today();
    if (daysBetween(state.settings.startDate, first) > 0) first = state.settings.startDate;
    var out = [];
    var cursor = parseKey(first);
    var end = parseKey(today());
    while (cursor <= end) {
      out.push(dayKey(cursor));
      cursor = addDays(cursor, 1);
      if (out.length > 3650) break;
    }
    return out;
  }

  function totals() {
    var keys = trackedKeys();
    var smoked = 0, avoided = 0;
    var baseline = state.settings.baseline;
    keys.forEach(function (k) {
      var c = countFor(k);
      smoked += c;
      avoided += Math.max(0, baseline - c);
    });
    return {
      days: keys.length,
      smoked: smoked,
      avoided: avoided,
      saved: avoided * pricePerCig(),
      zeroDays: keys.filter(function (k) { return countFor(k) === 0; }).length,
      bestStreak: bestStreak(keys)
    };
  }

  function average(nbDays) {
    var sum = 0, n = 0;
    var cursor = parseKey(today());
    for (var i = 0; i < nbDays; i++) {
      var k = dayKey(cursor);
      sum += countFor(k);
      n++;
      cursor = addDays(cursor, -1);
    }
    return n ? sum / n : 0;
  }

  // Série en cours : jours consécutifs terminés dans l'objectif, en remontant
  // depuis aujourd'hui. Aujourd'hui ne casse la série que si l'objectif est
  // déjà dépassé (la journée n'est pas finie).
  function currentStreak() {
    var streak = 0;
    var cursor = parseKey(today());
    var k = dayKey(cursor);
    if (countFor(k) <= goalFor(k)) streak++;
    cursor = addDays(cursor, -1);
    var startKey = state.settings.startDate;
    while (daysBetween(startKey, dayKey(cursor)) >= 0) {
      k = dayKey(cursor);
      if (countFor(k) <= goalFor(k)) streak++;
      else break;
      cursor = addDays(cursor, -1);
    }
    return streak;
  }

  function bestStreak(keys) {
    var best = 0, run = 0;
    keys.forEach(function (k) {
      if (countFor(k) <= goalFor(k)) { run++; if (run > best) best = run; }
      else run = 0;
    });
    return best;
  }

  /* ============================================================
     Actions
     ============================================================ */

  function addCigarette() {
    var k = today();
    if (!state.days[k]) state.days[k] = [];
    state.days[k].push(Date.now());
    save();
    render();

    var count = countFor(k), goal = goalFor(k);
    var left = goal - count;
    if (left > 0) toast('Notée. ' + left + ' restante' + (left > 1 ? 's' : '') + ' avant l\'objectif.');
    else if (left === 0) toast('Dernière de la journée : tiens bon 💪');
    else if (left === -1) toast('Objectif dépassé — demain est un nouveau jour.');
    else toast(-left + ' au-dessus de l\'objectif. On repart demain.');

    if (navigator.vibrate) navigator.vibrate(12);
  }

  function undoLast() {
    var k = today();
    if (!state.days[k] || !state.days[k].length) return;
    state.days[k].pop();
    if (!state.days[k].length) delete state.days[k];
    save();
    render();
    toast('Annulée.');
  }

  /* ============================================================
     Rendu
     ============================================================ */

  var el = {};
  ['streak', 'streak-value', 'ring-value', 'today-count', 'today-goal', 'coach', 'cigs',
    'btn-smoke', 'btn-undo', 'since-value', 'stat-saved', 'stat-avoided', 'stat-avg',
    'setup-hint', 'chart', 'totals', 'badges', 'toast', 'plan-preview',
    'set-baseline', 'set-reduction', 'set-start', 'set-price', 'set-percpack',
    'btn-export', 'btn-import', 'btn-reset', 'file-import'
  ].forEach(function (id) { el[id] = document.getElementById(id); });

  function render() {
    renderToday();
    renderStats();
    renderChart();
    renderTotals();
    renderBadges();
    el['setup-hint'].hidden = state.configured;
  }

  function renderToday() {
    var k = today();
    var count = countFor(k);
    var goal = goalFor(k);
    var over = count > goal;

    el['today-count'].textContent = count;
    el['today-goal'].textContent = goal;
    document.body.classList.toggle('is-over', over);

    var ratio = goal > 0 ? Math.min(1, count / goal) : (count > 0 ? 1 : 0);
    el['ring-value'].style.strokeDasharray = RING_CIRCUMFERENCE;
    el['ring-value'].style.strokeDashoffset = RING_CIRCUMFERENCE * (1 - ratio);

    el['coach'].textContent = coachMessage(count, goal);
    el['btn-undo'].disabled = count === 0;

    // Cigarettes fumées + « emplacements » restants
    var html = '';
    var shown = Math.min(count, MAX_CIG_ICONS);
    for (var i = 0; i < shown; i++) {
      var cls = 'cig' + (i >= goal ? ' is-over' : '') + (i === shown - 1 ? ' is-lit' : '');
      html += '<i class="' + cls + '"></i>';
    }
    var left = Math.max(0, goal - count);
    for (var j = 0; j < Math.min(left, MAX_CIG_ICONS); j++) html += '<i class="cig is-left"></i>';
    if (count > MAX_CIG_ICONS) html += '<i class="cig is-over"></i>';
    el['cigs'].innerHTML = html;

    var streak = currentStreak();
    el['streak-value'].textContent = streak;
    el['streak'].classList.toggle('is-cold', streak === 0);

    renderSince();
  }

  function coachMessage(count, goal) {
    if (goal === 0 && count === 0) return 'Objectif zéro aujourd\'hui. Tu y es. 🎉';
    if (goal === 0) return 'Objectif zéro : chaque cigarette non fumée compte quand même.';
    if (count === 0) return 'Aucune aujourd\'hui. Le meilleur moment pour repousser la première.';
    if (count < goal) return 'Il te reste ' + (goal - count) + ' cigarette' + (goal - count > 1 ? 's' : '') + ' avant l\'objectif.';
    if (count === goal) return 'Pile sur l\'objectif. Tiens jusqu\'à demain. 💪';
    return (count - goal) + ' au-dessus de l\'objectif. Sans culpabiliser : la prochaine peut attendre.';
  }

  function renderSince() {
    var list = state.days[today()];
    var last = list && list.length ? list[list.length - 1] : null;

    // Rien aujourd'hui : on remonte au dernier jour enregistré.
    if (!last) {
      var keys = recordedKeys();
      for (var i = keys.length - 1; i >= 0; i--) {
        var l = state.days[keys[i]];
        if (l && l.length) { last = l[l.length - 1]; break; }
      }
    }
    if (!last) { el['since-value'].textContent = 'aucune enregistrée'; return; }

    var diff = Math.max(0, Date.now() - last);
    var mins = Math.floor(diff / 60000);
    var hours = Math.floor(mins / 60);
    var days = Math.floor(hours / 24);

    if (days >= 1) el['since-value'].textContent = 'il y a ' + days + ' j ' + (hours % 24) + ' h';
    else if (hours >= 1) el['since-value'].textContent = 'il y a ' + hours + ' h ' + String(mins % 60).padStart(2, '0');
    else el['since-value'].textContent = 'il y a ' + mins + ' min';
  }

  function renderStats() {
    var t = totals();
    el['stat-saved'].textContent = formatMoney(t.saved);
    el['stat-avoided'].textContent = t.avoided;
    el['stat-avg'].textContent = average(7).toFixed(1).replace('.', ',');
  }

  function formatMoney(v) {
    return (v >= 100 ? Math.round(v) : Math.round(v * 10) / 10).toString().replace('.', ',') + ' €';
  }

  function renderChart() {
    var W = 340, H = 160, padBottom = 22, padTop = 16;
    var n = 14;
    var keys = [];
    var cursor = addDays(parseKey(today()), -(n - 1));
    for (var i = 0; i < n; i++) { keys.push(dayKey(cursor)); cursor = addDays(cursor, 1); }

    var counts = keys.map(countFor);
    var goals = keys.map(goalFor);
    var max = Math.max.apply(null, counts.concat(goals, [1]));
    var plotH = H - padBottom - padTop;
    var slot = W / n;
    var barW = slot * 0.56;

    function y(v) { return padTop + plotH * (1 - v / max); }

    var svg = '';
    keys.forEach(function (k, i) {
      var x = i * slot + (slot - barW) / 2;
      var c = counts[i], g = goals[i];
      var h = plotH * (c / max);
      svg += '<rect class="bar-bg" x="' + x.toFixed(1) + '" y="' + padTop + '" width="' + barW.toFixed(1) +
        '" height="' + plotH + '" rx="3" opacity="0.35"></rect>';
      if (c > 0) {
        svg += '<rect class="bar' + (c > g ? ' is-over' : '') + '" x="' + x.toFixed(1) + '" y="' + y(c).toFixed(1) +
          '" width="' + barW.toFixed(1) + '" height="' + Math.max(2, h).toFixed(1) + '" rx="3"></rect>';
        svg += '<text class="bar-label" x="' + (x + barW / 2).toFixed(1) + '" y="' + (y(c) - 4).toFixed(1) +
          '" text-anchor="middle">' + c + '</text>';
      }
      var d = parseKey(k);
      svg += '<text class="axis-label" x="' + (x + barW / 2).toFixed(1) + '" y="' + (H - 8) +
        '" text-anchor="middle">' + d.getDate() + '/' + (d.getMonth() + 1) + '</text>';
    });

    // Ligne d'objectif en escalier
    var path = '';
    goals.forEach(function (g, i) {
      var x0 = i * slot, x1 = (i + 1) * slot;
      path += (i === 0 ? 'M' : 'L') + x0.toFixed(1) + ' ' + y(g).toFixed(1) +
        ' L' + x1.toFixed(1) + ' ' + y(g).toFixed(1) + ' ';
    });
    svg += '<path class="goal-line" d="' + path + '"></path>';

    el['chart'].innerHTML = svg;
  }

  function renderTotals() {
    var t = totals();
    var rows = [
      ['Jours suivis', t.days],
      ['Cigarettes fumées', t.smoked],
      ['Cigarettes évitées', t.avoided + ' (vs ' + state.settings.baseline + '/jour)'],
      ['Argent économisé', formatMoney(t.saved)],
      ['Journées sans fumer', t.zeroDays],
      ['Meilleure série', t.bestStreak + ' jour' + (t.bestStreak > 1 ? 's' : '')],
      ['Objectif du jour', goalFor(today()) + ' cig.']
    ];
    el['totals'].innerHTML = rows.map(function (r) {
      return '<div class="total-row"><span>' + r[0] + '</span><strong>' + r[1] + '</strong></div>';
    }).join('');
  }

  var BADGES = [
    { icon: '🌱', name: 'Premier jour suivi', test: function (t) { return t.days >= 1; } },
    { icon: '🎯', name: 'Journée dans l\'objectif', test: function (t) { return t.bestStreak >= 1; } },
    { icon: '🔥', name: '3 jours d\'affilée', test: function (t) { return t.bestStreak >= 3; } },
    { icon: '🏅', name: '7 jours d\'affilée', test: function (t) { return t.bestStreak >= 7; } },
    { icon: '💎', name: '30 jours d\'affilée', test: function (t) { return t.bestStreak >= 30; } },
    { icon: '🚭', name: 'Une journée à zéro', test: function (t) { return t.zeroDays >= 1; } },
    { icon: '🕊️', name: '7 journées à zéro', test: function (t) { return t.zeroDays >= 7; } },
    { icon: '💰', name: '50 € économisés', test: function (t) { return t.saved >= 50; } },
    { icon: '🏦', name: '200 € économisés', test: function (t) { return t.saved >= 200; } },
    { icon: '🍃', name: '100 cig. évitées', test: function (t) { return t.avoided >= 100; } },
    { icon: '🌳', name: '500 cig. évitées', test: function (t) { return t.avoided >= 500; } },
    { icon: '👑', name: '1000 cig. évitées', test: function (t) { return t.avoided >= 1000; } }
  ];

  function renderBadges() {
    var t = totals();
    el['badges'].innerHTML = BADGES.map(function (b) {
      var on = b.test(t);
      return '<div class="badge' + (on ? ' is-unlocked' : '') + '">' +
        '<div class="badge-icon">' + b.icon + '</div>' +
        '<div class="badge-name">' + b.name + '</div></div>';
    }).join('');
  }

  /* ============================================================
     Réglages
     ============================================================ */

  function fillSettings() {
    var s = state.settings;
    el['set-baseline'].value = s.baseline;
    el['set-reduction'].value = s.reductionPerWeek;
    el['set-start'].value = s.startDate;
    el['set-price'].value = s.pricePerPack;
    el['set-percpack'].value = s.cigsPerPack;
    renderPlanPreview();
  }

  function renderPlanPreview() {
    var s = state.settings;
    if (!s.reductionPerWeek) {
      el['plan-preview'].textContent = 'Objectif constant à ' + s.baseline + ' cig./jour (pas de réduction programmée).';
      return;
    }
    var weeks = Math.ceil(s.baseline / s.reductionPerWeek);
    var end = addDays(parseKey(s.startDate), weeks * 7);
    el['plan-preview'].textContent = 'À ce rythme : objectif zéro en ' + weeks + ' semaines, soit le ' +
      end.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) + '.';
  }

  function bindSetting(id, key, parse, min, max) {
    el[id].addEventListener('change', function () {
      var v = parse(el[id].value);
      if (isNaN(v)) { fillSettings(); return; }
      if (min !== undefined) v = Math.max(min, v);
      if (max !== undefined) v = Math.min(max, v);
      state.settings[key] = v;
      state.configured = true;
      save();
      fillSettings();
      render();
    });
  }

  bindSetting('set-baseline', 'baseline', function (v) { return parseInt(v, 10); }, 1, 80);
  bindSetting('set-reduction', 'reductionPerWeek', parseFloat, 0, 20);
  bindSetting('set-price', 'pricePerPack', parseFloat, 0, 100);
  bindSetting('set-percpack', 'cigsPerPack', function (v) { return parseInt(v, 10); }, 1, 50);

  el['set-start'].addEventListener('change', function () {
    if (!el['set-start'].value) { fillSettings(); return; }
    state.settings.startDate = el['set-start'].value;
    state.configured = true;
    save();
    fillSettings();
    render();
  });

  /* ============================================================
     Export / import / reset
     ============================================================ */

  el['btn-export'].addEventListener('click', function () {
    var blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'moins-' + today() + '.json';
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  });

  el['btn-import'].addEventListener('click', function () { el['file-import'].click(); });

  el['file-import'].addEventListener('change', function () {
    var file = el['file-import'].files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(reader.result);
        if (!data || typeof data !== 'object' || !data.days) throw new Error('format');
        state = {
          version: 1,
          settings: Object.assign(defaultState().settings, data.settings || {}),
          days: data.days,
          configured: true
        };
        save();
        fillSettings();
        render();
        toast('Données importées.');
      } catch (e) {
        toast('Fichier illisible.');
      }
      el['file-import'].value = '';
    };
    reader.readAsText(file);
  });

  el['btn-reset'].addEventListener('click', function () {
    if (!confirm('Effacer tout l\'historique et les réglages ? Cette action est définitive.')) return;
    state = defaultState();
    save();
    fillSettings();
    render();
    toast('Tout a été effacé.');
  });

  /* ============================================================
     Navigation, toast, boucle
     ============================================================ */

  function goto(page) {
    document.querySelectorAll('.page').forEach(function (p) {
      p.classList.toggle('is-active', p.id === 'page-' + page);
    });
    document.querySelectorAll('.tab').forEach(function (t) {
      t.classList.toggle('is-active', t.dataset.page === page);
    });
    window.scrollTo(0, 0);
  }

  document.querySelectorAll('.tab').forEach(function (t) {
    t.addEventListener('click', function () { goto(t.dataset.page); });
  });

  document.querySelectorAll('[data-goto]').forEach(function (b) {
    b.addEventListener('click', function () { goto(b.dataset.goto); });
  });

  var toastTimer;
  function toast(msg) {
    el['toast'].textContent = msg;
    el['toast'].classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el['toast'].classList.remove('is-visible'); }, 2400);
  }

  el['btn-smoke'].addEventListener('click', addCigarette);
  el['btn-undo'].addEventListener('click', undoLast);

  // Le compteur « depuis la dernière » avance, et la page bascule toute seule
  // quand on passe minuit.
  var renderedDay = today();
  setInterval(function () {
    if (today() !== renderedDay) { renderedDay = today(); render(); }
    else renderSince();
  }, 30000);

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) {
      if (today() !== renderedDay) renderedDay = today();
      render();
    }
  });

  fillSettings();
  render();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () { /* hors-ligne non critique */ });
    });
  }
})();
