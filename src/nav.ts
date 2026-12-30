const SECTIONS = ["work", "us", "guestbook", "hello"] as const;

export function startNav(reducedMotion: () => boolean): () => void {
  const header = document.querySelector<HTMLElement>("#topbar");
  const links = Array.from(document.querySelectorAll<HTMLAnchorElement>("nav a"));

  const markStuck = (): void => {
    header?.classList.toggle("is-stuck", window.scrollY > 24);
  };

  const setCurrent = (id: string | null): void => {
    links.forEach((link) => {
      const match = id !== null && link.getAttribute("href") === `#${id}`;
      if (match) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    });
  };

  const updateCurrent = (): void => {
    const marker = window.scrollY + window.innerHeight * 0.35;
    let current: string | null = null;
    SECTIONS.forEach((id) => {
      const section = document.getElementById(id);
      if (section && section.offsetTop <= marker) current = id;
    });
    setCurrent(current);
  };

  const onScroll = (): void => {
    markStuck();
    updateCurrent();
  };

  const onClick = (event: Event): void => {
    const link = event.currentTarget;
    if (!(link instanceof HTMLAnchorElement)) return;
    const id = link.getAttribute("href")?.slice(1);
    const target = id ? document.getElementById(id) : null;
    if (!target) return;
    event.preventDefault();
    target.scrollIntoView({
      behavior: reducedMotion() ? "auto" : "smooth",
      block: "start",
    });
    history.replaceState(null, "", `#${id}`);
    if (id) setCurrent(id);
  };

  links.forEach((link) => link.addEventListener("click", onClick));
  window.addEventListener("scroll", onScroll, { passive: true });
  markStuck();
  updateCurrent();

  return () => {
    links.forEach((link) => link.removeEventListener("click", onClick));
    window.removeEventListener("scroll", onScroll);
  };
}
