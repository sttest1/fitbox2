// ==========================================
// مدیریت صفحه انتخاب دوره رایگان و صفحه اختصاصی هر دوره
// ==========================================
const API_BASE = 'https://fitbox.pythonanywhere.com';
const fa = n => Number(n).toLocaleString('fa-IR');
const PROGRESS_KEY = 'fitbox_free_progress';
const RING_LENGTH = 263.9;

function todayStr() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function loadProgress() {
    try {
        const p = JSON.parse(localStorage.getItem(PROGRESS_KEY));
        if (p && p.date === todayStr() && p.done) return p;
    } catch (e) {}
    return { date: todayStr(), done: {} };
}

function saveProgress() {
    try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress)); } catch (e) {}
}

let progress = loadProgress();
let course = null;

function getCourse(id) {
    return FREE_COURSES.find(c => c.id === id) || null;
}

function doneOf(c) {
    return (progress.done[c.id] || []).filter(i => i < c.exercises.length);
}

// ==========================================
// ۱. رندر کردن صفحه اول (انتخاب بین ۳ دوره رایگان)
// ==========================================
function renderSelectionHub() {
    const container = document.getElementById('hub-cards-container');
    if (!container) return;

    container.innerHTML = FREE_COURSES.map((c, idx) => {
        const doneCount = doneOf(c).length;
        const totalCount = c.exercises.length;
        const percent = Math.round((doneCount / totalCount) * 100);

        return `
        <div class="fc-card fc-rise bg-white rounded-3xl border-2 border-slate-100 hover:border-emerald-400 shadow-lg hover:shadow-xl p-7 flex flex-col justify-between relative overflow-hidden group" style="animation-delay:${idx * 90}ms">
            <div>
                <div class="flex items-center justify-between gap-2 mb-5">
                    <div class="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-3xl group-hover:scale-110 transition">
                        ${c.icon}
                    </div>
                    <span class="bg-orange-100 text-orange-700 text-xs font-bold px-3 py-1 rounded-full">
                        ${c.badge}
                    </span>
                </div>

                <h2 class="text-xl font-black text-slate-800 mb-2.5 group-hover:text-emerald-600 transition">
                    دوره رایگان ${c.title}
                </h2>
                <p class="text-slate-500 text-xs leading-relaxed mb-5">
                    ${c.summary}
                </p>

                <!-- پیش‌نمایش نام حرکات این دوره -->
                <div class="bg-slate-50 rounded-2xl p-3.5 mb-6 border border-slate-100">
                    <div class="text-[11px] font-bold text-slate-700 mb-2">📋 شامل ${fa(totalCount)} حرکت اصلاحی:</div>
                    <ul class="space-y-1 text-xs text-slate-600">
                        ${c.exercises.map((ex, i) => `<li class="truncate">• ${fa(i + 1)}. ${ex.name} <span class="text-[10px] text-slate-400">(${ex.latin})</span></li>`).join('')}
                    </ul>
                </div>
            </div>

            <div>
                <div class="flex items-center justify-between text-xs text-slate-500 font-bold mb-4 px-1">
                    <span>⏱ زمان: ${fa(c.minutes)} دقیقه</span>
                    <span class="${doneCount === totalCount ? 'text-emerald-600' : 'text-slate-600'}">
                        پیشرفت امروز: ${fa(doneCount)} از ${fa(totalCount)} (${fa(percent)}٪)
                    </span>
                </div>

                <button type="button" data-select-course="${c.id}"
                    class="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3.5 px-5 rounded-2xl text-sm transition shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 cursor-pointer">
                    <span>ورود به صفحه این دوره</span>
                    <span>👈</span>
                </button>
            </div>
        </div>`;
    }).join('');
}

