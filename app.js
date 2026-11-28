/* CHMSU Mobile Online Enrollment System — front-end only, state saved in localStorage */
const $ = s => document.querySelector(s), app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KEY = 'chmsu-enroll-v1';
const CAMPUSES = ['Talisay', 'Alijis', 'Fortune Towne', 'Binalbagan'];
const USERS = { '2024-00123-TC': { pw: 'chmsu123', name: 'JUAN DELA CRUZ', program: 'BS Information Technology', year: 2, campus: 'Talisay' } };
const PROGRAMS = {
  'College of Computer Studies': ['BS Information Technology', 'BS Information Systems'],
  'College of Engineering': ['BS Computer Engineering', 'BS Electronics Engineering', 'BS Civil Engineering', 'BS Mechanical Engineering', 'BS Electrical Engineering'],
  'College of Business Management & Accountancy': ['BS Accountancy', 'BS Business Administration (Financial Mgmt)', 'BS Business Administration (Marketing Mgmt)', 'BS Entrepreneurship', 'BS Hospitality Management', 'BS Management Accounting', 'BS Office Administration'],
  'College of Arts & Sciences': ['AB English Language', 'AB Social Science', 'BS Psychology', 'BS Applied Mathematics', 'Bachelor of Public Administration'],
  'College of Education': ['BEEd', 'Early Childhood Education', 'Special Needs Education', 'Physical Education', 'BSEd (English)', 'BSEd (Filipino)', 'BSEd (Math)', 'BSEd (Science)', 'BTLEd (Home Economics)', 'BTLEd (Industrial Arts)', 'BTVTED'],
  'College of Industrial Technology': ['BSIT - Automotive', 'BSIT - Computer', 'BSIT - Electrical', 'BSIT - Electronics', 'BSIT - Culinary', 'BSIT - Mechanical', 'BSIT - HVAC/R', 'BSIT - Apparel', 'BSIT - Architectural Drafting'],
  'Other Programs': ['BS Criminology', 'BS Fisheries']
};
const TYPES = [['1', '1st Year', 'Freshman Enrollment'], ['2', '2nd Year', 'Continuing Student'], ['3', '3rd Year', 'Continuing Student'], ['4', '4th Year', 'Graduating Student'], ['irr', 'Irregular', 'Custom Subject Advising']];
const STEPS = [['personal', 'Personal Information', 'personal'], ['osa', 'OSA Clearance', 'osa'], ['clinic', 'Clinic Clearance', 'clinic'], ['registrar', 'Registrar Processing', 'registrar'], ['scholarship', 'Scholarship Verification', 'scholarship'], ['cashier', 'Cashier Verification', 'cashier'], ['final', 'Final Completion', 'review']];
const OSA = {
  1: ['Student Profiling Form', 'Good Moral Certificate', 'Valid ID Holding Picture (or Previous School ID)'],
  23: ['Annual Student Profiling', 'Annual Medical Renewal', 'Student Conduct Clearance', 'Clearance Hold Verification'],
  4: ['Final Student Profiling', 'Exit Counseling', 'Exit Survey', 'Student Organization Accountability Clearance']
};
const CLINIC = ['Medical Health Certificate (University Physician or accredited clinic)', 'Chest X-Ray Results Copy (valid within last 6 months)'];
const REG = {
  1: { docs: ['Form 138 / Report Card', 'PSA Birth Certificate'], flow: ['Pre-Loading of Block Subjects', 'Automated Document Scan', 'Batch Enrollment Tagging', 'Batch COM Release'] },
  reg: { docs: [], flow: ['System Subject Pre-Loading (curriculum, units, class hours)', 'Automated Clearance Verification Scan', 'Batch One-Click Approval Tagging'] },
  irr: { docs: ['Department-Approved Subject Load Slip'], flow: ['Prerequisite & Conflict Audit Scan', 'Manual Load Encoding & Schedule Locking'] }
};
const SCHED = [['IT 101', 'Introduction to Computing', 3, 'MW 8:00-9:30'], ['IT 102', 'Programming Fundamentals', 3, 'TTh 10:00-11:30'], ['GE 1', 'Understanding the Self', 3, 'MW 1:00-2:30'], ['GE 2', 'Readings in Philippine History', 3, 'TTh 1:00-2:30'], ['PE 1', 'Physical Fitness', 2, 'F 8:00-10:00'], ['NSTP 1', 'National Service Training', 3, 'Sat 8:00-11:00']];

