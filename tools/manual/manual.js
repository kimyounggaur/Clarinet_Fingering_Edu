// 사용 설명서 페이지의 작은 동작: 목차 현재 위치 표시, 그림 확대 창, 인쇄 단추.
(() => {
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  // 1) 목차: 지금 읽는 제목을 표시
  const heads = $$("main h2[id], main h3[id]");
  const links = new Map();
  for (const a of $$(".toc a[href^='#']")) links.set(a.getAttribute("href").slice(1), a);
  if ("IntersectionObserver" in window && heads.length) {
    let current = "";
    const mark = (id) => {
      if (!id || id === current) return;
      current = id;
      for (const [key, a] of links) {
        if (key === id) a.setAttribute("aria-current", "true");
        else a.removeAttribute("aria-current");
      }
    };
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) mark(e.target.id);
    }, { rootMargin: "-76px 0px -72% 0px", threshold: 0 });
    for (const h of heads) io.observe(h);
  }
  // 모바일 목차에서 항목을 누르면 접기
  for (const a of $$(".toc-m a")) a.addEventListener("click", () => a.closest("details")?.removeAttribute("open"));

  // 2) 그림 확대 창
  const dlg = document.getElementById("zoom");
  const body = dlg?.querySelector(".zoom-body");
  const title = dlg?.querySelector("h2");
  function openZoom(fig) {
    const svg = fig.querySelector(".fig-art svg");
    if (!dlg || !body || !svg) return;
    const clone = svg.cloneNode(true);
    const w = Number(svg.dataset.w) || 400, h = Number(svg.dataset.h) || 300;
    const k = Math.min((window.innerWidth * 0.9) / w, (window.innerHeight * 0.74) / h, 3);
    clone.removeAttribute("data-w"); clone.removeAttribute("data-h");
    clone.style.width = `${Math.round(w * k)}px`;
    clone.style.height = `${Math.round(h * k)}px`;
    body.replaceChildren(clone);
    title.textContent = fig.querySelector("figcaption")?.textContent.trim() || "그림";
    if (typeof dlg.showModal === "function") dlg.showModal(); else dlg.setAttribute("open", "");
  }
  for (const fig of $$("figure.fig")) {
    const art = fig.querySelector(".fig-art");
    art?.addEventListener("click", () => openZoom(fig));
    fig.querySelector(".zoom-btn")?.addEventListener("click", (e) => { e.stopPropagation(); openZoom(fig); });
  }
  dlg?.querySelector(".zoom-close")?.addEventListener("click", () => dlg.close());
  dlg?.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });

  // 3) 인쇄: 접힌 항목(자주 묻는 질문 답, 표 보기)은 인쇄하는 동안만 펼쳤다가 원래대로 접어요.
  let reopened = [];
  window.addEventListener("beforeprint", () => {
    reopened = $$("details:not([open])");
    for (const d of reopened) d.open = true;
  });
  window.addEventListener("afterprint", () => {
    for (const d of reopened) d.open = false;
    reopened = [];
  });
  document.getElementById("printBtn")?.addEventListener("click", () => window.print());
})();
