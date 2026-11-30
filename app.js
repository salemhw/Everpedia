(() => {
  "use strict";

  const state = { articles: [], byId: new Map() };
  const $ = (id) => document.getElementById(id);

  const escapeHTML = (value = "") => String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);

  function articleLink(id, label) {
    const article = state.byId.get(id);
    if (!article) return escapeHTML(label || id);
    return `<a href="#article/${encodeURIComponent(id)}">${escapeHTML(label || article.title)}</a>`;
  }

  function renderParagraph(text) {
    // JSON paragraphs may use [[article-id]] to create an internal article link.
    const safe = escapeHTML(text || "");
    return safe.replace(/\[\[([a-z0-9-]+)\]\]/gi, (_, id) => {
      const article = state.byId.get(id);
      return article ? articleLink(id) : escapeHTML(id);
    });
  }
  function renderTable(table) {
  if (
    !table ||
    !Array.isArray(table.headers) ||
    !Array.isArray(table.rows)
  ) {
    return "";
  }

  const headers = table.headers.map(header =>
    `<th scope="col">${renderParagraph(header)}</th>`
  ).join("");

  const rows = table.rows.map(row => `
    <tr>
      ${row.map((cell, index) => {
        const value = String(cell ?? "");
        const status = value.toLowerCase().trim();

        const cellClass = [
          "very common",
          "common",
          "uncommon",
          "rare",
          "very rare"
        ].includes(status)
          ? status.replace(/\s+/g, "-")
          : "";

        return index === 0
          ? `<th scope="row">${renderParagraph(value)}</th>`
          : `<td class="${cellClass}">${renderParagraph(value)}</td>`;
      }).join("")}
    </tr>
  `).join("");

  return `
    <div class="table-wrapper">
      <table class="article-table">
        <thead>
          <tr>${headers}</tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
      </table>
    </div>
  `;
}
  function renderAdvisory(advisory) {
  if (!advisory || !Array.isArray(advisory.sections)) {
    return "";
  }

  return `
    <aside class="article-advisory">
      <div class="advisory-header">
        <span class="advisory-icon" aria-hidden="true">⚠</span>
        <div>
          <div class="advisory-title">
            ${renderParagraph(advisory.title || "Travel Advisory")}
          </div>
          <div class="advisory-subtitle">
            ${renderParagraph(advisory.subtitle || "")}
          </div>
        </div>
      </div>

      <div class="advisory-content">
        ${advisory.intro ? `
          <p>${renderParagraph(advisory.intro)}</p>
        ` : ""}

        ${advisory.sections.map(section => `
          <div class="advisory-section">
            <h3>${renderParagraph(section.heading || "")}</h3>
            <ul>
              ${(section.items || []).map(item => `
                <li>${renderParagraph(item)}</li>
              `).join("")}
            </ul>
          </div>
        `).join("")}
      </div>

      ${advisory.footer ? `
        <div class="advisory-footer">
          ${renderParagraph(advisory.footer)}
        </div>
      ` : ""}
    </aside>
  `;
}

  function setView(view) {
    ["home-view", "article-view", "category-view", "search-view"].forEach(id => $(id).hidden = id !== view);
  }

  function renderArticleList(items, target) {
    if (!items.length) {
      target.innerHTML = '<li class="empty-state">No articles have been added here yet.</li>';
      return;
    }
    target.innerHTML = items.map(article => `
      <li class="article-list-item">
        <strong>${articleLink(article.id)}</strong>
        <p>${escapeHTML(article.summary || "")}</p>
      </li>`).join("");
  }

  function categories() {
  const counts = new Map();

  state.articles.forEach((article) => {
    counts.set(article.category, (counts.get(article.category) || 0) + 1);
  });

  return [...counts.entries()].sort((a, b) => {
    if (a[0] === "The World") return -1;
    if (b[0] === "The World") return 1;

    return a[0].localeCompare(b[0]);
  });
}

  function renderHome() {
    const featuredIds = [
  "everwyn",
  "argentum",
  "the-first-reign"
];

const featured = featuredIds
  .map(id => state.byId.get(id))
  .filter(Boolean);
    $("featured-list").innerHTML = featured.map(article => `
      <div class="article-card">
        <div class="card-category">${escapeHTML(article.category)}</div>
        <h3>${articleLink(article.id)}</h3>
        <p>${escapeHTML(article.summary || "")}</p>
      </div>`).join("") || '<div class="empty-state">No articles yet. Add entries to data/articles.json.</div>';

    const cats = categories();
    $("category-nav").innerHTML = cats.map(([name, count]) =>
      `<a class="category-link" href="#category/${encodeURIComponent(name)}">${escapeHTML(name)} (${count})</a>`
    ).join("") || '<span class="muted">No categories yet.</span>';

    $("category-grid").innerHTML = cats.map(([name, count]) =>
      `<a class="category-card" href="#category/${encodeURIComponent(name)}"><span>${escapeHTML(name)}</span><span>${count} ${count === 1 ? "article" : "articles"} →</span></a>`
    ).join("") || '<div class="empty-state">Categories will appear as articles are added.</div>';

    const sorted = [...state.articles].sort((a, b) => (b.updated || "").localeCompare(a.updated || ""));
    $("recent-list").innerHTML = sorted.slice(0, 6).map(article =>
      `<li><span>${articleLink(article.id)}</span><time>${escapeHTML(article.updated || "")}</time></li>`
    ).join("") || '<li class="empty-state">No recent additions.</li>';

    renderArticleList([...state.articles].sort((a, b) => a.title.localeCompare(b.title)), $("all-articles-list"));
  }

  function renderArticle(id) {
    const article = state.byId.get(id);
    if (!article) return renderNotFound(id);
    setView("article-view");
    $("crumb-current").textContent = article.title.toUpperCase();
    $("article-category").textContent = article.category || "UNCATEGORIZED";
    $("article-title").textContent = article.title;
    $("article-summary").textContent = article.summary || "";
    $("article-updated").textContent = `Last updated: ${article.updated || "Unknown"}`;
    $("article-tags").textContent = (article.tags || []).join(" · ");

    const sections = article.sections || [];

$("article-body").innerHTML = sections.map((section, index) => {
  const headingId = `section-${index}`;

  return `
    <section>
      <h2 id="${headingId}">
        ${escapeHTML(section.heading || "Untitled section")}
      </h2>

      ${(section.paragraphs || []).map(p =>
        `<p>${renderParagraph(p)}</p>`
      ).join("")}

      ${renderTable(section.table)}
      ${renderAdvisory(section.advisory)}
    </section>
  `;
}).join("") || '<p>This article has no content yet.</p>';

    $("toc").innerHTML = sections.map((section, index) =>
      `<li><a href="#section-${index}">${escapeHTML(section.heading || "Untitled section")}</a></li>`
    ).join("") || "<li>No sections</li>";

    const related = (article.related || []).map(id => state.byId.get(id)).filter(Boolean);
    $("related-list").innerHTML = related.map(item => `<li>${articleLink(item.id)}</li>`).join("") || "<li>No related articles yet.</li>";
    window.scrollTo(0, 0);
  }
  

function renderCategory(name) {
  const categoryName = name.trim().toLowerCase();

  const items = state.articles.filter(article =>
    (article.category || "").trim().toLowerCase() === categoryName
  );
  console.table(items.map(article => ({
  title: article.title,
  category: article.category,
  startYear: article.startYear
})));

  if (categoryName === "history") {
    // Extract the starting year from the article title.
    // Example: "The First Reign (0–78)" returns 0.
    // Example: "The Age of Fracture (200–225)" returns 200.
    const getStartYear = article => {
      const title = article.title || "";

      // First, use the explicit numeric startYear if available.
      if (
        article.startYear !== undefined &&
        article.startYear !== null &&
        article.startYear !== "" &&
        Number.isFinite(Number(article.startYear))
      ) {
        return Number(article.startYear);
      }

      // Otherwise, extract the year from the title.
      const match = title.match(/\(([\d,]+)\s*[–—-]/);

      if (match) {
        return Number(match[1].replace(/,/g, ""));
      }

      return Infinity;
    };

    items.sort((a, b) => {
      const yearDifference = getStartYear(a) - getStartYear(b);

      // Keep titles alphabetically ordered if years are identical.
      return yearDifference || (a.title || "").localeCompare(b.title || "");
    });
  } else {
    items.sort((a, b) =>
      (a.title || "").localeCompare(b.title || "")
    );
  }

  setView("category-view");

  $("crumb-current").textContent = name.toUpperCase();
  $("category-title").textContent = name;
  $("category-description").textContent =
    `${items.length} ${items.length === 1 ? "article" : "articles"} in this category.`;

  renderArticleList(items, $("category-articles"));
  window.scrollTo(0, 0);
}

function renderSearch(query) {
  const q = query.trim().toLowerCase();

  const items = state.articles.filter(a => [
    a.title,
    a.category,
    a.summary,
    ...(a.tags || []),

    ...(a.sections || []).flatMap(s => [
  s.heading,
  ...(s.paragraphs || []),
  ...(s.table?.headers || []),
  ...(s.table?.rows || []).flat(),
  s.advisory?.title || "",
  s.advisory?.subtitle || "",
  s.advisory?.intro || "",
  ...(s.advisory?.sections || []).flatMap(group => [
    group.heading || "",
    ...(group.items || [])
  ]),
  s.advisory?.footer || ""
])

  ].join(" ").toLowerCase().includes(q));

  setView("search-view");
  $("crumb-current").textContent = "SEARCH";
  $("search-summary").textContent =
    `${items.length} result${items.length === 1 ? "" : "s"} for “${query}”.`;

  renderArticleList(items, $("search-results"));
  window.scrollTo(0, 0);
}

  function renderNotFound(id) {
    setView("article-view");
    $("crumb-current").textContent = "NOT FOUND";
    $("article-category").textContent = "MISSING RECORD";
    $("article-title").textContent = "Article not found";
    $("article-summary").textContent = `There is no article with the identifier “${id}”.`;
    $("article-updated").textContent = "";
    $("article-tags").textContent = "";
    $("article-body").innerHTML = '<p>The requested record may have been moved, renamed, or not yet written.</p><p><a href="./">Return to the main page</a>.</p>';
    $("toc").innerHTML = "";
    $("related-list").innerHTML = "";
  }

  function route() {
    const hash = decodeURIComponent(location.hash.slice(1));
    // Section anchors belong to the currently rendered article; do not reroute to the homepage.
    if (hash.startsWith("section-")) return;
    if (!hash) {
      setView("home-view");
      $("crumb-current").textContent = "MAIN PAGE";
      return;
    }
    const [type, ...rest] = hash.split("/");
    const value = rest.join("/");
    if (type === "article") renderArticle(value);
    else if (type === "category") renderCategory(value);
    else if (type === "search") {
      $("search").value = value;
      renderSearch(value);
    } else {
      setView("home-view");
    }
  }

  async function init() {
    try {
      const response = await fetch("data/articles.json");
      if (!response.ok) throw new Error(`Could not load articles.json (${response.status})`);
      state.articles = await response.json();
      if (!Array.isArray(state.articles)) throw new Error("articles.json must contain an array.");
      state.byId = new Map(state.articles.map(article => [article.id, article]));
      renderHome();
      route();
    } catch (error) {
      $("notice").hidden = false;
      $("notice").textContent = `The archive could not load its article data. Run this site through a local web server (not file://). ${error.message}`;
      console.error(error);
    }
  }

  $("search").addEventListener("keydown", event => {
    if (event.key === "Enter" && event.currentTarget.value.trim()) {
      location.hash = `search/${encodeURIComponent(event.currentTarget.value.trim())}`;
    }
  });
  $("search").addEventListener("input", event => {
    if (!event.currentTarget.value.trim() && location.hash.startsWith("#search/")) location.hash = "";
  });
  $("menu-toggle").addEventListener("click", () => {
    const open = $("sidebar").classList.toggle("open");
    $("menu-toggle").setAttribute("aria-expanded", String(open));
  });
  document.addEventListener("keydown", event => {
    if (event.key === "/" && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) {
      event.preventDefault(); $("search").focus();
    }
    if (event.key === "Escape") $("search").blur();
  });
  window.addEventListener("hashchange", route);
  init();
})();
