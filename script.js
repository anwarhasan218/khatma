import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getDatabase, ref, get, update, child, onValue } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-database.js";

// ⚠️ عاجل: قم بتغيير هذه الإعدادات ببيانات مشروعك من Firebase ⚠️
const firebaseConfig = {
  apiKey: "AIzaSyC3XRbpQyErz5oFSC1OEIJMbg0GsLShY1o",
  authDomain: "khatma-69955.firebaseapp.com",
  databaseURL: "https://khatma-69955-default-rtdb.firebaseio.com",
  projectId: "khatma-69955",
  storageBucket: "khatma-69955.firebasestorage.app",
  messagingSenderId: "1002600623768",
  appId: "1:1002600623768:web:4971b51538b39a8b912aed",
  measurementId: "G-TFST2B3Z77"
};

// تهيئة Firebase
const app = initializeApp(firebaseConfig);
const database = getDatabase(app);

// أسماء الأجزاء
const JUZ_NAMES = [
    "الجزء الأول", "الجزء الثاني", "الجزء الثالث", "الجزء الرابع", "الجزء الخامس",
    "الجزء السادس", "الجزء السابع", "الجزء الثامن", "الجزء التاسع", "الجزء العاشر",
    "الجزء الحادي عشر", "الجزء الثاني عشر", "الجزء الثالث عشر", "الجزء الرابع عشر", "الجزء الخامس عشر",
    "الجزء السادس عشر", "الجزء السابع عشر", "الجزء الثامن عشر", "الجزء التاسع عشر", "الجزء العشرون",
    "الجزء الحادي والعشرون", "الجزء الثاني والعشرون", "الجزء الثالث والعشرون", "الجزء الرابع والعشرون", "الجزء الخامس والعشرون",
    "الجزء السادس والعشرون", "الجزء السابع والعشرون", "الجزء الثامن والعشرون", "الجزء التاسع والعشرون", "الجزء الثلاثون"
];

// جلب عناصر الواجهة
const weekStartInput = document.getElementById('week-start');
const weekEndInput = document.getElementById('week-end');
const userNameInput = document.getElementById('user-name');
const juzGrid = document.getElementById('juz-grid');
const toastEl = document.getElementById('toast');

// بيانات التطبيق
let appData = {
    selectedWeekStart: '', 
    juzAssignments: {} 
};
let toastTimeout;
let dbListenerUnsubscribe = null;

// التهيئة
async function init() {
    setupEventListeners();
    
    const lastWeek = localStorage.getItem('last_viewed_week');
    if (!lastWeek) {
        const today = new Date();
        const saturday = getNearestSaturday(today);
        await setWeekDates(saturday, false);
    } else {
        const dateObj = new Date(lastWeek);
        if (!isNaN(dateObj)) {
            await setWeekDates(dateObj, false);
        } else {
            const today = new Date();
            await setWeekDates(getNearestSaturday(today), false);
        }
    }
}

// المساعدات البرمجية
function getNearestSaturday(date) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const day = d.getDay(); 
    let pastSat = new Date(d);
    pastSat.setDate(d.getDate() - ((day + 1) % 7));
    let nextSat = new Date(pastSat);
    nextSat.setDate(pastSat.getDate() + 7);
    return Math.abs(d - pastSat) <= Math.abs(nextSat - d) ? pastSat : nextSat;
}

function formatDateForInput(date) {
    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
}

function formatDateForDisplay(date) {
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    return date.toLocaleDateString('ar-EG', options);
}

// ضبط التواريخ
async function setWeekDates(saturdayDate, notifyUser = true) {
    const startStr = formatDateForInput(saturdayDate);
    
    if (appData.selectedWeekStart && appData.selectedWeekStart !== startStr && notifyUser) {
        showToast('جاري تحميل بيانات الأسبوع المختار...', 'info');
    }

    appData.selectedWeekStart = startStr;
    localStorage.setItem('last_viewed_week', startStr);

    weekStartInput.value = startStr;

    const fridayDate = new Date(saturdayDate);
    fridayDate.setDate(saturdayDate.getDate() + 6);
    weekEndInput.value = formatDateForDisplay(fridayDate);

    // ربط البيانات مع Firebase
    syncDataFromFirebase();
}

