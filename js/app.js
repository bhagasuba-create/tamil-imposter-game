/**
 * Main application logic for IMPOSTER — Tamil Edition.
 * Handles Page 1 (Setup), Page 2 (Pass the Phone), Page 3 (Reveal),
 * and Page 4 (Next Round Setup == Page 1 with Start / New Game).
 */
(function (global) {
  'use strict';

  var MIN_PLAYERS = 3;
  var MAX_PLAYERS = 20;
  var DEFAULT_PLAYERS = 7;
  var DEFAULT_IMPOSTERS = 2;

  var data = global.TamilImposterData;
  var audio = global.TamilImposterAudio;

  // Game State
  var state = {
    currentPage: 1, // 1 | 2 | 3 | 4
    playerCount: DEFAULT_PLAYERS,
    imposterCount: DEFAULT_IMPOSTERS,
    playerNames: Array(MAX_PLAYERS).fill(''),
    selectedCategories: new Set(data.CATEGORY_NAMES),
    usedPairs: {},

    // Active round state
    round: null, // { players, imposterIndices, crewWord, imposterWord, category }
    passIndex: 0,
    isWordVisible: false,

    // Discussion timer
    timerSeconds: 0,
    timerRunning: false,
    timerInterval: null
  };

  // DOM References
  var dom = {
    stepPills: document.querySelectorAll('.step-pill'),
    btnSound: document.getElementById('btn-sound'),
    iconSoundOn: document.getElementById('icon-sound-on'),
    iconSoundOff: document.getElementById('icon-sound-off'),

    // Pages
    pageSetup: document.getElementById('page-setup'),
    pagePass: document.getElementById('page-pass'),
    pageReveal: document.getElementById('page-reveal'),

    // Setup (Page 1 & Page 4)
    setupBadge: document.getElementById('setup-badge'),
    setupHeading: document.getElementById('setup-heading'),
    setupSubtitle: document.getElementById('setup-subtitle'),
    playersCountDisplay: document.getElementById('players-count-display'),
    impostersCountDisplay: document.getElementById('imposters-count-display'),
    imposterHint: document.getElementById('imposter-hint'),
    btnPlayersDec: document.getElementById('btn-players-dec'),
    btnPlayersInc: document.getElementById('btn-players-inc'),
    btnImpostersDec: document.getElementById('btn-imposters-dec'),
    btnImpostersInc: document.getElementById('btn-imposters-inc'),
    playersGrid: document.getElementById('players-grid'),
    btnClearNames: document.getElementById('btn-clear-names'),
    categoriesGrid: document.getElementById('categories-grid'),
    categorySelectedCount: document.getElementById('category-selected-count'),
    categoryError: document.getElementById('category-error'),
    btnStartGame: document.getElementById('btn-start-game'),
    btnNewGame: document.getElementById('btn-new-game'),

    // Pass Phone (Page 2)
    passProgressText: document.getElementById('pass-progress-text'),
    passProgressFill: document.getElementById('pass-progress-fill'),
    passShieldCard: document.getElementById('pass-shield-card'),
    passWordCard: document.getElementById('pass-word-card'),
    passPlayerName: document.getElementById('pass-player-name'),
    revealedPlayerName: document.getElementById('revealed-player-name'),
    secretWordText: document.getElementById('secret-word-text'),
    btnRevealWord: document.getElementById('btn-reveal-word'),
    btnNextPlayer: document.getElementById('btn-next-player'),
    nextPlayerBtnLabel: document.getElementById('next-player-btn-label'),
    btnAbortToSetup: document.getElementById('btn-abort-to-setup'),

    // Reveal (Page 3)
    revealHeading: document.getElementById('reveal-heading'),
    revealSubtitle: document.getElementById('reveal-subtitle'),
    revealDiscussionPhase: document.getElementById('reveal-discussion-phase'),
    revealResultsPhase: document.getElementById('reveal-results-phase'),
    discussionTimer: document.getElementById('discussion-timer'),
    btnTimerToggle: document.getElementById('btn-timer-toggle'),
    btnTimerReset: document.getElementById('btn-timer-reset'),
    suspectGrid: document.getElementById('suspect-grid'),
    btnRevealImposters: document.getElementById('btn-reveal-imposters'),
    revealedCategoryName: document.getElementById('revealed-category-name'),
    revealedCrewWord: document.getElementById('revealed-crew-word'),
    revealedImposterWord: document.getElementById('revealed-imposter-word'),
    revealedImposterCount: document.getElementById('revealed-imposter-count'),
    revealedCrewCount: document.getElementById('revealed-crew-count'),
    revealedImpostersList: document.getElementById('revealed-imposters-list'),
    revealedCrewList: document.getElementById('revealed-crew-list'),
    btnGoPage4: document.getElementById('btn-go-page4')
  };

  /* ------------------------------------------------------
   * Utilities
   * ------------------------------------------------------ */
  function shuffleArray(arr) {
    var copy = arr.slice();
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function formatTime(totalSeconds) {
    var mins = Math.floor(totalSeconds / 60);
    var secs = totalSeconds % 60;
    return String(mins).padStart(2, '0') + ':' + String(secs).padStart(2, '0');
  }

  /* ------------------------------------------------------
   * Navigation & Step Pills
   * ------------------------------------------------------ */
  function showPage(pageNum) {
    state.currentPage = pageNum;

    dom.pageSetup.classList.remove('active');
    dom.pagePass.classList.remove('active');
    dom.pageReveal.classList.remove('active');

    if (pageNum === 1 || pageNum === 4) {
      dom.pageSetup.classList.add('active');
      renderSetupMode(pageNum === 4);
    } else if (pageNum === 2) {
      dom.pagePass.classList.add('active');
    } else if (pageNum === 3) {
      dom.pageReveal.classList.add('active');
    }

    dom.stepPills.forEach(function (pill) {
      var step = Number(pill.getAttribute('data-step'));
      pill.classList.remove('active', 'completed');
      if (step === pageNum) {
        pill.classList.add('active');
      } else if (step < pageNum) {
        pill.classList.add('completed');
      }
    });

    global.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ------------------------------------------------------
   * Page 1 & Page 4: Setup Rendering & Handlers
   * ------------------------------------------------------ */
  function renderSetupMode(isPage4) {
    var startLabel = dom.btnStartGame.querySelector('span');
    if (isPage4) {
      dom.setupBadge.textContent = 'PAGE 4 · NEXT ROUND';
      dom.setupHeading.textContent = 'Ready for Another Round?';
      dom.setupSubtitle.textContent =
        'Your players and imposter count are saved. Click Start for a new word, or New Game to clear all players.';
      dom.btnNewGame.classList.remove('hidden');
      startLabel.textContent = 'Start';
    } else {
      dom.setupBadge.textContent = 'PAGE 1 · GAME SETUP';
      dom.setupHeading.textContent = 'Set Up Your Squad';
      dom.setupSubtitle.textContent =
        'Pick players, imposters, and categories. Every player gets a word — imposters get a closely related word without knowing!';
      dom.btnNewGame.classList.add('hidden');
      startLabel.textContent = 'Start Game';
    }
  }

  function renderCounters() {
    dom.playersCountDisplay.textContent = state.playerCount;
    dom.impostersCountDisplay.textContent = state.imposterCount;

    var crewCount = state.playerCount - state.imposterCount;
    var impLabel = state.imposterCount === 1 ? 'imposter' : 'imposters';
    dom.imposterHint.textContent = crewCount + ' crew · ' + state.imposterCount + ' ' + impLabel;

    dom.btnPlayersDec.disabled = state.playerCount <= MIN_PLAYERS;
    dom.btnPlayersInc.disabled = state.playerCount >= MAX_PLAYERS;
    dom.btnImpostersDec.disabled = state.imposterCount <= 1;
    dom.btnImpostersInc.disabled = state.imposterCount >= state.playerCount - 1;
  }

  function renderPlayerInputs() {
    dom.playersGrid.innerHTML = '';
    for (var i = 0; i < state.playerCount; i++) {
      (function (idx) {
        var wrap = document.createElement('div');
        wrap.className = 'player-input-wrap';

        var badge = document.createElement('span');
        badge.className = 'player-num';
        badge.textContent = String(idx + 1).padStart(2, '0');

        var input = document.createElement('input');
        input.type = 'text';
        input.className = 'player-name-input';
        input.maxLength = 24;
        input.placeholder = 'Player ' + (idx + 1);
        input.value = state.playerNames[idx] || '';
        input.setAttribute('aria-label', 'Player ' + (idx + 1) + ' name');

        input.addEventListener('input', function (e) {
          state.playerNames[idx] = e.target.value;
        });

        input.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') {
            e.preventDefault();
            var nextInput = dom.playersGrid.querySelectorAll('.player-name-input')[idx + 1];
            if (nextInput) {
              nextInput.focus();
            } else {
              input.blur();
            }
          }
        });

        wrap.appendChild(badge);
        wrap.appendChild(input);
        dom.playersGrid.appendChild(wrap);
      })(i);
    }
  }

  function renderCategoryChips() {
    var allSelected = state.selectedCategories.size === data.CATEGORY_NAMES.length;
    var chips = dom.categoriesGrid.querySelectorAll('.category-chip');

    chips.forEach(function (chip) {
      var cat = chip.getAttribute('data-category');
      if (cat === 'MIX') {
        chip.classList.toggle('active', allSelected);
      } else {
        chip.classList.toggle('active', state.selectedCategories.has(cat));
      }
    });

    if (allSelected) {
      dom.categorySelectedCount.textContent = 'All Selected';
    } else if (state.selectedCategories.size === 0) {
      dom.categorySelectedCount.textContent = 'None Selected';
    } else {
      dom.categorySelectedCount.textContent = state.selectedCategories.size + ' Selected';
    }

    if (state.selectedCategories.size > 0) {
      dom.categoryError.classList.add('hidden');
    }
  }

  function setPlayerCount(nextCount) {
    var clamped = Math.max(MIN_PLAYERS, Math.min(MAX_PLAYERS, nextCount));
    if (clamped === state.playerCount) return;

    state.playerCount = clamped;
    if (state.imposterCount >= state.playerCount) {
      state.imposterCount = Math.max(1, state.playerCount - 1);
    }

    audio.playTap();
    renderCounters();
    renderPlayerInputs();
  }

  function setImposterCount(nextCount) {
    var maxAllowed = Math.max(1, state.playerCount - 1);
    var clamped = Math.max(1, Math.min(maxAllowed, nextCount));
    if (clamped === state.imposterCount) return;

    state.imposterCount = clamped;
    audio.playTap();
    renderCounters();
  }

  function handleCategoryClick(category) {
    audio.playTap();
    if (category === 'MIX') {
      data.CATEGORY_NAMES.forEach(function (name) {
        state.selectedCategories.add(name);
      });
    } else {
      if (state.selectedCategories.has(category)) {
        state.selectedCategories.delete(category);
      } else {
        state.selectedCategories.add(category);
      }
    }
    renderCategoryChips();
  }

  function resetToNewGame() {
    audio.playTap();
    state.playerNames = Array(MAX_PLAYERS).fill('');
    state.playerCount = DEFAULT_PLAYERS;
    state.imposterCount = DEFAULT_IMPOSTERS;
    state.selectedCategories = new Set(data.CATEGORY_NAMES);
    state.round = null;
    stopTimer();
    renderCounters();
    renderPlayerInputs();
    renderCategoryChips();
    showPage(1);
  }

  /* ------------------------------------------------------
   * Round Generation & Word Selection
   * ------------------------------------------------------ */
  function pickWordPairFromSelected() {
    var chosenCategories = Array.from(state.selectedCategories);
    var randomCategory = chosenCategories[Math.floor(Math.random() * chosenCategories.length)];
    var allPairs = data.WORD_BANK[randomCategory];

    if (!state.usedPairs[randomCategory]) {
      state.usedPairs[randomCategory] = new Set();
    }

    var usedSet = state.usedPairs[randomCategory];
    var availableIndices = [];
    for (var i = 0; i < allPairs.length; i++) {
      if (!usedSet.has(i)) {
        availableIndices.push(i);
      }
    }

    // Reset pool if every pair in this category has been played
    if (availableIndices.length === 0) {
      usedSet.clear();
      for (var j = 0; j < allPairs.length; j++) {
        availableIndices.push(j);
      }
    }

    var pairIdx = availableIndices[Math.floor(Math.random() * availableIndices.length)];
    usedSet.add(pairIdx);

    var pair = allPairs[pairIdx];
    var flip = Math.random() < 0.5;
    return {
      category: randomCategory,
      crewWord: flip ? pair[0] : pair[1],
      imposterWord: flip ? pair[1] : pair[0]
    };
  }

  function startRound() {
    if (state.selectedCategories.size === 0) {
      dom.categoryError.classList.remove('hidden');
      dom.categoriesGrid.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    audio.playTap();

    // Build player list using filled names or clean fallbacks
    var players = [];
    var indices = [];
    for (var i = 0; i < state.playerCount; i++) {
      var rawName = (state.playerNames[i] || '').trim();
      players.push(rawName || 'Player ' + (i + 1));
      indices.push(i);
    }

    var shuffled = shuffleArray(indices);
    var imposterIndices = new Set(shuffled.slice(0, state.imposterCount));
    var wordSelection = pickWordPairFromSelected();

    state.round = {
      players: players,
      imposterIndices: imposterIndices,
      crewWord: wordSelection.crewWord,
      imposterWord: wordSelection.imposterWord,
      category: wordSelection.category
    };

    state.passIndex = 0;
    state.isWordVisible = false;

    renderPassScreen();
    showPage(2);
  }

  /* ------------------------------------------------------
   * Page 2: Pass the Phone
   * ------------------------------------------------------ */
  function renderPassScreen() {
    var total = state.round.players.length;
    var current = state.passIndex;
    var playerName = state.round.players[current];
    var isLast = current === total - 1;

    dom.passProgressText.textContent = 'Player ' + (current + 1) + ' of ' + total;
    dom.passProgressFill.style.width = ((current + 1) / total) * 100 + '%';

    dom.passPlayerName.textContent = playerName;
    dom.revealedPlayerName.textContent = playerName;

    // Assign word silently — identical card UI for Crewmates and Imposters
    var isImposter = state.round.imposterIndices.has(current);
    dom.secretWordText.textContent = isImposter
      ? state.round.imposterWord
      : state.round.crewWord;

    dom.nextPlayerBtnLabel.textContent = isLast
      ? 'Hide & Start Discussion'
      : 'Hide & Pass to Next Player';

    if (state.isWordVisible) {
      dom.passShieldCard.classList.add('hidden');
      dom.passWordCard.classList.remove('hidden');
    } else {
      dom.passWordCard.classList.add('hidden');
      dom.passShieldCard.classList.remove('hidden');
    }
  }

  function revealCurrentPlayerWord() {
    audio.playRevealCard();
    state.isWordVisible = true;
    renderPassScreen();
  }

  function advanceToNextPlayer() {
    audio.playHideCard();
    state.isWordVisible = false;

    if (state.passIndex < state.round.players.length - 1) {
      state.passIndex += 1;
      renderPassScreen();
    } else {
      enterRevealPage();
    }
  }

  /* ------------------------------------------------------
   * Page 3: Discussion & Imposter Reveal
   * ------------------------------------------------------ */
  function startTimer() {
    stopTimer();
    state.timerRunning = true;
    dom.btnTimerToggle.textContent = 'Pause';
    state.timerInterval = setInterval(function () {
      state.timerSeconds += 1;
      dom.discussionTimer.textContent = formatTime(state.timerSeconds);
    }, 1000);
  }

  function stopTimer() {
    state.timerRunning = false;
    if (state.timerInterval) {
      clearInterval(state.timerInterval);
      state.timerInterval = null;
    }
    dom.btnTimerToggle.textContent = 'Resume';
  }

  function resetTimer() {
    state.timerSeconds = 0;
    dom.discussionTimer.textContent = '00:00';
  }

  function enterRevealPage() {
    dom.revealHeading.textContent = 'Who Is the Imposter?';
    dom.revealSubtitle.textContent =
      'Everyone has seen their word. Discuss, give clues, and tap players below to mark suspects before revealing!';

    dom.revealDiscussionPhase.classList.remove('hidden');
    dom.revealResultsPhase.classList.add('hidden');

    // Render interactive suspect board
    dom.suspectGrid.innerHTML = '';
    state.round.players.forEach(function (name) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'suspect-chip';

      var nameSpan = document.createElement('span');
      nameSpan.textContent = name;

      var badge = document.createElement('span');
      badge.className = 'suspect-badge';
      badge.textContent = 'Suspect';

      btn.appendChild(nameSpan);
      btn.appendChild(badge);

      btn.addEventListener('click', function () {
        audio.playTap();
        btn.classList.toggle('suspected');
      });

      dom.suspectGrid.appendChild(btn);
    });

    resetTimer();
    startTimer();
    showPage(3);
  }

  function revealImposters() {
    stopTimer();
    audio.playImposterReveal();

    dom.revealHeading.textContent = 'Imposters Revealed!';
    dom.revealSubtitle.textContent =
      'Here is who had the different word and what both sides were playing with.';

    dom.revealedCategoryName.textContent = state.round.category;
    dom.revealedCrewWord.textContent = state.round.crewWord;
    dom.revealedImposterWord.textContent = state.round.imposterWord;

    dom.revealedImpostersList.innerHTML = '';
    dom.revealedCrewList.innerHTML = '';

    var imposterTotal = 0;
    var crewTotal = 0;

    state.round.players.forEach(function (name, idx) {
      var isImposter = state.round.imposterIndices.has(idx);
      var pill = document.createElement('div');
      pill.className = 'revealed-player-pill ' + (isImposter ? 'is-imposter' : 'is-crew');

      var nameSpan = document.createElement('span');
      nameSpan.textContent = name;

      var roleSpan = document.createElement('span');
      roleSpan.className = 'role-tag';
      roleSpan.textContent = isImposter ? 'Imposter' : 'Crew';

      pill.appendChild(nameSpan);
      pill.appendChild(roleSpan);

      if (isImposter) {
        imposterTotal += 1;
        dom.revealedImpostersList.appendChild(pill);
      } else {
        crewTotal += 1;
        dom.revealedCrewList.appendChild(pill);
      }
    });

    dom.revealedImposterCount.textContent =
      imposterTotal + (imposterTotal === 1 ? ' Imposter' : ' Imposters');
    dom.revealedCrewCount.textContent =
      crewTotal + (crewTotal === 1 ? ' Crewmate' : ' Crewmates');

    dom.revealDiscussionPhase.classList.add('hidden');
    dom.revealResultsPhase.classList.remove('hidden');
    global.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ------------------------------------------------------
   * Event Wiring & Initialization
   * ------------------------------------------------------ */
  function bindEvents() {
    dom.btnSound.addEventListener('click', function () {
      var nextMuted = !audio.isMuted();
      audio.setMuted(nextMuted);
      dom.iconSoundOn.classList.toggle('hidden', nextMuted);
      dom.iconSoundOff.classList.toggle('hidden', !nextMuted);
      dom.btnSound.title = nextMuted ? 'Sound Off' : 'Sound On';
      if (!nextMuted) audio.playTap();
    });

    // Page 1 / Page 4 Setup controls
    dom.btnPlayersDec.addEventListener('click', function () {
      setPlayerCount(state.playerCount - 1);
    });
    dom.btnPlayersInc.addEventListener('click', function () {
      setPlayerCount(state.playerCount + 1);
    });
    dom.btnImpostersDec.addEventListener('click', function () {
      setImposterCount(state.imposterCount - 1);
    });
    dom.btnImpostersInc.addEventListener('click', function () {
      setImposterCount(state.imposterCount + 1);
    });

    dom.btnClearNames.addEventListener('click', function () {
      audio.playTap();
      state.playerNames = Array(MAX_PLAYERS).fill('');
      renderPlayerInputs();
    });

    dom.categoriesGrid.addEventListener('click', function (e) {
      var chip = e.target.closest('.category-chip');
      if (!chip) return;
      handleCategoryClick(chip.getAttribute('data-category'));
    });

    dom.btnStartGame.addEventListener('click', startRound);
    dom.btnNewGame.addEventListener('click', resetToNewGame);

    // Page 2 Pass Phone controls
    dom.btnRevealWord.addEventListener('click', revealCurrentPlayerWord);
    dom.btnNextPlayer.addEventListener('click', advanceToNextPlayer);
    dom.btnAbortToSetup.addEventListener('click', function () {
      audio.playTap();
      showPage(1);
    });

    // Page 3 Reveal controls
    dom.btnTimerToggle.addEventListener('click', function () {
      audio.playTap();
      if (state.timerRunning) {
        stopTimer();
      } else {
        startTimer();
      }
    });

    dom.btnTimerReset.addEventListener('click', function () {
      audio.playTap();
      resetTimer();
    });

    dom.btnRevealImposters.addEventListener('click', revealImposters);

    // Transition to Page 4 (== Page 1 with pre-filled names & imposters)
    dom.btnGoPage4.addEventListener('click', function () {
      audio.playTap();
      showPage(4);
    });
  }

  function init() {
    renderCounters();
    renderPlayerInputs();
    renderCategoryChips();
    bindEvents();
    showPage(1);
  }

  init();
})(window);
