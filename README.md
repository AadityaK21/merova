# merova.app

The site is a building cut open. An idea, a lump of clay, gets pushed off the roof. Scrolling is gravity. Each floor is one stage of how Merova works, painted in one Indian pigment, and says one word in solid letters you can knock about. The lump leaves through the front door as a polished ball.

| Floor | Section | Word | What happens |
| --- | --- | --- | --- |
| R | `#roof` | PUSH | Kite, clay lump, a slide built like Jantar Mantar. Push it. |
| 5 | `#listen` | LISTEN | Tuned drums and horns. Tap them. |
| 4 | `#measure` | MEASURE | Dominoes, a plumb line and a ruler. |
| 3 | `#make` | MAKE | A grinder, gears, and the four services on a shelf. Scrolling brings them out one by one. |
| 2 | `#break` | BREAK | Everything is loose, the word too. The ball knocks it down on the way through and it's put back as you leave. Pick up any letter and the rest is yours until you leave. Change gravity, press Fix it. |
| 1 | `#play` | PLAY | Five questions answered with marbles on a balance. The result can be written into the enquiry form. |
| G | `#front-door` | OPEN | The ball bowls over the wordmark. The enquiry form hangs here. |
| B | `#basement` | ONE | Who does what, and the way down to the design work. |
| W | `#work` | WORK | Design work. Scrolling heats a steel F until it glows, then lets it cool. Opens `/work/foundry`. Below it, `#after-you`: scrolling turns a forest from summer to winter, and pointing at the snow brings the summer back for a moment. Opens `/work/after-you`. Not part of the 3D building. |

Contact, brand and 404 each open on one live floor with a word of its own. The legal pages are plain on purpose.

## Run it

Needs Node 22 or newer.

```powershell
npm install
npm run dev      # http://localhost:5180
npm run build    # writes dist/
npm run preview  # http://localhost:5181, the built site with the live security headers
```

## Where things are

| Path | What it is |
| --- | --- |
| `index.html`, `contact.html`, `brand.html`, `404.html` | Page copy. Edit these directly. |
| `src/docs/` | Text of the five legal pages |
| `foundry.html`, `api/foundry.js` | `/foundry`: the Foundry rebuild prompt, behind an access code that the server checks. Shared by direct link, so it isn't in the sitemap or linked from other pages. The prompt is not in this repository: see [Access codes](#access-codes) |
| `work/foundry.html`, `src/work/foundry/` | `/work/foundry`: Foundry, a design study about steel and heat. It keeps its own look and type (Archivo, SIL OFL 1.1) and shares nothing with the building. `metal.js` is the physics, `foundry.js` draws it |
| `work/after-you.html`, `src/work/after-you/` | `/work/after-you`: After You, a love story you walk through, in a forest made entirely by code. It keeps its own look and type (Instrument Serif, SIL OFL 1.1) and shares nothing with the building. `main.js` runs the story, `scene.js` builds and draws the forest, `shaders.js` is the light and snow, `settings.json` holds the words. Each picture is gathered from many frames, so it stays sharp at full size. Visitors pick Low, HD or 2K in the header; until they do, strong cards start at 2K, phones at HD and built-in graphics at Low (`SIZES` in `main.js`). For tests: `?size=low`, `hd` or `2k`, and `?whole` for the older way of drawing every frame complete |
| `src/work.js`, `src/data/steel.json` | The steel on the Work floor of the home page. It plays photographs of the real steel, so there is no second 3D scene |
| `src/forest.js`, `src/data/forest.json` | The forest below it, at the very end of the page. It dissolves between photographs of the real forest and draws the snow, the leaves and the melting on top. Screens 1840 points wide and more get the larger `full` set |
| `src/partials/` | Shared head, header and footer, inserted by `vite.config.js` |
| `src/main.js`, `src/director.js` | Home page: scroll to story position, clicks, dragging, lift, sound |
| `src/world/path.js` | The ball's whole journey as pure maths, so it plays the same in both directions |
| `src/world/live.js` | Rigid-body physics (Rapier) for floors 2, 1 and G |
| `src/world/word.js` | The solid words: how they are set, hop, fall and get put back |
| `src/world/rooms/` | One file per floor |
| `src/world/palette.js` | The pigments |
| `src/world/tier.js` | Starting quality for each graphics chip. `src/main.js` then times two floors behind the loading doors and settles the sharpness, so it doesn't change mid-scroll |
| `src/floor.js`, `src/page.js` | The single live floor and the moving parts on inner pages |
| `src/ui/` | Springs, letters, buttons, pinned captions, the quiz, forms |
| `src/ui/seam.js` | The header and floor buttons, cut into two colours along the edge of the floor going past. The second copy (`.under`) is only paint |
| `src/ui/voices.js`, `src/ui/roll.worklet.js`, `src/ui/sound.js` | All sound. No recordings: each object is modelled as a struck material, and the ball's rolling is worked out live from its speed and the floor it's on |
| `scripts/cut.mjs` | Merova Cut, the display typeface, drawn in code. Writes the web font and the 3D outlines |
| `wrangler.jsonc`, `worker/index.js` | How Cloudflare serves the site, and the small program that answers `/api/` and old `/work/` addresses |
| `public/_headers`, `public/_redirects` | Security headers and temporary redirects |
| `parked/` | The previous site: accounts, Razorpay, old pages, portfolio. Not deployed. |
| `parked/building/` | The Merova Fit page, screens, logos and 3D shelf from this design. Not deployed. |

