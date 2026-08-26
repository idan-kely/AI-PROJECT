const EXPENSES_STORAGE_KEY = 'spendly_white_expenses';
const INCOMES_STORAGE_KEY = 'spendly_white_incomes';
const TOTAL_BUDGET_STORAGE_KEY = 'spendly_total_budget_limit';
const GEMINI_API_KEY_STORAGE_KEY = 'spendly_gemini_api_key';
const DEFAULT_TOTAL_BUDGET = 4500;

const CATEGORY_COLORS = {
    'סופרמרקט': '#0b6f66',
    'מזון ומסעדות': '#b56b16',
    'קניות וביגוד': '#4967a8',
    'תחבורה ודלק': '#086f91',
    'חשבונות': '#59636d',
    'שונות': '#2a8f70'
};

const today = new Date();
const todayStr = today.toISOString().split('T')[0];
document.getElementById('manualExpenseDate').value = todayStr;
document.getElementById('incomeDate').value = todayStr;

window.onload = function() {
    applySavedTheme();
    const storedGeminiKey = localStorage.getItem(GEMINI_API_KEY_STORAGE_KEY);
    if (storedGeminiKey) {
        document.getElementById('geminiApiKey').value = storedGeminiKey;
        document.getElementById('geminiKeyState').innerText = 'מפתח שמור מקומית בדפדפן.';
    }
    if (!localStorage.getItem(EXPENSES_STORAGE_KEY)) {
        const initialExpenses = [
            { id: 1, store: 'שופרסל דיל', date: '2026-08-18', amount: 482.30, cat: 'סופרמרקט' },
            { id: 2, store: 'דלק פז', date: '2026-08-15', amount: 220.00, cat: 'תחבורה ודלק' }
        ];
        localStorage.setItem(EXPENSES_STORAGE_KEY, JSON.stringify(initialExpenses));
    }
    if (!localStorage.getItem(INCOMES_STORAGE_KEY)) {
        const initialIncomes = [
            { id: 101, source: 'משכורת חודשית', date: '2026-08-01', amount: 6500.00, cat: 'משכורת' }
        ];
        localStorage.setItem(INCOMES_STORAGE_KEY, JSON.stringify(initialIncomes));
    }
    if (!localStorage.getItem(TOTAL_BUDGET_STORAGE_KEY)) {
        localStorage.setItem(TOTAL_BUDGET_STORAGE_KEY, DEFAULT_TOTAL_BUDGET.toString());
    }
    renderDashboard();
};

function applySavedTheme() {
    const isLight = localStorage.getItem('spendly_theme') === 'light';
    document.body.classList.toggle('light-mode', isLight);
    updateThemeToggle(isLight);
}

function toggleTheme() {
    const isLight = document.body.classList.toggle('light-mode');
    localStorage.setItem('spendly_theme', isLight ? 'light' : 'dark');
    updateThemeToggle(isLight);
}

function updateThemeToggle(isLight) {
    const toggle = document.getElementById('themeToggle');
    if (toggle) toggle.innerText = isLight ? '🌙 מצב כהה' : '☀️ מצב בהיר';
}

function getExpenses() { return JSON.parse(localStorage.getItem(EXPENSES_STORAGE_KEY) || '[]'); }
function getIncomes() { return JSON.parse(localStorage.getItem(INCOMES_STORAGE_KEY) || '[]'); }
function getTotalBudget() { return parseInt(localStorage.getItem(TOTAL_BUDGET_STORAGE_KEY) || DEFAULT_TOTAL_BUDGET); }
function saveExpenses(exp, checkAlert = false) {
    localStorage.setItem(EXPENSES_STORAGE_KEY, JSON.stringify(exp));
    renderDashboard(checkAlert);
}
function saveIncomesList(inc) {
    localStorage.setItem(INCOMES_STORAGE_KEY, JSON.stringify(inc));
    renderDashboard();
}
function updateTotalBudget(newVal) {
    localStorage.setItem(TOTAL_BUDGET_STORAGE_KEY, newVal.toString());
    renderDashboard();
}
function closeExceededModal() { document.getElementById('exceededModal').style.display = 'none'; }

