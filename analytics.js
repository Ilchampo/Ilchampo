// Only the live portfolio and catalog load Analytics. The standalone books stay offline.
(() => {
  if (location.origin !== "https://www.ilchampo.com") return;

  const preference = "portfolio-analytics";
  const measurementId = "G-V5LQCL4FQX";
  const footer = document.querySelector(".footer");
  const settings = document.createElement("button");
  settings.textContent = "Analytics";
  settings.setAttribute("aria-controls", "analytics-choice");
  footer.lastElementChild.before(settings);

  document.body.insertAdjacentHTML("beforeend", `
    <aside id="analytics-choice" aria-label="Analytics preferences" hidden data-nosnippet>
      <p>Allow Google Analytics cookies to measure visits, book downloads and link clicks?
        <a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener noreferrer">How Google uses data</a></p>
      <div><button value="decline">Decline</button><button value="allow">Allow</button></div>
    </aside>
  `);
  const panel = document.getElementById("analytics-choice");
  function show(open) {
    panel.hidden = !open;
    settings.setAttribute("aria-expanded", String(open));
  }
  settings.addEventListener("click", () => {
    show(panel.hidden);
    if (!panel.hidden) panel.querySelector("button").focus({ preventScroll: true });
  });

  function savedChoice() {
    try { return localStorage.getItem(preference); } catch { return null; }
  }

  function start() {
    window.dataLayer = window.dataLayer || [];
    function gtag() { window.dataLayer.push(arguments); }
    window.gtag = gtag;
    gtag("consent", "default", {
      analytics_storage: "granted", ad_storage: "denied",
      ad_user_data: "denied", ad_personalization: "denied"
    });
    // Do not send library searches, URL fragments or referring page query strings.
    const referrer = document.referrer ? new URL(document.referrer) : null;
    gtag("set", {
      page_location: location.origin + location.pathname,
      page_referrer: referrer ? referrer.origin + "/" : "",
      allow_google_signals: false,
      allow_ad_personalization_signals: false
    });
    gtag("js", new Date());
    const script = document.createElement("script");
    script.async = true;
    script.src = "https://www.googletagmanager.com/gtm.js?id=GTM-MVCBFRDM";
    document.head.append(script);

    document.addEventListener("click", event => {
      const link = event.target.closest("a[href]");
      if (!link) return;
      const book = link.closest(".volume");
      if (book && link.pathname.endsWith(".html")) {
        gtag("event", "book_open", { book_id: book.id, format: link.pathname.endsWith("/index.html") ? "web" : "lab" });
      }
      // Record the contact channel, never an email address or full destination.
      const channel = link.protocol === "mailto:" ? "email" :
        link.hostname === "www.linkedin.com" ? "linkedin" :
        link.hostname === "github.com" && link.pathname === "/Ilchampo" ? "github" : null;
      if (channel) gtag("event", "contact_click", { channel });
    });
  }

  function apply(choice) {
    show(!choice);
    if (choice === "allow") {
      if (!window.gtag) start();
    } else if (window.gtag) {
      window["ga-disable-" + measurementId] = true;
      for (const name of ["_ga", "_ga_" + measurementId.slice(2)]) {
        for (const domain of ["", "; Domain=ilchampo.com"]) {
          document.cookie = name + "=; Path=/; Max-Age=0" + domain;
        }
      }
      // Unload all tag listeners after withdrawal.
      location.reload();
    }
  }
  panel.addEventListener("click", event => {
    const choice = event.target.closest("button")?.value;
    if (!choice) return;
    try { localStorage.setItem(preference, choice); } catch {}
    settings.focus({ preventScroll: true });
    apply(choice);
  });
  window.addEventListener("storage", event => {
    if (!event.key || event.key === preference) apply(savedChoice());
  });
  window.addEventListener("pageshow", event => {
    if (event.persisted) apply(savedChoice());
  });
  apply(savedChoice());
})();