// نمایش صفحه انتخاب ۳ دوره (نمای اول)
function showSelectionHub() {
    stopTimer();
    document.title = 'انتخاب دوره رایگان حرکات اصلاحی | فیت‌باکس';
    document.getElementById('course-detail-view').classList.add('hidden');
    document.getElementById('course-selection-view').classList.remove('hidden');
    renderSelectionHub();
    try { history.replaceState(null, '', location.pathname); } catch (e) {}
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ورود به صفحه اختصاصی یک دوره (نمای دوم)
function openCoursePage(id) {
    const selected = getCourse(id);
    if (!selected) return;
    course = selected;

    document.getElementById('course-selection-view').classList.add('hidden');
    document.getElementById('course-detail-view').classList.remove('hidden');

    try { history.replaceState(null, '', '?c=' + course.id); } catch (e) {}
    renderCourse();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ==========================================
// ۲. رندر کردن صفحه اختصاصی دوره انتخاب‌شده
// ==========================================
function metaChips(ex) {
    const side = ex.perSide ? ' (هر طرف)' : '';
    const chips = [];
    if (ex.reps) chips.push(['🔁', `${fa(ex.sets)} ست × ${fa(ex.reps)} تکرار${side}`]);
    else if (ex.hold) chips.push(['⏱', `${fa(ex.sets)} ست × ${fa(ex.hold)} ثانیه${side}`]);
    if (ex.holdPerRep) chips.push(['✋', `${fa(ex.holdPerRep)} ثانیه مکث در هر تکرار`]);
    if (ex.rest) chips.push(['😮‍💨', `استراحت ${fa(ex.rest)} ثانیه`]);
    return chips;
}

function chipHtml([icon, text]) {
    return `<span class="inline-flex items-center gap-1.5 bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold px-3 py-1.5 rounded-full"><span>${icon}</span><span>${text}</span></span>`;
}

function exerciseCard(ex, i, total) {
    const steps = ex.steps.map((s, k) => `
        <li class="flex gap-3 items-start">
            <span class="w-6 h-6 shrink-0 rounded-full bg-emerald-100 text-emerald-700 text-xs font-black flex items-center justify-center mt-0.5">${fa(k + 1)}</span>
            <span class="text-slate-700 text-sm leading-relaxed">${s}</span>
        </li>`).join('');

    const timerBtn = ex.hold ? `
        <button type="button" data-timer="${i}"
            data-label="⏱ تایمر ${fa(ex.hold)} ثانیه${ex.perSide ? ' (هر طرف)' : ''}"
            class="timer-btn bg-slate-900 hover:bg-slate-700 text-white font-bold px-5 py-3 rounded-2xl text-sm transition cursor-pointer">
            ⏱ تایمر ${fa(ex.hold)} ثانیه${ex.perSide ? ' (هر طرف)' : ''}
        </button>` : '';

    return `
    <article id="card-${i}" class="fc-card fc-rise bg-white rounded-3xl border-2 border-slate-100 shadow-md overflow-hidden" style="animation-delay:${i * 70}ms">
        <div class="grid md:grid-cols-5">
            <div class="md:col-span-3 order-2 md:order-1 p-6 md:p-8">
                <div class="flex items-start justify-between gap-4 mb-4">
                    <div>
                        <h3 class="text-xl font-black text-slate-800">${ex.name}</h3>
                        <span dir="ltr" class="block text-right text-xs text-slate-400 font-medium mt-0.5">${ex.latin}</span>
                    </div>
                    <div id="num-${i}" class="w-11 h-11 shrink-0 rounded-2xl bg-orange-500 text-white font-black text-lg flex items-center justify-center shadow-lg shadow-orange-500/30">${fa(i + 1)}</div>
                </div>

                <div class="flex flex-wrap gap-2 mb-4">${metaChips(ex).map(chipHtml).join('')}</div>

                <p class="text-xs text-slate-500 mb-4"><b class="text-slate-700">🎯 عضلات درگیر:</b> ${ex.muscles}</p>

                <ol class="space-y-3 mb-5">${steps}</ol>

                <div class="grid sm:grid-cols-2 gap-3 mb-6">
                    <div class="bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 text-xs leading-relaxed text-emerald-900"><b>💡 نکته:</b> ${ex.tip}</div>
                    <div class="bg-orange-50 border border-orange-200 rounded-2xl p-3.5 text-xs leading-relaxed text-orange-900"><b>⚠️ اشتباه رایج:</b> ${ex.mistake}</div>
                </div>

                <div class="flex flex-wrap items-center gap-3">
                    <button type="button" data-done="${i}" aria-pressed="false"
                        class="done-btn font-bold px-5 py-3 rounded-2xl text-sm transition cursor-pointer">
                    </button>
                    ${timerBtn}
                </div>
            </div>

            <div class="md:col-span-2 order-1 md:order-2 relative bg-slate-900 aspect-video md:aspect-auto md:min-h-[320px] overflow-hidden" id="media-${i}">
                <div class="video-placeholder absolute inset-0 bg-gradient-to-br from-emerald-900 via-slate-900 to-slate-900 flex flex-col items-center justify-center text-center px-6">
                    <span class="absolute -bottom-8 -left-2 text-[9rem] font-black text-white/5 leading-none select-none" aria-hidden="true">${fa(i + 1)}</span>
                    <div class="relative w-16 h-16 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-2xl text-white mb-3">▶</div>
                    <p class="relative text-slate-300 text-xs leading-relaxed">ویدیوی آموزشی «${ex.name}»<br>به‌زودی اضافه می‌شود</p>
                </div>
                <span class="absolute top-3 right-3 bg-black/40 backdrop-blur-sm text-white text-[11px] font-bold px-3 py-1 rounded-full z-10">حرکت ${fa(i + 1)} از ${fa(total)}</span>
            </div>
        </div>
    </article>`;
}

function mountMedia(c, ex, i) {
    const box = document.getElementById('media-' + i);
    if (!box) return;

    if (ex.embed) {
        const frame = document.createElement('iframe');
        frame.src = ex.embed;
        frame.title = ex.name;
        frame.allowFullscreen = true;
        frame.setAttribute('loading', 'lazy');
        frame.className = 'absolute inset-0 w-full h-full border-0 bg-black';
        box.appendChild(frame);
        box.querySelector('.video-placeholder').classList.add('hidden');
        return;
    }

    const base = `videos/${c.id}-${i + 1}`;
    const urls = ex.video ? [ex.video] : [base + '.mp4', base + '.webm'];

    const tryNext = k => {
        if (k >= urls.length) { mountImage(box, c, ex, i); return; }   // ویدیو نبود: عکس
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

// عکس حرکت: images/شناسه-شماره.jpg (مثلاً images/neck-1.jpg)
function mountImage(box, c, ex, i) {
    const img = new Image();
    img.alt = 'آموزش تصویری ' + ex.name;
    img.className = 'block w-full h-auto rounded-2xl';
    img.addEventListener('load', () => {
        if (!box.isConnected) return;
        const link = document.createElement('a');   // برای دیدن عکس در اندازه کامل
        link.href = img.src;
        link.target = '_blank';
        link.className = 'block w-full';
        link.appendChild(img);
        // کادر به‌اندازه خود عکس می‌شود تا نوشته‌های روی عکس بریده یا ریز نشوند
        box.classList.remove('bg-slate-900', 'aspect-video', 'md:aspect-auto', 'md:min-h-[320px]');
        box.classList.add('bg-white', 'flex', 'items-center', 'p-3');
        box.replaceChildren(link);
    });
    img.src = ex.image || `images/${c.id}-${i + 1}.jpg`;
}

// ---------- تایمر ----------
let timer = null;

function stopTimer() {
    if (!timer) return;
    clearInterval(timer.id);
    timer.btn.textContent = timer.btn.dataset.label;
    timer.btn.classList.remove('bg-orange-500');
    timer.btn.classList.add('bg-slate-900');
    timer = null;
}

function startTimer(btn, seconds) {
    if (timer && timer.btn === btn) { stopTimer(); return; }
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
            else btn.textContent = btn.dataset.label;
        }, 2500);
    }, 1000);
    timer = { id, btn };
}

