/* ---- Flip7 Scoreboard ---- */
var FLIP7_CURRENT = 'flip7_current';
var FLIP7_ARCHIVE_PREFIX = 'flip7_game_';
var FLIP7_MAX_ARCHIVES = 10;
var FLIP7_TARGET = 200;
var flip7State = null;

function flip7FreshState(names) {
  var players = names && names.length
    ? names.map(function (name) {
        return { name: name, scores: [null] };
      })
    : [
        { name: 'player 1', scores: [null] },
        { name: 'player 2', scores: [null] }
      ];
  return { players: players, updated: Date.now() };
}

function flip7DefaultState() {
  return flip7FreshState(null);
}

function flip7SanitizeScore(value) {
  var num = parseInt(value, 10);
  if (isNaN(num) || num < 0) return null;
  return Math.min(num, 9999);
}

function flip7NormalizeState(state) {
  var rounds = 0;
  state.players = state.players.map(function (player) {
    if (!player || typeof player !== 'object') return { scores: [] };
    if (!Array.isArray(player.scores)) player.scores = [];
    return player;
  });
  state.players.forEach(function (player) {
    if (player.scores.length > rounds) rounds = player.scores.length;
  });
  state.players.forEach(function (player, i) {
    if (typeof player.name !== 'string') player.name = 'player ' + (i + 1);
    for (var r = 0; r < rounds; r++) {
      if (typeof player.scores[r] === 'undefined') player.scores[r] = null;
      else player.scores[r] = flip7SanitizeScore(player.scores[r]);
    }
    player.scores.length = rounds;
  });
  return state;
}

function flip7SetCookie(name, value) {
  document.cookie = name + '=' + encodeURIComponent(JSON.stringify(value))
    + ';path=/;max-age=' + (365 * 24 * 60 * 60) + ';SameSite=Lax';
}

function flip7GetCookie(name) {
  var prefix = name + '=';
  var parts = document.cookie.split(';');
  for (var i = 0; i < parts.length; i++) {
    var part = parts[i].trim();
    if (part.indexOf(prefix) === 0) {
      try {
        return JSON.parse(decodeURIComponent(part.slice(prefix.length)));
      } catch (e) {
        return null;
      }
    }
  }
  return null;
}

function flip7DeleteCookie(name) {
  document.cookie = name + '=;path=/;max-age=0;SameSite=Lax';
}

function flip7LoadState() {
  var saved = flip7GetCookie(FLIP7_CURRENT);
  if (saved && Array.isArray(saved.players) && saved.players.length) {
    return flip7NormalizeState(saved);
  }
  return flip7DefaultState();
}

function flip7SaveCurrent() {
  flip7State.updated = Date.now();
  flip7SetCookie(FLIP7_CURRENT, flip7State);
}

function flip7EscapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function flip7RoundCount() {
  return flip7State.players.length ? flip7State.players[0].scores.length : 0;
}

function flip7Total(player) {
  var total = 0;
  player.scores.forEach(function (score) {
    if (score !== null && !isNaN(score)) total += score;
  });
  return total;
}

function flip7WinnerInfo(totals, players) {
  var max = 0;
  var winners = [];
  totals.forEach(function (total) {
    if (total > max) max = total;
  });
  if (max >= FLIP7_TARGET) {
    totals.forEach(function (total, i) {
      if (total === max) winners.push(players[i].name || 'player ' + (i + 1));
    });
  }
  return { max: max, winners: winners };
}

function flip7RenderResult(result) {
  var el = document.getElementById('flip7-result');
  if (!el) return;
  if (!result.winners.length) {
    el.hidden = true;
    el.textContent = '';
    return;
  }
  el.hidden = false;
  el.textContent = 'game over — winner: ' + result.winners.join(', ')
    + ' (' + result.max + ')';
}

