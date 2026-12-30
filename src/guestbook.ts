export type GuestbookHandle = {
  destroy: () => void;
};

type GuestbookOptions = {
  canvas: HTMLCanvasElement;
  status: HTMLElement;
  empty: HTMLElement;
  reducedMotion: () => boolean;
  getEmoji: () => string;
};

type Note = {
  id: string;
  emoji: string;
  x: number;
  y: number;
  rot: number;
  color: string;
};

type NoteMesh = {
  note: Note;
  mesh: InstanceType<typeof import("three").Mesh>;
};

const STORAGE_KEY = "ninety-guestbook";
const NOTE_COLORS = ["#f3e27a", "#f2c9a1", "#f0d7e8", "#d7ebc8", "#d5e4f5"] as const;
const MAX_NOTES = 80;

function loadNotes(): Note[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const note = item as Partial<Note>;
      if (
        typeof note.id !== "string" ||
        typeof note.emoji !== "string" ||
        typeof note.x !== "number" ||
        typeof note.y !== "number" ||
        typeof note.rot !== "number" ||
        typeof note.color !== "string"
      ) {
        return [];
      }
      return [
        {
          id: note.id,
          emoji: note.emoji.slice(0, 4),
          x: Math.min(0.92, Math.max(0.08, note.x)),
          y: Math.min(0.9, Math.max(0.1, note.y)),
          rot: note.rot,
          color: note.color,
        },
      ];
    });
  } catch {
    return [];
  }
}

function saveNotes(notes: Note[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(notes.slice(-MAX_NOTES)));
}

function makeNoteCanvas(emoji: string, color: string): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = "rgba(255,255,255,0.28)";
  ctx.fillRect(0, 0, 256, 28);
  ctx.font = "132px serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(emoji, 128, 142);
  return canvas;
}

