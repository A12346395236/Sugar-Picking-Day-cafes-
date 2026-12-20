// 動畫只增強既有內容。沒有 JavaScript 時，導覽與所有區塊仍可閱讀。
(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const hero = document.querySelector('.hero');

    const header = hero.querySelector('.hero-bar');
    const nav = header.querySelector('nav');
    const toggle = nav.querySelector('.nav-toggle');
    const shade = hero.querySelector('.nav-shade');
    const compact = window.matchMedia('(width < 1200px)');
    const topLink = document.querySelector('.back-to-top');
    const links = [...nav.querySelectorAll('a')];
    // 三個導覽項目依序涵蓋品牌與理念、公告至價目表、店鋪與頁尾。
    const sections = links.map(link => document.querySelector(link.hash === '#menu' ? '.releases' : link.hash));

    function setMenu(open) {
        toggle.setAttribute('aria-expanded', String(open));
        shade.hidden = !open;
        if (open) header.classList.remove('is-hidden');
    }

    function syncNavigation() {
        const focused = document.activeElement;
        nav.classList.toggle('is-compact', compact.matches);
        setMenu(false);
        if (compact.matches && nav.contains(focused)) toggle.focus({ preventScroll: true });
        if (!compact.matches && focused === toggle) links[0].focus({ preventScroll: true });
    }

    function dismissMenu() {
        setMenu(false);
        toggle.focus({ preventScroll: true });
    }

    syncNavigation();
    compact.addEventListener('change', syncNavigation);
    toggle.addEventListener('click', () => setMenu(shade.hidden));
    shade.addEventListener('click', dismissMenu);
    document.addEventListener('click', event => {
        if (!shade.hidden && (!nav.contains(event.target) || event.target.closest('a'))) setMenu(false);
    });
    document.addEventListener('focusin', event => {
        if (nav.contains(event.target)) header.classList.remove('is-hidden');
        else if (!shade.hidden) setMenu(false);
    });
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && !shade.hidden) dismissMenu();
    });

    // 累積一小段位移再切換，避免觸控捲動微幅反彈時閃爍。
    let lastY = window.scrollY;
    let current = -1;
    let pending = false;
    function updateNavigation() {
        pending = false;
        const root = document.documentElement;
        const end = Math.max(0, root.scrollHeight - root.clientHeight);
        const y = Math.max(0, Math.min(window.scrollY, end));
        const height = header.offsetHeight;
        const marker = height + Math.min(root.clientHeight * 0.2, 160);
        let active = -1;
        sections.forEach((section, index) => {
            if (section.getBoundingClientRect().top <= marker) active = index;
        });
        // 高螢幕的店鋪區可能比視窗短，向上滑出導覽時仍應標示地址。
        if (end > 0 && end - y <= height) active = links.length - 1;
        if (active !== current) {
            if (current >= 0) links[current].removeAttribute('aria-current');
            if (active >= 0) links[active].setAttribute('aria-current', 'location');
            current = active;
        }
        if (y <= height || Math.abs(y - lastY) >= 8) {
            if (y > height && !shade.hidden) setMenu(false);
            header.classList.toggle('is-hidden', y > height && y > lastY && !nav.querySelector(':focus-visible'));
            lastY = y;
        }
        topLink.classList.toggle('is-visible', y > 320);
    }

    function scheduleNavigation() {
        if (pending) return;
        pending = true;
        requestAnimationFrame(updateNavigation);
    }

    document.documentElement.classList.add('nav-ready');
    window.addEventListener('scroll', scheduleNavigation, { passive: true });
    window.addEventListener('resize', scheduleNavigation);
    window.addEventListener('pageshow', scheduleNavigation);
    updateNavigation();

    if ('IntersectionObserver' in window) {
        // 首頁離開視窗後暫停漂浮，回到頁首再繼續。
        const visibility = new IntersectionObserver(([entry]) => {
            hero.classList.toggle('is-away', !entry.isIntersecting);
        });
        visibility.observe(hero);

        if (!reduced.matches) {
            const reveal = new IntersectionObserver((entries, observer) => {
                // 同一組內容依序進場，區塊標題不計入排序。
                const sequence = new Map();
                for (const { target, isIntersecting } of entries) {
                    if (!isIntersecting) continue;
                    const group = target.parentElement;
                    const order = sequence.get(group) || 0;
                    target.style.setProperty('--delay', Math.min(order, 2) * 120 + 'ms');
                    if (!target.matches('h2')) sequence.set(group, order + 1);
                    target.classList.replace('waiting', 'has-entered');
                    observer.unobserve(target);
                }
            }, { rootMargin: '0px 0px -16px' });

            const items = document.querySelectorAll('[data-reveal]');
            for (const item of items) {
                item.classList.add('waiting');
                reveal.observe(item);
            }

            // 使用中切換到減少動態時，直接顯示剩下的內容。
            reduced.addEventListener('change', () => {
                reveal.disconnect();
                for (const item of items) item.classList.remove('waiting', 'has-entered');
            }, { once: true });
        }
    }

    // 支援捲動時間軸的瀏覽器直接使用 CSS，其餘才需要監聽捲動。
    if (!CSS.supports('animation-timeline: scroll(root block)')) {
        const bar = document.querySelector('.reading-progress');
        const root = document.documentElement;
        let frame = 0;
        function updateProgress() {
            frame = 0;
            const range = root.scrollHeight - root.clientHeight;
            const ratio = range > 0 ? Math.min(1, Math.max(0, window.scrollY / range)) : 0;
            bar.style.transform = 'scaleX(' + ratio + ')';
        }
        function scheduleProgress() {
            if (!frame && !reduced.matches) frame = requestAnimationFrame(updateProgress);
        }
        window.addEventListener('scroll', scheduleProgress, { passive: true });
        window.addEventListener('resize', scheduleProgress);
        window.addEventListener('pageshow', scheduleProgress);
        reduced.addEventListener('change', scheduleProgress);
        if ('ResizeObserver' in window) new ResizeObserver(scheduleProgress).observe(document.body);
        scheduleProgress();
    }
})();

