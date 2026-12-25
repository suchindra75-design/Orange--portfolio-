/**
 * PROJECTS — the single source of truth for every project page, the home
 * "Six worlds" index and the /projects collection.
 *
 * Every claim here traces to the owner's code, repositories, live sites or
 * résumé (audited 2026-11-25). Rules:
 *   • Never invent features, numbers, specs or links. Unverified → leave out.
 *   • Simulations and replays are labelled where they are shown.
 *   • `links` are optional: add a repo or live URL only when it is confirmed.
 *
 * To add a project: append an entry (and, for a bespoke world, a folder in
 * src/components/worlds/). Projects without a bespoke world use the generic one.
 */

export type ProjectSlug =
  | "raya-assistant"
  | "esp32-home-automation"
  | "ev-charging-stations"
  | "infinos-website"
  | "infinos-app"
  | "brain-matrix"
  | "simplein-school"
  | "ai-3d-studio";

export type Tone = "live" | "dev" | "concept" | "prelaunch" | "built";

export type Screen = {
  src: string;
  alt: string;
  /** Shown under the image. Say what it is and that it is real. */
  caption: string;
  width: number;
  height: number;
  kind: "screenshot" | "render" | "photo" | "report";
  /** Optional screen recording (MP4) played in place of the still, which becomes its poster. Never autoplays. */
  video?: { src: string; poster: string; width: number; height: number };
};

export type ProjectLink = { kind: "repo" | "live"; url: string; label: string };

export type World = {
  /** Page ground, ink, muted ink, accent, secondary accent. Must stay inside DESIGN.md's palette family (no blue). */
  bg: string;
  ink: string;
  muted: string;
  accent: string;
  accent2: string;
  /** Dark or light ground — drives the nav colour and image treatments. */
  ground: "dark" | "light";
};

export type Project = {
  slug: ProjectSlug;
  /** Two-digit index used in the "Six worlds" index. */
  index: string;
  tier: "main" | "also";
  /** Display title, and a short name for navigation ("next project"). */
  title: string;
  subtitle: string;
  family?: "RAYA" | "INFINOS";
  category: string;
  status: { label: string; tone: Tone };
  role: string;
  /** One sentence — the plate and the hero. */
  oneLine: string;
  /** What makes it interesting, in one short line. */
  hook: string;
  /** The problem or idea behind it. */
  idea: string;
  /** What the owner personally built. */
  built: string[];
  /** Important features and functionality (of the system). */
  features: { title: string; body: string }[];
  screens: Screen[];
  stack: string[];
  links: ProjectLink[];
  /** Credits and honesty notes, shown near the end of the page. */
  notes: string[];
  /** "In 8 seconds": the four answers a reviewer looks for first (status comes from `status`). */
  eight: { what: string; did: string; hard: string; changed: string };
  /** Up to three headline numbers, each verifiable from the project's own sources. */
  numbers?: { value: string; label: string }[];
  /** Image used where a still is needed (OG, /projects fallback, no-JS). */
  cover: { src: string; focus: number } | null;
  world: World;
};

const GH = "https://github.com/suchindra75-design";