// المزامنة اللحظية (Realtime) من Firebase
function syncDataFromFirebase() {
    if (dbListenerUnsubscribe) {
        dbListenerUnsubscribe(); // إيقاف الاستماع للأسبوع القديم
    }
    
    const weekRef = ref(database, 'khatma/' + appData.selectedWeekStart);
    
    dbListenerUnsubscribe = onValue(weekRef, (snapshot) => {
        if (snapshot.exists()) {
            appData.juzAssignments = snapshot.val();
        } else {
            appData.juzAssignments = {};
        }
        renderGrid();
    }, (error) => {
        console.error("Firebase Error:", error);
        if(error.message.includes("permission_denied")) {
            showToast('خطأ: ليس لديك صلاحية أو أن إعدادات وقواعد Firebase غير صحيحة!', 'error');
        } else {
            if (firebaseConfig.apiKey !== "YOUR_API_KEY") {
                showToast('حدث خطأ في الاتصال بقاعدة البيانات', 'error');
            }
        }
    });
}

// الحفظ في الخادم
async function saveToServer(index, userName) {
    try {
         const weekRef = ref(database, 'khatma/' + appData.selectedWeekStart);
         const snapshot = await get(child(weekRef, index.toString()));
         
         if (snapshot.exists()) {
             throw new Error("هذا الجزء تم حجزه منذ قليل بواسطة شخص آخر!");
         }

         const updates = {};
         updates[index.toString()] = userName;
         
         await update(weekRef, updates);
         return true;
    } catch(err) {
         showToast(err.message || 'فشل الحجز، تأكد من اتصال Firebase', 'error');
         return false;
    }
}

// الإشعارات
function showToast(message, type = 'success') {
    clearTimeout(toastTimeout);
    toastEl.textContent = message;
    toastEl.className = `toast ${type} show`;
    
    toastTimeout = setTimeout(() => {
        toastEl.classList.remove('show');
    }, 4000);
}

// رسم المربعات
function renderGrid() {
    juzGrid.innerHTML = '';
    
    JUZ_NAMES.forEach((juzName, index) => {
        const isAssigned = appData.juzAssignments[index];
        const ownerName = isAssigned ? appData.juzAssignments[index] : '';

        const card = document.createElement('div');
        card.className = `juz-card ${isAssigned ? 'selected' : ''}`;
        card.dataset.index = index;

        card.innerHTML = `
            <div class="juz-title">${juzName}</div>
            <div class="juz-owner">${ownerName}</div>
        `;

        card.addEventListener('click', () => handleJuzClick(index));

        juzGrid.appendChild(card);
    });
}

// عند الضغط على جزء
async function handleJuzClick(index) {
    if (appData.juzAssignments[index]) {
        showToast('هذا الجزء محجوز مسبقاً، يرجى اختيار جزء آخر.', 'error');
        return;
    }

    const nameStr = userNameInput.value.trim();
    if (!nameStr) {
        showToast('يرجى إدخال اسمك الكريم أولاً قبل اختيار الجزء.', 'error');
        userNameInput.focus();
        return;
    }

    if (firebaseConfig.apiKey === "YOUR_API_KEY") {
        showToast('يرجى استبدال بيانات Firebase في ملف script.js ليعمل التطبيق', 'error');
        return;
    }
    
    const card = juzGrid.children[index];
    card.style.opacity = '0.5';

    const success = await saveToServer(index, nameStr);
    
    card.style.opacity = '1';

    if (success) {
        // نحدث الواجهة فوراً (بالإضافة لأن الـ Realtime سيؤكدها)
        appData.juzAssignments[index] = nameStr;
        card.classList.add('selected', 'animating');
        card.querySelector('.juz-owner').textContent = nameStr;

        setTimeout(() => card.classList.remove('animating'), 500);

        showToast('تم تسجيل الجزء بنجاح! تقبل الله طاعاتكم.', 'success');
    }
}

// المستمعات
function setupEventListeners() {
    weekStartInput.addEventListener('change', async (e) => {
        if (!e.target.value) {
            e.target.value = appData.selectedWeekStart;
            return;
        }
        const selectedParts = e.target.value.split('-');
        const selectedDate = new Date(selectedParts[0], selectedParts[1] - 1, selectedParts[2]);
        const nearestSaturday = getNearestSaturday(selectedDate);
        await setWeekDates(nearestSaturday, true);
    });
}

// بدء التشغيل
document.addEventListener('DOMContentLoaded', init);