function flip7PlayerTotalHtml(total) {
  var pct = Math.min(100, Math.max(0, (total / FLIP7_TARGET) * 100));
  return '<div class="flip7-player-total">'
    + '<div class="flip7-player-total-line">'
    + '<span class="flip7-total-value">' + total + '</span>'
    + '<span class="flip7-total-target">/' + FLIP7_TARGET + '</span>'
    + '</div>'
    + '<div class="flip7-progress' + (total >= FLIP7_TARGET ? ' flip7-progress-done' : '') + '"'
    + ' role="progressbar" aria-valuemin="0" aria-valuemax="' + FLIP7_TARGET
    + '" aria-valuenow="' + total + '">'
    + '<div class="flip7-progress-fill" style="width:' + pct + '%"></div>'
    + '</div></div>';
}

function flip7UpdateScrollHint() {
  var wrap = document.querySelector('.flip7-table-wrap');
  var hint = document.getElementById('flip7-scroll-hint');
  if (!wrap || !hint) return;
  hint.hidden = wrap.scrollWidth <= wrap.clientWidth + 1;
}

function flip7Render() {
  var headEl = document.getElementById('flip7-head');
  var bodyEl = document.getElementById('flip7-body');
  if (!headEl || !bodyEl) return;

  var rounds = flip7RoundCount();
  var headHtml = '<tr><th>player</th>';
  for (var r = 0; r < rounds; r++) {
    headHtml += '<th>r' + (r + 1)
      + '<button type="button" class="flip7-remove" data-action="remove-round" data-round="'
      + r + '" aria-label="remove round ' + (r + 1) + '">x</button></th>';
  }
  headHtml += '</tr>';
  headEl.innerHTML = headHtml;

  var totals = flip7State.players.map(flip7Total);
  var result = flip7WinnerInfo(totals, flip7State.players);
  var bodyHtml = '';

  flip7State.players.forEach(function (player, pi) {
    var name = flip7EscapeHtml(player.name);

    bodyHtml += '<tr>';
    bodyHtml += '<td class="flip7-name-cell">'
      + '<input type="text" class="flip7-name" data-player="'
      + pi + '" value="' + name + '" aria-label="player name">'
      + '<div class="flip7-player-meta">'
      + flip7PlayerTotalHtml(totals[pi])
      + '<button type="button" class="flip7-remove" data-action="remove-player" data-player="'
      + pi + '" aria-label="remove ' + name + '">x</button>'
      + '</div></td>';

    player.scores.forEach(function (score, ri) {
      bodyHtml += '<td class="flip7-score-cell" data-player="' + pi + '">'
        + '<input type="number" min="0" max="9999" step="1" class="flip7-score"'
        + ' inputmode="numeric" data-player="' + pi + '" data-round="' + ri + '" value="'
        + (score === null ? '' : score) + '" aria-label="points for '
        + name + ' in round ' + (ri + 1) + '"></td>';
    });

    bodyHtml += '</tr>';
  });

  bodyEl.innerHTML = bodyHtml;
  flip7RenderResult(result);
  flip7UpdateScrollHint();
}

function flip7RefreshTotals() {
  var totals = flip7State.players.map(flip7Total);
  var result = flip7WinnerInfo(totals, flip7State.players);

  document.querySelectorAll('#flip7-body .flip7-player-total').forEach(function (cell, i) {
    var total = typeof totals[i] === 'undefined' ? 0 : totals[i];
    var valueEl = cell.querySelector('.flip7-total-value');
    var bar = cell.querySelector('.flip7-progress');
    var fill = cell.querySelector('.flip7-progress-fill');

    if (valueEl) valueEl.textContent = total;
    if (bar) {
      bar.setAttribute('aria-valuenow', total);
      bar.classList.toggle('flip7-progress-done', total >= FLIP7_TARGET);
    }
    if (fill) fill.style.width = Math.min(100, (total / FLIP7_TARGET) * 100) + '%';
  });

  flip7RenderResult(result);
  flip7UpdateScrollHint();
}

function flip7HasScores(state) {
  return state.players.some(function (player) {
    return player.scores.some(function (score) { return score !== null; });
  });
}

function flip7ArchiveCurrent() {
  var snapshot = JSON.parse(JSON.stringify(flip7State));
  snapshot.saved = Date.now();
  var id = snapshot.saved + '-' + Math.random().toString(36).slice(2, 7);
  flip7SetCookie(FLIP7_ARCHIVE_PREFIX + id, snapshot);

  var archives = flip7GetArchives();
  if (archives.length > FLIP7_MAX_ARCHIVES) {
    archives.slice(FLIP7_MAX_ARCHIVES).forEach(function (game) {
      flip7DeleteCookie(FLIP7_ARCHIVE_PREFIX + game._id);
    });
  }
}

