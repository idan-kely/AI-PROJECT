const EXPENSES_STORAGE_KEY = 'spendly_white_expenses';
const INCOMES_STORAGE_KEY = 'spendly_white_incomes';
const TOTAL_BUDGET_STORAGE_KEY = 'spendly_total_budget_limit';
const MONTHLY_BUDGETS_STORAGE_KEY = 'spendly_monthly_budget_limits';
const SELECTED_MONTH_STORAGE_KEY = 'spendly_selected_month';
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
const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
let selectedMonthKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;

window.onload = function() {
    const aiDateInput = document.getElementById('aiDate');
    const manualDateInput = document.getElementById('manualExpenseDate');
    const incomeDateInput = document.getElementById('incomeDate');
    if (aiDateInput) aiDateInput.max = todayStr;
    if (manualDateInput) manualDateInput.max = todayStr;
    if (incomeDateInput) incomeDateInput.max = todayStr;
    if (manualDateInput) manualDateInput.value = todayStr;
    if (incomeDateInput) incomeDateInput.value = todayStr;
    const savedMonth = localStorage.getItem(SELECTED_MONTH_STORAGE_KEY);
    if (savedMonth && /^\d{4}-(0[1-9]|1[0-2])$/.test(savedMonth)) selectedMonthKey = savedMonth;

    applySavedTheme();
    checkInitialApiKey();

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
    updateMonthLabel();
    renderDashboard();
};

/* === מודל מפתח API === */

function checkInitialApiKey() {
    const existingKey = localStorage.getItem(GEMINI_API_KEY_STORAGE_KEY);
    if (existingKey && existingKey.trim() !== '') {
        const keyInput = document.getElementById('geminiApiKey');
        if (keyInput) keyInput.value = existingKey;
        const stateElem = document.getElementById('geminiKeyState');
        if (stateElem) stateElem.innerText = 'מפתח שמור מקומית בדפדפן.';
        return;
    }
    const modal = document.getElementById('apiKeyModal');
    if (modal) modal.style.display = 'flex';
}

function saveKeyFromModal() {
    const inputVal = document.getElementById('modalApiKeyInput').value.trim();
    if (!inputVal) {
        alert('אנא הזיני מפתח API תקין או לחצי "אולי אחר כך".');
        return;
    }
    localStorage.setItem(GEMINI_API_KEY_STORAGE_KEY, inputVal);
    
    const panelInput = document.getElementById('geminiApiKey');
    if (panelInput) panelInput.value = inputVal;
    
    const stateElem = document.getElementById('geminiKeyState');
    if (stateElem) stateElem.innerText = 'מפתח שמור מקומית בדפדפן.';
    
    closeApiKeyModal();
}

