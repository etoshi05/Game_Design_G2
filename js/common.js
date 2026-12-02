
/* =========================================
   夜路・番婆｜全站共用 JS
   導覽列、目前頁面標示、滾動淡入動畫
========================================= */

document.addEventListener('DOMContentLoaded', () => {

  /* ==============================
     1. 手機版導覽選單
  ============================== */

  const menu = document.querySelector('#menu');
  const nav = document.querySelector('#navlinks');

  if (menu && nav) {

    menu.addEventListener('click', () => {
      nav.classList.toggle('open');

      const isOpen = nav.classList.contains('open');

      menu.setAttribute('aria-expanded', isOpen);
    });

  }


  /* ==============================
     2. 標示目前所在頁面
  ============================== */

  document.querySelectorAll('.navlinks a').forEach(a => {

    const currentPage = window.location.pathname;
    const linkPage = new URL(a.href).pathname;

    if (linkPage === currentPage) {
      a.classList.add('active');
    }

    a.addEventListener('click', () => {

      nav?.classList.remove('open');

      menu?.setAttribute('aria-expanded', 'false');

    });

  });


  /* ==============================
     3. 滾動淡入動畫
     全站共用 Scroll Reveal
  ============================== */

  const revealElements = document.querySelectorAll(`

    /* 通用內容 */
    .page-hero .wrap,
    .section-title,
    .lead,

    /* 通用卡片 */
    .card,
    .grid,
    .two,

    /* 故事背景 */
    .chapter-heading,
    .story-content > p,
    .story-content > .warning-box,
    .phenomenon-card,
    .mark-section .handprint-image,
    .mark-section .mark-text,
    .rule-book,
    .final-quote,
    .game-transition .story-container > *,

    /* 村落地圖 */
    .map,
    .location-card,

    /* 卡牌圖鑑 */
    .character-options,
    .character-option,

    /* 其他頁面 */
    .fade-in,
    .play-section,
    .rule-section

  `);

  // 避免同一個元素重複設定
  const uniqueElements = [...new Set(revealElements)];

  // 依照父層分組，讓內容依序出現
  const delayMap = new Map();

  uniqueElements.forEach(element => {

    const parent = element.parentElement;

    const index = delayMap.get(parent) || 0;

    element.classList.add('scroll-reveal');

    element.style.setProperty(
      '--reveal-delay',
      `${Math.min(index * 120, 600)}ms`
    );

    delayMap.set(parent, index + 1);

  });


  /* ==============================
     4. Intersection Observer
  ============================== */

  if ('IntersectionObserver' in window) {

    const observer = new IntersectionObserver(

      (entries, observer) => {

        entries.forEach(entry => {

          if (entry.isIntersecting) {

            entry.target.classList.add('is-visible');

            // 顯示後停止觀察
            observer.unobserve(entry.target);

          }

        });

      },

      {
        threshold: 0.12,
        rootMargin: '0px 0px -40px 0px'
      }

    );

    uniqueElements.forEach(element => {
      observer.observe(element);
    });

  } else {

    // 不支援的瀏覽器直接顯示
    uniqueElements.forEach(element => {
      element.classList.add('is-visible');
    });

  }

});
