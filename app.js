const STORAGE_KEY = "hyuckjin-portfolio-data";
const DATA_URL = "data/portfolio.json";
const REQUIRED_ARRAY_KEYS = ["news", "education", "publications", "conferenceProceedings", "honors"];
let menuBound = false;

function getFallbackData() {
  return {
    profile: {
      name: "Hyuckjin Jang",
      affiliation: "Graduate School of Culture Technology, KAIST",
      intro: "I explore how interactive technologies can make perception, communication, and collaboration more human-centered. My work spans XR, haptics, and cognitive science to design experiences that are both socially meaningful and practically accessible.",
      areaOfInterest: ["Human-Computer Interaction", "Extended Reality"],
      email: "hyuckjin.jang@kaist.ac.kr",
      photo: "assets/profile.JPG",
      links: {
        cv: "https://drive.google.com/file/d/1qP0y-kgTGK4p5TDXQrk1iT7EKN2oqcOM/view?usp=drive_link",
        orcid: "",
        linkedin: "",
        scholar: ""
      }
    },
    news: [],
    education: [],
    publications: [],
    conferenceProceedings: [],
    honors: []
  };
}

function hasRequiredShape(payload) {
  if (!payload || typeof payload !== "object") return false;
  if (!payload.profile || typeof payload.profile !== "object") return false;
  if (!payload.profile.links || typeof payload.profile.links !== "object") return false;
  if (!Array.isArray(payload.profile.areaOfInterest)) return false;
  return REQUIRED_ARRAY_KEYS.every((key) => Array.isArray(payload[key]));
}

function normalize(payload) {
  const data = payload && typeof payload === "object" ? payload : getFallbackData();
  data.profile = data.profile || {};
  data.profile.links = data.profile.links || {};
  if (!Array.isArray(data.profile.areaOfInterest)) data.profile.areaOfInterest = [];
  REQUIRED_ARRAY_KEYS.forEach((key) => {
    if (!Array.isArray(data[key])) data[key] = [];
  });
  return data;
}

async function loadData() {
  try {
    const response = await fetch(DATA_URL, { cache: "no-cache" });
    if (response.ok) {
      const parsed = await response.json();
      return normalize(parsed);
    }
  } catch {
    return normalize(getFallbackData());
  }

  return normalize(getFallbackData());
}

function safeText(value, fallback = "Not provided") {
  const text = String(value || "").trim();
  return text || fallback;
}

