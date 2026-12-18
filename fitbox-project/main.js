// ==========================================
// ۱. مدیریت اسلایدر بالای صفحه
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

let currentSlide = 0;
const totalSlides = 3;
const track = document.getElementById('sliderTrack');

function updateSlide() {
    if (track) {
        track.style.transform = `translateX(${currentSlide * 100}%)`;
    }
}

function nextSlide() {
    currentSlide = (currentSlide + 1) % totalSlides;
    updateSlide();
}

function prevSlide() {
    currentSlide = (currentSlide - 1 + totalSlides) % totalSlides;
    updateSlide();
}

setInterval(nextSlide, 5000);


// ==========================================
// ۲. مدیریت کلیک روی دکمه‌های یخچال و دردها
// ==========================================
function toggleSelection(button, activeClass) {
    button.classList.toggle(activeClass);
}

function selectSinglePain(button) {
    const allPainButtons = document.querySelectorAll('#pain-list button');
    allPainButtons.forEach(btn => btn.classList.remove('selected-pain'));
    button.classList.add('selected-pain');
}


// ==========================================
// ۳. تابع تولید برنامه متصل به بک‌اند پایتون (FastAPI)
// ==========================================
function aiRecipeCardHtml(ai, wide) {
    return `
        <div class="${wide ? 'md:col-span-2 ' : ''}bg-gradient-to-br from-emerald-600 to-teal-600 text-white rounded-2xl p-5 shadow-lg">
            <div class="flex justify-between items-start gap-2 flex-wrap">
                <div>
                    <span class="bg-white/20 text-[11px] px-2.5 py-0.5 rounded-full font-bold">🤖 بهترین رسپی از نگاه هوش مصنوعی</span>
                    <h4 class="font-black text-lg mt-2">${escapeHtml(ai.title)}</h4>
                </div>
                <span class="bg-white text-emerald-700 text-[11px] px-2.5 py-0.5 rounded-full font-bold whitespace-nowrap">${escapeHtml(ai.calories)}</span>
            </div>
            <p class="text-sm mt-3 leading-relaxed text-emerald-50"><b>دستور پخت:</b> ${escapeHtml(ai.recipe)}</p>
            <div class="mt-3 pt-3 border-t border-white/20 text-[11px] font-bold">💪 پروتئین: ${escapeHtml(ai.protein)}</div>
        </div>
    `;
}

function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

async function generateSmartPlan() {
    const selectedButtons = document.querySelectorAll('#ingredients-list .selected-item');
    const selectedIngredients = Array.from(selectedButtons).map(btn => btn.getAttribute('data-ingredient'));

    if (selectedIngredients.length === 0 && getCustomIngredients().length === 0) {
        alert("لطفاً حداقل یک یا دو ماده غذایی از داخل یخچال را انتخاب کنید!");
        return;
    }

    const selectedPainBtn = document.querySelector('#pain-list .selected-pain');
    const painType = selectedPainBtn ? selectedPainBtn.getAttribute('data-pain') : 'neck';

    const planBtn = document.querySelector('button[onclick="generateSmartPlan()"]');
    const planBtnText = planBtn ? planBtn.innerHTML : '';
    if (planBtn) {
        planBtn.disabled = true;
        planBtn.innerHTML = '🤖 هوش مصنوعی در حال پیدا کردن بهترین رسپی...';
    }

    try {
        // ارسال درخواست POST به سرور پایتون روی پورت 8000
        const response = await fetch('http://127.0.0.1:8000/api/smart-plan', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                ingredients: selectedIngredients,
                pain_type: painType,
                custom_ingredients: getCustomIngredients()
            })
        });

        if (!response.ok) {
            throw new Error('Server error');
        }

        const data = await response.json();

        const container = document.getElementById('recipes-container');
        container.innerHTML = '';

        if (data.ai_recipe) {
            container.innerHTML += aiRecipeCardHtml(data.ai_recipe, true);
        } else if (data.ai_error) {
            container.innerHTML += `<div class="md:col-span-2 bg-amber-50 border border-amber-200 text-amber-800 text-sm rounded-2xl p-4">⚠️ رسپی هوش مصنوعی دریافت نشد: ${escapeHtml(data.ai_error)}</div>`;
        }

        data.recipes.forEach(food => {
            container.innerHTML += `
                <div class="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-5 flex flex-col justify-between shadow-sm">
                    <div>
                        <div class="flex justify-between items-start gap-2">
                            <h4 class="font-black text-emerald-950 text-base">🍲 ${food.title}</h4>
                            <span class="bg-emerald-600 text-white text-[11px] px-2.5 py-0.5 rounded-full font-bold whitespace-nowrap">${food.calories}</span>
                        </div>
                        <p class="text-xs text-slate-600 mt-3 leading-relaxed">
                            <b>دستور پخت رژیمی:</b> ${food.recipe}
                        </p>
                    </div>
                    <div class="mt-4 pt-3 border-t border-emerald-200/60 flex justify-between items-center text-[11px] font-bold text-emerald-800">
                        <span>💪 ارزش غذایی: ${food.protein}</span>
                        <span>⚡ دریافت شده از سرور Python</span>
                    </div>
                </div>
            `;
        });

        document.getElementById('exercise-suggestion').innerHTML = data.exercise;

        const resultBox = document.getElementById('ai-result');
        resultBox.classList.remove('hidden');
        resultBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        if (planBtn) { planBtn.disabled = false; planBtn.innerHTML = planBtnText; }

    } catch (error) {
        if (planBtn) { planBtn.disabled = false; planBtn.innerHTML = planBtnText; }
        alert("ارتباط با سرور پایتون برقرار نشد! مطمئن شو که دستور python -m uvicorn server:app --reload را در ترمینال اجرا کرده‌ای.");
        console.error(error);
    }
}


