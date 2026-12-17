// ==========================================
// تنظیمات (اگر ساختار پوشه‌هایتان فرق دارد فقط همین سه خط را عوض کنید)
// مسیرها نسبت به همین صفحه (login/login.html) نوشته شده‌اند
// ==========================================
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
const API_BASE = 'https://fitbox.pythonanywhere.com';
const MAIN_PAGE = '../main.html';
const DASHBOARD_PAGE = '../accdashboard/account-dashboard.html';

const SERVER_DOWN_MSG = 'ارتباط با سرور برقرار نشد. در پوشه‌ی server.py دستور «python -m uvicorn server:app --reload» را اجرا کن و این صفحه را از http://127.0.0.1:8000/login/login.html باز کن.';

// به‌محض باز شدن صفحه چک می‌کند سرور روشن است؛ اگر نبود، همان لحظه پیام قرمز نشان می‌دهد
// (تا دکمه «ورود» بی‌صدا و بدون واکنش نماند)
window.addEventListener('DOMContentLoaded', async () => {
    try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 4000);
        const r = await fetch(API_BASE + '/api/health', { signal: ctrl.signal });
        clearTimeout(t);
        if (!r.ok) throw new Error('health ' + r.status);
    } catch (e) {
        console.error('server check failed:', e);
        showMessage('⚠️ ' + SERVER_DOWN_MSG, 'error');
    }
});


// ۱. تابع جابجایی بین فرم ورود، ثبت‌نام و فراموشی رمز
function switchForm(target) {
    const boxes = {
        login: document.getElementById('login-box'),
        register: document.getElementById('register-box'),
        forgot: document.getElementById('forgot-box')
    };
    const messageBox = document.getElementById('auth-message');

    // مخفی کردن پیام‌های قبلی هنگام جابجایی فرم
    messageBox.classList.add('hidden');

    // فقط فرم انتخاب‌شده نمایش داده شود
    Object.keys(boxes).forEach(function (key) {
        boxes[key].classList.toggle('hidden', key !== target);
    });

    // اگر از فرم ورود ایمیل نوشته بود، در فرم فراموشی هم پر شود
    if (target === 'forgot') {
        const loginEmail = document.getElementById('login-email').value.trim();
        if (loginEmail) document.getElementById('forgot-email').value = loginEmail;
    }
}

// ۲. تابع نمایش یا مخفی کردن رمز عبور (آیکون چشم)
function togglePassword(inputId) {
    const input = document.getElementById(inputId);
    if (input.type === 'password') {
        input.type = 'text';
    } else {
        input.type = 'password';
    }
}

// ۳. نمایش پیام موفقیت (سبز) یا خطا (قرمز) زیر فرم
function showMessage(text, type) {
    const box = document.getElementById('auth-message');
    box.textContent = text; // textContent: نام کاربر هرگز به‌عنوان HTML تفسیر نمی‌شود
    box.className = 'mt-4 p-3.5 rounded-xl border text-xs font-bold text-center ' +
        (type === 'error'
            ? 'bg-rose-50 border-rose-200 text-rose-700'
            : 'bg-emerald-50 border-emerald-200 text-emerald-800');
}

// ۴. ارسال درخواست JSON به سرور پایتون و برگرداندن جواب یا پرتاب خطا با پیام فارسی
async function postJSON(path, body) {
    let res;
    const ctrl = new AbortController();
    const timeout = setTimeout(() => ctrl.abort(), 15000);   // اگر سرور تا ۱۵ ثانیه جواب نداد، خطا بده
    try {
        res = await fetch(API_BASE + path, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
            signal: ctrl.signal
        });
    } catch (e) {
        console.error('fetch failed:', e);
        throw new Error(SERVER_DOWN_MSG);
    } finally {
        clearTimeout(timeout);
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        throw new Error(typeof data.detail === 'string' ? data.detail : 'اطلاعات واردشده معتبر نیست.');
    }
    return data;
}

// ۵. ذخیره نتیجه ورود در مرورگر (توکن برای داشبورد؛ نام برای دکمه بالای سایت)
function saveSession(data) {
    localStorage.setItem('fitbox_token', data.token);
    localStorage.setItem('fitbox_user', data.name);
    localStorage.setItem('fitbox_email', data.email);
}

function goToDashboard() {
    setTimeout(() => {
        window.location.href = DASHBOARD_PAGE;
    }, 1200);
}

// ۶. مدیریت ارسال فرم ورود
async function handleLogin(event) {
    event.preventDefault(); // جلوگیری از رفرش شدن صفحه

    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;
    const submitBtn = event.target.querySelector('button[type="submit"]');

    submitBtn.disabled = true;
    showMessage('⏳ در حال ورود...', 'success');
    try {
        const data = await postJSON('/api/login', { email, password });
        saveSession(data);
        showMessage('✅ ورود با موفقیت انجام شد! در حال انتقال به حساب کاربری شما...', 'success');
        goToDashboard();
    } catch (err) {
        console.error('login failed:', err);
        showMessage('❌ ' + err.message, 'error');
        submitBtn.disabled = false;
    }
}

// ۷. مدیریت ارسال فرم ثبت‌نام
async function handleRegister(event) {
    event.preventDefault();

    const name = document.getElementById('reg-name').value.trim();
    const email = document.getElementById('reg-email').value.trim();
    const password = document.getElementById('reg-password').value;
    const submitBtn = event.target.querySelector('button[type="submit"]');

    submitBtn.disabled = true;
    showMessage('⏳ در حال ساخت حساب...', 'success');
    try {
        const data = await postJSON('/api/register', { name, email, password });
        saveSession(data);
        showMessage(`🎉 ${data.name} عزیز، حساب شما ساخته شد! در حال انتقال به حساب کاربری...`, 'success');
        goToDashboard();
    } catch (err) {
        showMessage('❌ ' + err.message, 'error');
        submitBtn.disabled = false;
    }
}

// ۸. مدیریت فرم فراموشی رمز عبور
async function handleForgot(event) {
    event.preventDefault();

    const email = document.getElementById('forgot-email').value.trim();
    const submitBtn = event.target.querySelector('button[type="submit"]');

    submitBtn.disabled = true;
    try {
        // وقتی در server.py مسیر /api/forgot-password را ساختی، این خط را از حالت کامنت دربیاور:
        // await postJSON('/api/forgot-password', { email });

        showMessage('📩 لینک تعویض رمز عبور به ایمیل ' + email + ' ارسال شد. لطفاً صندوق ورودی (و پوشه اسپم) را چک کنید.', 'success');
    } catch (err) {
        showMessage('❌ ' + err.message, 'error');
    }
    submitBtn.disabled = false;
}
