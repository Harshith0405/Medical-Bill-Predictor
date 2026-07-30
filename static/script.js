// Auto-fill preview when disease is selected
document.getElementById('disease').addEventListener('change', function () {
  const disease = this.value;
  const bar     = document.getElementById('autofill-bar');

  const stayMap = {
    Arthritis: '15.5 days', Asthma: '15.7 days', Cancer: '15.5 days',
    Diabetes: '15.4 days', Hypertension: '15.5 days', Obesity: '15.5 days',
  };
  const medMap = {
    Arthritis: 'Aspirin', Asthma: 'Paracetamol', Cancer: 'Lipitor',
    Diabetes: 'Lipitor', Hypertension: 'Ibuprofen', Obesity: 'Penicillin',
  };

  if (disease) {
    document.getElementById('af-stay').textContent = '📅 Est. Stay: ' + stayMap[disease];
    document.getElementById('af-med').textContent  = '💊 Medication: ' + medMap[disease];
    bar.style.display = 'flex';
  } else {
    bar.style.display = 'none';
  }
});


// ── Predict ──────────────────────────────────────────────────────────
function predict() {
  const age       = document.getElementById('age').value.trim();
  const disease   = document.getElementById('disease').value;
  const admission = document.getElementById('admission').value;

  // Clear errors
  ['age', 'disease', 'admission'].forEach(id => {
    document.getElementById('err-' + id).textContent = '';
    const el = document.getElementById(id);
    el.classList.remove('error-field');
  });

  // Validate
  let valid = true;
  if (!age || isNaN(age) || age < 1 || age > 120) {
    document.getElementById('err-age').textContent = 'Enter a valid age (1–120)';
    document.getElementById('age').classList.add('error-field');
    valid = false;
  }
  if (!disease) {
    document.getElementById('err-disease').textContent = 'Please select a disease';
    document.getElementById('disease').classList.add('error-field');
    valid = false;
  }
  if (!admission) {
    document.getElementById('err-admission').textContent = 'Please select admission type';
    document.getElementById('admission').classList.add('error-field');
    valid = false;
  }
  if (!valid) return;

  // Loading state
  const btn = document.getElementById('predict-btn');
  btn.disabled = true;
  btn.innerHTML = '<span class="loader"></span><span>Predicting...</span>';

  fetch('/predict', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ age: parseInt(age), disease, admission }),
  })
    .then(r => r.json())
    .then(data => {
      showResult(data);
      btn.disabled = false;
      btn.innerHTML = '<span>Predict Billing Cost</span><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14M12 5l7 7-7 7"/></svg>';
    })
    .catch(() => {
      btn.disabled = false;
      btn.innerHTML = '<span>Predict Billing Cost</span>';
      alert('Something went wrong. Please try again.');
    });
}


// ── Show Result ───────────────────────────────────────────────────────
function showResult(data) {
  const fmt = v => '$' + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  document.getElementById('res-predicted').textContent = fmt(data.predicted);
  document.getElementById('res-min').textContent       = fmt(data.min_estimate);
  document.getElementById('res-max').textContent       = fmt(data.max_estimate);

  // Summary chips
  const chips = [
    ['👤 Age',        data.age + ' yrs'],
    ['🦠 Disease',    data.disease],
    ['🏨 Admission',  data.admission],
    ['📅 Est. Stay',  data.stay_days + ' days'],
    ['💊 Medication', data.medication],
  ];
  document.getElementById('summary-chips').innerHTML = chips
    .map(([l, v]) => `<div class="chip"><span>${l}: </span>${v}</div>`)
    .join('');

  // Show result section
  showSection('result-section');

  // Show hospital section
  document.getElementById('disease-label').textContent = data.disease;
  showSection('hospital-section');

  // Reset hospital selection
  document.querySelectorAll('.tier-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('hospital-list').classList.add('hidden');

  // Scroll to result
  document.getElementById('result-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
}


// ── Load Hospitals ────────────────────────────────────────────────────
function loadHospitals(tier) {
  const disease = document.getElementById('disease').value;
  if (!disease) return;

  // Update active tier button
  document.querySelectorAll('.tier-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('tier-' + tier).classList.add('active');

  fetch('/hospitals', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ disease, tier }),
  })
    .then(r => r.json())
    .then(data => renderHospitals(tier, data.hospitals))
    .catch(() => alert('Could not load hospital data.'));
}


// ── Render Hospital Cards ─────────────────────────────────────────────
function renderHospitals(tier, hospitals) {
  const labels = {
    top:    '🏆 Premium Hospitals — Top 5',
    middle: '🏥 Standard Hospitals — Middle 5',
    bottom: '💚 Budget Hospitals — Bottom 5',
  };

  document.getElementById('tier-heading').textContent = labels[tier];

  const grid = document.getElementById('hospital-grid');
  grid.innerHTML = hospitals.map(h => {
    const stay    = h.min_stay === h.max_stay
      ? `${h.min_stay} days`
      : `${h.min_stay} – ${h.max_stay} days`;
    const doctors = Array.isArray(h.doctors) ? h.doctors.join(', ') : h.doctors;
    const bill    = '$' + Math.abs(h.avg_bill).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    return `
      <div class="hosp-card">
        <div class="hosp-name">🏨 ${h.Hospital}</div>
        <div class="hosp-row">
          <span class="hosp-row-label">👨‍⚕️ Doctors</span>
          <span class="hosp-row-val">${doctors}</span>
        </div>
        <div class="hosp-row">
          <span class="hosp-row-label">📅 Stay</span>
          <span class="hosp-row-val green">${stay}</span>
        </div>
        <div class="hosp-row">
          <span class="hosp-row-label">💰 Avg Bill</span>
          <span class="hosp-row-val gold">${bill}</span>
        </div>
      </div>`;
  }).join('');

  const list = document.getElementById('hospital-list');
  list.classList.remove('hidden');
  list.scrollIntoView({ behavior: 'smooth', block: 'start' });
}


// ── Helpers ───────────────────────────────────────────────────────────
function showSection(id) {
  const el = document.getElementById(id);
  el.classList.remove('hidden');
  el.style.animation = 'none';
  el.offsetHeight;
  el.style.animation = 'slideUp 0.4s ease both';
}

function resetAll() {
  document.getElementById('age').value      = '';
  document.getElementById('disease').value  = '';
  document.getElementById('admission').value = '';
  document.getElementById('autofill-bar').style.display = 'none';
  ['age', 'disease', 'admission'].forEach(id => {
    document.getElementById('err-' + id).textContent = '';
    document.getElementById(id).classList.remove('error-field');
  });
  document.getElementById('result-section').classList.add('hidden');
  document.getElementById('hospital-section').classList.add('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