// ==========================================
// ۴. مدیریت پنل کشویی سبد خرید و ثبت سفارش در اکانت
// ==========================================
function getCart() {
    const cart = localStorage.getItem('fitbox_cart');
    return cart ? JSON.parse(cart) : [];
}

function saveCart(cart) {
    localStorage.setItem('fitbox_cart', JSON.stringify(cart));
}

function toggleCartDrawer() {
    const drawer = document.getElementById('cart-drawer');
    const backdrop = document.getElementById('cart-backdrop');
    if (!drawer || !backdrop) return;

    const isClosed = drawer.classList.contains('-translate-x-full');

    if (isClosed) {
        renderCartDrawer();
        backdrop.classList.remove('hidden');
        setTimeout(() => backdrop.classList.remove('opacity-0'), 10);
        drawer.classList.remove('-translate-x-full');
    } else {
        drawer.classList.add('-translate-x-full');
        backdrop.classList.add('opacity-0');
        setTimeout(() => backdrop.classList.add('hidden'), 300);
    }
}

function renderCartDrawer() {
    const cart = getCart();
    const badge = document.getElementById('cart-badge');
    const subtitle = document.getElementById('drawer-count-subtitle');
    const listContainer = document.getElementById('drawer-items-list');
    const totalPriceEl = document.getElementById('drawer-total-price');
    const footerEl = document.getElementById('drawer-footer');

    if (badge) badge.innerText = cart.length.toLocaleString('fa-IR');
    if (subtitle) subtitle.innerText = `${cart.length.toLocaleString('fa-IR')} دوره در سبد شما`;

    if (!listContainer) return;

    if (cart.length === 0) {
        listContainer.innerHTML = `
            <div class="h-full flex flex-col items-center justify-center text-center py-16 text-slate-400">
                <div class="text-5xl mb-3 opacity-60">🛍️</div>
                <p class="font-bold text-slate-600 text-sm">سبد خرید شما خالی است!</p>
                <p class="text-xs mt-1 max-w-xs leading-relaxed">از بخش دوره‌ها، پکیج دلخواهتان را انتخاب کنید تا اینجا نمایش داده شود.</p>
            </div>
        `;
        if (totalPriceEl) totalPriceEl.innerText = '۰ تومان';
        if (footerEl) footerEl.classList.add('opacity-50', 'pointer-events-none');
        return;
    }

    if (footerEl) footerEl.classList.remove('opacity-50', 'pointer-events-none');
    listContainer.innerHTML = '';
    let total = 0;

    cart.forEach((item, index) => {
        total += item.price;
        listContainer.innerHTML += `
            <div class="bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5 flex items-center justify-between gap-3 hover:border-emerald-300 transition">
                <div class="flex items-center gap-3">
                    <div class="w-11 h-11 rounded-xl bg-white shadow-sm flex items-center justify-center text-xl shrink-0">
                        ${item.icon || '📦'}
                    </div>
                    <div>
                        <h4 class="font-bold text-slate-800 text-xs leading-snug">${item.title}</h4>
                        <span class="text-emerald-600 font-black text-xs inline-block mt-1">${item.price.toLocaleString('fa-IR')} تومان</span>
                    </div>
                </div>
                <button onclick="removeFromDrawer(${index})" class="text-slate-400 hover:text-rose-500 hover:bg-rose-50 p-2 rounded-xl transition cursor-pointer" title="حذف از سبد">
                    🗑️
                </button>
            </div>
        `;
    });

    if (totalPriceEl) {
        totalPriceEl.innerText = total.toLocaleString('fa-IR') + ' تومان';
    }
}

