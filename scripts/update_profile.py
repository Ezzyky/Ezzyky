#!/usr/bin/env python3
"""Fetch real public GitHub data and refresh the animated profile SVGs.

Uses only the Python standard library and Node.js (set up by the workflow).
The workflow's automatic GITHUB_TOKEN is optional locally.
A failed API request aborts the refresh instead of publishing false zeros.
"""
import base64
import json
import os
import re
import subprocess
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter
from datetime import datetime, timedelta, timezone
from pathlib import Path

USER = os.environ.get("PROFILE_USERNAME", "Ezzyky")
ROOT = Path(__file__).resolve().parents[1]
API = "https://api.github.com"
TOKEN = os.environ.get("GITHUB_TOKEN", "")
LINKEDIN_SLUG = "abdellah-ezzyky-92b09a326"


def load_professional_profile(path=None):
    """Read a separately checked public LinkedIn snapshot, without fetching LinkedIn.

    Its source date belongs to the LinkedIn check, not this GitHub refresh.
    Whitelisting fields also prevents unrelated JSON data entering public assets.
    """
    source_path = Path(path) if path is not None else ROOT / "data" / "linkedin-profile.json"
    if not source_path.exists():
        return None
    if source_path.stat().st_size > 65536:
        raise ValueError("LinkedIn snapshot exceeds the 64 KiB limit")
    try:
        raw = json.loads(source_path.read_text(encoding="utf-8"))
    except (ValueError, UnicodeDecodeError) as error:
        raise ValueError("LinkedIn snapshot is not valid UTF-8 JSON") from error
    if not isinstance(raw, dict) or type(raw.get("schemaVersion")) is not int or raw["schemaVersion"] != 1:
        raise ValueError("LinkedIn snapshot must use schemaVersion 1")

    def label(value, field, limit=180):
        if not isinstance(value, str):
            raise ValueError("LinkedIn " + field + " must be text")
        value = " ".join(value.split())
        if not value or len(value) > limit or re.search(r"[\x00-\x1f\x7f]", value):
            raise ValueError("LinkedIn " + field + " is empty, too long, or contains control characters")
        return value

    def profile_url(value, field):
        value = label(value, field, 256)
        url = urllib.parse.urlparse(value)
        if (
            url.scheme != "https"
            or url.netloc not in {"linkedin.com", "www.linkedin.com", "ma.linkedin.com"}
            or url.path.rstrip("/") != "/in/" + LINKEDIN_SLUG
            or url.params or url.query or url.fragment
        ):
            raise ValueError("LinkedIn " + field + " must identify the expected public profile")
        return value

    result = {"schemaVersion": 1, "profileUrl": profile_url(raw.get("profileUrl"), "profileUrl")}
    for field, limit in (("displayName", 100), ("headline", 180)):
        if field in raw:
            result[field] = label(raw[field], field, limit)

    if "education" in raw:
        education = raw["education"]
        if not isinstance(education, dict):
            raise ValueError("LinkedIn education must be an object")
        selected = {}
        for field in ("institution", "university", "field"):
            if field in education:
                selected[field] = label(education[field], "education." + field)
        for field in ("startYear", "endYear"):
            if field in education:
                year = education[field]
                if type(year) is not int or not 1900 <= year <= 2200:
                    raise ValueError("LinkedIn education." + field + " must be a valid year")
                selected[field] = year
        if "startYear" in selected and "endYear" in selected and selected["endYear"] < selected["startYear"]:
            raise ValueError("LinkedIn education years are reversed")
        if selected:
            result["education"] = selected

    if "certifications" in raw:
        certifications = raw["certifications"]
        if not isinstance(certifications, list) or len(certifications) > 12:
            raise ValueError("LinkedIn certifications must be a list of at most 12 items")
        selected = []
        for item in certifications:
            if not isinstance(item, dict):
                raise ValueError("LinkedIn certification must be an object")
            certificate = {"name": label(item.get("name"), "certification.name", 140)}
            if "issuer" in item:
                certificate["issuer"] = label(item["issuer"], "certification.issuer", 120)
            if "issued" in item:
                issued = item["issued"]
                if not isinstance(issued, str) or not re.fullmatch(r"\d{4}-(?:0[1-9]|1[0-2])", issued):
                    raise ValueError("LinkedIn certification.issued must be YYYY-MM")
                datetime.strptime(issued, "%Y-%m")
                certificate["issued"] = issued
            selected.append(certificate)
        result["certifications"] = selected

    source = raw.get("source")
    if not isinstance(source, dict) or source.get("type") != "public_linkedin_index":
        raise ValueError("LinkedIn source must identify a public_linkedin_index snapshot")
    checked_at = source.get("checkedAt")
    if not isinstance(checked_at, str) or len(checked_at) > 40 or "T" not in checked_at:
        raise ValueError("LinkedIn source.checkedAt must be an ISO timestamp with a timezone")
    try:
        instant = datetime.fromisoformat(checked_at.replace("Z", "+00:00"))
    except ValueError as error:
        raise ValueError("LinkedIn source.checkedAt is not a valid ISO timestamp") from error
    if instant.tzinfo is None or instant.utcoffset() is None:
        raise ValueError("LinkedIn source.checkedAt is missing its timezone")
    result["source"] = {
        "type": "public_linkedin_index",
        "url": profile_url(source.get("url"), "source.url"),
        "checkedAt": checked_at,
    }
    if "note" in source:
        result["source"]["note"] = label(source["note"], "source.note", 400)
    return result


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


