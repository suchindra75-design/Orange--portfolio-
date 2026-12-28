# DESIGN.md (v8): BOLD COLOUR + THE BENCH, the contract for every page and every agent

**Identity:** loud, warm and hand-made. An orange page, his name enormous in cream, his own cartoon character on a photo-sticker card turning to look at you, and the work as chunky cards you want to pick up.

**The signature marks:**
- **The giant name:** `.t-name` (Bricolage Grotesque 800, tight tracking) for names and titles. SUCHINDRA is always whole, never split.
- **Stickers:** `.sticker` (cream chip, 2px ink border, hard ink shadow), `.hero-sticker` (tilted with `--rot`, wiggles on hover). On desktop with a mouse, the three hero stickers become real 3D vinyl stickers after the intro (`world/HeroStickers.tsx`): same face, an ink body, flat stepped shading, tilting toward the cursor and wobbling when touched. The HTML stickers stay underneath as the text and hit areas.
- **Chunky cards:** `.chunky` (white, 2px ink border, radius 22, `0 12px 0` ink shadow) with `.card-tilt` (`--tilt`, straightens and lifts on hover). Cards below the fold settle onto their tilt as they scroll in (`project/Settle.tsx`). Inside project worlds, `.chunky-w` takes the world's own colours.
- **Pills:** `.pill-ink` for actions, `.nav-pill` in the nav (ink on light grounds, cream over dark ones).
- **Marker:** `.hl`, an orange marker behind one word.
- **Photo cut-out:** `.sticker-cut` (cream outline drawn around a transparent PNG).
- **Hero card:** `.hero-card` (cream edge, 2px ink line, hard ink shadow), tilted -2°, sitting on the hero's bottom edge. It holds the character (below).
- **JetBrains Mono:** code and drawn device screens only. Small labels (`.t-label`), buttons (`.btn`) and `.sim` tags use the site's own typeface in sentence case, 13 px (never under 11.5 px), no wide spacing (26 Dec 2026).

**Palette, Bold Colour:**

| Token | Value | Use |
|---|---|---|
| **pop** (`signal` is an alias) | #EE5418 (was #FF5A1F; deepened 1 Dec 2026 so cream type on it passes 3:1) | The ground of the hero, /projects, How I build, accents on cream and ink |
| cream (`paper`, `bone`) | #FFF3E8 | Content grounds, the name, stickers |
| ink (`carbon`, `void`) | #140F0B | Dark sections, borders, shadows, text |
| muted | #75675B (was #8A7A6C) | Quiet text on cream (5:1) |
| pop-deep | #B23C0D | Orange for small text on cream or white (5.4:1); `pop` itself is for large type and fills |

Rhythm on the home page: orange hero → cream projects → ink intro → orange How I build → cream invitation → a three-part footer: cream pitch → ink "Ask RAYA" → orange signature. Sections overlap with a 40px rounded top edge. Every section sets `data-ground` ("light" for orange and cream, "dark" for ink) so the nav pills flip.

