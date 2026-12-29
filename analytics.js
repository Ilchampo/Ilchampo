(() => {
  if (location.origin !== "https://www.ilchampo.com") return;

  const preference = "portfolio-analytics";
  const measurementId = "G-V5LQCL4FQX";
  const isReader = location.pathname.startsWith("/public/books/");
  const referrer = document.referrer ? new URL(document.referrer).origin + "/" : "";
  let frame;
  let wasAllowed = false;

  // Only an opted-in reader creates this frame. The tag sees a static page
  // title and canonical URL, without form controls or lab click listeners.
  if (location.pathname === "/reading-metrics") {
    const source = window.frameElement;
    if (source?.id === "reading-metrics" && navigator.onLine) {
      document.title = source.dataset.title;
      start(source.dataset.page, source.dataset.referrer);
    }
    return;
  }

  // Readers have independent styles and layouts. Keep the preference controls
  // out of their navigation, form styles and keyboard shortcuts.
  let controls = document.body;
  if (isReader) {
    const host = document.createElement("div");
    document.querySelector("main").append(host);
    const shadow = host.attachShadow({ mode: "open" });
    shadow.innerHTML = `<style>
      :host { display:block; text-align:center; }
      button { font: 14px/1.5 system-ui, sans-serif; cursor:pointer; min-height:44px;
        color:inherit; background:none; border:none; text-decoration:underline; }
      aside { position:fixed; bottom:max(14px, env(safe-area-inset-bottom)); right:14px;
        z-index:1000; width:min(388px, 100vw - 28px); box-sizing:border-box; max-height:70dvh;
        overflow:auto; background:#101325; color:#edf1ff; padding:16px 18px; border-radius:14px;
        border:1px solid #79b8dc; box-shadow:0 8px 32px #0003; font:14px/1.5 system-ui,sans-serif;
        text-align:left; }
      p { margin:0 0 12px; }
      a { color:#8dd9ff; }
      aside div { display:flex; gap:12px; }
      aside button { flex:1; border-radius:8px; background:#222b48; text-decoration:none; }
      aside button:hover { color:#70e6ba; }
      @media print { :host { display:none; } }
    </style><div></div>`;
    controls = shadow.querySelector("div");
  }
  const settings = document.createElement("button");
  settings.textContent = "Analytics";
  settings.setAttribute("aria-controls", "analytics-choice");
  if (isReader) controls.append(settings);
  else document.querySelector(".footer").lastElementChild.before(settings);

  controls.insertAdjacentHTML("beforeend", `
    <aside id="analytics-choice" aria-label="Analytics preferences" hidden data-nosnippet>
      <p>Allow Google Analytics cookies to measure visits, book downloads and link clicks? ${isReader ? "Lab answers are not collected." : ""}
        <a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener noreferrer">How Google uses data</a></p>
      <div><button value="decline">Decline</button><button value="allow">Allow</button></div>
    </aside>
  `);
  const panel = controls.querySelector("#analytics-choice");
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

  function start(page, referringSite) {
    window.dataLayer = window.dataLayer || [];
    function gtag() { window.dataLayer.push(arguments); }
    window.gtag = gtag;
    gtag("consent", "default", {
      analytics_storage: "granted", ad_storage: "denied",
      ad_user_data: "denied", ad_personalization: "denied"
    });
    // Do not send library searches, URL fragments or referring page query strings.
    gtag("set", {
      page_location: page,
      page_referrer: referringSite,
      allow_google_signals: false,
      allow_ad_personalization_signals: false
    });
    gtag("js", new Date());
    const script = document.createElement("script");
    script.async = true;
    script.src = "https://www.googletagmanager.com/gtm.js?id=GTM-MVCBFRDM";
    document.head.append(script);
    if (window.frameElement?.id === "reading-metrics") return;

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
      wasAllowed = true;
      if (isReader) {
        if (frame || !navigator.onLine) return;
        frame = document.createElement("iframe");
        frame.id = "reading-metrics";
        frame.hidden = true;
        frame.referrerPolicy = "no-referrer";
        frame.dataset.page = document.querySelector('link[rel="canonical"]').href;
        frame.dataset.title = document.querySelector('meta[property="og:title"]').content;
        frame.dataset.referrer = referrer;
        frame.src = "/reading-metrics";
        document.body.append(frame);
      } else if (!window.gtag) start(location.origin + location.pathname, referrer);
    } else if (wasAllowed) {
      wasAllowed = false;
      // Removing the frame preserves the reader's position and unsaved lab work.
      if (frame?.contentDocument) frame.contentWindow["ga-disable-" + measurementId] = true;
      if (!isReader) window["ga-disable-" + measurementId] = true;
      frame?.remove();
      frame = null;
      for (const name of ["_ga", "_ga_" + measurementId.slice(2)]) {
        for (const domain of ["", "; Domain=ilchampo.com"]) {
          document.cookie = name + "=; Path=/; Max-Age=0" + domain;
        }
      }
      // Unload all tag listeners after withdrawal.
      if (!isReader) location.reload();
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
  if (isReader) window.addEventListener("offline", () => {
    frame?.remove();
    frame = null;
  });
  apply(savedChoice());
})();
