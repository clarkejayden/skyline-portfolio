import silhouettes from "./data/silhouettes.json";

export type ShotResult = {
  goal: boolean;
  goals: number;
  shots: number;
};

export type PitchHandle = {
  shoot: () => void;
  turn: (direction: -1 | 1) => void;
  destroy: () => void;
};

type PitchOptions = {
  canvas: HTMLCanvasElement;
  reducedMotion: () => boolean;
  onShot: (result: ShotResult) => void;
};

export async function startPitch(options: PitchOptions): Promise<PitchHandle | null> {
  const THREE = await import("three");
  const canvas = options.canvas;

  let renderer: InstanceType<typeof THREE.WebGLRenderer>;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: false,
      preserveDrawingBuffer: true,
    });
  } catch {
    return null;
  }

  renderer.setPixelRatio(1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1.6, 0.5, 200);
  const world = new THREE.Group();
  scene.add(world);
  scene.add(new THREE.AmbientLight("#a9b8e6", 0.62));
  const sun = new THREE.DirectionalLight("#fff0c4", 0.85);
  sun.position.set(-8, 18, 12);
  scene.add(sun);

  const box = (
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    parent: InstanceType<typeof THREE.Object3D> = world,
    basic = false,
  ): InstanceType<typeof THREE.Mesh> => {
    const material = basic
      ? new THREE.MeshBasicMaterial({ color })
      : new THREE.MeshLambertMaterial({ color });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  for (let i = 0; i < 12; i += 1) {
    box(i % 2 ? "#4fae50" : "#459c47", -16.5 + i * 3, -0.25, 0, 3, 0.5, 20);
  }
  box("#8b4a33", 0, -5.5, 0, 38, 10, 22);
  box("#5f3225", 0, -0.85, 0, 39, 0.7, 23);
  for (let y = 0; y < 3; y += 1) {
    for (let x = 0; x < 11; x += 1) {
      box(
        (x * 7 + y * 3) % 5 < 3 ? "#ffcf7a" : "#3a2530",
        -16 + x * 3.2,
        -3 - y * 2.6,
        11.05,
        1.3,
        1.5,
        0.1,
        world,
        true,
      );
    }
  }

  const line = (x: number, z: number, w: number, d: number): void => {
    box("#fdf6df", x, 0.03, z, w, 0.06, d);
  };
  line(0, -9, 33, 0.22);
  line(0, 9, 33, 0.22);
  line(-16.5, 0, 0.22, 18);
  line(16.5, 0, 0.22, 18);
  line(0, 0, 0.22, 18);
  [-1, 1].forEach((side) => {
    line(side * 12.5, 0, 0.22, 10);
    line(side * 14.5, -5, 4, 0.22);
    line(side * 14.5, 5, 4, 0.22);
  });
  for (let i = 0; i < 28; i += 1) {
    const angle = (i / 28) * 6.2832;
    box("#fdf6df", Math.cos(angle) * 3.4, 0.03, Math.sin(angle) * 3.4, 0.4, 0.06, 0.4);
  }

  const goal = (side: number): void => {
    const x = 16.5 * side;
    box("#ffffff", x, 1.9, -3.6, 0.28, 3.8, 0.28);
    box("#ffffff", x, 1.9, 3.6, 0.28, 3.8, 0.28);
    box("#ffffff", x, 3.8, 0, 0.28, 0.28, 7.5);
    const vertices: number[] = [];
    for (let i = 0; i <= 12; i += 1) {
      const z = -3.6 + i * 0.6;
      vertices.push(x, 3.8, z, x + side * 2, 0, z);
    }
    for (let j = 0; j <= 6; j += 1) {
      const u = j / 6;
      vertices.push(x + side * 2 * u, 3.8 * (1 - u), -3.6, x + side * 2 * u, 3.8 * (1 - u), 3.6);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    world.add(
      new THREE.LineSegments(
        geometry,
        new THREE.LineBasicMaterial({ color: "#dfe8ff", transparent: true, opacity: 0.75 }),
      ),
    );
  };
  goal(1);
  goal(-1);

  (
    [
      [-18, -10.4],
      [18, -10.4],
    ] as const
  ).forEach(([x, z]) => {
    box("#0c1230", x, 4, z, 0.4, 8.6, 0.4);
    box("#0c1230", x, 8.8, z, 4.2, 2.6, 0.5);
    for (let i = 0; i < 3; i += 1) {
      for (let j = 0; j < 2; j += 1) {
        box("#fffbe0", x - 1.3 + i * 1.3, 8.2 + j * 1.2, z + 0.35, 0.9, 0.8, 0.2, world, true);
      }
    }
  });

  const pixel = 0.126;
  const unit = new THREE.BoxGeometry(pixel, pixel, pixel * 4);
  const figures: Array<InstanceType<typeof THREE.InstancedMesh>> = [];
  (
    [
      [silhouettes.apx, -6.2, 2.4],
      [silhouettes.bpx, 0.4, 0.6],
    ] as const
  ).forEach(([rows, x, z]) => {
    const on = (col: number, row: number): boolean => rows[row]?.[col] === "1";
    const points: Array<[number, number, boolean]> = [];
    for (let row = 0; row < 70; row += 1) {
      for (let col = 0; col < 40; col += 1) {
        if (!on(col, row)) continue;
        const edge = !(on(col - 1, row) && on(col + 1, row) && on(col, row - 1) && on(col, row + 1));
        points.push([col, row, edge]);
      }
    }
    const mesh = new THREE.InstancedMesh(
      unit,
      new THREE.MeshBasicMaterial({ color: "#ffffff" }),
      points.length,
    );
    const matrix = new THREE.Matrix4();
    const outline = new THREE.Color("#fff3cf");
    const fill = new THREE.Color("#0d1433");
    points.forEach((point, index) => {
      matrix.makeTranslation((point[0] - 19.5) * pixel, (65 - point[1]) * pixel, 0);
      mesh.setMatrixAt(index, matrix);
      mesh.setColorAt(index, point[2] ? outline : fill);
    });
    mesh.position.set(x, 0, z);
    world.add(mesh);
    figures.push(mesh);
  });

  const keeper = new THREE.Group();
  box("#ff8a3c", 0, 1.7, 0, 0.6, 1.3, 1, keeper);
  box("#10183a", 0, 0.6, 0, 0.5, 1.1, 0.8, keeper);
  box("#10183a", 0, 2.75, 0, 0.7, 0.7, 0.7, keeper);
  box("#ff8a3c", 0, 2.1, -0.85, 0.4, 0.4, 0.8, keeper);
  box("#ff8a3c", 0, 2.1, 0.85, 0.4, 0.4, 0.8, keeper);
  keeper.position.x = 15.6;
  world.add(keeper);

  const ball = new THREE.Group();
  box("#ffffff", 0, 0, 0, 0.9, 0.6, 0.6, ball);
  box("#ffffff", 0, 0, 0, 0.6, 0.9, 0.6, ball);
  box("#ffffff", 0, 0, 0, 0.6, 0.6, 0.9, ball);
  box("#10183a", 0, 0.05, 0.42, 0.3, 0.3, 0.12, ball);
  box("#10183a", 0.42, 0.05, 0, 0.12, 0.3, 0.3, ball);
  world.add(ball);
  const shadow = box("#2f7a34", 0, 0.02, 0, 0.9, 0.03, 0.9);

  const home: [number, number, number] = [4.4, 0.45, 3.6];
  let yaw = 0.34;
  let targetYaw = 0.34;
  let pointerX = 0;
  let kickAt: number | null = null;
  let settled = false;
  let scored = false;
  let drag: [number, number] | null = null;
  let dragStartY = 0;
  let moved = 0;
  let scrolling = false;
  let visible = true;
  let lastWidth = 0;
  let lastHeight = 0;
  let goals = 0;
  let shots = 0;
  let frame = 0;
  let lastTick = 0;
  let dead = false;
  let nodUntil = 0;

  const resize = (): void => {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height || (width === lastWidth && height === lastHeight)) return;
    lastWidth = width;
    lastHeight = height;
    renderer.setSize(Math.round(width / 3), Math.round(height / 3), false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };

  const shoot = (): void => {
    if (kickAt !== null) return;
    kickAt = performance.now();
    settled = false;
  };

  const turn = (direction: -1 | 1): void => {
    targetYaw = Math.max(-0.9, Math.min(1.1, targetYaw + direction * 0.14));
  };

  const onPointerDown = (event: PointerEvent): void => {
    drag = [event.clientX, targetYaw];
    dragStartY = event.clientY;
    moved = 0;
    scrolling = false;
    canvas.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: PointerEvent): void => {
    const bounds = canvas.getBoundingClientRect();
    pointerX = (event.clientX - bounds.left) / bounds.width - 0.5;
    if (!drag) return;
    const dx = (event.clientX - drag[0]) / bounds.width;
    const dy = event.clientY - dragStartY;
    if (!scrolling && Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(event.clientX - drag[0])) {
      scrolling = true;
      drag = null;
      return;
    }
    moved = Math.max(moved, Math.abs(dx));
    targetYaw = Math.max(-0.9, Math.min(1.1, drag[1] + dx * 2.4));
  };

  const onPointerUp = (): void => {
    if (drag && !scrolling && moved < 0.006) shoot();
    drag = null;
    scrolling = false;
  };

  canvas.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("pointercancel", onPointerUp);

  const observer = new IntersectionObserver((entries) => {
    visible = Boolean(entries[0]?.isIntersecting);
    if (visible) startLoop();
  });
  observer.observe(canvas);

  const onVisibility = (): void => {
    if (document.hidden) stopLoop();
    else if (visible) startLoop();
  };
  document.addEventListener("visibilitychange", onVisibility);

  const tick = (now: number): void => {
    if (dead) return;
    if (!visible || document.hidden) {
      frame = 0;
      return;
    }
    frame = requestAnimationFrame(tick);
    if (now - lastTick < 30) return;
    lastTick = now;
    resize();

    const calm = options.reducedMotion();
    const time = calm && kickAt === null ? 0.8 : now / 1000;
    yaw += (targetYaw + (calm ? 0 : pointerX * 0.12) - yaw) * 0.18;
    world.rotation.y = yaw;
    const look = calm ? 0 : pointerX * 0.22;
    const nod = !calm && now < nodUntil ? Math.sin(((nodUntil - now) / 700) * Math.PI) * 0.2 : 0;
    figures.forEach((figure) => {
      figure.rotation.y = -yaw + look;
      figure.rotation.x = nod;
    });

    const far = Math.max(47, 68 / Math.max(0.6, camera.aspect));
    camera.position.set(0, far * 0.36, far * 0.94);
    camera.lookAt(0, 7.2, 0);

    if (kickAt === null || !settled) keeper.position.z = Math.sin(time * 2.1) * 2.5;

    let position = home;
    if (kickAt !== null) {
      const u = (now - kickAt) / 620;
      if (u < 1) {
        position = [
          home[0] + (15.4 - home[0]) * u,
          0.45 + Math.sin(u * 2.5) * 2.2,
          home[2] * (1 - u),
        ];
      } else {
        if (!settled) {
          settled = true;
          scored = Math.abs(keeper.position.z) > 1.15;
          shots += 1;
          if (scored) goals += 1;
          nodUntil = scored ? now + 700 : 0;
          options.onShot({ goal: scored, goals, shots });
        }
        const v = Math.min(1, u - 1);
        position = scored
          ? [15.4 + v * 1.9, 0.45 + 0.9 * (1 - v), 0]
          : [15.4 - v * 5, 0.45 + Math.abs(Math.sin(v * 6)) * (1 - v), v * 3];
        if (u > 2.8) kickAt = null;
      }
    }

    ball.position.set(position[0], position[1], position[2]);
    ball.rotation.z = -position[0];
    shadow.position.set(position[0], 0.02, position[2]);
    renderer.render(scene, camera);
  };

  const startLoop = (): void => {
    if (dead || frame || !visible || document.hidden) return;
    frame = requestAnimationFrame(tick);
  };

  const stopLoop = (): void => {
    if (!frame) return;
    cancelAnimationFrame(frame);
    frame = 0;
  };

  startLoop();

  return {
    shoot,
    turn,
    destroy: () => {
      dead = true;
      stopLoop();
      canvas.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      renderer.dispose();
    },
  };
}
