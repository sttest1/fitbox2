// ==========================================
// پنل دوره پولی فیت‌باکس
// محتوا از سرور (/api/paid-course) می‌آید و فقط برای اشتراک فعال داده می‌شود.
// مسیرها نسبت به courses/pro/pro.html هستند.
// ==========================================
const API_BASE = 'https://fitbox.pythonanywhere.com';
const LOGIN_URL = '../../login/login.html';
const RING_KEY = 'fitbox_paid_progress';

const fa = n => Number(n).toLocaleString('fa-IR');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = id => document.getElementById(id);

// ---------- وضعیت صفحه ----------
let data = null;
const ui = { tab: 'diet', dietId: null, dietDay: 0, exId: null };

// روز هفته به‌ترتیب ایرانی: شنبه = ۰ ... جمعه = ۶
const todayIdx = (new Date().getDay() + 1) % 7;

// ---------- ثبت پیشرفت روزانه ----------
function todayStr() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function progressKey() {
    let email = '';
    try { email = localStorage.getItem('fitbox_email') || ''; } catch (e) {}
    return RING_KEY + ':' + email;
}

function loadProgress() {
    try {
        const p = JSON.parse(localStorage.getItem(progressKey()));
        if (p && p.date === todayStr()) return p;
    } catch (e) {}
    return { date: todayStr(), meals: {}, ex: {} };
}

let progress = loadProgress();

function saveProgress() {
    try { localStorage.setItem(progressKey(), JSON.stringify(progress)); } catch (e) {}
}

// ---------- نمایش یکی از حالت‌های صفحه ----------
function showView(name) {
    ['loading', 'login', 'locked', 'active'].forEach(v => $('view-' + v).classList.toggle('hidden', v !== name));
}

function setAuthButton() {
    let name = null;
    try { name = localStorage.getItem('fitbox_user'); } catch (e) {}
    const btn = $('user-auth-btn');
    if (name) btn.lastElementChild.textContent = name + ' (حساب من)';
}

// ---------- گرفتن محتوا از سرور ----------
async function init() {
    setAuthButton();
    let token = null;
    try { token = localStorage.getItem('fitbox_token'); } catch (e) {}
    if (!token) { showView('login'); return; }

    let res;
    try {
        res = await fetch(API_BASE + '/api/paid-course', {
            headers: { 'Authorization': 'Bearer ' + token }
        });
    } catch (e) {
        $('view-loading').innerHTML = `
            <div class="text-5xl">📡</div>
            <p class="text-slate-700 text-sm mt-4 font-bold">ارتباط با سرور برقرار نشد</p>
            <p class="text-slate-400 text-xs mt-1">مطمئن شو سرور پایتون روشن است و بعد دوباره امتحان کن.</p>
            <button onclick="location.reload()" class="mt-5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 py-2.5 rounded-xl text-xs cursor-pointer">تلاش دوباره</button>`;
        return;
    }

    if (res.status === 401) {
        ['fitbox_token', 'fitbox_user', 'fitbox_email'].forEach(k => {
            try { localStorage.removeItem(k); } catch (e) {}
        });
        showView('login');
        return;
    }

    if (res.status === 403) {
        showView('locked');
        return;
    }

    if (!res.ok) {
        $('view-loading').innerHTML = '<p class="text-rose-600 text-sm font-bold">خطا در دریافت دوره؛ کمی بعد دوباره امتحان کن.</p>';
        return;
    }

    data = await res.json();
    ui.dietId = data.diet_programs[0] && data.diet_programs[0].id;
    ui.exId = data.exercise_programs[0] && data.exercise_programs[0].id;
    ui.dietDay = todayIdx;

    renderAll();
    showView('active');
}

// ==========================================
// رندر
// ==========================================
function dietProg() {
    return data.diet_programs.find(p => p.id === ui.dietId);
}

function exProg() {
    return data.exercise_programs.find(p => p.id === ui.exId);
}