// 甜點互動與導覽分開管理。原本的浮動、旋轉與放大繼續由 CSS 控制。
(() => {
    const tracking = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
    const photos = document.querySelectorAll('.pastry, .dessert-photo');
    let frame = 0;

    function resetTilt(photo) {
        cancelAnimationFrame(frame);
        photo.classList.remove('is-tilting');
        for (const key of ['--pitch', '--yaw', '--shadow-x', '--shadow-y']) {
            photo.style.removeProperty(key);
        }
    }

    for (const photo of photos) {
        photo.addEventListener('pointermove', event => {
            if (!tracking.matches || event.pointerType !== 'mouse') return;
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => {
                const rect = photo.getBoundingClientRect();
                const x = (event.clientX - rect.left) / rect.width * 2 - 1;
                const y = (event.clientY - rect.top) / rect.height * 2 - 1;
                photo.style.setProperty('--pitch', -y * 5 + 'deg');
                photo.style.setProperty('--yaw', x * 5 + 'deg');
                photo.style.setProperty('--shadow-x', -x * 7 + 'px');
                photo.style.setProperty('--shadow-y', -y * 5 + 'px');
                photo.classList.add('is-tilting');
            });
        });
        photo.addEventListener('pointerleave', () => resetTilt(photo));
        photo.addEventListener('pointercancel', () => resetTilt(photo));
    }
    tracking.addEventListener('change', () => photos.forEach(resetTilt));

    const dialog = document.getElementById('dessert-dialog');
    if (!dialog || typeof dialog.showModal !== 'function') return;
    const closeButton = dialog.querySelector('.detail-close');
    const panel = dialog.querySelector('.detail-scroll');
    const missing = '資料待補';

    // 品名、圖片、介紹與食材一律取自原卡片，價格只採完全相符的價目表列。
    const prices = new Map([...document.querySelectorAll('.price tbody tr')].map(row =>
        [row.cells[0].textContent.trim(), row.cells[1].textContent.trim()]
    ));
    const tastes = {
        shortcake: '酸甜草莓、輕盈的戚風蛋糕、柔滑奶油',
        pudding: '微苦焦糖、甜而不膩',
        tart: '酥脆塔皮、柔軟奶霜、酸甜之間帶著淡淡的奶香'
    };
    const products = [...document.querySelectorAll('#menu .menu_item')].map(card => {
        const text = selector => card.querySelector(selector).textContent.trim();
        const name = text('h3');
        const key = card.dataset.dessertId;
        return {
            id: key, card, name, english: text('.en'), description: text('.desc'),
            photo: card.querySelector('.dessert-photo img'),
            sketch: card.querySelector('.dessert-sketch'),
            ingredients: text('.ingredients'),
            taste: tastes[key], allergens: null, price: prices.get(name)
        };
    });

    function photoNote(photo) {
        if (!photo.dataset.photoNote) return null;
        const note = document.createElement('span');
        note.className = 'asset-note' + (photo.dataset.photoStatus === 'replacement' ? ' is-replacement' : '');
        note.textContent = photo.dataset.photoNote;
        return note;
    }

    let opener;
    let position;
    function openDetails(product, button) {
        if (dialog.open) return;
        opener = button;
        position = window.scrollY;
        const image = product.photo.cloneNode();
        image.loading = 'eager';
        const number = product.card.querySelector('.dessert-number').cloneNode(true);
        number.setAttribute('aria-hidden', 'true');
        dialog.querySelector('.detail-frame').replaceChildren(image, number, product.sketch.cloneNode(true));
        const oldNote = dialog.querySelector('.detail-art > .asset-note');
        if (oldNote) oldNote.remove();
        const note = photoNote(product.photo);
        if (note) dialog.querySelector('.detail-art').append(note);
        dialog.querySelector('#detail-name').textContent = product.name;
        dialog.querySelector('.detail-en').textContent = product.english;
        dialog.querySelector('#detail-description').textContent = product.description;
        for (const field of dialog.querySelectorAll('[data-field]')) {
            const value = product[field.dataset.field];
            field.textContent = value || missing;
            field.classList.toggle('is-missing', !value);
        }
        // 僅在原本有實體捲軸時保留寬度，避免開啟視窗時頁面跳動。
        dialog.classList.toggle('reserve-gutter', window.innerWidth > document.documentElement.clientWidth);
        dialog.showModal();
        panel.scrollTop = 0;
    }

    for (const product of products) {
        const photo = product.card.querySelector('.dessert-photo');
        const more = product.card.querySelector('.dessert-more');
        photo.disabled = false;
        more.hidden = false;
        more.setAttribute('aria-label', '查看甜點，' + product.name);
        for (const button of [photo, more]) {
            button.addEventListener('click', () => openDetails(product, button));
        }
    }

    // 收藏只保存穩定的商品 ID，所有畫面都從同一份集合產生。
    const storageKey = 'sugar-day:favorites:v1';
    const catalog = new Map(products.map(product => [product.id, product]));
    const savedDialog = document.querySelector('#saved-dialog');
    const savedList = savedDialog.querySelector('.saved-list');
    const savedNote = savedDialog.querySelector('.saved-note');
    const savedClose = savedDialog.querySelector('.detail-close');
    const savedOpen = document.querySelector('.saved-open');
    const count = savedOpen.querySelector('.saved-count');
    const toast = document.querySelector('.save-toast');
    const heartTemplate = document.querySelector('#heart-template');
    let toastTimer;
    let storageWarning = false;

    function readSaved() {
        try {
            const ids = JSON.parse(localStorage.getItem(storageKey) || '[]');
            if (!Array.isArray(ids)) return new Set();
            return new Set(ids.filter(id => catalog.has(id)));
        } catch {
            storageWarning = true;
            return new Set();
        }
    }
    let favorites = readSaved();

    function makeHeart(product) {
        const button = heartTemplate.content.firstElementChild.cloneNode(true);
        button.setAttribute('aria-label', '收藏' + product.name);
        button.addEventListener('click', () => toggleSaved(product));
        return button;
    }

    function syncHearts() {
        for (const product of products) {
            product.heart.setAttribute('aria-pressed', String(favorites.has(product.id)));
        }
        count.hidden = !favorites.size;
        count.textContent = favorites.size;
        savedOpen.setAttribute('aria-label', '我的收藏，' + favorites.size + ' 款甜點');
    }

    function renderSaved() {
        savedList.replaceChildren();
        savedDialog.querySelector('.saved-empty').hidden = favorites.size > 0;
        for (const id of favorites) {
            const product = catalog.get(id);
            const row = document.createElement('li');
            const view = document.createElement('button');
            view.type = 'button';
            view.className = 'saved-product';
            view.setAttribute('aria-haspopup', 'dialog');
            view.setAttribute('aria-controls', dialog.id);
            const image = product.photo.cloneNode();
            image.alt = '';
            image.loading = 'eager';
            const title = document.createElement('span');
            title.textContent = product.name;
            const english = document.createElement('small');
            english.lang = 'en';
            english.textContent = product.english;
            title.append(english);
            if (product.photo.dataset.photoStatus === 'replacement') {
                const note = document.createElement('small');
                note.className = 'asset-note';
                note.textContent = '照片待替換';
                title.append(note);
            }
            view.append(image, title);
            view.addEventListener('click', () => openDetails(product, view));

            const remove = makeHeart(product);
            remove.setAttribute('aria-label', '取消收藏' + product.name);
            remove.setAttribute('aria-pressed', 'true');
            row.append(view, remove);
            savedList.append(row);
        }
    }

    function announceSaved(message) {
        if (storageWarning) message += '（瀏覽器無法儲存，僅限本次瀏覽）';
        if (savedDialog.open) {
            savedNote.textContent = message;
        } else {
            clearTimeout(toastTimer);
            toast.textContent = message;
            toastTimer = setTimeout(() => { toast.textContent = ''; }, storageWarning ? 4500 : 2200);
        }
    }

    function toggleSaved(product) {
        const adding = !favorites.has(product.id);
        const index = [...favorites].indexOf(product.id);
        if (adding) favorites.add(product.id);
        else favorites.delete(product.id);
        try {
            localStorage.setItem(storageKey, JSON.stringify([...favorites]));
            storageWarning = false;
        } catch {
            storageWarning = true;
        }
        product.heart.classList.toggle('celebrate', adding);
        syncHearts();
        if (savedDialog.open) {
            renderSaved();
            const next = savedList.children[Math.min(index, favorites.size - 1)];
            (next?.querySelector('.save-heart') || savedClose).focus({ preventScroll: true });
        }
        announceSaved(adding ? '已收藏這份甜蜜 ♡' : '已取消收藏');
    }

    for (const product of products) {
        product.heart = makeHeart(product);
        product.card.querySelector('.dessert-more').after(product.heart);
    }
    syncHearts();
    savedOpen.parentElement.hidden = false;
    savedOpen.addEventListener('click', () => {
        toast.textContent = '';
        savedNote.textContent = storageWarning ? '瀏覽器無法儲存，僅限本次瀏覽。' : '';
        renderSaved();
        savedDialog.classList.toggle('reserve-gutter', window.innerWidth > document.documentElement.clientWidth);
        savedDialog.showModal();
        savedDialog.querySelector('.saved-panel').scrollTop = 0;
    });
    savedClose.addEventListener('click', () => savedDialog.close());
    savedDialog.addEventListener('click', event => {
        if (event.target === savedDialog) savedDialog.close();
    });
    savedDialog.addEventListener('close', () => {
        const toggle = document.querySelector('.nav-toggle');
        (toggle.offsetWidth ? toggle : savedOpen).focus({ preventScroll: true });
    });
    window.addEventListener('storage', event => {
        if (event.key !== storageKey && event.key !== null) return;
        favorites = readSaved();
        syncHearts();
        if (savedDialog.open) renderSaved();
    });

    // 先從上次結果以外的商品公平抽選，再播放逐漸減速的名稱輪播。
    const picker = document.querySelector('.daily-pick');
    const draw = picker.querySelector('.pick-start');
    const viewPick = picker.querySelector('.pick-view');
    const rolling = picker.querySelector('.pick-spinning');
    const message = picker.querySelector('.pick-message');
    const gift = picker.querySelector('.pick-gift');
    const resultPhoto = picker.querySelector('.pick-photo');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let lastPick;
    let drawing = false;

    function finishDraw(winner) {
        lastPick = winner;
        const image = winner.photo.cloneNode();
        image.loading = 'eager';
        resultPhoto.replaceChildren(image, winner.sketch.cloneNode(true));
        const note = photoNote(winner.photo);

        resultPhoto.hidden = false;
        gift.setAttribute('hidden', '');
        rolling.hidden = true;
        const title = document.createElement('strong');
        title.textContent = winner.name;
        message.replaceChildren('今天的幸福是……', title);
        if (note) message.append(note);
        draw.querySelector('span').textContent = '再抽一次';
        viewPick.hidden = false;
        picker.classList.remove('is-drawing');
        draw.disabled = false;
        drawing = false;
        if (document.activeElement === document.body) draw.focus({ preventScroll: true });
    }

    function startDraw() {
        if (drawing || !products.length) return;
        drawing = true;
        draw.disabled = true;
        viewPick.hidden = true;
        picker.classList.add('is-drawing');
        const choices = products.filter(item => products.length === 1 || item !== lastPick);
        const winner = choices[Math.floor(Math.random() * choices.length)];
        const delays = [60, 65, 75, 85, 100, 120, 145, 180, 220, 275, 340];
        message.textContent = '';
        rolling.hidden = false;
        gift.removeAttribute('hidden');
        resultPhoto.hidden = true;
        draw.querySelector('span').textContent = '抽籤中…';
        const start = products.indexOf(winner) - delays.length % products.length + products.length;
        let step = 0;
        function roll() {
            if (reduced.matches || step === delays.length) {
                finishDraw(winner);
                return;
            }
            rolling.textContent = products[(start + step) % products.length].name;
            setTimeout(roll, delays[step++]);
        }
        roll();
    }
    picker.hidden = products.length === 0;
    draw.addEventListener('click', startDraw);
    viewPick.addEventListener('click', () => {
        if (!drawing && lastPick) openDetails(lastPick, viewPick);
    });

    // 退場完成前維持原生對話框的焦點限制與背景鎖定。
    async function closeDetails() {
        if (!dialog.open || dialog.classList.contains('is-closing')) return;
        dialog.classList.add('is-closing');
        await Promise.allSettled(dialog.getAnimations().map(animation => animation.finished));
        dialog.close();
        dialog.classList.remove('is-closing');
        dialog.querySelector('.detail-frame').replaceChildren();
        opener.focus({ preventScroll: true });
        if (window.scrollY !== position) window.scrollTo({ top: position, behavior: 'instant' });
    }

    closeButton.addEventListener('click', closeDetails);
    dialog.addEventListener('cancel', event => {
        event.preventDefault();
        closeDetails();
    });
    dialog.addEventListener('click', event => {
        if (event.target === dialog) closeDetails();
    });
    dialog.addEventListener('keydown', event => {
        if (event.key !== 'Tab') return;
        event.preventDefault();
        if (document.activeElement === closeButton) panel.focus({ preventScroll: true });
        else closeButton.focus({ preventScroll: true });
    });
})();

