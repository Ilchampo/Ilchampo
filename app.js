// Thank you for your interest in the source code! I added some comments to help you understand this simple plain JS
// - Pablo Beltran, 2026

const BOOKS = [
  {
    id: "rust-hid-gtk4",
    title: "Rust, Linux HID, and GTK4: Building a Userspace Controller Driver",
    preface: "This book is about learning systems programming by building something real: a Linux userspace driver for a game controller whose HID interface is not directly useful to normal joystick applications.",
    published_at: "Sep 2. 2026",
    cover: "rust-hid-gtk4.jpeg"
  }
]

// I's obvious but replace these values with yours
const PROFILE = {
  email: "beltranflores.juan@gmail.com",
  githubUrl: "https://github.com/Ilchampo",
  linkedinUrl: "https://www.linkedin.com/in/pablobeltran1405/",
  devToUsername: "pablo_beltran",
};

const PAGE_SIZE = 9;
const SITE_PAGES = new Set(["index", "library", "book"]);
const root = document.documentElement;
const themeButton = document.querySelector(".theme-toggle");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function usesPrettyRoutes() {
  return !/\.html$/i.test(location.pathname);
}

function siteHref(file, params) {
  const pretty = usesPrettyRoutes();
  let path = pretty ? String(file).replace(/\.html$/i, "") : file;

  if (pretty && /^index$/i.test(path)) {
    path = "./";
  }

  if (!params) {
    return path;
  }

  const query =
    params instanceof URLSearchParams ? params : new URLSearchParams(params);
  const search = query.toString();

  return search ? `${path}?${search}` : path;
}

