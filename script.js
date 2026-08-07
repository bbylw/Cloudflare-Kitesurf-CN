/* ═══════════════════════════════════════════════════════
   Kitesurf 中文站 · 交互脚本
   1. 滚动进度条    2. 导航栏状态     3. 移动端菜单
   4. 滚动渐显      5. WPT 进度条动画  6. 数字计数动画
   7. 代码标签切换  8. 一键复制       9. 平滑滚动
   10. 卡片光晕跟随 11. 返回顶部      12. 键盘可访问性
   ═══════════════════════════════════════════════════════ */

(function () {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ── 1. 滚动进度条 ───────────────────────────────── */
  const progressBar = document.getElementById('scrollProgress');
  const nav = document.getElementById('nav');
  const backToTop = document.getElementById('backToTop');

  let rafPending = false;
  function onScroll() {
    if (rafPending) return;
    rafPending = true;
    requestAnimationFrame(() => {
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const pct = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;

      if (progressBar) progressBar.style.width = pct + '%';

      // 导航栏加深
      if (nav) nav.classList.toggle('scrolled', scrollTop > 20);

      // 返回顶部按钮
      if (backToTop) backToTop.classList.toggle('show', scrollTop > 600);

      rafPending = false;
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ── 2. 移动端菜单 ───────────────────────────────── */
  const menuToggle = document.getElementById('menuToggle');
  const mobileMenu = document.getElementById('mobileMenu');

  if (menuToggle && mobileMenu) {
    menuToggle.addEventListener('click', () => {
      const isOpen = mobileMenu.classList.toggle('open');
      menuToggle.setAttribute('aria-expanded', String(isOpen));
      menuToggle.setAttribute('aria-label', isOpen ? '关闭菜单' : '打开菜单');
    });

    // 点击菜单项后自动关闭
    mobileMenu.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        mobileMenu.classList.remove('open');
        menuToggle.setAttribute('aria-expanded', 'false');
      });
    });

    // 点击外部关闭
    document.addEventListener('click', (e) => {
      if (!mobileMenu.contains(e.target) && !menuToggle.contains(e.target)) {
        mobileMenu.classList.remove('open');
        menuToggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  /* ── 3. 滚动渐显 ─────────────────────────────────── */
  const revealEls = document.querySelectorAll('.reveal');

  if (prefersReducedMotion || !('IntersectionObserver' in window)) {
    revealEls.forEach((el) => el.classList.add('on'));
  } else {
    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('on');
          revealObserver.unobserve(entry.target);
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -40px 0px' }
    );

    // 为同组元素添加错开延迟，形成瀑布式出现
    const groups = [
      '.metrics', '.problem-grid', '.features', '.principles',
      '.stack-grid', '.standards', '.split', '.faq-list', '.components'
    ];
    groups.forEach((selector) => {
      const container = document.querySelector(selector);
      if (!container) return;
      Array.from(container.children).forEach((child, i) => {
        if (child.classList.contains('reveal')) {
          child.style.transitionDelay = Math.min(i * 70, 420) + 'ms';
        }
      });
    });

    revealEls.forEach((el) => revealObserver.observe(el));
  }

  /* ── 4. WPT 标准覆盖率进度条动画 ─────────────────── */
  const stdCells = document.querySelectorAll('.std-cell[data-pct]');
  if (stdCells.length) {
    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      stdCells.forEach((cell) => {
        const bar = cell.querySelector('.bar');
        if (bar) bar.style.width = cell.dataset.pct + '%';
      });
    } else {
      const barObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const cell = entry.target;
            const bar = cell.querySelector('.bar');
            if (bar) {
              // 稍作延迟，让渐显动画先跑
              setTimeout(() => { bar.style.width = cell.dataset.pct + '%'; }, 200);
            }
            barObserver.unobserve(cell);
          });
        },
        { threshold: 0.35 }
      );
      stdCells.forEach((cell) => barObserver.observe(cell));
    }
  }

  /* ── 5. 首屏数字计数动画 ─────────────────────────── */
  const counters = document.querySelectorAll('.metric .num[data-count]');
  if (counters.length && !prefersReducedMotion) {
    const animateCount = (el) => {
      const target = parseFloat(el.dataset.count);
      const suffix = el.dataset.suffix || '';
      const isDecimal = String(el.dataset.count).includes('.');
      const duration = 1400;
      const start = performance.now();

      function tick(now) {
        const elapsed = now - start;
        const t = Math.min(elapsed / duration, 1);
        // easeOutExpo
        const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
        const value = target * eased;
        el.textContent = (isDecimal ? value.toFixed(1) : Math.round(value)) + suffix;
        if (t < 1) requestAnimationFrame(tick);
        else el.textContent = el.dataset.count + suffix;
      }
      requestAnimationFrame(tick);
    };

    if ('IntersectionObserver' in window) {
      const countObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            animateCount(entry.target);
            countObserver.unobserve(entry.target);
          });
        },
        { threshold: 0.5 }
      );
      counters.forEach((el) => countObserver.observe(el));
    } else {
      counters.forEach(animateCount);
    }
  }

  /* ── 6. 代码示例标签切换 ─────────────────────────── */
  const tabButtons = document.querySelectorAll('.tab-btn');
  const tabPanes = document.querySelectorAll('.tab-pane');

  function activateTab(name) {
    tabButtons.forEach((btn) => {
      const isActive = btn.dataset.tab === name;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', String(isActive));
    });
    tabPanes.forEach((pane) => {
      pane.classList.toggle('active', pane.id === 'tab-' + name);
    });
  }

  tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => activateTab(btn.dataset.tab));

    // 键盘左右方向键切换
    btn.addEventListener('keydown', (e) => {
      const list = Array.from(tabButtons);
      const idx = list.indexOf(btn);
      let nextIdx = null;
      if (e.key === 'ArrowRight') nextIdx = (idx + 1) % list.length;
      if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + list.length) % list.length;
      if (nextIdx !== null) {
        e.preventDefault();
        list[nextIdx].focus();
        activateTab(list[nextIdx].dataset.tab);
      }
    });
  });

  /* ── 7. 一键复制代码 ─────────────────────────────── */
  document.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const block = btn.closest('.code-block');
      if (!block) return;
      const pre = block.querySelector('pre');
      if (!pre) return;

      const text = pre.innerText.replace(/\u00a0/g, ' ');
      const original = btn.dataset.originalText || btn.textContent;
      btn.dataset.originalText = original;

      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(text);
        } else {
          // 降级方案：适配 file:// 协议与旧浏览器
          const ta = document.createElement('textarea');
          ta.value = text;
          ta.setAttribute('readonly', '');
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          ta.style.pointerEvents = 'none';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          document.body.removeChild(ta);
        }
        btn.textContent = '已复制 ✓';
        btn.classList.add('copied');
      } catch (err) {
        btn.textContent = '复制失败';
      }

      setTimeout(() => {
        btn.textContent = original;
        btn.classList.remove('copied');
      }, 1800);
    });
  });

  /* ── 8. 平滑滚动（带导航栏偏移） ─────────────────── */
  const NAV_OFFSET = 84;
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', (e) => {
      const href = anchor.getAttribute('href');
      if (!href || href === '#' || href.length < 2) return;

      const target = document.querySelector(href);
      if (!target) return;

      e.preventDefault();
      const top = target.getBoundingClientRect().top + window.scrollY - NAV_OFFSET;
      window.scrollTo({
        top: Math.max(top, 0),
        behavior: prefersReducedMotion ? 'auto' : 'smooth'
      });

      // 更新 URL hash 但不触发跳转
      if (history.replaceState) history.replaceState(null, '', href);
    });
  });

  /* ── 9. 卡片鼠标光晕跟随 ─────────────────────────── */
  if (!prefersReducedMotion && window.matchMedia('(hover: hover)').matches) {
    document.querySelectorAll('.card').forEach((card) => {
      card.addEventListener('mousemove', (e) => {
        const rect = card.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * 100;
        const y = ((e.clientY - rect.top) / rect.height) * 100;
        card.style.setProperty('--mx', x + '%');
        card.style.setProperty('--my', y + '%');
      });
    });
  }

  /* ── 10. 返回顶部 ────────────────────────────────── */
  if (backToTop) {
    backToTop.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    });
  }

  /* ── 11. FAQ 手风琴（同时只展开一项） ────────────── */
  const faqItems = document.querySelectorAll('.faq-item');
  faqItems.forEach((item) => {
    item.addEventListener('toggle', () => {
      if (!item.open) return;
      faqItems.forEach((other) => {
        if (other !== item) other.open = false;
      });
    });
  });

  /* ── 12. 当前区块导航高亮 ───────────────────────── */
  const sections = document.querySelectorAll('section[id]');
  const navLinks = document.querySelectorAll('nav a[href^="#"]');

  if (sections.length && navLinks.length && 'IntersectionObserver' in window) {
    const sectionObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = entry.target.id;
          navLinks.forEach((link) => {
            const isCurrent = link.getAttribute('href') === '#' + id;
            link.style.color = isCurrent ? 'var(--brand-2)' : '';
          });
        });
      },
      { rootMargin: '-40% 0px -55% 0px' }
    );
    sections.forEach((sec) => sectionObserver.observe(sec));
  }

  /* ── 13. 键盘快捷键：按 / 聚焦第一个代码标签 ────── */
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && mobileMenu && mobileMenu.classList.contains('open')) {
      mobileMenu.classList.remove('open');
      if (menuToggle) menuToggle.setAttribute('aria-expanded', 'false');
    }
  });

  /* ── 14. 首屏加载完成标记 ───────────────────────── */
  window.addEventListener('load', () => {
    document.body.classList.add('loaded');
  });
})();
