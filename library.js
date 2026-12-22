// Keep legacy book.html?id=…&page=… URLs pointing to the standalone mdBook.
async function openChapter(heading) {
  const params = new URLSearchParams(location.search);
  const id = params.get("id");
  const published = ["rust-hid-gtk4"];
  const page = (params.get("page") || "").replace(/^\/+/, "");
  const safePage = /^(?:[a-z0-9-]+\/)*[a-z0-9-]+\.html$/i.test(page) ? page : "index.html";

  if (published.includes(id)) {
    const path = `public/books/${id}/${safePage}`;
    if (location.protocol === "file:") {
      location.replace(path + location.hash);
      return;
    }
    try {
      const response = await fetch(path, { method: "HEAD", signal: AbortSignal.timeout(8000) });
      if (response.ok) {
        location.replace(path + location.hash);
        return;
      }
    } catch {
      // Keep the link back to the shelf available when offline.
    }
  }

  heading.textContent = "Book or chapter unavailable";
  document.title = "Book unavailable — AIlexandria";
}

openChapter(document.querySelector("#book-title"));
