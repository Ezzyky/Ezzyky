/* A self-contained, data-driven GitHub profile. No third-party image service.
 * The collector supplies public GitHub data; this renderer only presents it.
 * Motion uses SMIL. Static files and in-SVG media rules honor reduced motion.
 */
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const DAY = 86400000;
const C = {
  bg: "#070b16", panel: "#0d1423", border: "#243047", text: "#edf2fc",
  muted: "#a7b6cd", dim: "#8192ae", gold: "#f6d58a", line: "#34435e",
};
const COLORS = {
  PHP: "#a498f0", Python: "#6abcf0", CSS: "#cf9bed", JavaScript: "#f1dc78",
  TypeScript: "#6e9feb", HTML: "#ed9981", Go: "#76d3de", Rust: "#dca585",
  Java: "#eab46e", Shell: "#9bd18c", C: "#a4b4d6", "C++": "#e68cad",
};
const esc = value => String(value ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
  .replace(/[&<>"']/g, char => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;"}[char]));
const clean = value => String(value ?? "").replace(/\s+/g, " ").trim();
const short = (value, max) => {
  const chars = Array.from(clean(value));
  return chars.length > max ? chars.slice(0, max - 1).join("") + "…" : chars.join("");
};
const number = value => Number(value || 0).toLocaleString("en-US");
const compact = value => Number(value || 0).toLocaleString("en-US", {notation: "compact", maximumFractionDigits: 1});
const fixed = value => Number(value).toFixed(1);
const color = lang => COLORS[lang] || "#99b3db";
const nonnegative = value => Number.isFinite(Number(value)) ? Math.max(0, Number(value)) : 0;
const iso = date => date.toISOString().slice(0, 10);
const monthDay = day => new Date(day.slice(0, 10) + "T00:00:00Z").toLocaleDateString("en-GB", {day: "2-digit", month: "short", timeZone: "UTC"}).toUpperCase();
const dateLabel = day => new Date(day.slice(0, 10) + "T00:00:00Z").toLocaleDateString("en-GB", {day: "2-digit", month: "short", year: "numeric", timeZone: "UTC"}).toUpperCase();

function wrap(value, width, maxLines = 3) {
  const words = clean(value).split(" ");
  const lines = [];
  let line = "";
  for (const raw of words) {
    const word = short(raw, width);
    if (line && Array.from(line + " " + word).length > width) {
      lines.push(line);
      line = word;
    } else line += (line ? " " : "") + word;
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    lines[maxLines - 1] = short(lines[maxLines - 1], width - 1).replace(/…$/, "") + "…";
  }
  return lines;
}

function text(x, y, value, options = {}) {
  return `<text x="${x}" y="${y}" fill="${options.fill || C.text}" font-size="${options.size || 18}" font-weight="${options.weight || 400}" text-anchor="${options.anchor || "start"}"${options.mono ? ' font-family="DejaVu Sans Mono,Consolas,monospace"' : ""}${options.spacing ? ` letter-spacing="${options.spacing}"` : ""}>${esc(value)}</text>`;
}
function eyebrow(x, y, value, size = 13) {
  return text(x, y, value, {size, fill: C.gold, weight: 600, mono: true, spacing: 1.7});
}
function panel(x, y, w, h, radius = 20) {
  return `<rect x="${x + .5}" y="${y + .5}" width="${w - 1}" height="${h - 1}" rx="${radius}" fill="url(#panel)" stroke="${C.border}"/>`;
}
function starIcon(x, y, size, fill = C.gold) {
  return `<path d="M0 -6 L1.8 -1.9 L6 -1.6 L2.8 1.2 L3.8 5.5 L0 3.2 L-3.8 5.5 L-2.8 1.2 L-6 -1.6 L-1.8 -1.9 Z" transform="translate(${x} ${y}) scale(${size / 12})" fill="${fill}"/>`;
}
function orbitIcon(x, y, size, fill) {
  return `<g transform="translate(${x} ${y}) scale(${size / 25})"><ellipse rx="23" ry="8" transform="rotate(-28)" fill="none" stroke="${fill}" opacity=".65"/><circle r="12" fill="${fill}"/><circle r="12" fill="url(#sphere)"/><path d="M-21 7 Q0 9 21 -7" fill="none" stroke="${fill}" stroke-width="2"/></g>`;
}

