# ELIXIR-IT Training Platform

Official website of the Italian Node of ELIXIR Training Platform: **https://elixir-iib-training.github.io/site/**

Built with [Astro](https://astro.build/) (static HTML/CSS, zero tracking cookies, Light & Dark mode, built-in Pagefind search) and hosted on **GitHub Pages**.

---

## How to add a new course or meeting (no coding required!)

You can add a new event directly from your browser on GitHub:

1. **Using a template file on GitHub:**
   - Open `templates/course.md` (or `templates/meeting.md`) and copy its contents.
   - Navigate to `src/content/courses/2027/` (or `src/content/meetings/2027/`).
   - Click **Add file → Create new file**, name it `YYYY-MM-DD-Short_Title.md`, paste the template, and fill in the fields.
   - Commit to a **new branch** and open a **Pull Request**.
   - Wait for the green check from GitHub Actions, then click **Merge pull request**. The site updates automatically in ~45 seconds!
2. **Or open a guided GitHub Issue:**
   - Go to **Issues → New issue** and choose **Add a new Training Course** (or **Add a new Meeting / Workshop**) to share structured details with the webmaster/AI.

> **Tip:** You do **not** need to close finished courses manually or update `Last updated` dates. Status badges (`Open`, `Ongoing`, `Completed`) on `/training_courses` and `/meetings_workshops`, homepage expiry, and `Last updated` update automatically (including a nightly refresh at `02:15 UTC`).

### Automatic sync with the homepage & `elixir-italy.org` (`_data/events.yml`)
The main ELIXIR-IT website monitors **`_data/events.yml`** directly in this GitHub repository and publishes any entry with a **new unique `eventID`** (e.g. `2027001`, `2027002`, …). When a new active course or meeting (`endDate >= today`) is merged into **`ELIXIR-IIB-training/site` `main`**, GitHub Actions automatically runs `npm run sync-events` to append it to `_data/events.yml` with the next free `YYYYNNN` ID (checking git history so deleted IDs are never reused) and rebuilds the homepage in the same run. Existing entries are never modified or deleted; **never reuse or change an existing `eventID`**.

* **Drafts / opt-out:** only merge an event to `main` when you are ready for it to appear on `elixir-italy.org` (keep drafts in a branch/PR), or add `syndicate: false` in its front matter to skip `_data/events.yml`.
* **Staging & PRs:** on pull requests and forks, the workflow runs `--dry-run` only (previewing what would be added without committing).
* **Branch protection note:** if `main` has a ruleset that blocks `GITHUB_TOKEN` from pushing directly, the workflow safely reverts the local sync commit and logs a warning; in that case run `npm run sync-events` inside the PR before merging (or grant bypass to the workflow).

### Bioschemas / ELIXIR TeSS
All `Course` / `CourseInstance` / `Event` Bioschemas fields (`summary`, `startDate`, `endDate`, `mode`, `location`, `organizers`, `instructors`, `topics`, `learningOutcomes`, `targetAudience`, `language`, `registrationUrl`) live directly in each Markdown file's front matter (see `templates/course.md`) and are rendered as `application/ld+json` (`Bioschemas 1.0-RELEASE`) in **production only** (suppressed on staging forks to avoid any duplicate scraping).

---

## Updating team members or enabling future sections

* **Training Team (`/people`):** edit `src/data/team.json` and place portraits in `public/people/`.
* **Hidden / future sections (`/trainers`, `/collaborators`, `/news`):** kept hidden from navigation, search, and Google until ready. Add entries to `src/data/collaborators.json` or `src/data/news.json` and flip the matching flag in `src/data/site.ts`.
* **Internal events table:** always available directly at `/site/events` (with filters and CSV export), kept out of navigation, site search, and search engines.

---

## Local development (requires Node.js 20+)

```bash
npm install
npm run dev       # http://localhost:4321/site/
npm run check     # TypeScript & Astro validation
npm run build     # Build static site + Pagefind search index
npm run verify    # Check URL parity, internal links, and robots.txt
```

### Safe staging workflow (fork)
Always develop and preview changes in a fork (e.g. `gm12490/site` → `https://gm12490.github.io/site/`). When GitHub Actions builds any repository other than `ELIXIR-IIB-training/site` (branch `main`), it automatically enables **staging mode**:
- `robots.txt` blocks crawlers (`Disallow: /`);
- every page includes `<meta name="robots" content="noindex, nofollow, noarchive">`;
- Bioschemas JSON-LD is **not** emitted (zero risk of duplicate harvesting on ELIXIR TeSS);
- the Google Forms contact embed is disabled;
- an orange **PREVIEW / STAGING** banner appears at the top.

---

## License
Content is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), except where otherwise noted.
