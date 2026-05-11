/* ============================================================
   Cambridge B1 – App Logic
   ============================================================ */

const STORAGE_KEY = 'cambridge_b1_v1';

let tests    = [];
let progress = {};
let session  = null;
/* session = {
     testId, questions[], currentIndex,
     roundNumber, isReviewRound,
     answers: { qId: { chosen, correct, flagged } },
     flags: Set<qId>
   }
*/

// ── Bootstrap ─────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  tests = window.questionsData.tests;
  loadProgress();
  showView('dashboard');
  renderDashboard();
});

// ── Persistence ───────────────────────────────────────────────
function loadProgress() {
  try {
    progress = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch (e) {
    progress = {};
  }
}

function saveProgress() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
}

// ── View switching ─────────────────────────────────────────────
function showView(name) {
  ['dashboard','test','results'].forEach(v => {
    document.getElementById('view-' + v).style.display = v === name ? 'block' : 'none';
  });
}

// ── DASHBOARD ─────────────────────────────────────────────────
function renderDashboard() {
  const grid = document.getElementById('test-grid');
  grid.innerHTML = '';
  tests.forEach(test => {
    grid.appendChild(buildTestCard(test));
  });
}

function buildTestCard(test) {
  const p    = progress[test.id] || {};
  const last = p.lastRound;
  const total = getTestQuestions(test).length;
  const isComplete = last && last.wrong === 0 && last.total === total;

  const card = document.createElement('div');
  card.className = 'glass-card test-card';

  // Status dot
  const dotClass = !last ? 'not-started' : isComplete ? 'completed' : 'in-progress';

  let progressPct = 0;
  let progressText = 'Not started';
  if (last) {
    progressPct  = Math.round((last.correct / last.total) * 100);
    progressText = isComplete
      ? '✓ Completed – 0 errors'
      : `Last round: ${last.correct}/${last.total} correct`;
  }

  card.innerHTML = `
    <div class="part-badge">${test.part}</div>
    <h3>${test.title}</h3>
    <p class="desc">${test.description}</p>
    <div class="progress-row">
      <span class="status-dot ${dotClass}"></span>
      <div class="progress-bar-track">
        <div class="progress-bar-fill ${isComplete ? 'complete' : ''}" style="width:${progressPct}%"></div>
      </div>
      <span class="progress-text">${progressText}</span>
    </div>
    <button class="start-btn ${isComplete ? 'completed' : ''}">
      ${!last ? 'Start Test' : isComplete ? 'Redo Test' : 'Continue / Redo'}
    </button>
  `;

  card.querySelector('.start-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    startTest(test.id);
  });
  return card;
}

// ── RESET ALL ─────────────────────────────────────────────────
function resetAll() {
  if (!confirm('Reset all progress? This cannot be undone.')) return;
  progress = {};
  saveProgress();
  renderDashboard();
}

// ── START TEST ────────────────────────────────────────────────
function startTest(testId, questionsOverride) {
  const test = tests.find(t => t.id === testId);
  if (!test) return;

  const questions      = questionsOverride || getTestQuestions(test);
  const prevRound      = (progress[testId] || {}).roundNumber || 0;
  const isReviewRound  = !!questionsOverride;

  session = {
    testId,
    test,
    questions,
    currentIndex: 0,
    roundNumber:  prevRound + 1,
    isReviewRound,
    answers: {},
    flags:   new Set()
  };

  showView('test');
  renderTestHeader();
  renderQuestion();
}

function getTestQuestions(test) {
  return test.questions;
}

// ── TEST HEADER ───────────────────────────────────────────────
function renderTestHeader() {
  const t = session.test;
  document.getElementById('test-title').textContent   = t.title;
  document.getElementById('test-round').textContent   =
    session.isReviewRound ? `Review Round ${session.roundNumber}` : `Round ${session.roundNumber}`;
}