let proAlreadyPurchased = false;

function setProPurchaseUi(purchased) {
    proAlreadyPurchased = purchased;
    ['pro-purchase-hero', 'pro-purchase-card'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.toggle('hidden', purchased);
    });
    ['pro-enter-hero', 'pro-enter-card'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.toggle('hidden', !purchased);
    });
}

async function syncProPurchaseState() {
    const token = localStorage.getItem('fitbox_token');
    if (!token) return; // مهمان‌ها همان دکمه خرید را می‌بینند.
    try {
        const res = await fetch(FITBOX_API + '/api/orders', {
            headers: { 'Authorization': 'Bearer ' + token }
        });
        if (res.status === 401) return;
        if (!res.ok) return;
        const data = await res.json();
        // خرید قبلی حتی اگر اعتبار ۳۰روزه‌اش تمام شده باشد، دوباره قابل خرید نیست.
        setProPurchaseUi((data.orders || []).some(order => order.course_id === 'combo-pack'));
    } catch (e) {
        console.warn('وضعیت خرید Pro دریافت نشد:', e);
    }
}

function addToCart(id, title, price, icon) {
    if (id === 'combo-pack' && proAlreadyPurchased) {
        showToast('این دوره را قبلاً خریداری کرده‌اید؛ از «ورود به دوره» استفاده کنید.');
        return;
    }
    let cart = getCart();
    const exists = cart.find(item => item.id === id);

    if (exists) {
        showToast(`«${title}» در سبد خرید شما موجود است`);
        toggleCartDrawer();
        return;
    }

    cart.push({ id, title, price, icon });
    saveCart(cart);
    renderCartDrawer();
    showToast(`«${title}» به سبد اضافه شد!`);

    const drawer = document.getElementById('cart-drawer');
    if (drawer && drawer.classList.contains('-translate-x-full')) {
        toggleCartDrawer();
    }
}

function removeFromDrawer(index) {
    let cart = getCart();
    cart.splice(index, 1);
    saveCart(cart);
    renderCartDrawer();
}

const FITBOX_API = 'http://127.0.0.1:8000';
let checkoutBusy = false;

// خرید روی سرور ثبت می‌شود و به حساب کاربر وصل است؛ بدون ورود، خرید ممکن نیست.
// (سبد خرید می‌ماند تا بعد از ورود تکمیل شود.)
async function quickCheckoutFromDrawer() {
    const cart = getCart();
    if (cart.length === 0 || checkoutBusy) return;

    const token = localStorage.getItem('fitbox_token');
    if (!token) {
        showToast('برای خرید ابتدا وارد حساب کاربری شوید 🔐');
        setTimeout(() => { window.location.href = 'login/login.html'; }, 1200);
        return;
    }

    checkoutBusy = true;
    try {
        let res;
        try {
            res = await fetch(FITBOX_API + '/api/checkout', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
                body: JSON.stringify({ course_ids: cart.map(item => item.id) })
            });
        } catch (e) {
            throw new Error('ارتباط با سرور برقرار نشد. مطمئن شو سرور پایتون روشن است.');
        }

        if (res.status === 401) {
            localStorage.removeItem('fitbox_token');
            localStorage.removeItem('fitbox_user');
            localStorage.removeItem('fitbox_email');
            showToast('نشست شما منقضی شده؛ دوباره وارد شوید 🔐');
            setTimeout(() => { window.location.href = 'login/login.html'; }, 1200);
            return;
        }

        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'پرداخت انجام نشد');

        localStorage.removeItem('fitbox_cart');
        renderCartDrawer();
        showToast(data.skipped && data.skipped.length && !data.orders.length
            ? 'این اشتراک‌ها از قبل برایت فعال بوده‌اند ✅'
            : '🎉 پرداخت با موفقیت انجام شد!');
        setTimeout(() => { window.location.href = 'accdashboard/account-dashboard.html'; }, 1200);
    } catch (err) {
        showToast('⚠️ ' + err.message);
    } finally {
        checkoutBusy = false;
    }
}