function normalizeLink(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (raw.startsWith("mailto:")) return raw;
  if (/^https?:\/\//i.test(raw)) return raw;
  if (/^www\./i.test(raw)) return `https://${raw}`;
  return raw;
}

function parseYear(value) {
  const matched = String(value || "").match(/\d{4}/);
  return matched ? Number(matched[0]) : 0;
}

function sortByYearDesc(items, key) {
  return [...items].sort((a, b) => parseYear(b[key]) - parseYear(a[key]));
}

function newsSequence(id) {
  const matched = String(id || "").trim().match(/^n-(\d+)$/i);
  return matched ? Number(matched[1]) : null;
}

function sortNews(items) {
  return [...items].sort((a, b) => {
    const aSequence = newsSequence(a.id);
    const bSequence = newsSequence(b.id);

    if (aSequence !== null && bSequence !== null && aSequence !== bSequence) {
      return bSequence - aSequence;
    }
    if (aSequence !== null && bSequence === null) return -1;
    if (aSequence === null && bSequence !== null) return 1;

    const aDate = getNewsDateParts(a.date)?.start.getTime() || 0;
    const bDate = getNewsDateParts(b.date)?.start.getTime() || 0;
    return bDate - aDate;
  });
}

function monthOrder(month) {
  const m = String(month || "").slice(0, 3).toLowerCase();
  const map = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  return map[m] || 0;
}

function sortConference(items) {
  return [...items].sort((a, b) => {
    const yearDiff = parseYear(b.year) - parseYear(a.year);
    if (yearDiff !== 0) return yearDiff;
    return monthOrder(b.month) - monthOrder(a.month);
  });
}

function parseIsoDateString(value) {
  const raw = String(value || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
  const parsed = new Date(`${raw}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function getNewsDateParts(value) {
  const raw = String(value || "").trim();
  if (!raw) return null;

  const rangeMatch = raw.match(/^(\d{4}-\d{2}-\d{2})\s*(?:\/|\s+to\s+|\s+-\s+)\s*(\d{4}-\d{2}-\d{2})$/i);
  if (rangeMatch) {
    const start = parseIsoDateString(rangeMatch[1]);
    const end = parseIsoDateString(rangeMatch[2]);
    if (start && end) return { start, end };
  }

  const single = parseIsoDateString(raw);
  if (single) return { start: single, end: null };

  return null;
}

function formatNewsDate(value) {
  const raw = String(value || "").trim();
  if (!raw) return "Date TBD";

  const parts = getNewsDateParts(raw);
  if (!parts) return raw;

  const singleFormat = new Intl.DateTimeFormat("en-US", { year: "numeric", month: "short", day: "numeric" });
  if (!parts.end) return singleFormat.format(parts.start);

  const start = parts.start;
  const end = parts.end;
  const sameYear = start.getFullYear() === end.getFullYear();
  const sameMonth = sameYear && start.getMonth() === end.getMonth();
  const shortMonth = new Intl.DateTimeFormat("en-US", { month: "short" });

  if (sameMonth) {
    return `${shortMonth.format(start)} ${start.getDate()}-${end.getDate()}, ${start.getFullYear()}`;
  }

  if (sameYear) {
    return `${shortMonth.format(start)} ${start.getDate()} - ${shortMonth.format(end)} ${end.getDate()}, ${start.getFullYear()}`;
  }

  return `${singleFormat.format(start)} - ${singleFormat.format(end)}`;
}

function getNewsDateTime(value) {
  const parts = getNewsDateParts(value);
  if (!parts) return "";
  if (!parts.end) return parts.start.toISOString().slice(0, 10);
  return `${parts.start.toISOString().slice(0, 10)}/${parts.end.toISOString().slice(0, 10)}`;
}

function formatConferenceDate(month, year) {
  const cleanMonth = String(month || "").trim();
  const cleanYear = String(year || "").trim();
  if (cleanMonth && cleanYear) return `${cleanMonth} ${cleanYear}`;
  if (cleanYear) return cleanYear;
  if (cleanMonth) return cleanMonth;
  return "Date TBD";
}

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function appendHighlightedAuthorText(node, text) {
  const source = String(text || "");
  const pattern = /Jang,\s*H\./g;
  let last = 0;
  let match;

  while ((match = pattern.exec(source)) !== null) {
    if (match.index > last) {
      node.appendChild(document.createTextNode(source.slice(last, match.index)));
    }
    node.appendChild(make("strong", "name-highlight", match[0]));
    last = pattern.lastIndex;
  }

  if (last < source.length) {
    node.appendChild(document.createTextNode(source.slice(last)));
  }
}

function clearAndGet(id) {
  const node = document.getElementById(id);
  node.innerHTML = "";
  return node;
}

function appendFallback(container, text) {
  container.appendChild(make("p", "fallback", text));
}

function createCardImage(image, altText) {
  const raw = String(image || "").trim();
  if (!raw) return null;
  const wrap = make("figure", "research-thumb");
  const img = document.createElement("img");
  img.src = raw;
  img.alt = altText;
  img.loading = "lazy";
  img.onerror = () => wrap.remove();
  wrap.appendChild(img);
  return wrap;
}

function bindMenu() {
  if (menuBound) return;
  const toggle = document.getElementById("menuToggle");
  const nav = document.getElementById("siteNav");
  if (!toggle || !nav) return;
  menuBound = true;

  const closeMenu = () => {
    nav.classList.remove("is-open");
    toggle.setAttribute("aria-expanded", "false");
  };

  toggle.addEventListener("click", () => {
    const opened = nav.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", String(opened));
  });

  nav.querySelectorAll("a").forEach((link) => link.addEventListener("click", closeMenu));

  document.addEventListener("click", (event) => {
    if (!(event.target instanceof Node)) return;
    if (!nav.contains(event.target) && !toggle.contains(event.target)) closeMenu();
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 768) closeMenu();
  });
}

function renderProfile(profile) {
  document.getElementById("profile-name").textContent = safeText(profile.name, "Hyuckjin Jang");
  document.getElementById("profile-affiliation").textContent = safeText(profile.affiliation, "Affiliation TBD");
  document.getElementById("profile-intro").textContent = safeText(profile.intro, "Profile intro is empty.");

  const email = safeText(profile.email, "contact unavailable");
  const emailNode = document.getElementById("profile-email");
  emailNode.textContent = email;
  emailNode.href = `mailto:${email}`;

  const photo = document.getElementById("profile-photo");
  photo.src = safeText(profile.photo, "assets/profile.JPG");
  photo.onerror = () => {
    photo.src = "assets/profile.JPG";
  };

  const areaRoot = clearAndGet("area-list");
  const areas = Array.isArray(profile.areaOfInterest) ? profile.areaOfInterest : [];
  areaRoot.closest(".hero-interests").hidden = !areas.length;
  areas.forEach((item) => areaRoot.appendChild(make("li", "", safeText(item))));

  const links = profile.links || {};
  const linkRoot = clearAndGet("profile-links");
  const defs = [
    ["CV", links.cv],
    ["ORCID", links.orcid],
    ["Google Scholar", links.scholar],
    ["LinkedIn", links.linkedin]
  ];

  defs.forEach(([label, href]) => {
    const normalized = normalizeLink(href);
    const node = make(normalized ? "a" : "span", "ext-link", label);
    if (normalized) {
      const arrow = make("span", "ext-arrow", "↗");
      arrow.setAttribute("aria-hidden", "true");
      node.appendChild(arrow);
      node.href = normalized;
      node.target = "_blank";
      node.rel = "noreferrer";
    }
    linkRoot.appendChild(node);
  });
}

function renderNews(items) {
  const root = clearAndGet("news-list");
  const rows = sortNews(items);
  if (!rows.length) return appendFallback(root, "No news entries yet.");

  rows.forEach((item) => {
    const card = make("article", "news-entry");
    const time = make("time", "news-date", formatNewsDate(item.date));
    const dateTime = getNewsDateTime(item.date);
    if (dateTime) time.dateTime = dateTime;

    const body = make("div", "news-body");
    body.appendChild(make("h3", "", safeText(item.title)));
    body.appendChild(make("p", "", safeText(item.body, "")));

    card.append(time, body);
    root.appendChild(card);
  });
}

function educationEndLabel(period) {
  const value = safeText(period, "");
  if (/(?:[-–—]|\bpresent)\s*$/i.test(value)) return "Present";
  const years = value.match(/\d{4}/g);
  return years ? years[years.length - 1] : value;
}

function renderEducation(items) {
  const root = clearAndGet("education-list");
  const rows = sortByYearDesc(items, "period");
  if (!rows.length) return appendFallback(root, "No education entries yet.");

  rows.forEach((item) => {
    const li = make("li", "edu-card");
    const head = make("div", "entry-heading");
    head.appendChild(make("h3", "edu-degree", safeText(item.degree)));
    const endLabel = educationEndLabel(item.period);
    if (endLabel) head.appendChild(make("span", "entry-date", endLabel));
    li.appendChild(head);
    if (String(item.major || "").trim()) {
      li.appendChild(make("p", "edu-major", safeText(item.major)));
    }
    li.appendChild(make("p", "edu-inst", safeText(item.institution, "")));
    li.appendChild(make("p", "edu-note", safeText(item.notes, "")));
    root.appendChild(li);
  });
}

function renderResearch(rootId, items, dateGetter, noteGetter, linkLabel, emptyText) {
  const root = clearAndGet(rootId);
  if (!items.length) return appendFallback(root, emptyText);

  items.forEach((item) => {
    const card = make("article", "research-entry");
    const media = createCardImage(item.image, item.title || "research image");
    if (media) card.appendChild(media);

    const content = make("div", "research-content");
    const head = make("div", "entry-heading");
    head.appendChild(make("h3", "", safeText(item.title)));
    head.appendChild(make("span", "entry-date", dateGetter(item)));
    content.appendChild(head);

    const awardText = safeText(item.award, "");
    if (awardText) content.appendChild(make("p", "research-award", awardText));

    const citationRaw = String(item.citation || "").trim();
    if (citationRaw) {
      const p = make("p", "research-citation");
      appendHighlightedAuthorText(p, citationRaw);
      content.appendChild(p);
    } else {
      if (item.authors) {
        const authors = make("p", "research-citation");
        appendHighlightedAuthorText(authors, item.authors);
        content.appendChild(authors);
      }
      if (item.venue) content.appendChild(make("p", "research-venue", item.venue));
      const note = safeText(noteGetter(item), "");
      if (note) content.appendChild(make("p", "research-note", note));
    }

    const link = normalizeLink(item.link);
    if (link) {
      const a = make("a", "research-link", linkLabel);
      a.href = link;
      a.target = "_blank";
      a.rel = "noreferrer";
      content.appendChild(a);
    }

    card.appendChild(content);
    root.appendChild(card);
  });
}

function renderPublications(items) {
  const rows = sortByYearDesc(items, "year");
  renderResearch(
    "publication-list",
    rows,
    (item) => safeText(item.year, "Date TBD"),
    (item) => item.details,
    "View paper",
    "No publication entries yet."
  );
}

function renderConferences(items) {
  const rows = sortConference(items);
  renderResearch(
    "conference-list",
    rows,
    (item) => formatConferenceDate(item.month, item.year),
    (item) => item.notes,
    "View",
    "No conference entries yet."
  );
}

function renderHonors(items) {
  const root = clearAndGet("honor-list");
  const rows = sortByYearDesc(items, "year");
  if (!rows.length) return appendFallback(root, "No honors entries yet.");

  rows.forEach((item) => {
    const rawYear = String(item.year || "").trim();
    const rawTitle = String(item.title || "").trim();
    const split = rawTitle.match(/^(\d{4})\s*[-–—:]\s*(.+)$/);
    const viewYear = rawYear || (split ? split[1] : "");
    const viewTitle = split ? split[2] : rawTitle;

    const li = make("li", "honor-card");
    const head = make("div", "entry-heading");
    head.appendChild(make("h3", "honor-title", safeText(viewTitle)));
    head.appendChild(make("span", "entry-date", safeText(viewYear, "Date TBD")));
    li.appendChild(head);
    li.appendChild(make("p", "honor-org", safeText(item.organization, "")));
    li.appendChild(make("p", "honor-note", safeText(item.details, "")));
    root.appendChild(li);
  });
}

async function render() {
  bindMenu();
  const data = await loadData();
  renderProfile(data.profile);
  renderNews(data.news);
  renderEducation(data.education);
  renderPublications(data.publications);
  renderConferences(data.conferenceProceedings);
  renderHonors(data.honors);
}

render();
