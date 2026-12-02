/* 村落地圖互動：此檔保留給該頁面專屬功能。 */

/* =========================================
   夜路・番婆｜村落地圖動畫
========================================= */

document.addEventListener("DOMContentLoaded", () => {

  const revealElements = document.querySelectorAll(".reveal");

  // 瀏覽器不支援時直接顯示
  if (!("IntersectionObserver" in window)) {
    revealElements.forEach(element => {
      element.classList.add("show");
    });
    return;
  }

  // 捲動淡入
  const observer = new IntersectionObserver(
    (entries, observer) => {

      entries.forEach(entry => {

        if (entry.isIntersecting) {

          entry.target.classList.add("show");

          observer.unobserve(entry.target);

        }

      });

    },
    {
      threshold: 0.12,
      rootMargin: "0px 0px -35px 0px"
    }
  );

  revealElements.forEach(element => {
    observer.observe(element);
  });

});
