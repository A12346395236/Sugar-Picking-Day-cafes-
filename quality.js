
// 持續漂浮可由使用者暫停，保留各項手動觸發的一次性互動。
(() => {
    const button = document.querySelector('.motion-toggle');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let paused = false;
    function sync() {
        button.hidden = reduced.matches;
        button.setAttribute('aria-pressed', String(paused));
        button.textContent = paused ? '繼續漂浮動畫' : '暫停漂浮動畫';
        button.setAttribute('aria-label', paused ? '繼續首頁持續漂浮動畫' : '暫停首頁持續漂浮動畫');
        document.documentElement.classList.toggle('hero-float-paused', paused);
    }
    button.addEventListener('click', () => { paused = !paused; sync(); });
    reduced.addEventListener('change', sync);
    sync();
})();