function closeApiKeyModal() {
    const modal = document.getElementById('apiKeyModal');
    if (modal) modal.style.display = 'none';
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

/* === פענוח מסמכים עם Gemini REST API === */

function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

async function extractReceiptWithGemini(file, apiKey) {
    const base64Data = await fileToBase64(file);
    const mimeType = file.type || 'image/jpeg';

    const promptText = `Act as an expert receipt and financial document OCR system. 
Analyze this image in Hebrew or English. Pay close attention to whether this document represents a charge or a refund/credit.

CRITICAL CLASSIFICATION RULE FOR transaction_type:
- Classify as 'payback' if the document is a credit note, voucher, refund, or return. Look for indicators such as: "זיכוי", "שובר זיכוי", "החזר", "תעודת זיכוי", "הודעת זיכוי", "ביטול עסקה", negative amounts (e.g. -180 or 180-), or terms like "Credit", "Refund", "Voucher", "Return".
- Classify as 'expense' ONLY when money was actually charged/spent (e.g., "חשבונית מס", "קבלה", "חשבונית מס / קבלה", regular purchase receipt).

Return a valid JSON object matching this exact structure:
{
  "date": "YYYY-MM-DD or null if missing",
  "vendor": "Merchant name exactly as printed",
  "amount": positive number,
  "currency": "ILS or USD or EUR",
  "transaction_type": "expense or payback",
  "category": "groceries or transport or dining or shopping or bills or other"
}

Return ONLY the JSON object.`;

    const payload = {
        contents: [
            {
                parts: [
                    { text: promptText },
                    {
                        inlineData: {
                            mimeType: mimeType,
                            data: base64Data
                        }
                    }
                ]
            }
        ],
        generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.1
        }
    };

    let candidateModels = [
        'gemini-2.5-flash',
        'gemini-2.5-flash-lite',
        'gemini-2.0-flash',
        'gemini-1.5-flash'
    ];
    try {
        const listRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`);
        if (listRes.ok) {
            const listData = await listRes.json();
            const availableFlashModels = (listData.models || [])
                .map(m => m.name.replace('models/', ''))
                .filter(name => name.includes('flash') && m_canGenerate(listData.models, name));
            if (availableFlashModels.length > 0) {
                availableFlashModels.sort((a, b) => (a.includes('lite') ? -1 : 1));
                candidateModels = availableFlashModels;
            }
        }
    } catch (e) {
        console.warn('Could not list models, falling back to default Gemini models.', e);
    }

    let lastError = null;

    for (const model of candidateModels) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
        
        for (let attempt = 1; attempt <= 2; attempt++) {
            try {
                const response = await fetch(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });

                if (response.ok) {
                    const data = await response.json();
                    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
                    if (!rawText) throw new Error('המודל לא החזיר תשובה מהתמונה.');

                    const cleanJson = rawText.replace(/```json/gi, '').replace(/```/g, '').trim();
                    return JSON.parse(cleanJson);
                }

                if (response.status === 503) {
                    await new Promise(r => setTimeout(r, 1200));
                    continue;
                }

                if (response.status === 404) {
                    break;
                }

                const errData = await response.json();
                throw new Error(errData.error?.message || `שגיאת שרת (${response.status})`);
            } catch (err) {
                lastError = err;
            }
        }
    }

    throw lastError || new Error('השרתים עמוסים כרגע. אנא נסי שוב בעוד מספר שניות.');
}

function m_canGenerate(models, name) {
    const found = models.find(m => m.name === `models/${name}`);
    return found && found.supportedGenerationMethods && found.supportedGenerationMethods.includes('generateContent');
}

function applyGeminiReceipt(receipt) {
    const vendorLower = (receipt.vendor || '').toLowerCase();
    
    // זיהוי אם מדובר בזיכוי לפי המודל או לפי מילות מפתח מפורשות
    const isPayback = receipt.transaction_type === 'payback' || 
                      vendorLower.includes('זיכוי') || 
                      vendorLower.includes('החזר') || 
                      vendorLower.includes('refund') || 
                      vendorLower.includes('credit');

    const date = /^\d{4}-\d{2}-\d{2}$/.test(receipt.date || '') ? receipt.date : todayStr;
    const categoryMap = { 
        groceries: 'סופרמרקט', 
        transport: 'תחבורה ודלק', 
        dining: 'מזון ומסעדות', 
        shopping: 'קניות וביגוד', 
        bills: 'חשבונות', 
        other: 'שונות' 
    };

    document.getElementById('aiDocType').value = isPayback ? 'refund' : 'expense';
    document.getElementById('aiStore').value = receipt.vendor || '';
    document.getElementById('aiDate').value = date;
    document.getElementById('aiAmount').value = Number(receipt.amount) > 0 ? receipt.amount : '';
    document.getElementById('aiCat').value = categoryMap[(receipt.category || '').toLowerCase()] || (isPayback ? 'קניות וביגוד' : 'שונות');
    document.getElementById('docTypeTag').innerText = isPayback ? 'זוהה: שובר זיכוי (+)' : 'זוהה: קבלה (-)';
    document.getElementById('docTypeTag').className = isPayback ? 'badge badge-refund' : 'badge';
    document.getElementById('extractedForm').style.display = 'block';
}

async function handleFileUpload() {
    const fileInput = document.getElementById('fileInput');
    const file = fileInput.files[0];
    if (!file) return;

    const status = document.getElementById('ocrStatus');
    const apiKey = document.getElementById('geminiApiKey').value.trim() || localStorage.getItem(GEMINI_API_KEY_STORAGE_KEY);
    document.getElementById('extractedForm').style.display = 'none';

    if (!apiKey) {
        status.innerText = 'יש להזין מפתח Gemini API לפני ביצוע סריקה.';
        return;
    }

    status.innerText = 'מפענח את המסמך בעזרת Gemini AI...';
    try {
        const receipt = await extractReceiptWithGemini(file, apiKey);
        applyGeminiReceipt(receipt);
        status.innerText = 'הפענוח הושלם בהצלחה!';
    } catch (error) {
        console.error('Gemini OCR error:', error);
        status.innerText = 'שגיאה בפענוח: ' + error.message;
    }
}

/* === פעולות ממשק וטאבים === */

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
function isAllowedTransactionDate(date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > todayStr) return false;
    const [year, month, day] = date.split('-').map(Number);
    const parsedDate = new Date(year, month - 1, day);
    return parsedDate.getFullYear() === year && parsedDate.getMonth() === month - 1 && parsedDate.getDate() === day;
}

function getTotalBudget() {
    const monthlyBudgets = JSON.parse(localStorage.getItem(MONTHLY_BUDGETS_STORAGE_KEY) || '{}');
    return parseInt(monthlyBudgets[selectedMonthKey] ?? localStorage.getItem(TOTAL_BUDGET_STORAGE_KEY) ?? DEFAULT_TOTAL_BUDGET);
}

function updateMonthLabel() {
    const [year, month] = selectedMonthKey.split('-').map(Number);
    const label = document.getElementById('selectedMonthLabel');
    if (label) label.innerText = new Date(year, month - 1, 1).toLocaleDateString('he-IL', { month: 'long', year: 'numeric' });
}

function setSelectedMonth(monthKey, shouldRender = true) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(monthKey)) return;
    selectedMonthKey = monthKey;
    localStorage.setItem(SELECTED_MONTH_STORAGE_KEY, selectedMonthKey);
    updateMonthLabel();
    const [year, month] = selectedMonthKey.split('-').map(Number);
    const currentMonthKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
    const isCurrentMonth = selectedMonthKey === currentMonthKey;
    const isFutureMonth = selectedMonthKey > currentMonthKey;
    const defaultDay = isCurrentMonth ? Math.min(today.getDate(), new Date(year, month, 0).getDate()) : 1;
    const defaultDate = isFutureMonth ? '' : `${selectedMonthKey}-${String(defaultDay).padStart(2, '0')}`;
    const manualDateInput = document.getElementById('manualExpenseDate');
    const incomeDateInput = document.getElementById('incomeDate');
    if (manualDateInput) manualDateInput.value = defaultDate;
    if (incomeDateInput) incomeDateInput.value = defaultDate;
    if (shouldRender) renderDashboard();
}

function changeMonth(offset) {
    const [year, month] = selectedMonthKey.split('-').map(Number);
    const nextMonth = new Date(year, month - 1 + offset, 1);
    setSelectedMonth(`${nextMonth.getFullYear()}-${String(nextMonth.getMonth() + 1).padStart(2, '0')}`);
}

function saveExpenses(exp, checkAlert = false) {
    localStorage.setItem(EXPENSES_STORAGE_KEY, JSON.stringify(exp));
    renderDashboard(checkAlert);
}

function saveIncomesList(inc) {
    localStorage.setItem(INCOMES_STORAGE_KEY, JSON.stringify(inc));
    renderDashboard();
}

function updateTotalBudget(newVal) {
    const monthlyBudgets = JSON.parse(localStorage.getItem(MONTHLY_BUDGETS_STORAGE_KEY) || '{}');
    monthlyBudgets[selectedMonthKey] = Number(newVal);
    localStorage.setItem(MONTHLY_BUDGETS_STORAGE_KEY, JSON.stringify(monthlyBudgets));
    renderDashboard();
}

function closeExceededModal() { 
    const modal = document.getElementById('exceededModal');
    if (modal) modal.style.display = 'none'; 
}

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

function saveExtractedDocument() {
    const docType = document.getElementById('aiDocType').value;
    const store = document.getElementById('aiStore').value.trim() || 'מסמך שנסרק';
    const date = document.getElementById('aiDate').value;
    const amount = parseFloat(document.getElementById('aiAmount').value);
    if (!isAllowedTransactionDate(date)) { alert('ניתן להזין תאריך עד היום בלבד'); return; }
    if (isNaN(amount) || amount <= 0) { alert('אנא הזיני תאריך וסכום תקינים'); return; }
    setSelectedMonth(date.slice(0, 7), false);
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

function saveIncome() {
    const source = document.getElementById('incomeSource').value.trim();
    const date = document.getElementById('incomeDate').value;
    const amount = parseFloat(document.getElementById('incomeAmount').value);
    const cat = document.getElementById('incomeCat').value;
    if (!isAllowedTransactionDate(date)) { alert('ניתן להזין תאריך עד היום בלבד'); return; }
    if (!source || isNaN(amount) || amount <= 0) { alert('אנא הזיני פרטים תקינים'); return; }
    setSelectedMonth(date.slice(0, 7), false);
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
    if (!isAllowedTransactionDate(date)) { alert('ניתן להזין תאריך עד היום בלבד'); return; }
    if (!store || isNaN(amount) || amount <= 0) { alert('אנא הזיני פרטים תקינים'); return; }
    setSelectedMonth(date.slice(0, 7), false);
    const exp = getExpenses();
    exp.push({ id: Date.now(), store, date, amount, cat });
    saveExpenses(exp, true);
    document.getElementById('manualStore').value = '';
    document.getElementById('manualExpenseAmount').value = '';
    switchTableTab('expenses');
}

function deleteExpense(id) { saveExpenses(getExpenses().filter(e => e.id !== id)); }
function deleteIncome(id) { saveIncomesList(getIncomes().filter(i => i.id !== id)); }

function resetAllTransactions() {
    const confirmed = window.confirm('האם למחוק את כל ההוצאות והזיכויים? פעולה זו לא תשפיע על יעד התקציב הנוכחי.');
    if (!confirmed) return;

    localStorage.setItem(EXPENSES_STORAGE_KEY, JSON.stringify([]));
    localStorage.setItem(INCOMES_STORAGE_KEY, JSON.stringify([]));

    const alertBanner = document.getElementById('globalAlertBanner');
    if (alertBanner) {
        alertBanner.style.display = 'none';
        alertBanner.innerHTML = '';
    }

    const exceededModal = document.getElementById('exceededModal');
    if (exceededModal) exceededModal.style.display = 'none';

    renderDashboard();
}

/* === רינדור הדשבורד, גרף ותובנות === */

function renderDashboard(checkAlert = false) {
    const expenses = getExpenses().filter(item => item.date && item.date.slice(0, 7) === selectedMonthKey);
    const incomes = getIncomes().filter(item => item.date && item.date.slice(0, 7) === selectedMonthKey);
    const totalBudgetLimit = getTotalBudget();
    
    expenses.sort((a, b) => new Date(b.date) - new Date(a.date));
    incomes.sort((a, b) => new Date(b.date) - new Date(a.date));
    
    const expenseTbody = document.getElementById('txTableBody');
    if (expenseTbody) {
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

        renderInsights(totalExpenses, totalBudgetLimit, catTotals, totalIncomes, selectedMonthKey);
        renderExpensesDonut(totalExpenses, catTotals);
    }
}

function renderExpensesDonut(total, catTotals) {
    const donut = document.getElementById('expensesDonutChart');
    const legend = document.getElementById('chartLegendContainer');
    document.getElementById('donutTotalVal').innerText = `₪${total.toFixed(0)}`;
    if (total === 0) {
        donut.style.background = '#e5e7eb';
        legend.innerHTML = '<div style="font-size:12px; color:#9ca3af;">אין הוצאות להצגה החודש</div>';
        return;
    }
    const gradientParts = [];
    let accumulatedPercent = 0;
    let legendHtml = '';
    for (const [category, amount] of Object.entries(catTotals)) {
        if (amount > 0) {
            const percent = (amount / total) * 100;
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

function renderInsights(spent, limit, catTotals, incomes, monthKey) {
    const container = document.getElementById('insightsContainer');
    const diff = limit - spent;
    const [year, month] = monthKey.split('-').map(Number);
    const daysInMonth = new Date(year, month, 0).getDate();
    const isCurrentMonth = monthKey === `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
    const daysRemaining = isCurrentMonth ? Math.max(1, daysInMonth - today.getDate()) : daysInMonth;
    let topCat = 'שונות';
    let maxVal = 0;
    for (const [cat, val] of Object.entries(catTotals)) {
        if (val > maxVal) { maxVal = val; topCat = cat; }
    }
    let itemsHtml = diff < 0
        ? `<div class="insight-item"><span>🚨</span><div><strong>חריגה מהיעד:</strong> הוצאת <strong>₪${Math.abs(diff).toFixed(0)}</strong> מעבר לתקציב. מומלץ להקפיא הוצאות שאינן חיוניות עד סוף החודש.</div></div>`
        : `<div class="insight-item"><span>🎯</span><div><strong>סטטוס יעד:</strong> נותרו לך עוד <strong>₪${diff.toFixed(0)}</strong> לניצול החודש. ${isCurrentMonth ? `תקציב יומי מומלץ עד סוף החודש (${daysRemaining} ימים): <strong>₪${(diff / daysRemaining).toFixed(0)} ליום</strong>.` : ''}</div></div>`;
    
    if (maxVal > 0) {
        const potentialMonthlySaving = (maxVal * 0.15).toFixed(0);
        const potentialAnnualSaving = (potentialMonthlySaving * 12).toLocaleString();
        itemsHtml += `<div class="insight-item"><span>📊</span><div><strong>מוקד הוצאה מרכזי:</strong> רוב התקציב החודש הופנה ל-<strong>${topCat}</strong> (₪${maxVal.toFixed(0)}).</div></div><div class="insight-item insight-savings-box"><span>💡</span><div><strong>תובנת חיסכון מההרגלים שלך:</strong> צמצום של 15% בלבד בהוצאות על <em>${topCat}</em> יחסוך לך כ-<strong>₪${potentialMonthlySaving} החודש</strong>, ויצטבר לחיסכון שנתי מרשים של <strong>₪${potentialAnnualSaving}</strong>!</div></div>`;
    }
    if (incomes > 0) {
        itemsHtml += `<div class="insight-item"><span>💰</span><div><strong>שיעור חיסכון משוער:</strong> כרגע את שומרת על <strong>${Math.max(0, Math.round(((incomes - spent) / incomes) * 100))}%</strong> מהכנסותייך לחיסכון נקי.</div></div>`;
    }
    container.innerHTML = itemsHtml;
}