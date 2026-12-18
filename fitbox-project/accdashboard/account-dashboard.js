// ==========================================
// تنظیمات (مسیرها نسبت به accdashboard/account-dashboard.html)
// ==========================================
const API_BASE = 'https://fitbox.pythonanywhere.com';
(function () {
  const API_BASE = "https://fitbox.pythonanywhere.com";
  const originalFetch = window.fetch;
  window.fetch = function (url, options) {
    if (typeof url === "string") {
      if (url.startsWith("/api/")) {
        url = API_BASE + url;
      } else if (url.startsWith("http://localhost:8000")) {
        url = url.replace("http://localhost:8000", API_BASE);
      } else if (url.startsWith("http://127.0.0.1:8000")) {
        url = url.replace("http://127.0.0.1:8000", API_BASE);
      }
    }
    return originalFetch.call(this, url, options);
  };
})();
const API_BASE = 'http://127.0.0.1:8000';
const LOGIN_PAGE = '../login/login.html';
const MAIN_PAGE = '../main.html';

// آدرس صفحه دوره رایگان (نسبت به accdashboard/account-dashboard.html)
// طبق چینش پوشه‌ها: courses ← «free course» (با فاصله) ← free-course.html
const FREE_COURSE_PAGE = '../courses/free%20course/free-course.html';

// صفحه دوره پولی (نسبت به accdashboard/account-dashboard.html)
const PAID_COURSE_PAGE = '../courses/pro/pro.html';

function clearSession() {
    localStorage.removeItem('fitbox_token');
    localStorage.removeItem('fitbox_user');
    localStorage.removeItem('fitbox_email');
}

// فراخوانی API با توکن ورود؛ اگر توکن نبود یا منقضی بود کاربر به صفحه ورود می‌رود
async function api(path, options = {}) {
    const token = localStorage.getItem('fitbox_token');
    if (!token) {
        window.location.href = LOGIN_PAGE;
        throw new Error('not logged in');
    }

    let res;
    try {
        res = await fetch(API_BASE + path, {
            ...options,
            headers: {
                'Content-Type': 'application/json',
                'Authorization': 'Bearer ' + token
            }
        });
    } catch (e) {
        throw new Error('ارتباط با سرور برقرار نشد. مطمئن شوید سرور پایتون روشن است.');
    }

    if (res.status === 401) {
        clearSession();
        window.location.href = LOGIN_PAGE;
        throw new Error('session expired');
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        throw new Error(typeof data.detail === 'string' ? data.detail : 'خطا در ارتباط با سرور');
    }
    return data;
}

// بارگذاری اطلاعات کاربر، سفارشات و برنامه هفتگی به محض باز شدن صفحه اکانت
document.addEventListener('DOMContentLoaded', async () => {
    // کسی که وارد نشده، اصلاً داشبورد نمی‌بیند
    if (!localStorage.getItem('fitbox_token')) {
        window.location.href = LOGIN_PAGE;
        return;
    }

    try {
        await loadUserProfile();
    } catch (err) {
        console.error(err);
        if (err.message !== 'session expired' && err.message !== 'not logged in') {
            alert(err.message);
        }
        return;
    }
    await loadUserCoursesAndOrders();
    selectDayPlan(0); // نمایش پیش‌فرض برنامه روز شنبه (یا قفل، اگر اشتراک ندارد)
});

// ۱. خواندن مشخصات کاربر از سرور + محاسبه هوشمند BMI
async function loadUserProfile() {
    const p = await api('/api/me');

    // برای دکمه «نام کاربر» در بالای صفحه اصلی
    localStorage.setItem('fitbox_user', p.name);
    localStorage.setItem('fitbox_email', p.email);

    document.getElementById('profile-name').innerText = p.name;
    document.getElementById('profile-email').innerText = p.email;

    document.getElementById('input-name').value = p.name;
    document.getElementById('input-height').value = p.height ?? '';
    document.getElementById('input-weight').value = p.weight ?? '';
    if (p.goal) document.getElementById('input-goal').value = p.goal;

    calculateAndShowBMI(p.height, p.weight);
}

