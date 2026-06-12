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
