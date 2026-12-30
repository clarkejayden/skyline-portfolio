export function startDemos(
  videos: HTMLVideoElement[],
  reducedMotion: () => boolean,
): () => void {
  videos.forEach((video) => {
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.loop = true;
    video.autoplay = true;
    video.preload = "metadata";
  });

  const mark = (video: HTMLVideoElement): void => {
    const button = video.closest("button");
    if (!button) return;
    button.dataset.state = video.paused ? "paused" : "playing";
  };

  const tryPlay = (video: HTMLVideoElement): void => {
    if (video.dataset.off === "1" || reducedMotion()) {
      mark(video);
      return;
    }
    void video.play().then(() => mark(video)).catch(() => mark(video));
  };

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        const video = entry.target;
        if (!(video instanceof HTMLVideoElement)) return;
        if (entry.isIntersecting) tryPlay(video);
        else {
          video.pause();
          mark(video);
        }
      });
    },
    { threshold: 0.2 },
  );

  videos.forEach((video) => observer.observe(video));

  const onToggle = (event: Event): void => {
    const button = event.currentTarget;
    if (!(button instanceof HTMLElement)) return;
    const video = button.querySelector("video");
    if (!video) return;
    if (video.paused) {
      video.dataset.off = "";
      void video.play().then(() => mark(video)).catch(() => mark(video));
    } else {
      video.dataset.off = "1";
      video.pause();
      mark(video);
    }
  };

  const buttons = videos
    .map((video) => video.closest("button"))
    .filter((button): button is HTMLButtonElement => button instanceof HTMLButtonElement);

  buttons.forEach((button) => {
    button.dataset.state = "paused";
    button.addEventListener("click", onToggle);
  });
  videos.forEach((video) => {
    video.addEventListener("play", () => mark(video));
    video.addEventListener("pause", () => mark(video));
    video.addEventListener("loadeddata", () => tryPlay(video));
    video.addEventListener("error", () => {
      const card = video.closest(".card");
      if (!(card instanceof HTMLElement)) return;
      card.classList.add("is-empty");
      const copy = card.querySelector(".copy");
      if (!copy || copy.querySelector(".empty-state")) return;
      const empty = document.createElement("p");
      empty.className = "empty-state";
      empty.textContent = "This clip could not load. Use the project link below to keep going.";
      copy.append(empty);
    });
  });

  const cards = Array.from(document.querySelectorAll<HTMLElement>(".card"));
  const onCardMove = (event: PointerEvent): void => {
    if (reducedMotion()) return;
    const card = event.currentTarget;
    if (!(card instanceof HTMLElement)) return;
    const bounds = card.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / Math.max(1, bounds.width);
    const y = (event.clientY - bounds.top) / Math.max(1, bounds.height);
    card.style.setProperty("--tilt-x", `${(0.5 - y) * 8}deg`);
    card.style.setProperty("--tilt-y", `${(x - 0.5) * 10}deg`);
  };
  const onCardLeave = (event: PointerEvent): void => {
    const card = event.currentTarget;
    if (!(card instanceof HTMLElement)) return;
    card.style.setProperty("--tilt-x", "0deg");
    card.style.setProperty("--tilt-y", "0deg");
  };
  cards.forEach((card) => {
    card.addEventListener("pointermove", onCardMove);
    card.addEventListener("pointerleave", onCardLeave);
  });

  return () => {
    observer.disconnect();
    buttons.forEach((button) => button.removeEventListener("click", onToggle));
    cards.forEach((card) => {
      card.removeEventListener("pointermove", onCardMove);
      card.removeEventListener("pointerleave", onCardLeave);
    });
  };
}

export function syncDemoMotion(
  videos: HTMLVideoElement[],
  reducedMotion: () => boolean,
): void {
  videos.forEach((video) => {
    const button = video.closest("button");
    if (reducedMotion()) {
      video.pause();
      if (button) button.dataset.state = "paused";
      return;
    }
    if (video.dataset.off === "1") return;
    const rect = video.getBoundingClientRect();
    if (rect.bottom > 0 && rect.top < window.innerHeight && rect.height > 0) {
      void video.play().catch(() => undefined);
    }
  });
}
