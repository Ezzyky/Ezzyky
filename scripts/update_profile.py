#!/usr/bin/env python3
"""Refresh live GitHub data embedded in the profile README."""
import json
import os
import re
import urllib.request
from collections import Counter
from datetime import datetime, timezone
from html import escape

USERNAME = "Ezzyky"
README = "README.md"
START = "<!-- PROFILE-LIVE:START -->"
END = "<!-- PROFILE-LIVE:END -->"
API = "https://api.github.com"

def api_get(path):
    headers = {
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "Ezzyky-profile-readme-sync",
    }
    token = os.environ.get("GITHUB_TOKEN")
    if token:
        headers["Authorization"] = f"Bearer {token}"
    request = urllib.request.Request(API + path, headers=headers)
    with urllib.request.urlopen(request, timeout=25) as response:
        return json.load(response)

def safe_cell(value):
    return str(value or "").replace("|", "\\|").replace("\r", " ").replace("\n", " ").strip()

def event_label(event):
    kind = event.get("type", "").replace("Event", "")
    labels = {
        "Push": "Pushed code to",
        "Create": "Created something in",
        "PullRequest": "Worked on a pull request in",
        "Issues": "Updated an issue in",
        "IssueComment": "Commented in",
        "Watch": "Starred",
        "Fork": "Forked",
        "Release": "Published a release in",
        "Public": "Made public",
    }
    return labels.get(kind, kind or "Activity in")

def build_live_section():
    profile = api_get(f"/users/{USERNAME}")
    repos = []
    for page in range(1, 11):
        batch = api_get(f"/users/{USERNAME}/repos?per_page=100&sort=updated&page={page}")
        repos.extend(batch)
        if len(batch) < 100:
            break
    events = api_get(f"/users/{USERNAME}/events/public?per_page=30")
    own_repos = [r for r in repos if not r.get("fork") and r.get("name") != USERNAME]
    stars = sum(r.get("stargazers_count", 0) for r in repos)
    forks = sum(r.get("forks_count", 0) for r in repos)
    language_counts = Counter(r.get("language") for r in repos if r.get("language"))
    total_language_repos = sum(language_counts.values())

    lines = [
        '<div align="center">',
        '',
        f'![Public repositories](https://img.shields.io/badge/Public%20repos-{profile.get("public_repos", 0)}-2563eb?style=for-the-badge&logo=github)',
        f'![Followers](https://img.shields.io/badge/Followers-{profile.get("followers", 0)}-7c3aed?style=for-the-badge&logo=github)',
        f'![Stars](https://img.shields.io/badge/Stars%20received-{stars}-eab308?style=for-the-badge&logo=github)',
        f'![Forks](https://img.shields.io/badge/Forks-{forks}-0f766e?style=for-the-badge&logo=github)',
        '',
        '</div>',
        '',
        '| Live profile metric | Current value |',
        '|:--|--:|',
        f'| Public repositories | {profile.get("public_repos", 0)} |',
        f'| Followers | {profile.get("followers", 0)} |',
        f'| Following | {profile.get("following", 0)} |',
        f'| Stars across public repositories | {stars} |',
        f'| Forks across public repositories | {forks} |',
        '',
        '### Languages across public repositories',
        '',
    ]
    if language_counts:
        for language, count in language_counts.most_common(8):
            pct = count / total_language_repos * 100
            blocks = max(1, round(pct / 5))
            bar = "█" * blocks + "░" * (20 - blocks)
            lines.append(f'- **{escape(language)}** — {count} repos ({pct:.1f}%) <code>{bar}</code>')
    else:
        lines.append('_No public language data available yet._')

    lines.extend(['', '### Recently updated projects', ''])
    projects = sorted(own_repos, key=lambda r: r.get("pushed_at") or "", reverse=True)[:5]
    if projects:
        lines.extend(['| Repository | Main language | Stars | Last push |', '|:--|:--|--:|:--|'])
        for repo in projects:
            name = safe_cell(repo.get("name"))
            url = repo.get("html_url", f"https://github.com/{USERNAME}/{name}")
            language = safe_cell(repo.get("language")) or "—"
            pushed = (repo.get("pushed_at") or "")[:10] or "—"
            lines.append(f'| [{name}]({url}) | {language} | {repo.get("stargazers_count", 0)} | {pushed} |')
    else:
        lines.append('_No public projects found yet._')

    lines.extend(['', '### Recent public activity', ''])
    shown = 0
    for event in events:
        repo_name = safe_cell((event.get("repo") or {}).get("name", ""))
        if not repo_name:
            continue
        created = (event.get("created_at") or "")[:10]
        lines.append(f'- {event_label(event)} **[{repo_name}](https://github.com/{repo_name})** · {created}')
        shown += 1
        if shown == 6:
            break
    if not shown:
        lines.append('_No recent public activity returned by GitHub._')

    refreshed = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    lines.extend(['', f'<sub>Live data fetched from the GitHub public API · Last refreshed: {refreshed} · Auto-refreshes every 6 hours.</sub>'])
    return "\n".join(lines)

def main():
    with open(README, "r", encoding="utf-8") as file:
        readme = file.read()
    if START not in readme or END not in readme:
        raise SystemExit("README is missing the live profile markers.")
    updated = re.sub(
        re.escape(START) + r".*?" + re.escape(END),
        lambda _: START + "\n" + build_live_section() + "\n" + END,
        readme,
        flags=re.S,
    )
    with open(README, "w", encoding="utf-8", newline="\n") as file:
        file.write(updated)

if __name__ == "__main__":
    main()
