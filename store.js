
// 以指定時區的日曆日期判斷營業狀態，可傳入時間測試邊界，不依賴裝置所在時區。
globalThis.SugarDayStore = Object.freeze({
    statusAt(now, settings) {
        const parts = new Intl.DateTimeFormat('en-CA', {
            timeZone: settings.timeZone, calendar: 'iso8601', numberingSystem: 'latn',
            year: 'numeric', month: '2-digit', day: '2-digit',
            hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
        }).formatToParts(now);
        const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
        const day = new Date(Date.UTC(+values.year, +values.month - 1, +values.day));
        const key = date => date.toISOString().slice(0, 10);
        const today = key(day);
        const yesterday = new Date(day.getTime() - 86400000);
        const holiday = date => settings.temporaryClosures.find(item =>
            item.start <= date && date <= (item.end || item.start));
        const result = (state, label, detail) => ({ state, label, detail, date: today });
        const time = value => { const [h, m] = value.split(':').map(Number); return h * 60 + m; };
        const minutes = +values.hour * 60 + +values.minute;
        const open = time(settings.hours.open), close = time(settings.hours.close);
        const rest = holiday(today);
        if (rest) return result('holiday', '臨時休假', rest.reason || '今日臨時休假。');
        if (settings.closedWeekdays.includes(day.getUTCDay())) {
            return result('weekly', '今日公休', '週一公休，期待下次相見。');
        }
        if (close > open) {
            if (minutes < open) return result('before', '今日尚未營業', '今日 ' + settings.hours.open + ' 開始營業。');
            if (minutes < close) return result('open', '今日營業中', '今日營業至 ' + settings.hours.close + '。');
            return result('closed', '今日已打烊', '今日營業已結束，期待下次相見。');
        }
        // 跨午夜班次須同時檢查前一日是否實際營業，休假日不延續前日班次。
        if (minutes >= open) return result('open', '今日營業中', '本次營業至翌日 ' + settings.hours.close + '。');
        const previousOpen = !settings.closedWeekdays.includes(yesterday.getUTCDay()) && !holiday(key(yesterday));
        if (minutes < close && previousOpen) return result('open', '今日營業中', '前一日營業延續至今日 ' + settings.hours.close + '。');
        if (minutes < close) return result('before', '今日尚未營業', '今日 ' + settings.hours.open + ' 開始營業。');
        return result('closed', '今日已打烊', '本時段已結束，今日 ' + settings.hours.open + ' 再次營業。');
    }
});

if (typeof document !== 'undefined') (() => {
    const settings = JSON.parse(document.getElementById('store-settings').textContent);
    const store = document.querySelector('#info');
    const status = store.querySelector('.store-status');
    const times = store.querySelectorAll('.store-details time');
    // 同一份設定供靜態資訊與即時狀態使用。
    for (const [index, value] of [settings.hours.open, settings.hours.close].entries()) {
        times[index].dateTime = value;
        times[index].textContent = value;
    }
    let refreshTimer;
    function refreshStatus() {
        clearTimeout(refreshTimer);
        const value = SugarDayStore.statusAt(new Date(), settings);
        status.dataset.state = value.state;
        const label = status.querySelector('strong'), detail = status.querySelector('.status-detail');
        if (label.textContent !== value.label) label.textContent = value.label;
        const description = value.detail + '（台灣時間）';
        if (detail.textContent !== description) detail.textContent = description;
        // 每分鐘校正，背景分頁暫停，切回時立即更新，涵蓋午夜與開關店邊界。
        if (!document.hidden) refreshTimer = setTimeout(refreshStatus, 60000 - Date.now() % 60000 + 30);
    }
    refreshStatus();
    document.addEventListener('visibilitychange', refreshStatus);
    window.addEventListener('pageshow', refreshStatus);

    const button = store.querySelector('.storefront-action');
    const greeting = store.querySelector('.shop-feedback');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    button.disabled = false;
    button.addEventListener('click', async () => {
        if (button.classList.contains('is-playing')) return;
        button.classList.add('is-playing');
        button.setAttribute('aria-busy', 'true');
        greeting.textContent = 'Welcome! 歡迎來到拾糖日和！';
        try {
            if (reduced.matches) await new Promise(resolve => setTimeout(resolve, 1800));
            else await Promise.allSettled(button.getAnimations({ subtree: true }).map(a => a.finished));
        } finally {
            button.classList.remove('is-playing');
            button.removeAttribute('aria-busy');
            greeting.textContent = '';
        }
    });
})();