// 插畫共用單次播放控制，避免滑入後的點擊或連點重複啟動。
(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const caption = document.querySelector('.oven-caption');
    const oven = document.querySelector('.oven-action');

    async function play(button) {
        if (button.classList.contains('is-playing')) return;
        const baking = button === oven;
        button.classList.add('is-playing');
        let noteTimer;

        try {
            if (baking) {
                const showNote = () => { caption.textContent = '剛剛出爐！'; };
                if (reduced.matches) showNote();
                else noteTimer = setTimeout(showNote, 1850);
            }
            if (reduced.matches) {
                await new Promise(resolve => setTimeout(resolve, baking ? 1900 : 450));
            } else {
                const animations = button.getAnimations({ subtree: true });
                await Promise.allSettled(animations.map(animation => animation.finished));
            }
        } finally {
            clearTimeout(noteTimer);
            if (baking) caption.textContent = '';
            button.classList.remove('is-playing');
        }
    }

    for (const button of document.querySelectorAll('.value-action, .oven-action')) {
        button.disabled = false;
        button.addEventListener('click', () => play(button));
        if (button !== oven) {
            button.addEventListener('pointerenter', event => {
                if (event.pointerType === 'mouse') play(button);
            });
        }
    }
})();

// 第五階段，價目表篩選與共用活動視窗。
(() => {
    const price = document.querySelector('.price');
    const controls = price.querySelector('.price-filters');
    const columns = price.querySelector('.price-columns');
    const groups = [...columns.querySelectorAll('.price-group')];
    const status = price.querySelector('.price-status');
    controls.hidden = false;
    for (const button of controls.querySelectorAll('.price-filter')) {
        button.addEventListener('click', () => {
            const category = button.dataset.filter;
            if (button.getAttribute('aria-pressed') === 'true') return;
            for (const tab of controls.querySelectorAll('.price-filter')) {
                tab.setAttribute('aria-pressed', String(tab === button));
            }
            for (const group of groups) {
                group.hidden = category !== 'all' && group.dataset.category !== category;
                group.classList.remove('filter-enter');
                if (!group.hidden) {
                    // 篩選後立即顯示，避免原有進場觀察器留下透明狀態。
                    group.classList.remove('waiting');
                    void group.offsetWidth;
                    group.classList.add('filter-enter');
                }
            }
            columns.classList.toggle('is-filtered', category !== 'all');
            const count = groups.filter(group => !group.hidden).reduce((n, group) => n + group.querySelectorAll('tbody tr').length, 0);
            status.textContent = '顯示 ' + count + ' 款甜點' + (category === 'all' ? '，布丁價格待確認' : '');
        });
    }

    const dialog = document.getElementById('event-dialog');
    if (!dialog || typeof dialog.showModal !== 'function') return;
    const close = dialog.querySelector('.event-close');
    const panel = dialog.querySelector('.event-panel');
    let opener, position;
    // 公告名稱及日期直接讀取原內容。未確認的年份、活動期間等不推測。
    const events = [...document.querySelectorAll('.release-list .news')].map(row => ({
        row, title: row.querySelector('p').textContent.trim(), date: row.querySelector('time').textContent.trim(),
        start: row.dataset.eventStart || null, end: row.dataset.eventEnd || null
    }));
    // 僅在提供含時區的完整起訖時間且目前位於期間內時顯示 NEW。
    const fullDate = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:Z|[+-]\d{2}:\d{2})$/;
    function updateNew() {
        for (const event of events) {
            const start = event.start && fullDate.test(event.start) ? Date.parse(event.start) : NaN;
            const end = event.end && fullDate.test(event.end) ? Date.parse(event.end) : NaN;
            const now = Date.now();
            event.row.querySelector('.event-new').hidden = !(Number.isFinite(start) && Number.isFinite(end) && start <= now && now <= end);
        }
    }
    for (const event of events) {
        const button = event.row.querySelector('.event-open');
        button.hidden = false;
        button.addEventListener('click', () => {
            if (dialog.open) return;
            opener = button;
            position = scrollY;
            dialog.querySelector('#event-title').textContent = event.title;
            dialog.querySelector('.event-date').textContent = event.date;
            dialog.querySelector('[data-event-field="announcement"]').textContent = event.date + '（年份待補）';
            dialog.classList.toggle('reserve-gutter', innerWidth > document.documentElement.clientWidth);
            dialog.showModal();
            dialog.scrollTop = 0;
        });
    }
    updateNew();
    document.addEventListener('visibilitychange', updateNew);
    window.addEventListener('pageshow', updateNew);
    async function dismiss() {
        if (!dialog.open || dialog.classList.contains('is-closing')) return;
        dialog.classList.add('is-closing');
        try { await Promise.allSettled(dialog.getAnimations().map(a => a.finished)); }
        finally {
            dialog.close();
            dialog.classList.remove('is-closing');
            opener?.focus({ preventScroll: true });
            if (scrollY !== position) scrollTo({ top: position, behavior: 'instant' });
        }
    }
    dialog.addEventListener('keydown', event => {
        if (event.key !== 'Tab') return;
        event.preventDefault();
        (document.activeElement === close ? panel : close).focus({ preventScroll: true });
    });
    close.addEventListener('click', dismiss);
    dialog.addEventListener('cancel', event => { event.preventDefault(); dismiss(); });
    dialog.addEventListener('click', event => { if (event.target === dialog) dismiss(); });
})();

