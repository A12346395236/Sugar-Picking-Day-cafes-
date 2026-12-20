
// 第七階段，品牌彩蛋。所有粒子共用上限並在播放結束後清除。
(() => {
    const hero = document.querySelector('.hero');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const fine = matchMedia('(hover: hover) and (pointer: fine)');
    const layer = document.querySelector('.sweet-effect-layer');
    const note = document.querySelector('.secret-message');
    const title = hero.querySelector('h1');
    const words = [...title.querySelectorAll('.brand-word')];
    const MAX_PARTICLES = 24;
    const particleTimers = new Set();
    let noteTimer, logoTimer, frame = 0, waveTimer;
    let lastTrail = 0, lastX = 0, lastY = 0, logoCount = 0, logoStart = 0, lastCandy = -Infinity;
    function announce(text) {
        clearTimeout(noteTimer);
        note.textContent = text;
        noteTimer = setTimeout(() => { note.textContent = ''; }, 3200);
    }
    function clearParticles() {
        for (const timer of particleTimers) clearTimeout(timer);
        particleTimers.clear();
        layer.replaceChildren();
    }
    function particle(x, y, candy = false) {
        if (reduced.matches || document.hidden || layer.childElementCount >= MAX_PARTICLES) return;
        const node = document.createElement('i');
        node.className = 'sweet-particle' + (candy ? ' is-candy' : '');
        const shapes = candy ? ['🍬', '🍭', '✦', '♡'] : ['✦', '♡'];
        node.textContent = shapes[Math.floor(Math.random() * shapes.length)];
        node.style.left = Math.max(4, Math.min(innerWidth - 24, x)) + 'px';
        node.style.top = y + 'px';
        node.style.fontSize = (candy ? 17 + Math.random() * 12 : 9 + Math.random() * 9) + 'px';
        node.style.setProperty('--drift', (Math.random() * 36 - 18) + 'px');
        node.style.setProperty('--spin', (Math.random() * 220 - 110) + 'deg');
        const remove = () => { node.remove(); clearTimeout(timer); particleTimers.delete(timer); };
        const timer = setTimeout(remove, candy ? 3000 : 1500);
        particleTimers.add(timer);
        node.addEventListener('animationend', remove, { once: true });
        layer.append(node);
    }
    hero.addEventListener('pointermove', event => {
        if (event.pointerType !== 'mouse' || !fine.matches || reduced.matches) return;
        const now = performance.now();
        if (now - lastTrail < 180 || Math.hypot(event.clientX - lastX, event.clientY - lastY) < 24) return;
        lastTrail = now; lastX = event.clientX; lastY = event.clientY;
        particle(event.clientX + 5, event.clientY + 5);
    }, { passive: true });
    let touchStart;
    hero.addEventListener('pointerdown', event => {
        if (event.pointerType === 'mouse') return;
        touchStart = { id: event.pointerId, x: event.clientX, y: event.clientY, at: performance.now() };
    }, { passive: true });
    hero.addEventListener('pointerup', event => {
        const start = touchStart; touchStart = null;
        if (!start || start.id !== event.pointerId || reduced.matches || event.target.closest('button,a,input,dialog')) return;
        if (performance.now() - start.at > 650 || Math.hypot(event.clientX - start.x,event.clientY - start.y) > 12) return;
        particle(event.clientX - 6,event.clientY);
        particle(event.clientX + 9,event.clientY + 8);
    }, { passive: true });
    hero.addEventListener('pointercancel', () => { touchStart = null; }, { passive: true });

    function resetTitle() {
        cancelAnimationFrame(frame); frame = 0;
        clearTimeout(waveTimer);
        title.classList.remove('is-waving');
        for (const word of words) { word.style.removeProperty('--pull-x'); word.style.removeProperty('--pull-y'); }
    }
    title.addEventListener('pointerenter', event => {
        if (reduced.matches || event.pointerType !== 'mouse' || !fine.matches) return;
        title.classList.add('is-waving');
        clearTimeout(waveTimer);
        waveTimer = setTimeout(() => title.classList.remove('is-waving'), 1100);
    });
    title.addEventListener('pointermove', event => {
        if (reduced.matches || event.pointerType !== 'mouse' || !fine.matches) return;
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
            frame = 0;
            for (const word of words) {
                const rect = word.getBoundingClientRect();
                const x = Math.max(-4,Math.min(4,(event.clientX - rect.x - rect.width/2)*.025));
                const y = Math.max(-3,Math.min(3,(event.clientY - rect.y - rect.height/2)*.04));
                word.style.setProperty('--pull-x',x+'px');
                word.style.setProperty('--pull-y',y+'px');
            }
        });
    }, { passive: true });
    title.addEventListener('pointerleave',resetTitle);
    title.addEventListener('pointercancel',resetTitle);
    fine.addEventListener('change',resetTitle);

    document.querySelector('.hero-logo').addEventListener('click', () => {
        const now = performance.now();
        if (!logoCount || now - logoStart > 4000) { logoCount = 0; logoStart = now; }
        clearTimeout(logoTimer);
        logoCount++;
        logoTimer = setTimeout(() => { logoCount = 0; }, 4000);
        if (logoCount < 5) return;
        logoCount = 0;
        if (now - lastCandy < 3200) return;
        lastCandy = now;
        announce('找到糖果彩蛋了，送你一點甜！♡');
        if (!reduced.matches) for (let i=0;i<16;i++) particle((i+.5)/16*innerWidth, -24-Math.random()*100, true);
    });

    const seal = document.querySelector('.secret-seal');
    const expressions = [
        { eyes:'M51 47v8m18-8v8', mouth:'M40 63c6 22 33 22 40 0', label:'微笑' },
        { eyes:'M46 52q5-10 10 0m9-5v8', mouth:'M40 63c6 22 33 22 40 0', label:'眨眼' },
        { eyes:'M46 51q5-8 10 0m8 0q5-8 10 0', mouth:'M44 65q16 15 32 0', label:'開心' }
    ];
    let expression = 0;
    seal.addEventListener('click', () => {
        expression = (expression+1)%expressions.length;
        const next = expressions[expression];
        seal.querySelector('.seal-eyes').setAttribute('d',next.eyes);
        seal.querySelector('.seal-mouth').setAttribute('d',next.mouth);
        seal.setAttribute('aria-label','笑臉貼紙，目前'+next.label+'，點擊切換表情');
    });
    const flower = document.querySelector('.secret-flower');
    flower.addEventListener('click', async () => {
        if (flower.classList.contains('is-turning')) return;
        flower.classList.add('is-turning');
        try {
            if (reduced.matches) await new Promise(resolve => setTimeout(resolve,450));
            else await Promise.allSettled(flower.querySelector('.flower-petals').getAnimations().map(a=>a.finished));
        } finally { flower.classList.remove('is-turning'); }
    });
    // 新增的小語只用於彩蛋回饋，不更動原有品牌理念。
    const wishes = ['今天的你，也值得一點甜。','慢慢來，幸福正在路上。','留一點時間，給喜歡的日常。','願你的今天，有溫柔相伴。','把小小的開心，好好收藏。'];
    let previousWish = -1;
    document.querySelector('.footer-heart').addEventListener('click', () => {
        const choices = wishes.map((_,i)=>i).filter(i=>i!==previousWish);
        previousWish = choices[Math.floor(Math.random()*choices.length)];
        announce(wishes[previousWish]+' ♡');
    });
    reduced.addEventListener('change', () => { clearParticles(); resetTitle(); });
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) { clearParticles(); resetTitle(); logoCount=0; }
    });
})();