function showToast(message) {
    const toast = document.getElementById('toast-box');
    const toastTitle = document.getElementById('toast-title');
    if (!toast) return;

    toastTitle.innerText = message;
    toast.classList.remove('translate-y-24', 'opacity-0');

    setTimeout(() => {
        toast.classList.add('translate-y-24', 'opacity-0');
    }, 3000);
}
// پیام اشتراک پویای رژیم
function showComingSoon() {
    showToast('اشتراک پویای رژیم به‌زودی اضافه خواهد شد!');
}

// ==========================================
// ورود دستی مواد غذایی (تایپ)
// ==========================================
const INGREDIENT_ALIASES = {
    egg: ['تخم'],
    chicken: ['مرغ', 'سینه', 'جوجه'],
    potato: ['سیبزمینی'],
    lentil: ['عدس', 'حبوبات', 'لوبیا', 'نخود', 'ماش'],
    tomato: ['گوجه', 'خیار'],
    rice: ['برنج', 'پلو'],
    mushroom: ['قارچ', 'اسفناج'],
    cheese: ['پنیر', 'گردو']
};

function normalizeFa(text) {
    return text
        .replace(/ي/g, 'ی')
        .replace(/ك/g, 'ک')
        .replace(/[\u200c\s]/g, '')
        .toLowerCase();
}

function findIngredientKey(text) {
    const t = normalizeFa(text);
    if (t.includes('تخم')) return 'egg'; // «تخم‌مرغ» نباید با «مرغ» اشتباه گرفته شود
    for (const key of Object.keys(INGREDIENT_ALIASES)) {
        if (INGREDIENT_ALIASES[key].some(alias => t.includes(alias))) return key;
    }
    return null;
}

function getCustomIngredients() {
    return Array.from(document.querySelectorAll('#custom-ingredients [data-custom]'))
        .map(el => el.getAttribute('data-custom'));
}

function addManualIngredients() {
    const input = document.getElementById('manual-ingredient-input');
    const box = document.getElementById('custom-ingredients');
    if (!input || !box) return;

    const items = input.value.split(/[,،\n]+|\s+و\s+/).map(x => x.trim()).filter(Boolean);
    if (items.length === 0) {
        showToast('اسم مواد غذایی را تایپ کنید');
        return;
    }

    let matched = 0;
    let unknown = 0;

    items.forEach(name => {
        const key = findIngredientKey(name);
        if (key) {
            // ماده شناخته‌شده: دکمه‌ی همان ماده را انتخاب می‌کنیم
            const btn = document.querySelector(`#ingredients-list [data-ingredient="${key}"]`);
            if (btn) {
                btn.classList.add('selected-item');
                matched++;
                return;
            }
        }
        // ماده ناشناخته: به‌صورت چیپ جدا اضافه می‌شود (تکراری اضافه نشود)
        if (getCustomIngredients().includes(name)) return;
        const chip = document.createElement('button');
        chip.setAttribute('data-custom', name);
        chip.title = 'حذف';
        chip.className = 'bg-slate-100 hover:bg-rose-50 hover:text-rose-600 border border-slate-200 text-slate-600 text-xs font-bold px-3 py-1.5 rounded-full transition cursor-pointer';
        chip.textContent = name + ' ✕';
        chip.onclick = () => chip.remove();
        box.appendChild(chip);
        unknown++;
    });

    input.value = '';
    showToast(`${(matched + unknown).toLocaleString('fa-IR')} ماده اضافه شد ✅`);
    fetchAiRecipeForManual();
}