let S = load();
function load() { try { return JSON.parse(localStorage[KEY]) || { screen: 'login' }; } catch { return { screen: 'login' }; } }
function save() { localStorage[KEY] = JSON.stringify(S); }
const done = k => !!(S.done && S.done[k]);
const markDone = k => { (S.done ||= {})[k] = true; save(); };
const go = s => { S.screen = s; save(); render(); };
const grp = () => S.type === 'irr' ? 'irr' : S.type === '1' ? 1 : S.type === '4' ? 4 : 23;
const regKey = () => S.type === '1' ? 1 : S.type === 'irr' ? 'irr' : 'reg';
const stepState = i => done(STEPS[i][0]) ? 'done' : STEPS.slice(0, i).every(s => done(s[0])) ? 'act' : 'pend';
const pill = (c, t) => `<span class="pill p-${c}">${t}</span>`;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2200); }
const money = n => '₱' + n.toLocaleString('en-PH', { minimumFractionDigits: 2 });

/* ---------- document upload cards ---------- */
function docList(prefix, titles) {
  S.docs ||= {};
  return titles.map((t, i) => {
    const k = prefix + i, d = S.docs[k];
    const b = !d ? pill('pend', 'PENDING') : d.s === 'review' ? pill('act', 'UNDER REVIEW') : d.s === 'ok' ? pill('done', 'VERIFIED') : pill('bad', 'REJECTED');
    return `<div class="card doc"><div><strong>${esc(t)}</strong><div class="dim">${d ? esc(d.name) : 'No file uploaded'}</div></div>${b}<button class="up" data-act="upload" data-k="${k}" ${d && d.s !== 'bad' ? 'disabled' : ''}>${d && d.s === 'bad' ? 'Re-upload' : 'Upload'}</button></div>`;
  }).join('');
}
const allVerified = (prefix, n) => Array.from({ length: n }, (_, i) => S.docs?.[prefix + i]?.s === 'ok').every(Boolean);
function pickFile(k) {
  const f = $('#file'); f.value = '';
  f.onchange = () => {
    const file = f.files[0]; if (!file) return;
    const bad = file.size > 5 * 1024 * 1024;
    (S.docs ||= {})[k] = { name: file.name, s: bad ? 'bad' : 'review' }; save(); render();
    if (bad) return toast('File too large. Upload a PDF or image under 5 MB.');
    setTimeout(() => { if (S.docs[k]?.s === 'review') { S.docs[k].s = 'ok'; save(); render(); } }, 1500);
  };
  f.click();
}

