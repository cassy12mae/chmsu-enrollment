/* Supabase layer: overrides the local-only pieces of app.js (login, saving, uploads). */
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const mail = id => id.toLowerCase() + '@students.chmsu.edu.ph';
let pushTimer;

save = function () {
  localStorage[KEY] = JSON.stringify({ screen: S.screen, pick: S.pick, fc: S.fc });
  clearTimeout(pushTimer); pushTimer = setTimeout(push, 400);
};
async function push() {
  if (!S.user?.uid) return;
  const { error } = await sb.from('enrollments').upsert({
    user_id: S.user.uid, type: S.type || null, info: S.info || null, done: S.done || {}, schol: S.schol || null,
    enrolled: !!S.enrolled, enrolled_at: S.enrolledAt ? new Date(S.enrolledAt).toISOString() : null, ref: S.ref || null, updated_at: new Date().toISOString()
  });
  if (error) toast('Could not save your progress. Check your connection.');
}
async function hydrate(user) {
  const { data: p } = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle();
  if (!p) { await sb.auth.signOut(); S = { screen: 'login' }; render(); return err('No student profile found for this account. Contact the Registrar.'); }
  const { data: e } = await sb.from('enrollments').select('*').eq('user_id', user.id).maybeSingle();
  const { data: d } = await sb.from('documents').select('*').eq('user_id', user.id);
  const screen = ['freshman', 'login'].includes(S.screen) ? 'dashboard' : S.screen;
  S = { screen, pick: S.pick, user: { uid: user.id, id: p.student_id, name: p.name, program: p.program, year: p.year, campus: p.campus },
    type: e?.type || undefined, info: e?.info || undefined, done: e?.done || {}, schol: e?.schol || undefined, enrolled: e?.enrolled,
    enrolledAt: e?.enrolled_at ? Date.parse(e.enrolled_at) : undefined, ref: e?.ref || undefined,
    docs: Object.fromEntries((d || []).map(r => [r.key, { name: r.file_name, s: r.status, path: r.path }])) };
  render();
}

ACT.login = async () => {
  const id = val('sid'), pw = $('#pw').value;
  if (!id || !pw) return err('Enter your Student ID and password.');
  const { data, error } = await sb.auth.signInWithPassword({ email: mail(id), password: pw });
  if (error) return err('Student ID or password is incorrect. Check both and try again.');
  S = { screen: 'dashboard' }; await hydrate(data.user);
};
const freshman0 = SCREENS.freshman;
SCREENS.freshman = () => freshman0().replace('<div class="err" id="err">', '<label for="fpw">Create a password (6+ characters)</label><input id="fpw" type="password" autocomplete="new-password"><div class="err" id="err">');
ACT.freshman = async () => {
  const pw = $('#fpw').value; if (pw.length < 6) return err('Use a password with at least 6 characters.');
  const sid = '2026-' + String(Math.floor(Math.random() * 90000) + 10000), campus = ($('input[name=fc]:checked') || {}).value || 'Talisay';
  const { data, error } = await sb.auth.signUp({ email: mail(sid), password: pw, options: { data: { student_id: sid, name: '', program: val('prog'), year: 1, campus } } });
  if (error || !data.session) return err(error ? error.message : 'Sign-up needs "Confirm email" turned off in Supabase Auth settings.');
  await hydrate(data.user);
  S.type = '1'; S.info = infoFor(); save(); alert('Your Student ID is ' + sid + '. Keep it. You need it to log in.'); go('personal');
};
ACT.logout = async () => { if (confirm('Log out of your account?')) { await sb.auth.signOut(); S = { screen: 'login' }; render(); } };
ACT.reset = async () => {
  if (!confirm('Clear all enrollment progress?')) return;
  const paths = Object.values(S.docs || {}).map(d => d.path).filter(Boolean);
  if (paths.length) await sb.storage.from('documents').remove(paths);
  await sb.from('documents').delete().eq('user_id', S.user.uid);
  await sb.from('enrollments').delete().eq('user_id', S.user.uid);
  Object.assign(S, { type: undefined, info: undefined, done: {}, docs: {}, schol: undefined, enrolled: false, ref: undefined, screen: 'dashboard' }); render();
};
pickFile = function (k) {
  const f = $('#file'); f.value = '';
  f.onchange = async () => {
    const file = f.files[0]; if (!file) return;
    (S.docs ||= {});
    if (file.size > 5 * 1024 * 1024) { S.docs[k] = { name: file.name, s: 'bad' }; render(); return toast('File too large. Upload a PDF or image under 5 MB.'); }
    const path = `${S.user.uid}/${k}-${Date.now()}-${file.name.replace(/[^\w.-]/g, '_')}`;
    S.docs[k] = { name: file.name, s: 'review', path }; render();
    const up = await sb.storage.from('documents').upload(path, file);
    if (up.error) { S.docs[k].s = 'bad'; render(); return toast('Upload failed. Try again.'); }
    await sb.from('documents').upsert({ user_id: S.user.uid, key: k, file_name: file.name, path, status: 'review' }, { onConflict: 'user_id,key' });
    // Demo auto-verification. In production an office account sets this status instead.
    setTimeout(async () => {
      if (S.docs[k]?.path !== path) return;
      S.docs[k].s = 'ok'; await sb.from('documents').update({ status: 'ok' }).match({ user_id: S.user.uid, key: k }); render();
    }, 1500);
  };
  f.click();
};
sb.auth.getSession().then(({ data }) => data.session ? hydrate(data.session.user) : render());