function flip7GetArchives() {
  var games = [];
  document.cookie.split(';').forEach(function (part) {
    var name = part.split('=')[0].trim();
    if (name.indexOf(FLIP7_ARCHIVE_PREFIX) !== 0) return;
    var game = flip7GetCookie(name);
    if (!game || !Array.isArray(game.players)) return;
    game._id = name.slice(FLIP7_ARCHIVE_PREFIX.length);
    games.push(game);
  });
  games.sort(function (a, b) {
    return (b.saved || b.updated || 0) - (a.saved || a.updated || 0);
  });
  return games;
}

function flip7FormatDate(timestamp) {
  var date = new Date(timestamp);
  return String(date.getDate()).padStart(2, '0') + '.'
    + String(date.getMonth() + 1).padStart(2, '0') + '.'
    + date.getFullYear();
}

function flip7RenderHistory() {
  var el = document.getElementById('flip7-history');
  if (!el) return;

  var games = flip7GetArchives();
  if (!games.length) {
    el.innerHTML = '<p class="flip7-history-empty">_ no saved games yet _</p>';
    return;
  }

  var html = '';
  games.forEach(function (game) {
    var state = flip7NormalizeState(game);
    var totals = state.players.map(flip7Total);
    var result = flip7WinnerInfo(totals, state.players);
    var winnerText = result.winners.length
      ? ' — winner: ' + flip7EscapeHtml(result.winners.join(', ')) + ' (' + result.max + ')'
      : '';
    var rounds = state.players.length ? state.players[0].scores.length : 0;
    var info = flip7FormatDate(game.saved || game.updated || Date.now())
      + ' — ' + state.players.length + ' players, ' + rounds + ' rounds' + winnerText;
    var id = flip7EscapeHtml(game._id);

    html += '<div class="flip7-history-item">'
      + '<span class="flip7-history-info">' + info + '</span>'
      + '<div class="flip7-history-actions">'
      + '<button type="button" class="calc-btn flip7-history-btn" data-action="load" data-id="' + id + '">load</button>'
      + '<button type="button" class="calc-btn flip7-history-btn" data-action="delete" data-id="' + id + '">delete</button>'
      + '</div>'
      + '</div>';
  });
  el.innerHTML = html;
}

function flip7LoadArchive(id) {
  var game = flip7GetArchives().filter(function (item) { return item._id === id; })[0];
  if (!game) return;

  if (flip7HasScores(flip7State)) flip7ArchiveCurrent();
  flip7State = flip7NormalizeState({
    players: JSON.parse(JSON.stringify(game.players)),
    updated: Date.now()
  });
  flip7SaveCurrent();
  flip7Render();
  flip7RenderHistory();
}

function flip7DeleteArchive(id) {
  if (!window.confirm('delete this saved game?')) return;
  flip7DeleteCookie(FLIP7_ARCHIVE_PREFIX + id);
  flip7RenderHistory();
}

var flip7WakeLock = null;

function flip7SetWakeStatus(text, active) {
  var el = document.getElementById('flip7-wake-status');
  if (!el) return;
  el.hidden = false;
  el.textContent = text;
  el.classList.toggle('flip7-wake-active', !!active);
}

function flip7RequestWakeLock() {
  if (!('wakeLock' in navigator) || !navigator.wakeLock.request) {
    flip7SetWakeStatus('wake lock unavailable', false);
    return;
  }
  navigator.wakeLock.request('screen').then(function (lock) {
    flip7WakeLock = lock;
    flip7SetWakeStatus('display stays on', true);
  }).catch(function () {
    flip7SetWakeStatus('wake lock unavailable', false);
  });
}

function flip7ReleaseWakeLock() {
  if (!flip7WakeLock) return;
  var lock = flip7WakeLock;
  flip7WakeLock = null;
  lock.release().catch(function () {});
}

