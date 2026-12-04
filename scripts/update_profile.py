#!/usr/bin/env python3
"""Refresh the profile's solar-system artwork and language bars from GitHub."""
import json
import os
import urllib.parse
import urllib.request
from collections import Counter
from datetime import datetime, timezone
from html import escape

USER = "Ezzyky"
API = "https://api.github.com"
COLORS = {
    "Python": "#4fb3e8", "PHP": "#7c8cff", "CSS": "#c58be8",
    "JavaScript": "#f1e05a", "TypeScript": "#3178c6", "C": "#9aa3d8",
    "C++": "#f34b7d", "HTML": "#e87955", "Java": "#e6a23c",
    "Jupyter Notebook": "#da5b0b", "Shell": "#89e051",
}

def get(path):
    headers = {"Accept": "application/vnd.github+json", "User-Agent": "Ezzyky-profile-sync"}
    token = os.getenv("GITHUB_TOKEN")
    if token:
        headers["Authorization"] = "Bearer " + token
    req = urllib.request.Request(API + path, headers=headers)
    with urllib.request.urlopen(req, timeout=25) as response:
        return json.load(response)

def safe(value):
    escaped = escape(str(value or ""), quote=True)
    return escaped.encode("ascii", "xmlcharrefreplace").decode("ascii")

def make_solar(profile, repos, languages):
    total = sum(languages.values()) or 1
    langs = sorted(languages.items(), key=lambda x: x[1], reverse=True)[:4]
    projects = sorted(
        [r for r in repos if not r.get("fork") and r["name"] != USER],
        key=lambda r: r.get("pushed_at") or "", reverse=True
    )[:4]
    raw_name = str(profile.get("name") or USER).strip() or USER
    name = safe(raw_name)
    initials = safe("".join(part[0] for part in raw_name.split()[:2]).upper() or USER[:2].upper())
    raw_bio = " ".join(str(profile.get("bio") or "").split())
    bio = safe((raw_bio or "Applied Informatics - Building things one commit at a time")[:86])
    stars = sum(r.get("stargazers_count", 0) for r in repos)
    out = [
        '<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="540" viewBox="0 0 1000 540" role="img" aria-labelledby="title desc">',
        '<title id="title">Ezzyky - live developer solar system</title>',
        '<desc id="desc">The sun represents Abdellah, orbiting planets represent programming languages, and moons represent active repositories.</desc>',
        '<defs><radialGradient id="space"><stop stop-color="#111735"/><stop offset="1" stop-color="#050711"/></radialGradient>',
        '<filter id="glow"><feGaussianBlur stdDeviation="13" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>',
        '</defs>',
        '<rect width="1000" height="540" rx="22" fill="url(#space)"/>'
    ]
    for i in range(120):
        x, y = (i * 137 + 31) % 990 + 5, (i * 83 + 17) % 530 + 5
        opacity = [.25, .42, .7][i % 3]
        glyph = [".", "*", "+"][i % 3]
        out.append(f'<text x="{x}" y="{y}" fill="#dce5ff" opacity="{opacity}" font-family="monospace" font-size="12">{glyph}<animate attributeName="opacity" values=".18;.85;.18" dur="{3 + i % 5}s" repeatCount="indefinite"/></text>')
    out += [
        '<text x="36" y="48" fill="#8b93c9" font-family="monospace" font-size="13" letter-spacing="3">SOLAR SYSTEM - @EZZYKY</text>',
        f'<text x="36" y="91" fill="#f3f5ff" font-family="Arial,sans-serif" font-size="29" font-weight="700">{name}</text>',
        f'<text x="36" y="119" fill="#aeb8d8" font-family="Arial,sans-serif" font-size="14">{bio}</text>',
        f'<text x="36" y="148" fill="#8b93c9" font-family="monospace" font-size="12">{profile.get("followers",0)} followers  |  {profile.get("public_repos",0)} repositories  |  {stars} stars</text>',
    ]
    ascii_orbits = [
        "                         .        *        .",
        "        .-------------------------------------------------------.",
        "     .-'                                                       '-.",
        "   .'        .---------------------------------------.            '.",
        "  /          /                                         \\              \\",
        " |          |       .---------------------.           |               |",
        " |     .----|------/                       \\----------|-----.         |",
        " |    /     |     |                         |         |     \\        |",
        " |     '----|------\\                       /----------|-----'         |",
        " |          |       '---------------------'           |               |",
        "  \\          \\                                         /              /",
        "   '.         '---------------------------------------'            .'",
        "     '-.                                                       .-'",
        "        '-------------------------------------------------------'",
        "      *               .              o             .",
    ]
    for row, y in zip(ascii_orbits, range(184, 394, 15)):
        out.append(
            f'<text x="500" y="{y}" text-anchor="middle" xml:space="preserve" fill="#6f7bd9" fill-opacity=".72" font-family="monospace" font-size="14">{safe(row)}</text>'
        )
    out += [
        f'<text x="500" y="278" text-anchor="middle" fill="#ffc83d" font-family="monospace" font-size="34" font-weight="700" filter="url(#glow)">@<animate attributeName="opacity" values=".72;1;.72" dur="4s" repeatCount="indefinite"/></text>',
        f'<text x="500" y="300" text-anchor="middle" fill="#fff4bd" font-family="monospace" font-size="11">{initials}</text>',
        '<text x="500" y="328" text-anchor="middle" fill="#ffd98b" font-family="monospace" font-size="11" letter-spacing="2">THE SUN</text>',
    ]
    orbit_tracks = [(115, 53), (205, 91), (300, 132), (365, 160)]
    for i, (lang, amount) in enumerate(langs):
        rx, ry = orbit_tracks[i]
        pct = amount / total * 100
        color = COLORS.get(lang, "#9aa3d8")
        start_x = 500 + rx
        duration = 22 + i * 12
        out.append(
            f'<g transform="translate({start_x} 270)"><g><animateMotion path="M 0 0 A {rx} {ry} 0 1 1 {-2 * rx} 0 A {rx} {ry} 0 1 1 0 0" dur="{duration}s" repeatCount="indefinite"/>'
            f'<text x="0" y="7" text-anchor="middle" fill="{color}" font-family="monospace" font-size="20" font-weight="700">o</text>'
            f'<text x="0" y="25" text-anchor="middle" fill="#e4e9ff" font-family="monospace" font-size="12">{safe(lang)}</text>'
            f'<text x="0" y="39" text-anchor="middle" fill="#9da9ce" font-family="monospace" font-size="10">{pct:.1f}%</text></g></g>'
        )
    # Project moons on the outer orbit: short labels stay readable and do not overlap the sun.
    moon_points = [(160, 245), (830, 245), (250, 420), (750, 420)]
    for i, repo in enumerate(projects):
        x, y = moon_points[i]
        title = safe(repo["name"][:19])
        direction = -1 if x > 500 else 1
        out.append(f'<text x="{x}" y="{y}" text-anchor="middle" fill="#cbd5ff" font-family="monospace" font-size="13">o</text>')
        out.append(f'<text x="{x + direction * 12}" y="{y-12}" text-anchor="{"end" if x>500 else "start"}" fill="#cbd5f5" font-family="monospace" font-size="11">-- {title}</text>')
    out += [
        '<text x="36" y="504" fill="#6c74a8" font-family="monospace" font-size="11">PLANETS = LANGUAGES  |  MOONS = PROJECTS  |  COMETS = RECENT PUSHES</text>',
        f'<text x="964" y="504" text-anchor="end" fill="#6c74a8" font-family="monospace" font-size="10">SYNCED {datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")}</text>',
        '</svg>'
    ]
    return "\n".join(out)