function mealsDoneToday() {
    const p = dietProg();
    if (!p) return [0, 0];
    const day = p.days[todayIdx];
    const done = day.meals.filter(m => progress.meals[`${p.id}|${todayIdx}|${m.id}`]).length;
    return [done, day.meals.length];
}

function exDoneOf(p) {
    return (progress.ex[p.id] || []).filter(i => i < p.exercises.length);
}

function renderAll() {
    renderHero();
    renderStats();
    renderMainTabs();
    renderDiet();
    renderExercise();
    applyTab();
}

// ----- بنر و اعتبار -----
function renderHero() {
    $('hero-name').textContent = data.name;
    $('hero-date').textContent = new Date().toLocaleDateString('fa-IR', {
        weekday: 'long',
        day: 'numeric',
        month: 'long'
    });

    $('hero-subs').innerHTML = data.subscriptions.map(s =>
        `<span class="inline-flex items-center gap-1.5 bg-white/10 border border-white/10 text-xs font-bold px-3 py-1.5 rounded-full"><span>${esc(s.icon)}</span><span>${esc(s.title)}</span></span>`
    ).join('');

    const main = data.subscriptions.reduce((a, b) =>
        (b.expires_at > a.expires_at ? b : a)
    );

    const left = Math.max(0, Math.ceil((main.expires_at - data.now) / 86400));
    const total = Math.max(1, main.expires_at - main.created_at);
    const used = Math.min(1, Math.max(0, (data.now - main.created_at) / total));

    $('days-left').textContent = fa(left);
    $('days-bar').style.width = Math.round(used * 100) + '%';
    $('days-hint').textContent = 'تا ' + new Date(main.expires_at * 1000).toLocaleDateString('fa-IR') + ' فعال است';
}

function statCard(icon, label, value, sub) {
    return `<div class="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 flex items-center gap-3">
        <div class="w-11 h-11 shrink-0 rounded-xl bg-emerald-50 flex items-center justify-center text-xl">${icon}</div>
        <div class="min-w-0">
            <div class="text-[11px] text-slate-400 font-bold">${label}</div>
            <div class="font-black text-slate-800 text-sm truncate">${value}</div>
            ${sub ? `<div class="text-[10px] text-slate-400">${sub}</div>` : ''}
        </div>
    </div>`;
}

function renderStats() {
    const dp = dietProg();
    const [md, mt] = mealsDoneToday();
    const day = dp ? dp.days[todayIdx] : null;
    const exTotal = data.has_exercise
        ? data.exercise_programs.reduce((n, p) => n + p.exercises.length, 0)
        : 0;
    const exDone = data.has_exercise
        ? data.exercise_programs.reduce((n, p) => n + exDoneOf(p).length, 0)
        : 0;

    $('today-stats').innerHTML = [
        statCard('📅', 'امروز', esc(dp ? dp.days[todayIdx].day : ''), 'برنامه روز جاری'),
        statCard('🍽️', 'وعده‌های امروز', `${fa(md)} از ${fa(mt)}`, dp ? esc(dp.title) : ''),
        statCard('⚡', 'کالری امروز', day ? `${fa(day.kcal)} kcal` : '—', 'تقریبی'),
        data.has_exercise
            ? statCard('🏋️', 'حرکات امروز', `${fa(exDone)} از ${fa(exTotal)}`, 'در هر ۳ دوره')
            : statCard('🔒', 'حرکات پیشرفته', 'قفل', 'با دوره جامع باز می‌شود')
    ].join('');
}

// ----- تب‌های اصلی -----
function renderMainTabs() {
    const tab = (id, icon, title, sub, locked) => {
        const active = ui.tab === id;
        const cls = active
            ? 'border-emerald-500 bg-emerald-50/70 text-emerald-900 ring-2 ring-emerald-500/20 shadow-sm'
            : 'border-slate-200 bg-white text-slate-600 hover:border-emerald-300';

        return `<button type="button" data-tab="${id}" aria-pressed="${active}" class="border-2 rounded-2xl p-3.5 text-right transition cursor-pointer ${cls}">
            <div class="font-bold text-sm">${icon} ${title} ${locked ? '🔒' : ''}</div>
            <div class="text-[11px] opacity-70 mt-0.5">${sub}</div>
        </button>`;
    };

    $('main-tabs').innerHTML =
        tab('diet', '🥗', 'برنامه غذایی', `${fa(data.diet_programs.length)} سری ۷ روزه`, false) +
        tab('exercise', '🏋️', 'حرکات پیشرفته', data.has_exercise ? `${fa(data.exercise_programs.length)} دوره ۴ هفته‌ای` : 'ویژه دوره جامع', !data.has_exercise);
}

