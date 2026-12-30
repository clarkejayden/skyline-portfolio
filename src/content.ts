export const site = {
  title: "The Ninety Labs",
  description:
    "Kian Lakhani and Jayden Clarke build games, tools and football software in New York City.",
  instagramHandle: "Instagram @theninetylabs",
  instagramUrl: "https://www.instagram.com/theninetylabs/",
  tagline:
    "Kian Lakhani and Jayden Clarke build games, tools and football software in New York City.",
  heroPeople: "Kian Lakhani and Jayden Clarke",
  scrollHint: "Scroll to fly through the city.",
  noWebglStatus: "New York at night.",
  flightBridge: "Manhattan Bridge",
  flightLiberty: "Statue of Liberty",
  workHeading: "Things we built",
  playersHeading: "Two players",
  guestbookHeading: "Leave a note",
  guestbookBody: "Pick an emoji, then tap the board to pin a sticky note.",
  footerHeading: "Got a game for us?",
  footerCta: "Message us on Instagram",
} as const;

export const placeholders = {
  columbillion: "[LINK TO THE GAME]",
  matchReport: "[LINK WHEN THE REPO IS PUBLIC]",
} as const;

export const projects = {
  match: {
    title: "Match Insights Engine",
    body: "AI that watches a synthetic football match on video, detects events and draws graphics on the footage. It also writes audio description for blind and low-vision fans.",
    note: "Built for the Microsoft x Premier League Inside the Game hackathon.",
    demoUrl: "https://youtu.be/QPqH59TcP6I",
    codeUrl: "https://github.com/KLKH7/the-ninety-labs",
    video: "/media/match.mp4",
    poster: "/media/match.jpg",
    videoLabel: "Football match with score and stats graphics drawn on the footage",
    toggleLabel: "Play or pause the Match Insights Engine demo",
  },
  surfaced: {
    title: "Surfaced",
    body: "Shows local businesses what Google and ChatGPT say about them, who gets picked instead, and what to change. Built with Kuljot Singh.",
    note: "Won the Netlify track at EEG Hack. Finalist in five.",
    tryUrl: "https://surfaced-5byo.netlify.app/",
    codeUrl: "https://github.com/clarkejayden/surfaced",
    video: "/media/surfaced.mp4",
    poster: "/media/surfaced.jpg",
    videoLabel: "Surfaced report showing how often AI recommends a restaurant",
    toggleLabel: "Play or pause the Surfaced demo",
  },
  columbillion: {
    title: "Columbillion",
    body: "A daily Columbia trivia game. Rarer answers take a subway rat higher, from the 116th St platform to the top of Low Library.",
    video: "/media/columbillion.mp4",
    poster: "/media/columbillion.jpg",
    videoLabel: "A cartoon rat climbing subway stairs as trivia answers score points",
    toggleLabel: "Play or pause the Columbillion demo",
  },
  f1: {
    title: "Formula 1 Dashboard",
    body: "Race predictions and win probabilities for every round of the 2026 season, plus tyre wear, sector times and pit strategy.",
    codeUrl: "https://github.com/clarkejayden/formula1-dashboard",
    video: "/media/f1.mp4",
    poster: "/media/f1.jpg",
    videoLabel: "Formula 1 dashboard with win probabilities and sector times",
    toggleLabel: "Play or pause the Formula 1 Dashboard demo",
  },
  matchReport: {
    title: "Match Report Bench",
    body: "Tests how often AI models make things up when they write a football match report.",
    artLabel: "Pixel art of a match report with one line marked wrong",
  },
} as const;

export const players = {
  kian: {
    name: "Kian Lakhani",
    major: "Computer science, maths and philosophy at Columbia",
    role: "Builds software in New York City",
    passion: "Football, and Chelsea",
    bio: "From London. Studies computer science, maths and philosophy at Columbia. Chelsea supporter.",
    portraitLabel:
      "8-bit portrait of Kian: wavy black hair, a big smile, a goatee and a blue football shirt",
    links: [
      { label: "GitHub", href: "https://github.com/KLKH7" },
      { label: "X", href: "https://x.com/kian_lakhani" },
    ],
  },
  jayden: {
    name: "Jayden Clarke",
    major: "Computer science and maths at Columbia",
    role: "Builds agents, models and web apps",
    passion: "Football, and Liverpool",
    bio: "From Jamaica. Studies computer science and maths at Columbia. Builds agents, models and web apps. Liverpool supporter.",
    portraitLabel:
      "8-bit portrait of Jayden: a big afro, glasses, a moustache and a red football shirt with a black, gold and green collar",
    links: [
      { label: "GitHub", href: "https://github.com/clarkejayden" },
      { label: "LinkedIn", href: "https://www.linkedin.com/in/jayden-clarke" },
    ],
  },
} as const;

export const guestbookEmojis = ["⚽", "🗽", "🔥", "❤️", "😂", "👏", "✨", "🎮", "🧠", "🏆"] as const;

export const pitchLabel =
  "A rooftop football pitch in New York at dusk, with two outlined figures, a ball, a goal and a keeper. Drag to turn it.";
