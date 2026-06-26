// Main tab navigation
function switchMainTab(tabId) {
  const contents = document.querySelectorAll('.tab-content');
  contents.forEach(c => c.classList.remove('active'));

  const buttons = document.querySelectorAll('.main-tabs .tab-btn');
  buttons.forEach(b => b.classList.remove('active'));

  const activeContent = document.getElementById(tabId);
  if (activeContent) activeContent.classList.add('active');

  // Find the button that was clicked and activate it
  const clickedBtn = Array.from(buttons).find(b => b.getAttribute('onclick').includes(tabId));
  if (clickedBtn) clickedBtn.classList.add('active');
}

// Sub-tab navigation for groups/knockout stages
function switchStage(stageId) {
  // Hide all stage match containers
  const stageContainers = document.querySelectorAll('.stage-matches-container');
  stageContainers.forEach(c => c.classList.remove('active'));

  // Show target container
  const activeContainer = document.getElementById(`stage-${stageId}`);
  if (activeContainer) {
    activeContainer.classList.add('active');
  }

  // Deactivate all stage buttons
  const stageButtons = document.querySelectorAll('.stage-tab-btn');
  stageButtons.forEach(b => b.classList.remove('active'));

  // Activate matching buttons (both groups and knockouts)
  const activeButtons = document.querySelectorAll(`.stage-tab-btn[data-stage="${stageId}"]`);
  activeButtons.forEach(b => b.classList.add('active'));
}

// Asynchronously save user prediction
async function saveBet(event, matchId) {
  event.preventDefault();
  const form = event.target;
  const scoreA = form.querySelector('input[name="scoreA"]').value;
  const scoreB = form.querySelector('input[name="scoreB"]').value;
  const btn = form.querySelector('button[type="submit"]');

  // Visual feedback: Saving...
  const originalHtml = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Salvando';
  
  const inputs = form.querySelectorAll('.bet-input');
  inputs.forEach(i => i.classList.remove('input-success', 'input-error'));

  try {
    const response = await fetch('/bets', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ matchId, scoreA, scoreB })
    });

    const data = await response.json();

    if (data.success) {
      showToast(data.message, 'success');
      inputs.forEach(i => i.classList.add('input-success'));
      // Remove success animation class after 1.5s
      setTimeout(() => {
        inputs.forEach(i => i.classList.remove('input-success'));
      }, 1500);
    } else {
      showToast(data.message, 'error');
      inputs.forEach(i => i.classList.add('input-error'));
    }
  } catch (err) {
    console.error(err);
    showToast('Erro de conexão ao salvar palpite.', 'error');
    inputs.forEach(i => i.classList.add('input-error'));
  } finally {
    btn.disabled = false;
    btn.innerHTML = originalHtml;
  }
}

function renderChampionPreview(teamName, teamCode) {
  const preview = document.getElementById('champion-preview');
  if (!preview) return;

  preview.innerHTML = '';

  if (!teamName) {
    preview.classList.remove('has-selection');
    const placeholder = document.createElement('div');
    placeholder.className = 'champion-preview-placeholder';
    placeholder.innerHTML = '<i class="fa-solid fa-flag"></i>';

    const label = document.createElement('span');
    label.className = 'champion-preview-name';
    label.textContent = 'Nenhuma seleção escolhida ainda';

    preview.append(placeholder, label);
    return;
  }

  preview.classList.add('has-selection');

  if (teamCode) {
    const flag = document.createElement('img');
    flag.className = 'champion-preview-flag';
    flag.src = `https://flagcdn.com/w80/${teamCode}.png`;
    flag.alt = teamName;
    preview.appendChild(flag);
  } else {
    const fallback = document.createElement('div');
    fallback.className = 'champion-preview-placeholder';
    fallback.innerHTML = '<i class="fa-solid fa-earth-americas"></i>';
    preview.appendChild(fallback);
  }

  const teamLabel = document.createElement('span');
  teamLabel.className = 'champion-preview-name';
  teamLabel.textContent = teamName;
  preview.appendChild(teamLabel);
}

function updateChampionPreview(selectEl) {
  if (!selectEl) return;

  const selectedOption = selectEl.options[selectEl.selectedIndex];
  const teamName = selectedOption?.dataset?.teamName || '';
  const teamCode = (selectedOption?.dataset?.teamCode || '').toLowerCase();

  renderChampionPreview(teamName, teamCode);
}

async function saveChampionBet(event) {
  event.preventDefault();

  const form = event.target;
  const select = form.querySelector('#champion-team-select');
  const btn = form.querySelector('button[type="submit"]');
  const selectedOption = select.options[select.selectedIndex];
  const teamName = selectedOption?.dataset?.teamName || '';

  if (!teamName) {
    showToast('Selecione uma seleção para salvar o palpite.', 'error');
    select.classList.add('input-error');
    return;
  }

  const originalHtml = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Salvando';
  select.classList.remove('input-success', 'input-error');

  try {
    const response = await fetch('/bets/champion', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ teamName })
    });

    const data = await response.json();

    if (data.success) {
      const savedTeamName = data.championBet?.teamName || teamName;
      const savedTeamCode = (data.championBet?.teamCode || selectedOption?.dataset?.teamCode || '').toLowerCase();

      renderChampionPreview(savedTeamName, savedTeamCode);
      select.classList.add('input-success');
      showToast(data.message, 'success');

      setTimeout(() => {
        select.classList.remove('input-success');
      }, 1500);
    } else {
      showToast(data.message, 'error');
      select.classList.add('input-error');
    }
  } catch (err) {
    console.error(err);
    showToast('Erro de conexão ao salvar palpite de campeão.', 'error');
    select.classList.add('input-error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = originalHtml;
  }
}

// Real-time check for ties in administrative page to toggle penalty shootouts
function checkTie(matchNumber, stage) {
  if (stage === 'group') return;

  const scoreA = document.getElementById(`scoreA-${matchNumber}`).value;
  const scoreB = document.getElementById(`scoreB-${matchNumber}`).value;
  const penaltyBox = document.getElementById(`penalty-box-${matchNumber}`);
  const penaltyA = document.getElementById(`penaltyA-${matchNumber}`);
  const penaltyB = document.getElementById(`penaltyB-${matchNumber}`);

  if (scoreA !== '' && scoreB !== '' && scoreA === scoreB) {
    penaltyBox.style.display = 'block';
    penaltyA.required = true;
    penaltyB.required = true;
  } else {
    penaltyBox.style.display = 'none';
    penaltyA.required = false;
    penaltyB.required = false;
    // Reset penalty inputs
    penaltyA.value = '';
    penaltyB.value = '';
  }
}

// Toast alerts
function showToast(message, type = 'success') {
  const toast = document.getElementById('toast');
  if (!toast) return;

  toast.innerHTML = `<i class="fa-solid ${type === 'success' ? 'fa-circle-check' : 'fa-triangle-exclamation'}"></i> ${message}`;
  toast.className = `toast toast-${type}`;
  toast.classList.remove('hidden');

  // Trigger browser repaint to start transition
  void toast.offsetWidth;
  toast.classList.add('show');

  // Hide after 3.5 seconds
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => {
      toast.classList.add('hidden');
    }, 300);
  }, 3500);
}