def repository_commits(path, **query):
    """Treat only GitHub's confirmed empty-history response as no commits."""
    yielded = False
    try:
        for commit in pages(path + "/commits", **query):
            yielded = True
            yield commit
    except urllib.error.HTTPError as error:
        if error.code != 409 or yielded:
            raise
        try:
            payload = json.load(error)
        except (ValueError, UnicodeDecodeError):
            raise error
        message = payload.get("message") if isinstance(payload, dict) else None
        if isinstance(message, str) and message.strip().rstrip(".").casefold() == "git repository is empty":
            return
        raise


def utc_day(timestamp):
    """Bucket an ISO timestamp by UTC day, including explicit UTC offsets."""
    instant = datetime.fromisoformat(timestamp.replace("Z", "+00:00"))
    if instant.tzinfo is None:
        raise ValueError("GitHub commit timestamp is missing its UTC offset")
    return instant.astimezone(timezone.utc).date().isoformat()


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
    professional = load_professional_profile()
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
        # Size is measured in KB and does not establish whether history exists.
        for commit in repository_commits(
            path, author=USER,
            sha=repo["default_branch"], since=start.isoformat() + "T00:00:00Z"
        ):
            author = commit.get("author") or {}
            if author.get("login", "").casefold() != USER.casefold():
                continue
            sha = commit.get("sha")
            day = utc_day(commit["commit"]["author"]["date"])
            if sha and sha not in seen and start.isoformat() <= day <= today.isoformat():
                seen.add(sha)
                counts[day] += 1
    data = {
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
        "windowStart": start.isoformat(),
        "windowEnd": today.isoformat(),
        "collectedAt": datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z"),
        "languageLabel": "GitHub language bytes · " + today.isoformat(),
    }
    if professional is not None:
        data["professionalProfile"] = professional
    return data


def main():
    data = collect()
    subprocess.run(
        ["node", str(ROOT / "scripts" / "render_profile.js")],
        input=json.dumps(data), text=True, cwd=ROOT, check=True,
    )
    # Publish a reproducible public snapshot only after rendering succeeds.
    # The avatar is already embedded in the artwork and need not be duplicated.
    snapshot = {key: value for key, value in data.items() if key != "avatar"}
    destination = ROOT / "assets" / "profile-data.json"
    destination.parent.mkdir(parents=True, exist_ok=True)
    pending = destination.with_suffix(".json.tmp")
    pending.write_text(json.dumps(snapshot, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    pending.replace(destination)


if __name__ == "__main__":
    main()