function defs() {
  return `<defs>
    <radialGradient id="space" cx="50%" cy="51%" r="66%"><stop stop-color="#16203a"/><stop offset=".53" stop-color="#0b1121"/><stop offset="1" stop-color="#060913"/></radialGradient>
    <linearGradient id="panel" x2="1" y2="1"><stop stop-color="#10192b"/><stop offset="1" stop-color="#0b111e"/></linearGradient>
    <radialGradient id="sunlight"><stop stop-color="#f6d58a" stop-opacity=".35"/><stop offset=".45" stop-color="#dba94b" stop-opacity=".12"/><stop offset="1" stop-color="#db9e40" stop-opacity="0"/></radialGradient>
    <radialGradient id="sphere" cx="27%" cy="22%" r="85%"><stop stop-color="#fff" stop-opacity=".65"/><stop offset=".42" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="#020714" stop-opacity=".65"/></radialGradient>
    <linearGradient id="comet"><stop stop-color="#c8d7f4" stop-opacity="0"/><stop offset="1" stop-color="#edf5ff"/></linearGradient>
    <clipPath id="avatar"><circle r="48"/></clipPath>
    <clipPath id="spectrum"><rect width="336" height="7" rx="3.5"/></clipPath>
  </defs>`;
}
function svg(w, h, title, description, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="title desc" font-family="Segoe UI,Arial,Helvetica,sans-serif"><title id="title">${esc(title)}</title><desc id="desc">${esc(description)}</desc>${defs()}${body}</svg>`;
}

function linkedinProfile(data) {
  const p = data.professionalProfile;
  if (!p || p.schemaVersion !== 1) return null;
  // The collector validates the full schema. Also keep links safe when this
  // module is used on its own for local previews.
  const url = new URL(p.profileUrl);
  if (url.protocol !== "https:" || !["linkedin.com", "www.linkedin.com", "ma.linkedin.com"].includes(url.hostname)
      || !/^\/in\/[^/]+\/?$/.test(url.pathname) || url.username || url.password) throw new Error("Invalid LinkedIn profile URL");
  const checked = new Date(p.source?.checkedAt || "");
  if (!Number.isFinite(checked.getTime())) throw new Error("Invalid LinkedIn source date");
  const education = p.education || {};
  const years = [education.startYear, education.endYear].filter(value => value != null).join("–");
  const school = [education.institution, education.university].map(clean).filter(Boolean).join(" · ");
  const study = [clean(education.field), years].filter(Boolean).join(" · ");
  const certificates = (p.certifications || []).map(c => [clean(c.name), clean(c.issuer)].filter(Boolean).join(" · ")).filter(Boolean);
  return {name: clean(p.displayName) || clean(data.profile?.name) || data.user,
    headline: clean(p.headline), school, study, certificates, url: p.profileUrl,
    checked: dateLabel(checked.toISOString()), checkedAt: checked.toISOString()};
}

function professionalLayout(p, mobile) {
  const nameLines = mobile ? wrap(p.name, 23, 2) : [short(p.name, 45)];
  const rows = [];
  let cursor = (mobile ? 114 : 115) + (nameLines.length - 1) * 32;
  for (const line of wrap(p.headline, mobile ? 39 : 67, 2)) {
    rows.push({value: line, y: cursor, size: 20, fill: "#b7c9ed", weight: 600});
    cursor += 25;
  }
  cursor += 3;
  for (const line of wrap(p.school, mobile ? 45 : 82, 2)) {
    rows.push({value: line, y: cursor, size: 17, fill: C.muted});
    cursor += 23;
  }
  for (const line of wrap(p.study, mobile ? 45 : 82, 2)) {
    rows.push({value: line, y: cursor, size: 16, fill: C.muted});
    cursor += 22;
  }
  const badgeY = p.certificates.length ? cursor + 4 : null;
  if (badgeY != null) cursor += 43;
  const statsY = cursor + (mobile ? 43 : 30);
  const checkedY = mobile ? statsY + 59 : statsY;
  return {nameLines, rows, badgeY, statsY, checkedY, height: checkedY + (mobile ? 23 : 26)};
}

function model(data) {
  if (!/^[a-z\d](?:[a-z\d-]{0,38})$/i.test(data.user || "")) throw new Error("Invalid GitHub username");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data.asOf || "")) throw new Error("Missing snapshot date");
  const end = new Date(data.asOf + "T00:00:00Z");
  if (!Number.isFinite(end.getTime()) || iso(end) !== data.asOf) throw new Error("Invalid snapshot date");
  const start = new Date(end.getTime() - 181 * DAY);
  const dates = Array.from({length: 182}, (_, i) => iso(new Date(start.getTime() + i * DAY)));
  const counts = dates.map(day => Math.floor(nonnegative(data.counts?.[day])));
  const langs = Object.entries(data.languages || {}).filter(([, bytes]) => Number.isFinite(Number(bytes)) && Number(bytes) > 0)
    .map(([name, bytes]) => [name, Number(bytes)])
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const total = langs.reduce((sum, [, bytes]) => sum + bytes, 0);
  const repos = (data.repos || []).filter(repo => repo.private === false && !repo.fork && typeof repo.name === "string"
    && repo.name.toLowerCase() !== data.user.toLowerCase());
  const projects = [...repos].sort((a, b) => nonnegative(b.stargazers_count) - nonnegative(a.stargazers_count)
    || clean(b.pushed_at).localeCompare(clean(a.pushed_at)) || a.name.localeCompare(b.name)).slice(0, 4);
  const pushes = [...repos].filter(repo => /^\d{4}-\d{2}-\d{2}T/.test(repo.pushed_at || ""))
    .sort((a, b) => b.pushed_at.localeCompare(a.pushed_at)).slice(0, 2);
  let streak = 0, longest = 0;
  for (const count of counts) { streak = count ? streak + 1 : 0; longest = Math.max(longest, streak); }
  const stats = {
    commits: counts.reduce((sum, count) => sum + count, 0), days: counts.filter(Boolean).length, longest,
    projects: repos.length, stars: repos.reduce((sum, repo) => sum + nonnegative(repo.stargazers_count), 0),
    followers: nonnegative(data.profile?.followers), languageCount: langs.length,
  };
  const name = clean(data.profile?.name) || data.user;
  const avatar = /^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(data.avatar || "") ? data.avatar : null;
  const collected = typeof data.collectedAt === "string" ? new Date(data.collectedAt) : null;
  const stamp = collected && Number.isFinite(collected.getTime())
    ? `${dateLabel(collected.toISOString())} · ${collected.toISOString().slice(11, 16)} UTC` : dateLabel(data.asOf);
  return {data, name, avatar, langs, total, repos, projects, pushes, dates, counts, start, end, stats, stamp, professional: linkedinProfile(data),
    pct: bytes => total ? 100 * bytes / total : 0};
}

function sky(w, h, n, seed = 806) {
  let state = seed;
  const random = () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 4294967296; };
  let result = "";
  for (let i = 0; i < n; i++) {
    const x = (18 + random() * (w - 36)).toFixed(1), y = (140 + random() * (h - 300)).toFixed(1);
    const r = (.45 + random() * .8).toFixed(1), alpha = (.13 + random() * .4).toFixed(2);
    result += `<circle cx="${x}" cy="${y}" r="${r}" fill="#c9d8f5" opacity="${alpha}"/>`;
  }
  return result;
}
function avatar(m, x, y, scale = 1, halo = true) {
  const initials = m.name.split(" ").filter(Boolean).slice(0, 2).map(part => Array.from(part)[0]).join("").toUpperCase();
  return `<g transform="translate(${x} ${y}) scale(${scale})">${halo ? '<circle r="131" fill="url(#sunlight)"/>' : ""}<circle r="57" fill="none" stroke="#f6d58a" stroke-opacity=".16"/><circle r="50" fill="#171c28" stroke="${C.gold}" stroke-width="2.6"/>${m.avatar
    ? `<image x="-48" y="-48" width="96" height="96" xlink:href="${m.avatar}" clip-path="url(#avatar)" preserveAspectRatio="xMidYMid slice"/>`
    : text(0, 10, initials, {anchor: "middle", size: 29, fill: C.gold, weight: 700})}<circle r="49.5" fill="none" stroke="${C.gold}" stroke-width="2"/></g>`;
}

function planet(m, lang, bytes, index, mobile, animate = false) {
  const r = (mobile ? 14 : 19) + Math.sqrt(m.pct(bytes)) * (mobile ? .85 : 1.15);
  const col = color(lang), mark = ({Python: "Py", JavaScript: "JS", TypeScript: "TS", "Jupyter Notebook": "JN"})[lang] || short(lang, 3);
  let result = `<circle r="${fixed(r + 6)}" fill="${col}" opacity=".07"/>`;
  if (index === 2) result += `<ellipse rx="${fixed(r + 12)}" ry="${fixed(r * .4)}" transform="rotate(-24)" fill="none" stroke="${col}" stroke-width="1.6" opacity=".65"/>`;
  result += `<circle r="${fixed(r)}" fill="${col}"/><circle r="${fixed(r)}" fill="url(#sphere)"/><circle r="${fixed(r)}" fill="none" stroke="#e0e9fc" stroke-opacity=".28"/>`;
  result += text(0, 5, mark, {anchor: "middle", size: mobile ? 12 : 15, weight: 700, fill: "#fff"});
  // Moons map to selected projects with this primary language, never to invented counts.
  const moons = m.projects.filter(repo => repo.language === lang).slice(0, 2);
  moons.forEach((repo, j) => {
    const a = (j ? 210 : 25) * Math.PI / 180, dist = r + (mobile ? 10 : 13);
    const motion = animate ? `<animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="${12 + j * 5}s" repeatCount="indefinite"/>` : "";
    result += `<g>${motion}<circle cx="${fixed(dist * Math.cos(a))}" cy="${fixed(dist * Math.sin(a))}" r="${mobile ? 3 : 4}" fill="#f3e9ce"><title>${esc(repo.name)}</title></circle></g>`;
  });
  return result;
}

function hero(m, mobile = false, still = false) {
  const w = mobile ? 480 : 1000, h = mobile ? 730 : 626;
  const cx = w / 2, cy = mobile ? 337 : 319;
  const tracks = mobile ? [[83, 60], [130, 92], [179, 129], [192, 133]] : [[127, 76], [235, 119], [353, 158], [395, 168]];
  const orbitLangs = m.langs.slice(0, 4);
  const angles = [.2, 2.62, 5.18, 3.65];
  let body = `<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="24" fill="url(#space)" stroke="${C.border}"/>${sky(w, h, mobile ? 75 : 145)}`;
  body += eyebrow(mobile ? 26 : 40, 37, `@${m.data.user.toUpperCase()} / SOLAR SYSTEM`, mobile ? 13 : 14);
  if (mobile) {
    body += text(26, 83, "My developer", {size: 35, weight: 700}) + text(26, 122, "universe.", {size: 35, weight: 700});
    body += text(26, 151, "A living map of my public code.", {size: 17, fill: C.muted});
    body += starIcon(438, 36, 16);
  } else {
    body += text(40, 87, "My developer universe.", {size: 38, weight: 700});
    body += text(40, 118, "Languages in orbit. Projects in motion.", {size: 18, fill: C.muted});
    body += text(960, 40, "BUILT FROM PUBLIC GITHUB DATA", {size: 12, fill: C.muted, mono: true, anchor: "end"});
    body += text(960, 66, m.stamp, {size: 12, fill: C.dim, mono: true, anchor: "end"});
  }
  for (let i = 0; i < orbitLangs.length; i++) {
    const [rx, ry] = tracks[i];
    body += `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="${color(orbitLangs[i][0])}" stroke-opacity=".16" stroke-dasharray="2 7"/>`;
  }
  body += avatar(m, cx, cy, mobile ? .79 : 1.06);
  // Planet positions and labels are decoupled: only the bodies move.
  const bodies = animate => orbitLangs.map(([lang, bytes], i) => {
    const [rx, ry] = tracks[i], dx = rx * Math.cos(angles[i]), dy = ry * Math.sin(angles[i]);
    const motion = animate ? `<animateMotion path="M0 0 A${rx} ${ry} 0 1 1 ${fixed(-2 * dx)} ${fixed(-2 * dy)} A${rx} ${ry} 0 1 1 0 0" dur="${38 + i * 19}s" repeatCount="indefinite" calcMode="paced"/>` : "";
    return `<g transform="translate(${fixed(cx + dx)} ${fixed(cy + dy)})"><g>${motion}<title>${esc(lang)} · ${fixed(m.pct(bytes))}% of public language bytes</title>${planet(m, lang, bytes, i, mobile, animate)}</g></g>`;
  }).join("");
  if (still) body += bodies(false);
  else body += `<style>.motion{display:none}@media(prefers-reduced-motion:no-preference){.motion{display:inline}.still{display:none}}</style><g class="still">${bodies(false)}</g><g class="motion">${bodies(true)}</g>`;
  if (!orbitLangs.length) body += text(cx, cy + 96, "The first planet is still forming.", {anchor: "middle", size: mobile ? 17 : 20, fill: C.muted});
  m.pushes.forEach((repo, i) => {
    const x = mobile ? (i ? 263 : 27) : (i ? 756 : 58), y = mobile ? 158 : 174;
    const comet = `<path d="M0 0 L48 12" stroke="url(#comet)" stroke-width="1.4"/><circle cx="48" cy="12" r="2.7" fill="#edf5ff"/>`;
    const movement = '<animateTransform attributeName="transform" type="translate" values="0 0;8 2;0 0" dur="11s" repeatCount="indefinite"/>';
    body += `<g transform="translate(${x} ${y})">${still ? comet : `<g class="still">${comet}</g><g class="motion">${movement}${comet}</g>`}${text(61, 13, short(repo.name, mobile ? 16 : 21), {size: mobile ? 11 : 14, fill: C.muted, mono: true})}</g>`;
  });
  // A fixed language key remains legible at every animation frame.
  const legend = orbitLangs;
  if (mobile) {
    const top = 530, columns = legend.length > 3 ? 2 : 1;
    legend.forEach(([lang, bytes], i) => {
      const x = columns === 1 ? 26 : 26 + (i % 2) * 219, y = top + (columns === 1 ? i : Math.floor(i / 2)) * 47;
      const lw = columns === 1 ? 428 : 209;
      body += `<rect x="${x}" y="${y - 24}" width="${lw}" height="40" rx="11" fill="#11192b" stroke="#26324c"/>`;
      body += `<circle cx="${x + 17}" cy="${y - 4}" r="4" fill="${color(lang)}"/>` + text(x + 31, y + 2, short(lang, columns === 1 ? 20 : 12), {size: columns === 1 ? 18 : 15, weight: 600});
      body += text(x + lw - 14, y + 2, `${fixed(m.pct(bytes))}%`, {anchor: "end", size: columns === 1 ? 19 : 15, fill: color(lang), weight: 600});
    });
    body += text(26, 687, "PLANETS = LANGUAGES · MOONS = PROJECTS", {size: 12, fill: C.muted, mono: true});
    body += text(26, 711, `SYNCED ${m.stamp}`, {size: 11, fill: C.dim, mono: true});
  } else {
    const count = Math.max(1, legend.length), gap = 12, lw = (920 - gap * (count - 1)) / count;
    legend.forEach(([lang, bytes], i) => {
      const x = 40 + i * (lw + gap);
      body += `<rect x="${fixed(x)}" y="525" width="${fixed(lw)}" height="56" rx="13" fill="#10182a" stroke="#28344d"/>`;
      body += `<circle cx="${fixed(x + 23)}" cy="553" r="5" fill="${color(lang)}"/>` + text(x + 38, 559, short(lang, count === 4 ? 10 : 19), {size: count === 4 ? 16 : 18, weight: 600});
      body += text(x + lw - 19, 559, `${fixed(m.pct(bytes))}%`, {size: 20, weight: 600, fill: color(lang), anchor: "end"});
    });
    body += text(40, 607, "PLANETS / LANGUAGES     MOONS / PROJECTS     COMETS / LATEST PUSHES", {size: 11, fill: C.muted, mono: true});
    body += text(960, 607, "CODE IN ORBIT", {size: 11, fill: C.dim, mono: true, anchor: "end"});
  }
  const description = `${m.name}'s public developer solar system. ${m.langs.map(([lang, bytes]) => `${lang} ${fixed(m.pct(bytes))}%`).join(", ")}. The avatar is the sun, selected projects are moons, and comets represent latest repository pushes. Background stars are decorative.`;
  return svg(w, h, `${m.name} · developer solar system`, description, body);
}

