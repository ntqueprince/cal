// --- Calendar data: sourced daily records, not an arithmetic calendar ---
const FASLI_DATA = window.FASLI_DATA;
const FASLI_ROWS = FASLI_DATA.dates;
const FASLI_BY_DATE = new Map(FASLI_ROWS.map(row => [row.dateISO, row]));
const MONTH_LABELS = {
    ashwin: 'आश्विन', kartik: 'कार्तिक', aghan: 'अगहन',
    poos: 'पूस', magh: 'माघ', phagun: 'फागुन',
    chait: 'चैत', baisakh: 'बैसाख', jeth: 'जेठ',
    ashadh: 'आषाढ़', sawan: 'सावन', bhado: 'भादो'
};
const FASLI_YEARS = new Map();

function monthText(lunar) {
    const prefix = { adhik: 'अधिक ', shuddh: 'शुद्ध ', regular: '' }[lunar.monthType] || '';
    return prefix + MONTH_LABELS[lunar.month];
}

function fasliText(row) {
    return row.lunarDates.map(lunar =>
        [monthText(lunar), { sudi: 'सुदी', badi: 'बदी' }[lunar.paksha], lunar.tithi, row.fasliYear].join(' ')
    ).join(' · ');
}

function renderTodayFasli(now = new Date()) {
    const row = getTodayFasali(now);
    const el = document.getElementById('todayFasliDate');
    el.textContent = row ? fasliText(row) : 'Not available in calendar data';
    el.classList.toggle('today-fasli-unavailable', !row);
    if (row?.sourceStatus === 'matched') el.title = 'Cross-checked calendar entry';
    else el.removeAttribute('title');
}

function lunarMonthKey(lunar) {
    return lunar.month + ':' + lunar.monthType;
}

for (const row of FASLI_ROWS) {
    if (!FASLI_YEARS.has(row.fasliYear)) FASLI_YEARS.set(row.fasliYear, new Map());
    const months = FASLI_YEARS.get(row.fasliYear);
    for (const lunar of row.lunarDates) {
        const key = lunarMonthKey(lunar);
        if (!months.has(key)) {
            months.set(key, { value: key, text: monthText(lunar), badi: [], sudi: [] });
        }
        months.get(key)[lunar.paksha].push({ iso: row.dateISO, date: row.date, tithi: lunar.tithi, sourceStatus: row.sourceStatus });
    }
}

