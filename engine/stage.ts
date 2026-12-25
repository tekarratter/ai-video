// Runs one Motion Canvas scene with random access: ask for any time, get that frame.
// The web preview and the renderer (seek2mp4 calls window.seek) both go through here.
import { makeScene2D, Node } from '@motion-canvas/2d';
import { DependencyContext, Logger, PlaybackManager, PlaybackStatus, ValueDispatcher, Vector2, createSignal, waitFor } from '@motion-canvas/core';
import { Box, Tree, Video, clock, sweepBitmaps } from './box';

/* eslint-disable @typescript-eslint/no-explicit-any */
export type StageInfo = { width: number; height: number; fps: number; frame: () => number };

/** Lays the Box tree out and compares it with the previous frame before Motion Canvas paints it. */
class Surface extends Node {
  constructor(private root: Box, private tree: Tree, props: any = {}) { super(props); this.add(root); }
  /** @returns whether anything on screen changed */
  prepare(): boolean {
    this.root.update(this.tree);
    if (this.tree.dirty) { this.tree.dirty = false; this.root.measure(); }
    this.root.place(null);
    this.tree.tick(this.tree.tick() + 1);
    return this.root.stamp();
  }
}

let canvases = 0;
class NoEvents { get onChanged() { return new ValueDispatcher([]).subscribable; } set() {} register() { return 0; } }

export class Stage {
  private scene: any;
  private tree: Tree;
  private time = createSignal(0);
  private queue: Promise<unknown> = Promise.resolve();
  private disposed = false;
  readonly ready: Promise<void>;
  root!: Box;
  private surface!: Surface;
  private canvas = ''; // which canvas (and size) holds the last frame

  constructor(readonly info: { width: number; height: number; fps: number }, build: (stage: Stage, info: StageInfo) => Node) {
    const { width, height, fps } = info;
    this.tree = new Tree(width, height);
    const frame = () => { clock.reads++; return Math.floor(this.time() * fps + 1e-4); };
    const self = this;
    const scene: any = makeScene2D(function* (view) {
      self.root = new Box({ css: { position: 'absolute', left: 0, top: 0, width, height, overflow: 'hidden' }, children: build(self, { width, height, fps, frame }) });
      self.tree.root.append(self.root.el);
      view.add((self.surface = new Surface(self.root, self.tree)));
      yield* waitFor(1e6);
    });
    const playback = new PlaybackManager();
    this.scene = new scene.klass({
      name: 'video', size: new Vector2(width, height), resolutionScale: 1, playback: new PlaybackStatus(playback), logger: new Logger(),
      config: scene.config, meta: scene.meta, timeEventsClass: NoEvents, sharedWebGLContext: null, experimentalFeatures: false,
    });
    playback.setup([this.scene]);
    this.ready = this.scene.reset();
  }

  /** Create or remove nodes while the video runs (they register with this scene). */
  run<T>(fn: () => T): T { return this.scene.execute(fn); }

  /**
   * Draw time `t` (seconds). Resolves once images and video frames for that time are on the canvas: `false` when the
   * canvas already showed exactly this picture and nothing had to be drawn.
   */
  draw(ctx: CanvasRenderingContext2D, t: number): Promise<boolean> {
    const job = this.queue.then(async () => {
      await this.ready;
      if (this.disposed) return false;
      const { canvas } = ctx, k = canvas.width / this.info.width, view = this.scene.getView();
      if (this.scene.resolutionScale !== k) { this.scene.resolutionScale = k; view.scale(k); view.position([canvas.width / 2, canvas.height / 2]); }
      const id = `${(canvas as any).stageId ??= ++canvases}:${canvas.width}x${canvas.height}`;
      let changed = this.canvas !== id;
      this.time(t);
      this.tree.frame++;
      // files that are still loading and video seeks are awaited first, so a frame is painted once, complete
      for (let i = 0; i < 10; i++) {
        changed = this.scene.execute(() => this.surface.prepare()) || changed;
        if (!DependencyContext.hasPromises()) break;
        await DependencyContext.consumePromises();
      }
      if (!changed) return false;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      this.scene.execute(() => this.scene.draw(ctx));
      ctx.restore();
      this.canvas = id;
      sweepBitmaps(this.tree);
      return true;
    });
    this.queue = job.catch(() => {});
    return job;
  }

  /** Preview: a video on screen has no picture for this time yet. */
  get busy() { return !!this.root?.findAll((n): n is Video => n instanceof Video).some((v) => v.shown && v.busy); }

  dispose() {
    this.queue = this.queue.then(() => {
      this.disposed = true;
      try { this.root?.dispose(); this.scene.getView().dispose(); } catch (e) { console.warn(e); }
      this.tree.dispose();
      DependencyContext.consumePromises().catch(() => {});
    });
  }
}