// تابع محاسبه علمی شاخص توده بدنی (BMI)
function calculateAndShowBMI(heightCm, weightKg) {
    const bmiValueEl = document.getElementById('bmi-value');
    const bmiStatusEl = document.getElementById('bmi-status');

    // هنوز قد و وزن ثبت نشده است
    if (!heightCm || !weightKg || heightCm <= 0) {
        bmiValueEl.innerText = '—';
        bmiStatusEl.innerText = 'قد و وزن خود را ثبت کنید';
        bmiStatusEl.className = 'bg-slate-100 text-slate-600 text-[10px] font-bold px-2.5 py-0.5 rounded-full';
        return;
    }

    const heightM = heightCm / 100;
    const bmi = Number((weightKg / (heightM * heightM)).toFixed(1));

    bmiValueEl.innerText = bmi.toLocaleString('fa-IR', { minimumFractionDigits: 1 });

    if (bmi < 18.5) {
        bmiStatusEl.innerText = '⚠️ کمبود وزن (نیاز به رژیم عضله‌سازی)';
        bmiStatusEl.className = 'bg-amber-100 text-amber-800 text-[10px] font-bold px-2.5 py-0.5 rounded-full';
    } else if (bmi <= 24.9) {
        bmiStatusEl.innerText = '✅ وزن ایده‌آل و استاندارد';
        bmiStatusEl.className = 'bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2.5 py-0.5 rounded-full';
    } else {
        bmiStatusEl.innerText = '🔥 دارای اضافه وزن (رژیم چربی‌سوزی فعال)';
        bmiStatusEl.className = 'bg-orange-100 text-orange-800 text-[10px] font-bold px-2.5 py-0.5 rounded-full';
    }
}

// ذخیره تغییرات مشخصات فردی روی سرور
async function saveProfileInfo(event) {
    event.preventDefault();

    const height = document.getElementById('input-height').value;
    const weight = document.getElementById('input-weight').value;

    try {
        const p = await api('/api/profile', {
            method: 'PUT',
            body: JSON.stringify({
                name: document.getElementById('input-name').value.trim(),
                height: height === '' ? null : Number(height),
                weight: weight === '' ? null : Number(weight),
                goal: document.getElementById('input-goal').value
            })
        });

        localStorage.setItem('fitbox_user', p.name);
        document.getElementById('profile-name').innerText = p.name;
        calculateAndShowBMI(p.height, p.weight);

        const msg = document.getElementById('profile-save-msg');
        msg.classList.remove('hidden');
        setTimeout(() => msg.classList.add('hidden'), 3000);
    } catch (err) {
        if (err.message !== 'session expired' && err.message !== 'not logged in') {
            alert(err.message);
        }
    }
}

// ۲. بارگذاری دوره‌های فعال و جدول تاریخچه خریدها (با مسیرهای اصلاح شده ../ )
function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function formatDate(seconds) {
    return new Date(seconds * 1000).toLocaleDateString('fa-IR');
}

function setSubscriptionBadge(hasActive) {
    const badge = document.getElementById('profile-badge');
    if (!badge) return;
    if (hasActive) {
        badge.textContent = '✨ اشتراک فعال';
        badge.className = 'inline-block mt-3 bg-emerald-100 text-emerald-800 text-[11px] font-bold px-3 py-1 rounded-full';
    } else {
        badge.textContent = '🌱 حساب رایگان';
        badge.className = 'inline-block mt-3 bg-slate-100 text-slate-600 text-[11px] font-bold px-3 py-1 rounded-full';
    }
}

function freeCourseCardHtml() {
    return `
        <div class="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-5 flex flex-col justify-between">
            <div>
                <div class="flex justify-between items-start">
                    <span class="bg-emerald-600 text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full">فعال (رایگان)</span>
                    <span class="text-2xl">🧘‍♂️</span>
                </div>
                <h3 class="font-black text-slate-800 text-sm mt-3">دوره حرکات ترکیبی قوز و گودی کمر</h3>
                <p class="text-[11px] text-slate-500 mt-1 leading-relaxed">شامل ۵ حرکت اصلاحی استاندارد روزانه همراه با چک‌لیست پیشرفت.</p>
            </div>
            <a href="${FREE_COURSE_PAGE}" class="mt-4 block text-center bg-white hover:bg-emerald-600 hover:text-white text-emerald-700 border border-emerald-200 font-bold py-2.5 rounded-xl text-xs transition shadow-sm">
                ورود به صفحه تمرینات 👈
            </a>
        </div>
    `;
}

