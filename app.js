// app.js - Sau-Khalti frontend logic (vanilla JS, no build step needed)

const state = {
  token: localStorage.getItem('token') || null,
  user: JSON.parse(localStorage.getItem('user') || 'null'),
  tab: 'browse',
};

const appEl = document.getElementById('app');
const userBoxEl = document.getElementById('userBox');

// ---------- API helper ----------
async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (state.token) headers['Authorization'] = 'Bearer ' + state.token;
  const res = await fetch('/api' + path, { ...options, headers });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Error bhayo');
  return data;
}

function saveSession(token, user) {
  state.token = token;
  state.user = user;
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));
}

function clearSession() {
  state.token = null;
  state.user = null;
  localStorage.removeItem('token');
  localStorage.removeItem('user');
}

// ---------- Render top bar ----------
function renderUserBox() {
  if (state.user) {
    userBoxEl.innerHTML = `
      <span class="userbox-name">${state.user.name} (${state.user.role === 'worker' ? 'Kamdar' : 'Sau'})</span>
      <span class="logout-link" onclick="logout()">Logout</span>
    `;
  } else {
    userBoxEl.innerHTML = '';
  }
}

function logout() {
  clearSession();
  render();
}

// ---------- Main render router ----------
function render() {
  renderUserBox();
  if (!state.user) {
    renderAuth();
    return;
  }
  renderTabs();
}

function renderTabs() {
  const isWorker = state.user.role === 'worker';
  const tabs = isWorker
    ? [['browse', 'Kaam Khoja'], ['myapps', 'Mera Application']]
    : [['postjob', 'Kaam Post Garne'], ['myjobs', 'Mera Job']];

  appEl.innerHTML = `
    <div class="tabs">
      ${tabs.map(([key, label]) => `<button class="tab-btn ${state.tab === key ? 'active' : ''}" onclick="setTab('${key}')">${label}</button>`).join('')}
    </div>
    <div id="tabContent"></div>
  `;

  if (state.tab === 'browse') renderBrowse();
  else if (state.tab === 'myapps') renderMyApplications();
  else if (state.tab === 'postjob') renderPostJob();
  else if (state.tab === 'myjobs') renderMyJobs();
}

function setTab(key) {
  state.tab = key;
  render();
}

// ---------- AUTH ----------
function renderAuth() {
  appEl.innerHTML = `
    <div class="tabs">
      <button class="tab-btn ${state.authMode !== 'register' ? 'active' : ''}" onclick="setAuthMode('login')">Login</button>
      <button class="tab-btn ${state.authMode === 'register' ? 'active' : ''}" onclick="setAuthMode('register')">Register</button>
    </div>
    <div id="authContent"></div>
  `;
  state.authMode === 'register' ? renderRegisterForm() : renderLoginForm();
}

function setAuthMode(mode) {
  state.authMode = mode;
  renderAuth();
}

function renderLoginForm() {
  document.getElementById('authContent').innerHTML = `
    <div class="card">
      <label>Phone Number</label>
      <input id="loginPhone" placeholder="98XXXXXXXX" />
      <label>Password</label>
      <input id="loginPassword" type="password" placeholder="Password" />
      <div id="authError" class="error"></div>
      <button class="primary" onclick="doLogin()">Login</button>
    </div>
  `;
}

async function doLogin() {
  const phone = document.getElementById('loginPhone').value.trim();
  const password = document.getElementById('loginPassword').value;
  try {
    const data = await api('/login', { method: 'POST', body: JSON.stringify({ phone, password }) });
    saveSession(data.token, data.user);
    state.tab = state.user.role === 'worker' ? 'browse' : 'postjob';
    render();
  } catch (e) {
    document.getElementById('authError').textContent = e.message;
  }
}