function applyTab() {
    $('panel-diet').classList.toggle('hidden', ui.tab !== 'diet');
    $('panel-exercise').classList.toggle('hidden', ui.tab !== 'exercise');
    renderMainTabs();
}

// ----- برنامه غذایی -----
function renderDiet() {
    $('diet-program-cards').innerHTML = data.diet_programs.map((p, i) => {
        const active = p.id === ui.dietId;
        return `<button type="button" data-diet="${p.id}" aria-pressed="${active}"
            class="pc-card pc-rise text-right bg-white rounded-3xl border-2 p-5 cursor-pointer ${active ? 'border-emerald-500 ring-2 ring-emerald-500/20 shadow-lg' : 'border-slate-100 hover:border-emerald-300 shadow-md'}" style="animation-delay:${i * 70}ms">
            <div class="flex items-center justify-between gap-2 mb-3">
                <div class="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-2xl">${p.icon}</div>
                <span class="bg-orange-100 text-orange-700 text-[11px] font-bold px-2.5 py-1 rounded-full">${esc(p.badge)}</span>
            </div>
            <h3 class="font-black text-slate-800">${esc(p.title)}</h3>
            <div class="flex flex-wrap gap-2 mt-2 text-[11px] font-bold text-slate-500">
                <span>⚡ حدود ${fa(p.kcal)} kcal</span><span>💰 ${esc(p.budget)}</span>
            </div>
            ${active ? '<div class="text-emerald-600 text-[11px] font-black mt-3">✓ برنامه فعلی شما</div>' : '<div class="text-slate-400 text-[11px] font-bold mt-3">برای انتخاب بزن</div>'}
        </button>`;
    }).join('');

    renderDietDetail();
}