// ── STRIP (progress pips) ─────────────────────────────────────
function renderStrip() {
  const track = document.getElementById('strip-track');
  track.innerHTML = '';
  session.questions.forEach((q, i) => {
    const pip = document.createElement('div');
    pip.className = 'strip-pip';
    const ans = session.answers[q.id];
    if (i === session.currentIndex)       pip.classList.add('current');
    else if (ans)                          pip.classList.add(ans.correct ? 'answered-correct' : 'answered-wrong');
    else if (session.flags.has(q.id))     pip.classList.add('flagged');
    track.appendChild(pip);
  });
}

// ── RENDER QUESTION ───────────────────────────────────────────
function renderQuestion() {
  const q   = session.questions[session.currentIndex];
  const idx = session.currentIndex;
  const tot = session.questions.length;

  document.getElementById('question-counter').textContent = `${idx + 1} / ${tot}`;
  renderStrip();

  const container = document.getElementById('question-container');
  container.innerHTML = '';

  // Passage (cloze only)
  if (session.test.passage) {
    container.appendChild(buildPassageBox(q));
  }

  // Source text (Part 1 & Part 2)
  if (q.source_text) {
    const box = document.createElement('div');
    box.className = 'source-text-box';
    box.textContent = q.source_text;
    container.appendChild(box);
  }

  // Question card
  const card = document.createElement('div');
  card.className = 'glass-card question-card';

  const numEl = document.createElement('div');
  numEl.className = 'question-number';
  numEl.textContent = `Question ${idx + 1}`;
  card.appendChild(numEl);

  const qtEl = document.createElement('div');
  qtEl.className = 'question-text';
  qtEl.textContent = q.question;
  card.appendChild(qtEl);

  const list = document.createElement('ul');
  list.className = 'options-list';
  list.id = 'options-list';

  q.options.forEach(opt => {
    const li   = document.createElement('li');
    li.className   = 'option-item';
    li.dataset.label = opt.label;
    li.innerHTML = `
      <span class="option-label">${opt.label}</span>
      <span class="option-text">${opt.text}</span>
    `;
    li.addEventListener('click', () => handleAnswer(opt.label));
    list.appendChild(li);
  });

  card.appendChild(list);

  // Explanation placeholder
  const expHolder = document.createElement('div');
  expHolder.id = 'explanation-holder';
  card.appendChild(expHolder);

  container.appendChild(card);

  // Action bar
  const bar = document.createElement('div');
  bar.className = 'action-bar';
  bar.id = 'action-bar';

  const skipBtn = document.createElement('button');
  skipBtn.className = 'skip-btn';
  skipBtn.textContent = 'Skip & Flag';
  skipBtn.id = 'skip-btn';
  skipBtn.addEventListener('click', handleSkip);

  const flagBtn = document.createElement('button');
  flagBtn.className = `flag-btn${session.flags.has(q.id) ? ' flagged' : ''}`;
  flagBtn.id = 'flag-btn';
  flagBtn.innerHTML = `<span>⚑</span> ${session.flags.has(q.id) ? 'Flagged' : 'Flag'}`;
  flagBtn.addEventListener('click', toggleFlag);

  bar.appendChild(skipBtn);
  bar.appendChild(flagBtn);
  bar.appendChild(document.createElement('div')).className = 'action-spacer';
  container.appendChild(bar);
}

