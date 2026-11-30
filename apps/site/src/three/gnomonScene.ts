import {
  AmbientLight,
  BoxGeometry,
  Color,
  DirectionalLight,
  EdgesGeometry,
  GridHelper,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshLambertMaterial,
  OrthographicCamera,
  Scene,
  WebGLRenderer,
} from "three";
import { gnomonCells } from "../lib/gnomon";

/** One colour per layer, read from the page tokens so the scene matches the rest of the site. */
const LAYER_TOKENS = [
  "--orange",
  "--sky",
  "--green",
  "--yellow",
  "--purple",
  "--vermilion",
] as const;

const N = 6;
const GAP = 0.1;
const DROP_HEIGHT = 9;
/** Seconds each layer takes to fall; distance grows with time squared, like Galileo's ball. */
const FALL = 0.85;
/** Seconds between layers starting to fall. */
const STAGGER = 0.55;

export interface GnomonSceneOptions {
  /** Called with the number of layers that have landed, from 0 to 6. */
  onLanded?: (layers: number) => void;
  reducedMotion: boolean;
  finePointer: boolean;
}

interface Block {
  mesh: Mesh;
  edges: LineSegments;
  layer: number;
  restY: number;
}

function token(name: string, fallback: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

/**
 * The hero's 3D figure: the first six odd numbers as L-shaped layers of cubes.
 * Each layer falls in with constant acceleration and lands to complete a 6 by 6 square.
 */
export class GnomonScene {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  private readonly rig = new Group();
  private readonly blocks: Block[] = [];
  private readonly observer: ResizeObserver;
  private frame = 0;
  private startedAt = -1;
  private landed = -1;
  private visible = true;
  private tiltX = 0;
  private tiltY = 0;
  private targetX = 0;
  private targetY = 0;
  private disposed = false;

  constructor(
    private readonly host: HTMLElement,
    private readonly options: GnomonSceneOptions,
  ) {
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.domElement.setAttribute("aria-hidden", "true");
    host.appendChild(this.renderer.domElement);

    this.scene.add(new AmbientLight(0xffffff, 1.6));
    const sun = new DirectionalLight(0xffffff, 2.2);
    sun.position.set(-4, 10, 6);
    this.scene.add(sun);

    this.buildBlocks();
    // A faint floor grid, one cell per cube, so the falling layers have somewhere to land.
    const line = new Color(token("--line-strong", "#3b466b"));
    const floor = new GridHelper(8 * (1 + GAP), 8, line, line);
    floor.position.y = -0.51;
    this.rig.add(floor);
    this.scene.add(this.rig);

    this.camera.position.set(9, 7.5, 9);
    this.camera.lookAt(0, 0, 0);

    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(host);
    this.resize();

    if (options.finePointer && !options.reducedMotion) {
      window.addEventListener("pointermove", this.onPointer, { passive: true });
    }
    document.addEventListener("visibilitychange", this.onVisibility);
  }

  /** Starts (or restarts) the falling sequence. */
  play(): void {
    if (this.options.reducedMotion) {
      this.place(Number.POSITIVE_INFINITY);
      this.render();
      return;
    }
    this.startedAt = performance.now();
    this.landed = -1;
    this.loop();
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    if (visible) this.loop();
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    this.observer.disconnect();
    window.removeEventListener("pointermove", this.onPointer);
    document.removeEventListener("visibilitychange", this.onVisibility);
    for (const block of this.blocks) {
      block.mesh.geometry.dispose();
      (block.mesh.material as MeshLambertMaterial).dispose();
      block.edges.geometry.dispose();
    }
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private buildBlocks(): void {
    const box = new BoxGeometry(1, 1, 1);
    const edgeGeometry = new EdgesGeometry(box);
    const edgeMaterial = new LineBasicMaterial({ color: new Color(token("--bg", "#12172a")) });
    const offset = ((N - 1) * (1 + GAP)) / 2;

    for (const cell of gnomonCells(N)) {
      const tone = token(
        LAYER_TOKENS[(cell.layer - 1) % LAYER_TOKENS.length] ?? "--orange",
        "#e69f00",
      );
      const mesh = new Mesh(box, new MeshLambertMaterial({ color: new Color(tone) }));
      const edges = new LineSegments(edgeGeometry, edgeMaterial);
      mesh.add(edges);
      mesh.position.set(cell.col * (1 + GAP) - offset, 0, cell.row * (1 + GAP) - offset);
      this.rig.add(mesh);
      this.blocks.push({ mesh, edges, layer: cell.layer, restY: 0 });
    }
    this.place(Number.NEGATIVE_INFINITY);
  }

  /** Positions every block for a time in seconds since the sequence started. */
  private place(seconds: number): number {
    let landed = 0;
    for (let layer = 1; layer <= N; layer++) {
      const local = (seconds - (layer - 1) * STAGGER) / FALL;
      const t = Math.min(1, Math.max(0, local));
      // Constant acceleration: the remaining height shrinks with (1 - t^2).
      const y = DROP_HEIGHT * (1 - t * t);
      for (const block of this.blocks) {
        if (block.layer !== layer) continue;
        block.mesh.position.y = block.restY + y;
        block.mesh.visible = local > 0;
      }
      if (t >= 1) landed = layer;
    }
    return landed;
  }

  private loop = (): void => {
    if (this.disposed) return;
    cancelAnimationFrame(this.frame);
    if (!this.visible || document.hidden) return;

    const now = performance.now();
    if (this.startedAt >= 0) {
      const landed = this.place((now - this.startedAt) / 1000);
      if (landed !== this.landed) {
        this.landed = landed;
        this.options.onLanded?.(landed);
      }
    }

    // Slow turn plus a gentle tilt towards the pointer.
    this.tiltX += (this.targetX - this.tiltX) * 0.06;
    this.tiltY += (this.targetY - this.tiltY) * 0.06;
    const idle = this.options.reducedMotion ? 0 : now / 9000;
    this.rig.rotation.y = idle + this.tiltX * 0.35;
    this.rig.rotation.x = this.tiltY * 0.12;

    this.render();
    if (!this.options.reducedMotion) this.frame = requestAnimationFrame(this.loop);
  };

  private render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  private resize(): void {
    const { clientWidth: w, clientHeight: h } = this.host;
    if (w === 0 || h === 0) return;
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    // Fit the square plus the drop height, whichever way the frame is shaped.
    const fit = 4.4;
    const half = aspect > 1 ? fit : fit / Math.min(1, aspect * 1.1);
    this.camera.left = -half * aspect;
    this.camera.right = half * aspect;
    this.camera.top = half;
    this.camera.bottom = -half;
    this.camera.updateProjectionMatrix();
    this.render();
  }

  private onPointer = (event: PointerEvent): void => {
    this.targetX = (event.clientX / window.innerWidth) * 2 - 1;
    this.targetY = (event.clientY / window.innerHeight) * 2 - 1;
  };

  private onVisibility = (): void => {
    if (!document.hidden) this.loop();
  };
}