function paintCard(i) {
    const done = doneOf(course).includes(i);
    const card = document.getElementById('card-' + i);
    const btn = card.querySelector('[data-done]');
    const num = document.getElementById('num-' + i);

    btn.setAttribute('aria-pressed', done ? 'true' : 'false');
    btn.textContent = done ? '✓ انجام شد (برای لغو بزن)' : '✔ انجام دادم';
    btn.className = 'done-btn font-bold px-5 py-3 rounded-2xl text-sm transition cursor-pointer ' +
        (done ? 'bg-emerald-50 text-emerald-700 border-2 border-emerald-300 hover:bg-emerald-100'
              : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-600/20');

    card.classList.toggle('border-emerald-400', done);
    card.classList.toggle('border-slate-100', !done);
    num.className = 'w-11 h-11 shrink-0 rounded-2xl text-white font-black text-lg flex items-center justify-center shadow-lg ' +
        (done ? 'bg-emerald-500 shadow-emerald-500/30' : 'bg-orange-500 shadow-orange-500/30');
    num.textContent = done ? '✓' : fa(i + 1);
}

function toggleDone(i) {
    const set = new Set(doneOf(course));
    if (set.has(i)) set.delete(i); else set.add(i);
    progress.done[course.id] = [...set].sort((a, b) => a - b);
    saveProgress();
    paintCard(i);
    updateProgressUI();
}

function updateProgressUI() {
    const total = course.exercises.length;
    const count = doneOf(course).length;
    const percent = Math.round((count / total) * 100);

    document.getElementById('progress-count').textContent = `${fa(count)} از ${fa(total)}`;
    document.getElementById('progress-percent').textContent = fa(percent) + '٪';
    document.getElementById('progress-ring').style.strokeDashoffset = RING_LENGTH * (1 - count / total);

    const finished = count === total;
    document.getElementById('complete-banner').classList.toggle('hidden', !finished);
    renderTabs();
}

function renderTabs() {
    document.getElementById('course-tabs').innerHTML = FREE_COURSES.map(c => {
        const active = c.id === course.id;
        const activeClasses = active
            ? 'border-emerald-500 bg-emerald-50/70 text-emerald-900 shadow-sm ring-2 ring-emerald-500/20'
            : 'border-slate-200 bg-white text-slate-600 hover:border-emerald-300';

        return `
        <button type="button" data-select-course="${c.id}" aria-pressed="${active}"
            class="border-2 rounded-2xl p-3.5 text-sm transition text-right cursor-pointer ${activeClasses}">
            <div class="flex items-center justify-between gap-2">
                <div class="font-bold">${c.icon} ${c.title}</div>
                <span class="text-[11px] font-bold ${doneOf(c).length === c.exercises.length ? 'text-emerald-600' : 'opacity-60'} whitespace-nowrap">${fa(doneOf(c).length)}/${fa(c.exercises.length)}</span>
            </div>
            <div class="text-xs opacity-75 mt-1">${c.badge}</div>
        </button>`;
    }).join('');
}

function renderCourse() {
    stopTimer();

    document.title = `دوره رایگان ${course.title} | فیت‌باکس`;
    document.getElementById('breadcrumb-course-title').textContent = course.title;
    document.getElementById('course-icon').textContent = course.icon;
    document.getElementById('course-title').textContent = course.title;
    document.getElementById('course-badge').textContent = course.badge;
    document.getElementById('course-summary').textContent = course.summary;
    document.getElementById('course-chips').innerHTML = [
        ['⏱', `${fa(course.minutes)} دقیقه`],
        ['🏠', 'بدون تجهیزات'],
        ['🎯', 'سطح مبتدی'],
        ['🎬', `${fa(course.exercises.length)} حرکت استاندارد`]
    ].map(chipHtml).join('');

    const total = course.exercises.length;
    document.getElementById('exercise-list').innerHTML = course.exercises.map((ex, i) => exerciseCard(ex, i, total)).join('');
    course.exercises.forEach((ex, i) => { paintCard(i); mountMedia(course, ex, i); });

    updateProgressUI();
}

// ---------- رویدادهای کلیک ----------
document.addEventListener('click', e => {
    const selectBtn = e.target.closest('[data-select-course]');
    if (selectBtn) {
        openCoursePage(selectBtn.dataset.selectCourse);
        return;
    }

    const doneBtn = e.target.closest('[data-done]');
    if (doneBtn) {
        toggleDone(Number(doneBtn.dataset.done));
        return;
    }

    const timerBtn = e.target.closest('[data-timer]');
    if (timerBtn) {
        startTimer(timerBtn, course.exercises[Number(timerBtn.dataset.timer)].hold);
    }
});

// ---------- دکمه ورود / نام کاربر در هدر ----------
// مسیرها نسبت به همین صفحه (courses/free-course/free-course.html)
const LOGIN_URL = '../../login/login.html';
const DASHBOARD_URL = '../../accdashboard/account-dashboard.html';

(function setupAuthButton() {
    const btn = document.getElementById('user-auth-btn');
    if (!btn) return;

    let name = null;
    try { name = localStorage.getItem('fitbox_user'); } catch (e) {}

    if (name) {                       // وارد شده: نام کاربر ← داشبورد
        btn.href = DASHBOARD_URL;
        btn.innerHTML = '<span>👤</span> <span></span>';
        btn.lastElementChild.textContent = name + ' (حساب من)';
    } else {                          // وارد نشده: ورود / ثبت‌نام ← لاگین
        btn.href = LOGIN_URL;
    }
})();

// ---------- شروع اولیه صفحه ----------
// اگر در آدرس صفحه ?c=neck یا ?c=back یا ?c=knee بود مستقیم همان دوره را باز کن،
// در غیر این صورت اول صفحه انتخاب ۳ دوره رایگان را نشان بده!
const initialCourseId = new URLSearchParams(location.search).get('c');
if (initialCourseId && getCourse(initialCourseId)) {
    openCoursePage(initialCourseId);
} else {
    showSelectionHub();
}