// ── PASSAGE BOX (cloze) ───────────────────────────────────────
function buildPassageBox(currentQ) {
  const box = document.createElement('div');
  box.className = 'passage-box';

  let html = escapeHtml(session.test.passage);

  session.questions.forEach(q => {
    const n     = q.gap_number;
    const regex = new RegExp(`_${n}_`, 'g');
    const ans   = session.answers[q.id];
    const isCur = q.id === currentQ.id;

    let cls, label;
    if (isCur) {
      cls   = 'current-gap';
      label = n;
    } else if (ans) {
      // Find the text for chosen option
      const chosen = q.options.find(o => o.label === ans.chosen);
      cls   = ans.correct ? 'answered-correct' : 'answered-wrong';
      label = chosen ? chosen.text : ans.chosen;
    } else {
      cls   = '';
      label = n;
    }

    html = html.replace(regex,
      `<span class="gap-placeholder ${cls}" title="Gap ${n}">${escapeHtml(String(label))}</span>`
    );
  });

  box.innerHTML = html;
  return box;
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ── HANDLE ANSWER ─────────────────────────────────────────────
function handleAnswer(chosenLabel) {
  const q = session.questions[session.currentIndex];
  if (session.answers[q.id]) return; // already answered

  const isCorrect = chosenLabel === q.correct;

  session.answers[q.id] = {
    chosen:  chosenLabel,
    correct: isCorrect,
    flagged: session.flags.has(q.id)
  };

  // Auto-flag if wrong
  if (!isCorrect) {
    session.flags.add(q.id);
  }

  // Disable skip button
  const skipBtn = document.getElementById('skip-btn');
  if (skipBtn) skipBtn.disabled = true;

  // Highlight options
  const items = document.querySelectorAll('#options-list .option-item');
  items.forEach(item => {
    const lbl = item.dataset.label;
    item.classList.add('disabled');
    item.removeEventListener('click', handleAnswer);
    if (lbl === q.correct && lbl === chosenLabel) {
      item.classList.add('correct');
    } else if (lbl === chosenLabel && !isCorrect) {
      item.classList.add('wrong');
    } else if (lbl === q.correct) {
      item.classList.add('correct-answer-reveal');
    }
  });

  // Show explanation
  showExplanation(q, isCorrect);

  // Update flag button state
  updateFlagBtn();

  // Update strip
  renderStrip();

  // Show Next / Finish button
  const bar = document.getElementById('action-bar');
  const nextBtn = document.createElement('button');
  const isLast = session.currentIndex === session.questions.length - 1;
  nextBtn.className = `next-btn ${isLast ? 'finish' : ''}`;
  nextBtn.textContent = isLast ? 'Finish Test' : 'Next Question';
  nextBtn.addEventListener('click', isLast ? finishTest : nextQuestion);
  bar.appendChild(nextBtn);
}

function showExplanation(q, isCorrect) {
  const holder = document.getElementById('explanation-holder');
  const panel  = document.createElement('div');
  panel.className = `explanation-panel ${isCorrect ? 'correct-exp' : 'wrong-exp'}`;

  const header = document.createElement('div');
  header.className = `exp-header ${isCorrect ? 'correct' : 'wrong'}`;
  header.innerHTML = isCorrect
    ? '<span class="exp-icon">✓</span> Correct – Cambridge Explanation'
    : '<span class="exp-icon">✗</span> Incorrect – Cambridge Explanation';
  panel.appendChild(header);

  const body = document.createElement('div');
  body.innerHTML = q.explanation;
  panel.appendChild(body);

  holder.appendChild(panel);
}

// ── SKIP ──────────────────────────────────────────────────────
function handleSkip() {
  const q = session.questions[session.currentIndex];
  if (session.answers[q.id]) return;

  session.flags.add(q.id);
  session.answers[q.id] = { chosen: null, correct: false, flagged: true, skipped: true };

  renderStrip();

  const isLast = session.currentIndex === session.questions.length - 1;
  if (isLast) finishTest();
  else nextQuestion();
}

// ── FLAG TOGGLE ───────────────────────────────────────────────
function toggleFlag() {
  const q = session.questions[session.currentIndex];
  if (session.flags.has(q.id)) {
    session.flags.delete(q.id);
    // Also un-flag if was auto-flagged by wrong answer (but only if answered wrong - keep it flagged)
    const ans = session.answers[q.id];
    if (ans && !ans.correct) {
      // Keep the flag – can't un-flag a wrong answer
      session.flags.add(q.id);
    }
  } else {
    session.flags.add(q.id);
  }
  updateFlagBtn();
  renderStrip();
}

function updateFlagBtn() {
  const q   = session.questions[session.currentIndex];
  const btn = document.getElementById('flag-btn');
  if (!btn) return;
  const isFlagged = session.flags.has(q.id);
  btn.className = `flag-btn${isFlagged ? ' flagged' : ''}`;
  btn.innerHTML = `<span>⚑</span> ${isFlagged ? 'Flagged' : 'Flag'}`;
}

// ── NEXT ──────────────────────────────────────────────────────
function nextQuestion() {
  session.currentIndex++;
  renderQuestion();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ── FINISH TEST ───────────────────────────────────────────────
function finishTest() {
  const allQ    = getTestQuestions(session.test);
  const total   = session.questions.length;
  let correct   = 0;
  let wrong     = 0;
  const flagged = [];

  session.questions.forEach(q => {
    const a = session.answers[q.id];
    if (!a) return;
    if (a.correct)  correct++;
    else            wrong++;
    if (session.flags.has(q.id)) {
      flagged.push(q);
    }
  });

  // Save progress
  if (!progress[session.testId]) progress[session.testId] = {};
  progress[session.testId].lastRound = {
    roundNumber: session.roundNumber,
    correct,
    wrong,
    total,
    completedAt: Date.now()
  };
  progress[session.testId].roundNumber = session.roundNumber;
  if (wrong === 0 && total === allQ.length) {
    progress[session.testId].completed = true;
  }
  saveProgress();

  renderResults(correct, wrong, total, flagged, allQ.length);
  showView('results');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ── RESULTS ───────────────────────────────────────────────────
function renderResults(correct, wrong, total, flaggedQ, allTotal) {
  const isPerfect = wrong === 0;
  const isFullComplete = wrong === 0 && total === allTotal;
  const pct = Math.round((correct / total) * 100);

  const container = document.getElementById('results-container');
  container.innerHTML = '';

  // Complete banner
  if (isFullComplete) {
    const banner = document.createElement('div');
    banner.className = 'complete-banner';
    banner.innerHTML = `<span class="trophy">🏆</span><strong>Test Completed!</strong>All questions answered correctly in this round.`;
    container.appendChild(banner);
  }

  // Score card
  const card = document.createElement('div');
  card.className = 'glass-card results-card';
  card.innerHTML = `
    <div class="results-score-ring ${isPerfect ? 'perfect' : ''}">
      <div class="score-big ${isPerfect ? 'perfect' : ''}">${pct}%</div>
      <div class="score-label">Score</div>
    </div>
    <h2>${session.test.title}</h2>
    <div class="sub">Round ${session.roundNumber}${session.isReviewRound ? ' (Review)' : ''}</div>
    <div class="results-stats">
      <div class="stat-item">
        <div class="stat-num green">${correct}</div>
        <div class="stat-lbl">Correct</div>
      </div>
      <div class="stat-item">
        <div class="stat-num red">${wrong}</div>
        <div class="stat-lbl">Wrong</div>
      </div>
      <div class="stat-item">
        <div class="stat-num orange">${flaggedQ.length}</div>
        <div class="stat-lbl">Flagged</div>
      </div>
    </div>
  `;
  container.appendChild(card);

  // Flagged list
  if (flaggedQ.length > 0) {
    const fl = document.createElement('div');
    fl.className = 'glass-card flagged-list';
    fl.innerHTML = `<h4>Questions going to Review Round</h4><ul>
      ${flaggedQ.map(q => `<li>Q${session.questions.indexOf(q) + 1}: ${q.question.substring(0,60)}${q.question.length > 60 ? '…' : ''}</li>`).join('')}
    </ul>`;
    container.appendChild(fl);
  }

  // Action buttons
  const actions = document.createElement('div');
  actions.className = 'results-actions';

  if (flaggedQ.length > 0) {
    const reviewBtn = document.createElement('button');
    reviewBtn.className = 'review-btn';
    reviewBtn.textContent = `Start Review Round (${flaggedQ.length} questions)`;
    reviewBtn.addEventListener('click', () => startTest(session.testId, flaggedQ));
    actions.appendChild(reviewBtn);
  }

  const dashBtn = document.createElement('button');
  dashBtn.className = 'dashboard-btn';
  dashBtn.textContent = '← Back to Dashboard';
  dashBtn.addEventListener('click', () => {
    renderDashboard();
    showView('dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  actions.appendChild(dashBtn);

  container.appendChild(actions);
}
