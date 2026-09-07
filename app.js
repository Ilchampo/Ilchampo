// Thank you for your interest in the source code! I added some comments to help you understand this simple plain JS
// - Pablo Beltran, 2026

// I's obvious but replace these values with yours
const PROFILE = {
  libraryUrl: "",
  email: "beltranflores.juan@gmail.com",
  githubUrl: "https://github.com/Ilchampo",
  linkedinUrl: "https://www.linkedin.com/in/pablobeltran1405/",
  devToUsername: "pablo_beltran",
};

const root = document.documentElement;
const themeButton = document.querySelector(".theme-toggle");

// Util function to update page theme
function updateThemeButton() {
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
themeButton.addEventListener("click", () => {
  root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";

  try {
    localStorage.setItem("portfolio-theme", root.dataset.theme);
  } catch (err) {
    console.error("Theme selection fallback - ", err);
  }

  updateThemeButton();
});

// Initialize theme update
updateThemeButton();

// Dynamic year
document.querySelector("#year").textContent = new Date().getFullYear();

// Get AIlexandria values
if (safeUrl(PROFILE.libraryUrl)) {
  const link = document.querySelector(".library-link");

  link.href = safeUrl(PROFILE.libraryUrl);
  link.hidden = false;

  document.querySelector(".library-pending").hidden = true;
}

// Add your custom links here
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

  document.querySelector(".contact-links").append(link);
}

// Value for surf graphic
const coast = document.querySelector(".coast");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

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

// Scroll listener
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
loadArticles();