function renderDietDetail() {
    const p = dietProg();
    if (!p) return;
    const day = p.days[ui.dietDay];
    const doneCount = day.meals.filter(m => progress.meals[`${p.id}|${ui.dietDay}|${m.id}`]).length;
    const pct = Math.round(doneCount / day.meals.length * 100);

    const dayTabs = p.days.map((d, i) => {
        const isActive = i === ui.dietDay;
        return `<button type="button" data-day="${i}" class="shrink-0 min-w-[5rem] relative font-bold py-2.5 px-3 rounded-xl text-xs transition cursor-pointer ${isActive ? 'bg-emerald-600 text-white shadow-sm' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'}">
            ${esc(d.day)}${i === todayIdx ? '<span class="block text-[9px] font-bold ' + (isActive ? 'text-emerald-100' : 'text-orange-500') + '">امروز</span>' : ''}
        </button>`;
    }).join('');

    const meals = day.meals.map(m => {
        const done = !!progress.meals[`${p.id}|${ui.dietDay}|${m.id}`];
        return `<label class="flex items-start gap-3 p-4 rounded-2xl border-2 cursor-pointer transition ${done ? 'border-emerald-300 bg-emerald-50/70' : 'border-slate-100 bg-white hover:border-emerald-200'}">
            <input type="checkbox" data-meal="${m.id}" ${done ? 'checked' : ''} class="mt-1 w-5 h-5 accent-emerald-600 cursor-pointer shrink-0">
            <div class="flex-1 min-w-0">
                <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-black text-slate-500">${m.icon} ${esc(m.slot)}</span>
                    <span class="text-[11px] font-bold text-orange-600 bg-orange-50 rounded-full px-2 py-0.5 whitespace-nowrap">${fa(m.kcal)} kcal</span>
                </div>
                <p class="text-sm leading-relaxed mt-1.5 ${done ? 'text-slate-500 line-through decoration-emerald-400' : 'text-slate-800'} font-medium">${esc(m.title)}</p>
            </div>
        </label>`;
    }).join('');
        $('diet-detail').innerHTML = `
    <div class="grid lg:grid-cols-3 gap-6 items-start">
        <div class="lg:col-span-2 space-y-5 min-w-0">
            <div class="bg-white rounded-3xl border border-slate-100 shadow-md p-6">
                <div class="flex flex-wrap items-center gap-2 mb-3">
                    <span class="text-2xl">${p.icon}</span>
                    <h3 class="font-black text-slate-800 text-lg">${esc(p.title)}</h3>
                </div>
                <p class="text-slate-600 text-sm leading-relaxed">${esc(p.summary)}</p>
                <div class="flex flex-wrap gap-2 mt-4 text-xs font-bold text-slate-600">
                    <span class="bg-slate-50 border border-slate-200 rounded-full px-3 py-1.5">⚡ حدود ${fa(p.kcal)} کالری در روز</span>
                    <span class="bg-slate-50 border border-slate-200 rounded-full px-3 py-1.5">🥚 پروتئین ${esc(p.protein)}</span>
                    <span class="bg-slate-50 border border-slate-200 rounded-full px-3 py-1.5">💰 ${esc(p.budget)}</span>
                </div>
            </div>

            <div class="pc-scroll flex gap-2 overflow-x-auto pb-1">${dayTabs}</div>

            <div class="bg-slate-50 rounded-3xl border border-slate-200/80 p-5">
                <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <div>
                        <div class="font-black text-slate-800">برنامه ${esc(day.day)}${ui.dietDay === todayIdx ? ' <span class="text-orange-500 text-xs">(امروز)</span>' : ''}</div>
                        <div class="text-xs text-slate-500 mt-0.5">جمع کالری: <b class="text-slate-700">${fa(day.kcal)} kcal</b></div>
                    </div>
                    <div class="w-40">
                        <div class="flex justify-between text-[11px] font-bold text-slate-500 mb-1"><span>پیشرفت امروز</span><span>${fa(doneCount)} از ${fa(day.meals.length)}</span></div>
                        <div class="h-2 bg-slate-200 rounded-full overflow-hidden"><div class="pc-bar h-full bg-emerald-500 rounded-full" style="width:${pct}%"></div></div>
                    </div>
                </div>
                <div class="grid sm:grid-cols-2 gap-3">${meals}</div>
            </div>
        </div>

        <aside class="space-y-5 min-w-0">
            <div class="bg-white rounded-3xl border border-slate-100 shadow-md p-6">
                <h4 class="font-black text-slate-800 text-sm mb-3">🛒 لیست خرید این برنامه</h4>
                <ul class="grid grid-cols-2 gap-x-3 gap-y-2 text-xs text-slate-600">
                    ${p.shopping.map(s => `<li class="flex gap-1.5 items-start"><span class="text-emerald-500">●</span><span>${esc(s)}</span></li>`).join('')}
                </ul>
            </div>
            <div class="bg-orange-50 border border-orange-200 rounded-3xl p-6">
                <h4 class="font-black text-orange-900 text-sm mb-3">💡 نکات اجرایی</h4>
                <ul class="space-y-2.5 text-xs text-orange-950 leading-relaxed">
                    ${p.tips.map(t => `<li class="flex gap-2"><span>✔</span><span>${esc(t)}</span></li>`).join('')}
                </ul>
            </div>
        </aside>
    </div>`;
}

// ----- حرکات پیشرفته -----
function metaChips(ex) {
    const side = ex.perSide ? ' (هر طرف)' : '';
    const c = [];
    if (ex.reps) c.push(['🔁', `${fa(ex.sets)} ست × ${fa(ex.reps)} تکرار${side}`]);
    else if (ex.hold) c.push(['⏱', `${fa(ex.sets)} ست × ${fa(ex.hold)} ثانیه${side}`]);
    if (ex.holdPerRep) c.push(['✋', `${fa(ex.holdPerRep)} ثانیه مکث در هر تکرار`]);
    if (ex.rest) c.push(['😮‍💨', `استراحت ${fa(ex.rest)} ثانیه`]);
    return c.map(([i, t]) => `<span class="inline-flex items-center gap-1.5 bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold px-3 py-1.5 rounded-full"><span>${i}</span><span>${t}</span></span>`).join('');
}