// بعد از هر ماده‌ی جدید، هوش مصنوعی خودکار رسپی می‌سازد
let aiRequestCounter = 0;
async function fetchAiRecipeForManual() {
    const box = document.getElementById('manual-ai-result');
    if (!box) return;

    const ingredients = Array.from(document.querySelectorAll('#ingredients-list .selected-item'))
        .map(btn => btn.getAttribute('data-ingredient'));
    const custom_ingredients = getCustomIngredients();
    if (ingredients.length === 0 && custom_ingredients.length === 0) return;

    const myRequest = ++aiRequestCounter; // اگر کاربر سریع ماده‌ی دیگری اضافه کرد، پاسخ قدیمی نادیده گرفته شود
    box.classList.remove('hidden');
    box.innerHTML = '<div class="bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm font-bold rounded-2xl p-4 text-center animate-pulse">🤖 هوش مصنوعی در حال جستجو و ساخت رسپی...</div>';

    try {
        const response = await fetch('http://127.0.0.1:8000/api/ai-recipe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ingredients, custom_ingredients })
        });
        if (myRequest !== aiRequestCounter) return;

        if (!response.ok) {
            let detail = 'خطا در دریافت رسپی';
            try { detail = (await response.json()).detail || detail; } catch (e) {}
            box.innerHTML = `<div class="bg-amber-50 border border-amber-200 text-amber-800 text-sm rounded-2xl p-4">⚠️ ${escapeHtml(detail)}</div>`;
            return;
        }
        const ai = await response.json();
        if (myRequest !== aiRequestCounter) return;
        box.innerHTML = aiRecipeCardHtml(ai, false);
    } catch (error) {
        if (myRequest !== aiRequestCounter) return;
        box.innerHTML = '<div class="bg-amber-50 border border-amber-200 text-amber-800 text-sm rounded-2xl p-4">⚠️ ارتباط با سرور پایتون برقرار نشد. مطمئن شو سرور روشن است.</div>';
        console.error(error);
    }
}

// ==========================================
// اسکن یخچال (تشخیص مواد غذایی از روی عکس با هوش مصنوعی)
// دو راه: ۱) دوربین زنده  ۲) آپلود عکس از گالری / فایل
// ==========================================
const SCAN_MAX_SIDE = 1024; // بزرگ‌ترین ضلع عکس بعد از کوچک‌سازی (پیکسل)
let cameraStream = null;
let scanBusy = false;

// ---------- راه ۲: انتخاب عکس از گالری یا فایل ----------
function openGalleryPicker() {
    if (scanBusy) return;
    document.getElementById('fridge-gallery-input').click();
}

// ---------- راه ۱: دوربین زنده ----------
async function openCameraScan() {
    if (scanBusy) return;

    // مرورگر یا آدرس صفحه اجازه دوربین نمی‌دهد (مثلاً http غیر لوکال): برنامه دوربین خود دستگاه
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        showToast('دوربین زنده در این مرورگر در دسترس نیست؛ عکس را از دستگاه انتخاب کنید');
        document.getElementById('fridge-camera-input').click();
        return;
    }

    try {
        cameraStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: 'environment' } }, // روی موبایل دوربین پشت
            audio: false
        });
        const video = document.getElementById('camera-video');
        video.srcObject = cameraStream;
        document.getElementById('camera-modal').classList.remove('hidden');
    } catch (err) {
        console.error(err);
        showToast('دسترسی به دوربین ممکن نشد؛ اجازه دوربین را بدهید یا از گالری عکس انتخاب کنید');
        stopCameraStream();
    }
}

function stopCameraStream() {
    if (cameraStream) {
        cameraStream.getTracks().forEach(t => t.stop());
        cameraStream = null;
    }
    const video = document.getElementById('camera-video');
    if (video) video.srcObject = null;
}

function closeCameraModal() {
    stopCameraStream();
    document.getElementById('camera-modal').classList.add('hidden');
}

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeCameraModal();
});

function captureFromCamera() {
    const video = document.getElementById('camera-video');
    if (!video || !video.videoWidth) {
        showToast('دوربین هنوز آماده نیست؛ یک لحظه صبر کنید');
        return;
    }
    const base64 = drawToBase64(video, video.videoWidth, video.videoHeight);
    closeCameraModal();
    scanFridgeImage(base64);
}

// ---------- کوچک‌سازی عکس (تا آپلود سریع باشد و سقف رایگان هوش مصنوعی زود پر نشود) ----------
function drawToBase64(source, width, height) {
    const scale = Math.min(1, SCAN_MAX_SIDE / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.8).split(',')[1];
}

function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            const b64 = drawToBase64(img, img.width, img.height);
            URL.revokeObjectURL(url);
            resolve(b64);
        };
        img.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error('فایل انتخاب‌شده عکس معتبری نیست'));
        };
        img.src = url;
    });
}

