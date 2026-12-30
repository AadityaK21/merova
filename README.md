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
| B | `#basement` | ONE | Who does what, and the way back up. |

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
| `vercel.json` | Build settings, security headers, temporary redirects |
| `parked/` | The previous site: accounts, Razorpay, old pages, portfolio. Not deployed. |
| `parked/building/` | The Merova Fit page, screens, logos and 3D shelf from this design. Not deployed. |

`npm run bake` re-simulates the dominoes into `src/data/`. `npm run type` redraws the typeface. Run them only after changing those things.

## Check a change

Start `npm run dev` first, or `npm run build` and `npm run preview`, then point the scripts at it with `$env:URL = 'http://localhost:5181/'`. They use installed Chrome (`CHROME_PATH` to change it) and mock every form request.

```powershell
node scripts/interact.mjs                              # home: push, throw, lift, quiz, hover, forms, keyboard, reduced motion, no WebGL. Add a job name to run one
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
- Merova Fit and other app or site showcases stay off the site for now. The policy pages still cover Merova Fit because it has users.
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

1. Move `parked/api/` back to `api/`. Vercel picks it up as a function. The environment variables are listed in `parked/README.md`.
2. Rebuild the account pages in the new design as root HTML files and add them to `PAGES` in `vite.config.js`.
3. In `vercel.json`, remove the `/(login|signup|...)` redirect, add the Supabase address to `connect-src`, and restore the `no-store` headers from `parked/vercel.json`.

Until then those addresses redirect to `/contact`. Password-reset emails and payment request links that point at them will not work.

## Publishing

Vercel builds this repository and `main` is the live site, so a push to `main` publishes. Commit and push only with the owner's approval. Changes to DNS, email, payments or hosting need approval too.