function exerciseCard(p, ex, i) {
    const steps = ex.steps.map((s, k) => `
        <li class="flex gap-3 items-start">
            <span class="w-6 h-6 shrink-0 rounded-full bg-emerald-100 text-emerald-700 text-xs font-black flex items-center justify-center mt-0.5">${fa(k + 1)}</span>
            <span class="text-slate-700 text-sm leading-relaxed">${esc(s)}</span>
        </li>`).join('');

    const timerLabel = ex.hold ? `⏱ تایمر ${fa(ex.hold)} ثانیه${ex.perSide ? ' (هر طرف)' : ''}` : '';
    const timerBtn = ex.hold ? `<button type="button" data-timer="${i}" data-label="${timerLabel}" class="timer-btn bg-slate-900 hover:bg-slate-700 text-white font-bold px-5 py-3 rounded-2xl text-sm transition cursor-pointer">${timerLabel}</button>` : '';
    const done = exDoneOf(p).includes(i);

    return `
    <article id="card-${i}" class="pc-card pc-rise bg-white rounded-3xl border-2 ${done ? 'border-emerald-400' : 'border-slate-100'} shadow-md overflow-hidden" style="animation-delay:${i * 70}ms">
        <div class="grid md:grid-cols-5">
            <div class="md:col-span-3 order-2 md:order-1 p-6 md:p-8">
                <div class="flex items-start justify-between gap-4 mb-4">
                    <div>
                        <h3 class="text-xl font-black text-slate-800">${esc(ex.name)}</h3>
                        <span dir="ltr" class="block text-right text-xs text-slate-400 font-medium mt-0.5">${esc(ex.latin)}</span>
                    </div>
                    <div class="w-11 h-11 shrink-0 rounded-2xl text-white font-black text-lg flex items-center justify-center shadow-lg ${done ? 'bg-emerald-500 shadow-emerald-500/30' : 'bg-orange-500 shadow-orange-500/30'}">${done ? '✓' : fa(i + 1)}</div>
                </div>
                <div class="flex flex-wrap gap-2 mb-4">${metaChips(ex)}</div>
                <p class="text-xs text-slate-500 mb-4"><b class="text-slate-700">🎯 عضلات درگیر:</b> ${esc(ex.muscles)}</p>
                <ol class="space-y-3 mb-5">${steps}</ol>
                <div class="grid sm:grid-cols-2 gap-3 mb-6">
                    <div class="bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 text-xs leading-relaxed text-emerald-900"><b>💡 نکته:</b> ${esc(ex.tip)}</div>
                    <div class="bg-orange-50 border border-orange-200 rounded-2xl p-3.5 text-xs leading-relaxed text-orange-900"><b>⚠️ اشتباه رایج:</b> ${esc(ex.mistake)}</div>
                </div>
                <div class="flex flex-wrap items-center gap-3">
                    <button type="button" data-done="${i}" aria-pressed="${done}" class="font-bold px-5 py-3 rounded-2xl text-sm transition cursor-pointer ${done ? 'bg-emerald-50 text-emerald-700 border-2 border-emerald-300 hover:bg-emerald-100' : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-600/20'}">${done ? '✓ انجام شد (برای لغو بزن)' : '✔ انجام دادم'}</button>
                    ${timerBtn}
                </div>
            </div>
            <div class="md:col-span-2 order-1 md:order-2 relative bg-slate-900 aspect-video md:aspect-auto md:min-h-[320px] overflow-hidden" id="media-${i}">
                <div class="video-placeholder absolute inset-0 bg-gradient-to-br from-emerald-900 via-slate-900 to-slate-900 flex flex-col items-center justify-center text-center px-6">
                    <span class="absolute -bottom-8 -left-2 text-[9rem] font-black text-white/5 leading-none select-none" aria-hidden="true">${fa(i + 1)}</span>
                    <div class="relative w-16 h-16 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-2xl text-white mb-3">▶</div>
                    <p class="relative text-slate-300 text-xs leading-relaxed">ویدیوی آموزشی «${esc(ex.name)}»<br>به‌زودی اضافه می‌شود</p>
                </div>
                <span class="absolute top-3 right-3 bg-black/40 backdrop-blur-sm text-white text-[11px] font-bold px-3 py-1 rounded-full z-10">حرکت ${fa(i + 1)} از ${fa(p.exercises.length)}</span>
            </div>
        </div>
    </article>`;
}