function switchActionTab(tab) {
    document.getElementById('viewScan').style.display = tab === 'scan' ? 'block' : 'none';
    document.getElementById('viewManualExpense').style.display = tab === 'manualExpense' ? 'block' : 'none';
    document.getElementById('viewIncome').style.display = tab === 'income' ? 'block' : 'none';
    document.getElementById('tabScanBtn').className = 'tab-btn' + (tab === 'scan' ? ' active' : '');
    document.getElementById('tabManualExpenseBtn').className = 'tab-btn' + (tab === 'manualExpense' ? ' active' : '');
    document.getElementById('tabIncomeBtn').className = 'tab-btn' + (tab === 'income' ? ' active-income' : '');
}
function switchTableTab(tab) {
    document.getElementById('tableExpensesWrapper').style.display = tab === 'expenses' ? 'block' : 'none';
    document.getElementById('tableIncomesWrapper').style.display = tab === 'incomes' ? 'block' : 'none';
    document.getElementById('tblTabExpense').className = 'tab-btn' + (tab === 'expenses' ? ' active' : '');
    document.getElementById('tblTabIncome').className = 'tab-btn' + (tab === 'incomes' ? ' active-income' : '');
}

function simulateVision(type) {
    document.getElementById('extractedForm').style.display = 'block';
    if (type === 'expense') {
        document.getElementById('aiDocType').value = 'expense';
        document.getElementById('aiStore').value = "כספרית - ג'יי. פי. טרייד";
        document.getElementById('aiDate').value = todayStr;
        document.getElementById('aiAmount').value = '250.00';
        document.getElementById('aiCat').value = 'שונות';
        document.getElementById('docTypeTag').innerText = 'זוהה: קבלת חיוב (-)';
        document.getElementById('docTypeTag').className = 'badge';
    } else {
        document.getElementById('aiDocType').value = 'refund';
        document.getElementById('aiStore').value = 'זארה ישראל - שובר זיכוי';
        document.getElementById('aiDate').value = todayStr;
        document.getElementById('aiAmount').value = '180.00';
        document.getElementById('aiCat').value = 'קניות וביגוד';
        document.getElementById('docTypeTag').innerText = 'זוהה: שובר זיכוי (+)';
        document.getElementById('docTypeTag').className = 'badge badge-refund';
    }
}
function saveGeminiKey() {
    const key = document.getElementById('geminiApiKey').value.trim();
    if (!key) { clearGeminiKey(); return; }
    localStorage.setItem(GEMINI_API_KEY_STORAGE_KEY, key);
    document.getElementById('geminiKeyState').innerText = 'המפתח נשמר מקומית בלבד; הוא לא נשלח לשרת SPENDLY.';
}
function clearGeminiKey() {
    localStorage.removeItem(GEMINI_API_KEY_STORAGE_KEY);
    document.getElementById('geminiApiKey').value = '';
    document.getElementById('geminiKeyState').innerText = 'המפתח נמחק מהדפדפן.';
}
function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}
function getGeminiReceiptSchema() {
    return {
        type: 'OBJECT',
        properties: {
            date: { type: 'STRING', description: 'Transaction date translated to ISO YYYY-MM-DD, or null if unavailable.' },
            vendor: { type: 'STRING', description: 'Vendor or merchant name exactly as printed in the image. Do not translate, transliterate, or correct it.' },
            amount: { type: 'NUMBER', description: 'Positive transaction amount in the document currency.' },
            currency: { type: 'STRING', description: 'Currency code such as ILS, USD, or EUR.' },
            transaction_type: { type: 'STRING', enum: ['expense', 'payback'] },
            category: { type: 'STRING', description: 'Short English category, for example groceries, transport, dining, shopping, bills, or other.' },
            confidence: { type: 'NUMBER', description: 'Confidence from 0 to 1.' }
        },
        required: ['date', 'vendor', 'amount', 'currency', 'transaction_type', 'category', 'confidence']
    };
}
async function extractReceiptWithGemini(file, apiKey) {
    if (!window.GoogleGenAI) throw new Error('Gemini SDK did not load from the CDN.');
    const ai = new window.GoogleGenAI({ apiKey });
    const imageData = await fileToBase64(file);
    const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite-preview',
        contents: [{ role: 'user', parts: [
            { text: 'Act as a receipt OCR system. Read this image in Hebrew or English. Return only the requested JSON. Translate the date to ISO format and translate category and transaction classification to English, but preserve the vendor name exactly as printed: do not translate, transliterate, or correct the vendor name. Extract the total price and currency, and classify it as expense when money was charged or payback when it is a refund, credit, return, or זיכוי. Use null for an unavailable date, amount 0 only when no amount can be found, and do not invent values.' },
            { inlineData: { mimeType: file.type || 'image/jpeg', data: imageData } }
        ] }],
        config: { responseMimeType: 'application/json', responseSchema: getGeminiReceiptSchema(), temperature: 0 }
    });
    const text = response.text || '';
    if (!text) throw new Error('Gemini returned an empty response.');
    return JSON.parse(text.replace(/^```json\s*|\s*```$/g, '').trim());
}
function applyGeminiReceipt(receipt) {
    const isPayback = receipt.transaction_type === 'payback';
    const date = /^\d{4}-\d{2}-\d{2}$/.test(receipt.date || '') ? receipt.date : todayStr;
    const categoryMap = { groceries: 'סופרמרקט', transport: 'תחבורה ודלק', dining: 'מזון ומסעדות', shopping: 'קניות וביגוד', bills: 'חשבונות', other: 'שונות' };
    document.getElementById('aiDocType').value = isPayback ? 'refund' : 'expense';
    document.getElementById('aiStore').value = receipt.vendor || '';
    document.getElementById('aiDate').value = date;
    document.getElementById('aiAmount').value = Number(receipt.amount) > 0 ? receipt.amount : '';
    document.getElementById('aiCat').value = categoryMap[(receipt.category || '').toLowerCase()] || (isPayback ? 'קניות וביגוד' : 'שונות');
    document.getElementById('docTypeTag').innerText = isPayback ? 'זוהה: Payback (+)' : 'זוהה: Expense (-)';
    document.getElementById('docTypeTag').className = isPayback ? 'badge badge-refund' : 'badge';
    document.getElementById('extractedForm').style.display = 'block';
    console.log('Gemini receipt OCR result:', receipt);
}
async function handleFileUpload() {
    const file = document.getElementById('fileInput').files[0];
    if (!file) return;
    const status = document.getElementById('ocrStatus');
    const apiKey = document.getElementById('geminiApiKey').value.trim() || localStorage.getItem(GEMINI_API_KEY_STORAGE_KEY);
    document.getElementById('extractedForm').style.display = 'none';
    if (!apiKey) { status.innerText = 'הזיני מפתח Gemini API כדי להפעיל סריקת AI. המפתח נשמר מקומית בלבד.'; return; }
    status.innerText = 'מנתחת את המסמך וממלאת את הפרטים...';
    try {
        const receipt = await extractReceiptWithGemini(file, apiKey);
        applyGeminiReceipt(receipt);
        status.innerText = 'הפענוח הושלם. בדקי את הפרטים לפני השמירה.';
    } catch (error) {
        console.error('Gemini OCR failed:', error);
        status.innerText = 'סריקת Gemini נכשלה. בדקי את המפתח, ההרשאות וחיבור האינטרנט.';
    }
}
function saveExtractedDocument() {
    const docType = document.getElementById('aiDocType').value;
    const store = document.getElementById('aiStore').value.trim() || 'מסמך שנסרק';
    const date = document.getElementById('aiDate').value;
    const amount = parseFloat(document.getElementById('aiAmount').value);
    if (isNaN(amount) || amount <= 0) { alert('אנא הזיני סכום תקין'); return; }
    if (docType === 'expense') {
        const cat = document.getElementById('aiCat').value;
        const exp = getExpenses();
        exp.push({ id: Date.now(), store, date, amount, cat });
        saveExpenses(exp, true);
        switchTableTab('expenses');
    } else {
        const inc = getIncomes();
        inc.push({ id: Date.now(), source: store, date, amount, cat: 'זיכוי / החזר', isRefund: true });
        saveIncomesList(inc);
        switchTableTab('incomes');
    }
    document.getElementById('extractedForm').style.display = 'none';
}