function profilePanel(m, mobile, x, y, w, h) {
  let body = panel(x, y, w, h) + eyebrow(x + 26, y + 34, "01 / THE SUN", mobile ? 13 : 14);
  if (m.professional) {
    const p = m.professional, layout = professionalLayout(p, mobile);
    body += avatar(m, x + w - (mobile ? 64 : 99), y + (mobile ? 66 : 118), mobile ? .68 : 1.02, false);
    layout.nameLines.forEach((line, i) => { body += text(x + 26, y + 80 + i * 32, line, {size: mobile ? 29 : 32, weight: 700}); });
    layout.rows.forEach(row => { body += text(x + 26, y + row.y, row.value, {size: row.size, fill: row.fill, weight: row.weight || 400}); });
    if (layout.badgeY != null) {
      const badge = short(p.certificates[0], mobile ? 43 : 67), badgeWidth = Math.min(w - (mobile ? 52 : 225), 28 + Array.from(badge).length * 8.5);
      body += `<rect x="${x + 26}" y="${y + layout.badgeY}" width="${badgeWidth}" height="31" rx="9" fill="#16243b" stroke="#344966"/>`;
      body += text(x + 40, y + layout.badgeY + 21, badge, {size: 15, fill: "#c1d8f4", weight: 600});
    }
    if (mobile) {
      body += text(x + 26, y + layout.statsY - 31, "GITHUB", {size: 10, fill: C.dim, mono: true, spacing: 1.3});
      [[m.stats.projects, "PROJECTS"], [m.stats.stars, m.stats.stars === 1 ? "STAR" : "STARS"], [m.stats.followers, "FOLLOWERS"]].forEach(([value, label], i) => {
        const sx = x + 26 + i * 146;
        body += text(sx, y + layout.statsY, compact(value), {size: 28, weight: 700, fill: C.gold}) + text(sx, y + layout.statsY + 22, label, {size: 12, fill: C.muted, mono: true, spacing: 1});
      });
    } else {
      body += text(x + 26, y + layout.statsY, `GitHub · ${number(m.stats.projects)} projects · ${number(m.stats.stars)} ${m.stats.stars === 1 ? "star" : "stars"} · ${number(m.stats.followers)} followers`, {size: 16, fill: C.gold});
    }
    body += text(mobile ? x + 26 : x + w - 25, y + layout.checkedY, `LinkedIn · checked ${p.checked}`, {size: mobile ? 12 : 13, fill: C.dim, anchor: mobile ? "start" : "end"});
    return body;
  }
  if (mobile) {
    body += avatar(m, x + w - 64, y + 66, .68, false);
    const lines = wrap(m.name, 23, 2);
    lines.forEach((line, i) => { body += text(x + 26, y + 80 + i * 32, line, {size: 29, weight: 700}); });
    const bioY = y + 124;
    wrap(m.data.profile?.bio || `Building a public universe as @${m.data.user}.`, 45, 3).forEach((line, i) => {
      body += text(x + 26, bioY + i * 23, line, {size: 17, fill: C.muted});
    });
    [[m.stats.projects, "PROJECTS"], [m.stats.stars, m.stats.stars === 1 ? "STAR" : "STARS"], [m.stats.followers, "FOLLOWERS"]].forEach(([value, label], i) => {
      const sx = x + 26 + i * 146;
      body += text(sx, y + 222, compact(value), {size: 28, weight: 700, fill: C.gold}) + text(sx, y + 244, label, {size: 12, fill: C.muted, mono: true, spacing: 1});
    });
  } else {
    body += text(x + 28, y + 81, short(m.name, 45), {size: 32, weight: 700});
    wrap(m.data.profile?.bio || `Building a public universe as @${m.data.user}.`, 80, 2).forEach((line, i) => {
      body += text(x + 28, y + 114 + i * 24, line, {size: 18, fill: C.muted});
    });
    body += text(x + 28, y + 170, `${number(m.stats.projects)} public projects   ·   ${number(m.stats.stars)} ${m.stats.stars === 1 ? "star" : "stars"}   ·   ${number(m.stats.followers)} followers`, {size: 16, fill: C.gold});
    body += avatar(m, x + w - 99, y + h / 2, 1.02, false);
  }
  return body;
}