// سفارش‌ها از سرور خوانده می‌شود (نه از حافظه مرورگر)
async function loadUserCoursesAndOrders() {
    const activeContainer = document.getElementById('active-courses-container');
    const historyTbody = document.getElementById('orders-history-tbody');

    activeContainer.innerHTML = freeCourseCardHtml();
    historyTbody.innerHTML = '';

    let data;
    try {
        data = await api('/api/orders');
    } catch (err) {
        if (err.message === 'session expired' || err.message === 'not logged in') return;
        console.error(err);
        setSubscriptionBadge(false);
        historyTbody.innerHTML = `<tr><td colspan="5" class="py-8 text-center text-rose-500 font-bold">${escapeHtml(err.message)}</td></tr>`;
        return;
    }

    setSubscriptionBadge(data.has_active);
    const hasEverBoughtPro = data.orders.some(o => o.course_id === 'combo-pack');
    const buyCourseLink = document.getElementById('dashboard-buy-course-link');
    if (buyCourseLink && hasEverBoughtPro) buyCourseLink.classList.add('hidden');
    if (data.has_active) await loadWeeklyPlan();

    // دوره‌های پولی فعال
    data.orders.filter(o => o.active).forEach(order => {
        activeContainer.innerHTML += `
            <div class="bg-slate-900 text-white rounded-2xl p-5 flex flex-col justify-between shadow-md border border-slate-800">
                <div>
                    <div class="flex justify-between items-start">
                        <span class="bg-orange-500 text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full">اشتراک ویژه فعال</span>
                        <span class="text-2xl">${escapeHtml(order.icon)}</span>
                    </div>
                    <h3 class="font-black text-emerald-400 text-sm mt-3">${escapeHtml(order.title)}</h3>
                    <p class="text-[11px] text-slate-300 mt-1 leading-relaxed">فعال‌سازی: ${formatDate(order.created_at)} | اعتبار تا: ${formatDate(order.expires_at)}</p>
                </div>
                <div class="mt-4 grid grid-cols-1 gap-2">
                    <a href="${PAID_COURSE_PAGE}" class="block text-center bg-emerald-500 hover:bg-emerald-600 text-white font-bold py-2.5 rounded-xl text-xs transition shadow-md">
                        ورود به پنل دوره 👈
                    </a>
                    <a href="${MAIN_PAGE}#smart-wizard" class="block text-center bg-orange-500 hover:bg-orange-600 text-white font-bold py-2.5 rounded-xl text-xs transition shadow-md">
                        دریافت برنامه با یخچال امروز 🚀
                    </a>
                </div>
            </div>
        `;
    });

    // Pro قبلاً خریداری شده اما اعتبارش تمام شده: خرید مجدد نمایش داده نمی‌شود.
    const hasActivePro = data.orders.some(o => o.course_id === 'combo-pack' && o.active);
    if (hasEverBoughtPro && !hasActivePro) {
        activeContainer.innerHTML += `
            <div class="bg-slate-900 text-white rounded-2xl p-5 flex flex-col justify-between shadow-md border border-slate-800">
                <div>
                    <div class="flex justify-between items-start">
                        <span class="bg-slate-700 text-slate-200 text-[10px] font-bold px-2.5 py-0.5 rounded-full">قبلاً خریداری شده</span>
                        <span class="text-2xl">🔥</span>
                    </div>
                    <h3 class="font-black text-emerald-400 text-sm mt-3">دوره جامع رژیم + حرکات اصلاحی</h3>
                    <p class="text-[11px] text-slate-300 mt-1 leading-relaxed">اعتبار خرید قبلی به پایان رسیده است؛ امکان خرید مجدد این دوره وجود ندارد.</p>
                </div>
                <a href="${PAID_COURSE_PAGE}" class="mt-4 block text-center bg-emerald-500 hover:bg-emerald-600 text-white font-bold py-2.5 rounded-xl text-xs transition shadow-md">
                    ورود به دوره 👈
                </a>
            </div>
        `;
    }

    // هنوز هیچ اشتراک ویژه‌ای خریداری نشده: دعوت به خرید
    if (!data.has_active && !hasEverBoughtPro) {
        activeContainer.innerHTML += `
            <div class="bg-slate-900 text-white rounded-2xl p-5 flex flex-col justify-between shadow-md border border-slate-800">
                <div>
                    <div class="flex justify-between items-start">
                        <span class="bg-slate-700 text-slate-200 text-[10px] font-bold px-2.5 py-0.5 rounded-full">بدون اشتراک ویژه</span>
                        <span class="text-2xl">🔒</span>
                    </div>
                    <h3 class="font-black text-emerald-400 text-sm mt-3">برنامه هفتگی و دوره‌های ویژه</h3>
                    <p class="text-[11px] text-slate-300 mt-1 leading-relaxed">با اشتراک ۳۰ روزه، برنامه کامل غذایی و اصلاحی هر روز برایت باز می‌شود.</p>
                </div>
                <a href="${MAIN_PAGE}#courses" class="mt-4 block text-center bg-orange-500 hover:bg-orange-600 text-white font-bold py-2.5 rounded-xl text-xs transition shadow-md">
                    مشاهده دوره‌ها 🛍️
                </a>
            </div>
        `;
    }

    // تاریخچه سفارش‌ها
    if (data.orders.length === 0) {
        historyTbody.innerHTML = `<tr><td colspan="5" class="py-8 text-center text-slate-400 font-bold">هنوز سفارشی ثبت نشده است.</td></tr>`;
        return;
    }
    data.orders.forEach(order => {
        const statusHtml = order.active
            ? `<span class="bg-emerald-100 text-emerald-800 text-[11px] font-bold px-2.5 py-1 rounded-full">✅ فعال</span>`
            : `<span class="bg-slate-100 text-slate-500 text-[11px] font-bold px-2.5 py-1 rounded-full">⌛ منقضی شده</span>`;
        historyTbody.innerHTML += `
            <tr class="hover:bg-slate-50/80 transition">
                <td class="py-4 px-4 font-bold text-slate-700 dir-ltr text-right">${escapeHtml(order.order_code)}</td>
                <td class="py-4 px-4 font-bold text-slate-800 flex items-center gap-2">
                    <span>${escapeHtml(order.icon)}</span>
                    <span>${escapeHtml(order.title)}</span>
                </td>
                <td class="py-4 px-4 text-slate-500 font-medium">${formatDate(order.created_at)}</td>
                <td class="py-4 px-4 font-black text-slate-800">${order.price.toLocaleString('fa-IR')} تومان</td>
                <td class="py-4 px-4">${statusHtml}</td>
            </tr>
        `;
    });
}