function renderDashboard(checkAlert = false) {
    const expenses = getExpenses();
    const incomes = getIncomes();
    const totalBudgetLimit = getTotalBudget();
    expenses.sort((a, b) => new Date(b.date) - new Date(a.date));
    incomes.sort((a, b) => new Date(b.date) - new Date(a.date));
    const expenseTbody = document.getElementById('txTableBody');
    expenseTbody.innerHTML = '';
    let totalExpenses = 0;
    const catTotals = { 'סופרמרקט': 0, 'מזון ומסעדות': 0, 'קניות וביגוד': 0, 'תחבורה ודלק': 0, 'חשבונות': 0, 'שונות': 0 };
    expenses.forEach(item => {
        totalExpenses += item.amount;
        if (catTotals[item.cat] !== undefined) catTotals[item.cat] += item.amount;
        else catTotals['שונות'] += item.amount;
        expenseTbody.innerHTML += `<tr><td><strong>${item.store}</strong></td><td style="color:#4b5563; font-weight:500;">${item.date}</td><td><span class="badge">${item.cat}</span></td><td style="font-weight:bold; color:var(--accent-rose);">-₪${item.amount.toFixed(2)}</td><td><button class="btn-delete" onclick="deleteExpense(${item.id})">מחק</button></td></tr>`;
    });
    const incomeTbody = document.getElementById('incomeTableBody');
    incomeTbody.innerHTML = '';
    let totalIncomes = 0;
    incomes.forEach(item => {
        totalIncomes += item.amount;
        const badgeClass = item.isRefund ? 'badge badge-refund' : 'badge';
        incomeTbody.innerHTML += `<tr><td><strong>${item.source}</strong></td><td style="color:#4b5563; font-weight:500;">${item.date}</td><td><span class="${badgeClass}">${item.cat}</span></td><td style="font-weight:bold; color:var(--accent-green);">+₪${item.amount.toFixed(2)}</td><td><button class="btn-delete" onclick="deleteIncome(${item.id})">מחק</button></td></tr>`;
    });
    document.getElementById('kpiIncome').innerText = '₪' + totalIncomes.toFixed(2);
    document.getElementById('kpiSpent').innerText = '₪' + totalExpenses.toFixed(2);
    const balance = totalIncomes - totalExpenses;
    document.getElementById('kpiBalance').innerText = (balance >= 0 ? '₪' : '-₪') + Math.abs(balance).toFixed(2);
    const forecastNetSavings = totalIncomes - totalExpenses * 1.3;
    const forecastElem = document.getElementById('kpiForecast');
    forecastElem.innerText = (forecastNetSavings >= 0 ? '₪' : '-₪') + Math.abs(forecastNetSavings).toFixed(2);
    forecastElem.style.color = forecastNetSavings >= 0 ? '#a67222' : 'var(--accent-rose)';
    const isExceeded = totalExpenses > totalBudgetLimit;
    const alertBanner = document.getElementById('globalAlertBanner');
    alertBanner.style.display = isExceeded ? 'block' : 'none';
    if (isExceeded) {
        const diff = (totalExpenses - totalBudgetLimit).toFixed(2);
        alertBanner.innerHTML = `⚠️ <strong>התרעת חריגה מתקציב:</strong> סך כל ההוצאות שלך (₪${totalExpenses.toFixed(2)}) חרג ב-₪${diff} מהיעד החודשי הכולל (₪${totalBudgetLimit})!`;
        if (checkAlert) {
            document.getElementById('modalDescText').innerHTML = `ההוצאה שהוספת זה עתה העלתה את סך ההוצאות ל-<strong>₪${totalExpenses.toFixed(2)}</strong>.<br>חרגת ב-<strong>₪${diff}</strong> מעבר ליעד התקציב הכולל שהגדרת (₪${totalBudgetLimit}).`;
            document.getElementById('exceededModal').style.display = 'flex';
        }
    }
    document.getElementById('masterBudgetBox').classList.toggle('exceeded', isExceeded);
    const masterPercent = Math.min(100, Math.round((totalExpenses / (totalBudgetLimit || 1)) * 100));
    document.getElementById('masterBudgetText').innerText = `₪${totalExpenses.toFixed(0)} / ₪${totalBudgetLimit} (${masterPercent}%)`;
    const masterBar = document.getElementById('masterBudgetBar');
    masterBar.style.width = `${masterPercent}%`;
    masterBar.style.background = isExceeded ? 'linear-gradient(90deg, #fb7185, #e11d48)' : 'linear-gradient(90deg, #d8a452, #ba8330)';
    document.getElementById('masterBudgetSlider').value = totalBudgetLimit;
    document.getElementById('masterBudgetDisplay').innerText = `₪${totalBudgetLimit}`;
    renderInsights(totalExpenses, totalBudgetLimit, catTotals, totalIncomes);
    renderExpensesDonut(totalExpenses, catTotals);
}
function renderExpensesDonut(total, catTotals) {
    const donut = document.getElementById('expensesDonutChart');
    const legend = document.getElementById('chartLegendContainer');
    document.getElementById('donutTotalVal').innerText = `₪${total.toFixed(0)}`;
    if (total === 0) { donut.style.background = '#e5e7eb'; legend.innerHTML = '<div style="font-size:12px; color:#9ca3af;">אין הוצאות להצגה החודש</div>'; return; }
    const gradientParts = [];
    let accumulatedPercent = 0;
    let legendHtml = '';
    for (const [category, amount] of Object.entries(catTotals)) {
        if (amount > 0) {
            const percent = amount / total * 100;
            const nextPercent = accumulatedPercent + percent;
            const color = CATEGORY_COLORS[category] || '#cbd5e1';
            gradientParts.push(`${color} ${accumulatedPercent}% ${nextPercent}%`);
            accumulatedPercent = nextPercent;
            legendHtml += `<div class="legend-row"><span class="legend-label"><span class="legend-dot" style="background:${color};"></span>${category}</span><span class="legend-val">₪${amount.toFixed(0)} (${Math.round(percent)}%)</span></div>`;
        }
    }
    donut.style.background = `conic-gradient(${gradientParts.join(', ')})`;
    legend.innerHTML = legendHtml;
}
function renderInsights(spent, limit, catTotals, incomes) {
    const container = document.getElementById('insightsContainer');
    const diff = limit - spent;
    const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
    const daysRemaining = Math.max(1, daysInMonth - today.getDate());
    let topCat = 'שונות';
    let maxVal = 0;
    for (const [cat, val] of Object.entries(catTotals)) if (val > maxVal) { maxVal = val; topCat = cat; }
    let itemsHtml = diff < 0
        ? `<div class="insight-item"><span>🚨</span><div><strong>חריגה מהיעד:</strong> הוצאת <strong>₪${Math.abs(diff).toFixed(0)}</strong> מעבר לתקציב. מומלץ להקפיא הוצאות שאינן חיוניות עד סוף החודש.</div></div>`
        : `<div class="insight-item"><span>🎯</span><div><strong>סטטוס יעד:</strong> נותרו לך עוד <strong>₪${diff.toFixed(0)}</strong> לניצול החודש. תקציב יומי מומלץ עד סוף החודש (${daysRemaining} ימים): <strong>₪${(diff / daysRemaining).toFixed(0)} ליום</strong>.</div></div>`;
    if (maxVal > 0) {
        const potentialMonthlySaving = (maxVal * 0.15).toFixed(0);
        const potentialAnnualSaving = (potentialMonthlySaving * 12).toLocaleString();
        itemsHtml += `<div class="insight-item"><span>📊</span><div><strong>מוקד הוצאה מרכזי:</strong> רוב התקציב החודש הופנה ל-<strong>${topCat}</strong> (₪${maxVal.toFixed(0)}).</div></div><div class="insight-item insight-savings-box"><span>💡</span><div><strong>תובנת חיסכון מההרגלים שלך:</strong> צמצום של 15% בלבד בהוצאות על <em>${topCat}</em> יחסוך לך כ-<strong>₪${potentialMonthlySaving} החודש</strong>, ויצטבר לחיסכון שנתי מרשים של <strong>₪${potentialAnnualSaving}</strong>!</div></div>`;
    }
    if (incomes > 0) itemsHtml += `<div class="insight-item"><span>💰</span><div><strong>שיעור חיסכון משוער:</strong> כרגע את שומרת על <strong>${Math.max(0, Math.round((incomes - spent) / incomes * 100))}%</strong> מהכנסותייך לחיסכון נקי.</div></div>`;
    container.innerHTML = itemsHtml;
}
function saveIncome() {
    const source = document.getElementById('incomeSource').value.trim();
    const date = document.getElementById('incomeDate').value;
    const amount = parseFloat(document.getElementById('incomeAmount').value);
    const cat = document.getElementById('incomeCat').value;
    if (!source || isNaN(amount) || amount <= 0) { alert('אנא הזיני פרטים תקינים'); return; }
    const inc = getIncomes();
    inc.push({ id: Date.now(), source, date, amount, cat, isRefund: cat === 'החזר/זיכוי' });
    saveIncomesList(inc);
    document.getElementById('incomeSource').value = '';
    document.getElementById('incomeAmount').value = '';
    switchTableTab('incomes');
}
function saveManualExpense() {
    const store = document.getElementById('manualStore').value.trim();
    const date = document.getElementById('manualExpenseDate').value;
    const amount = parseFloat(document.getElementById('manualExpenseAmount').value);
    const cat = document.getElementById('manualExpenseCat').value;
    if (!store || isNaN(amount) || amount <= 0) { alert('אנא הזיני פרטים תקינים'); return; }
    const exp = getExpenses();
    exp.push({ id: Date.now(), store, date, amount, cat });
    saveExpenses(exp, true);
    document.getElementById('manualStore').value = '';
    document.getElementById('manualExpenseAmount').value = '';
    switchTableTab('expenses');
}
function deleteExpense(id) { saveExpenses(getExpenses().filter(e => e.id !== id)); }
function deleteIncome(id) { saveIncomesList(getIncomes().filter(i => i.id !== id)); }