// ویدیو: فایل را در courses/pro/videos/ با نام «شناسه-شماره» بگذار
function mountMedia(p, ex, i) {
    const box = $('media-' + i);
    if (!box) return;

    if (ex.embed) {
        const f = document.createElement('iframe');
        f.src = ex.embed;
        f.title = ex.name;
        f.allowFullscreen = true;
        f.setAttribute('loading', 'lazy');
        f.className = 'absolute inset-0 w-full h-full border-0 bg-black';
        box.appendChild(f);
        box.querySelector('.video-placeholder').classList.add('hidden');
        return;
    }

    const base = `videos/${p.id}-${i + 1}`;
    const urls = ex.video ? [ex.video] : [base + '.mp4', base + '.webm'];

    const tryNext = k => {
        if (k >= urls.length) {
            mountImage(box, p, ex, i);
            return;
        }

        const v = document.createElement('video');
        v.controls = true;
        v.preload = 'metadata';
        v.playsInline = true;
        v.className = 'absolute inset-0 w-full h-full object-contain bg-black';

        v.addEventListener('loadedmetadata', () => {
            if (!box.isConnected) return;
            box.querySelector('.video-placeholder').classList.add('hidden');
            box.appendChild(v);
        });

        v.addEventListener('error', () => tryNext(k + 1));
        v.src = urls[k];
    };

    tryNext(0);
}

