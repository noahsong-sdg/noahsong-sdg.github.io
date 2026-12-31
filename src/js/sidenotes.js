(() => {
  const article = document.querySelector("article.prose");
  const footnoteSection = article && article.querySelector("section.footnotes");
  if (!article || !footnoteSection) return;

  const WIDE_QUERY = window.matchMedia("(min-width: 1120px)");
  const refs = [...article.querySelectorAll('sup.footnote-ref a[href^="#fn"]')];
  if (!refs.length) return;

  article.classList.add("has-sidenotes");

  const openNotes = new Map();

  function getFootnoteHTML(id) {
    const item = document.getElementById(id);
    if (!item) return null;
    const clone = item.cloneNode(true);
    clone.querySelectorAll(".footnote-backref").forEach(el => el.remove());
    return clone.innerHTML.trim();
  }

  function layoutWideNotes() {
    if (!WIDE_QUERY.matches) return;
    const articleRect = article.getBoundingClientRect();
    const entries = [...openNotes.entries()].sort((a, b) => {
      return a[0].getBoundingClientRect().top - b[0].getBoundingClientRect().top;
    });
    let minTop = 0;
    for (const [link, aside] of entries) {
      const desiredTop = Math.max(0, link.getBoundingClientRect().top - articleRect.top - 6);
      const top = Math.max(desiredTop, minTop);
      aside.style.top = `${top}px`;
      minTop = top + aside.offsetHeight + 12;
    }
  }

  function placeNote(link, aside) {
    if (WIDE_QUERY.matches) {
      if (aside.parentElement !== article) article.appendChild(aside);
      aside.classList.add("is-margin");
      aside.classList.remove("is-inline");
      layoutWideNotes();
    } else {
      const block = link.closest("p, li, blockquote, div") || article;
      if (aside.previousElementSibling !== block) {
        block.insertAdjacentElement("afterend", aside);
      }
      aside.style.top = "";
      aside.classList.add("is-inline");
      aside.classList.remove("is-margin");
    }
  }

  function closeNote(link) {
    const aside = openNotes.get(link);
    if (!aside) return;
    aside.remove();
    openNotes.delete(link);
    link.classList.remove("is-active");
    link.setAttribute("aria-expanded", "false");
    layoutWideNotes();
  }

  function closeAll() {
    for (const link of [...openNotes.keys()]) closeNote(link);
  }

  function openNote(link) {
    const targetId = link.getAttribute("href").slice(1);
    const html = getFootnoteHTML(targetId);
    if (!html) return;

    const label = link.textContent.trim();
    const aside = document.createElement("aside");
    aside.className = "sidenote";
    aside.setAttribute("role", "note");
    aside.setAttribute("aria-label", `Footnote ${label}`);

    const header = document.createElement("div");
    header.className = "sidenote-head";

    const badge = document.createElement("span");
    badge.className = "sidenote-num";
    badge.textContent = label;

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "sidenote-close";
    closeBtn.setAttribute("aria-label", `Close footnote ${label}`);
    closeBtn.textContent = "×";
    closeBtn.addEventListener("click", () => closeNote(link));

    header.append(badge, closeBtn);

    const body = document.createElement("div");
    body.className = "sidenote-body";
    body.innerHTML = html;

    aside.append(header, body);
    openNotes.set(link, aside);
    link.classList.add("is-active");
    link.setAttribute("aria-expanded", "true");
    placeNote(link, aside);
  }

  for (const link of refs) {
    link.setAttribute("aria-expanded", "false");
    link.addEventListener("click", event => {
      event.preventDefault();
      if (openNotes.has(link)) {
        closeNote(link);
      } else {
        openNote(link);
      }
    });
  }

  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && openNotes.size) closeAll();
  });

  const relayout = () => {
    for (const [link, aside] of openNotes.entries()) placeNote(link, aside);
    layoutWideNotes();
  };

  if (WIDE_QUERY.addEventListener) {
    WIDE_QUERY.addEventListener("change", relayout);
  }
  window.addEventListener("resize", () => {
    if (openNotes.size) layoutWideNotes();
  });
})();