function projectCard(repo, index, x, y, w, h, mobile) {
  const accent = color(repo.language), description = repo.description || `${repo.language || "Software"} project on GitHub.`;
  let body = panel(x, y, w, h) + eyebrow(x + 24, y + 31, `MOON ${String(index + 1).padStart(2, "0")}`, 12);
  body += text(x + w - 24, y + 31, repo.pushed_at ? `PUSH · ${monthDay(repo.pushed_at)}` : "NO PUSH YET", {anchor: "end", size: 12, fill: C.dim, mono: true});
  body += text(x + 24, y + 69, short(repo.name, 29), {size: 26, weight: 700});
  wrap(description, mobile ? 47 : 48, 3).forEach((line, i) => { body += text(x + 24, y + 100 + i * 23, line, {size: 17, fill: C.muted}); });
  body += `<path d="M${x + 24} ${y + h - 49} H${x + w - 24}" stroke="${C.border}"/>`;
  body += `<circle cx="${x + 29}" cy="${y + h - 23}" r="5" fill="${accent}"/>` + text(x + 42, y + h - 17, short(repo.language || "No language yet", 22), {size: 16, fill: accent, weight: 600});
  body += starIcon(x + w - 158, y + h - 24, 12) + text(x + w - 146, y + h - 18, compact(repo.stargazers_count), {size: 15});
  body += text(x + w - 24, y + h - 18, `${compact(repo.forks_count)} forks`, {anchor: "end", size: 14, fill: C.muted});
  return body;
}