function renderExercise() {
    if (!data.has_exercise) {
        $('exercise-open').classList.add('hidden');
        $('exercise-locked').classList.remove('hidden');
        $('exercise-locked').innerHTML = `
        <div class="bg-slate-900 text-white rounded-3xl p-8 md:p-12 text-center relative overflow-hidden shadow-xl">
            <div class="absolute -left-12 -top-12 w-56 h-56 rounded-full bg-orange-500/10"></div>
            <div class="relative max-w-xl mx-auto">
                <div class="text-5xl mb-3">🔒</div>
                <h2 class="font-black text-xl md:text-2xl">حرکات اصلاحی پیشرفته ویژه «دوره جامع» است</h2>
                <p class="text-slate-300 text-sm mt-3 leading-relaxed">اشتراک فعلی شما فقط برنامه‌های غذایی را باز کرده است. با ارتقا به دوره جامع، ۳ دوره تمرین پیشرفته قوز پشت، گودی کمر و زانو همراه با برنامه پیشرفت ۴ هفته‌ای باز می‌شود.</p>
                <a href="../../main.html#courses" class="inline-block mt-6 bg-orange-500 hover:bg-orange-600 text-white font-bold px-7 py-3.5 rounded-2xl text-sm shadow-lg shadow-orange-500/30 transition">ارتقا به دوره جامع 🔥</a>
            </div>
        </div>`;
        return;
    }

    $('exercise-locked').classList.add('hidden');
    $('exercise-open').classList.remove('hidden');

    $('ex-program-cards').innerHTML = data.exercise_programs.map((p, i) => {
        const active = p.id === ui.exId;
        const n = exDoneOf(p).length;

        return `<button type="button" data-ex="${p.id}" aria-pressed="${active}"
            class="pc-card pc-rise text-right bg-white rounded-3xl border-2 p-5 cursor-pointer ${active ? 'border-emerald-500 ring-2 ring-emerald-500/20 shadow-lg' : 'border-slate-100 hover:border-emerald-300 shadow-md'}" style="animation-delay:${i * 70}ms">
            <div class="flex items-center justify-between gap-2 mb-3">
                <div class="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-2xl">${p.icon}</div>
                <span class="bg-orange-100 text-orange-700 text-[11px] font-bold px-2.5 py-1 rounded-full">${esc(p.badge)}</span>
            </div>
            <h3 class="font-black text-slate-800">${esc(p.title)}</h3>
            <div class="flex flex-wrap gap-3 mt-2 text-[11px] font-bold text-slate-500">
                <span>⏱ ${fa(p.minutes)} دقیقه</span><span>🎬 ${fa(p.exercises.length)} حرکت</span>
                <span class="${n === p.exercises.length ? 'text-emerald-600' : ''}">پیشرفت امروز: ${fa(n)}/${fa(p.exercises.length)}</span>
            </div>
            <div class="bg-slate-50 rounded-2xl p-3.5 mt-4 border border-slate-100">
                <div class="text-[11px] font-bold text-slate-700 mb-2">📋 شامل ${fa(p.exercises.length)} حرکت اصلاحی:</div>
                <ul class="space-y-1 text-xs text-slate-600">
                    ${p.exercises.map((ex, k) => `<li class="truncate">• ${fa(k + 1)}. ${esc(ex.name)} <span class="text-[10px] text-slate-400">(${esc(ex.latin)})</span></li>`).join('')}
                </ul>
            </div>
        </button>`;
    }).join('');

    renderExerciseDetail();
}
function renderExerciseDetail() {
    const p = exProg();
    if (!p) return;

    stopTimer();

    $('ex-detail').innerHTML = `
        <div class="bg-white rounded-3xl border border-slate-100 shadow-md p-6 md:p-8">
            <div class="grid md:grid-cols-5 gap-6">
                <div class="md:col-span-3">
                    <h3 class="font-black text-slate-800 text-xl">${p.icon} ${esc(p.title)}</h3>
                    <p class="text-slate-600 text-sm leading-relaxed mt-2">${esc(p.summary)}</p>
                    <div class="mt-4 bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 text-xs text-emerald-900 leading-relaxed"><b>🔥 گرم کردن (قبل از شروع):</b> ${esc(p.warmup)}</div>
                </div>
                <div class="md:col-span-2 bg-slate-50 border border-slate-200 rounded-2xl p-4">
                    <div class="font-black text-slate-800 text-sm mb-2.5">📈 برنامه پیشرفت ۴ هفته‌ای</div>
                    <ol class="space-y-2 text-xs text-slate-600 leading-relaxed">
                        ${p.progression.map(t => `<li class="flex gap-2"><span class="text-emerald-500">●</span><span>${esc(t)}</span></li>`).join('')}
                    </ol>
                </div>
            </div>
        </div>
        <div class="flex items-center justify-between mt-6 mb-4 flex-wrap gap-2">
            <h3 class="font-black text-slate-800 text-lg">حرکات این دوره</h3>
            <span class="text-xs font-bold text-slate-500" id="ex-progress-text"></span>
        </div>
        <div id="ex-list" class="space-y-6">${p.exercises.map((ex, i) => exerciseCard(p, ex, i)).join('')}</div>`;

    p.exercises.forEach((ex, i) => mountMedia(p, ex, i));
    updateExProgress();
}

function updateExProgress() {
    const p = exProg();
    const el = $('ex-progress-text');
    if (p && el) el.textContent = `پیشرفت امروز: ${fa(exDoneOf(p).length)} از ${fa(p.exercises.length)}`;
}