function prettySiteLinks() {
  if (!usesPrettyRoutes()) {
    return;
  }

  document.querySelectorAll("a[href]").forEach((link) => {
    const raw = link.getAttribute("href");

    if (!raw || !/\.html(\?|#|$)/i.test(raw)) {
      return;
    }

    let url;

    try {
      url = new URL(raw, location.href);
    } catch {
      return;
    }

    if (url.origin !== location.origin) {
      return;
    }

    const match = url.pathname.match(/\/(index|library|book)\.html$/i);

    if (!match || !SITE_PAGES.has(match[1].toLowerCase())) {
      return;
    }

    const page = match[1].toLowerCase();
    const next = page === "index" ? "./" : page;

    link.setAttribute("href", `${next}${url.search}${url.hash}`);
  });
}

prettySiteLinks();

// Util function to update page theme
function updateThemeButton() {
  if (!themeButton) {
    return;
  }

  const dark = root.dataset.theme === "dark";

  themeButton.setAttribute(
    "aria-label",
    `Switch to ${dark ? "light" : "dark"} mode`,
  );

  themeButton.title = `Switch to ${dark ? "light" : "dark"} mode`;

  themeButton.querySelector("span").textContent = dark ? "☼" : "☾";
  document.querySelector('meta[name="theme-color"]').content = dark
    ? "#14251f"
    : "#f6f5ef";
}

// Parse URL to safe HTTPS, HTTP or null if there's no value
function safeUrl(value) {
  try {
    const url = new URL(value);

    return url.protocol === "https:" || url.protocol === "http:"
      ? url.href
      : null;
  } catch (err) {
    console.error("Error getting safe URL - ", err, value);

    return null;
  }
}

// Update theme
if (themeButton) {
  themeButton.addEventListener("click", () => {
    root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";

    try {
      localStorage.setItem("portfolio-theme", root.dataset.theme);
    } catch (err) {
      console.error("Theme selection fallback - ", err);
    }

    updateThemeButton();
  });

  updateThemeButton();
}

function scrollToSection(id) {
  const target = document.getElementById(id);

  if (!target) {
    return false;
  }

  target.scrollIntoView({
    behavior: reducedMotion.matches ? "auto" : "smooth",
  });

  return true;
}

function cleanSectionUrl() {
  history.replaceState(null, "", location.pathname + location.search);
}

function goToSection(id) {
  if (scrollToSection(id)) {
    cleanSectionUrl();
    return;
  }

  try {
    sessionStorage.setItem("portfolio-section", id);
  } catch (err) {
    console.error("Section navigation fallback - ", err);
    location.assign(`${siteHref("index.html")}#${id}`);
    return;
  }

  location.assign(siteHref("index.html"));
}

document.querySelectorAll(".header a[href*='#'], .footer a[href*='#']").forEach((link) => {
  link.addEventListener("click", (event) => {
    const url = new URL(link.href, location.href);
    const id = url.hash.slice(1);

    if (!id) {
      return;
    }

    event.preventDefault();
    goToSection(id);
  });
});

try {
  const pending = sessionStorage.getItem("portfolio-section");

  if (pending) {
    sessionStorage.removeItem("portfolio-section");

    requestAnimationFrame(() => {
      if (scrollToSection(pending)) {
        cleanSectionUrl();
      }
    });
  } else if (location.hash && document.getElementById(location.hash.slice(1))) {
    cleanSectionUrl();
  }
} catch (err) {
  console.error("Section navigation fallback - ", err);
}

// Dynamic year
const year = document.querySelector("#year");

if (year) {
  year.textContent = new Date().getFullYear();
}

// Add your custom links here
const contactLinks = document.querySelector(".contact-links");

if (contactLinks) {
  const linksTuple = [
    ["GitHub", PROFILE.githubUrl],
    ["LinkedIn", PROFILE.linkedinUrl],
    ["Email", PROFILE.email ? `mailto:${PROFILE.email}` : ""],
  ];

  // Create URLs for Profile links - add here more checks if you add X, Instragram, etc.
  for (const [label, value] of linksTuple) {
    if (!value || (label !== "Email" && !safeUrl(value))) {
      continue;
    }

    const link = document.createElement("a");

    link.textContent = `${label} ↗`;
    link.href = value;

    if (label !== "Email") {
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    }

    contactLinks.append(link);
  }
}

// Value for surf graphic
const coast = document.querySelector(".coast");

if (coast) {
  // Moves the surf graphic like a card when cursor is hovering
  coast.addEventListener("pointermove", (event) => {
    if (reducedMotion.matches || event.pointerType === "touch") {
      return;
    }

    const rect = coast.getBoundingClientRect();

    // Modify these values if you want more tilting
    const rotationX = ((event.clientX - rect.left) / rect.width - 0.5) * 7;
    const rotationY = ((event.clientY - rect.top) / rect.height - 0.5) * -7;

    coast.style.setProperty("--tilt-x", `${rotationX}deg`);
    coast.style.setProperty("--tilt-y", `${rotationY}deg`);
  });

  // Reset tilting on pointer leave
  coast.addEventListener("pointerleave", () => {
    coast.style.setProperty("--tilt-x", "0deg");
    coast.style.setProperty("--tilt-y", "0deg");
  });

  // Handle scrolling
  let scrollPending = false;

  addEventListener(
    "scroll",
    () => {
      if (reducedMotion.matches || scrollPending) {
        return;
      }

      scrollPending = true;

      requestAnimationFrame(() => {
        coast.style.setProperty(
          "--scroll-offset",
          `${Math.min(scrollY * 0.035, 17)}px`,
        );

        scrollPending = false;
      });
    },
    { passive: true },
  );
}

// Create article card based on the result
function articleCard(article, index) {
  // Create link for card
  const link = document.createElement("a");

  link.className = "article-card";
  link.href = safeUrl(article.url);
  link.target = "_blank";
  link.rel = "noopener noreferrer";

  // Create art for card
  const art = document.createElement("div");

  art.className = "article-art";
  art.setAttribute("aria-hidden", "true");

  const fallback = ["{ }", "↗", "≈"][index];

  art.textContent = fallback;

  // Add cover card is it is safe link
  if (safeUrl(article.social_image)) {
    const img = document.createElement("img");

    img.src = safeUrl(article.social_image);
    img.alt = article.title;
    img.loading = "lazy";

    img.addEventListener("error", () => {
      art.textContent = fallback;
    });

    art.replaceChildren(img);
  }

  const body = document.createElement("div");
  body.className = "article-body";

  const meta = document.createElement("div");
  meta.className = "article-meta";

  const date = new Date(article.published_at);
  
  meta.textContent = `${Number.isNaN(date.valueOf()) ? "ON DEV.TO" : date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} · ${article.reading_time_minutes ?? 1} min read`;
  
  const title = document.createElement("h3");
  title.textContent = article.title;
  
  const description = document.createElement("p");
  description.textContent = article.description || "";
  
  const bottom = document.createElement("div");
  bottom.className = "article-bottom";
  
  const tags = document.createElement("span");
  tags.textContent = (Array.isArray(article.tag_list) ? article.tag_list : [])
    .slice(0, 2)
    .map((tag) => `#${tag}`)
    .join("  ");
  
    const arrow = document.createElement("span");
  arrow.textContent = "Read story ↗";
  
  bottom.append(tags, arrow);
  body.append(meta, title, description, bottom);
  link.append(art, body);
  
  return link;
}

// Function to load articles from Dev.to
async function loadArticles() {
  const container = document.querySelector("#articles");

  if (!container) {
    return;
  }

  try {
    const response = await fetch(
      `https://dev.to/api/articles?username=${encodeURIComponent(PROFILE.devToUsername)}&per_page=3`,
      { signal: AbortSignal.timeout(12000) },
    );

    if (!response.ok)
      throw new Error(`Article request failed: ${response.status}`);

    const data = await response.json();

    if (!Array.isArray(data)) {
      throw new Error("Unexpected article response");
    }

    // Verify that article is readable via title and safeURL for hyperlink
    // We sort by latest and add an extra safeguard for max 3 articles on display.
    const articles = data
      .filter(
        (article) =>
          article && typeof article.title === "string" && safeUrl(article.url),
      )
      .sort((a, b) => new Date(b.published_at) - new Date(a.published_at))
      .slice(0, 3);

    // Empty state in case articles are empty
    if (!articles.length) {
      const emptyState =
        '<p class="articles-status">New notes are on the way. In the meantime, <a href="https://dev.to/pablo_beltran" target="_blank" rel="noopener noreferrer">visit my dev.to profile ↗</a></p>';

      container.innerHTML = emptyState;
    } else {
      container.replaceChildren(...articles.map(articleCard));
    }
  } catch (err) {
    const errorState =
      '<p class="articles-status">The latest posts couldn’t reach shore just now. <a href="https://dev.to/pablo_beltran" target="_blank" rel="noopener noreferrer">Read them on dev.to ↗</a></p>';

    container.innerHTML = errorState;

    console.error("Failed to fetch articles from Dev.to - ", err);
  } finally {
    container.setAttribute("aria-busy", "false");
  }
}

// Call dev.to API to GET articles
if (document.querySelector("#articles")) {
  loadArticles();
}

// mdBook output lives in /public/books/{id}/
const BOOK_DIR = "./public/books";

function safeBookId(id) {
  if (typeof id !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(id)) {
    return null;
  }

  return id;
}

function safeBookPage(page) {
  if (typeof page !== "string" || !page) {
    return "index.html";
  }

  const cleaned = page.replace(/^\/+/, "");

  if (
    cleaned.includes("..") ||
    !/^[a-z0-9][a-z0-9./-]*\.html$/i.test(cleaned)
  ) {
    return "index.html";
  }

  return cleaned;
}

function getBookById(id) {
  const safe = safeBookId(id);

  if (!safe) {
    return null;
  }

  return BOOKS.find((book) => book && book.id === safe) || null;
}

// Standalone mdBook files under /public/books/{id}/
function bookPageHref(id, page = "index.html") {
  const book = getBookById(id);

  if (!book) {
    return null;
  }

  const file = safeBookPage(page);

  // Trailing slash keeps chapter CSS/JS relative to the book folder
  if (file === "index.html") {
    return `${BOOK_DIR}/${book.id}/`;
  }

  return `${BOOK_DIR}/${book.id}/${file}`;
}

function bookRouteHref(id, page) {
  return bookPageHref(id, page);
}

// Only allow simple cover filenames from /public/cover
function coverSrc(cover) {
  if (
    typeof cover !== "string" ||
    !/^[a-zA-Z0-9._-]+\.(jpe?g|png|webp|gif)$/i.test(cover)
  ) {
    return null;
  }

  return `./public/cover/${cover}`;
}

// Create a book card from BOOKS — links when the id can be routed
function bookCard(book, index) {
  const href = bookRouteHref(book.id);
  const card = document.createElement(href ? "a" : "article");

  card.className = "article-card";

  if (href) {
    card.href = href;
  }

  const art = document.createElement("div");

  art.className = "article-art";
  art.setAttribute("aria-hidden", "true");

  const fallback = ["{ }", "↗", "≈"][index % 3];

  art.textContent = fallback;

  const imageSrc = coverSrc(book.cover);

  if (imageSrc) {
    const img = document.createElement("img");

    img.src = imageSrc;
    img.alt = book.title;
    img.loading = "lazy";

    img.addEventListener("error", () => {
      art.textContent = fallback;
    });

    art.replaceChildren(img);
  }

  const body = document.createElement("div");
  body.className = "article-body";

  const meta = document.createElement("div");
  meta.className = "article-meta";
  meta.textContent = book.published_at || "";

  const title = document.createElement("h3");
  title.textContent = book.title;

  const description = document.createElement("p");
  description.textContent = book.preface || "";

  const bottom = document.createElement("div");
  bottom.className = "article-bottom";

  const collection = document.createElement("span");
  collection.textContent = "AILEXANDRIA";

  const hint = document.createElement("span");
  hint.textContent = href ? "Open book ↗" : "Volume";

  bottom.append(collection, hint);
  body.append(meta, title, description, bottom);
  card.append(art, body);

  return card;
}

function pageHref(page) {
  return page <= 1
    ? siteHref("library.html")
    : siteHref("library.html", { page });
}

function paginationItem(label, page, { current = false, disabled = false } = {}) {
  if (disabled || current) {
    const span = document.createElement("span");

    span.className = `pagination-link${current ? " is-current" : ""}${disabled ? " is-disabled" : ""}`;
    span.textContent = label;

    if (current) {
      span.setAttribute("aria-current", "page");
    }

    if (disabled) {
      span.setAttribute("aria-disabled", "true");
    }

    return span;
  }

  const link = document.createElement("a");

  link.className = "pagination-link";
  link.href = pageHref(page);
  link.textContent = label;

  return link;
}

function renderPagination(nav, currentPage, totalPages) {
  if (totalPages <= 1) {
    nav.hidden = true;
    nav.replaceChildren();
    return;
  }

  const items = [
    paginationItem("← Previous", currentPage - 1, { disabled: currentPage <= 1 }),
  ];

  for (let page = 1; page <= totalPages; page += 1) {
    items.push(paginationItem(String(page), page, { current: page === currentPage }));
  }

  items.push(
    paginationItem("Next →", currentPage + 1, {
      disabled: currentPage >= totalPages,
    }),
  );

  nav.hidden = false;
  nav.replaceChildren(...items);
}

// Render the AIlexandria catalog
function renderLibrary() {
  const container = document.querySelector("#books");
  const nav = document.querySelector(".pagination");

  if (!container) {
    return;
  }

  const books = BOOKS.filter(
    (book) => book && typeof book.title === "string",
  );

  if (!books.length) {
    container.innerHTML =
      '<p class="articles-status">New volumes are on the way.</p>';

    if (nav) {
      nav.hidden = true;
      nav.replaceChildren();
    }

    return;
  }

  const totalPages = Math.max(1, Math.ceil(books.length / PAGE_SIZE));
  const requested = Number(new URLSearchParams(location.search).get("page")) || 1;
  const page = Math.min(totalPages, Math.max(1, requested));
  const slice = books.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  container.replaceChildren(...slice.map(bookCard));

  if (nav) {
    renderPagination(nav, page, totalPages);
  }
}

function showMissingBook(frame, heading) {
  const empty = document.createElement("p");

  empty.className = "articles-status";
  empty.innerHTML =
    `This volume isn’t on the shelf yet. <a href="${siteHref("library.html")}">Back to AIlexandria</a>`;

  frame.replaceWith(empty);

  if (heading) {
    heading.textContent = "Volume not found.";
  }

  document.title = "Volume not found — AIlexandria";
}

// book.html?id= is only a fallback router into the standalone mdBook
async function renderBook() {
  const frame = document.querySelector("#book-frame");
  const heading = document.querySelector("#book-title");

  if (!frame) {
    return;
  }

  const params = new URLSearchParams(location.search);
  const book = getBookById(params.get("id"));
  const href = book ? bookPageHref(book.id, params.get("page")) : null;

  if (!book || !href) {
    showMissingBook(frame, heading);
    return;
  }

  try {
    const response = await fetch(href, {
      method: "HEAD",
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      throw new Error(`Book page missing: ${response.status}`);
    }
  } catch (err) {
    console.error("Failed to open book page - ", err);
    showMissingBook(frame, heading);
    return;
  }

  location.replace(href);
}

renderLibrary();
renderBook();