function setupFlip7() {
  flip7State = flip7LoadState();
  flip7Render();
  flip7RenderHistory();
  flip7RequestWakeLock();

  document.getElementById('flip7-add-player').addEventListener('click', function () {
    var rounds = flip7RoundCount();
    flip7State.players.push({
      name: 'player ' + (flip7State.players.length + 1),
      scores: new Array(rounds).fill(null)
    });
    flip7SaveCurrent();
    flip7Render();
  });

  document.getElementById('flip7-add-round').addEventListener('click', function () {
    flip7State.players.forEach(function (player) {
      player.scores.push(null);
    });
    flip7SaveCurrent();
    flip7Render();
    var wrap = document.querySelector('.flip7-table-wrap');
    if (wrap) wrap.scrollLeft = wrap.scrollWidth;
  });

  document.getElementById('flip7-new-game').addEventListener('click', function () {
    var names = flip7State.players.map(function (player) { return player.name; });
    if (flip7HasScores(flip7State)) flip7ArchiveCurrent();
    flip7State = flip7FreshState(names);
    flip7SaveCurrent();
    flip7Render();
    flip7RenderHistory();
  });

  var table = document.getElementById('flip7-table');
  table.addEventListener('focusin', function (e) {
    if (e.target.classList.contains('flip7-score')) e.target.select();
  });

  table.addEventListener('input', function (e) {
    var el = e.target;
    var pi = parseInt(el.dataset.player, 10);

    if (el.classList.contains('flip7-name')) {
      if (!flip7State.players[pi]) return;
      flip7State.players[pi].name = el.value;
      flip7SaveCurrent();
      flip7RefreshTotals();
    } else if (el.classList.contains('flip7-score')) {
      var ri = parseInt(el.dataset.round, 10);
      if (!flip7State.players[pi] || ri >= flip7State.players[pi].scores.length) return;
      var raw = el.value.trim();
      var score = raw === '' ? null : flip7SanitizeScore(raw);
      flip7State.players[pi].scores[ri] = score;
      el.value = score === null ? '' : score;
      flip7SaveCurrent();
      flip7RefreshTotals();
    }
  });

  table.addEventListener('click', function (e) {
    var btn = e.target.closest('.flip7-remove');
    if (!btn) return;

    if (btn.dataset.action === 'remove-player') {
      if (flip7State.players.length <= 1) return;
      var playerIndex = parseInt(btn.dataset.player, 10);
      var player = flip7State.players[playerIndex];
      var playerLabel = player && player.name ? player.name : 'player ' + (playerIndex + 1);
      if (!window.confirm('delete player "' + playerLabel + '"? all points for this player will be removed.')) return;
      flip7State.players.splice(playerIndex, 1);
    } else if (btn.dataset.action === 'remove-round') {
      if (flip7RoundCount() <= 1) return;
      var round = parseInt(btn.dataset.round, 10);
      if (!window.confirm('delete round ' + (round + 1) + '? all scores in this round will be removed.')) return;
      flip7State.players.forEach(function (player) {
        player.scores.splice(round, 1);
      });
    }
    flip7SaveCurrent();
    flip7Render();
  });

  document.getElementById('flip7-history').addEventListener('click', function (e) {
    var btn = e.target.closest('button[data-action]');
    if (!btn) return;
    if (btn.dataset.action === 'load') flip7LoadArchive(btn.dataset.id);
    else if (btn.dataset.action === 'delete') flip7DeleteArchive(btn.dataset.id);
  });

  var toggle = document.getElementById('theme-toggle');
  if (toggle) {
    toggle.addEventListener('click', function () {
      var current = document.documentElement.getAttribute('data-theme');
      var next = current === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem('theme', next);
    });
  }

  window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', function (e) {
    if (!localStorage.getItem('theme')) {
      document.documentElement.setAttribute('data-theme', e.matches ? 'light' : 'dark');
    }
  });

  window.addEventListener('resize', flip7UpdateScrollHint);

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') flip7RequestWakeLock();
  });
  window.addEventListener('pagehide', flip7ReleaseWakeLock);

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then(function (registration) {
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') {
          registration.update().catch(function () {});
        }
      });
    }).catch(function () {});
  }
}

document.addEventListener('DOMContentLoaded', setupFlip7);
