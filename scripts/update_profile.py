#!/usr/bin/env python3
"""Fetch real public GitHub data and refresh the animated profile SVGs.

Uses only the Python standard library and Node.js (available on GitHub's
Ubuntu runner). The workflow's automatic GITHUB_TOKEN is optional locally.
A failed API request aborts the refresh instead of publishing false zeros.
"""
import base64
import json
import os
import re
import subprocess
import urllib.parse
import urllib.request
from collections import Counter
from datetime import datetime, timedelta, timezone
from pathlib import Path

USER = os.environ.get("PROFILE_USERNAME", "Ezzyky")
ROOT = Path(__file__).resolve().parents[1]
API = "https://api.github.com"
TOKEN = os.environ.get("GITHUB_TOKEN", "")


def get(path, **query):
    url = API + path
    if query:
        url += "?" + urllib.parse.urlencode(query)
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "Ezzyky-solar-profile",
        "X-GitHub-Api-Version": "2022-11-28",
    }
    if TOKEN:
        headers["Authorization"] = "Bearer " + TOKEN
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=30) as response:
        return json.load(response)


def pages(path, **query):
    """Exhaust every page; never report an arbitrary partial count."""
    page = 1
    while True:
        batch = get(path, per_page=100, page=page, **query)
        if not isinstance(batch, list):
            raise RuntimeError("Unexpected GitHub pagination response")
        yield from batch
        if len(batch) < 100:
            return
        page += 1


def avatar_data(profile):
    """Embed a public raster avatar, since external SVG images may be blocked."""
    try:
        url = urllib.parse.urlparse(profile.get("avatar_url", ""))
        if url.scheme != "https" or url.hostname != "avatars.githubusercontent.com":
            raise ValueError("Unexpected public avatar URL")
        args = dict(urllib.parse.parse_qsl(url.query))
        args["s"] = "128"
        url = url._replace(query=urllib.parse.urlencode(args)).geturl()
        # Do not send the GitHub token to the avatar server.
        req = urllib.request.Request(url, headers={"User-Agent": "Ezzyky-solar-profile"})
        with urllib.request.urlopen(req, timeout=20) as response:
            mime = response.headers.get_content_type()
            data = response.read(512001)
        if mime not in {"image/jpeg", "image/png", "image/webp", "image/gif"} or len(data) > 512000:
            raise ValueError("Unexpected avatar format or size")
        return "data:" + mime + ";base64," + base64.b64encode(data).decode("ascii")
    except Exception as error:
        print("Avatar refresh failed; using last cached public avatar:", type(error).__name__)
        for name in ("solar-system.svg", "sun.svg"):
            p = ROOT / "assets" / name
            if p.exists():
                match = re.search(r"data:image/(?:jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+", p.read_text(encoding="utf-8"))
                if match:
                    return match.group(0)
        return None


def collect():
    today = datetime.now(timezone.utc).date()
    start = today - timedelta(days=181)
    user = urllib.parse.quote(USER, safe="")
    profile = get("/users/" + user)
    repos = [
        r for r in pages("/users/" + user + "/repos", type="owner", sort="updated")
        if r.get("private") is False
        and r.get("visibility", "public") == "public"
        and not r.get("fork")
        and r.get("name", "").casefold() != USER.casefold()
        and r.get("owner", {}).get("login", "").casefold() == USER.casefold()
    ]
    languages, counts, seen = Counter(), Counter(), set()
    for repo in repos:
        path = "/repos/" + user + "/" + urllib.parse.quote(repo["name"], safe="")
        # Language bytes are aggregated across every eligible public project.
        languages.update(get(path + "/languages"))
        if not repo.get("size"):
            continue
        for commit in pages(
            path + "/commits", author=USER,
            sha=repo["default_branch"], since=start.isoformat() + "T00:00:00Z"
        ):
            author = commit.get("author") or {}
            if author.get("login", "").casefold() != USER.casefold():
                continue
            sha = commit.get("sha")
            day = commit["commit"]["author"]["date"][:10]
            if sha and sha not in seen and start.isoformat() <= day <= today.isoformat():
                seen.add(sha)
                counts[day] += 1
    return {
        "user": USER,
        "profile": {key: profile.get(key) for key in ("name", "bio", "followers")},
        "avatar": avatar_data(profile),
        "repos": [{key: r.get(key) for key in (
            "name", "description", "language", "stargazers_count", "forks_count",
            "private", "fork", "pushed_at"
        )} for r in repos],
        "languages": dict(languages),
        "counts": dict(counts),
        "asOf": today.isoformat(),
        "languageLabel": "GitHub language bytes · " + today.isoformat(),
    }


if __name__ == "__main__":
    data = collect()
    subprocess.run(
        ["node", str(ROOT / "scripts" / "render_profile.js")],
        input=json.dumps(data), text=True, cwd=ROOT, check=True,
    )