export const projects: Project[] = [
  {
    slug: "raya-assistant",
    index: "01",
    tier: "main",
    title: "RAYA",
    subtitle: "Personal AI assistant",
    family: "RAYA",
    category: "AI assistant · computer control",
    status: { label: "Personal build · in active development", tone: "dev" },
    role: "Design & development (AI-assisted)",
    oneLine:
      "My voice-first personal assistant. It doesn’t just answer: it opens apps, changes settings, drives the browser and manages files on my Mac.",
    hook: "Only my voice can command it, and anything risky waits for my Allow.",
    idea:
      "Most AI assistants live in a chat box. I wanted one that lives on the computer: you talk to it like a person and it does the work. An assistant that can click and type for you also has to know when to stop and ask, so safety had to be part of the design, not an afterthought.",
    built: [
      "An approval gate: risky actions (sending messages, writing or deleting files, running code, shutting down) appear as an on-screen Allow / Deny card, and if nobody answers, the action doesn’t run.",
      "A personal voice gate: local speaker verification decides whether an utterance is mine before anything reaches the model, so a TV or another person in the room can’t command it.",
      "A new audio engine with echo cancellation, noise suppression, speech-gated gain and voice-activity detection, benchmarked under background noise.",
      "A hardened phone remote: HTTPS on the local network, QR pairing and encrypted commands.",
      "A complete interface redesign: a conversation panel with live tool rows and a settings sheet, first in “Graphite & Silver”, now in a colourful “Twilight” theme.",
      "RAYA in person: an animated character at the centre of the window whose face and pose follow the real app state. She sleeps, cups her ear while you talk, thinks with a hand on her chin, taps a holographic screen while she works in your apps, and her mouth moves with her own voice. Her eyes follow your cursor, a click pats her and a double-click makes her wave. She honours the Mac’s Reduce Motion setting.",
    ],
    features: [
      { title: "A real-time voice conversation", body: "One Gemini Live session hears you, reasons, calls tools and answers out loud. Typed instructions go into the same session." },
      { title: "It acts on the computer", body: "About twenty tools: open apps; system settings such as volume, brightness, windows, dark mode and Wi-Fi; keyboard and mouse, including a click guided by what’s on screen; and the browser through Playwright." },
      { title: "Files, reminders, messages", body: "Lists, moves, renames and organises files (deletes go to the Trash), schedules native reminders, sends messages and searches the web." },
      { title: "It can see", body: "Screen and webcam vision let it answer questions about what’s in front of you." },
      { title: "Reading is not obeying", body: "Text it reads from web pages and files is treated as data, not instructions: a guardrail against prompt injection." },
    ],
    screens: [
      {
        src: "/work/raya-assistant/raya-character.jpg",
        alt: "RAYA’s window: the animated character on a teal stage, tapping a holographic screen labelled “Gmail · draft to Maya” while the conversation shows the request",
        caption: "Real recording of RAYA’s window, edited into a 45-second film with music (scripted demo). Play it to see her draft and send an e-mail, send a WhatsApp message and put music on YouTube.",
        width: 1600,
        height: 1000,
        kind: "screenshot",
        video: { src: "/work/raya-assistant/raya-promo.mp4", poster: "/work/raya-assistant/raya-promo-poster.jpg", width: 1920, height: 1080 },
      },
      {
        src: "/work/raya-assistant/raya-acting.jpg",
        alt: "RAYA’s approval card “Send an e-mail from Gmail”, showing the drafted mail to Maya (subject “Launch notes”) with Deny and Send buttons",
        caption: "Real screenshot (scripted demo): before anything is sent, RAYA shows the draft on an approval card you can edit, then waits for “send it” or a click.",
        width: 1600,
        height: 1000,
        kind: "screenshot",
      },
      {
        src: "/work/raya.jpg",
        alt: "RAYA’s earlier Graphite & Silver window with its Settings sheet open on General",
        caption: "Real screenshot: the earlier Graphite & Silver design, Settings sheet open.",
        width: 1600,
        height: 1000,
        kind: "screenshot",
      },
    ],
    stack: ["Python", "PyQt6", "Gemini Live API", "WebRTC audio processing", "sherpa-onnx (speaker verification)", "Playwright", "pyautogui", "FastAPI"],
    links: [{ kind: "repo", url: `${GH}/RAYA`, label: "Source on GitHub" }],
    notes: [
      "Approval covers the risky actions listed above. Opening apps and plain keyboard or mouse input run without a prompt.",
      "Built with Claude as a coding partner.",
      "The film and screenshots are the real app window driven by a script: the voices are macOS text-to-speech, and the e-mail, WhatsApp and YouTube steps are staged (no app was opened and nothing was sent; Maya and Sam are example contacts). Its music was generated with Google’s Lyria RealTime.",
      "Credit, as its licence asks: RAYA’s tool modules and Gemini Live loop started from MARK XLIX by FatihMakes (CC BY-NC 4.0). Everything under “What I built” is mine.",
    ],
    eight: { what: "A personal assistant that acts on my Mac: apps, settings, keyboard and mouse, browser, files.", did: "The approval gate, the voice gate, the audio engine, the phone-remote hardening and the animated UI.", hard: "Letting an AI click and type for you, safely: risky actions have to stop and ask.", changed: "Only my voice reaches the model, and nothing risky runs without my Allow." },
    numbers: [{ value: "~20", label: "Tools on the computer" }, { value: "2", label: "Safety gates" }, { value: "1", label: "Voice it obeys" }],
    cover: { src: "/work/raya-assistant/raya-character.jpg", focus: 0.4 },
    world: { bg: "#17151A", ink: "#ECE8EE", muted: "#9C97A2", accent: "#FFB26B", accent2: "#C9C6CC", ground: "dark" },
  },
  {
    slug: "esp32-home-automation",
    index: "02",
    tier: "main",
    title: "ESP32 Home Automation System",
    subtitle: "Smart-home automation",
    category: "Home automation · ESP32",
    status: { label: "Live · driven by RAYA", tone: "live" },
    role: "Design & development",
    oneLine: "Tell RAYA “turn on the lights” and an ESP32 controller switches the real appliance. It’s live, wired into my own assistant.",
    hook: "One sentence instead of one app per device.",
    idea:
      "Switching a light, a fan or a TV shouldn’t need a different app for each. A plain instruction, spoken or typed, should be enough: it is interpreted into a device and a state, and a control signal goes to a microcontroller wired to the appliance.",
    built: [
      "An ESP32 home-automation controller with a two-channel relay, written in Embedded C.",
      "Linked to RAYA, my voice assistant: a spoken instruction becomes a device and a state, and RAYA sends the control signal to the board.",
      "The room on this page recreates that flow in your browser. At home, the same sentence switches real appliances.",
    ],
    features: [
      { title: "Plain language in", body: "“Turn on the lights”, “switch off the fan”, “turn everything off”: one sentence, spoken or typed." },
      { title: "Interpretation", body: "The instruction becomes a device and a state, for example { device: lights, state: on }." },
      { title: "A signal to the controller", body: "RAYA sends the control instruction to the ESP32." },
      { title: "The appliance responds", body: "The relays switch the connected appliance. One instruction can change several devices." },
    ],
    screens: [],
    stack: ["ESP32", "Embedded C", "Relay module"],
    links: [],
    notes: [
      "The room on this page runs in your browser and doesn’t reach my hardware. The firmware isn’t public yet.",
    ],
    eight: { what: "Plain-language control of lights, fans and TVs, through RAYA and an ESP32.", did: "The ESP32 two-channel relay controller in Embedded C, and the link that lets RAYA drive it.", hard: "Turning loose language into a device and a state, reliably.", changed: "Live: RAYA drives it, so one spoken sentence switches real lights and fans." },
    numbers: [{ value: "1", label: "Sentence per command" }, { value: "2", label: "Relay channels" }],
    cover: null,
    world: { bg: "#1E1117", ink: "#F2E9DD", muted: "#A8968C", accent: "#FFD9A0", accent2: "#5FB8A0", ground: "dark" },
  },
  {
    slug: "ev-charging-stations",
    index: "03",
    tier: "main",
    title: "Hybrid EV Charging Stations",
    subtitle: "Two stations that share power",
    category: "EV charging · Battery management · ESP32",
    status: { label: "In progress · major project", tone: "dev" },
    role: "Team of three · final-year major project, CBIT",
    oneLine: "Two EV charging stations that run on solar, wind and piezoelectric energy, watch their own batteries, and send power to each other when one runs low.",
    hook: "When one station runs low, the other one helps, and they agree on it without a router.",
    idea:
      "Charging stations lean on the grid, and solar and wind come and go. Two neighbouring stations can cover for each other: each harvests its own renewable energy into a protected battery, and when one runs short, the other shares power with it. They decide over a direct wireless link between the two controllers, with no Wi-Fi router in between.",
    built: [
      "Three sources per station: a solar panel through a UC3843 DC-DC converter with an IRFZ44N switch, a small wind turbine through a 10 A Schottky bridge rectifier, and piezoelectric discs under a speed breaker.",
      "Storage: a 3S1P pack of 18650 lithium-ion cells (11.1 V nominal, 12.6 V full) behind a 3S BMS, charged by a 12.6 V constant-current, constant-voltage stage.",
      "An ESP32 in each station reads the pack’s voltage, current, temperature and state of charge, and shows them on the station’s display.",
      "The two ESP32s talk over ESP-NOW and decide when one station donates power to the other through a protected, current-limited DC-DC link.",
    ],
    features: [
      { title: "Three renewable sources", body: "Solar is the main source. Wind adds power where the site has it. Piezo discs under a speed breaker add a little from passing vehicles, and an LED shows when they generate." },
      { title: "A protected battery", body: "Each 3S pack sits behind a BMS that guards against overcharge, overdischarge, overcurrent and short circuits, and charges through a proper CC/CV stage: the BMS doesn’t replace the charger." },
      { title: "State of charge, not just voltage", body: "Voltage alone misleads under load, so the ESP32 estimates the charge by counting the current in and out, calibrated and corrected by voltage." },
      { title: "A station that asks for help", body: "Below a request level (30% in the design), a station asks its neighbour over ESP-NOW. The neighbour gives only above its own level (70%), after checking its voltage, temperature and BMS." },
      { title: "Sharing that stays safe", body: "Two packs are never tied straight together. Power moves through a current-limited DC-DC stage, and it stops at the target, at the donor’s reserve, if the link drops or on any fault." },
    ],
    screens: [
      { src: "/work/ev-charging-stations/render-front.webp", alt: "3D render of the two charging stations: solar canopies, a wind turbine, a speed breaker with piezo discs, and the battery and sharing link between them", caption: "3D render of the design, not a photo of the prototype: Station A (donor, 85%) sharing power with Station B (20%).", width: 1600, height: 1000, kind: "render" },
      { src: "/work/ev-charging-stations/render-top.webp", alt: "3D render from above: the two stations, their panels, the battery pack and the DC link between them", caption: "3D render from above: each station’s sources feed its own battery; the sharing link runs between them.", width: 1600, height: 1000, kind: "render" },
      { src: "/work/ev-charging-stations/render-side.webp", alt: "3D render from the side, showing the wind turbine, the battery pack with its BMS board and the ESP-NOW link", caption: "3D render, side view: the wind turbine, the 3S pack with its BMS, and the ESP-NOW link between the controllers.", width: 1600, height: 1000, kind: "render" },
    ],
    stack: ["ESP32", "ESP-NOW", "18650 Li-ion (3S1P)", "3S BMS", "UC3843 DC-DC", "IRFZ44N", "INA219 / INA226", "Schottky rectifiers"],
    links: [],
    notes: [
      "A final-year major project at CBIT, by a team of three under faculty guidance. Part 1, the design and its review, is done; the stations are being built and tested in Part 2.",
      "The figures on this page are design values from our Part 1 report, not measurements yet.",
      "The pictures are 3D renders of the design, not photos of the prototype. The prototype powers a small demonstration load that stands in for an EV, not a real car.",
      "The energy-sharing demo runs the planned logic in your browser, with the example thresholds from the report.",
    ],
    eight: { what: "Two renewable-powered EV charging stations that monitor their batteries and share power with each other.", did: "A three-person team: the sources, the protected battery, ESP32 monitoring and the station-to-station sharing logic.", hard: "Moving energy between two batteries safely: never directly in parallel, always current-limited, stopping on any fault.", changed: "Part 1 design reviewed in October 2026; the prototype is being built and tested." },
    numbers: [{ value: "3", label: "Renewable sources per station" }, { value: "11.1 V", label: "3S Li-ion pack, nominal" }, { value: "27.75 Wh", label: "Stored per station (design)" }],
    cover: { src: "/work/ev-charging-stations/render-front.webp", focus: 0.5 },
    world: { bg: "#141912", ink: "#F2E9DD", muted: "#A39C8E", accent: "#F2C14E", accent2: "#5FB8A0", ground: "dark" },
  },
  {
    slug: "infinos-website",
    index: "04",
    tier: "main",
    title: "INFINOS",
    subtitle: "Product website",
    family: "INFINOS",
    category: "Product website · 3D storytelling",
    status: { label: "Live", tone: "live" },
    role: "Design & development, internship at INFINOS Tech",
    oneLine:
      "A scroll-driven product story for INFINOS Tech’s Pro Dual-Chamber Bag, with photoreal renders that hand over to a live, rotatable 3D model.",
    hook: "The only references were 13 photographs, so the bag was rebuilt procedurally in Blender and checked against them.",
    idea:
      "Explain a temperature-controlled transport bag before anyone has held one, beautifully, without claiming anything that hasn’t been tested yet.",
    built: [
      "Eight scroll chapters that combine Blender Cycles frame sequences with a live React Three Fiber model of the bag.",
      "A Blender Python generator that produces both the 3D model and the render frames, validated side by side against the product photographs.",
      "A 360° product viewer with preset views and full screen, plus a coolant showcase with an organic / inorganic / eutectic selector.",
      "Separate phone compositions for every chapter, plus performance work for phones.",
      "A fact-status system that keeps unverified product claims off the page.",
    ],
    features: [
      { title: "Renders that become a model", body: "Pre-rendered photoreal sequences cross-fade into a live model you can drag, open and explode into labelled layers." },
      { title: "Two zones, explained", body: "The story walks through the bag’s two temperature zones, its coolant and its sample racks, chapter by chapter." },
      { title: "Honest by construction", body: "Specs that aren’t confirmed stay unpublished. The site itself says which capabilities still await validation." },
    ],
    screens: [
      {
        src: "/work/infinos-website.jpg",
        alt: "The INFINOS website's 3D bag model with the 360° view control",
        caption: "Real screenshot: the live site’s 3D model view.",
        width: 1600,
        height: 1000,
        kind: "screenshot",
      },
    ],
    stack: ["Next.js 15", "React 19", "TypeScript", "three.js", "React Three Fiber", "GSAP", "Lenis", "Blender Python + Cycles", "gltf-transform", "Vercel"],
    links: [
      { kind: "live", url: "https://infinoswebsite.vercel.app", label: "Visit the live site" },
      { kind: "repo", url: `${GH}/INFINOS-WEBSITE`, label: "Source on GitHub" },
    ],
    notes: [
      "Product facts here are quoted from the live site. Specifications not published there (dimensions, hold times, certifications) are deliberately left out.",
      "The 3D model is a reconstruction from photographs, not manufacturer CAD. Product imagery © INFINOS Tech.",
    ],
    eight: { what: "A scroll-driven product story for INFINOS Tech’s Pro Dual-Chamber Bag.", did: "Design and development: Blender-rendered sequences, a live R3F model, the 360° viewer, phone compositions.", hard: "Building an accurate 3D bag from only 13 photographs, and keeping unverified specs off the page.", changed: "The bag can be explained, and turned in your hand, before anyone has held one." },
    numbers: [{ value: "13", label: "Reference photographs" }, { value: "8", label: "Scroll chapters" }, { value: "360°", label: "Product viewer" }],
    cover: { src: "/work/infinos-website.jpg", focus: 0.5 },
    world: { bg: "#F2E9DD", ink: "#1A1216", muted: "#6E625C", accent: "#B8322B", accent2: "#5FB8A0", ground: "light" },
  },
  {
    slug: "infinos-app",
    index: "05",
    tier: "main",
    title: "INFINOS Telemetry",
    subtitle: "Monitoring platform",
    family: "INFINOS",
    category: "Full-stack app · IoT telemetry",
    status: { label: "Built · hosted demo offline", tone: "built" },
    role: "Full-stack development, internship at INFINOS Tech",
    oneLine:
      "The software behind the bag. Every compartment’s temperature is synced from the device’s cloud channel, stored, checked against thresholds and turned into audit reports, on the web and on a phone.",
    hook: "A background worker turns a stream of raw sensor fields into history, alerts and a PDF audit trail.",
    idea:
      "A temperature-controlled bag is only trustworthy if someone can see what happened inside it: per bag, over time, with an alert when a compartment drifts and a report that proves the journey.",
    built: [
      "An Express + Prisma / PostgreSQL backend whose worker syncs each registered bag’s ThingSpeak channel into the database.",
      "Field-agnostic telemetry: the app discovers each channel’s field labels and shows them as they are.",
      "Threshold alerts with warning and critical severity, auto-resolve and manual resolve, per-device thresholds and an offline timeout.",
      "CSV and PDF audit exports, roles (admin, operator, viewer) with JWT and rate-limited sign-in, and read keys stored encrypted.",
      "A React dashboard (Dashboard, Devices, Analytics, Alerts, claim-a-bag, 15-second refresh) with hand-built SVG charts.",
      "A Flutter app with Dashboard, Devices, Telemetry, Analytics and Alerts tabs and local alert notifications.",
      "Beyond the software, I worked on the bag’s electronics and circuit design: an ESP32, digital temperature sensors and an onboard display (the firmware isn’t in these repositories).",
    ],
    features: [
      { title: "Device → cloud → platform", body: "Sensors publish to a ThingSpeak channel. The backend pulls it on a schedule and keeps the history in Postgres." },
      { title: "Alerts that close themselves", body: "Readings are checked against each bag’s thresholds. Alerts escalate by severity and resolve when the compartment recovers." },
      { title: "Proof of the journey", body: "Every bag can export its readings as CSV or as a generated PDF audit report." },
      { title: "Web and phone", body: "The same backend serves the web dashboard and the Flutter app. The phone never talks to ThingSpeak directly." },
    ],
    screens: [
      {
        src: "/work/smart-bag.jpg",
        alt: "The INFINOS telemetry web dashboard showing a bag's live readings and alerts",
        caption: "Real screenshot: the web dashboard.",
        width: 1600,
        height: 1000,
        kind: "screenshot",
      },
    ],
    stack: ["TypeScript", "Node.js / Express", "Prisma", "PostgreSQL", "JWT", "Zod", "React 19", "Vite", "Tailwind CSS", "Flutter", "ThingSpeak API"],
    links: [{ kind: "repo", url: `${GH}/INFINOS-APP`, label: "Source on GitHub" }],
    notes: [
      "The bag’s data channel is private and the hosted demo’s database is offline, so nothing on this page is live. Any trace shown is replayed from data the app recorded, and is labelled as such.",
    ],
    eight: { what: "The monitoring platform behind the bag: per-bag history, threshold alerts and audit reports.", did: "The Express + Postgres backend and sync worker, the React dashboard and the Flutter app.", hard: "Turning a stream of raw, unlabelled sensor fields into trustworthy history and alerts.", changed: "Every journey can be proved with a CSV or a generated PDF audit report." },
    numbers: [{ value: "365", label: "Readings in one recorded report" }, { value: "3", label: "Roles: admin, operator, viewer" }],
    cover: { src: "/work/smart-bag.jpg", focus: 0.35 },
    world: { bg: "#120A0F", ink: "#F2E9DD", muted: "#A8968C", accent: "#5FB8A0", accent2: "#FFB26B", ground: "dark" },
  },
  {
    slug: "brain-matrix",
    index: "06",
    tier: "main",
    title: "Brain Matrix",
    subtitle: "EEG research workstation",
    category: "Biosignal app · Bluetooth LE",
    status: { label: "Live · research use", tone: "live" },
    role: "Full-stack development, internship at INFINOS Tech",
    oneLine:
      "A workstation for a Bluetooth EEG sleep mask: live brain and eye-movement signals, the full cloud history and correctly timed reports, on the web and on Android.",
    hook: "The cloud sends a packet about every 20 seconds. Bluetooth streams about 250 samples a second. The app speaks both.",
    idea:
      "A sleep-monitoring mask records EEG and EOG, but its cloud telemetry only gives a slow summary. Researchers needed to see the signal live, check it, and share recordings with the gaps and timing preserved.",
    built: [
      "Bluetooth LE streaming from the mask over the Nordic UART service, with a fragment-safe parser that survives split packets.",
      "A 30-second ring buffer at a nominal 256 Hz, with gap detection and a measured receive rate.",
      "A Live EEG oscilloscope that switches between the cloud channel and Bluetooth, with 5, 10 and 30-second windows.",
      "An Express backend that pages through the full cloud history with caching and rate limiting.",
      "PDF reports, CSV and a custom CSB archive, with timestamps kept in UTC and real gaps left visible.",
      "An Android app through Capacitor, with export and share tested on a physical device.",
    ],
    features: [
      { title: "Six channels", body: "EEG, EOG, eye movements, EEG artefacts, sample count and recording time." },
      { title: "Live and historical", body: "Overview, Live EEG, History and Data Table views over the same recordings." },
      { title: "Readable at any length", body: "Min-max decimation and percentile scaling keep long recordings fast to draw without hiding spikes." },
      { title: "Reports you can trust", body: "Exports preserve timing and gaps, and every surface is marked research-use-only." },
    ],
    screens: [
      {
        src: "/work/brain-matrix.jpg",
        alt: "Brain Matrix's Live EEG view with stacked EEG, EOG and eye-movement traces",
        caption: "Real screenshot: the Live EEG view.",
        width: 1600,
        height: 1000,
        kind: "screenshot",
      },
    ],
    stack: ["React 19", "TypeScript", "Vite", "Tailwind CSS 4", "Express", "ThingSpeak API", "Capacitor 8", "Bluetooth LE", "jsPDF", "Canvas"],
    links: [
      { kind: "live", url: "https://dfghj-1.onrender.com", label: "Open the workstation" },
      { kind: "repo", url: `${GH}/Brain-matrix-App`, label: "Source on GitHub" },
    ],
    notes: [
      "Research use only: not a medical or diagnostic tool. The app does no sleep staging or spectral analysis.",
      "Bluetooth data feeds the live view. History and reports come from the cloud channel. The mask hardware isn’t my work; the app pairs with it.",
    ],
    eight: { what: "A research workstation for a Bluetooth EEG sleep mask, on the web and Android.", did: "BLE streaming and parsing, the ring buffer, the Live EEG view, the history backend and timed exports.", hard: "Two data paths at very different speeds: a cloud packet every ~20 s, Bluetooth at ~250 Hz.", changed: "Researchers can watch the signal live and share recordings with timing and gaps preserved." },
    numbers: [{ value: "~250 Hz", label: "Live Bluetooth stream" }, { value: "6", label: "Telemetry channels" }, { value: "30 s", label: "Ring buffer" }],
    cover: { src: "/work/brain-matrix.jpg", focus: 0.4 },
    world: { bg: "#EFE6D6", ink: "#1A1216", muted: "#6E625C", accent: "#7A2430", accent2: "#3F8F7C", ground: "light" },
  },
  {
    slug: "simplein-school",
    index: "07",
    tier: "main",
    title: "SIMPLEIN School",
    subtitle: "School ERP",
    category: "Multi-tenant SaaS · full stack",
    status: { label: "Pre-launch · demo live", tone: "prelaunch" },
    role: "Full-stack development, internship at SIMPLEIN SOLUTIONS",
    oneLine: "One platform for many schools: four role portals, 129 API operations and a database that keeps every school’s data apart.",
    hook: "Tenant isolation is enforced in Postgres itself and tested with hundreds of pgTAP assertions.",
    idea:
      "Schools run on spreadsheets and paper. One shared platform should serve many of them, with each school’s data sealed off and each role seeing only what it should.",
    built: [
      "Multi-tenancy: every tenant table carries its school, row-level security enforces it, and the API takes the school only from the session.",
      "Four portals: school admin, teacher, parent and student.",
      "Modules: people with Excel import, attendance, exams, marks and grades, report cards with PDF, timetable, homework, notices and notifications, fee tracking with maker-checker verification, and a student portal with promotions and past papers.",
      "A versioned REST API: 129 operations under /api/v1 with a generated OpenAPI spec.",
      "35 tables with row-level security on every one and 121 policies, plus rate limiting and security headers.",
      "Tests: recorded runs passed unit 389/389, integration 49/49, pgTAP 288/288 and a smoke crawl of 80/80.",
    ],
    features: [
      { title: "Sealed schools", body: "A teacher sees their sections, a parent sees their children, a student sees themselves, and no school ever sees another." },
      { title: "Fees with a second pair of eyes", body: "Payments are recorded unverified and confirmed by a different admin. Nothing is deleted, and everything is audited." },
      { title: "Report cards", body: "Marks and grades roll up into generated PDF report cards." },
    ],
    screens: [
      {
        src: "/work/simplein-school.jpg",
        alt: "The demo school's public landing page with portals for each role",
        caption: "Real screenshot: the demo deployment’s public site (a fictional school).",
        width: 1600,
        height: 1000,
        kind: "screenshot",
      },
    ],
    stack: ["Next.js 15", "React 19", "TypeScript", "Tailwind CSS 4", "Supabase (Postgres, RLS, Auth, Storage)", "Zod", "Vitest", "pgTAP", "pdf-lib", "SheetJS", "Vercel"],
    links: [
      { kind: "live", url: "https://simplein-school-demo.vercel.app", label: "Open the demo" },
    ],
    notes: [
      "Pre-launch: the demo is a staging deployment with a fictional school. Production isn’t live, and no real school uses it yet.",
    ],
    eight: { what: "A multi-tenant school ERP: one platform for many schools, four role portals.", did: "Full stack: the tenancy model, the API, the modules, the row-level security and the tests.", hard: "Keeping every school’s data sealed apart, enforced in the database, not just the app.", changed: "Pre-launch: the staging demo runs end to end across all four roles." },
    numbers: [{ value: "129", label: "API operations" }, { value: "121", label: "Row-level security policies" }, { value: "288/288", label: "pgTAP assertions, recorded run" }],
    cover: { src: "/work/simplein-school.jpg", focus: 0.3 },
    world: { bg: "#E8DFD0", ink: "#1A1216", muted: "#6E625C", accent: "#B5573A", accent2: "#3F8F7C", ground: "light" },
  },
  {
    slug: "ai-3d-studio",
    index: "08",
    tier: "also",
    title: "AI 3D Studio",
    subtitle: "Image-to-3D studio",
    category: "Local-first 3D pipeline",
    status: { label: "Release candidate", tone: "built" },
    role: "Design & development",
    oneLine: "An open-source, local-first studio that turns one photo, or a full photo set of a real object, into an inspectable, exportable 3D model.",
    hook: "Photogrammetry and AI generation in one workspace, running on your own machine.",
    idea: "Most image-to-3D tools are cloud-only black boxes. This one runs on your own machine, with the AI providers you choose.",
    built: [
      "Projects, photo upload with per-photo quality analysis, and a capture assistant.",
      "A generation pipeline with jobs, live progress and consent, plus local photogrammetry with COLMAP and an optional local TripoSR engine.",
      "A 3D workspace: viewer, inspection, transforms, materials, undo / redo and versions, with verified exports.",
    ],
    features: [
      { title: "Web and desktop", body: "A FastAPI backend and local engine. A Next.js web app and a Tauri desktop app share the same UI packages." },
    ],
    screens: [
      { src: "/work/ai-3d-studio.jpg", alt: "AI 3D Studio's new-project screen", caption: "Real screenshot: the new-project screen.", width: 1600, height: 1000, kind: "screenshot" },
    ],
    stack: ["Python", "FastAPI", "Next.js", "Tauri", "COLMAP", "TripoSR", "Three.js", "Blender"],
    links: [{ kind: "repo", url: `${GH}/3d-ai-studio`, label: "Source on GitHub" }],
    notes: ["Cloud adapters exist but haven’t yet been run against the paid services. Desktop builds are unsigned."],
    eight: { what: "A local-first studio that turns photos of a real object into an exportable 3D model.", did: "Design and development: the pipeline, photogrammetry, local AI generation and the 3D workspace.", hard: "Making image-to-3D work on your own machine, not only in the cloud.", changed: "A release candidate: all seven roadmap phases implemented." },
    cover: { src: "/work/ai-3d-studio.jpg", focus: 0.3 },
    world: { bg: "#1A1216", ink: "#F2E9DD", muted: "#A8968C", accent: "#FFB26B", accent2: "#5FB8A0", ground: "dark" },
  },
];

export const mainProjects = projects.filter((p) => p.tier === "main");
export const alsoBuilt = projects.filter((p) => p.tier === "also");
export const projectBySlug = (slug: string) => projects.find((p) => p.slug === slug);

/** The next project in reading order (wraps around). */
export function nextProject(slug: ProjectSlug) {
  const i = projects.findIndex((p) => p.slug === slug);
  return projects[(i + 1) % projects.length];
}

/** Old /work/:slug routes → new /projects/:slug (see next.config.ts redirects). */
export const legacySlugs: Record<string, ProjectSlug> = {
  raya: "raya-assistant",
  "infinos-smart-bag": "infinos-app",
  "infinos-website": "infinos-website",
  "brain-matrix": "brain-matrix",
  "simplein-school": "simplein-school",
  "ai-3d-studio": "ai-3d-studio",
};
