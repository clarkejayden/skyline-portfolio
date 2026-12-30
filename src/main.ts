import "./style.css";
import { guestbookEmojis, placeholders, players, projects, site } from "./content.ts";
import { startCity, type CityHandle } from "./city.ts";
import { startDemos, syncDemoMotion } from "./demos.ts";
import { startGuestbook, type GuestbookHandle } from "./guestbook.ts";
import { startNav } from "./nav.ts";
import { startMatchReport, startPortraits } from "./portraits.ts";

function requireElement<T extends Element>(selector: string): T {
  const element = document.querySelector(selector);
  if (!element) throw new Error(`Missing ${selector}`);
  return element as T;
}

function setText(selector: string, value: string): void {
  requireElement(selector).textContent = value;
}

function setHref(selector: string, value: string): void {
  requireElement<HTMLAnchorElement>(selector).href = value;
}

const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
const reducedMotion = (): boolean => motion.matches;

document.title = site.title;
setText("#instagram", site.instagramHandle);
setHref("#instagram", site.instagramUrl);
setText("#hero-people", site.heroPeople);
setText("#tagline", site.tagline);
setText("#work-heading", site.workHeading);
setText("#players-heading", site.playersHeading);
setText("#guestbook-heading", site.guestbookHeading);
setText("#guestbook-body", site.guestbookBody);
setText("#hello-heading", site.footerHeading);
setText("#hello-cta", site.footerCta);
setHref("#hello-cta", site.instagramUrl);
setText("#scroll-hint", site.scrollHint);

setText("#match-title", projects.match.title);
setText("#match-body", projects.match.body);
setText("#match-note", projects.match.note);
setHref("#match-demo", projects.match.demoUrl);
setHref("#match-code", projects.match.codeUrl);

setText("#surfaced-title", projects.surfaced.title);
setText("#surfaced-body", projects.surfaced.body);
setText("#surfaced-note", projects.surfaced.note);
setHref("#surfaced-try", projects.surfaced.tryUrl);
setHref("#surfaced-code", projects.surfaced.codeUrl);

setText("#columbillion-title", projects.columbillion.title);
setText("#columbillion-body", projects.columbillion.body);
setText("#columbillion-link", placeholders.columbillion);

setText("#f1-title", projects.f1.title);
setText("#f1-body", projects.f1.body);
setHref("#f1-code", projects.f1.codeUrl);

setText("#bench-title", projects.matchReport.title);
setText("#bench-body", projects.matchReport.body);
setText("#bench-link", placeholders.matchReport);

setText("#kian-name", players.kian.name);
setText("#kian-major", players.kian.major);
setText("#kian-role", players.kian.role);
setText("#kian-passion", players.kian.passion);
setText("#kian-bio", players.kian.bio);
setHref("#kian-github", players.kian.links[0].href);
setHref("#kian-x", players.kian.links[1].href);
setText("#jayden-name", players.jayden.name);
setText("#jayden-major", players.jayden.major);
setText("#jayden-role", players.jayden.role);
setText("#jayden-passion", players.jayden.passion);
setText("#jayden-bio", players.jayden.bio);
setHref("#jayden-github", players.jayden.links[0].href);
setHref("#jayden-linkedin", players.jayden.links[1].href);

const cityCanvas = requireElement<HTMLCanvasElement>("#city");
const flightCaption = requireElement<HTMLElement>("#flight-caption");
cityCanvas.setAttribute(
  "aria-label",
  "A night view of the New York City skyline. Scroll to fly through the city, around the Manhattan Bridge, and past the Statue of Liberty.",
);

const art = requireElement<HTMLCanvasElement>("#art");
const stopMatchReport = startMatchReport(art, reducedMotion);

const videos = Array.from(document.querySelectorAll("video"));
const stopDemos = startDemos(videos, reducedMotion);
const stopPortraits = startPortraits(
  requireElement("#kian-portrait"),
  requireElement("#jayden-portrait"),
  reducedMotion,
);
const stopNav = startNav(reducedMotion);
const scrollHint = requireElement<HTMLElement>("#scroll-hint");

const emojiRow = requireElement<HTMLElement>("#emoji-row");
let selectedEmoji: string = guestbookEmojis[0];
guestbookEmojis.forEach((emoji, index) => {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "emoji-pick";
  button.textContent = emoji;
  button.setAttribute("aria-label", `Use ${emoji} on a sticky note`);
  button.setAttribute("aria-pressed", index === 0 ? "true" : "false");
  button.addEventListener("click", () => {
    selectedEmoji = emoji;
    emojiRow.querySelectorAll("button").forEach((item) => {
      item.setAttribute("aria-pressed", item === button ? "true" : "false");
    });
  });
  emojiRow.append(button);
});

let city: CityHandle | null = null;
let guestbook: GuestbookHandle | null = null;
let citySettled = false;

const revealPage = (): void => {
  document.body.classList.remove("is-loading");
  requireElement<HTMLElement>("#skeleton").hidden = true;
};

const settleCity = (): void => {
  if (citySettled) return;
  citySettled = true;
  revealPage();
};

const loadCity = (): void => {
  void startCity({
    canvas: cityCanvas,
    reducedMotion,
    onFrame: (progress) => {
      const caption =
        progress > 0.48 && progress < 0.7
          ? site.flightBridge
          : progress >= 0.74 && progress < 0.96
            ? site.flightLiberty
            : "";
      const guestbook = document.getElementById("guestbook");
      const hello = document.getElementById("hello");
      const cover = [guestbook, hello].some((section) => {
        if (!section) return false;
        const rect = section.getBoundingClientRect();
        return rect.top < window.innerHeight * 0.72 && rect.bottom > 80;
      });
      flightCaption.hidden = caption.length === 0 || window.scrollY < 24 || cover;
      flightCaption.textContent = caption;
    },
  }).then((handle) => {
    if (!handle) {
      document.body.classList.add("no-webgl");
      scrollHint.textContent = site.noWebglStatus;
      settleCity();
      return;
    }
    city = handle;
    settleCity();
  }).catch(() => {
    document.body.classList.add("no-webgl");
    scrollHint.textContent = site.noWebglStatus;
    settleCity();
  });
};

const loadGuestbook = (): void => {
  void startGuestbook({
    canvas: requireElement<HTMLCanvasElement>("#notes"),
    status: requireElement("#guestbook-status"),
    empty: requireElement("#notes-empty"),
    reducedMotion,
    getEmoji: () => selectedEmoji,
  }).then((handle) => {
    guestbook = handle;
  });
};

requestAnimationFrame(() => {
  loadCity();
  loadGuestbook();
  window.setTimeout(settleCity, 2800);
});

const hideScrollHint = (): void => {
  if (window.scrollY > 24) scrollHint.hidden = true;
};
window.addEventListener("scroll", hideScrollHint, { passive: true });

motion.addEventListener("change", () => {
  syncDemoMotion(videos, reducedMotion);
});

window.addEventListener("pagehide", () => {
  stopDemos();
  stopPortraits();
  stopMatchReport();
  stopNav();
  city?.destroy();
  guestbook?.destroy();
});
