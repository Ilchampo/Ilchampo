const root = document.documentElement;
document.querySelector("#year").textContent = new Date().getFullYear();

// Keep all primary navigation available without JavaScript.
document.querySelector(".header").insertAdjacentHTML("beforeend", `
  <div class="tools">
    <button data-terminal aria-label="Open terminal" title="Open terminal (&#96;)" aria-keyshortcuts="&#96;" aria-haspopup="dialog">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 5 7 7-7 7m8 0h8"/></svg>
    </button>
    <button class="theme-toggle" aria-label="Switch theme">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <g class="day"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5M17.5 6.5 19 5"/></g>
        <path class="night" d="M20.5 14A9 9 0 0 1 10 3.5 9 9 0 1 0 20.5 14Z"/>
      </svg>
    </button>
  </div>
`);

document.querySelector("#lab")?.insertAdjacentHTML("beforeend",
  '<button data-terminal aria-haspopup="dialog">Open terminal</button>');

// Text scaling can make the sticky bar taller than its CSS minimum.
const header = document.querySelector(".header");
new ResizeObserver(() => {
  root.style.setProperty("--measured-bar", header.offsetHeight + "px");
}).observe(header);

const themeToggle = document.querySelector(".theme-toggle");
function syncTheme() {
  const dark = root.dataset.theme === "dark";
  themeToggle.title = `Switch to ${dark ? "light" : "dark"} mode`;
  themeToggle.setAttribute("aria-label", themeToggle.title);
  document.querySelector('meta[name="theme-color"]').content = dark ? "#101325" : "#e2eafc";
}

themeToggle.addEventListener("click", () => {
  root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
  syncTheme();
  try {
    localStorage.setItem("portfolio-theme", root.dataset.theme);
  } catch {
    // The toggle still works when storage is disabled.
  }
});
syncTheme();

// A status clock, always in Pablo’s time zone.
const clock = document.querySelector("#quito-time");
const quitoTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "America/Guayaquil", hour: "2-digit", minute: "2-digit",
});
function showTime() {
  clock.textContent = quitoTime.format(new Date());
  setTimeout(showTime, 60000 - Date.now() % 60000);
}
showTime();

function trackWorkspaces() {
  // The four workspace numbers are ordinary fragment links. Adjacent tiles can
  // share a row, so prefer the link the visitor chose when both are in view.
  const workspaceLinks = Array.from(document.querySelectorAll('.header nav a[href^="#"]'));
  const targets = workspaceLinks.map(link => document.getElementById(link.hash.slice(1)));
  const groups = {
    stack: "about", zupper: "projects", orimetrics: "projects", northflank: "experience",
    writing: "lab", library: "lab", contact: "lab",
  };
  let currentWorkspace;

  function markWorkspace() {
    const selected = document.getElementById(location.hash.slice(1));
    const line = Math.min(innerHeight / 3, 200);
    const [, projects, experience, lab] = targets;
    const row = projects.getBoundingClientRect();
    const work = experience.getBoundingClientRect();
    const labTop = lab.getBoundingClientRect().top;
    const atBottom = innerHeight + scrollY >= root.scrollHeight - 1;
    let id = "about";
    if (row.top <= line) id = "projects";
    // On a shared row, follow reading order until a visitor chooses a column.
    const workStart = work.top === row.top ? work.top + work.height / 2 : work.top;
    if (workStart <= line) id = "experience";
    if (labTop <= line || (atBottom && labTop < innerHeight / 2)) id = "lab";

    if (selected) {
      const group = groups[selected.id] || selected.id;
      const rect = selected.getBoundingClientRect();
      // Tall screens can run out of scroll space before the anchor reaches the bar.
      const reached = rect.top <= line || (atBottom && rect.top < innerHeight);
      if (reached && rect.bottom > line && targets.some(target => target.id === group)) {
        id = group;
      }
    }

    if (currentWorkspace === id) return;
    currentWorkspace = id;
    for (const link of workspaceLinks) {
      if (link.hash === "#" + id) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
  }
  markWorkspace();
  addEventListener("hashchange", markWorkspace);
  addEventListener("resize", markWorkspace);
  addEventListener("scroll", markWorkspace, { passive: true });
}

if (document.getElementById("about")) trackWorkspaces();

function articleLink(article) {
  const link = document.createElement("a");
  link.href = article.url;
  link.className = "post";

  const title = document.createElement("strong");
  title.textContent = article.title;
  const meta = document.createElement("small");
  const date = new Date(article.published_at);
  if (!Number.isNaN(date.valueOf())) {
    meta.textContent = date.toLocaleDateString("en-US", {
      month: "short", day: "numeric", year: "numeric",
    });
  }
  if (article.reading_time_minutes) meta.append(` · ${article.reading_time_minutes} min read`);

  link.append(title, meta);
  return link;
}

async function loadArticles(container) {
  container.setAttribute("aria-busy", "true");
  try {
    const response = await fetch("https://dev.to/api/articles?username=pablo_beltran&per_page=3", {
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error("Posts unavailable");
    const articles = await response.json();
    const links = articles
      .filter(article => article?.title && /^https:\/\/dev\.to\//i.test(article.url))
      .sort((a, b) => new Date(b.published_at) - new Date(a.published_at))
      .slice(0, 3)
      .map(articleLink);

    if (links.length) container.replaceChildren(...links);
  } catch {
    // Keep the static article links when the feed is unavailable.
  } finally {
    container.setAttribute("aria-busy", "false");
  }
}

const articles = document.querySelector("#articles");
if (articles) loadArticles(articles);