function languagePanel(m, mobile, x, y, w, h) {
  let body = panel(x, y, w, h) + eyebrow(x + 25, y + 34, "03 / PLANETS", 13);
  body += text(x + 25, y + 69, "Languages", {size: 27, weight: 700});
  body += text(x + w - 25, y + 68, `${m.langs.length} in orbit`, {anchor: "end", size: 15, fill: C.muted});
  const bw = w - 50, rows = m.langs.slice(0, 6);
  if (m.langs.length > 6) rows.push(["Other", m.langs.slice(6).reduce((sum, [, value]) => sum + value, 0)]);
  if (!rows.length) {
    body += text(x + 25, y + 125, "No public language data yet.", {size: 17, fill: C.muted});
  } else {
    rows.forEach(([lang, bytes], i) => {
      const yy = y + 111 + i * 61, width = bw * m.pct(bytes) / 100;
      body += text(x + 25, yy, short(lang, 23), {size: 18, weight: 600});
      body += text(x + w - 25, yy, `${fixed(m.pct(bytes))}%`, {size: 18, weight: 600, anchor: "end", fill: color(lang)});
      body += `<rect x="${x + 25}" y="${yy + 13}" width="${bw}" height="9" rx="4.5" fill="#232e44"/><rect x="${x + 25}" y="${yy + 13}" width="${width.toFixed(3)}" height="9" rx="4.5" fill="${color(lang)}"/>`;
    });
  }
  body += text(x + 25, y + h - 48, "Share of public language bytes", {size: 15, fill: C.muted});
  body += text(x + 25, y + h - 24, `Across ${number(m.stats.projects)} ${m.stats.projects === 1 ? "project" : "projects"} · forks excluded`, {size: 13, fill: C.dim});
  return body;
}

