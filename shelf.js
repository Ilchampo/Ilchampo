// Keep the catalog and all reading links usable without scripts or a server.
(() => {
  const catalog = document.querySelector(".catalog");
  const form = catalog.querySelector(".filters");
  const { q, collection, format } = form.elements;
  const count = form.querySelector("output");
  const reset = form.querySelector("[type=reset]");
  const empty = catalog.querySelector(".no-results");
  const shelves = [...catalog.querySelectorAll(".collection")];
  const press = catalog.querySelector("#hardcovers");
  const bindings = [...press.querySelectorAll("[data-books]")];
  const normalize = value => value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const books = [...catalog.querySelectorAll(".volume")].map(element => {
    const section = element.closest(".collection");
    const editions = [...element.querySelectorAll("[data-format]")];
    const binding = bindings.find(item => item.dataset.books.split(" ").includes(element.id));
    const printTitle = binding?.querySelector("img").alt || "";
    return {
      element, section, editions, binding,
      shortcuts: element.querySelectorAll(".cover, h3 a"),
      text: normalize([element.textContent, element.dataset.keywords, section.querySelector("h2").textContent,
        printTitle, ...editions.map(link => link.dataset.format)].join(" ")),
    };
  });

  // A filtered title and its cover open the requested edition, including downloads.
  function selectEdition(book, edition) {
    if (book.current === edition) return;
    book.current = edition;
    for (const link of book.shortcuts) {
      link.href = edition.href;
      link.toggleAttribute("download", edition.hasAttribute("download"));
    }
    for (const link of book.editions) link.classList.toggle("preferred", link === edition);
  }

  function filter() {
    const terms = normalize(q.value).split(" ").filter(Boolean);
    const printOnly = format.value === "print" ||
      (!format.value && terms.some(term => ["hardcover", "hardcovers", "print"].includes(term)));
    const printMatches = new Set();
    let matches = 0;
    for (const book of books) {
      const edition = format.value ? book.editions.find(link => link.dataset.format === format.value) : book.editions[0];
      const text = printOnly ? book.text + " print hardcover hardcovers" : book.text;
      const relevant = (!collection.value || collection.value === book.section.id)
        // Short names like Go and AI should not match "algorithms" or "email".
        && terms.every(term => term.length <= 2
          ? text.split(" ").includes(term)
          : text.includes(term));
      if (relevant && book.binding) printMatches.add(book.binding);
      book.element.hidden = printOnly || !relevant || !edition;
      if (!book.element.hidden) {
        selectEdition(book, edition);
        matches++;
      }
    }
    for (const shelf of shelves) shelf.hidden = !shelf.querySelector(".volume:not([hidden])");
    reset.hidden = !q.value && !format.value && !collection.value;
    // A collected volume can contain several short books. Count the volume once.
    if (printOnly) matches = printMatches.size;
    press.hidden = printOnly ? !matches : !reset.hidden;
    for (const item of bindings) item.hidden = printOnly && !printMatches.has(item);
    count.textContent = matches + (matches === 1 ? " book" : " books");
    empty.hidden = matches !== 0;
    catalog.classList.toggle("filtered", !reset.hidden);
  }

  function update() {
    filter();
    if (location.protocol === "file:") return;
    const url = new URL(location.href);
    url.hash = "";
    for (const input of [q, collection, format]) {
      if (input.value) url.searchParams.set(input.name, input.value);
      else url.searchParams.delete(input.name);
    }
    history.replaceState(null, "", url);
  }

  const params = new URLSearchParams(location.search);
  for (const input of [q, collection, format]) {
    input.value = params.get(input.name) || "";
    if (input.selectedIndex === -1) input.selectedIndex = 0;
  }
  form.addEventListener("input", update);
  form.addEventListener("submit", event => {
    event.preventDefault();
    const match = catalog.querySelector(".volume:not([hidden]) h3 a, #hardcovers:not([hidden]) li:not([hidden]) .binding");
    if (match) match.focus();
  });
  form.addEventListener("reset", () => {
    requestAnimationFrame(() => {
      update();
      q.focus();
    });
  });
  document.addEventListener("keydown", event => {
    if (event.key !== "/" || event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented ||
        event.target.matches("input, select, textarea") || document.querySelector("dialog[open]")) return;
    event.preventDefault();
    q.focus();
    q.select();
  });
  filter();
  form.hidden = false;
  window.addEventListener("pageshow", filter);
})();