**Contrast floor (audit, 1 Dec 2026):** small `.t-label` text on orange is ink at 90% or more (4.9:1), never 60–75%; cream labels on ink are at least 65%; channel and accent colours are deepened for their small labels (verdigris #2E6E5F, terracotta #8E3F27). Long reading text never fades with scroll.

Bricolage has no italic: never use `italic` for emphasis; use weight or colour (`text-pop`, `.hl`).

The project worlds keep their own tints inside their pages (`project.world`); only the template's cards, pills and type follow this direction.

**The Spider-Man layer (subtle, never literal), kept from v6:**
- **Spider-sense:** `[data-sense="on"] .sense-lines`, a 0.6 s ink tingle beside his head in the hero, and around RAYA's approval card.
- **Easter eggs:** in the jump palette ("with great power"), typing "thwip" anywhere, and the 404 page.
- **Never:** logos, masks, characters, comic halftones, red-and-blue colour blocking, webs as wallpaper, or permanent animation.

**The hero character (owner's decision, 26 Nov 2026):**
- The hero shows his own animated cartoon character, from the video he supplied (source kept privately in `art/character/character.mp4`). `home/HeroCharacter.tsx` plays it one real frame at a time on a canvas: he looks straight at you while the cursor is on his face and turns toward it the moment it leaves (the full-turn frame nearest its direction: the video only has in-between turns for "up" and "up-left"). Between poses he travels through every real frame on the way, picking up speed and easing into the pose; there are no cuts, not even from facing you to a full turn (that cut read as his neck snapping). He blinks (the video's own blink) and now and then glances up when idle. Phones: he turns toward your finger while you touch the hero. Reduced motion: the still centre frame.
- Frames: `tools/character/extract.py` (private) cuts 64 direction frames + `center.webp` + 2 blink frames into `public/me/character/` and writes `src/content/character.ts` (angle and turn amount per frame). The frames are copied as they are, only cropped: **never** blend different poses, invent poses, retouch the face, or move his head with CSS transforms. If the video changes, re-run the script.
- The video covers the full circle except a thin gap between up and upper-left; the player uses the nearest real frame there.
- Alt text says it is a cartoon, never a photograph.

**The bench (v8, owner's decision, 27 Nov 2026):** the home hero opens into a 3D workbench holding every project. Specs and research are kept privately in `docs/v2/`.
- **Who gets it:** any screen at least 768 × 500 with WebGL and no Save-Data (mouse, trackpad or touch), and since 6 Dec 2026 also narrower desktop windows with a mouse or trackpad, down to 460 px wide (`useBenchMode` in `home/Bench.tsx`). Narrow, portrait-shaped windows hide the project list (the name tags label every object), centre the bench, and frame each tour stop below the panel. The choice is made once per visit, so a window opened narrow and widened later needs a reload. Reduced motion gets it too, with every camera move as a cut. When it's off, the browser console says why. Phones (under 768 px) get the tray and never download three.js on the home page.
- **The crane:** the hero sticks (CSS `position: sticky` inside `.crane-stage`, never re-parented, so its first paint stays its largest paint) for 130% of a screen of scroll. Scrolling cranes the camera from the hero's eye line up and over the bench, 1:1 with scroll (`MOTION.scrub`), never hijacked. The name and the stickers leave, the objects pop onto the table (back row first), and his card shrinks and slides in one arc to the bottom-right corner (`placeCard`, from the scroll alone; phones: he steps back and fades). "See the work" plays the same move.
- **Objects (rebuilt 1 Dec 2026; eighth added 21 Dec):** eight, one per project (`bench/objects.ts`), in reading order: 01–04 across the back, 05–08 across the front (`content/bench.ts`). Each is a small designer-toy scene: a hero object with real detail plus one or two supporting pieces that say what it does (RAYA: a laptop with keys and trackpad, and its voice orb; ESP32: the board wired to a relay and a lit bulb, with the spoken line "RAYA, lights on."; EV Charging: two solar-topped stations showing 85% and 20%, a wind turbine, a piezo speed breaker with its LED, a 3S pack and BMS beside each, the sharing converter with energy flowing A → B, the ESP-NOW link as a dotted arc, and a small car on Station B's cable; INFINOS: the zipped cold bag with its temperature display; Telemetry: dashboard, phone app and sending sensor; Brain Matrix: a faceless mannequin head wearing the EEG band, wired to its amplifier, with a screen of waves; SIMPLEIN: the portal on a monitor, books, a mortarboard, a report card; AI 3D Studio: a camera, its photos, the faceted model on a turntable in its point cloud). Each is scaled to the same footprint and height (`bench/build.ts`) on its own cream coaster with a name tag. Illustrations built in code, never models of real hardware, in each project's own world colours plus cream and ink. Screens show real screenshots, recorded readings, or small drawn labels. Small details (keys, pins, wires, LEDs) are marked `line: false` and carry no outline of their own.
- **The material:** printed stickers, made solid (`bench/toon.ts`). Three flat shading steps (lit, 82%, 35% toward ink), an ink inverted-hull outline, and a hard ink offset shadow on the table. Things that give light (an LED, the lit bulb, RAYA's orb, a lens) may be lit from inside: a flat, unshaded colour (`glow:#hex`), never a halo. **Never** gloss, environment maps, bloom, glass or gradients on objects. The only particles are AI 3D Studio's scan points (flat dots).
- **Pick it up:** pointing at an object (or focusing its rail link) lifts it with a slap-and-settle spring and deepens its shadow. A DOM label appears (above, or below when there's no room), and **he turns to look at it** using real frames only (`bench.look` → `HeroCharacter`). Clicking flies the camera to it (640 ms), then the usual open-project View Transition plays. Modifier clicks open normally.
- **The scroll tour:** after the crane, scrolling walks the camera to each project in turn (`tourFrame` in `lib/bench.ts`: one 48vh unit per project, plus one to arrive and one to leave). The project in focus lifts, the others step back a shade, his card watches from the bottom-right corner, and a panel takes the rail's place: number, category, title, status, one line, stack and "Open the project". "Skip the tour" jumps past it. Reduced motion holds on each project and cuts between them.
- **The DOM owns words and clicks:** the index rail is the real list of links (keyboard and screen readers use only it). The per-object hit areas are mouse-only and `aria-hidden`, sized every frame to the object's box on screen. No text lives in the canvas.
- **Phones get the tray** (`home/Tray.tsx`, touch screens below 768 px): every project's object as a still rendered from the bench (`public/bench/<slug>.webp`) on a chunky card you swipe through (scroll-snap), with the same chips. A card lifts as you press it, and a tap opens the project. The objects are pictures: phones never download three.js. Tablets keep the card grid.
- **No visible load:** until the 3D bench has drawn, `public/bench/overview.webp` (a still of the crane's end) stands in, fading in with the crane. It also covers the bench if the GPU drops the WebGL context. If the scene changes, re-render the stills: `tools/bench/stills.mjs` (private) captures them from the dev server via `?benchStill=overview|<slug>`, a development-only mode that production never reads.
- **Cinematic details:** the crane swings out to the side on its way up, then settles square. At the overview, the camera leans slightly toward the cursor (a damped spring, off during a fly-in or the tour). Opening a project, the rail and chips step aside while the camera flies in. The crane finishes the hero's intro the moment it starts, so the two never fight.
- **One clock:** the bench canvas is `frameloop="never"` and draws inside GSAP's ticker, after Lenis and ScrollTrigger, so the crane, the card and the page agree on every frame. It draws only when asked and never while the hero is off screen. The three hero stickers are drawn in the same canvas, on top, with their own pixel camera (one WebGL context).

**The spin (14 Dec 2026, every project page, `project/Spin.tsx` + `SpinCanvas.tsx`):** "In 8 seconds" now sits around the project's own bench object turning over (idea from a reel the owner sent of a product spinning with text floating round it). The answers are the same data as before (`project.eight`, `project.status`), nothing new.
- **pin** (≥1024 × 640, WebGL, motion allowed): the stage holds (CSS sticky, 250svh track) while scroll turns the object once on its coaster; the five answers land one by one around it with slap-and-settle (`MOTION.settle`), stay once landed, and drift a few pixels against the scroll. They fade with opacity only, so screen readers read all five from the start.
- **turn** (narrower screens with WebGL): the object turns as it scrolls past, the answers are cards below it.
- **still** (reduced motion, Save-Data, no WebGL, before hydration): the bench still (`/bench/<slug>.webp`) above the cards.
- One WebGL context, drawn only on scroll (frameloop demand), three.js loaded when the section is a screen away. The canvas reaches 24% past its box so the coaster's corners never clip.

**The studio look (15 Dec 2026, the home bench, the spin and the spiral, `bench/studio.ts` + `StudioLights.tsx`):** the owner found the sticker objects not premium, so on the project pages and /projects the same models are lit like a product photo: a soft room light built in code (RoomEnvironment, no file), one warm key light from the upper left with a soft PCF shadow, a cool rim, neutral tone mapping, and finishes picked from each part's colour (pale greys satin metal, near-blacks soft-touch plastic, creams matte ceramic, colours satin paint, `glow:` lit from inside). No ink outline, no mirror gloss, no glass. Coasters get rounded edges and a blurred contact shadow. On the home bench (the owner asked for it too) the table is a rounded cream slab with its grid printed on a lit mat, and its shadow on the orange is soft instead of the hard ink offset. The bench stills and poster (`/bench/*.webp`, made with the private `tools/bench/stills.mjs`) are re-rendered in this look. Only the lab keeps the printed-sticker look (`ObjectMeshes look="sticker"`), as its toon comparison.

**The spiral (14 Dec 2026, /projects on wide screens):** a cream jumper wire coils down the middle of the orange page; each main project's bench object sits on its coaster at the end of a short branch (idea from a reel the owner sent of projects spiralling round a glass vine; drawn in the bench's printed-sticker material instead, because objects never get glass or gloss). Scrolling (CSS sticky stage, 100svh + 34svh per project) turns the coil and lowers the camera so each project comes round to the front-left, holds for half its share of the scroll, lifts off its coaster, and lights the small LED on its coaster's corner in its own accent colour; the others step back a shade.
- **The DOM owns words and clicks:** the index on the left is the real list of links (each carries the subtitle, line and status for screen readers); focusing one with the keyboard turns the coil to it. The panel (top right, out of the incoming project's path) is `aria-hidden` and swaps with a short crossfade and blur. Clicking the front object opens its project; clicking another turns the coil to it (hit test = each project's whole box, nearest first).
- **Who gets it:** the stylesheet decides first (`(min-width: 1024px) and (min-height: 640px) and (prefers-reduced-motion: no-preference)`); `html[data-nogl]` sends a wide screen without WebGL back to the card grid (`.spiral-alt`).
- Shared code: `bench/ObjectMeshes.tsx` (an object's meshes, used by the bench, the lab turntable, the spin and the spiral), `coaster()` in `bench/build.ts`, `lib/capable.ts` (the one WebGL and Save-Data test).

**Small answers to the visitor (polish, 14 Dec 2026, from a reel of UI tips the owner sent):**
- Press feedback: `.nav-pill`, `.pill-ink` and `.btn` scale to 0.97 while pressed, so every press answers in the same frame.
- Copy the email (`chrome/CopyEmail.tsx`, in the invitation on home and /contact): it pulses to confirm and its word crossfades with a little blur ("Copy" to "Copied"), with a live region for screen readers and a fallback copy for browsers that refuse the clipboard.
- The layer stack's drag stretches a little past either end and springs back (rubber band, `MOTION.settle`).
- "What should exist next?" rises line by line through a mask (`Reveal`).
- Pointing at one project card steps the others back a shade (mouse and trackpad only).
- Nav pills are 44px tall (a comfortable target).
- Reduced motion turns off the pulse, the word swap, the panel swap and the press scale.

**Take it apart (v8, every project page, `project/Stack.tsx` + `content/stacks.ts`):** after "What I built", the project's object from the bench sits on top of its system, drawn as a stack of real layers in **CSS 3D** (no WebGL, so it works on every phone and costs no context).
- **Pull apart:** drag the stack, or use the slider (arrow keys). It opens a little as it arrives, once.
- **Probe:** pick a layer to read what it does. Every line restates a fact already on the page (projects.ts); `stacks.ts` never adds a claim.
- **Send a signal:** a pulse climbs the layers, each drawing the project's own trace (a voice, an EEG burst, a reading, a relay pulse). **RAYA's stops at the approval layer and waits:** Allow lets it through, Deny stops it, and silence times out after 8 seconds with nothing running, the way RAYA's own card works. Badged "Simulation · a picture of the flow, nothing runs".
- **Reduced motion:** the stack rests open, and the signal steps without moving.
- The "Next project" block shows the next object from the bench, waiting to be picked up.

**Blink to drive (Brain Matrix demo):** a Blink button, or a tap on the trace, adds the visitor's blink (simulated) to the streaming EOG channel, where it lands as a sharp bump. This stands in for "Photo → mesh" (AI 3D Studio) until the owner supplies a real model exported by AI 3D Studio.

**The footer (6 Dec 2026, reworked 9 Dec): pitch and signature** (`home/Footer.tsx`, `home/footer/`). The owner picked three mockups and asked for all of them, fused. One short story in three sections, each overlapping the last with the rounded edge:
- **The pitch** (cream, `Pitch.tsx`): "Eight builds in. The next one is yours." Two tilted ribbons cross the section, one with the eight project names, one with his stack, sliding opposite ways (CSS); scrolling makes them race and ease back. In the middle, one big round "Let's build it" button (a `mailto:` link) inside a cream badge ring of slowly turning text; it leans toward a nearby cursor.
- **The signature** (`Signature.tsx`): replaced on 25 Dec 2026, see "The finale" below. The earlier crowd finale (9 to 25 Dec) is kept privately in `docs/old-footer/`.
- **The people are Open Peeps by Pablo Stanley (CC0).** They were composed offline from the open-peeps package's drawing data (read as text, never run) into static SVGs in `public/footer/peeps/` (24 crowd, `hero.svg`); light outfits and graphite line tones (back row fainter), so he is the one figure in ink. Credited in a small label on the band.
- Everything is transform-only and stops off screen. Reduced motion: ribbons, ring and letters still; replies appear whole.
- Tried and dropped (1–6 Dec 2026): a sticker sheet (too static), a walking ink crowd round a statue, a live ink fluid behind the name, a toy box of the bench objects, and a dot-matrix name you could break.

**The owner's photograph:**
- **Hero (until 26 Nov 2026):** `/me/hero.png` with `.sticker-cut`, kept in the repo in case he wants it back.
- **Footer:** since 9 Dec 2026, at the owner's request, an ink drawing of him made from his full-length photo (`art/references/ref-5-fullbody-black.webp`, private) is the footer's main character. The photo itself is never shown. Only tone and line are changed: the drawing is traced from the photo, never a re-imagined face. `/me/footer-ink.png` is no longer used.
- **About page ID badge:** `/me/badge.webp`, his neutral selfie cutout (`/me/figure-about.png`) re-toned ink to cream on the site orange. Only the colours change: no retouching.
- **Never** generate or alter his face. His photos are waist-up: never invent a body.

## 1. Structure

| Route | Source |
|---|---|
| `/` | `app/page.tsx`: Hero (`home/Hero.tsx`; on desktop it cranes into the bench, `home/Bench.tsx` + `bench/*`), Worlds ("Stuff I made", `project/CardGrid.tsx`; hidden where the bench shows), Intro, HowIBuild, Invitation |
| `/projects` | `project/Collection.tsx`: the spiral on wide screens (`project/Spiral.tsx` + `SpiralCanvas.tsx`), the card grid everywhere else |
| `/projects/[slug]` | `project/ProjectPage.tsx` (the one template) plus the project's **world** (`components/worlds/<slug>/`) |
| `/about`, `/contact` | `app/about/page.tsx`, `app/contact/page.tsx` |
| `/lab` | `app/lab/page.tsx`: two experiments the site runs on, opened up. "Pose graph" (`lab/PoseGraph.tsx`) draws the character's 64 real frames where each looks, and walks the hero's own route (`home/poseGraph.ts`) to wherever you point. "Turntable" (`lab/Turntable.tsx`) lets you turn any bench object (the bench's own `bench/build.ts` and `bench/toon.ts`) and switch its printed shading and outline off and on. Three.js loads when the turntable comes into view with a mouse, or on a tap on touch screens (the button says it's about 250 KB). |
| `/work/:slug` | Permanent redirect to `/projects/:slug` (`next.config.ts`) |
| The nav and the footer | `chrome/Nav.tsx`, `home/Footer.tsx` (+ `home/InkName.tsx`, `home/fluid/sim.ts`), both in the layout (on every page) |

**Data:** all project facts live in `src/content/projects.ts`; worlds read `project` from props. Never hard-code facts that belong in the data.

## 2. (legacy) Palette: "Dusk & Verdigris" (now the world palette only) (no blue, no purple, no neon)

| Token | Value |
|---|---|
| void | #120A0F |
| dusk | #2B1620 |
| oxblood | #5A1E24 |
| terracotta | #B5573A |
| travertine | #D8C7B0 |
| bone | #F2E9DD |
| ink | #1A1216 |
| **apricot** (key light, the human, imagination) | #FFB26B |
| gold | #FFD9A0 |
| **verdigris** (signal, system, data, "it works") | #5FB8A0 |

- **Per-project tints:** each world has its own ground and accent in `project.world`, exposed on the page as CSS vars `--w-bg`, `--w-ink`, `--w-muted`, `--w-accent` and `--w-accent2`. Use those vars, not new colours.
- **Small extra tints:** you may add 1–2 shades inside the same family (for example graphite #17151A or silver #C9C6CC for RAYA, or the bag red #B8322B for INFINOS).
- **Never:** pure #000 or #fff backgrounds, blue/purple gradients, glowing borders, glassmorphism, particle fields, or generic sci-fi HUD chrome.

## 3. Type

- **Bricolage Grotesque:** display and body (variable, with the optical-size axis). Display 800, body 400–600. No italics.
- **JetBrains Mono:** code and drawn device screens only. Small labels (`.t-label`), buttons (`.btn`) and `.sim` tags use the site's own typeface in sentence case, 13 px (never under 11.5 px), no wide spacing (26 Dec 2026).
- **Only these two fonts load** (both SIL Open Font License 1.1, via `next/font/google`). Don't add a font without checking its licence; never ship a trial or demo font. Canvas and 3D text uses the same two (read from `--font-bricolage` / `--font-jetbrains`).
- **Utilities:** `t-mega`, `t-hero`, `t-display`, `t-h2`, `t-h3`, `t-lead`, `t-body`, `t-italic`, `t-label`, `btn`, `btn-ghost`, `pill`, `sim`, `sim-light`, `link-u`.
- **Section headings in worlds:** reuse `Label` from `project/ProjectPage.tsx` (`<Label n="04">The demo</Label>`).

## 4. Motion

- **Signature motion: slap and settle.** Letters drop in with a back-ease, stickers pop on, cards sit tilted and straighten when you reach for them.
- **Opening a project** is a View Transition in the slap-and-settle language: the old page drops away onto the orange ground, and the new page slaps up from below like a chunky card (rounded 40px top, 2px ink edge, a hard ink lip), tilted toward where you clicked (`ProjectLink` sets `--ap-x`/`--ap-tilt`), overshoots a hair and lands flat. The card's preview and title morph into the project page on top. Top-level pages crossfade. Smooth scroll holds still while a transition plays (`holdForNavigation` in `lib/scroll.ts`).
- **Morph names:** shared-element morphs use `visual-<slug>` (the Mini or HeroVisual wrapper) and `title-<slug>`. They are set by the template, so **never** set these names yourself.
- **Easing:** `--ease-cine` and `--ease-out-expo`. Intros last no more than 1.2 s and never block reading or input. Tailwind's `transition-*` utilities default to `--ease-out-expo` (`--default-transition-timing-function`), and every hand-written transition names an ease: never the browser default.
- **One set of motion values:** `MOTION` in `lib/gsap.ts` (scrub lag, settle and rise eases, the "arrived" line). Use it instead of new numbers.
- **Lenis + ScrollTrigger:** one GSAP ticker drives Lenis, and Lenis feeds `ScrollTrigger.update` (`chrome/SmoothScroll.tsx`). Never add a second rAF scroll loop.
- **Scroll:** pins are short (no section above about 300 svh), and navigation never depends on scrolling.
- **Reduced motion:** a calm static composition, with demos still fully usable.

## 5. Performance (target: Intel i7 + Radeon Pro 5300M; phones)

- **Rendering:** nothing animates off screen. Gate every rAF and canvas loop with an IntersectionObserver.
- **Canvas:** sharpness is a pixel budget, not a ratio (`crispDpr` in `lib/crisp.ts`, 25 Dec 2026): never below 1.5x, up to the screen's own 3x where the canvas is small enough. The old flat 1.5x cap gave a phone a quarter of its real pixels, and it looked soft. Redraw only what changes. The hero character draws only when its frame changes and sleeps between blinks.
- **Hero character frames:** the centre frame loads with the page (about 8 KB) and the two blink frames follow it. The 64 light direction frames (720 px) load all at once with a mouse, on the first mouse move or 0.9 s after the centre frame, and decode off the main thread; he starts turning when they are all in. The fine version of a turn (1200 px) is fetched only for a pose he stops in. Phones fetch them on the first touch of the hero; reduced motion fetches nothing but the centre frame.
- **WebGL:** only through a `Stage` (`world/Stage.tsx` via `world/stages.tsx`), or on the home hero through `bench/BenchCanvas.tsx` (the bench + the stickers, desktop) or `world/HeroStickers.tsx` (the stickers alone, tablets with a mouse). All render on demand, stop off screen and dispose on unmount. At most one per page.
- **The bench's budget:** ≤ 1% of home scroll frames over 33 ms (measured 27 Nov 2026: 1 of ~608, baseline 2 of ~633); a steady 60 fps while hovering the bench at DPR 2; the home page ≤ 1.6 MB on desktop before interaction (measured 1.47 MB). Objects merge their parts by colour (about 10–14 draw calls each since the 1 Dec rebuild). Screenshots come through `/_next/image` at 640 px. three.js loads after the intro on idle, or on the first scroll.
- **No visible load:** a Stage shows its poster (`world/Poster.tsx`, a still render of the scene at its first camera position, desktop and phone WebP in `public/work/<slug>/`) while three.js loads, and the canvas fades in over it. If a scene changes, re-render its posters.
- **Hero stickers 3D** load only after the intro, on idle, and only with a mouse, a screen ≥ 768px wide, motion allowed and no Save-Data. Phones never download three.js on the home page. That canvas covers the whole hero, so it is capped at DPR 1.5 like every canvas (at 2× it cost scroll frames on the target GPU); the sticker faces are textures painted at 2–4×, so their text stays sharp.
- **Smoothness pass (11 Dec 2026, measured on production builds; phones at 4× CPU throttle):**
  - Shaders compile before the first frame (`gl.compileAsync`, with hidden objects shown just for the call). A cold first visit used to freeze the home page for about 0.9 s on the bench's first frame; now 12 ms.
  - No layout reads or layout writes inside a frame loop. The bench uses the canvas size instead of `offsetWidth`, places its hit areas with `transform: … scale()` on a 100px box, and measures the hover label once. The stickers' frame work stops while they're hidden (crane ≥ 0.32), and pointer moves redraw the bench only where something follows the pointer.
  - Quality is chosen once, at mount (`Stage`: low on phones and ≤ 4-core machines), never mid-scroll. A frame monitor misreads an on-demand canvas's idle gaps as a slow GPU, and the swap recompiles shaders mid-scroll.
  - Page transitions animate only `translate`/`rotate` (`sheet-in`'s lip and corners hold still, then square off in the last frames); animating `box-shadow` or `border-radius` on a full-screen group repaints every frame.
  - Phones load every other frame of the INFINOS opening (61 of 120): 6.0 → 4.1 MB, and half the decoded memory, so iOS stops re-decoding mid-scrub.
  - On phones the INFINOS opening draws from a window of 21 `ImageBitmap`s around the current frame, decoded off the main thread from blobs at the drawn size and released as you scrub away (a plain image was re-decoded on every draw: ~13 ms of main-thread work per frame). Desktop keeps plain images: there a fresh 12 MB bitmap upload per frame cost more than the decode it saved. Its layout band is measured on resize, never per draw.
  - Project pages' Suspense placeholder is 200svh tall, so the footer never peeks in and jumps (phone CLS 0.047 → 0).
  - Infinite decorative animations pause off screen (`.pitch-ring`, the footer's wall and ribbons). The nav's ground observer rebuild is debounced (iOS fires resize as its bar slides).
- **Big SVG drawings that move on scroll** must move as composited layers, never by changing what's inside one SVG. Write each mover's own `transform` from JS; never animate a CSS variable on a big parent (it restyles every shape below it on every frame). Promote layers (`will-change`) only while the drawing is on screen (`.crowd[data-live]`), and use 2D transforms so nothing becomes a layer by accident.
- **Decorative loops pause while the page scrolls:** canvas loops check `isScrolling()` (`lib/scroll.ts`) and skip their redraws, then pick up when the page settles.
- **Image sequences on canvas** are decoded off the main thread (`fetch` → `createImageBitmap`, sized to the canvas when they are bigger than it). Never draw a full-size `<img>` frame on a canvas mid-scroll: that decodes on the main thread and stalls scrolling.
- **Finished CSS entrance animations** use `backwards`, not `both`, where the end state is the resting style, so they drop their compositor layers when done.
- **Lifetime:** clean up everything on unmount (pages unmount on navigation). Module-level timers and streams must stop.
- **Images:** `next/image` with `sizes`. Sequences are WebP, and a desktop/mobile pair if heavy. Lazy-load anything below the fold.
- **No new npm dependencies.**
- **No CSS modules:** the Turbopack `*.css` rule in `next.config.ts` routes every CSS file through Tailwind, so `*.module.css` class maps come back empty. Use Tailwind classes, `globals.css`, or a scoped `<style>` in the world folder.

## 6. Honesty (non-negotiable)

- **Sources:** claims come from `projects.ts` or from evidence you can cite in the owner's code or live sites.
- **Labels:**
  - Simulations carry `.sim` (or `.sim .sim-light` on light grounds) with a plain label, for example "Simulation · nothing on your computer is touched".
  - Replays of recorded data say "Recorded data · replayed".
  - Real screenshots are captioned as real.
- **Never** present AI-generated images, mock UIs or invented numbers as real.
- **RAYA:** credit MARK XLIX by FatihMakes.
- **Brain Matrix:** research use only.
- **SIMPLEIN:** pre-launch.
- **ESP32 Home Automation System** (was "RAYA Home"): live, driven by RAYA (owner, 1 Dec 2026: "if I say RAYA to do it, it will do it"). The room on its page is an in-browser recreation and says so; the firmware isn't public.
- **Privacy:** never publish phone numbers, emails other than the owner's public one, keys, real people's data, or identifiable bystanders.

## 7. World contract (`src/components/worlds/<slug>/index.tsx` exports `world: WorldParts`)

| Part | What it is |
|---|---|
| `Mini` | A live miniature that fills `absolute inset-0` of its box (16:10-ish, also shown at about 11rem wide). 2D only, aria-hidden, animates only while visible, static under reduced motion. It must read at a glance as *this* project. |
| `HeroVisual` | The hero art behind the title. It fills `absolute inset-0` of a 100 svh section. The title, subtitle, one-line and buttons sit bottom-left over a scrim, so keep the interest top and right and the bottom-left calm. It plays the world's intro (≤ 1.2 s), then rests or idles cheaply. |
| `Demo` (optional) | A full `<section>` (with `data-ground`) holding the interactive or animated demonstration, badged honestly. |
| `Extra` (optional) | Bespoke section(s) placed after "What I built". |

The template provides: hero, The idea, What I built, How it works (features), Real screens, Demo, Built with, notes, and Next project.

**File ownership:**
- A world agent owns its folder and its public assets folder (`public/work/<slug>/`), plus any legacy files it is explicitly given.
- Shared files are the lead's: `content/*`, `globals.css`, `chrome/*`, `project/*`, `home/*`, `world/Stage.tsx`, `world/stages.tsx`, `world/system/*`, `world/director.ts`, `worlds/registry.ts`, `worlds/types.ts`, `worlds/generic/*`, `app/*` and `next.config.ts`. Ask for changes in `leadRequests`.

## Hybrid EV Charging Stations (added 21 Dec 2026)

- **Source of truth:** his Part 1 major-project report (Oct 2026, kept off the repo) and his résumé. Every spec on the page comes from there; the report's figures are design values, and the page says so. The UC3843 stage is called a DC-DC converter, not MPPT (the report notes it doesn't track the maximum power point on its own). Status "In progress": Part 2 builds and tests the hardware. The load is a demonstration load standing in for an EV, not a car.
- **World** (`worlds/ev-charging-stations/`): deep green-black ground, solar gold accent, verdigris second accent. Hero and Mini are a studio render of the bench object (`public/work/ev-charging-stations/hero.webp`). The demo simulates the report's sharing logic (request below 30%, donate above 70%) with the demo's own 50% target and 60% reserve, badged as a simulation; it runs only on screen.
- **Renders:** made from the bench object by the dev-only still mode (`?benchStill=ev-charging-stations&benchView=hero|top|side&benchZoom=0.4`), captioned as 3D renders, not photos. A project whose screens are all renders titles that section "3D renders".
- **Phones:** the spin section clips sideways (`.spin { overflow-x: clip }`); its canvas is 24% larger than the object and made every project page 437 px wide on a 390 px phone.

## The bench on phones (21 Dec 2026)

The owner found the phone home "not the laptop experience": phones got the flat card tray instead of the bench. Now a phone held upright (at least 500 px tall, WebGL, no Save-Data, more than 4 cores and at least 4 GB of memory) gets the bench too, designed for the portrait screen rather than squeezed:

- **Overview:** the crane ends above the bench's right-hand end (`PHONE_CAM` in BenchCanvas), so the 2 × 4 bench runs up the screen and fills it, name tags under each object. His card fades out once the crane is up (there's no free corner on a phone).
- **Tour:** each object is framed from the front, as it was designed to be seen, in the upper part of the view; the camera swings round from the end-on overview as the tour starts. The project card is a compact sheet along the bottom (title, status, a two-line summary, Open and Skip, the progress bar), with 44 px tap targets.
- **Hint:** "Scroll for the tour ↓" sits under the header.
- Landscape phones (under 500 px tall), weaker phones and Save-Data keep the card tray; the console says why.
- Screen textures are uploaded while idle after the scene compiles, not on the frame each object first appears.
- Measured on a production build at 4× CPU throttle, 390 × 844: median and p95 frame 16.7–16.8 ms; the few slow frames are the scene loading and the tour's first card (the same moments the laptop has).

## Phones, alive (25 Dec 2026)

The owner found the phone site static and not premium. A walk of the live site at 390 px showed why: outside the bench, almost every screen had nothing moving, the nav pills sat over the text all the time, and phones got plain lists where the laptop had its best moments. These rules hold for phones held upright (max-width 767, at least 560 tall) with motion allowed; everything lives in one block at the end of `globals.css`. Wider screens and reduced motion are unchanged.

- **Nav:** slides away on the way down, back on the way up (`data-away`, set in `Nav.tsx`); it stays for keyboard focus and the open menu.
- **Sheets:** each home and About section has the 40px rounded top (`.sheet-m`) and overtakes the one before it, which lags a little (`.curtain`).
- **/projects is a pile** (`.deck`): every card pins, the next lands on it, older ones sink back. Cards share one height, with status and Open at the foot.
- **The spin's `deck` mode:** the 3D object holds at the top, turning once, while the five answers are dealt over each other below. `--obj` and `--note` size the two halves; both release together at the end.
- **How I build:** one held screen (290svh); the six words glide sideways in giant type with a pause on each, along the line of light. The word in focus fills in cream. Outlines are painted stroke-then-fill, because this variable font's overlapping contours show otherwise.
- **Hero stickers can be thrown** (`home/useStickerPlay.ts`): sideways grabs drag them (vertical swipes still scroll), a flick carries on for a moment, then they spring home; he watches the one you hold. On arrival he looks at each sticker once, then at you. This fetches his direction frames (about 680 KB) 2 s after the hero mounts, never on Save-Data or below 4G.
- **Finishing:** the marker draws itself behind a word, cards and facts land, skill stickers slap on, screens settle into their frames.
- **How it moves:** CSS view timelines, so the depth effects run on the compositor. A browser without them keeps the same layouts (sticky needs no timeline). Nothing fades reading text.
- **Touch basics, every screen size:** no grey tap flash, no double-tap wait on controls, labels don't select on a long press, and nav and sticker hover states only where there is a real pointer.
- **Measured** (production build, 390 x 844, 4x CPU throttle) on /projects, a project page, home below the bench and About: median and p95 frame 16.7 to 16.8 ms, CLS 0, no repeatable difference from the version before.

## Sharp and alive (25 Dec 2026)

The owner said much of the site had become poor in quality and wanted more creativity and clarity. Measured on a 3x phone: 3D scenes drew at 1.5x (project stages at 1x), his character was a 480 px frame stretched to about 1,500 px, and the footer portrait 1.4x.

- **Bench on phones:** about 2.5x. Before it shows, it times three real frames of the whole scene and steps down (never below 1.5x) on a GPU that can't keep up. The key light's shadow map covers just the table (`area` in `StudioLights`), 3072 px on phones and 4096 on laptops, so shadow edges are smooth. Drawn screens are painted at twice their size.
- **His character is cut out** (`tools/character/cutout`, private): the video's frames enlarged and sharpened with a limit that stops halos (the centre pose averages the video's three near-identical first frames, which cancels WhatsApp's compression noise), his outline from on-device Vision, a cream sticker edge. The card is 15% shorter than he is, so his hair breaks its top edge; the figure is clipped only at the sides and foot (`.hero-cut`). The source video is 848x478: a better copy would sharpen him further.
- **Footer portrait:** the same approved drawing with each tone's outline redrawn at twice the size (`tools/peeps/smooth.mjs`). Re-inking from the photo at that size put specks on his skin; don't.
- **The objects perform** (`act` on a part in `bench/objects.ts`, `perform` in `bench/build.ts`): each shows what its project does. RAYA's orb breathes in its turning rings; a command runs from the board to the bulb; the turbine turns, current flows A to B and messages cross the ESP-NOW arc; the sensor sends and the recording replays; brain waves cross their screen; the scanned model turns. Full pace for the project in focus, a quiet idle at the overview, 30 frames a second when nothing else moves, and only while on screen. The project pages' turning object performs too. Stills, the lab, the spiral and reduced motion show them at rest.
- **Measured** (production build, 390 x 844 at 3x, 4x CPU throttle): the whole bench scroll p50 16.7, p95 16.8 ms, no frame over 34 ms; laptop at 1440 x 900 the same. Not yet measured on a real phone's GPU.

## Job facts (25 Dec 2026)

The owner confirmed his INFINOS internship has ended. Titles and dates on the site match his résumé: Intern, INFINOS Tech, Sep to Dec 2026; Developer Intern, SIMPLEIN SOLUTIONS, Jul to Oct 2026. "Now" is his final-year EV project. They live in `site.now` and `site.previous` (`content/site.ts`) and `experience` (`content/profile.ts`): change all three together, and keep them the same as the résumé.

## Real iPhones (25 Dec 2026)

- **Never gate on `navigator.hardwareConcurrency` alone.** Safari hides it: every iPhone reports 2. The bench's "4 cores or fewer" rule kept the 3D bench off every iPhone from 21 to 25 Dec while every test (Chrome emulation on a many-core Mac) passed. Core count now counts only where `deviceMemory` exists too (Chrome); otherwise the canvas's own GPU timing decides, and a phone over 120 ms a frame gets the list.
- **Test phone work with 2 cores and no `deviceMemory`,** and once with scroll timelines switched off (Safari before iOS 26): `chrome/ScrollMotion.tsx` gives those the same phone motion through ScrollTrigger.

## The finale (25 Dec 2026)

The owner said the footer felt static and asked for different styles. He was shown three moving prototypes (`docs/footer-styles/`, private) and chose "all mix, and creative". `footer/Finale.tsx` plays them as one scene, 100svh tall, around him in ink:

- **The drop:** as it arrives, the nine letters of his name fall in and pile up at his feet (`footer/physics.ts`, a small rotating-box physics: no dependency).
- **The living name:** they spring up behind him as tall letters across the whole width, rising and falling like sound bars, lit cream as they rise. A finger or cursor stretches them; scrolling makes them jump.
- **The orbit:** his eight projects swing in and circle him, in front and behind. Swipe to spin, tap one to bring it round, tap the front one or its card to open it.
- **Press him:** everything tumbles into a heap to grab and throw; after 6.5 s alone it flies back up. So the scene never rests, and needs nobody to touch it.
- **Page scroll always wins:** the stage is `touch-action: pan-y`; only a touch that starts on a fallen piece is taken.
- **The strip** (ink, below): address, Copy, GitHub, LinkedIn, Top, every page and project as plain links (on phones the project links are for keyboards and screen readers: the orbit is the way in), what he's doing now, and the time in Hyderabad. RAYA's chat opens from "Ask RAYA".
- **Cost:** one loop, only on screen; letters on a canvas (crisp when stretched), projects as transformed images, physics only during a drop, resting once the heap settles. Measured at 4x CPU throttle, 390 x 844 at 3x: p95 16.7 ms and no frame over 34 ms in all three acts; laptop at 2x the same.
- **Reduced motion:** one still composition.


## The middle: three acts (26 Dec 2026)

The home page between the bench and the footer. Same orange, cream and ink; each act is something only his site would do.

1. **An idea becomes a product** (`home/hello/IdeaStage.tsx`, `particles.ts`): coloured dots in one WebGL draw call gather into a light bulb, then rebuild as his projects (sampled from `public/bench/*.webp`). Dots part around the pointer and never cross the headline. The section has its full height from the first paint (`data-tall`): growing it mid-scroll rewound the bench tour.
2. **The board** (`home/hello/Board.tsx`, `flaps.ts`, one canvas): his jobs and studies on split flaps; the last row takes the visitor's name (kept in the browser, only used to fill an email subject).
3. **The plug** (`home/HowIBuild.tsx`, `hello/cable.ts`): the section is dark until its circuit is closed by dragging, clicking or pressing Enter on the plug; it plugs itself in after 2.2 untouched seconds, or as soon as it is scrolled past. All text is readable with the power off, and each piece turns dark as the orange edge reaches it.

The nav is one bar with a gliding highlight. New dependency: `motion` (with `clsx`, `tailwind-merge`), used by two beUI pieces (the nav highlight and the voice orb) in `components/motion/` (MIT; keep the notices). Buttons use the site's typeface, not small capitals.

## The hangs (27 Dec 2026)

The owner still felt freezes. Each was found by scrolling whole pages at a steady speed and by acting
like a real visitor (open, read for 9 s, scroll, pause, scroll). Rules that came out of it:

1. **The fast graphics chip.** On a laptop with two chips, waking the fast one freezes the whole browser for about a
   second, and it sleeps again after a few idle seconds. R3F asks for it by default. `src/lib/chip.ts`: phones never ask;
   laptops wake it right after first paint and keep it awake only on `/`, ESP32 and SIMPLEIN, only while the tab shows.
   Every `<Canvas>` states its `powerPreference`.
2. **`resize={STEADY}` on every `<Canvas>`.** R3F's own measuring restarts on each scroll event, so the 3D never opened
   for anyone who scrolled straight away.
3. **No scene draws cold.** Bench: models built one at a time, first uploads one object at a time. Every other scene goes
   through `world/Warm.tsx` behind its still picture. Stages time a real frame and lower their sharpness if it costs
   the chip over 9 ms.
4. **Set-up in slices** with `breathe()` (`src/lib/idle.ts`): the dots, the flip board's letters, the orb.
5. **No opacity on a box with something moving inside.** Lay a veil of the ground colour over it (next-project card).
6. **No `getPointAtLength` in a loop.** The plug's wire is measured by arithmetic.
7. **Phone frame sequences stay packed** until drawn (INFINOS): only nearby frames are decoded, plus every eighth.
8. **Measure fairly.** A phone emulated on this Mac may run on its slow chip. Compare two builds on the same chip.

Known leftovers: the INFINOS bag still drops some frames on a 4x slowed phone (none at normal speed) and has small
50 ms hitches on a laptop. SIMPLEIN can stall once near the footer when emulated on this Mac's slow chip.

## His character, sharp and steady (28 Dec 2026)

The owner said the character was blurry, and that his neck movement and his place on the page stuck at a few points.

- **Sharp:** the source is a 480 px WhatsApp copy drawn at up to 1,400 px. The frames were enlarged 4x on this Mac with Real-ESRGAN (`tools/character/cutout/README.md`, private), and the grain of his stubble and freckles was put back from the video, because the enlarger smooths it away. His features are the video's own. The cut-out was redone at that size: clean curls, cream between them instead of ragged holes.
- **Two sizes of each turn:** a light one for moving and a fine one for the pose he rests in. His canvas matches the screen's real pixels, and shrinks when he's the small card on the bench (a big canvas squeezed to a quarter looked rough).
- **No snapping:** the direct cut from facing you to a full turn is gone from the pose graph. Every turn passes through the frames in between. The video never goes straight from "up" to "up-left", so he crosses that gap by way of looking at you, and only if what he watches stays there for a quarter of a second. On the same scroll the live site made 3 to 5 sudden head jumps; this makes none.
- **He keeps looking:** his aim is worked out again as the page scrolls. It used to be set once, when a project became current, so he stared at where it had been (`bench.lookAt`).
- **His card has its own path** (`placeCard` in `home/Bench.tsx`): one arc from the hero to the bottom-right corner, from the scroll alone. The 3D canvas used to place it, so it stood still until the canvas had loaded, and dipped and wobbled along the bench's edge.
- **Phones:** once he has faded out, he stops drawing, and the tour no longer downloads his turns.