function activityPanel(m, mobile, x, y, w, h) {
  let body = panel(x, y, w, h) + eyebrow(x + 25, y + 34, "04 / ORBIT LOG", 13);
  body += text(x + w - 25, y + 34, "182 DAYS", {size: 12, mono: true, fill: C.muted, anchor: "end"});
  const metrics = [[m.stats.commits, "COMMITS"], [m.stats.days, "ACTIVE DAYS"], [m.stats.longest, "BEST STREAK"]];
  metrics.forEach(([value, label], i) => {
    const xx = x + 25 + i * (w - 50) / 3;
    body += text(xx, y + 87, compact(value), {size: 34, weight: 700, fill: i === 0 ? C.gold : C.text});
    body += text(xx, y + 110, label, {size: mobile ? 11 : 12, fill: C.muted, mono: true});
  });
  // Align weeks to Sunday; padding is blank, never misrepresented as zero activity.
  const offset = m.start.getUTCDay(), weeks = Math.ceil((offset + m.dates.length) / 7);
  const step = Math.min(16, (w - 78) / weeks), cell = step - 3;
  const gx = x + 48, gy = y + 163;
  const colors = ["#1d293e", "#41578a", "#617bc0", "#91ace4", "#c4d8ff"];
  const level = n => n === 0 ? 0 : n === 1 ? 1 : n <= 3 ? 2 : n <= 8 ? 3 : 4;
  [[1, "M"], [3, "W"], [5, "F"]].forEach(([row, label]) => { body += text(x + 25, gy + row * step + cell - 1, label, {size: 11, fill: C.dim, mono: true}); });
  let lastMonth = "", lastLabelX = -Infinity;
  for (let i = 0; i < m.dates.length; i++) {
    const col = Math.floor((offset + i) / 7), row = (offset + i) % 7, xx = gx + col * step, yy = gy + row * step;
    const month = m.dates[i].slice(0, 7);
    if (month !== lastMonth) {
      if (xx - lastLabelX > 33 && xx + 27 < x + w - 12) {
        const label = new Date(m.dates[i] + "T00:00:00Z").toLocaleDateString("en-US", {month: "short", timeZone: "UTC"});
        body += text(xx, gy - 13, label, {size: 12, fill: C.muted});
        lastLabelX = xx;
      }
      lastMonth = month;
    }
    body += `<rect x="${xx.toFixed(2)}" y="${yy.toFixed(2)}" width="${cell.toFixed(2)}" height="${cell.toFixed(2)}" rx="2.6" fill="${colors[level(m.counts[i])]}"><title>${m.dates[i]} · ${m.counts[i]} authored public project commits</title></rect>`;
  }
  const ly = gy + 7 * step + 24;
  body += text(gx, ly + 9, "LESS", {size: 11, mono: true, fill: C.dim});
  colors.forEach((fill, i) => { body += `<rect x="${gx + 42 + i * 16}" y="${ly - 1}" width="12" height="12" rx="2" fill="${fill}"/>`; });
  body += text(gx + 131, ly + 9, "MORE", {size: 11, mono: true, fill: C.dim});
  body += text(x + 25, y + h - 57, "Authored commits · own public projects", {size: 14, fill: C.muted});
  body += text(x + 25, y + h - 35, "Default branches · streak measured in days", {size: 13, fill: C.dim});
  body += text(x + 25, y + h - 13, `${monthDay(m.dates[0])} — ${dateLabel(m.dates.at(-1))} · UTC`, {size: 11, fill: C.dim, mono: true});
  return body;
}