def make_planets(languages):
    total = sum(languages.values()) or 1
    rows = sorted(languages.items(), key=lambda x: x[1], reverse=True)[:4]
    out = ['<svg xmlns="http://www.w3.org/2000/svg" width="900" height="220" viewBox="0 0 900 220" font-family="ui-monospace,SFMono-Regular,Menlo,monospace">',
           '<rect width="900" height="220" rx="16" fill="#0b0e26"/>',
           '<text x="30" y="34" font-size="11" letter-spacing="3" fill="#8b93c9">PLANETS - LANGUAGE DISTRIBUTION</text>']
    if not rows:
        out += [
            '<text x="450" y="112" text-anchor="middle" font-size="14" fill="#aeb8d8">No public language data available yet</text>',
        ]
        out.append("</svg>")
        return "\n".join(out)
    for i, (lang, amount) in enumerate(rows):
        pct = amount / total * 100
        y = 72 + i * 38
        width = 640 * pct / 100
        color = COLORS.get(lang, "#9aa3d8")
        out += [f'<text x="30" y="{y+5}" font-size="13" fill="#e6e9ff">{safe(lang)}</text>',
                f'<rect x="150" y="{y-9}" width="620" height="13" rx="7" fill="#1a1f4a"/>',
                f'<rect x="150" y="{y-9}" width="{width:.1f}" height="13" rx="7" fill="{color}"><animate attributeName="width" from="0" to="{width:.1f}" dur="1.4s" fill="freeze"/></rect>',
                f'<text x="865" y="{y+5}" text-anchor="end" font-size="12" fill="#aeb8d8">{pct:.1f}%</text>']
    out.append('</svg>')
    return "\n".join(out)

def main():
    profile = get(f"/users/{USER}")
    repos = []
    for page in range(1, 6):
        batch = get(f"/users/{USER}/repos?per_page=100&sort=updated&page={page}")
        repos.extend(batch)
        if len(batch) < 100:
            break
    owned = [r for r in repos if not r.get("fork") and r["name"] != USER]
    languages = Counter()
    for repo in owned[:40]:
        owner = urllib.parse.quote(USER, safe="")
        name = urllib.parse.quote(repo["name"], safe="")
        try:
            languages.update(get(f"/repos/{owner}/{name}/languages"))
        except Exception as error:
            print(f"Language data skipped for {repo['name']}: {error}")
    os.makedirs("assets", exist_ok=True)
    with open("assets/solar-system.svg", "w", encoding="utf-8", newline="\n") as f:
        f.write(make_solar(profile, repos, languages))
    with open("assets/planets.svg", "w", encoding="utf-8", newline="\n") as f:
        f.write(make_planets(languages))
    print(f"Updated solar system and language chart from {len(owned)} public repositories.")

if __name__ == "__main__":
    main()