// ==========================================
// نمایش عکس حرکات دوره Pro - اصلاح‌شده
// ==========================================
function mountImage(box, p, ex, i) {
    const img = new Image();

    img.alt = 'آموزش تصویری ' + ex.name;
    img.className = 'block w-full h-auto rounded-2xl';

    // شناسه‌های برنامه Pro به نام واقعی عکس‌ها تبدیل می‌شوند
    const imageIds = {
        'adv-neck': 'neck',
        'adv-back': 'back',
        'adv-knee': 'knee'
    };

    const imageId = imageIds[p.id] || p.id;

    const imagePath = ex.image || `images/${imageId}-${i + 1}.jpg`;

    img.addEventListener('load', () => {
        if (!box.isConnected) return;

        const link = document.createElement('a');
        link.href = img.src;
        link.target = '_blank';
        link.className = 'block w-full';
        link.appendChild(img);

        box.classList.remove(
            'bg-slate-900',
            'aspect-video',
            'md:aspect-auto',
            'md:min-h-[320px]'
        );

        box.classList.add('bg-white', 'flex', 'items-center', 'p-3');
        box.replaceChildren(link);
    });

    img.addEventListener('error', () => {
        console.error('تصویر پیدا نشد:', imagePath);
    });

    img.src = imagePath;
}

// ---------- تایمر ----------
let timer = null;

function stopTimer() {
    if (!timer) return;

    clearInterval(timer.id);

    if (timer.btn.isConnected) {
        timer.btn.textContent = timer.btn.dataset.label;
        timer.btn.classList.remove('bg-orange-500');
        timer.btn.classList.add('bg-slate-900');
    }

    timer = null;
}

function startTimer(btn, seconds) {
    if (timer && timer.btn === btn) {
        stopTimer();
        return;
    }

    stopTimer();

    let left = seconds;

    btn.classList.remove('bg-slate-900');
    btn.classList.add('bg-orange-500');
    btn.textContent = `⏳ ${fa(left)} ثانیه (برای توقف بزن)`;

    const id = setInterval(() => {
        left -= 1;

        if (left > 0) {
            btn.textContent = `⏳ ${fa(left)} ثانیه (برای توقف بزن)`;
            return;
        }

        clearInterval(id);
        btn.textContent = '✅ تمام شد! آفرین';

        setTimeout(() => {
            if (timer && timer.id === id) stopTimer();
            else if (btn.isConnected) btn.textContent = btn.dataset.label;
        }, 2500);
    }, 1000);

    timer = { id, btn };
}

// ==========================================
// رویدادها
// ==========================================
document.addEventListener('click', e => {
    if (!data) return;

    const tab = e.target.closest('[data-tab]');
    if (tab) {
        ui.tab = tab.dataset.tab;
        applyTab();
        return;
    }

    const diet = e.target.closest('[data-diet]');
    if (diet) {
        ui.dietId = diet.dataset.diet;
        ui.dietDay = todayIdx;
        renderDiet();
        renderStats();
        return;
    }

    const day = e.target.closest('[data-day]');
    if (day) {
        ui.dietDay = Number(day.dataset.day);
        renderDietDetail();
        return;
    }

    const exSel = e.target.closest('[data-ex]');
    if (exSel) {
        ui.exId = exSel.dataset.ex;
        renderExercise();
        return;
    }

    const doneBtn = e.target.closest('[data-done]');
    if (doneBtn) {
        const p = exProg();
        const i = Number(doneBtn.dataset.done);
        const set = new Set(exDoneOf(p));

        if (set.has(i)) set.delete(i);
        else set.add(i);

        progress.ex[p.id] = [...set].sort((a, b) => a - b);
        saveProgress();

        const y = window.scrollY;
        renderExercise();
        renderStats();
        window.scrollTo(0, y);
        return;
    }

    const timerBtn = e.target.closest('[data-timer]');
    if (timerBtn) {
        startTimer(timerBtn, exProg().exercises[Number(timerBtn.dataset.timer)].hold);
    }
});

document.addEventListener('change', e => {
    const box = e.target.closest('[data-meal]');
    if (!box || !data) return;

    const p = dietProg();
    const key = `${p.id}|${ui.dietDay}|${box.dataset.meal}`;

    if (box.checked) progress.meals[key] = true;
    else delete progress.meals[key];

    saveProgress();
    renderDietDetail();
    renderStats();
});

init();
