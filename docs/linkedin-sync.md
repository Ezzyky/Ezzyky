# LinkedIn information in The Sun

The professional card reads `data/linkedin-profile.json`. Its source is
[Abdellah Ezzyky's public LinkedIn profile](https://www.linkedin.com/in/abdellah-ezzyky-92b09a326).
Only public professional details belong in this file.

## Refresh behavior

- A daily ChatGPT task checks the exact public LinkedIn listing and updates this
  JSON through the connected GitHub account when the information can be checked.
- A change to this file triggers `profile-sync.yml`, which renders the desktop
  and mobile cards and their accessible README text.
- GitHub repository and activity data continue to refresh directly from the
  GitHub API every six hours. These refreshes preserve the LinkedIn check date.

This is a periodically checked public snapshot, not a live LinkedIn API feed.
Public search indexing can lag changes made on LinkedIn. If the source is
unavailable or incomplete, retain the last observed fields and check date.
Do not infer graduation, promotions, study year, or missing fields from time
passing or a shortened search result.

## Data fields

`schemaVersion` is `1`. `profileUrl` and `source.url` must point to the exact
LinkedIn profile above, using HTTPS and the `linkedin.com`, `www.linkedin.com`,
or `ma.linkedin.com` host.

- `displayName` and `headline`: concise professional identity.
- `education`: institution, university, field, and optional integer study years.
- `certifications`: names, issuers, and optional `YYYY-MM` issue dates.
- `source.type`: `public_linkedin_index`.
- `source.checkedAt`: timezone-aware ISO time of the successful source check.
- `source.note`: the limits of the public snapshot.

The collector validates and whitelists fields before including them in the
public data snapshot. A missing source file falls back to the GitHub bio.
Invalid data fails the refresh without replacing the published artwork.
The generated SVGs and README should not be edited to change these details;
update the source JSON instead.
