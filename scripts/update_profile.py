#!/usr/bin/env python3
"""Generate a live, data-driven SVG dashboard for the GitHub profile."""
import json
import os
import urllib.parse
import urllib.request
from collections import Counter
from datetime import datetime, timezone
from html import escape

USERNAME = "Ezzyky"
README = "README.md"
SVG_PATH = "assets/solar-system.svg"
API = "https://api.github.com"

COLORS = {
    "Python": "#3776ab", "PHP": "#777bb4", "JavaScript": "#f1e05a",
    "TypeScript": "#3178c6", "C": "#555555", "C++": "#f34b7d",
    "HTML": "#e34c26", "CSS": "#663399", "Java": "#b07219",
    "Jupyter Notebook": "#da5b0b", "Shell": "#89e051",
}

def api_get(path):
    headers = {
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "Ezzyky-live-profile",
    }
    token = os.environ.get("GITHUB_TOKEN")
    if token:
        headers["Authorization"] = f"Bearer {token}"
    request = urllib.request.Request(API + path, headers=headers)
    with urllib.request.urlopen(request, timeout=25) as response:
        return json.load(response)

def esc(value):
    return escape(str(value or ""), quote=True)

def short(value, limit):
    value = " ".join(str(value or "").split())
    return value if len(value) <= limit else value[:limit - 1].rstrip() + "…"

def text(x, y, value, size=14, color="#e8edff", weight=400, extra=""):
    return f'<text x="{x}" y="{y}" fill="{color}" font-size="{size}" font-weight="{weight}" {extra}>{esc(value)}</text>'

def rounded(x, y, w, h, fill="#0b1022", stroke="#1c2948", radius=18):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{radius}" fill="{fill}" stroke="{stroke}"/>'