`npm run bake` re-simulates the dominoes into `src/data/`. `npm run type` redraws the typeface. `node scripts/steel.mjs` photographs the steel again for the Work floor and the share image, and `node scripts/forest.mjs` does the same for the forest (start `npm run dev` first). Run them only after changing those things.

## Access codes

`/foundry` holds no prompt. The page sends the visitor's code to `api/foundry.js`, which returns the prompt only if the code is valid. The prompt and the code fingerprints are private settings at Cloudflare, and without them the page stays closed. This repository is public, so keep the prompt file and the codes somewhere else.

```powershell
node scripts/codes.mjs ../foundry-private ../PROMPT.md 20   # 20 new codes, added to the ones already in that folder
```

`codes.txt` in that folder lists the codes to hand out. `cloudflare.env` has the settings, `FOUNDRY_CODES` and `FOUNDRY_PROMPT_BASE64`, cut into parts of at most 5 KB. Send them with `npx wrangler secret bulk ../foundry-private/cloudflare.env`, run by the owner. They take effect straight away. Don't make up your own codes: a word can be guessed. To cancel a code, delete its line from `codes.txt` and run the script again. `npm run dev` and `npm run preview` don't run `api/`, so there the page says codes can't be checked. `npm run cloud` runs the built site in Cloudflare's own engine, `api/` included.

## Check a change

Start `npm run dev` first, or `npm run build` and `npm run preview`, then point the scripts at it with `$env:URL = 'http://localhost:5181/'`. They use installed Chrome (`CHROME_PATH` to change it) and mock every form request.

```powershell
node scripts/interact.mjs                              # home: push, throw, lift, quiz, hover, the Work floor, the forest, forms, keyboard, reduced motion, no WebGL. Add a job name to run one
node scripts/inner.mjs                                 # inner pages: hover, forms, every internal link
node scripts/listen.mjs                                # record the site's real sound to .shots/ and measure it
node scripts/drive.mjs 1440 900                        # frame times floor by floor; set $env:LOW = 1 for integrated graphics
node scripts/page.mjs m "0:0,3:0.5,6:0.8" 390 844      # pictures of any floor at any size, saved in .shots/
node scripts/sub.mjs k "contact,brand,terms" 390         # full-page pictures of inner pages
node scripts/jumps.mjs 1280 720                        # scroll every frame of the page and report flashes and jumps; $env:UP = 1 to go upwards
node scripts/touch.mjs 1440 810                        # click everything: only the thing under the arrow may answer. Holds every loose letter by many spots. Add job names (1,3,hold,jaws) to run a few
node scripts/rough.mjs                                 # flicks, resizing, lift rides, breaking and fixing
node scripts/cost.mjs 1920 1080                        # what each floor costs the graphics chip; $env:LOW = 1 for integrated
node scripts/reel.mjs k 2 3.4 0.5 6                    # film a stretch of scroll (in screens) onto one sheet
node scripts/og.mjs                                    # re-photograph the share image
```

## Rules that stay

- One word per floor, one line under it. If a line isn't needed, cut it.
- Design work goes on the Work floor, each piece with its own page under `/work/`. Merova Fit and other app or client site showcases stay off the site for now. The policy pages still cover Merova Fit because it has users.
- No invented clients, testimonials, prices, outcomes or capabilities.
- Keep the owner's personal name off marketing pages. Plain English, no em dashes.
- Only the thing under the arrow answers a click. Bare wall moves nothing. A gap inside a letter counts as the letter.
- Sound is off until someone turns it on. Reduced motion stops the camera drift, the ball loop and the letters.
- Everything on the building must also work without it: with no WebGL the pages are flat colour and all links and forms still work.
- The security policy blocks inline scripts and styles. Keep both in files, and set styles from code with `el.style`, never `setAttribute('style')`. `npm run dev` doesn't enforce it, so test the built site too. Rapier needs `'wasm-unsafe-eval'`.
- Never put payment secrets, email-service secrets or database credentials in browser code. The Web3Forms key in `src/ui/form.js` is public by design.
- Legal pages still contain visible `[PLACEHOLDERS]`. Fill them with confirmed facts only.

## Bringing accounts and Razorpay back

Nothing was deleted. The account pages, `api/payments.js`, the Supabase client, their tests and the old README with the full setup notes are in `parked/`.

1. Move `parked/api/` back to `api/`. Send `/api/payments` to it in `worker/index.js`. The environment variables are listed in `parked/README.md`.
2. Rebuild the account pages in the new design as root HTML files and add them to `PAGES` in `vite.config.js`.
3. Remove the `/login`, `/signup` and similar lines from `public/_redirects`, add the Supabase address to `connect-src` in `public/_headers`, and restore the `no-store` headers from `parked/vercel.json`.

Until then those addresses redirect to `/contact`. Password-reset emails and payment request links that point at them will not work.

## Publishing

Cloudflare Workers (free plan) builds this repository with `npm run build` and `npx wrangler deploy`. `main` is the live site, so a push to `main` publishes. Commit and push only with the owner's approval. Changes to DNS, email, payments or hosting need approval too.
