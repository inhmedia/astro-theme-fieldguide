# Fieldguide

A free Astro theme for local directories: repairers, cafés, clubs, studios, anything with a
name and a place. You keep the listings in a spreadsheet, and the theme makes the pages. It
looks like a pocket field guide, with a cloth-green cover, colored thumb tabs down the side
and a numbered map. Headings are National Park; body text is Atkinson Hyperlegible Next.

The demo is **The Mending List**, a directory of repairers in Tansy County. Both are made up.
Replace them with your own.

Made by [PixelRaider](https://pixelraider.com/themes/fieldguide/).

## Features

- Listings from one spreadsheet, from Markdown files, or from both
- Pages for every category, place and listing, and for a category in one place ("Bicycles in
  Old Quay") where there are enough listings to fill one
- Search by word, place and "Open today", with the search kept in the address so it can be
  shared or bookmarked
- Opening hours written on one line, shown as "Open until 5:30 pm" in lists and as a table
  on the listing's page
- A map from your own picture, with numbered pins that match the list. There is no map
  service, account or key
- Sponsored listings with a visible label and the right `rel` on their links
- SEO head on every page: title pattern, description, canonical URL, Open Graph, Twitter
  card and a linked JSON-LD graph (WebSite, Organization, ItemList, LocalBusiness,
  BreadcrumbList)
- Sitemap, `robots.txt`, `llms.txt` and a 404 page
- Category and place pages with only one listing stay out of search engines
- Under 5 KB of JavaScript on lists. Standalone pages have none, and every listing can be
  reached with scripts off
- Fonts self-hosted at build time through Astro's fonts API
- Responsive from 320px up

## Quick start

```sh
npm create astro@latest -- --template inhmedia/astro-theme-fieldguide
cd your-project
npm install
npm run dev
```

You need Node 22.23.4 or newer. `.nvmrc` pins Node 24.

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the dev server at `http://localhost:4321` |
| `npm run build` | Builds the site into `dist/` |
| `npm run preview` | Serves `dist/` locally |
| `npm run check` | Type-checks the project with `astro check` |
| `npm run art` | Draws the demo pictures, logo, favicon and Open Graph image again |

To start your own directory:

1. Replace `src/data/listings.csv` with your spreadsheet, and delete the files in
   `src/content/listings/`.
2. Set the name, address, categories and words in `src/site.config.ts`.
3. Replace `public/map.svg` with your map and set its edges, or set `map: null`.
4. Rewrite the pages in `src/content/pages/`.

## The spreadsheet

Keep your listings in Google Sheets, Excel, Numbers or anything else that saves CSV. The
first row holds the column names, and every row after it is one listing. Save the sheet
over `src/data/listings.csv` and build the site.

| Column | Needed | What goes in it | Example |
| --- | --- | --- | --- |
| `name` | yes | Name of the listing | `Pell Bindery` |
| `category` | yes | A category's `slug` from `src/site.config.ts` | `books` |
| `place` | yes | The town, or whatever you call a place | `Fernhill` |
| `summary` | yes | One or two sentences, shown in lists | `Torn pages and loose spines.` |
| `price` | | A few words | `Heels from $18` |
| `address` | | Street address, without the place | `4 Ropewalk Lane` |
| `region` | | State or province, for structured data, when it isn't the one in the settings | `PA` |
| `lat`, `lng` | | Latitude and longitude in degrees, for the pin | `40.092`, `-40.362` |
| `phone` | | One phone number, with its extension if it has one | `570-555-0112 ext. 12` |
| `url` | | The listing's own site. `n/a`, `none` and `-` count as no site | `https://pellbindery.example` |
| `hours` | | Opening hours on one line (see below) | `Mon-Sat 9:00-17:30` |
| `features` | | Feature slugs from `src/site.config.ts`, with `;` between them | `walk; free` |
| `image` | | A file name in `src/images/` | `pell-bindery.jpg` |
| `imageAlt` | | What the picture shows | `The shop on Mill Road` |
| `checked` | | The day you last checked the details (see "Dates") | `2026-11-12` |
| `order` | | A number. Low numbers come first, then the rest by name | `1` |
| `slug` | | End of the page's address, when it shouldn't come from the name | `pell` |
| `sponsored` | | `TRUE` for a paid listing | `TRUE` |
| `noindex` | | `TRUE` asks search engines not to list the page | `TRUE` |

Columns can be in any order, and you can leave out the ones you don't use. Capitals and
spaces don't matter, and the usual other names work too: Website, Telephone, Phone number,
Opening hours, Town, Description, Latitude, Longitude, Last checked and more. All of them are
in `ALSO` in `src/lib/fields.ts`. If a sheet has both Short description and Description, each
listing shows the short one, or the other one where the short one is empty.

You can keep columns of your own in the sheet, such as notes. The build names the columns it
doesn't use, so you can see if one of them has a name it should know:

```
Columns in src/data/listings.csv that aren't used: Notes
```

They stay in the file, so your notes are public if your repository is.

- **Tick boxes** can go all the way down the sheet, in any column. A row with nothing in it but
  `TRUE` or `FALSE` is skipped. `checked` holds dates, so a column of tick boxes needs another
  name, such as Verified.
- **Photos:** `image` takes files from `src/images/`. A column called Photo or Picture is read
  as `image` too, unless it only holds web addresses or tick boxes. Then it isn't used.

If something can't be read, the build stops and lists every row that needs fixing:

```
These rows need fixing:
  Line 7 (Pell Bindery): category "book" isn't in src/site.config.ts, which has shoes, clocks, …
  Line 12 (Osei Strings): hours can't be read. "Monn" isn't a day. Use Mon, Tue, Wed, …
```

Two shops with one name, as in a chain, would have the same address. Give one of them a
`slug`, such as `pell-bindery-saltby`. The build stops and suggests one if you forget.

### Saving it as CSV

- **Google Sheets:** File, Download, Comma Separated Values.
- **Excel:** File, Save As, "CSV UTF-8 (Comma delimited)". The plain "CSV" type can lose
  accented letters, and the build tells you if it has.
- **Numbers:** File, Export To, CSV.

Spreadsheet programs often rewrite dates and phone numbers. Set the `checked` and `phone`
columns to plain text before you fill them in, so that `2026-11-12` stays the way you typed
it.

### Dates

Dates like `2026-11-12` always work. Excel can turn them into `11/12/2026` when you open the CSV
file itself and save it again. The `dateOrder` setting says how to read that: `'month-first'` is
November 12 and `'day-first'` is December 11. The demo has `'month-first'`. Without the setting,
a date with slashes stops the build.

### Opening hours

```
Mon-Sat 9:00-17:30
Mon-Wed 9:00-17:30; Fri 11:00-14:00, 17:00-22:00
Daily 8:00-20:00
Tue Thu 10:00-16:00; Sat 10:00-13:00
Fri-Sat 18:00-2:00
Fri-Sat 11:00-26:00
Daily 0:00-24:00
```

Put `;` between days and `,` between two openings on the same day. A day you leave out is
closed. Times use the 24-hour clock, so `9-5` stops the build: write `9:00-17:00`. So does
`1:00-5:00`, which could be the night or the afternoon: write `01:00-05:00` or `13:00-17:00`.
The `clock` setting decides how times look on the site: `12` for "5:30 pm" or `24` for "17:30".

A night belongs to the day it starts. A bar that opens at 6 pm and closes at 2 am writes
`18:00-2:00` or `18:00-26:00`. If it opens before 1 pm, only `11:00-26:00` works, because
`11:00-2:00` could also mean 2 in the afternoon.

Lists show one of these, worked out in the reader's browser in your `timeZone`: "Open until
5:30 pm", "Opens at 9 am", "Closed for the day", "Closed today" or "Open 24 hours". A listing
without hours shows none of them, and "Open today" leaves it out.

### Latitude and longitude

Right-click a spot in Google Maps. The first line of the menu has both numbers, and choosing
it copies them. Fill in both or neither. A listing without them has no pin, and is listed
like any other.

## Listings in Markdown files

A listing can also be a Markdown file in `src/content/listings/`. It takes the same fields as
the spreadsheet, and the text under them is the longer description on its page:

```yaml
---
name: Halloran Clockworks
category: clocks
place: Market Harrow
summary: Mantel, wall and carriage clocks. House calls for tall clocks.
hours: Mon-Fri 10:00-16:00
features: [free, access]
order: 2
---

June Halloran has repaired clocks on Market Street since 1998.
```

The file name becomes the address: `halloran-clockworks.md` is at
`/listings/halloran-clockworks/`. Use the spreadsheet, the folder, or both. A listing belongs
in one of them; if two listings want the same address, the build stops and names both.

Put a phone number in quotes, such as `phone: "01134960958"`. Without them YAML reads it as a
number and drops its first zero.

Links to other sites in the text get the same `rel` as the listing's website link: `linkRel`,
and `sponsored` for a paid listing. Links you write as HTML tags don't, so add it to those
yourself.

## Pages

| Address | What it is |
| --- | --- |
| `/` | Every listing, the search, the map and the index of places |
| `/bikes/` | One category. Every category in the settings has a page, unless there's only one |
| `/in/old-quay/` | One place. Every place with a listing has a page, unless there's only one |
| `/bikes/in/old-quay/` | One category in one place, where three or more listings match |
| `/listings/pell-bindery/` | One listing |
| `/about/` | A standalone page from `src/content/pages/` |

- Lists longer than `perPage` go on at `/2/`, `/bikes/2/` and so on.
- `minListings.combined` is the three in the table. Set it to `0` to have no pages for a
  category in one place.
- A page that would repeat another one is left out. If a town has nothing but bikes, or all
  the bikes are in one town, there's no page for bikes in that town.
- A directory with a single category has no category pages and no tabs, because the home page
  lists the same.
- A directory with a single place has no place pages and no "Near" in the search. It only has an
  index when there are more than ten categories. Without one, the menu leaves out the link to
  `/#index`.
- Category and place pages with fewer than `minListings.index` listings (two) get `noindex`
  and stay out of the sitemap. They still work for visitors.
- Places come from the listings. "Old Quay" and "old quay" are the same place, spelled the
  way the first listing in the list spells it.
- Addresses have plain letters: Łódź is at `/in/lodz/`. The table of accented letters is
  `src/lib/letters.json`. Letters that aren't in it stay, so 東京 is at `/in/東京/`.

Standalone pages go straight into `src/content/pages/`, not into a folder in it. They take
`title`, `heading`, `description`, `noindex` and `about` (marks the page as an AboutPage in
structured data). A category can't be called `in` or `listings`, or share its name with a
standalone page. The build stops with a message if it does.

## Configuration

Every site-wide setting is in `src/site.config.ts`:

| Field | Used for |
| --- | --- |
| `title`, `tagline` | Name of the directory and the line next to it |
| `homeTitle`, `description` | Title tag and meta description of the home page |
| `url` | Production URL with no trailing slash. Canonical URLs and the sitemap use it |
| `locale` | `<html lang>`, dates and the order of names, e.g. `en-GB` |
| `area` | The area you cover, for titles such as "Bicycles in Tansy County" |
| `region`, `country` | State or province, and the country in two letters, for the addresses in structured data. Optional |
| `dateOrder` | `'month-first'` or `'day-first'`, for dates with slashes in the spreadsheet |
| `timeZone`, `clock` | Where the opening hours apply, and a 12 or 24-hour clock |
| `author`, `organization` | `author` meta and the publisher in structured data. `organization.logo` is a picture in `src/images/` |
| `words` | What you call a listing and a place, and the words on the search form |
| `categories` | Categories in tab order (see below) |
| `features` | The symbols beside a listing: `slug`, `label` and `icon` |
| `map` | The map picture and its edges, or `null` (see below) |
| `perPage` | Listings on one page of a list |
| `minListings` | How many listings a page needs (see "Pages") |
| `linkRel` | `rel` for links from a listing to other sites. Sponsored listings also get `sponsored` |
| `add` | The strip at the bottom that asks for new listings, or `null` |
| `nav`, `footer` | Links at the top, and the text and links at the bottom |
| `social` | Your profiles elsewhere, for structured data |
| `defaultImage` | The picture for shared links, in `src/images/`, and its alt text. The theme cuts a copy of 1200×630 from it |
| `credit` | The footer theme credit (see below) |

When you change `url`, also update the `Sitemap:` line in `public/robots.txt`.

### Categories

```ts
categories: [
  { slug: 'bikes', name: 'Bikes', title: 'Bicycles', icon: 'bikes', color: 'var(--cat-bikes)', type: 'BikeStore' },
],
```

`name` goes on the tab, so keep it to about nine letters. `title` is the heading of the page.
`icon`, `color` and `type` are optional. `type` is a kind of
[LocalBusiness](https://schema.org/LocalBusiness), spelled the way schema.org does, and
describes the listings to search engines. The first ten categories get a tab. If you have more,
an "All categories" tab links to the full list in the index.

Icons are SVG files in `src/icons/` with a `viewBox` of `0 0 24 24`, drawn with lines and no
colors of their own. The theme sets the color and the line width.

## The map

The map is one picture, plus the degrees at its four edges. The theme works out where each pin
goes.

```ts
map: { src: '/map.svg', alt: 'Map of Tansy County', width: 440, height: 540, north: 40.36, south: 40, east: -40, west: -40.44 },
```

1. Choose the area. The Export page of [OpenStreetMap](https://www.openstreetmap.org/export)
   shows the degrees at the four edges of what's on screen.
2. Draw or export a picture of exactly that area, north up. An SVG goes in `public/`. A PNG or
   JPEG goes in `src/images/`, and `src` is its file name, such as `'map.png'`. If you use
   OpenStreetMap's own picture, its license asks you to credit OpenStreetMap contributors.
3. Set `width` and `height` to the size of the picture and the other four to its edges. South
   and west of zero are negative.
4. Check one listing near each corner.

Pins are spaced evenly between the edges, which is accurate enough for a city or a county.
On a picture of a whole country they drift, because maps stretch toward the poles. Pins that would
overlap share a square marker with the number of listings on it. A listing outside the picture
has no pin.

Without a map, or when no listing has coordinates, the list takes the full width.

## Search

The search form goes through every listing of the page's category, on all of its pages. It
matches the name, summary, category, place and features, ignores accents and punctuation, and
needs every word that was typed. The listings are in one file, `/search.json`, which loads when
someone searches. Each listing adds about 650 bytes to it, or 110 bytes compressed.

A search has an address, such as `/?q=clock&near=fernhill&open=1`, which you can link to.
With scripts off the form is hidden, and the categories, places and index still work.

## Pictures

The demo's map, icons, shopfronts and logo are drawings made for it. **Replace them with your
own**: `public/map.svg`, `public/favicon.svg` and the files in `src/images/`, which has the
logo and `og-default.png` too. If you keep the drawings and change the colors, run
`npm run art` again. It draws everything but the map, which has its own colors.

Listing pictures go through `astro:assets`, so visitors get WebP in a size that fits their
screen. On its page a picture is at most 32rem tall, so upright photos fit on a laptop. It's
also the listing's Open Graph image when it's at least 600 by 315 pixels. Smaller ones look
blurry when they're shared, so the site's own picture is used for those.

Astro puts the files in `public/` on the site as they are, and a photo can have the camera and
the place where it was taken in it. So photos go in `src/images/`. A picture in `public/` with
the place where it was taken, or the camera's make, model or serial number, stops the build.
So does one with data the build can't read, such as the "Raw profile" text of a PNG or
compressed XMP, and so do HEIC and raw camera files (`.HIF`, `.DNG`, `.CR3`, `.NEF`, `.ARW`,
`.PEF` and the like). A copyright, the creator's or the camera owner's name, or the software
may stay, and a picture without such data is published as it is.

The check goes by what is in a file, not by its name. An exiftool backup (`.jpg_original`), a
`.bak` copy, a camera's `.THM` thumbnail or a file with no ending is read like a photo, and so
is XMP kept beside a photo (`.xmp`). It reads JPEG, PNG, WebP, AVIF, GIF, TIFF, JPEG XL,
JPEG 2000, Photoshop and SVG files: the parts that can hold such data, the pictures inside an
SVG, and what comes after the end of the picture. A second JPEG there is read too. Anything
else there, such as the video of a moving photo, is data the build can't read. Every folder
in `public/` is read, also one whose name starts with a dot, through links to files and
folders, and a link that leads nowhere stops the build. Videos, PDFs, archives and other files
whose names say they aren't pictures go out as they are, unread: a PDF saved from a phone
photo keeps the photo's data, so export it without. A file over 64 MB whose name doesn't end
like a picture is read only when it starts like a JPEG, PNG, GIF, WebP, BMP or TIFF. A
`.svgz` is a compressed SVG, and the build can't read inside it, so one in `public/` stops the
build: save it as a plain SVG.

Astro puts an SVG from `src/` on the site as it is, such as one in the text of a listing, and
does the same with a photo that a page of your own uses through `.src` or `?url`. One that
holds the place or the camera stops the build at its end. The message names the file by its
path in the project, or in full when it's outside the project, and the build takes the copy
out of `dist/` again. When a page imports a file under 4 KB with `?url`, Vite writes it into
the page, but one that holds the place or the camera goes out as a file instead, where the
check finds it. A page that imports one with `?inline`, which Vite writes into the page at
any size, stops the build.

The logo, the picture for shared links and a map that isn't an SVG go through `astro:assets`
too.

What the theme can't see, or doesn't check:

- Google Takeout's `.json` files, which keep the place where each photo was taken. In `public/`
  they go out as they are.
- PDFs made from photos, videos and archives such as `.zip` in `public/`. They go out as they
  are. Export a PDF without the photo's data.
- Pages and components of your own that put a photo on the site another way, such as writing
  it to `dist/`.
- A photo added to `public/` while `npm run dev` runs. The dev server checks `public/` only when
  it starts, and `npm run build` checks it.

## Colors, fonts and sizes

Every color, font, size and space is a token in `src/styles/tokens.css`. Colors are OKLCH:

```css
--color-cover: oklch(36% 0.07 158);
--cat-bikes: oklch(47% 0.09 195);
```

- `--color-cover` is the green of the cover, buttons and the "All" tab's border. Text on it is
  `--color-on-cover`.
- Each `--cat-…` token is a category's color for its tab and pins, with `--color-paper` text on
  it. Keep every one at 4.5:1 or more against `--color-paper`.
- To change fonts, edit the `fonts` entries in `astro.config.mjs` and point `--font-display`
  and `--font-body` at the new CSS variables.

## Deployment

The build is fully static, so `dist/` runs on any static host. Set `url` in
`src/site.config.ts` first, because canonical URLs and the sitemap use it.

- **Cloudflare Pages:** build command `npm run build`, output directory `dist`. Set the
  `NODE_VERSION` environment variable to `24`.
- **Netlify:** build command `npm run build`, publish directory `dist`. Netlify reads
  `.nvmrc`.
- **Vercel:** choose the Astro framework preset. It builds to `dist` with no extra
  settings.

All three serve `dist/404.html` for missing pages.

**A site in a subfolder:** for an address like `https://example.com/repairs/`, add
`base: '/repairs'` to `astro.config.mjs`. Menus, the search, the map, the sitemap and the
links and images in your Markdown follow it. Links you write as HTML tags don't, so include
the folder in those.

## Removing the credit

Set `credit: false` in `src/site.config.ts` to remove the "Theme: Fieldguide by PixelRaider"
footer link.

## License

MIT © 2026 PixelRaider (Ian Howells). See [LICENSE](./LICENSE). The demo copy and drawings are
yours to replace. The Mending List, Tansy County and every shop and person in the demo are
fictional.
