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
    labels = {
        "PushEvent": "Pushed code",
        "CreateEvent": "Created something",
        "PullRequestEvent": "Worked on a pull request",
        "IssuesEvent": "Updated an issue",
        "IssueCommentEvent": "Commented",
        "WatchEvent": "Starred",
        "ForkEvent": "Forked",
        "ReleaseEvent": "Published a release",
        "PublicEvent": "Made public",
    }
    return labels.get(event.get("type"), "Activity")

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
    language_counts = Counter(r.get("language") for r in repos if r.get("language"))
    total = sum(language_counts.values())

    lines = [
        '<div align="center">',
        f'![Repositories](https://img.shields.io/badge/Repositories-{profile.get("public_repos", 0)}-2563eb?style=for-the-badge&logo=github)',
        f'![Followers](https://img.shields.io/badge/Followers-{profile.get("followers", 0)}-7c3aed?style=for-the-badge&logo=github)',
        f'![Stars](https://img.shields.io/badge/Stars-{stars}-eab308?style=for-the-badge&logo=github)',
        '</div>',
        '',
        '### Languages',
        '',
    ]
    if language_counts and total:
        for language, count in language_counts.most_common(6):
            pct = count / total * 100
            blocks = max(1, round(pct / 5))
            bar = "█" * blocks + "░" * (20 - blocks)
            lines.append(f'- **{escape(language)}** · {pct:.0f}% <code>{bar}</code>')
    else:
        lines.append('_No public language data available yet._')

    lines.extend(['', '### Latest projects', ''])
    projects = sorted(own_repos, key=lambda r: r.get("pushed_at") or "", reverse=True)[:4]
    if projects:
        for repo in projects:
            name = safe_cell(repo.get("name"))
            url = repo.get("html_url", f"https://github.com/{USERNAME}/{name}")
            description = safe_cell(repo.get("description")) or "No description added yet."
            language = safe_cell(repo.get("language")) or "Other"
            lines.append(f'- **[{name}]({url})** — {description} <sub>· {language} · ★ {repo.get("stargazers_count", 0)}</sub>')
    else:
        lines.append('_No public projects found yet._')

    lines.extend(['', '### Recent activity', ''])
    seen = set()
    shown = 0
    for event in events:
        repo_name = safe_cell((event.get("repo") or {}).get("name", ""))
        if not repo_name:
            continue
        key = (event.get("type"), repo_name)
        if key in seen:
            continue
        seen.add(key)
        created = (event.get("created_at") or "")[:10]
        lines.append(f'- {event_label(event)} in **[{repo_name}](https://github.com/{repo_name})** · {created}')
        shown += 1
        if shown >= 4:
            break
    if not shown:
        lines.append('_No recent public activity returned by GitHub._')

    refreshed = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    lines.extend(['', f'<sub>Synced from GitHub API · Updated {refreshed} · Automatic refresh every 6 hours.</sub>'])
    return "\\n".join(lines)

def main():
    with open(README, "r", encoding="utf-8") as file:
        readme = file.read()
    if START not in readme or END not in readme:
        raise SystemExit("README is missing the live profile markers.")
    updated = re.sub(
        re.escape(START) + r".*?" + re.escape(END),
        lambda _: START + "\\n" + build_live_section() + "\\n" + END,
        readme,
        flags=re.S,
    )
    with open(README, "w", encoding="utf-8", newline="\\n") as file:
        file.write(updated)

if __name__ == "__main__":
    main()
