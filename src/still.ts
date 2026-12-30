export function drawPitchStill(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const width = canvas.clientWidth || 960;
  const height = canvas.clientHeight || 540;
  canvas.width = Math.max(160, Math.round(width / 3));
  canvas.height = Math.max(120, Math.round(height / 3));
  ctx.imageSmoothingEnabled = false;

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const top = Math.round(h * 0.46);
  ctx.fillStyle = "#8b4a33";
  ctx.fillRect(Math.round(w * 0.1), top + 16, Math.round(w * 0.8), Math.round(h * 0.28));

  for (let i = 0; i < 12; i += 1) {
    ctx.fillStyle = i % 2 ? "#4fae50" : "#459c47";
    ctx.fillRect(
      Math.round(w * 0.12) + i * Math.round(w * 0.063),
      top,
      Math.round(w * 0.063),
      Math.round(h * 0.32),
    );
  }

  ctx.fillStyle = "#fdf6df";
  ctx.fillRect(Math.round(w * 0.14), top + 3, Math.round(w * 0.72), 2);
  ctx.fillRect(Math.round(w * 0.14), top + Math.round(h * 0.28), Math.round(w * 0.72), 2);
  ctx.fillRect(Math.round(w * 0.49), top + 3, 2, Math.round(h * 0.26));

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(Math.round(w * 0.82), top + 6, 3, 26);
  ctx.fillRect(Math.round(w * 0.82), top + 6, 18, 3);
  ctx.fillRect(Math.round(w * 0.97), top + 6, 3, 26);

  ctx.fillStyle = "#ff8a3c";
  ctx.fillRect(Math.round(w * 0.78), top + 14, 8, 16);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(Math.round(w * 0.46), top + Math.round(h * 0.2), 6, 6);

  ctx.fillStyle = "#fff3cf";
  ctx.fillRect(Math.round(w * 0.3), top - 18, 10, 28);
  ctx.fillRect(Math.round(w * 0.42), top - 12, 10, 28);
}
