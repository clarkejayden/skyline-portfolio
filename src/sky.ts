const PALETTE = [
  "#10183a",
  "#17244f",
  "#213a70",
  "#345a92",
  "#6385a6",
  "#c49a88",
  "#f3a268",
  "#ffc673",
].map((hex) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)));

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

export function drawSky(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const width = 480;
  const height = 300;
  const image = ctx.createImageData(width, height);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const value = Math.min(1, y / 205) ** 1.35 * (PALETTE.length - 1);
      const threshold = (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
      const index = Math.min(
        PALETTE.length - 1,
        Math.floor(value) + ((value % 1) > threshold ? 1 : 0),
      );
      const color = PALETTE[index];
      const offset = (y * width + x) * 4;
      image.data[offset] = color[0];
      image.data[offset + 1] = color[1];
      image.data[offset + 2] = color[2];
      image.data[offset + 3] = 255;
    }
  }

  ctx.putImageData(image, 0, 0);

  let seed = 7;
  const random = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  ctx.fillStyle = "#fff3cf";
  for (let i = 0; i < 70; i += 1) {
    ctx.fillRect((random() * width) | 0, (random() * 92) | 0, 1, 1);
  }

  const layer = (
    fill: string,
    lit: string,
    base: number,
    lo: number,
    hi: number,
    chance: number,
  ): void => {
    let x = -4;
    while (x < width) {
      const w = (12 + random() * 20) | 0;
      const h = (lo + random() * (hi - lo)) | 0;
      const y = base - h;
      ctx.fillStyle = fill;
      ctx.fillRect(x, y, w, height - y);
      if (random() > 0.6) ctx.fillRect(x + 3, y - 4, w - 6, 4);
      if (random() > 0.75) ctx.fillRect(x + (w >> 1), y - 12, 1, 12);
      ctx.fillStyle = lit;
      for (let row = y + 4; row < height; row += 5) {
        for (let col = x + 2; col < x + w - 2; col += 4) {
          if (random() < chance) ctx.fillRect(col, row, 2, 2);
        }
      }
      x += w + ((random() * 3) | 0);
    }
  };

  layer("#4b6286", "#8fa3b4", 212, 26, 66, 0.1);

  const deco = (cx: number, base: number, fill: string, lit: string): void => {
    ctx.fillStyle = fill;
    (
      [
        [34, 0, 58],
        [26, 58, 28],
        [18, 86, 16],
        [10, 102, 9],
        [4, 111, 9],
        [1, 120, 17],
      ] as const
    ).forEach(([w, rise, h]) => {
      ctx.fillRect(cx - (w >> 1), base - rise - h, w, h);
    });
    ctx.fillStyle = lit;
    for (let y = base - 82; y < base; y += 5) {
      for (let x = cx - 11; x < cx + 11; x += 4) {
        if (random() < 0.45) ctx.fillRect(x, y, 2, 3);
      }
    }
  };

  deco(372, 226, "#2b3f6b", "#ffd98a");
  layer("#22345f", "#ffcf7a", 236, 24, 74, 0.22);

  const tower = (x: number, y: number): void => {
    ctx.fillStyle = "#0c1230";
    ctx.fillRect(x, y, 18, 14);
    ctx.fillRect(x + 2, y - 3, 14, 3);
    ctx.fillRect(x + 6, y - 6, 6, 3);
    [1, 8, 15].forEach((offset) => ctx.fillRect(x + offset, y + 14, 2, 14));
    ctx.fillRect(x, y + 20, 18, 1);
  };

  layer("#141d44", "#ffb45e", 262, 14, 46, 0.18);
  tower(64, 196);
  tower(426, 204);
}