/* ---------- screens ---------- */
const SCREENS = {
  login: () => `<div class="scroll"><div class="center"><img src="assets/logo.png" alt="CHMSU seal"><h3>CARLOS HILADO MEMORIAL STATE UNIVERSITY</h3><div class="dim">Student Information System</div></div>
    <div class="card" style="margin-top:14px"><h2>Welcome Back</h2><div class="dim">Online Enrollment System</div>
    <label for="campus">Campus</label><select id="campus">${CAMPUSES.map(c => `<option>${c}</option>`).join('')}</select>
    <label for="sid">Student ID Number</label><input id="sid" placeholder="2026-XXXXX" autocomplete="username">
    <label for="pw">Password</label><input id="pw" type="password" autocomplete="current-password">
    <a href="#" data-act="forgot" class="dim">Forgot Password?</a><div class="err" id="err"></div>
    <button class="btn" data-act="login">Login</button><button class="btn org" data-go="freshman">Enroll as Freshman</button></div>
    <p class="dim center">Demo account: 2024-00123-TC / chmsu123</p>
    <p class="dim center">Don't have access? <a href="#" data-act="request" style="color:var(--mint)">Request here</a><br>© 2026 CHMSU Student Information System</p></div>`,

  freshman: () => `<div class="scroll"><h2>Freshman Application Portal</h2><div class="dim">Select your campus and degree program.</div>
    <h3 style="margin-top:14px">Campus</h3>${CAMPUSES.map((c, i) => `<label class="opt ${S.fc === c || (!S.fc && !i) ? 'sel' : ''}" style="margin:0 0 8px;color:var(--text);font-size:14px"><input type="radio" name="fc" value="${c}" ${S.fc === c || (!S.fc && !i) ? 'checked' : ''}> ${c}</label>`).join('')}
    <label for="prog">Degree program</label><select id="prog">${Object.entries(PROGRAMS).map(([c, p]) => `<optgroup label="${esc(c)}">${p.map(x => `<option>${esc(x)}</option>`).join('')}</optgroup>`).join('')}</select>
    <div class="err" id="err"></div><button class="btn" data-act="freshman">Proceed to Personal Information</button></div>`,

  dashboard: () => { const u = S.user, st = S.enrolled ? pill('done', 'ENROLLED') : S.type ? pill('act', 'ENROLLMENT IN PROGRESS') : pill('pend', 'ENROLLMENT NOT STARTED');
    return `<div class="scroll"><div class="card"><div class="dim">Welcome, Student!</div><h2>${esc(u.name || 'New Freshman')}</h2><div class="dim">ID: ${esc(u.id)}<br>${esc(u.program)}, ${esc(yearLabel())}</div></div>
    <div class="card"><h3>2026-2027 Enrollment (1st Semester)</h3>${st}
    ${S.enrolled ? `<button class="btn" data-go="complete">View enrollment summary</button>` : `<button class="btn" data-act="start">${S.type ? 'Continue Enrollment' : 'Start Enrollment'}</button>`}</div>
    ${S.enrolled ? '' : '<div class="alert">Complete all required verification steps before enrollment.</div>'}</div>`; },

  type: () => `<div class="scroll"><h2>What is your current year level?</h2><div class="dim">Choose the option that matches your enrollment.</div><div class="grid" style="margin-top:12px">
    ${TYPES.map(([k, a, b]) => `<div class="opt ${S.pick === k ? 'sel' : ''}" tabindex="0" role="button" data-act="pick" data-k="${k}"><strong>${a}</strong><div class="dim">${b}</div></div>`).join('')}</div>
    <button class="btn" data-act="typeNext" ${S.pick ? '' : 'disabled'}>Continue</button></div>`,

  personal: () => { const i = S.info || {}; const f = (id, l, ro, t = 'text') => `<label for="${id}">${l}</label><input id="${id}" type="${t}" value="${esc(i[id])}" ${ro ? 'readonly' : ''}>`;
    return `<div class="scroll"><h2>Personal Information</h2><div class="dim">Please review and complete your personal information.</div><div class="card">
    ${f('sid', 'Student ID Number', 1)}${f('name', 'Full Name')}${f('age', 'Age', 0, 'number')}
    <label for="gender">Gender</label><select id="gender">${['', 'Male', 'Female', 'Prefer not to say'].map(g => `<option ${i.gender === g ? 'selected' : ''}>${g}</option>`).join('')}</select>
    ${f('email', 'Email Address', 0, 'email')}${f('phone', 'Phone Number', 0, 'tel')}${f('address', 'Permanent Address')}${f('program', 'Course / Program', 1)}${f('ay', 'Academic Year', 1)}${f('sem', 'Semester', 1)}${f('level', 'Year Level', 1)}
    <div class="err" id="err"></div></div><button class="btn" data-act="savePersonal">Save &amp; Continue</button></div>`; },

  tracker: () => `<div class="scroll"><h2>Enrollment Progress</h2><div class="dim">Tap the step that needs action.</div><ul class="tl" style="margin-top:12px">
    ${STEPS.map((s, i) => { const st = stepState(i); return `<li class="${st}" ${st !== 'pend' ? `tabindex="0" data-go="${s[2]}"` : ''}><span class="n"><strong>${String(i + 1).padStart(2, '0')}</strong> ${s[1]}</span>${st === 'done' ? pill('done', '✓ COMPLETED') : st === 'act' ? pill('act', '● ACTION REQUIRED') : pill('pend', '○ PENDING')}</li>`; }).join('')}</ul></div>`,

  osa: () => docScreen('Office of Student Affairs', 'osa', OSA[grp()], 'Submit to OSA', 'Requirements for ' + yearLabel()),
  clinic: () => docScreen('Clinic (Health Services)', 'clinic', CLINIC, 'Submit Health Clearance', 'Required for all students'),
  registrar: () => { const r = REG[regKey()]; const ready = allVerified('registrar', r.docs.length);
    return `<div class="scroll"><h2>Office of the Registrar</h2><div class="dim">${{ 1: 'Freshman pathway', reg: 'Regular student pathway', irr: 'Irregular / transferee pathway' }[regKey()]}</div><div style="margin-top:12px">${docList('registrar', r.docs)}</div>
    <div class="card"><h3>System processing</h3>${r.flow.map((f, i) => `<div class="row"><span>${i + 1}. ${f}</span>${done('registrar') ? pill('done', 'DONE') : pill(ready ? 'act' : 'pend', ready ? 'READY' : 'WAITING')}</div>`).join('')}</div>
    <button class="btn" data-act="submitRegistrar" ${ready && !done('registrar') ? '' : 'disabled'}>Submit to Registrar</button></div>`; },

  scholarship: () => { const s = S.schol || {};
    return `<div class="scroll"><h2>Scholarship Verification</h2><div class="dim">Choose how your fees are covered.</div><div style="margin-top:12px">
    <div class="opt ${s.t === 'fhe' ? 'sel' : ''}" tabindex="0" role="button" data-act="schol" data-k="fhe"><div><strong>Free Higher Education (RA 10931)</strong><div class="dim">Free tuition eligibility</div></div></div>
    <div class="opt ${s.t === 'ext' ? 'sel' : ''}" tabindex="0" role="button" data-act="schol" data-k="ext"><div><strong>External Scholarship</strong><div class="dim">CHED, LGU, DOST and others</div></div></div></div>
    ${s.t === 'fhe' ? `<div class="card">Free tuition eligibility: ${done('scholarship') ? pill('done', 'VERIFIED') : pill('act', 'PENDING VERIFICATION')}</div>` : ''}
    ${s.t === 'ext' ? `<div class="card"><label for="sn">Scholarship name</label><input id="sn" value="${esc(s.name)}" placeholder="CHED, LGU, DOST…"><label for="sp">Provider name</label><input id="sp" value="${esc(s.prov)}">
    <h3 style="margin-top:12px">Award letter</h3>${docList('award', ['Award Letter'])}</div>` : ''}
    <div class="err" id="err"></div><button class="btn" data-act="submitSchol" ${s.t && !done('scholarship') ? '' : 'disabled'}>Submit to Scholarship Office</button></div>`; },

  cashier: () => { const f = fees(); return `<div class="scroll"><h2>Cashier Verification</h2><div class="dim">Your payment assessment.</div><div class="card">
    ${f.map(([l, a]) => `<div class="row"><span>${l}</span><strong>${money(a)}</strong></div>`).join('')}
    <div class="row"><strong>Total due</strong><strong style="color:var(--mint)">${money(f.reduce((t, x) => t + x[1], 0))}</strong></div></div>
    <div class="card" style="border-color:var(--mint)"><strong>FREE TUITION COVERAGE APPLIED</strong><div class="dim">Net Tuition Balance: ₱0.00</div></div>
    <button class="btn" data-act="cashierNext">Proceed to Final Review</button></div>`; },

  review: () => { const i = S.info || {}; return `<div class="scroll"><h2>Final Review</h2><div class="card">
    <div class="row"><span>Name</span><strong>${esc(i.name)}</strong></div><div class="row"><span>ID</span><strong>${esc(i.sid)}</strong></div><div class="row"><span>Program</span><strong>${esc(i.program)}</strong></div><div class="row"><span>Year level</span><strong>${esc(i.level)}</strong></div></div>
    <div class="card"><h3>Verification checklist</h3>${STEPS.slice(0, 6).map(s => `<div class="row"><span>${s[1]}</span>${done(s[0]) ? pill('done', '✓') : pill('bad', 'MISSING')}</div>`).join('')}</div>
    <label style="display:flex;gap:8px;align-items:center;color:var(--text);font-size:14px"><input type="checkbox" id="ok"> I confirm all provided information is correct.</label>
    <button class="btn" id="confirm" data-act="confirm" disabled>Confirm Enrollment</button></div>`; },

  complete: () => { const i = S.info || {}; return `<div class="scroll"><div class="hero"><div class="chk">✓</div><h2>Enrollment Completed!</h2><div class="dim">Your enrollment has been successfully processed.</div></div>
    <div class="card"><div class="row"><span>Student</span><strong>${esc(i.name)}</strong></div><div class="row"><span>Program</span><strong>${esc(i.program)}</strong></div><div class="row"><span>Term</span><strong>2026-2027, 1st Sem</strong></div></div>
    <div class="card"><h3>Certificate of Matriculation</h3><div class="dim">Reference ${esc(S.ref)}</div></div>
    <button class="btn" data-go="com">View COM</button><button class="btn org" data-act="print">Download COM (PDF)</button><button class="btn ghost" data-go="dashboard">Back to Dashboard</button></div>`; },

  com: () => { const i = S.info || {}; const bars = [...S.ref].map(c => `<rect x="${0}" width="0" height="0"/>`).join('');
    let x = 0, svg = [...(S.ref + S.ref)].map(c => { const w = (c.charCodeAt(0) % 3) + 1, r = `<rect x="${x}" y="0" width="${w}" height="30"/>`; x += w + 2; return r; }).join('');
    const units = SCHED.reduce((t, r) => t + r[2], 0);
    return `<div class="scroll"><div class="com" id="com"><div class="top"><strong>CARLOS HILADO MEMORIAL STATE UNIVERSITY</strong><div>Negros Occidental, Philippines</div></div><div class="div"></div><div class="in">
    <h3 style="text-align:center">CERTIFICATE OF MATRICULATION</h3><div style="text-align:center">A.Y. 2026-2027 • 1st Semester</div><br>
    <div><b>Name:</b> ${esc(i.name)}</div><div><b>Student ID:</b> ${esc(i.sid)}</div><div><b>Program:</b> ${esc(i.program)}</div><div><b>Year level:</b> ${esc(i.level)}</div><div><b>Campus:</b> ${esc(S.user.campus)}</div>
    <table><tr><th>Code</th><th>Subject</th><th>Units</th><th>Schedule</th></tr>${SCHED.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}<tr><td colspan="2"><b>Total units</b></td><td colspan="2"><b>${units}</b></td></tr></table>
    <div>Validated: ${new Date(S.enrolledAt).toLocaleDateString('en-PH', { dateStyle: 'long' })}</div>
    <svg viewBox="0 0 ${x} 30" width="180" height="30" style="margin-top:8px"><g fill="#111">${svg}</g></svg><div>${esc(S.ref)}</div></div></div>
    <button class="btn noprint" data-act="print">Download PDF</button><button class="btn ghost noprint" data-go="complete">Close Preview</button></div>`; },

  profile: () => { const u = S.user, i = S.info || {}; return `<div class="scroll"><h2>Profile</h2><div class="card">
    <div class="row"><span>Name</span><strong>${esc(i.name || u.name)}</strong></div><div class="row"><span>ID</span><strong>${esc(u.id)}</strong></div><div class="row"><span>Program</span><strong>${esc(u.program)}</strong></div><div class="row"><span>Campus</span><strong>${esc(u.campus)}</strong></div></div>
    <button class="btn ghost" data-act="reset">Reset enrollment (demo)</button></div>`; }
};
const TITLES = { dashboard: 'Online Enrollment', type: 'Enrollment Type', personal: 'Personal Information', tracker: 'Enrollment Tracker', osa: 'OSA Verification', clinic: 'Clinic Verification', registrar: 'Registrar', scholarship: 'Scholarship', cashier: 'Cashier', review: 'Final Review', complete: 'Enrollment Complete', com: 'Certificate of Matriculation', profile: 'Profile', freshman: 'Freshman Application' };
const BACK = { freshman: 'login', type: 'dashboard', personal: 'type', osa: 'tracker', clinic: 'tracker', registrar: 'tracker', scholarship: 'tracker', cashier: 'tracker', review: 'tracker', com: 'complete' };

