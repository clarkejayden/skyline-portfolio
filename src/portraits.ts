import jayden from "./data/jayden.json";
import kian from "./data/kian.json";

export type Portrait = {
  p: Record<string, string>;
  r: string[];
};

const FACES: Array<{
  canvas: HTMLCanvasElement;
  portrait: Portrait;
  delay: number;
  lidY: number;
  lid: string;
  look: number;
}> = [];

export function drawPortrait(
  canvas: HTMLCanvasElement,
  portrait: Portrait,
  time: number,
  delay: number,
  lidY: number,
  lid: string,
  moving: boolean,
  look = 0,
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const t = moving ? time + delay : delay;
  const up = moving && Math.sin(t * 2.2) > 0.55 ? 1 : 0;
  const shut = moving && t % 4.2 > 4.05;

  ctx.clearRect(0, 0, 48, 56);
  portrait.r.forEach((row, y) => {
    for (let x = 0; x < 48; x += 1) {
      const color = portrait.p[row[x] ?? ""];
      if (!color) continue;
      ctx.fillStyle = color;
      const eye = row[x] === "w" || row[x] === "i";
      const shift = eye ? look : 0;
      if (y < 40) ctx.fillRect(x + shift, y + up, 1, 1);
      else ctx.fillRect(x, y, 1, 1);
      if (y === 40 && up) ctx.fillRect(x, 41, 1, 1);
    }
  });

  if (shut) {
    [17, 27].forEach((x) => {
      ctx.fillStyle = portrait.p.s ?? "#000";
      ctx.fillRect(x + look, 22 + up, 4, lidY - 21);
      ctx.fillStyle = portrait.p[lid] ?? "#000";
      ctx.fillRect(x + look, lidY + up, 4, 1);
    });
  }
}

export function drawMatchReport(canvas: HTMLCanvasElement, time = 0): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const rect = (color: string, x: number, y: number, w: number, h: number): void => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };

  const bob = Math.round(Math.sin(time * 2.1) * 1);
  rect("#2c6b38", 0, 0, 112, 72);
  for (let i = 0; i < 7; i += 2) rect("#286233", i * 16, 0, 16, 72);
  rect("#7fb389", 55, 0, 1, 72);
  rect("#10183a", 27, 9 + bob, 60, 60);
  rect("#fffaf0", 25, 6 + bob, 60, 60);
  rect("#10183a", 30, 11 + bob, 34, 4);
  rect("#c9c3ad", 30, 18 + bob, 22, 2);
  [24, 28, 32, 46, 50, 58].forEach((y, i) => {
    rect("#8d8a80", 30, y + bob, [50, 46, 50, 50, 40, 32][i] ?? 32, 2);
  });
  const scan = 28 + Math.round((Math.sin(time * 1.6) * 0.5 + 0.5) * 18);
  rect("#ffb45e", 28, scan + bob, 54, 8);
  rect("#10183a", 30, scan + 3 + bob, 46, 2);
  for (let i = 0; i < 9; i += 1) {
    rect("#c2341c", 88 + i, 34 + i + bob, 3, 2);
    rect("#c2341c", 96 - i, 34 + i + bob, 3, 2);
  }
}

export function startMatchReport(
  canvas: HTMLCanvasElement,
  reducedMotion: () => boolean,
): () => void {
  let frame = 0;
  let dead = false;
  const paint = (time: number): void => {
    drawMatchReport(canvas, reducedMotion() ? 0 : time);
  };
  paint(0);
  const loop = (now: number): void => {
    if (dead) return;
    frame = requestAnimationFrame(loop);
    paint(now / 1000);
  };
  frame = requestAnimationFrame(loop);
  return () => {
    dead = true;
    cancelAnimationFrame(frame);
  };
}

export function startPortraits(
  kianCanvas: HTMLCanvasElement,
  jaydenCanvas: HTMLCanvasElement,
  reducedMotion: () => boolean,
): () => void {
  FACES.length = 0;
  FACES.push(
    { canvas: kianCanvas, portrait: kian, delay: 0, lidY: 24, lid: "o", look: 0 },
    { canvas: jaydenCanvas, portrait: jayden, delay: 1.7, lidY: 23, lid: "m", look: 0 },
  );

  const onMove = (event: PointerEvent): void => {
    FACES.forEach((face) => {
      const bounds = face.canvas.getBoundingClientRect();
      const inside =
        event.clientX >= bounds.left &&
        event.clientX <= bounds.right &&
        event.clientY >= bounds.top &&
        event.clientY <= bounds.bottom;
      if (!inside) {
        face.look = 0;
        return;
      }
      const mid = bounds.left + bounds.width / 2;
      face.look = event.clientX < mid - 8 ? -1 : event.clientX > mid + 8 ? 1 : 0;
    });
  };

  const onLeave = (): void => {
    FACES.forEach((face) => {
      face.look = 0;
    });
  };

  let frame = 0;
  let last = 0;
  let dead = false;

  const paint = (time: number, moving: boolean): void => {
    FACES.forEach((face) => {
      drawPortrait(
        face.canvas,
        face.portrait,
        time,
        face.delay,
        face.lidY,
        face.lid,
        moving,
        face.look,
      );
    });
  };

  paint(0, !reducedMotion());

  const loop = (now: number): void => {
    if (dead) return;
    frame = requestAnimationFrame(loop);
    if (now - last < 60) return;
    last = now;
    if (reducedMotion()) {
      paint(0, false);
      return;
    }
    paint(now / 1000, true);
  };

  frame = requestAnimationFrame(loop);
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerleave", onLeave);

  return () => {
    dead = true;
    cancelAnimationFrame(frame);
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerleave", onLeave);
  };
}