function renderRegisterForm() {
  document.getElementById('authContent').innerHTML = `
    <div class="card">
      <label>Naam (Name)</label>
      <input id="regName" placeholder="Timro naam" />
      <label>Phone Number</label>
      <input id="regPhone" placeholder="98XXXXXXXX" />
      <label>Password</label>
      <input id="regPassword" type="password" placeholder="Password" />
      <label>Ma ho...</label>
      <select id="regRole" onchange="toggleWorkerFields()">
        <option value="worker">Kamdar (Worker - kaam khojne)</option>
        <option value="employer">Sau (Employer - kaam dine)</option>
      </select>
      <div id="workerFields">
        <label>Skill / Kaam ko kisim</label>
        <input id="regSkill" placeholder="jasto: Plumber, Electrician, Mistri, Driver" />
        <label>Rate (chahine hoina)</label>
        <input id="regRate" placeholder="jasto: Rs 1000/din" />
      </div>
      <label>Location (Sahar/Thau)</label>
      <input id="regLocation" placeholder="jasto: Kathmandu, Lalitpur" />
      <div id="authError" class="error"></div>
      <button class="primary" onclick="doRegister()">Register Garne</button>
    </div>
  `;
}

function toggleWorkerFields() {
  const role = document.getElementById('regRole').value;
  document.getElementById('workerFields').style.display = role === 'worker' ? 'block' : 'none';
}

async function doRegister() {
  const name = document.getElementById('regName').value.trim();
  const phone = document.getElementById('regPhone').value.trim();
  const password = document.getElementById('regPassword').value;
  const role = document.getElementById('regRole').value;
  const skill = document.getElementById('regSkill')?.value.trim();
  const rate = document.getElementById('regRate')?.value.trim();
  const location = document.getElementById('regLocation').value.trim();

  try {
    const data = await api('/register', {
      method: 'POST',
      body: JSON.stringify({ name, phone, password, role, skill, rate, location }),
    });
    saveSession(data.token, data.user);
    state.tab = state.user.role === 'worker' ? 'browse' : 'postjob';
    render();
  } catch (e) {
    document.getElementById('authError').textContent = e.message;
  }
}

// ---------- WORKER: Browse jobs ----------
async function renderBrowse() {
  const el = document.getElementById('tabContent');
  el.innerHTML = `
    <div class="card">
      <label>Category ले filter गर्नुस्</label>
      <input id="filterCategory" placeholder="jasto: plumber, electrician" oninput="renderBrowse()" />
    </div>
    <div id="jobList" class="muted">Loading...</div>
  `;
  try {
    const category = document.getElementById('filterCategory')?.value || '';
    const data = await api('/jobs' + (category ? `?category=${encodeURIComponent(category)}` : ''));
    const listEl = document.getElementById('jobList');
    if (!data.jobs.length) {
      listEl.innerHTML = '<p class="muted">Halka koi job chaina.</p>';
      return;
    }
    listEl.innerHTML = data.jobs.map(j => `
      <div class="card">
        <div class="job-title">${j.title}</div>
        <div class="job-meta"><span class="badge">${j.category}</span><span class="badge">${j.location}</span></div>
        <p>${j.description || ''}</p>
        <p class="muted">Budget: ${j.budget || 'Kura garera tय gareर'}</p>
        <p class="muted">Sau: ${j.employer_name} - ${j.employer_phone}</p>
        <button class="primary small" onclick="applyToJob(${j.id})">Apply Garne</button>
      </div>
    `).join('');
  } catch (e) {
    document.getElementById('jobList').innerHTML = `<p class="error">${e.message}</p>`;
  }
}

async function applyToJob(jobId) {
  try {
    await api(`/jobs/${jobId}/apply`, { method: 'POST' });
    alert('Apply gareko! Sau le herera contact garne cha.');
    renderBrowse();
  } catch (e) {
    alert(e.message);
  }
}

// ---------- WORKER: My applications ----------
async function renderMyApplications() {
  const el = document.getElementById('tabContent');
  el.innerHTML = '<p class="muted">Loading...</p>';
  try {
    const data = await api('/my-applications');
    if (!data.applications.length) {
      el.innerHTML = '<p class="muted">Timile kunai job ma apply gareko chainau.</p>';
      return;
    }
    el.innerHTML = data.applications.map(a => `
      <div class="card">
        <div class="job-title">${a.title}</div>
        <div class="job-meta"><span class="badge">${a.category}</span><span class="badge">${a.location}</span></div>
        <p class="muted">Status: <b>${a.status}</b> | Job Status: <b>${a.job_status}</b></p>
        <p class="muted">Sau: ${a.employer_name} - ${a.employer_phone}</p>
      </div>
    `).join('');
  } catch (e) {
    el.innerHTML = `<p class="error">${e.message}</p>`;
  }
}