// ۳. برنامه غذایی و ورزشی ۷ روز هفته (تقویم تعاملی)
// داده‌ها از سرور می‌آید و فقط برای دارندگان اشتراک فعال؛ بدون اشتراک مقدار null می‌ماند.
let weeklyPlans = null;

async function loadWeeklyPlan() {
    try {
        const data = await api('/api/weekly-plan');
        weeklyPlans = data.plans;
    } catch (err) {
        weeklyPlans = null;
    }
}

function selectDayPlan(dayIndex, btnElement) {
    // تغییر رنگ تب فعال
    if (btnElement) {
        const allTabs = document.querySelectorAll('.day-tab');
        allTabs.forEach(t => {
            t.className = 'day-tab bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold py-2.5 rounded-xl text-xs transition cursor-pointer';
        });
        btnElement.className = 'day-tab bg-emerald-600 text-white font-bold py-2.5 rounded-xl text-xs transition cursor-pointer shadow-sm';
    }

    const container = document.getElementById('day-plan-content');
    if (!container) return;

    const plan = weeklyPlans && weeklyPlans[dayIndex];
    if (!plan) {
        container.innerHTML = `
            <div class="text-center py-8">
                <div class="text-4xl mb-2">🔒</div>
                <p class="font-black text-slate-800 text-sm">برنامه هفتگی ویژه دارندگان اشتراک است</p>
                <p class="text-slate-500 mt-1 leading-relaxed">با تهیه اشتراک، برنامه کامل صبحانه، ناهار، شام و حرکات اصلاحی هر روز برایت باز می‌شود.</p>
                <a href="${MAIN_PAGE}#courses" class="inline-block mt-4 bg-orange-500 hover:bg-orange-600 text-white font-bold px-5 py-2.5 rounded-xl transition">مشاهده اشتراک‌ها 🛍️</a>
            </div>
        `;
        return;
    }

    container.innerHTML = `
        <div class="grid sm:grid-cols-3 gap-3">
            <div class="bg-white p-3.5 rounded-xl border border-slate-200/70">
                <span class="text-orange-500 font-black block mb-1">🍳 صبحانه (${plan.day}):</span>
                <p class="text-slate-700 leading-relaxed">${plan.breakfast}</p>
            </div>
            <div class="bg-white p-3.5 rounded-xl border border-slate-200/70">
                <span class="text-emerald-600 font-black block mb-1">🍲 ناهار (${plan.day}):</span>
                <p class="text-slate-700 leading-relaxed">${plan.lunch}</p>
            </div>
            <div class="bg-white p-3.5 rounded-xl border border-slate-200/70">
                <span class="text-blue-600 font-black block mb-1">🥗 شام (${plan.day}):</span>
                <p class="text-slate-700 leading-relaxed">${plan.dinner}</p>
            </div>
        </div>
        <div class="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 flex items-center justify-between text-emerald-950">
            <div>
                <span class="font-black">🧘‍♂️ حرکت اصلاحی ${plan.day}: </span>
                <span>${plan.exercise}</span>
            </div>
            <a href="${FREE_COURSE_PAGE}" class="text-emerald-700 font-bold hover:underline shrink-0 mr-2">مشاهده راهنما 👈</a>
        </div>
    `;
}

// ۴. خروج استاندارد و کامل از حساب کاربری
async function logoutUser() {
    if (!confirm('آیا مطمئن هستید که می‌خواهید از حساب کاربری خود خارج شوید؟')) return;

    // توکن روی سرور هم باطل می‌شود (اگر سرور در دسترس نبود، خروج از مرورگر باز هم انجام می‌شود)
    try {
        await api('/api/logout', { method: 'POST' });
    } catch (e) { /* مهم نیست */ }

    clearSession();
    window.location.href = MAIN_PAGE;
}
