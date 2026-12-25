/**
 * Identity & contact — the single source of truth for who this site is about.
 * Sourced from the owner's résumé and GitHub profile. Anything still `null`
 * renders as "pending" (never as a working link).
 */

export type ContactLink = {
  label: string;
  /** Full URL (mailto:, https:). `null` renders a non-interactive "pending" row. */
  href: string | null;
  /** What the visitor sees, e.g. a handle or address. */
  display: string | null;
};

const links: ContactLink[] = [
  { label: "Email", href: "mailto:suchindra75@gmail.com", display: "suchindra75@gmail.com" },
  { label: "GitHub", href: "https://github.com/suchindra75-design", display: "suchindra75-design" },
  { label: "LinkedIn", href: "https://linkedin.com/in/suchindra-denduluri", display: "in/suchindra-denduluri" },
];

export const site = {
  /** Display name used across the UI. */
  name: "Suchindra Denduluri",
  fullName: "Lakshmi Narayana Suchindra Denduluri",
  initials: "SD",
  role: "Full Stack Developer",
  location: "Hyderabad, India",
  /** What he is doing now, and his past jobs with their real titles and dates: keep them the same as his résumé. */
  now: { doing: "Building EV charging stations, my final-year project", label: "Final-year EEE, CBIT", badge: "CBIT · Final year" },
  previous: [
    { company: "INFINOS Tech", role: "Intern", period: "Sep\u00a0–\u00a0Dec\u00a02026" },
    { company: "SIMPLEIN SOLUTIONS", role: "Developer Intern", period: "Jul\u00a0–\u00a0Oct\u00a02026" },
  ],
  education: {
    degree: "B.E. Electrical & Electronics Engineering",
    short: "B.E. EEE",
    school: "Chaitanya Bharathi Institute of Technology (CBIT)",
    schoolShort: "CBIT, Hyderabad",
    years: "2023–2027",
  },
  /** The deployed URL (canonical links, sitemap, share images): the Vercel production domain. */
  url: "https://suchindra-denduluri.vercel.app",
  description:
    "Suchindra Denduluri builds software products, AI assistants, automation and hardware-connected apps: a voice assistant that acts on his computer, telemetry platforms, an EEG workstation and a multi-tenant school ERP.",
  /** AI-assisted development tools in daily use. */
  aiTools: ["Claude", "ChatGPT", "Antigravity", "OpenCode"],
  github: "https://github.com/suchindra75-design",
  links,
  /** Primary navigation. */
  nav: [
    { href: "/projects", label: "Projects" },
    { href: "/about", label: "About" },
    { href: "/lab", label: "Lab" },
    { href: "/contact", label: "Contact" },
  ],
} as const;
