# Member publishing with free WordPress.com

## What is prepared

Selected Euclid UK members will use a managed WordPress.com dashboard. Give
them **Author** accounts: they can upload images and publish, update or delete
their own posts. The site owner retains Administrator access and can edit all
posts and manage invitations. Members do not need GitHub accounts.

The existing Euclid UK website stays on GitHub Pages, retaining its design,
interactive features, themes, high-contrast version and JavaScript-disabled
content. Articles join Latest news and the homepage news cards. Events and
resources join their existing filtered collections. Each post gets a stable
website page, a byline, publication date and site-search entry.

The source is now configured as
[euclidukdotorg.wordpress.com](https://euclidukdotorg.wordpress.com/), and the
Articles, Events and Resources categories have been created and verified. The
members' dashboard is
[WordPress admin](https://euclidukdotorg.wordpress.com/wp-admin/).

The public API connection and local build were verified on 4 December 2026.
The source currently contains only the default Hello World post, which is
Uncategorized and excluded from the import: zero member posts were imported.
WordPress still marks the site Coming soon, although its published-post API is
already readable. Its launch status and content have not been changed.

No members have been invited, and no changes have been pushed to GitHub or
deployed to the live website. Activation requires publishing the prepared code
and enabling GitHub Actions as the Pages source. The `WORDPRESS_SITE` repository
variable can override the address in `cms/wordpress.json`, but is not required.
The owner has authorized committing and pushing the CMS setup and enabling
automatic publication. GitHub Desktop's current account reports no write access
to `eucliduk/eucliduk-new`; the browser is signed out of GitHub and terminal/SSH
publishing authentication is unavailable. Sign in with an account that can write
to this repository and manage its Pages settings. A plugin is optional. No GitHub
settings have been changed.

## Free service choices

Use WordPress.com's **Free** plan and its included `name.wordpress.com` address.
No paid WordPress plugins, custom domain mapping, trials or paid editor roles
are required. The existing Euclid UK domain continues to point to GitHub Pages.

WordPress supplies ordinary posts, categories and tags on this plan. It does
not supply a custom event-management form here: dates, times, location, access
information and booking links go in the event's text. Year and Upcoming tags
control filtering. There is no new registration database, mailing service or
payment processing in this integration.

WordPress storage and API limits still apply. Keep uploaded images sensibly
sized, and check the storage allowance in the account before uploading large
files. The source WordPress site and its published posts must be public for
this connection; published content is available there as well as on Euclid UK.
Drafts and password-protected posts are excluded. Do not publish confidential
member information or embargoed material to the source site.

GitHub's standard hosted runners are free for public repositories. A private
repository instead has a monthly allowance: verify that scheduled builds fit
the account's included minutes and that paid usage is disabled before enabling
the workflow. Do not enable paid overages or upgrade either service. Pages has
a 1 GB published-site limit, which the staging step checks. Member images stay
on WordPress so they do not add to the already large local image/tile archive.
Free service terms can change; check the account plan and allowances at setup.

The repository `eucliduk/eucliduk-new` was verified public on 4 December 2026.

Sources checked 4 December 2026:

- [WordPress user roles](https://wordpress.com/support/user-roles/)
- [WordPress REST API](https://developer.wordpress.com/docs/api/)
- [GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions)
- [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)
- [Sanity pricing](https://www.sanity.io/pricing): its Free plan offers
  Administrator/Viewer roles; Author-style permissions require a paid plan.

## One-time account setup

1. **Completed:** use the WordPress.com account/site supplied by the owner,
   `euclidukdotorg.wordpress.com`. For a future replacement, create an account
   owned by the appropriate Euclid UK person or
   organisation, and choose a **free** site address and the **Free** plan.
   Decline paid domains, plan upgrades and trial-only features.
2. The post API is readable. The visible source site remains Coming soon; review
   the site's content before launching that public front page. The sample Hello
   World post can stay Uncategorized and will not appear on Euclid UK.
3. **Completed:** under Posts → Categories, **Articles**, **Events** and
   **Resources** have the slugs `articles`, `events` and `resources`.
4. Under Users, invite selected members as **Authors**. An Author can publish
   immediately; Contributor is a different role that requires approval and
   cannot upload images. Keep Administrator access limited to the site owner.
   Invitations must be sent by the owner; this integration sends none.
5. Share `https://euclidukdotorg.wordpress.com/wp-admin/` with
   members. Each member signs in with their own WordPress.com account.
6. **Completed:** the supplied address is saved in the website configuration.
   No WordPress password, API key or payment details are needed for imports.

## One-time website connection

These steps are for the website maintainer, not contributing members.

1. **Completed:** `cms/wordpress.json` contains `euclidukdotorg.wordpress.com`.
   The local import and build succeed. No real member posts exist yet, so a
   real Author publication/edit/deletion remains to be verified.
2. Publish the prepared CMS code to the repository, preserving unrelated local
   work. The owner has given permission to commit and push the CMS setup. An
   optional **WORDPRESS_SITE** repository Actions variable can
   override the configured address; no variable or secret is required otherwise.
3. Check that the repository is public or that the included Actions allowance
   and a zero paid-spending limit cover the builds. If the site's public assets
   exceed 1 GB, reduce those assets before switching publishing methods.
4. In repository Settings → Pages, choose **GitHub Actions** as the build source.
   Preserve the existing custom domain and HTTPS settings. Do not point the
   Euclid UK domain to the WordPress source site.
5. Run **Publish member content** manually under Actions, inspect the result,
   and verify a real Author's published article, event and resource on the
   website. Test an edit and a deletion too. No end-to-end member/deployment
   test has been performed yet.

The prepared workflow runs after repository updates, on manual request and
approximately twice an hour. GitHub schedules may be delayed or disabled after
prolonged repository inactivity. Updates are **not immediate**. A failed
import, validation, test or deployment leaves the previously deployed website
in place. Inspect the failed Actions run for an explanation; a post already
published on WordPress may still be waiting to reach Euclid UK.

The workflow builds and deploys a Pages artifact. It does not create repository
commits, invite members, install WordPress plugins or publish drafts.

## Member instructions

### Publish an article

1. Open the WordPress dashboard and choose Posts → Add new.
2. Enter a descriptive title, write the post, and choose **Articles** as its
   only content category.
3. Add a short excerpt for the website card. A featured image is optional;
   if omitted, the card uses a decorative Euclid galaxy image. Put any image
   that needs a description or credit into the post itself, with alternative
   text and a caption/credit.
4. Select **Publish**. It will reach Euclid UK's next successful website build.

### Publish an event

Use **Events** as the only content category. Include the actual event date,
start/end times and time zone, venue or online location, cost, booking link,
access information and contact details in ordinary text. Set a helpful excerpt
that includes the date and place.

Add one year tag, for example **2027**. If the event has yet to happen, also add
the tag **Upcoming**. Remove Upcoming after it finishes; the filter is based on
that tag and does not infer dates from prose. An event spanning two years uses
its starting year tag and explains its full dates in the text. New year filters
are added automatically. Existing map pins are curated separately; adding an
event does not automatically place a pin on the map.

### Publish a resource

Use **Resources** as the only content category. Describe what it is, who it is
for, how to use it, and any licence or credit. Link to the resource or insert a
supported downloadable file. Make the link label explain the destination and,
for downloads, the format and size.

Add any suitable audience tags: **Primary**, **Secondary**, **Citizen science**
and **Public** (slugs `primary`, `secondary`, `citizen-science`, `public`). If
none is supplied, the resource appears under Public engagement.

### Edit or remove your content

Open Posts and edit your post, then select Update. To remove it from Euclid UK,
move it to Draft or Trash. The next successful import removes its listing and
generated page; old links may then return a missing-page response. Ask the site
owner before removing a widely linked article. The WordPress post ID keeps the
Euclid UK URL stable when its title changes.

### Accessible content

- Use paragraphs, lists and descriptive headings. The post title supplies the
  page's single main heading. Start section headings at Heading 2.
- Write useful alternative text for informative images. Use an explicitly empty
  alternative-text field for decorative images. Missing alternative-text fields
  stop the import; empty descriptions still require human judgement.
- Put image credits and relevant explanations in visible captions/text. Card
  thumbnails are decorative because the adjacent title identifies their link.
- Use descriptive link labels; avoid “click here”.
- Tables need a caption and header cells. They retain a keyboard-accessible
  horizontal scroll area while surrounding prose reflows.
- Embedded audio/video/iframes are replaced by a visible link to the source post.
  The external player, captions, transcript and any required audio description
  need manual review before publication. No player accessibility is assumed.
- WordPress layout, font-size and colour overrides, arbitrary scripts, forms
  and custom styles do not transfer. Shared website templates control layout,
  contrast preferences and focus presentation.

WordPress's own editor and sign-in screens need keyboard, zoom and assistive-
technology checks with the actual member accounts before rollout. Automated
website checks cannot establish their accessibility.

## Development and verification

```sh
npm ci --ignore-scripts
npx playwright install chromium
npm run test:cms
npm run check:cms
npm run check:accessibility
```

The importer/sanitizer tests cover draft/private exclusions, pagination,
failed/partial imports, unsafe markup, headings, image descriptions, tables,
links, category validation and escaping. Browser fixtures cover all three
content types, filters, both themes/contrast variants, 320 CSS pixel reflow,
200% text with WCAG spacing, forced colours and JavaScript-disabled content.
Fixture content is written only under `.build/` and never deployed.

After connecting the real public WordPress site:

```sh
npm run build:cms
npm run check:cms -- --published
node scripts/stage_site.mjs
```

`build:cms` imports fresh published content, then builds into `.build/site`.
`stage_site.mjs` assembles the public artifact under `.build/publish`, excluding
source fragments, CMS configuration/snapshots, reports, development files and
repository metadata. Import errors do not overwrite the previous snapshot.
Every deployment starts fresh so deleted posts are not retained. The ordinary
`build:site` command intentionally builds the source-file site without WordPress;
use `build:cms` for the connected deployment.

Follow `docs/accessibility.md` before release. Review axe `incomplete` results;
standard decorative colours retain their documented contrast limitations. A
passing high-contrast scan is not a standard-version conformance result. Record
actual screen-reader, speech-control, browser-override and 400% browser-zoom
results separately. New external resources and media also need human review.