function getMonthsForYear(year) {
    return [...(FASLI_YEARS.get(year)?.values() || [])];
}
function getTodayFasali(now = new Date()) {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Kolkata', day: '2-digit', month: '2-digit', year: 'numeric'
    }).formatToParts(now).map(x => [x.type, x.value]));
    return FASLI_BY_DATE.get(parts.year + '-' + parts.month + '-' + parts.day) || null;
}
function populateDaySelect(prefix, preferredValue) {
    const year = Number(document.getElementById(prefix + 'Year').value);
    const month = document.getElementById(prefix + 'Month').value;
    const side = document.getElementById(prefix + 'Paksha').value;
    const select = document.getElementById(prefix + 'Day');
    const previous = preferredValue || select.value;
    const entries = FASLI_YEARS.get(year)?.get(month)?.[side] || [];
    select.innerHTML = '';
    select.add(new Option(entries.length ? 'Day' : 'No dates in data', ''));
    const count = new Map();
    for (const item of entries) count.set(item.tithi, (count.get(item.tithi) || 0) + 1);
    for (const item of entries) {
        const showDate = count.get(item.tithi) > 1;
        const text = item.tithi + (showDate ? ' · ' + formatEnglishDate(item.iso) : '') + (item.sourceStatus === 'matched' ? ' · matched' : '');
        select.add(new Option(text, item.iso + '|' + item.tithi));
    }
    if ([...select.options].some(option => option.value === previous)) select.value = previous;
}
function getSelectedDate(prefix) {
    return document.getElementById(prefix + 'Day').value.split('|')[0];
}
const ENGLISH_MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const FULL_ENGLISH_MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
function formatEnglishDate(iso) {
    if (!iso) return '';
    const [year, month, day] = iso.split('-').map(Number);
    return day + ' ' + ENGLISH_MONTHS[month - 1] + ' ' + year;
}
function parseEnglishDate(raw) {
    const named = raw.match(/^(\d{1,2})\s+([a-z]+)\s+(\d{4})$/i);
    if (!named) return '';
    const day = Number(named[1]);
    const year = named[3];
    const token = named[2].toLowerCase();
    const month = token === 'sept' ? 9 : FULL_ENGLISH_MONTHS.findIndex((name, i) =>
        name.toLowerCase() === token || ENGLISH_MONTHS[i].toLowerCase() === token) + 1;
    if (month < 1 || month > 12 || day < 1 || day > 31) return '';
    const iso = year + '-' + String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0');
    const dt = new Date(iso + 'T00:00:00Z');
    return !isNaN(dt) && dt.toISOString().slice(0,10) === iso ? iso : '';
}
function syncEnglishControls(prefix, iso) {
    document.getElementById(prefix + 'English').value = iso;
    const input = document.getElementById(prefix + 'EnglishDisplay');
    input.value = formatEnglishDate(iso);
    input.removeAttribute('aria-invalid');
}
function applyEnglishEntry(prefix, raw, iso) {
    const display = document.getElementById(prefix + 'EnglishDisplay');
    if (!raw || FASLI_BY_DATE.has(iso)) {
        // Preserve the specific tithi when it is the same Gregorian day.
        if (iso && iso === getSelectedDate(prefix)) syncEnglishControls(prefix, iso);
        else setDateFromEnglish(prefix, iso);
        showDateRangeError();
        return true;
    }
    setDateFromEnglish(prefix, '');
    display.value = raw;
    display.setAttribute('aria-invalid', 'true');
    showDateRangeError(iso ? 'Available dates: ' + formatEnglishDate(FASLI_ROWS[0].dateISO) +
        ' to ' + formatEnglishDate(FASLI_ROWS.at(-1).dateISO) + '.' : 'Enter a valid date, e.g. 5 Dec 2026.');
    return false;
}
function showSelectedDate(prefix, iso) {
    const box = document.getElementById(prefix + 'DateInfo');
    const row = FASLI_BY_DATE.get(iso);
    box.textContent = row ? fasliText(row) + (row.sourceStatus === 'matched' ? ' · matched (cross-checked)' : ' · printed') : '';
}
function setDateFromEnglish(prefix, iso) {
    const row = FASLI_BY_DATE.get(iso);
    const year = document.getElementById(prefix + 'Year');
    const month = document.getElementById(prefix + 'Month');
    year.value = row ? String(row.fasliYear) : '';
    populateMonthSelect(month, row?.fasliYear, row ? lunarMonthKey(row) : '');
    setPakshaValue(prefix + 'Paksha', row?.paksha || 'sudi');
    populateDaySelect(prefix, row ? row.dateISO + '|' + row.tithi : '');
    syncEnglishControls(prefix, row?.dateISO || '');
    showSelectedDate(prefix, row?.dateISO);
    if (prefix === 'to') updateToDateDisplayLabel();
    return !!row;
}
function syncEnglishFromFasli(prefix) {
    const iso = getSelectedDate(prefix);
    syncEnglishControls(prefix, iso);
    showSelectedDate(prefix, iso);
    if (prefix === 'to') updateToDateDisplayLabel();
}
function resetToToday() {
    setDateFromEnglish('to', getTodayFasali()?.dateISO || '');
}
function elapsedDays(from, to) {
    if (!FASLI_BY_DATE.has(from) || !FASLI_BY_DATE.has(to) || to < from) return null;
    return Math.round((Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / 86400000);
}

function calendarDuration(fromISO, toISO) {
    const totalDays = elapsedDays(fromISO, toISO);
    if (totalDays === null) return null;
    const [sy, sm, sd] = fromISO.split('-').map(Number);
    const [ey, em] = toISO.split('-').map(Number);
    function monthAnchor(n) {
        const normalized = new Date(Date.UTC(sy, sm - 1 + n, 1));
        const y = normalized.getUTCFullYear(), m = normalized.getUTCMonth();
        const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
        return Date.UTC(y, m, Math.min(sd, last));
    }
    const end = Date.parse(toISO + 'T00:00:00Z');
    let wholeMonths = (ey - sy) * 12 + em - sm;
    if (monthAnchor(wholeMonths) > end) wholeMonths--;
    return {years: Math.floor(wholeMonths / 12), months: wholeMonths % 12, days: (end - monthAnchor(wholeMonths)) / 86400000, totalDays};
}
function durationText(v) {
    return v.years + 'Y ' + v.months + 'M ' + v.days + 'D';
}

let confirmedRange = null;

// --- UI HELPERS ---
function setPakshaValue(targetId, value) {
    const hiddenInput = document.getElementById(targetId);
    if (!hiddenInput) return;

    hiddenInput.value = value;

    // Update visual state of buttons in the same container
    const container = hiddenInput.parentElement;
    container.querySelectorAll('.paksha-pill-prominent').forEach(btn => {
        if (btn.dataset.value === value) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
}

/**
 * Updates the text label for the "To" date section based on current values.
 */
function updateToDateDisplayLabel() {
    const label = document.getElementById('toDateDisplayLabel');
    const row = FASLI_BY_DATE.get(getSelectedDate('to'));
    if (!label) return;
    if (!row) {
        label.textContent = "Today is outside the calendar data. Use Edit to select a covered date.";
        return;
    }
    label.textContent = 'Defaults to today';
}

function populateMonthSelect(select, year, preferredValue = '') {
    if (!select) return;
    const months = getMonthsForYear(Number(year));
    select.innerHTML = '';
    select.add(new Option('Month', ''));
    months.forEach(m => select.add(new Option(m.text, m.value)));
    if (months.some(m => m.value === preferredValue)) select.value = preferredValue;
}

function showDateRangeError(message = '') {
    document.getElementById('dateRangeError').textContent = message;
}


function initializeRateDropdown() {
    const rateSelect = document.getElementById('interestRate');
    if (!rateSelect) return;
    const rates = [];
    for (let i = 0.5; i <= 10; i += 0.5) {
        rates.push(i);
        if (i === 1.5) {
            rates.push(1.75);
        }
    }
    rates.forEach(rate => {
        const option = document.createElement('option');
        option.value = rate;
        option.textContent = `${rate}% monthly`;
        rateSelect.appendChild(option);
    });
}

function initializeDateRangeDropdowns() {
    for (const prefix of ['from', 'to']) {
        const year = document.getElementById(prefix + 'Year');
        const month = document.getElementById(prefix + 'Month');
        year.innerHTML = '';
        year.add(new Option('Year', ''));
        [...FASLI_YEARS.keys()].sort((a, b) => a - b).forEach(y => year.add(new Option(y, y)));
        populateMonthSelect(month);
        populateDaySelect(prefix);
        const english = document.getElementById(prefix + 'English');
        english.min = FASLI_ROWS[0].dateISO;
        english.max = FASLI_ROWS.at(-1).dateISO;
        const display = document.getElementById(prefix + 'EnglishDisplay');
        display.addEventListener('change', () => {
            const raw = display.value.trim();
            applyEnglishEntry(prefix, raw, parseEnglishDate(raw));
        });
        english.addEventListener('change', () => applyEnglishEntry(prefix, formatEnglishDate(english.value), english.value));
        english.addEventListener('click', event => {
            if (typeof english.showPicker !== 'function') return;
            try {
                english.showPicker();
                event.preventDefault();
            } catch { /* Let the browser use its built-in click behavior. */ }
        });
        year.addEventListener('change', () => {
            populateMonthSelect(month, year.value);
            populateDaySelect(prefix);
            syncEnglishFromFasli(prefix);
            showDateRangeError();
        });
        month.addEventListener('change', () => {
            populateDaySelect(prefix);
            syncEnglishFromFasli(prefix);
            showDateRangeError();
        });
        document.getElementById(prefix + 'Day').addEventListener('change', () => {
            syncEnglishFromFasli(prefix);
            showDateRangeError();
        });
    }
    setPakshaValue('fromPaksha', 'sudi');
    resetToToday();
}

function selectMode(modeValue) {
    const hiddenInputs = document.getElementsByName('calculationMode');
    hiddenInputs.forEach(input => { if (input.value === modeValue) input.checked = true; });
    document.querySelectorAll('.mode-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.mode === modeValue);
    });
}

// --- CALCULATIONS ---
function calculateTimeDifference(fromISO, toISO) {
    const totalDays = elapsedDays(fromISO, toISO);
    if (totalDays === null) return null;
    // Keep the existing calculator convention: 30-day billing months, 360-day billing years.
    const years = Math.floor(totalDays / 360);
    const rem = totalDays % 360;
    return { years, months: Math.floor(rem / 30), days: rem % 30, totalDays };
}

function calculateSimpleInterest(principal, rate, years, months, days) {
    const totalMonths = (years * 12) + months + (days / 30);
    const interest = (principal * rate * totalMonths) / 100;
    return {
        interest: interest,
        finalAmount: principal + interest,
        breakdown: [`${years} साल, ${months} माह, ${days} दिन के लिए कुल ब्याज: ₹${interest.toFixed(2)}`]
    };
}

function calculateCustomInterest(principal, rate, years, months, days) {
    let currentPrincipal = principal;
    let totalInterest = 0;
    let breakdown = [];
    for (let year = 1; year <= years; year++) {
        const yearlyInterest = (currentPrincipal * rate * 12) / 100;
        totalInterest += yearlyInterest;
        breakdown.push(`साल ${year}: ₹${yearlyInterest.toFixed(2)} (मूलधन: ₹${currentPrincipal.toFixed(2)})`);
        currentPrincipal += yearlyInterest;
    }
    if (months > 0 || days > 0) {
        const remainingTimeInMonths = months + (days / 30);
        const extraInterest = (currentPrincipal * rate * remainingTimeInMonths) / 100;
        totalInterest += extraInterest;
        breakdown.push(`अतिरिक्त ${months} माह, ${days} दिन: ₹${extraInterest.toFixed(2)} (मूलधन: ₹${currentPrincipal.toFixed(2)})`);
    }
    return { interest: totalInterest, finalAmount: principal + totalInterest, breakdown: breakdown };
}

// Result Details Toggle
window.toggleDetails = function () {
    const wrapper = document.getElementById('detailsWrapper');
    const icon = document.querySelector('#detailsToggleBtn i');
    if (!wrapper) return;
    if (wrapper.classList.contains('hidden')) {
        wrapper.classList.remove('hidden');
        if (icon) { icon.classList.replace('fa-chevron-down', 'fa-chevron-up'); }
    } else {
        wrapper.classList.add('hidden');
        if (icon) { icon.classList.replace('fa-chevron-up', 'fa-chevron-down'); }
    }
};

// --- FORM HANDLING ---
const calcForm = document.getElementById('calculatorForm');
if (calcForm) {
    calcForm.addEventListener('submit', function (e) {
        e.preventDefault();
        const principal = parseFloat(document.getElementById('principal').value);
        const rate = parseFloat(document.getElementById('interestRate').value);
        const years = parseInt(document.getElementById('years').value) || 0;
        const months = parseInt(document.getElementById('months').value) || 0;
        const days = parseInt(document.getElementById('days').value) || 0;
        const modeInput = document.querySelector('input[name="calculationMode"]:checked');
        const mode = modeInput ? modeInput.value : 'custom';

        const calcError = document.getElementById('calcError');
        calcError.textContent = '';
        if (!Number.isFinite(principal) || principal < 1 || !Number.isFinite(rate) || rate <= 0 ||
            [years, months, days].some(n => !Number.isInteger(n) || n < 0 || n > 999)) {
            calcError.textContent = 'Enter a valid amount, rate and duration.';
            return;
        }
        let result = (mode === 'simple')
            ? calculateSimpleInterest(principal, rate, years, months, days)
            : calculateCustomInterest(principal, rate, years, months, days);

        if (!Number.isFinite(result.interest) || !Number.isFinite(result.finalAmount)) {
            calcError.textContent = 'This amount and duration exceed the calculator’s supported range.';
            document.getElementById('results').classList.add('hidden');
            return;
        }
        displayResults(result, principal, rate, years, months, days, mode);
    });
}

function displayResults(result, principal, rate, years, months, days, mode) {
    const resultsDiv = document.getElementById('results');
    if (!resultsDiv) return;
    resultsDiv.classList.remove('hidden');

    const headerHtml = `<div class="flex justify-between items-center mb-3">
        <h3 class="text-md font-bold text-gray-800 flex items-center"><i class="fas fa-file-invoice-dollar text-purple-600 mr-2"></i> गणना का विवरण (Details)</h3>
        <button type="button" onclick="toggleDetails()" class="text-purple-600 p-2 bg-purple-50 rounded-full" id="detailsToggleBtn"><i class="fas fa-chevron-down"></i></button>
    </div>`;

    let detailsHtml = `<div id="detailsWrapper" class="hidden animate-in">
        <div class="breakdown-item">
            <div class="flex justify-between mb-1 text-gray-500 text-xs font-bold uppercase">विवरण (Summary):</div>
            <div class="flex justify-between mb-1"><span>मूलधन (Principal):</span><b>₹${principal.toFixed(2)}</b></div>
            <div class="flex justify-between mb-1"><span>समय (Time):</span><b>${years} साल ${months} माह ${days} दिन</b></div>
            <div class="flex justify-between"><span>दर (Rate):</span><b>${rate}% प्रति माह</b></div>
        </div>`;
    if (result.breakdown.length > 1) {
        detailsHtml += '<div class="text-[10px] text-purple-600 mt-4 mb-2 font-black uppercase tracking-widest">कंपाउंडिंग ब्रेकडाउन (Breakdown):</div>';
        result.breakdown.forEach(item => { detailsHtml += `<div class="breakdown-item text-sm py-2">${item}</div>`; });
    }
    detailsHtml += `</div>`;

    const durationHtml = confirmedRange
        ? `<div class="duration-note">
             <div><b>Selected dates:</b> ${formatEnglishDate(confirmedRange.from.dateISO)} to ${formatEnglishDate(confirmedRange.to.dateISO)}</div>
             <div><b>Actual calendar:</b> ${durationText(confirmedRange.actual)} (${confirmedRange.actual.totalDays} elapsed days)</div>
             <div><b>Interest duration:</b> ${durationText(confirmedRange.billing)} (30-day months)</div>
           </div>`
        : `<div class="duration-note"><b>Interest duration:</b> ${durationText({years, months, days})} (manual; no calendar dates selected)</div>`;

    const summaryHtml = `
        <div class="breakdown-item border-green-600 bg-green-600 mt-4 shadow-sm">
            <div class="flex justify-between text-white">
                <span>कुल ब्याज (Total Interest):</span>
                <b class="text-lg text-white">₹${result.interest.toFixed(2)}</b>
            </div>
        </div>
        <div class="breakdown-item border-purple-600 bg-purple-100 mt-2 shadow-sm">
            <div class="flex justify-between text-purple-900">
                <span>कुल राशि (Final Amount):</span>
                <b class="text-xl">₹${result.finalAmount.toFixed(2)}</b>
            </div>
        </div>
    `;

    resultsDiv.innerHTML = `<div class="result-box">${headerHtml}${durationHtml}${detailsHtml}${summaryHtml}</div>`;
    resultsDiv.scrollIntoView({ behavior: 'smooth' });
}

// --- MAIN EVENT LISTENERS ---
document.addEventListener('DOMContentLoaded', () => {
    renderTodayFasli();
    window.setInterval(renderTodayFasli, 30000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) renderTodayFasli(); });
    initializeRateDropdown();
    initializeDateRangeDropdowns();

    const yearsInput = document.getElementById('years');
    const monthsInput = document.getElementById('months');
    const daysInput = document.getElementById('days');
    const dateRangeText = document.getElementById('dateRangeText');
    const rateSelect = document.getElementById('interestRate');

    // Paksha Pill Click Handling
    document.querySelectorAll('.paksha-pill-prominent').forEach(pill => {
        pill.addEventListener('click', function () {
            setPakshaValue(this.dataset.target, this.dataset.value);
            const prefix = this.dataset.target === 'fromPaksha' ? 'from' : 'to';
            populateDaySelect(prefix);
            syncEnglishFromFasli(prefix);
            showDateRangeError();
        });
    });

    // Handle dropdown changes for display label
    ['toYear', 'toMonth', 'toDay'].forEach(id => {
        document.getElementById(id).addEventListener('change', updateToDateDisplayLabel);
    });

    for (const field of [yearsInput, monthsInput, daysInput]) {
        field.addEventListener('input', () => {
            confirmedRange = null;
            dateRangeText.textContent = 'Select Date Range';
            document.getElementById('results').classList.add('hidden');
        });
    }

    // To Date Toggle Logic (Text ↔ Edit)
    const toggleToDate = document.getElementById('enableToDate');
    const toFields = ['toYear', 'toMonth', 'toDay'];
    const toPakshaContainer = document.getElementById('toPakshaContainer');
    const toDateEditControls = document.getElementById('toDateEditControls');
    const toDateDisplayLabel = document.getElementById('toDateDisplayLabel');

    if (toggleToDate) {
        toggleToDate.addEventListener('change', function () {
            const isChecked = this.checked;

            toDateEditControls.classList.toggle('hidden', !isChecked);
            toDateDisplayLabel.classList.toggle('hidden', isChecked);
            for (const id of toFields) {
                const el = document.getElementById(id);
                el.disabled = !isChecked;
                el.classList.toggle('bg-gray-100', !isChecked);
                el.classList.toggle('cursor-not-allowed', !isChecked);
            }
            if (toPakshaContainer) {
                toPakshaContainer.classList.toggle('opacity-50', !isChecked);
                toPakshaContainer.classList.toggle('pointer-events-none', !isChecked);
            }
            showDateRangeError();
            if (!isChecked) resetToToday();
        });
    }

    // Shortcuts
    document.querySelectorAll('#rateShortcuts .ui-shortcut').forEach(btn => {
        btn.addEventListener('click', () => {
            if (rateSelect) {
                rateSelect.value = btn.dataset.value;
                document.querySelectorAll('#rateShortcuts .ui-shortcut').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
            }
        });
    });

    if (rateSelect) {
        rateSelect.addEventListener('change', () => {
            document.querySelectorAll('#rateShortcuts .ui-shortcut').forEach(b => {
                b.classList.toggle('active', b.dataset.value === rateSelect.value);
            });
        });
    }

    document.querySelectorAll('.mode-btn').forEach(btn => {
        btn.addEventListener('click', () => selectMode(btn.dataset.mode));
    });

    // Modal Events
    const modal = document.getElementById('dateRangeModal');
    const modalOpen = document.getElementById('openDateRangeBtn');
    const closeModal = () => {
        modal.classList.add('hidden');
        modalOpen.focus();
    };
    modalOpen.addEventListener('click', () => {
        if (!toggleToDate.checked) resetToToday();
        showDateRangeError();
        modal.classList.remove('hidden');
        document.getElementById('fromEnglishDisplay').focus({ preventScroll: true });
    });
    document.getElementById('closeDateRangeBtn').addEventListener('click', closeModal);
    modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
    modal.addEventListener('keydown', e => {
        if (e.key === 'Escape') { e.preventDefault(); closeModal(); return; }
        if (e.key !== 'Tab') return;
        const active = [...modal.querySelectorAll('button, input:not([type=hidden]), select, a[href]')]
            .filter(el => !el.disabled && el.getClientRects().length);
        if (!active.length) return;
        if (e.shiftKey && document.activeElement === active[0]) { e.preventDefault(); active.at(-1).focus(); }
        else if (!e.shiftKey && document.activeElement === active.at(-1)) { e.preventDefault(); active[0].focus(); }
    });

    document.getElementById('setDateRangeBtn').addEventListener('click', () => {
        for (const prefix of toggleToDate.checked ? ['from', 'to'] : ['from']) {
            const input = document.getElementById(prefix + 'EnglishDisplay');
            const raw = input.value.trim();
            if (raw !== formatEnglishDate(getSelectedDate(prefix)) &&
                !applyEnglishEntry(prefix, raw, parseEnglishDate(raw))) {
                input.focus();
                return;
            }
        }
        const from = getSelectedDate('from');
        const to = getSelectedDate('to');
        if (!from || !to) {
            showDateRangeError('Select a valid From and To date covered by the calendar.');
            return;
        }
        if (to < from) {
            showDateRangeError('To date cannot be before From date.');
            return;
        }
        const diff = calculateTimeDifference(from, to);
        if (!diff) return;
        showDateRangeError();

        // RESET: Enable all fields and fill them
        yearsInput.disabled = false;
        monthsInput.disabled = false;
        daysInput.disabled = false;

        yearsInput.value = diff.years;
        monthsInput.value = diff.months;
        daysInput.value = diff.days;

        const actual = calendarDuration(from, to);
        confirmedRange = { from: FASLI_BY_DATE.get(from), to: FASLI_BY_DATE.get(to), actual, billing: diff };
        document.getElementById('results').classList.add('hidden');
        dateRangeText.textContent = `${actual.totalDays} days · ${durationText(actual)} calendar`;
        dateRangeText.classList.remove('text-lite');
        closeModal();
    });

    selectMode('custom');
});