// عکس انتخاب‌شده از گالری یا برنامه دوربین دستگاه
async function handleFridgePhoto(event) {
    const fileInput = event.target;
    const file = fileInput.files && fileInput.files[0];
    fileInput.value = ''; // تا بشود دوباره همان عکس را انتخاب کرد
    if (!file) return;

    try {
        scanFridgeImage(await fileToBase64(file));
    } catch (err) {
        showToast('⚠️ ' + err.message);
    }
}

// ---------- ارسال عکس به سرور و اضافه کردن مواد تشخیص‌داده‌شده ----------
async function scanFridgeImage(image_base64) {
    if (scanBusy) return;
    setScanBusy(true);

    try {
        let response;
        try {
            response = await fetch('http://127.0.0.1:8000/api/scan-ingredients', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ image_base64, mime_type: 'image/jpeg' })
            });
        } catch (e) {
            throw new Error('ارتباط با سرور پایتون برقرار نشد. مطمئن شو سرور روشن است.');
        }
        if (!response.ok) {
            let detail = 'خطا در تشخیص عکس';
            try { detail = (await response.json()).detail || detail; } catch (e) {}
            throw new Error(detail);
        }

        const data = await response.json();
        if (!data.ingredients || data.ingredients.length === 0) {
            showToast('ماده غذایی‌ای در عکس پیدا نشد؛ نزدیک‌تر و با نور بیشتر عکس بگیر 📷');
            return;
        }

        // مواد تشخیص‌داده‌شده از همان مسیر ورود دستی می‌روند:
        // مواد آشنا دکمه‌شان انتخاب می‌شود، بقیه چیپ می‌شوند و رسپی هوش مصنوعی ساخته می‌شود
        const manualInput = document.getElementById('manual-ingredient-input');
        const old = manualInput.value.trim();
        manualInput.value = (old ? old + '، ' : '') + data.ingredients.join('، ');
        addManualIngredients();
    } catch (err) {
        showToast('⚠️ ' + (err.message || 'خطا در اسکن عکس'));
        console.error(err);
    } finally {
        setScanBusy(false);
    }
}

function setScanBusy(busy) {
    scanBusy = busy;
    ['scan-camera-btn', 'scan-gallery-btn'].forEach(id => {
        const b = document.getElementById(id);
        if (b) b.disabled = busy;
    });
    const status = document.getElementById('scan-status');
    if (status) status.classList.toggle('hidden', !busy);
}

// باز و بسته کردن منوی موبایل
function toggleMobileMenu() {
    const mobileMenu = document.getElementById('mobile-menu');
    if (mobileMenu) {
        mobileMenu.classList.toggle('hidden');
    }
}

// ==========================================
// ۵. بارگذاری اولیه صفحه
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    renderCartDrawer();
    syncProPurchaseState();

    const loggedUser = localStorage.getItem('fitbox_user');
    const authBtn = document.getElementById('user-auth-btn');
    if (loggedUser && authBtn) {
        authBtn.href = 'accdashboard/account-dashboard.html'; 
        authBtn.innerHTML = `<span>👤</span> <span>${loggedUser} (حساب من)</span>`;
    }
});

// ==========================================
// ۶. وب‌اپ (PWA): ثبت Service Worker و دکمه نصب اپلیکیشن
// ==========================================
let deferredInstallPrompt = null;
const isStandaloneApp = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
const isIOSDevice = /iphone|ipad|ipod/i.test(navigator.userAgent);

// Service Worker فقط روی https یا localhost / 127.0.0.1 کار می‌کند (نه با باز کردن مستقیم فایل)
if ('serviceWorker' in navigator &&
    (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').catch((err) => console.warn('ثبت Service Worker ناموفق بود:', err));
    });
}

function setInstallButton(visible) {
    const btn = document.getElementById('install-app-btn');
    if (btn) btn.classList.toggle('hidden', !visible);
}

// مرورگرهای کروم/اج/اندروید: وقتی سایت قابل نصب شد این رویداد می‌آید
window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (!isStandaloneApp) setInstallButton(true);
});

window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    setInstallButton(false);
    showToast('✅ فیت‌باکس نصب شد!');
});

async function installApp() {
    if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice;
        deferredInstallPrompt = null;
        setInstallButton(false);
    } else if (isIOSDevice) {
        showToast('در سافاری دکمه «اشتراک‌گذاری» را بزن و «Add to Home Screen» را انتخاب کن 📲');
    }
}

// iOS رویداد نصب ندارد؛ فقط راهنما نشان می‌دهیم
if (isIOSDevice && !isStandaloneApp) setInstallButton(true);
