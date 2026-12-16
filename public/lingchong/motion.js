/* 共用一个可暂停的绘制循环。每次绘制返回目标帧率，0 表示保留当前画面，等交互再启动。 */
(function () {
  'use strict';
  // iframe 的宽度不代表手机，按输入设备判断，兼顾触控平板。
  const mobile = !!window.matchMedia?.('(pointer: coarse)').matches || (window.navigator?.maxTouchPoints || 0) > 0;
  const reduced = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const ratio = (cap, touchCap) => Math.min(window.devicePixelRatio || 1, cap, mobile ? touchCap : cap);
  function loop(element, paint, enabled = () => true) {
    let visible = true, parked = false, drawing = false;
    let raf = 0, timer = 0, due = 0, last = null;
    const available = () => visible && !parked && !document.hidden && enabled();
    function stop() {
      if (raf) cancelAnimationFrame(raf);
      if (timer) clearTimeout(timer);
      raf = timer = due = 0;
      last = null;
    }
    function queue() {
      timer = 0;
      if (available() && !raf) raf = requestAnimationFrame(frame);
    }
    function kick() {
      if (!available()) { stop(); return; }
      if (drawing) return;
      if (timer) clearTimeout(timer);
      due = 0;
      queue();
    }
    function schedule(now) {
      // 低帧率时不在每次刷新屏幕时唤醒 JS。最后一帧仍交给浏览器对齐。
      const wait = due - now - 16;
      if (wait >= 20) timer = setTimeout(queue, wait);
      else queue();
    }
    function frame() {
      raf = 0;
      if (!available()) { stop(); return; }
      const now = performance.now();
      if (now + 1 < due) { schedule(now); return; }
      const dt = last === null ? 0 : (now - last) / 1000;
      last = now;
      drawing = true;
      let fps;
      try { fps = paint(now / 1000, dt); } finally { drawing = false; }
      if (!fps || !available()) { stop(); return; }
      // 微小的屏幕刷新误差不累积；切回前台后也不追赶错过的帧。
      const interval = 1000 / fps;
      due = due && now - due < interval ? due + interval : now + interval;
      schedule(performance.now());
    }
    document.addEventListener('visibilitychange', kick);
    window.addEventListener?.('pagehide', () => { parked = true; stop(); });
    window.addEventListener?.('pageshow', () => { parked = false; kick(); });
    if (typeof IntersectionObserver !== 'undefined') {
      new IntersectionObserver(entries => {
        visible = entries[entries.length - 1].isIntersecting;
        kick();
      }).observe(element);
    }
    return kick;
  }
  window.LingMotion = { mobile, reduced, ratio, loop };
  // 3D 画面关掉（iframe 被移除或换页）时马上交还显存，不等垃圾回收。手机上几个 3D 画面的显存叠在一起，
  // 系统会把整个网页杀掉再自动重新打开，看起来就像网页自己刷新了（2026-12-16 宗主）。进后退缓存时不释放，回来还要用。
  const T = window.THREE, made = [];
  if (T && T.WebGLRenderer && !T.WebGLRenderer.lingTracked) {
    const Base = T.WebGLRenderer;
    const Tracked = function (options) { const renderer = new Base(options); made.push(renderer); return renderer; };
    Tracked.prototype = Base.prototype; Tracked.lingTracked = true;
    T.WebGLRenderer = Tracked;
  }
  window.addEventListener?.('pagehide', event => {
    if (event.persisted) return;
    for (const renderer of made.splice(0)) { try { renderer.dispose(); renderer.forceContextLoss(); } catch (e) { /* 已经释放过 */ } }
  });
})();