function docScreen(title, key, docs, label, sub) {
  return `<div class="scroll"><h2>${title}</h2><div class="dim">${sub}</div><div style="margin-top:12px">${docList(key, docs)}</div>
  <button class="btn" data-act="submitDocs" data-k="${key}" data-n="${docs.length}" ${allVerified(key, docs.length) && !done(key) ? '' : 'disabled'}>${done(key) ? 'Submitted ✓' : label}</button></div>`;
}
function yearLabel() { return S.type === 'irr' ? 'Irregular' : S.type ? TYPES.find(t => t[0] === S.type)[1] + (S.type === '1' ? ' Freshman' : S.type === '4' ? ' Graduating' : ' Regular') : (S.user.year + ' Year'); }
function fees() {
  const f = [['Tuition Fee (RA 10931 Covered)', 0], ['Student Insurance', 150], ['Organizational Fee', 100], ['Miscellaneous Fees', 450], ['Previous Unsettled Balance', 0]];
  if (S.type === '4') f.push(['Graduation Fee', 500], ['Diploma Fee', 800], ['Transcript Clearance Fee', 200]);
  return f;
}

/* ---------- render & events ---------- */
function render() {
  if (!S.user && !['login', 'freshman'].includes(S.screen)) S.screen = 'login';
  const sc = S.screen, bare = sc === 'login';
  const pending = STEPS.filter(s => !done(s[0])).length;
  const hdr = bare ? '' : `<div class="hdr">${BACK[sc] ? '<button class="ib" data-go="' + BACK[sc] + '" aria-label="Back">←</button>' : '<img src="assets/logo.png" alt="">'}<h1>${TITLES[sc]}<small>CHMSU</small></h1>
    ${S.user ? `<button class="ib" data-act="bell" aria-label="Notifications">🔔${S.type && !S.enrolled ? `<span class="badge">${pending}</span>` : ''}</button><button class="out" data-act="logout">Logout</button>` : ''}</div>`;
  const nav = !S.user || bare || sc === 'freshman' ? '' : `<nav class="nav">${[['dashboard', '🏠 Home'], ['tracker', '📝 Enrollment'], ['profile', '👤 Profile']].map(([k, l]) => `<button data-go="${k}" class="${sc === k || (k === 'dashboard' && !['tracker', 'profile'].includes(sc) && 0) ? 'on' : ''}">${l}</button>`).join('')}</nav>`;
  app.innerHTML = hdr + SCREENS[sc]() + nav;
  const ok = $('#ok'); if (ok) ok.onchange = () => $('#confirm').disabled = !ok.checked;
  app.querySelectorAll('input[name=fc]').forEach(r => r.onchange = () => { S.fc = r.value; save(); });
}
const val = id => ($('#' + id)?.value || '').trim();
const err = m => { const e = $('#err'); if (e) e.textContent = m; };
const ACT = {
  login() {
    const u = USERS[val('sid')];
    if (!u || u.pw !== $('#pw').value) return err('Student ID or password is incorrect. Check both and try again.');
    S = { screen: 'dashboard', user: { id: val('sid'), name: u.name, program: u.program, year: u.year, campus: val('campus') || u.campus }, done: {}, docs: {} }; save(); render();
  },
  forgot() { toast('Visit the Registrar or MIS office to reset your password.'); },
  request() { toast('Access requests are handled by the Registrar.'); },
  freshman() {
    S.user = { id: '2026-' + String(Math.floor(Math.random() * 90000) + 10000), name: '', program: val('prog'), year: 1, campus: ($('input[name=fc]:checked') || {}).value || 'Talisay' };
    S.type = '1'; S.done = {}; S.docs = {}; S.info = infoFor(); go('personal');
  },
  start() { S.type ? go('tracker') : go('type'); },
  pick(el) { S.pick = el.dataset.k; save(); render(); },
  typeNext() { S.type = S.pick; S.info = infoFor(S.info); go('personal'); },
  savePersonal() {
    const i = { ...S.info }; ['name', 'age', 'gender', 'email', 'phone', 'address'].forEach(k => i[k] = val(k));
    if (!i.name || !i.age || !i.gender || !i.email || !i.phone || !i.address) return err('Fill in every field before continuing.');
    if (!/^\S+@\S+\.\S+$/.test(i.email)) return err('Enter a valid email address.');
    if (i.age < 15 || i.age > 99) return err('Enter a valid age.');
    S.info = i; S.user.name = i.name.toUpperCase(); markDone('personal'); toast('Personal information saved.'); go('tracker');
  },
  upload(el) { pickFile(el.dataset.k); },
  submitDocs(el) { markDone(el.dataset.k); toast('Submitted. Next step unlocked.'); go('tracker'); },
  submitRegistrar() { markDone('registrar'); toast('Registrar processing complete.'); go('tracker'); },
  schol(el) { S.schol = { ...(S.schol || {}), t: el.dataset.k }; save(); render(); },
  submitSchol() {
    if (S.schol.t === 'ext') {
      S.schol.name = val('sn'); S.schol.prov = val('sp');
      if (!S.schol.name || !S.schol.prov) { save(); return err('Enter the scholarship and provider name.'); }
      if (S.docs?.award0?.s !== 'ok') return err('Upload your award letter and wait for it to be verified.');
    }
    markDone('scholarship'); toast('Scholarship verified.'); go('tracker');
  },
  cashierNext() { markDone('cashier'); go('review'); },
  confirm() {
    if (!STEPS.slice(0, 6).every(s => done(s[0]))) return toast('Complete every step first.');
    S.enrolled = true; S.enrolledAt = Date.now(); S.ref = 'COM-2026-' + Math.random().toString(36).slice(2, 8).toUpperCase(); markDone('final'); go('complete');
  },
  print() { go('com'); setTimeout(() => window.print(), 100); },
  bell() { toast(S.enrolled ? 'You are enrolled. No pending actions.' : 'Complete all required verification steps before enrollment.'); },
  logout() { if (confirm('Log out of your account?')) { const keep = S.enrolled || S.type; S = { screen: 'login' }; save(); render(); } },
  reset() { if (confirm('Clear all enrollment progress?')) { S = { screen: 'dashboard', user: S.user }; S.done = {}; S.docs = {}; save(); render(); } }
};
function infoFor(old = {}) {
  const u = S.user;
  return { ...old, sid: u.id, name: old.name || u.name, program: u.program, ay: '2026-2027', sem: '1st Semester', level: yearLabel() };
}
document.addEventListener('click', e => {
  const el = e.target.closest('[data-go],[data-act]'); if (!el || el.disabled) return;
  e.preventDefault();
  if (el.dataset.go) return go(el.dataset.go);
  ACT[el.dataset.act]?.(el);
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[tabindex][data-go],[tabindex][data-act]')) e.target.click(); });
render();