function drawFallback(
  canvas: HTMLCanvasElement,
  notes: Note[],
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const width = canvas.clientWidth || 800;
  const height = canvas.clientHeight || 480;
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(width * ratio);
  canvas.height = Math.floor(height * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.fillStyle = "#1a140e";
  ctx.fillRect(0, 0, width, height);
  notes.forEach((note) => {
    const size = Math.min(width, height) * 0.16;
    const x = note.x * width;
    const y = note.y * height;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(note.rot);
    ctx.fillStyle = note.color;
    ctx.fillRect(-size / 2, -size / 2, size, size);
    ctx.font = `${Math.floor(size * 0.52)}px serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(note.emoji, 0, 6);
    ctx.restore();
  });
}

export async function startGuestbook(
  options: GuestbookOptions,
): Promise<GuestbookHandle | null> {
  const notes = loadNotes();
  const canvas = options.canvas;

  const setStatus = (text: string): void => {
    options.status.textContent = text;
  };

  const syncEmpty = (count: number): void => {
    options.empty.hidden = count > 0;
  };

  let THREE: typeof import("three");
  try {
    THREE = await import("three");
  } catch {
    drawFallback(canvas, notes);
    syncEmpty(notes.length);
    setStatus(
      notes.length === 0
        ? "Pick an emoji, then tap the board to leave the first note."
        : "Notes stay on this device.",
    );
    return {
      destroy: () => undefined,
    };
  }

  let renderer: InstanceType<typeof THREE.WebGLRenderer>;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
    });
  } catch {
    drawFallback(canvas, notes);
    syncEmpty(notes.length);
    setStatus(
      notes.length === 0
        ? "Pick an emoji, then tap the board to leave the first note."
        : "Notes stay on this device.",
    );
    return {
      destroy: () => undefined,
    };
  }

  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#120e0a");
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 40);
  camera.position.set(0, 0.4, 8.4);
  camera.lookAt(0, 0, 0);

  scene.add(new THREE.AmbientLight("#f3eee3", 0.55));
  const key = new THREE.DirectionalLight("#ffe2b0", 1.15);
  key.position.set(-3, 5, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  scene.add(key);

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(10.4, 6.2, 0.28),
    new THREE.MeshStandardMaterial({
      color: "#3a2a1c",
      roughness: 0.86,
      metalness: 0.04,
    }),
  );
  board.receiveShadow = true;
  scene.add(board);

  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(10.8, 6.6, 0.18),
    new THREE.MeshStandardMaterial({
      color: "#1b140e",
      roughness: 0.7,
    }),
  );
  frame.position.z = -0.16;
  scene.add(frame);

  const textures: InstanceType<typeof THREE.Texture>[] = [];
  const materials: InstanceType<typeof THREE.Material>[] = [];
  const geometries: Array<{ dispose: () => void }> = [
    board.geometry,
    frame.geometry,
  ];
  materials.push(board.material, frame.material);

  const noteMeshes: NoteMesh[] = [];
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const boardPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.16);

  const toWorld = (x: number, y: number): [number, number] => [
    (x - 0.5) * 9.4,
    (0.5 - y) * 5.4,
  ];

  const fromWorld = (x: number, y: number): [number, number] => [
    x / 9.4 + 0.5,
    0.5 - y / 5.4,
  ];

  const addNoteMesh = (note: Note): void => {
    const texture = new THREE.CanvasTexture(makeNoteCanvas(note.emoji, note.color));
    texture.colorSpace = THREE.SRGBColorSpace;
    textures.push(texture);
    const material = new THREE.MeshStandardMaterial({
      map: texture,
      roughness: 0.62,
      metalness: 0.02,
    });
    materials.push(material);
    const geometry = new THREE.PlaneGeometry(1.2, 1.2);
    geometries.push(geometry);
    material.side = THREE.DoubleSide;
    const mesh = new THREE.Mesh(geometry, material);
    const [wx, wy] = toWorld(note.x, note.y);
    mesh.position.set(wx, wy, 0.22);
    mesh.rotation.z = note.rot;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.noteId = note.id;
    scene.add(mesh);
    noteMeshes.push({ note, mesh });
  };

  notes.forEach(addNoteMesh);

  const persist = (): void => {
    saveNotes(noteMeshes.map((entry) => entry.note));
    syncEmpty(noteMeshes.length);
    setStatus(
      noteMeshes.length === 0
        ? "Pick an emoji, then tap the board to leave the first note."
        : `${noteMeshes.length} note${noteMeshes.length === 1 ? "" : "s"} on the board.`,
    );
  };

  persist();

  let dragging: NoteMesh | null = null;
  let frameId = 0;
  let dead = false;
  let visible = true;
  let pageVisible = document.visibilityState === "visible";
  const clock = new THREE.Clock();
  const look = { x: 0, y: 0 };

  const resize = (): void => {
    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || 520;
    const ratio = Math.min(window.devicePixelRatio || 1, 1.75);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
  };

  const setPointer = (event: PointerEvent): void => {
    const bounds = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - bounds.left) / Math.max(1, bounds.width)) * 2 - 1;
    pointer.y = -(((event.clientY - bounds.top) / Math.max(1, bounds.height)) * 2 - 1);
  };

  const hitNote = (): NoteMesh | null => {
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(noteMeshes.map((entry) => entry.mesh));
    const first = hits[0];
    if (!first) return null;
    return noteMeshes.find((entry) => entry.mesh === first.object) ?? null;
  };

  const boardPoint = (): { x: number; y: number } | null => {
    raycaster.setFromCamera(pointer, camera);
    const point = new THREE.Vector3();
    if (!raycaster.ray.intersectPlane(boardPlane, point)) return null;
    return { x: point.x, y: point.y };
  };

  const onPointerDown = (event: PointerEvent): void => {
    setPointer(event);
    const hit = hitNote();
    if (hit) {
      dragging = hit;
      canvas.setPointerCapture(event.pointerId);
      return;
    }
    const point = boardPoint();
    if (!point) return;
    if (noteMeshes.length >= MAX_NOTES) {
      setStatus("The board is full.");
      return;
    }
    const [x, y] = fromWorld(point.x, point.y);
    const note: Note = {
      id: `note-${Date.now()}`,
      emoji: options.getEmoji(),
      x: Math.min(0.92, Math.max(0.08, x)),
      y: Math.min(0.9, Math.max(0.1, y)),
      rot: (Math.random() - 0.5) * 0.28,
      color: NOTE_COLORS[noteMeshes.length % NOTE_COLORS.length] ?? "#f3e27a",
    };
    addNoteMesh(note);
    persist();
  };

  const onPointerMove = (event: PointerEvent): void => {
    setPointer(event);
    look.x = pointer.x;
    look.y = pointer.y;
    if (!dragging) return;
    const point = boardPoint();
    if (!point) return;
    const [x, y] = fromWorld(point.x, point.y);
    dragging.note.x = Math.min(0.92, Math.max(0.08, x));
    dragging.note.y = Math.min(0.9, Math.max(0.1, y));
    const [wx, wy] = toWorld(dragging.note.x, dragging.note.y);
    dragging.mesh.position.x = wx;
    dragging.mesh.position.y = wy;
  };

  const onPointerUp = (): void => {
    if (!dragging) return;
    dragging = null;
    persist();
  };

  const render = (): void => {
    if (dead || !visible || !pageVisible) return;
    const t = options.reducedMotion() ? 0 : clock.getElapsedTime();
    camera.position.x = look.x * 0.35;
    camera.position.y = 0.4 + look.y * 0.18;
    camera.lookAt(0, 0, 0);
    noteMeshes.forEach((entry, index) => {
      const bob = options.reducedMotion() ? 0 : Math.sin(t * 1.3 + index) * 0.03;
      entry.mesh.position.z = 0.22 + bob;
      entry.mesh.rotation.x = bob * 0.8;
    });
    renderer.render(scene, camera);
  };

  const loop = (): void => {
    if (dead) return;
    frameId = requestAnimationFrame(loop);
    render();
  };

  const onVisibility = (): void => {
    pageVisible = document.visibilityState === "visible";
  };

  const observer = new IntersectionObserver(
    (entries) => {
      visible = entries.some((entry) => entry.isIntersecting);
    },
    { threshold: 0.05 },
  );
  observer.observe(canvas);

  resize();
  loop();
  window.addEventListener("resize", resize);
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);
  document.addEventListener("visibilitychange", onVisibility);

  return {
    destroy: () => {
      dead = true;
      cancelAnimationFrame(frameId);
      observer.disconnect();
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      document.removeEventListener("visibilitychange", onVisibility);
      textures.forEach((texture) => texture.dispose());
      materials.forEach((material) => material.dispose());
      geometries.forEach((geometry) => geometry.dispose());
      renderer.dispose();
    },
  };
}