function dashboard(m, mobile = false) {
  const w = mobile ? 480 : 1000, margin = mobile ? 0 : 20, inner = w - 2 * margin;
  const profileHeight = m.professional ? professionalLayout(m.professional, mobile).height : (mobile ? 268 : 194), gap = mobile ? 18 : 20, projectHeight = 217;
  const projectHeading = profileHeight + gap, projectY = projectHeading + 46;
  const rows = Math.max(1, Math.ceil(m.projects.length / (mobile ? 1 : 2)));
  const projectsBottom = projectY + rows * projectHeight + (rows - 1) * gap;
  const lowerY = projectsBottom + gap;
  const languageRows = Math.min(m.langs.length, 6) + (m.langs.length > 6 ? 1 : 0);
  const langHeight = Math.max(300, 177 + languageRows * 61), activityHeight = 398;
  const lowerHeight = Math.max(langHeight, activityHeight);
  const totalHeight = mobile ? lowerY + langHeight + gap + activityHeight : lowerY + lowerHeight;
  let body = `<rect width="${w}" height="${totalHeight}" rx="22" fill="${C.bg}"/>` + profilePanel(m, mobile, margin, 0, inner, profileHeight);
  body += eyebrow(margin + (mobile ? 4 : 4), projectHeading + 24, "02 / MOONS", 14);
  body += text(w - margin - 4, projectHeading + 24, m.repos.length > m.projects.length ? `${m.projects.length} SELECTED PROJECTS` : "PUBLIC PROJECTS", {anchor: "end", size: 12, fill: C.muted, mono: true});
  const cardWidth = mobile ? w : (inner - gap) / 2;
  m.projects.forEach((repo, i) => {
    const x = margin + (mobile ? 0 : i % 2) * (cardWidth + gap), y = projectY + Math.floor(i / (mobile ? 1 : 2)) * (projectHeight + gap);
    body += projectCard(repo, i, x, y, cardWidth, projectHeight, mobile);
  });
  if (!m.projects.length) body += panel(margin, projectY, inner, projectHeight) + text(w / 2, projectY + 110, "Your next public project starts here.", {anchor: "middle", size: 20, fill: C.muted});
  if (mobile) {
    body += languagePanel(m, true, 0, lowerY, w, langHeight);
    body += activityPanel(m, true, 0, lowerY + langHeight + gap, w, activityHeight);
  } else {
    body += languagePanel(m, false, margin, lowerY, 398, lowerHeight);
    body += activityPanel(m, false, margin + 418, lowerY, 542, lowerHeight);
  }
  const professionalDescription = m.professional ? `${m.professional.name}. ${m.professional.headline}. ${m.professional.school}. ${m.professional.study}. ${m.professional.certificates.join("; ")}. Public LinkedIn listing checked ${m.professional.checked}. ` : "";
  const description = professionalDescription + `${m.name}. ${m.stats.projects} public projects, ${m.stats.stars} stars, ${m.stats.followers} followers. ${m.stats.commits} authored commits across ${m.stats.days} active days; longest streak ${m.stats.longest} days, from ${m.dates[0]} through ${m.dates.at(-1)} UTC, in the default branches of own public non-fork projects excluding the profile repository.`;
  return svg(w, totalHeight, `${m.name} · public GitHub profile`, description, body);
}