// ---------- EMPLOYER: Post job ----------
function renderPostJob() {
  const el = document.getElementById('tabContent');
  el.innerHTML = `
    <div class="card">
      <label>Job Title</label>
      <input id="jobTitle" placeholder="jasto: Ghar rangaune kaam" />
      <label>Category</label>
      <input id="jobCategory" placeholder="jasto: Painter, Electrician" />
      <label>Location</label>
      <input id="jobLocation" placeholder="jasto: Kathmandu, Baneshwor" />
      <label>Budget (chahine hoina)</label>
      <input id="jobBudget" placeholder="jasto: Rs 5000" />
      <label>Description</label>
      <textarea id="jobDescription" rows="3" placeholder="Kaam ko details"></textarea>
      <div id="postError" class="error"></div>
      <div id="postSuccess" class="success"></div>
      <button class="primary" onclick="doPostJob()">Job Post Garne</button>
    </div>
  `;
}

async function doPostJob() {
  const title = document.getElementById('jobTitle').value.trim();
  const category = document.getElementById('jobCategory').value.trim();
  const location = document.getElementById('jobLocation').value.trim();
  const budget = document.getElementById('jobBudget').value.trim();
  const description = document.getElementById('jobDescription').value.trim();
  try {
    await api('/jobs', { method: 'POST', body: JSON.stringify({ title, category, location, budget, description }) });
    document.getElementById('postSuccess').textContent = 'Job post bhayo!';
    document.getElementById('postError').textContent = '';
    setTimeout(() => setTab('myjobs'), 800);
  } catch (e) {
    document.getElementById('postError').textContent = e.message;
  }
}

// ---------- EMPLOYER: My jobs + applicants ----------
async function renderMyJobs() {
  const el = document.getElementById('tabContent');
  el.innerHTML = '<p class="muted">Loading...</p>';
  try {
    const data = await api('/my-jobs');
    if (!data.jobs.length) {
      el.innerHTML = '<p class="muted">Timile halka kunai job post gareko chainau.</p>';
      return;
    }
    el.innerHTML = data.jobs.map(j => `
      <div class="card">
        <div class="job-title">${j.title}</div>
        <div class="job-meta"><span class="badge">${j.category}</span><span class="badge">${j.location}</span> <span class="badge">${j.status}</span></div>
        <p>${j.description || ''}</p>
        <button class="secondary small" onclick="viewApplicants(${j.id})">Applicants Herne</button>
        ${j.status === 'assigned' ? `<button class="primary small" onclick="completeJob(${j.id})">Complete Garne</button>` : ''}
        <div id="applicants-${j.id}"></div>
      </div>
    `).join('');
  } catch (e) {
    el.innerHTML = `<p class="error">${e.message}</p>`;
  }
}

async function viewApplicants(jobId) {
  const box = document.getElementById(`applicants-${jobId}`);
  box.innerHTML = '<p class="muted">Loading...</p>';
  try {
    const data = await api(`/jobs/${jobId}/applications`);
    if (!data.applications.length) {
      box.innerHTML = '<p class="muted">Halka koi le apply gareko chaina.</p>';
      return;
    }
    box.innerHTML = data.applications.map(a => `
      <div style="border-top:1px solid #eee; padding-top:8px; margin-top:8px;">
        <b>${a.name}</b> - ${a.skill || ''} (${a.location || ''}) <br/>
        <span class="muted">${a.phone} | Rate: ${a.rate || 'N/A'} | Status: ${a.status}</span><br/>
        ${a.status === 'pending' ? `<button class="primary small" onclick="acceptWorker(${jobId}, ${a.worker_id})">Accept Garne</button>` : ''}
      </div>
    `).join('');
  } catch (e) {
    box.innerHTML = `<p class="error">${e.message}</p>`;
  }
}

async function acceptWorker(jobId, workerId) {
  try {
    await api(`/jobs/${jobId}/accept/${workerId}`, { method: 'POST' });
    alert('Worker accept gareko!');
    renderMyJobs();
  } catch (e) {
    alert(e.message);
  }
}

async function completeJob(jobId) {
  try {
    await api(`/jobs/${jobId}/complete`, { method: 'POST' });
    alert('Job complete भयो!');
    renderMyJobs();
  } catch (e) {
    alert(e.message);
  }
}

// ---------- Init ----------
render();