def build_svg(profile, repos, language_bytes, events):
    own = [r for r in repos if not r.get("fork") and r.get("name") != USERNAME]
    own.sort(key=lambda r: r.get("pushed_at") or "", reverse=True)
    projects = own[:4]
    total_bytes = sum(language_bytes.values())
    languages = sorted(language_bytes.items(), key=lambda item: item[1], reverse=True)[:5]
    total_stars = sum(r.get("stargazers_count", 0) for r in repos)
    avatar = esc(profile.get("avatar_url", ""))
    display_name = esc(profile.get("name") or USERNAME)
    bio = short(profile.get("bio") or "Applied Informatics student · learning by building", 92)

    parts = [
        '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1000" height="1160" viewBox="0 0 1000 1160" role="img" aria-labelledby="title desc">',
        '<title id="title">Ezzyky live developer solar system</title>',
        '<desc id="desc">A live GitHub dashboard. The sun is the developer, planets represent programming languages, and moons represent repositories.</desc>',
        '<defs>',
        '<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#080d1d"/><stop offset="1" stop-color="#111a32"/></linearGradient>',
        '<radialGradient id="sun"><stop stop-color="#fff8d5"/><stop offset=".55" stop-color="#ffd166"/><stop offset="1" stop-color="#f59e0b"/></radialGradient>',
        '<filter id="glow"><feGaussianBlur stdDeviation="15" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>',
        '<clipPath id="avatarClip"><circle cx="875" cy="105" r="48"/></clipPath>',
        '</defs>',
        '<rect width="1000" height="1160" rx="28" fill="url(#bg)"/>',
    ]
    # Stars
    for i in range(75):
        x = (i * 137 + 31) % 980 + 10
        y = (i * 83 + 17) % 1130 + 10
        r = [0.8, 1.1, 1.5][i % 3]
        op = [0.25, 0.42, 0.65][i % 3]
        parts.append(f'<circle cx="{x}" cy="{y}" r="{r}" fill="#dce6ff" opacity="{op}"/>')

    # Header
    parts += [
        rounded(24, 24, 952, 168, "#090e20", "#202b49"),
        text(54, 62, "THE SUN  /  DEVELOPER PROFILE", 12, "#f5cf76", 700, 'letter-spacing="3"'),
        text(54, 108, display_name, 34, "#f4f6ff", 800),
        text(54, 140, bio, 15, "#b8c4df"),
        text(54, 170, f'{profile.get("followers", 0)} followers   ·   {profile.get("public_repos", 0)} repositories   ·   ★ {total_stars} stars', 13, "#98a8ca", 500, 'letter-spacing=".4"'),
        f'<circle cx="875" cy="105" r="55" fill="#f6cf72" opacity=".22" filter="url(#glow)"/>',
        f'<circle cx="875" cy="105" r="52" fill="none" stroke="#f6cf72" stroke-width="4"/>',
        f'<image x="827" y="57" width="96" height="96" xlink:href="{avatar}" clip-path="url(#avatarClip)"/>',
    ]

    # Solar system
    parts += [
        rounded(24, 214, 952, 430, "#070b18", "#202b49"),
        text(54, 252, "SOLAR SYSTEM  ·  LIVE REPOSITORY ORBITS", 13, "#d5def7", 700, 'letter-spacing="2"'),
        '<g fill="none" stroke="#687ba8" stroke-opacity=".34" stroke-dasharray="4 7">',
        '<ellipse cx="485" cy="442" rx="125" ry="52"/>',
        '<ellipse cx="485" cy="442" rx="205" ry="91"/>',
        '<ellipse cx="485" cy="442" rx="295" ry="132"/>',
        '<ellipse cx="485" cy="442" rx="395" ry="170"/>',
        '</g>',
        '<circle cx="485" cy="442" r="62" fill="#fbbf24" opacity=".17" filter="url(#glow)"/>',
        '<circle cx="485" cy="442" r="40" fill="url(#sun)" filter="url(#glow)"/>',
        text(485, 500, "YOU", 11, "#ffdc8b", 700, 'text-anchor="middle" letter-spacing="2"'),
    ]

    planet_positions = [(610, 442), (690, 442), (780, 442), (875, 442), (485, 610)]
    planet_sizes = [12, 15, 18, 21, 11]
    for idx, (lang, byte_count) in enumerate(languages):
        x, y = planet_positions[idx]
        pct = byte_count / total_bytes * 100 if total_bytes else 0
        color = COLORS.get(lang, "#8b9bbd")
        parts.append(f'<circle cx="{x}" cy="{y}" r="{planet_sizes[idx]}" fill="{color}" stroke="#ffffff" stroke-opacity=".45" stroke-width="1.5"/>')
        if idx == 1:
            parts.append(f'<ellipse cx="{x}" cy="{y}" rx="25" ry="8" fill="none" stroke="#c7d2fe" stroke-opacity=".65" transform="rotate(-18 {x} {y})"/>')
        parts.append(text(x, y + 34, lang, 12, "#e5ebff", 700, 'text-anchor="middle"'))
        parts.append(text(x, y + 50, f"{pct:.0f}%", 11, "#9eafd2", 500, 'text-anchor="middle"'))

    parts.append(text(54, 615, "PLANETS = LANGUAGES   ·   MOONS = PROJECTS", 11, "#7f91b8", 600, 'letter-spacing="1.5"'))

    # Project moon cards
    parts += [
        rounded(24, 666, 952, 230, "#090e20", "#202b49"),
        text(54, 706, "MOONS  /  PUBLIC PROJECTS", 13, "#f5cf76", 700, 'letter-spacing="2"'),
    ]
    if projects:
        for i, repo in enumerate(projects):
            col, row = i % 2, i // 2
            x, y = 48 + col * 462, 728 + row * 78
            parts.append(rounded(x, y, 438, 66, "#101a32", "#253454", 12))
            parts.append(f'<circle cx="{x+25}" cy="{y+25}" r="8" fill="{["#60a5fa","#c084fc","#34d399","#f59e0b"][i]}"/>')
            parts.append(text(x+46, y+25, short(repo.get("name"), 30), 15, "#f1f5ff", 700))
            parts.append(text(x+46, y+47, short(repo.get("description") or "No description yet", 45), 11, "#9eafd2"))
            parts.append(text(x+410, y+26, f'★ {repo.get("stargazers_count", 0)}', 11, "#f5cf76", 600, 'text-anchor="end"'))
            if repo.get("language"):
                parts.append(text(x+410, y+47, short(repo.get("language"), 12), 10, "#8da2ca", 500, 'text-anchor="end"'))
    else:
        parts.append(text(54, 760, "No public repositories found yet.", 14, "#9eafd2"))

    # Language bars based on actual bytes from GitHub languages API
    parts += [
        rounded(24, 918, 952, 150, "#090e20", "#202b49"),
        text(54, 956, "LANGUAGE COMPOSITION  /  CODE BYTES", 13, "#f5cf76", 700, 'letter-spacing="2"'),
    ]
    if languages and total_bytes:
        for i, (lang, count) in enumerate(languages[:4]):
            y = 986 + i * 19
            pct = count / total_bytes * 100
            color = COLORS.get(lang, "#8b9bbd")
            parts.append(text(54, y+10, lang, 11, "#dce5ff", 600))
            parts.append(f'<rect x="220" y="{y}" width="620" height="9" rx="5" fill="#222b40"/>')
            parts.append(f'<rect x="220" y="{y}" width="{620*pct/100:.1f}" height="9" rx="5" fill="{color}"/>')
            parts.append(text(920, y+10, f"{pct:.1f}%", 11, "#aebcda", 600, 'text-anchor="end"'))
    else:
        parts.append(text(54, 1005, "No language data available yet.", 12, "#9eafd2"))

    # Activity footer
    parts += [
        text(54, 1105, "RECENT SIGNALS", 11, "#f5cf76", 700, 'letter-spacing="2"'),
    ]
    recent = []
    for event in events:
        repo_name = (event.get("repo") or {}).get("name", "")
        if repo_name and repo_name not in recent:
            recent.append(repo_name)
        if len(recent) == 3:
            break
    activity = "  ·  ".join(recent) if recent else "Waiting for the next public signal"
    parts.append(text(220, 1105, short(activity, 88), 11, "#9eafd2"))
    refreshed = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    parts.append(text(946, 1138, f"SYNCED {refreshed}  ·  AUTO REFRESH 6H", 9, "#687ba8", 500, 'text-anchor="end" letter-spacing="1"'))
    parts.append("</svg>")
    return "\n".join(parts)

def main():
    profile = api_get(f"/users/{USERNAME}")
    repos = []
    for page in range(1, 11):
        batch = api_get(f"/users/{USERNAME}/repos?per_page=100&sort=updated&page={page}")
        repos.extend(batch)
        if len(batch) < 100:
            break
    own = [r for r in repos if not r.get("fork") and r.get("name") != USERNAME]
    language_bytes = Counter()
    for repo in own[:30]:
        name = urllib.parse.quote(repo["name"], safe="")
        owner = urllib.parse.quote(USERNAME, safe="")
        try:
            language_bytes.update(api_get(f"/repos/{owner}/{name}/languages"))
        except Exception as error:
            print(f"Skipping language stats for {repo['name']}: {error}")
    try:
        events = api_get(f"/users/{USERNAME}/events/public?per_page=30")
    except Exception:
        events = []
    svg = build_svg(profile, repos, language_bytes, events)
    os.makedirs(os.path.dirname(SVG_PATH), exist_ok=True)
    with open(SVG_PATH, "w", encoding="utf-8", newline="\n") as file:
        file.write(svg)
    print(f"Updated {SVG_PATH} with {len(own)} repositories and {len(language_bytes)} languages.")

if __name__ == "__main__":
    main()