function readme(m) {
  const base = `https://github.com/${encodeURIComponent(m.data.user)}`;
  const cell = value => esc(clean(value)).replace(/\|/g, "&#124;").replace(/`/g, "&#96;");
  const link = repo => `<a href="${base}/${encodeURIComponent(repo.name)}"><strong>${cell(repo.name)}</strong></a>`;
  const projectLinks = m.projects.map(link).join(" &nbsp; · &nbsp; ");
  const langAlt = m.langs.map(([lang, bytes]) => `${lang} ${fixed(m.pct(bytes))}%`).join(", ");
  const heroAlt = `${m.name}'s developer universe. Avatar as the sun; languages as planets; selected public projects as moons. ${langAlt}.`;
  const professionalAlt = m.professional ? `${m.professional.name}, ${m.professional.headline}. ${m.professional.school}. ${m.professional.study}. ${m.professional.certificates.join("; ")}. ` : "";
  const dashAlt = professionalAlt + `${m.name}: ${m.stats.projects} public projects, ${m.stats.stars} ${m.stats.stars === 1 ? "star" : "stars"}, ${m.stats.followers} followers. ${m.stats.commits} authored public-project commits, ${m.stats.days} active days, and a ${m.stats.longest}-day longest streak within the last 182 UTC days.`;
  const projectRows = m.projects.map(repo => `| ${link(repo)} | ${cell(repo.language || "—")} | ${number(repo.stargazers_count)} | ${repo.pushed_at ? repo.pushed_at.slice(0, 10) : "—"} |`).join("\n");
  const languageRows = m.langs.map(([lang, bytes]) => `| ${cell(lang)} | ${fixed(m.pct(bytes))}% |`).join("\n");
  const professionalText = m.professional ? `**Professional profile:** ${esc(m.professional.headline)}.\n\n**Education:** ${esc([m.professional.school, m.professional.study].filter(Boolean).join(" · "))}.\n\n${m.professional.certificates.length ? `**Certifications:** ${m.professional.certificates.map(esc).join("; ")}.\n\n` : ""}Source: <a href="${esc(m.professional.url)}">my LinkedIn profile</a>, public listing checked **${m.professional.checked}**. Public search listings can lag LinkedIn edits. This source date is separate from the GitHub refresh.\n\n` : "";
  return `<div align="center">

<picture>
  <source media="(prefers-reduced-motion: reduce) and (max-width: 600px)" srcset="assets/solar-system-mobile-static.svg">
  <source media="(prefers-reduced-motion: reduce)" srcset="assets/solar-system-static.svg">
  <source media="(max-width: 600px)" srcset="assets/solar-system-mobile.svg">
  <img width="100%" src="assets/solar-system.svg" alt="${esc(heroAlt)}">
</picture>

<p><em>My languages are the planets. My projects are their moons.</em></p>

<picture>
  <source media="(max-width: 600px)" srcset="assets/planets-mobile.svg">
  <img width="100%" src="assets/planets.svg" alt="${esc(dashAlt)}">
</picture>

<p>${projectLinks || `<a href="${base}?tab=repositories">Explore my public repositories</a>`}</p>

<a href="${base}?tab=repositories">All repositories ↗</a>
&nbsp; · &nbsp;
${m.professional ? `<a href="${esc(m.professional.url)}">LinkedIn ↗</a>\n&nbsp; · &nbsp;\n` : ""}<a href="assets/solar-system-static.svg">Still view</a>

</div>

<details>
<summary>Read the data behind the orbit</summary>

${professionalText}**GitHub snapshot:** ${esc(m.stamp)}. Refreshed automatically every six hours.

**${number(m.stats.projects)} public projects · ${number(m.stats.stars)} ${m.stats.stars === 1 ? "star" : "stars"} · ${number(m.stats.followers)} followers.**

${m.projects.length ? `| Project | Primary language | Stars | Latest push (UTC) |\n| --- | --- | ---: | --- |\n${projectRows}` : "No eligible public projects yet."}

${m.langs.length ? `| Language | Share of code bytes |\n| --- | ---: |\n${languageRows}` : "No public language data yet."}

**Orbit log:** ${number(m.stats.commits)} authored commits across ${number(m.stats.days)} active days; longest consecutive streak: ${number(m.stats.longest)} days.

Activity covers **${m.dates[0]} through ${m.dates.at(-1)} UTC**, on the default branches of my own public, non-fork projects. This profile repository is excluded. It is a subset of my GitHub contributions.

The sun is my GitHub avatar. Planets use real language-byte shares; up to four languages appear in the animated scene. Moons represent selected projects with the matching primary language, and comets represent the latest repository pushes. The background stars are decoration; repository star counts come from GitHub.

[Public data snapshot](assets/profile-data.json) · [Refresh workflow](.github/workflows/profile-sync.yml) · [Collector](scripts/update_profile.py) · [Renderer](scripts/render_profile.js)

</details>`;
}

function renderProfile(data) {
  const m = model(data);
  const assets = {
    "solar-system.svg": hero(m),
    "solar-system-mobile.svg": hero(m, true),
    "solar-system-static.svg": hero(m, false, true),
    "solar-system-mobile-static.svg": hero(m, true, true),
    "planets.svg": dashboard(m),
    "planets-mobile.svg": dashboard(m, true),
  };
  return {assets, readme: readme(m), stats: m.stats, hero: assets["solar-system.svg"], dash: assets["planets.svg"]};
}

function updateReadme(existing, generated) {
  const start = "<!-- PROFILE:START -->", end = "<!-- PROFILE:END -->";
  const a = existing.indexOf(start), b = existing.indexOf(end);
  if (a < 0 || b < a || existing.indexOf(start, a + start.length) >= 0 || existing.indexOf(end, b + end.length) >= 0) {
    throw new Error("README must contain one ordered PROFILE:START / PROFILE:END marker pair");
  }
  return existing.slice(0, a + start.length) + "\n\n" + generated + "\n\n" + existing.slice(b);
}

if (require.main === module) {
  const data = JSON.parse(fs.readFileSync(0, "utf8"));
  const result = renderProfile(data);
  const root = path.join(__dirname, ".."), assets = path.join(root, "assets");
  const readmePath = path.join(root, "README.md");
  // Validate the README markers before changing any output.
  const updated = updateReadme(fs.readFileSync(readmePath, "utf8"), result.readme);
  fs.mkdirSync(assets, {recursive: true});
  for (const [name, content] of Object.entries(result.assets)) fs.writeFileSync(path.join(assets, name), content + "\n");
  fs.writeFileSync(readmePath, updated);
  process.stdout.write(JSON.stringify(result.stats) + "\n");
}
module.exports = {renderProfile, updateReadme};

