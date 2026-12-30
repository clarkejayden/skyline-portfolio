import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out =
  "/Users/jaydenclarke/.grok/agent-host-daemon/cursor_agent_stores/17b3a10d-c3d3-4a0e-9430-6d3d94d78d57/files/visualizations/ninety-labs-home.html";

const dataUrl = (file) =>
  `data:image/jpeg;base64,${readFileSync(file).toString("base64")}`;

const kian = JSON.parse(readFileSync(join(root, "src/data/kian.json"), "utf8"));
const jayden = JSON.parse(readFileSync(join(root, "src/data/jayden.json"), "utf8"));
const silhouettes = JSON.parse(
  readFileSync(join(root, "src/data/silhouettes.json"), "utf8"),
);

const html = `<div id="nl-home-mock">
<style>
#nl-home-mock {
  --navy: #10183a;
  --cream: #fff3cf;
  --orange: #ffb45e;
  --rust: #a13a0c;
  --grass: #2c6b38;
  --grass-2: #286233;
  color: var(--cream);
  background: var(--navy);
  font-family: "Courier New", Courier, monospace;
  font-size: 18px;
  line-height: 1.25;
  overflow: hidden;
}
#nl-home-mock * { box-sizing: border-box; }
#nl-home-mock .hero {
  position: relative;
  min-height: 560px;
  display: flex;
  flex-direction: column;
  align-items: center;
  overflow: hidden;
  background: var(--navy);
}
#nl-home-mock canvas.sky,
#nl-home-mock canvas.pitch {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  image-rendering: pixelated;
}
#nl-home-mock canvas.pitch { cursor: grab; }
#nl-home-mock .nav {
  position: relative;
  z-index: 2;
  width: calc(100% - 24px);
  margin: 14px 12px 0;
  padding: 8px 14px;
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 8px 16px;
  background: var(--cream);
  color: var(--navy);
  box-shadow: 0 0 0 4px var(--navy);
}
#nl-home-mock .nav button,
#nl-home-mock .text-btn {
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
  padding: 6px 0;
}
#nl-home-mock .nav-links { display: flex; gap: 18px; }
#nl-home-mock .hero-copy {
  position: relative;
  z-index: 2;
  text-align: center;
  padding: 18px 16px 0;
  pointer-events: none;
}
#nl-home-mock h1, #nl-home-mock h2, #nl-home-mock h3, #nl-home-mock .px-btn {
  font-family: "Courier New", Courier, monospace;
  font-weight: 700;
  letter-spacing: 0.02em;
}
#nl-home-mock h1 {
  margin: 0;
  font-size: clamp(36px, 8vw, 72px);
  line-height: 0.95;
  color: var(--cream);
  text-shadow: 4px 4px 0 var(--navy);
}
#nl-home-mock .tag {
  margin: 10px 0 0;
  font-size: 22px;
  text-shadow: 2px 2px 0 var(--navy);
}
#nl-home-mock .hero-actions {
  position: absolute;
  z-index: 2;
  left: 0;
  right: 0;
  bottom: 22px;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  gap: 16px;
}
#nl-home-mock .px-btn {
  min-height: 48px;
  border: 0;
  padding: 8px 22px;
  font-size: 22px;
  background: var(--orange);
  color: var(--navy);
  cursor: pointer;
  box-shadow: 0 -4px 0 var(--navy), 0 4px 0 var(--navy), -4px 0 0 var(--navy), 4px 0 0 var(--navy);
}
#nl-home-mock .status {
  margin: 0;
  padding: 10px 14px;
  background: var(--navy);
  font-size: 20px;
}
#nl-home-mock .dither {
  height: 18px;
  background:
    repeating-linear-gradient(90deg, var(--navy) 0 6px, transparent 6px 12px),
    repeating-linear-gradient(var(--navy) 0 6px, #17244f 6px 12px);
}
#nl-home-mock .work, #nl-home-mock .us, #nl-home-mock .hello {
  padding: 48px 5% 56px;
}
#nl-home-mock h2 {
  margin: 0 0 28px;
  font-size: clamp(32px, 6vw, 52px);
  line-height: 1;
}
#nl-home-mock .feature, #nl-home-mock .card {
  background: var(--cream);
  color: var(--navy);
  box-shadow: 0 -5px 0 var(--cream), 0 5px 0 var(--cream), -5px 0 0 var(--cream), 5px 0 0 var(--cream);
}
#nl-home-mock .feature {
  display: flex;
  flex-wrap: wrap;
  margin-bottom: 28px;
}
#nl-home-mock .feature .shot, #nl-home-mock .card .shot {
  display: block;
  width: 100%;
  padding: 0;
  border: 0;
  background: #0b0c0f;
  cursor: pointer;
}
#nl-home-mock .feature .shot { flex: 999 1 320px; min-width: 0; }
#nl-home-mock img, #nl-home-mock canvas.art {
  display: block;
  width: 100%;
  height: auto;
  image-rendering: pixelated;
}
#nl-home-mock .feature img { min-height: 180px; object-fit: cover; height: 100%; }
#nl-home-mock .copy { padding: 18px 18px 14px; display: flex; flex-direction: column; gap: 10px; flex: 1 1 240px; }
#nl-home-mock h3 { margin: 0; font-size: 34px; line-height: 0.95; font-weight: 400; }
#nl-home-mock .copy p { margin: 0; }
#nl-home-mock .note { color: var(--rust); }
#nl-home-mock .links { display: flex; flex-wrap: wrap; gap: 4px 20px; margin-top: auto; }
#nl-home-mock .links button { color: var(--navy); text-decoration: underline; text-underline-offset: 4px; }
#nl-home-mock .grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(280px, 100%), 1fr));
  gap: 28px 22px;
}
#nl-home-mock .card { display: flex; flex-direction: column; }
#nl-home-mock .us {
  background: repeating-linear-gradient(90deg, var(--grass) 0 48px, var(--grass-2) 48px 96px);
}
#nl-home-mock .us h2 { text-align: center; }
#nl-home-mock .players {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(280px, 100%), 1fr));
  gap: 28px;
}
#nl-home-mock .player {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  gap: 12px 20px;
}
#nl-home-mock .player canvas {
  width: min(220px, 70vw);
  height: auto;
  image-rendering: pixelated;
}
#nl-home-mock .player .bio { flex: 1 1 180px; max-width: 260px; display: flex; flex-direction: column; gap: 10px; }
#nl-home-mock .player h3 { font-size: 36px; font-weight: 700; }
#nl-home-mock .player button { color: var(--cream); text-decoration: underline; text-underline-offset: 4px; }
#nl-home-mock .hello {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 20px;
}
#nl-home-mock .hello h2 { margin: 0; }
#nl-home-mock .hello .px-btn {
  box-shadow: 0 -4px 0 var(--orange), 0 4px 0 var(--orange), -4px 0 0 var(--orange), 4px 0 0 var(--orange);
}
#nl-home-mock button:focus-visible { outline: 3px solid var(--orange); outline-offset: 4px; }
@media (max-width: 520px) {
  #nl-home-mock .hero { min-height: 520px; }
  #nl-home-mock .nav { font-size: 16px; }
  #nl-home-mock .tag, #nl-home-mock .status { font-size: 18px; }
}
</style>
<section class="hero">
  <canvas class="sky" id="nl-sky" width="480" height="300" aria-hidden="true"></canvas>
  <canvas class="pitch" id="nl-pitch" role="img" aria-label="A rooftop football pitch in New York at dusk, with two outlined figures, a ball, a goal and a keeper."></canvas>
  <div class="nav">
    <button type="button">Instagram @theninetylabs</button>
    <div class="nav-links">
      <button type="button" data-jump="nl-work">Work</button>
      <button type="button" data-jump="nl-us">Us</button>
      <button type="button" data-jump="nl-hello">Say hi</button>
    </div>
  </div>
  <div class="hero-copy">
    <h1>The Ninety Labs</h1>
    <p class="tag">Kian and Jayden build software in New York City.</p>
  </div>
  <div class="hero-actions">
    <button type="button" class="px-btn" id="nl-shoot">Shoot</button>
    <p class="status" id="nl-status" aria-live="polite">Time it past the keeper. Drag to turn.</p>
  </div>
</section>
<div class="dither" aria-hidden="true"></div>
<section class="work" id="nl-work">
  <h2>Things we built</h2>
  <article class="feature">
    <button type="button" class="shot" aria-label="Play or pause the Match Insights Engine demo"><img alt="Football match with score and stats graphics drawn on the footage" src="${dataUrl(join(root, ".mock/match.jpg"))}"></button>
    <div class="copy">
      <h3>Match Insights Engine</h3>
      <p>AI that watches a synthetic football match on video, detects events and draws graphics on the footage. It also writes audio description for blind and low-vision fans.</p>
      <p class="note">Built for the Microsoft x Premier League Inside the Game hackathon.</p>
      <div class="links"><button type="button" class="text-btn">Watch the demo</button><button type="button" class="text-btn">See the code</button></div>
    </div>
  </article>
  <div class="grid">
    <article class="card">
      <button type="button" class="shot" aria-label="Play or pause the Surfaced demo"><img alt="Surfaced report showing how often AI recommends a restaurant" src="${dataUrl(join(root, ".mock/surfaced.jpg"))}"></button>
      <div class="copy">
        <h3>Surfaced</h3>
        <p>Shows local businesses what Google and ChatGPT say about them, who gets picked instead, and what to change. Built with Kuljot Singh.</p>
        <p class="note">Won the Netlify track at EEG Hack. Finalist in five.</p>
        <div class="links"><button type="button" class="text-btn">Try it</button><button type="button" class="text-btn">See the code</button></div>
      </div>
    </article>
    <article class="card">
      <button type="button" class="shot" aria-label="Play or pause the Columbillion demo"><img alt="A cartoon rat climbing subway stairs as trivia answers score points" src="${dataUrl(join(root, ".mock/columbillion.jpg"))}"></button>
      <div class="copy">
        <h3>Columbillion</h3>
        <p>A daily Columbia trivia game. Rarer answers take a subway rat higher, from the 116th St platform to the top of Low Library.</p>
        <div class="links"><span>[LINK TO THE GAME]</span></div>
      </div>
    </article>
    <article class="card">
      <button type="button" class="shot" aria-label="Play or pause the Formula 1 Dashboard demo"><img alt="Formula 1 dashboard with win probabilities and sector times" src="${dataUrl(join(root, ".mock/f1.jpg"))}"></button>
      <div class="copy">
        <h3>Formula 1 Dashboard</h3>
        <p>Race predictions and win probabilities for every round of the 2026 season, plus tyre wear, sector times and pit strategy.</p>
        <div class="links"><button type="button" class="text-btn">See the code</button></div>
      </div>
    </article>
    <article class="card">
      <canvas class="art" id="nl-art" width="112" height="63" role="img" aria-label="Pixel art of a match report with one line marked wrong"></canvas>
      <div class="copy">
        <h3>Match Report Bench</h3>
        <p>Tests how often AI models make things up when they write a football match report.</p>
        <div class="links"><span>[LINK WHEN THE REPO IS PUBLIC]</span></div>
      </div>
    </article>
  </div>
</section>
<section class="us" id="nl-us">
  <h2>Two players</h2>
  <div class="players">
    <article class="player">
      <canvas id="nl-kian" width="48" height="56" role="img" aria-label="8-bit portrait of Kian: wavy black hair, a big smile, a goatee and a blue football shirt"></canvas>
      <div class="bio">
        <h3>Kian Lakhani</h3>
        <p>From London. Studies computer science, maths and philosophy at Columbia. Chelsea supporter.</p>
        <div class="links"><button type="button" class="text-btn">GitHub</button><button type="button" class="text-btn">X</button></div>
      </div>
    </article>
    <article class="player">
      <canvas id="nl-jayden" width="48" height="56" role="img" aria-label="8-bit portrait of Jayden: a big afro, glasses, a moustache and a red football shirt with a black, gold and green collar"></canvas>
      <div class="bio">
        <h3>Jayden Clarke</h3>
        <p>From Jamaica. Studies computer science and maths at Columbia. Builds agents, models and web apps. Liverpool supporter.</p>
        <div class="links"><button type="button" class="text-btn">GitHub</button><button type="button" class="text-btn">LinkedIn</button></div>
      </div>
    </article>
  </div>
</section>
<footer class="hello" id="nl-hello">
  <h2>Got a game for us?</h2>
  <button type="button" class="px-btn">Message us on Instagram</button>
</footer>
<script>
(() => {
  const root = document.getElementById("nl-home-mock");
  const KIAN = ${JSON.stringify(kian)};
  const JAYDEN = ${JSON.stringify(jayden)};
  const APX = ${JSON.stringify(silhouettes.apx)};
  const BPX = ${JSON.stringify(silhouettes.bpx)};

  const sky = root.querySelector("#nl-sky");
  const sg = sky.getContext("2d");
  const pal = ["#10183a", "#17244f", "#213a70", "#345a92", "#6385a6", "#c49a88", "#f3a268", "#ffc673"].map((h) => [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16)));
  const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const im = sg.createImageData(480, 300);
  for (let y = 0; y < 300; y++) for (let x = 0; x < 480; x++) {
    const v = Math.pow(Math.min(1, y / 205), 1.35) * (pal.length - 1);
    const i = Math.min(pal.length - 1, Math.floor(v) + ((v % 1) > (B[(y & 3) * 4 + (x & 3)] + 0.5) / 16 ? 1 : 0));
    const k = (y * 480 + x) * 4;
    im.data[k] = pal[i][0]; im.data[k + 1] = pal[i][1]; im.data[k + 2] = pal[i][2]; im.data[k + 3] = 255;
  }
  sg.putImageData(im, 0, 0);
  let s = 7;
  const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  sg.fillStyle = "#fff3cf";
  for (let i = 0; i < 70; i++) sg.fillRect(R() * 480 | 0, R() * 92 | 0, 1, 1);
  const layer = (col, lit, base, lo, hi, p) => {
    let x = -4;
    while (x < 480) {
      const w = 12 + R() * 20 | 0, h = lo + R() * (hi - lo) | 0, y = base - h;
      sg.fillStyle = col; sg.fillRect(x, y, w, 300 - y);
      if (R() > 0.6) sg.fillRect(x + 3, y - 4, w - 6, 4);
      if (R() > 0.75) sg.fillRect(x + (w >> 1), y - 12, 1, 12);
      sg.fillStyle = lit;
      for (let a = y + 4; a < 300; a += 5) for (let b = x + 2; b < x + w - 2; b += 4) if (R() < p) sg.fillRect(b, a, 2, 2);
      x += w + (R() * 3 | 0);
    }
  };
  layer("#4b6286", "#8fa3b4", 212, 26, 66, 0.10);
  const deco = (cx, base, col, lit) => {
    sg.fillStyle = col;
    [[34, 0, 58], [26, 58, 28], [18, 86, 16], [10, 102, 9], [4, 111, 9], [1, 120, 17]].forEach((q) => sg.fillRect(cx - (q[0] >> 1), base - q[1] - q[2], q[0], q[2]));
    sg.fillStyle = lit;
    for (let y = base - 82; y < base; y += 5) for (let x = cx - 11; x < cx + 11; x += 4) if (R() < 0.45) sg.fillRect(x, y, 2, 3);
  };
  deco(372, 226, "#2b3f6b", "#ffd98a");
  layer("#22345f", "#ffcf7a", 236, 24, 74, 0.22);
  const tower = (x, y) => { sg.fillStyle = "#0c1230"; sg.fillRect(x, y, 18, 14); sg.fillRect(x + 2, y - 3, 14, 3); sg.fillRect(x + 6, y - 6, 6, 3); [1, 8, 15].forEach((a) => sg.fillRect(x + a, y + 14, 2, 14)); sg.fillRect(x, y + 20, 18, 1); };
  layer("#141d44", "#ffb45e", 262, 14, 46, 0.18);
  tower(64, 196); tower(426, 204);

  const pitch = root.querySelector("#nl-pitch");
  const drawPitch = () => {
    const w = pitch.clientWidth || 720;
    const h = pitch.clientHeight || 560;
    pitch.width = Math.max(160, Math.round(w / 3));
    pitch.height = Math.max(120, Math.round(h / 3));
    const g = pitch.getContext("2d");
    g.imageSmoothingEnabled = false;
    const W = pitch.width, H = pitch.height;
    g.clearRect(0, 0, W, H);
    const top = Math.round(H * 0.42);
    g.fillStyle = "#8b4a33";
    g.fillRect(Math.round(W * 0.12), top + 18, Math.round(W * 0.76), Math.round(H * 0.28));
    for (let i = 0; i < 12; i++) {
      g.fillStyle = i % 2 ? "#4fae50" : "#459c47";
      g.fillRect(Math.round(W * 0.14) + i * Math.round(W * 0.06), top, Math.round(W * 0.06), Math.round(H * 0.34));
    }
    g.fillStyle = "#fdf6df";
    g.fillRect(Math.round(W * 0.16), top + 4, Math.round(W * 0.68), 2);
    g.fillRect(Math.round(W * 0.16), top + Math.round(H * 0.30), Math.round(W * 0.68), 2);
    g.fillRect(Math.round(W * 0.49), top + 4, 2, Math.round(H * 0.28));
    g.fillStyle = "#ffffff";
    g.fillRect(Math.round(W * 0.82), top + 8, 3, 28);
    g.fillRect(Math.round(W * 0.82), top + 8, 16, 3);
    g.fillRect(Math.round(W * 0.95), top + 8, 3, 28);
    g.fillStyle = "#ff8a3c";
    g.fillRect(Math.round(W * 0.78), top + 16, 8, 16);
    g.fillStyle = "#ffffff";
    g.fillRect(Math.round(W * 0.46), top + Math.round(H * 0.22), 6, 6);
    const drawFig = (rows, x, y, scale) => {
      for (let yy = 0; yy < rows.length; yy++) {
        for (let xx = 0; xx < rows[yy].length; xx++) {
          if (rows[yy][xx] !== "1") continue;
          const edge = rows[yy][xx - 1] !== "1" || rows[yy][xx + 1] !== "1" || !rows[yy - 1] || rows[yy - 1][xx] !== "1" || !rows[yy + 1] || rows[yy + 1][xx] !== "1";
          g.fillStyle = edge ? "#fff3cf" : "#0d1433";
          g.fillRect(x + xx * scale, y + yy * scale, scale, scale);
        }
      }
    };
    drawFig(APX, Math.round(W * 0.28), top - 8, 1);
    drawFig(BPX, Math.round(W * 0.40), top + 4, 1);
  };
  drawPitch();
  new ResizeObserver(drawPitch).observe(pitch);

  const drawFace = (id, face) => {
    const c = root.querySelector(id);
    const g = c.getContext("2d");
    g.clearRect(0, 0, 48, 56);
    face.r.forEach((row, y) => {
      for (let x = 0; x < 48; x++) {
        const col = face.p[row[x]];
        if (!col) continue;
        g.fillStyle = col;
        g.fillRect(x, y, 1, 1);
      }
    });
  };
  drawFace("#nl-kian", KIAN);
  drawFace("#nl-jayden", JAYDEN);

  const art = root.querySelector("#nl-art").getContext("2d");
  const r = (c, x, y, w, h) => { art.fillStyle = c; art.fillRect(x, y, w, h); };
  r("#2c6b38", 0, 0, 112, 72);
  for (let i = 0; i < 7; i += 2) r("#286233", i * 16, 0, 16, 72);
  r("#7fb389", 55, 0, 1, 72);
  r("#10183a", 27, 9, 60, 60); r("#fffaf0", 25, 6, 60, 60); r("#10183a", 30, 11, 34, 4); r("#c9c3ad", 30, 18, 22, 2);
  [24, 28, 32, 46, 50, 58].forEach((y, i) => r("#8d8a80", 30, y, [50, 46, 50, 50, 40, 32][i], 2));
  r("#ffb45e", 28, 36, 54, 8); r("#10183a", 30, 39, 46, 2);
  for (let i = 0; i < 9; i++) { r("#c2341c", 88 + i, 34 + i, 3, 2); r("#c2341c", 96 - i, 34 + i, 3, 2); }

  let shots = 0, goals = 0;
  root.querySelector("#nl-shoot").addEventListener("click", () => {
    shots += 1;
    const goal = shots % 2 === 1;
    if (goal) goals += 1;
    root.querySelector("#nl-status").textContent = (goal ? "Goal! " : "Saved. ") + goals + " from " + shots;
  });
  root.querySelectorAll("[data-jump]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const el = root.querySelector("#" + btn.getAttribute("data-jump"));
      if (el) el.scrollIntoView({ block: "start" });
    });
  });
})();
</script>
</div>
`;

writeFileSync(out, html);
console.log("wrote", out, html.length);
