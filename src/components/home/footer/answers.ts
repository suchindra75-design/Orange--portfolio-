import { site } from "@/content/site";
import { projects } from "@/content/projects";

/**
 * WHAT RAYA SAYS IN THE FOOTER. Scripted replies, written from the site's own data (site.ts,
 * projects.ts), never generated: every claim here is one the project pages already make.
 * Free text is matched to an intent by keywords; anything else gets a polite redirect.
 */

export type Reply = { text: string; cta?: { label: string; href: string; kind: "project" | "mail" | "page" } };
export type Intent = { id: string; ask: string; keys: RegExp; reply: (time: string | null) => Reply };

const email = site.links.find((l) => l.label === "Email")!;
const live = projects.filter((p) => p.status.tone === "live" || p.status.tone === "prelaunch");

export const GREETING: Reply = { text: `Hi, I’m RAYA, ${site.name.split(" ")[0]}’s assistant. Ask me anything about his work.` };

export const INTENTS: Intent[] = [
  {
    id: "reach",
    ask: "How do I reach him?",
    keys: /\b(email|mail|contact|reach|hire|available|availability|talk|message|freelance)\b/i,
    reply: () => ({
      text: `Write to him at ${email.display}. He reads every email himself, so say what you’d like to build.`,
      cta: { label: "Write the email", href: email.href!, kind: "mail" },
    }),
  },
  {
    id: "build",
    ask: "What does he build?",
    keys: /\b(build|built|make|makes|work|projects?|portfolio|does he do)\b/i,
    reply: () => ({
      text: "Software that does things. Me, an assistant that acts on his Mac. The telemetry behind INFINOS’s medical cold bag. An EEG research workstation. A platform that runs many schools. Two EV charging stations that share power. And lights that switch on when he tells me to.",
      cta: { label: "See all eight", href: "/projects", kind: "page" },
    }),
  },
  {
    id: "live",
    ask: "What’s live right now?",
    keys: /\b(live|launched|online|running|try|demo)\b/i,
    reply: () => ({
      text: `${live.map((p) => p.title).join(", ")}. The ESP32 one is my favourite: say “lights on” and it happens.`,
    }),
  },
  {
    id: "raya",
    ask: "Who are you?",
    keys: /\b(raya|yourself)\b|who are you|what are you/i,
    reply: () => ({
      text: "His voice assistant. I open apps, change settings, drive the browser and manage files, and anything risky waits for his Allow. Only his voice can command me.",
      cta: { label: "Meet RAYA", href: "/projects/raya-assistant", kind: "project" },
    }),
  },
  {
    id: "stack",
    ask: "What’s his stack?",
    keys: /\b(stack|tech|tools?|languages?|skills?|framework|python|react)\b/i,
    reply: () => ({ text: "Python, TypeScript and React, Next.js, FastAPI and Express, Postgres, Three.js, Flutter, and ESP32 boards when the software needs to touch the real world." }),
  },
  {
    id: "now",
    ask: "What’s he doing now?",
    keys: /\b(now|job|role|company|current|study|studying|college|student)\b/i,
    reply: () => ({ text: `He’s in the final year of his ${site.education.short} at ${site.education.schoolShort} (${site.education.years}), building two EV charging stations with a team of three. Before that he interned at ${site.previous.map((p) => `${p.company} (${p.period})`).join(" and ")}.` }),
  },
  {
    id: "where",
    ask: "Where is he?",
    keys: /\b(where|location|based|city|time|timezone|india|hyderabad)\b/i,
    reply: (time) => ({ text: `${site.location}.${time ? ` It’s ${time} there right now.` : ""}` }),
  },
];

/** The order the question chips are offered in. */
export const CHIP_ORDER = ["build", "live", "raya", "now", "stack", "where", "reach"];

export function answer(said: string, time: string | null): Reply {
  if (/^\s*(hi|hey|hello|yo|namaste)\b/i.test(said)) return { text: "Hello! Ask me what he builds, what’s live, or how to reach him." };
  const hit = INTENTS.find((i) => i.keys.test(said));
  return hit ? hit.reply(time) : { text: "I only know about his work, I’m afraid. Try one of the questions below, or ask how to reach him." };
}
