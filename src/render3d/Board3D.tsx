// ============================================================================
// BOARD3D
//
// The three.js presentation for true-3D (Phase 4). Builds the static arena
// (ice, boards, glass, arena floor, lights - Task 4) and now the animated
// actors on top of it: one skater/goalie per drill player, a marker per
// coach, and the puck, all driven by the playback frame stream.
//
// Separate lifecycles keep editing responsive:
//   - the FIRST owns the expensive, one-per-mount lifecycle: the real WebGL
//     context, the static arena, the orbit camera. It depends only on
//     `cameraStore`/`quality`; a quality change recreates the scene.
//   - the SECOND owns the actors: it rebuilds only when roster identity or
//     appearance changes and repaints synchronously on every playback frame. It
//     never touches the renderer/canvas lifecycle - only the actor group the
//     first effect leaves parented under `scene`.
//   - Routes and equipment update independently of the player models.
//
// React 18 StrictMode's dev-only double-invoke (setup -> cleanup -> setup,
// all synchronous) is naturally safe for both: the first effect has no
// shared-claim cache to worry about (see the original module note this
// replaced), and the second's model cache is idempotent - loading the same
// URL twice returns the same in-flight/resolved promise.
// ============================================================================

import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { useAppState, useCommands } from '@/hooks/useAppState';
import { prepareShaders } from './prepareShaders';
import { useEditorRuntime } from '@/hooks/useEditorRuntime';
import type { RenderQuality } from '@/render/quality';
import type { CoachMarker, Drill, ID, Point, Player } from '@/core/types';
import { jerseyColor } from '@/core/types';
import { RINK } from '@/core/constants';
import { orbitFromCamera, ORBIT_FOV_DEGREES } from './orbit';
import { RINK_SCALE, rinkToWorld, worldToRink } from './worldMap';
import { worldToScreen } from '@/utils/geometry';
import { createArenaInSteps, type Arena, ARENA_BACKGROUND } from './arena/arena';
import { loadEnvironment } from './arena/bakedEnvironment';
import { createPostFx, type PostFx } from './arena/postfx';
import { excludeFromReflection, NO_REFLECT_LAYER } from './arena/iceReflection';
import { isSoftwareRenderer } from './gpuTier';
import { createRouteOverlay3D } from './scene/routeOverlay';
import { createEquipmentOverlay3D } from './scene/equipment3D';
import { actorSignature } from './actorSignature';
import { createContactShadows } from './scene/contactShadows';
import { createIceSpray } from './scene/iceSpray';
import { createPuckTrail } from './scene/puckTrail';
import { getTargetNet } from '@/engine/puck';
import {
  createActor,
  createCoachMarker,
  createPuck,
  isProgressWrap,
  resolveMixerDelta,
  type Actor,
  type MarkerActor,
} from './scene/actors';
import { loadModel } from './modelCache';
import { markBoard3DActorsBuilt, recordBoard3DFrame } from './board3dCounters';
import {
  pointerDistance,
  rotationFromDrag,
  zoomFromPinch,
  zoomFromWheel,
  type PointerPoint,
} from './orbitGestures';

/** Same cap the 2D canvas path applies (useCanvasLayers.ts) - a 3x/4x phone gains nothing past this. */
const MAX_DEVICE_PIXEL_RATIO = 2;
const CAMERA_FOV_DEGREES = ORBIT_FOV_DEGREES;
const CAMERA_NEAR = 0.1;
const CAMERA_FAR = 500;
/** Every non-goalie skater's accent trim - white, matching the 2D palette's `trim` colour for both teams (`skaterPalette.ts`). */
const ACCENT_COLOR = '#ffffff';
/** Contact-shadow radii (world metres) under each kind of figure on the ice. */
const SKATER_SHADOW_RADIUS = 0.62;
const GOALIE_SHADOW_RADIUS = 0.9;
const COACH_SHADOW_RADIUS = 0.58;
const PUCK_SHADOW_RADIUS = 0.07;

/**
 * The puck is modelled at its real size (7.6 cm across), which is right up
 * close and a speck from the press box. Past this distance (metres) it grows
 * with the camera distance, up to PUCK_MAX_SCREEN_BOOST times, so a coach can
 * still follow it from the wide views.
 */
const PUCK_TRUE_SIZE_DISTANCE = 14;
const PUCK_MAX_SCREEN_BOOST = 3;
const PUCK_HALF_HEIGHT = 0.0127;

function keepPuckVisible(puck: THREE.Object3D | null, camera: THREE.Camera, baseY = PUCK_HALF_HEIGHT): void {
  if (!puck) return;
  const distance = camera.position.distanceTo(puck.position);
  const boost = Math.min(PUCK_MAX_SCREEN_BOOST, Math.max(1, distance / PUCK_TRUE_SIZE_DISTANCE));
  const scaleY = 1 + (boost - 1) * 0.5;
  puck.scale.set(boost, scaleY, boost);
  puck.position.y = Math.max(baseY, PUCK_HALF_HEIGHT * scaleY);
}
/** A flying puck's streak: this many seconds of travel, never longer than the cap (metres). */
const PUCK_TRAIL_SECONDS = 0.085;
const PUCK_TRAIL_MAX_METERS = 2.6;

export interface Board3DProps {
  /**
   * Gates the arena's shadow-casting light (see `buildArena`'s option of the
   * same name). AppShell.tsx reads the live auto-degrade tier
   * (`qualityStore.ts` - shared with the 2D canvas path, see its own header)
   * and passes it here on every mount. The 'high' default only matters for a
   * caller that mounts Board3D directly without going through AppShell (a
   * unit test, a future Storybook-style harness).
   */
  quality?: RenderQuality;
}

export default function Board3D({ quality: requestedQuality = 'high' }: Board3DProps = {}) {
  // A CPU-drawn WebGL (no usable GPU) always gets the light tier: the full
  // arena would take tens of seconds to draw its first frame there.
  const quality: RenderQuality = isSoftwareRenderer() ? 'low' : requestedQuality;
  const { camera: cameraStore, playback, quality: qualityStore } = useEditorRuntime();
  const { state } = useAppState();
  const commands = useCommands();
  const commandsRef = useRef(commands);
  commandsRef.current = commands;
  const containerRef = useRef<HTMLDivElement>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  /** The puck, so each render can keep it readable from a distance (see `keepPuckVisible`). */
  const puckRootRef = useRef<THREE.Object3D | null>(null);
  const puckBaseYRef = useRef(PUCK_HALF_HEIGHT);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const draggingPlayerRef = useRef<{ id: ID; hasMoved: boolean; startX: number; startY: number } | null>(null);
  const draggingCoachRef = useRef<{ id: ID; hasMoved: boolean; startX: number; startY: number } | null>(null);
  const icePlaneRef = useRef(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));
  const raycasterRef = useRef(new THREE.Raycaster());
  const mouseVecRef = useRef(new THREE.Vector2());

  // The actor effect reads the CURRENT drill every frame (60x/second while
  // playing) without re-subscribing to the frame stream on every edit - it
  // depends on the roster signature to know when to rebuild the actor set.
  const drillRef = useRef<Drill>(state.drill);
  drillRef.current = state.drill;
  const selectedPlayerIdRef = useRef<ID | null>(state.selection.selectedPlayerId);
  selectedPlayerIdRef.current = state.selection.selectedPlayerId;
  const rosterSignature = actorSignature(state.drill);

  // --------------------------------------------------------------------------
  // Renderer / arena / camera - created once per mount.
  // --------------------------------------------------------------------------

  const sceneRef = useRef<THREE.Scene | null>(null);
  const routesRef = useRef<THREE.Group | null>(null);
  const routesVisibleRef = useRef(true);
  routesVisibleRef.current = true;
  const renderRef = useRef<() => void>(() => {});
  const renderFrameRef = useRef<() => void>(() => {});
  /** Lights the goal light behind a net; set by the renderer effect, called per frame. */
  const goalLightRef = useRef<(side: 'left' | 'right' | null) => void>(() => {});
  // Bumped every time the renderer effect below (re)creates the
  // THREE.Scene - included in the actor effect's deps so it re-runs and
  // re-reads `sceneRef.current` instead of going on adding actors to a scene
  // object the renderer effect has already torn down. Load-bearing now that
  // `quality` is a live prop (AppShell.tsx reads the shared auto-degrade
  // tier - see `Board3DProps.quality`'s own doc comment): the renderer
  // effect's deps are `[cameraStore, quality]`, so a quality change tears
  // down and rebuilds the whole scene, and without this the actor effect
  // would keep adding to the torn-down scene object instead of the new one.
  const [sceneEpoch, setSceneEpoch] = useState(0);
  /** True until the first frame is drawn; the arena is being prepared. */
  const [preparing, setPreparing] = useState(true);
  /** Settles when the arena can be drawn. Replaced along with the scene. */
  const arenaReadyRef = useRef<Promise<void>>(Promise.resolve());
  const prepareActorsRef = useRef<(actors: THREE.Object3D, cancelled: () => boolean) => Promise<void>>(async () => {});

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // preserveDrawingBuffer: this renderer has no ticker - like WebGLRenderer
    // (the 2D pipeline's Pixi renderer, src/render/webgl/WebGLRenderer.ts),
    // it only calls render() on an actual camera change or playback frame
    // tick, so it can sit for a long time between draws (e.g. a static camera
    // with no route authored). Without this flag the browser is free to
    // clear the drawing buffer after compositing a frame; a caller reading
    // the canvas back afterward (e2e/board3d.spec.ts's pixel sample, a
    // `toHaveScreenshot()` capture) could see it go blank even though nothing
    // ever told it to clear - see WebGLRenderer.ts's own comment on the same
    // flag for the worked-out reasoning.
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality === 'low' ? 1 : quality === 'medium' ? 1.5 : MAX_DEVICE_PIXEL_RATIO));
    renderer.shadowMap.enabled = quality === 'high';
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // The shadow map is redrawn only when something on the ice moved, not on
    // every camera change: orbiting, zooming or a preset flight re-skins
    // every player once per frame instead of twice.
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.setClearColor(ARENA_BACKGROUND, 1);
    // Draw calls and triangles are counted across every pass of a frame.
    renderer.info.autoReset = false;
    // Asking for each program's build log stops the page until it is built.
    renderer.debug.checkShaderErrors = import.meta.env.DEV;
    // A stable hook for e2e (board3d.spec.ts) and the "tabletop rink" visual
    // baseline to find this canvas by, independent of DOM order - unlike the
    // flat 2D pair, there is exactly one of these and it is the only canvas
    // mounted while the 3D view is active.
    renderer.domElement.setAttribute('data-board3d', '');
    // `setSize(..., false)` below sizes only the drawing buffer (CSS px x
    // pixel ratio). Without a CSS size the canvas showed at that buffer size,
    // so on any screen with display scaling (every phone, retina laptops,
    // Windows at 125-150%) the view was cropped to its top-left corner.
    Object.assign(renderer.domElement.style, { display: 'block', width: '100%', height: '100%' });
    rendererRef.current = renderer;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(ARENA_BACKGROUND);
    scene.fog = new THREE.Fog(ARENA_BACKGROUND, 150, 340);
    // Arrives a piece at a time; see `prepare`. Nothing is drawn until it has.
    let arena: Arena | null = null;
    let unsubscribeLogo = () => {};
    // The building reflects in the ice, glass and helmets: baked once in
    // `prepare` below (and again on context restore).
    let removeEnvironment = () => {};
    sceneRef.current = scene;
    setSceneEpoch(epoch => epoch + 1);

    const perspectiveCamera = new THREE.PerspectiveCamera(
      CAMERA_FOV_DEGREES,
      1,
      CAMERA_NEAR,
      CAMERA_FAR
    );
    // Flat on-ice overlays and the stands live on the no-reflect layer; the main camera sees them.
    perspectiveCamera.layers.enable(NO_REFLECT_LAYER);
    cameraRef.current = perspectiveCamera;
    let postFx: PostFx | null = null;
    if (quality === 'high') {
      try {
        postFx = createPostFx(renderer, scene, perspectiveCamera);
      } catch {
        postFx = null;
      }
    }

    let lastPovPlayerId: ID | null = null;

    /** Positions the three.js camera from the current camera-store snapshot. */
    const applyOrbit = () => {
      const snapshot = cameraStore.getSnapshot();
      const tilt = snapshot.camera.tilt ?? 0;

      // Low-angle Player POV chase mode (tilt >= 1.2):
      // Smoothly tracks behind the puck carrier (or receiver during passes)
      // while staying clamped inside the rink boards.
      if (tilt >= 1.2) {
        const frame = playback.getFrame();
        const drill = drillRef.current;
        const carrierId =
          frame.puck?.carrierId ??
          frame.puck?.intendedReceiverId ??
          (frame.progress === 0 ? drill.players.find(p => p.hasPuck)?.id : undefined);
        const targetPlayerId = carrierId ?? lastPovPlayerId ?? drill.players.find(p => p.role !== 'G')?.id ?? drill.players[0]?.id;
        const targetPlayer = targetPlayerId ? drill.players.find(p => p.id === targetPlayerId) : null;

        if (targetPlayer) {
          lastPovPlayerId = targetPlayer.id;
          const targetPos = frame.positions[targetPlayer.id] ?? { x: targetPlayer.x, y: targetPlayer.y };
          const worldPos = rinkToWorld(targetPos);
          const playerFrame = frame.playerFrames[targetPlayer.id];
          const heading = playerFrame?.heading ?? (targetPlayer.team === 'home' ? 0 : Math.PI);

          const eyeHeight = 1.75;
          const chaseDistance = 3.4;
          const lookAhead = 8.5;
          const maxX = (RINK.width * RINK_SCALE) / 2 - 0.9;
          const maxZ = (RINK.height * RINK_SCALE) / 2 - 0.9;

          const camX = Math.max(-maxX, Math.min(maxX, worldPos.x - Math.cos(heading) * chaseDistance));
          const camY = eyeHeight;
          const camZ = Math.max(-maxZ, Math.min(maxZ, worldPos.z - Math.sin(heading) * chaseDistance));

          const puckWorld = frame.puck?.visible ? rinkToWorld(frame.puck) : null;
          const lookX = puckWorld && !frame.puck?.carrierId ? puckWorld.x : worldPos.x + Math.cos(heading) * lookAhead;
          const lookY = eyeHeight * 0.6;
          const lookZ = puckWorld && !frame.puck?.carrierId ? puckWorld.z : worldPos.z + Math.sin(heading) * lookAhead;

          perspectiveCamera.position.set(camX, camY, camZ);
          perspectiveCamera.lookAt(lookX, lookY, lookZ);
          return;
        }
      }

      const { azimuth, polar, distance, target } = orbitFromCamera(
        snapshot.camera,
        snapshot.viewport
      );
      const horizontalRadius = distance * Math.cos(polar);
      perspectiveCamera.position.set(
        target.x + horizontalRadius * Math.sin(azimuth),
        target.y + distance * Math.sin(polar),
        target.z + horizontalRadius * Math.cos(azimuth)
      );
      perspectiveCamera.lookAt(target.x, target.y, target.z);
    };

    let playbackRenderTick = 0;
    let disposed = false;
    /** Nothing is drawn before the shaders are ready; drawing would wait for them. */
    let prepared = false;

    /** `cameraOnly`: nothing on the ice moved, so the shadow map can be reused. */
    const render = (cameraOnly = false) => {
      if (!prepared || !arena) return;
      const playing = playback.isPlaying;
      // During continuous 60fps playback, interleave the soft shadow-map pass
      // and the planar ice-reflection pass on alternating frames (30Hz each)
      // so both never spike the same frame. Camera orbits, scrubs, and paused
      // frames always update immediately for razor-sharp accuracy.
      const shouldUpdateShadow = !cameraOnly && (!playing || playbackRenderTick % 2 === 0);
      const shouldUpdateReflection = cameraOnly || !playing || playbackRenderTick % 2 === 1;
      if (playing) playbackRenderTick += 1;

      if (shouldUpdateShadow) renderer.shadowMap.needsUpdate = true;
      applyOrbit();
      perspectiveCamera.updateMatrixWorld();
      keepPuckVisible(puckRootRef.current, perspectiveCamera, puckBaseYRef.current);
      const start = performance.now();
      renderer.info.reset();
      arena.update(perspectiveCamera);
      if (shouldUpdateReflection) {
        arena.renderReflection(renderer, scene, perspectiveCamera);
      }
      if (postFx) postFx.render();
      else renderer.render(scene, perspectiveCamera);
      const now = performance.now();
      recordBoard3DFrame(now - start, renderer.info.render.calls, renderer.info.render.triangles);
      if (playing) {
        qualityStore.reportFrameTimestamp(now, now - start);
      } else {
        qualityStore.resetPacing();
      }
    };
    renderRef.current = render;

    const resize = () => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (width === 0 || height === 0) return;
      cameraStore.setViewport(width, height);
      renderer.setSize(width, height, false);
      postFx?.setSize(width, height);
      const buffer = renderer.getDrawingBufferSize(new THREE.Vector2());
      arena?.setSize(buffer.x, buffer.y);
      perspectiveCamera.aspect = width / height;
      perspectiveCamera.updateProjectionMatrix();
      render();
    };

    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);

    // Re-render on every camera change: a pan, a pinch, or ViewControls'
    // rAF-driven spin/tilt animation, all synchronously - the same contract
    // CanvasSurface's own camera subscription follows.
    const unsubscribe = cameraStore.subscribe(() => render(true));

    // High tier draws into a texture first; the others straight to the screen.
    const offscreen = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
    const drawTarget = postFx ? offscreen : null;
    const isDisposed = () => disposed;
    prepareActorsRef.current = (actors, cancelled) =>
      prepareShaders(renderer, [actors], perspectiveCamera, scene, drawTarget, () => disposed || cancelled());
    const prepare = async () => {
      const [built, saved] = await Promise.all([createArenaInSteps(quality), loadEnvironment()]);
      if (disposed) return built.dispose();
      arena = built;
      scene.add(arena.root);
      // A new team logo re-bakes the sheet; the arena re-uploads it.
      unsubscribeLogo = arena.onLogoChange(() => renderRef.current());
      goalLightRef.current = side => built.setGoalLight(side);
      const buffer = renderer.getDrawingBufferSize(new THREE.Vector2());
      arena.setSize(buffer.x, buffer.y);

      // Lights are counted from the scene, so they are not prepared themselves.
      // Players are not here either: they prepare on their own once loaded.
      const pieces = () => [
        ...built.root.children.filter(child => child.name !== 'lights'),
        ...scene.children.filter(child => child !== built.root && child.name !== 'actors'),
      ];
      if (!saved && quality !== 'low') {
        // Working the reflection out means drawing the arena without it first,
        // which takes a program of its own for every surface.
        await prepareShaders(renderer, pieces(), perspectiveCamera, scene, offscreen, isDisposed);
        if (disposed) return;
      }
      removeEnvironment = arena.captureEnvironment(renderer, scene, saved);
      await prepareShaders(renderer, pieces(), perspectiveCamera, scene, drawTarget, isDisposed);
      if (disposed) return;
      // The first drawing sends every painted surface to the graphics chip.
      // The mirrored view is a drawing of its own, so it takes a turn first.
      applyOrbit();
      perspectiveCamera.updateMatrixWorld();
      arena.update(perspectiveCamera);
      arena.renderReflection(renderer, scene, perspectiveCamera);
      await new Promise(resolve => setTimeout(resolve));
      if (disposed) return;
      prepared = true;
      render();
      setPreparing(false);
    };
    setPreparing(true);
    arenaReadyRef.current = prepare();

    // Cancel webglcontextlost so the browser is allowed to restore the context,
    // and re-bake the PMREM environment map once the GPU context returns.
    const onContextLost = (event: Event) => {
      event.preventDefault();
    };
    const onContextRestored = () => {
      if (!prepared || !arena) return;
      const restored = arena;
      removeEnvironment();
      void loadEnvironment().then(saved => {
        if (disposed) return;
        removeEnvironment = restored.captureEnvironment(renderer, scene, saved);
        render();
      });
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    if (typeof window !== 'undefined') {
      (window as unknown as { __BOARD3D__: unknown }).__BOARD3D__ = {
        camera: perspectiveCamera,
        scene,
        renderer,
        drillRef,
        renderNow: render,
      };
    }

    return () => {
      disposed = true;
      unsubscribe();
      resizeObserver.disconnect();
      offscreen.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      if (typeof window !== 'undefined') {
        delete (window as unknown as { __BOARD3D__?: unknown }).__BOARD3D__;
      }
      container.removeChild(renderer.domElement);
      renderer.dispose();
      try {
        renderer.forceContextLoss();
      } catch {
        /* already lost - nothing left to release */
      }
      goalLightRef.current = () => {};
      removeEnvironment();
      postFx?.dispose();
      arena?.dispose();
      unsubscribeLogo();
      scene.clear();
      sceneRef.current = null;
      cameraRef.current = null;
      rendererRef.current = null;
      renderRef.current = () => {};
    };
  }, [cameraStore, quality, playback, qualityStore]);

  // --------------------------------------------------------------------------
  // Actors - rebuilt when identities or appearance change; repainted synchronously on every playback frame.
  // `sceneEpoch` is in the deps purely so this effect re-runs and re-reads
  // `sceneRef.current` whenever the renderer effect (re)creates the scene -
  // see `sceneEpoch`'s own doc comment above.
  // --------------------------------------------------------------------------

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    let cancelled = false;
    const actorGroup = new THREE.Group();
    actorGroup.name = 'actors';
    // Shown once its shaders are ready: drawing it sooner would stop the page.
    actorGroup.visible = false;
    scene.add(actorGroup);

    const skaterActors = new Map<ID, Actor>();
    const coachMarkers = new Map<ID, MarkerActor>();
    const puckActor = createPuck();
    puckActor.root.visible = false;
    actorGroup.add(puckActor.root);
    puckRootRef.current = puckActor.root;
    const possessionHalo = new THREE.Group();
    possessionHalo.name = 'possession-halo';
    possessionHalo.visible = false;

    // Multi-tier possession beacon for prominent 3D puck carrier tracking
    // About a stick's reach round the carrier: marks the puck, not a crater.
    const haloGeometry = new THREE.RingGeometry(0.5, 0.6, 48);
    const haloMaterial = new THREE.MeshBasicMaterial({
      color: '#f59e0b',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    });
    const outerRing = new THREE.Mesh(haloGeometry, haloMaterial);
    outerRing.rotation.x = -Math.PI / 2;
    possessionHalo.add(outerRing);

    const discGeometry = new THREE.CircleGeometry(0.5, 36);
    const discMaterial = new THREE.MeshBasicMaterial({
      color: '#fef08a',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.12,
    });
    const innerDisc = new THREE.Mesh(discGeometry, discMaterial);
    innerDisc.rotation.x = -Math.PI / 2;
    innerDisc.position.y = -0.002;
    possessionHalo.add(innerDisc);

    actorGroup.add(possessionHalo);

    const selectHaloGeometry = new THREE.RingGeometry(0.62, 0.72, 48);
    const selectHaloMaterial = new THREE.MeshBasicMaterial({ color: '#38bdf8', side: THREE.DoubleSide, transparent: true, opacity: 0.92 });
    const selectionHalo = new THREE.Mesh(selectHaloGeometry, selectHaloMaterial);
    selectionHalo.rotation.x = -Math.PI / 2;
    selectionHalo.name = 'selection-halo';
    selectionHalo.visible = false;
    actorGroup.add(selectionHalo);

    const contactShadows = createContactShadows();
    actorGroup.add(contactShadows.root);
    const iceSpray = createIceSpray();
    actorGroup.add(iceSpray.root);
    const puckTrail = createPuckTrail();
    actorGroup.add(puckTrail.root);
    for (const flat of [contactShadows.root, possessionHalo, selectionHalo]) excludeFromReflection(flat);

    // dt for the mixers is a PROGRESS delta times duration, not wall-clock
    // time - see the module header: scrubbing the timeline must move the
    // stride exactly as far as playing it would, and a paused rAF clock
    // still needs frame N+1 to render at a real dt of >0 relative to frame N.
    // The delta is signed: a backward scrub is a legitimate reverse delta
    // and must play the stride backward, not freeze it - `resolveMixerDelta`
    // only zeroes it out across a loop-wrap jump (see its own doc comment).
    let lastProgress = playback.getFrame().progress;

    const disposeActors = () => {
      for (const actor of skaterActors.values()) {
        actorGroup.remove(actor.root);
        actor.dispose();
      }
      skaterActors.clear();
      for (const marker of coachMarkers.values()) {
        actorGroup.remove(marker.root);
        marker.dispose();
      }
      coachMarkers.clear();
    };

    /** The puck's rink position + vertical height in metres, or null when absent. */
    const resolvePuckState = (): { point: Point; y: number } | null => {
      const frame = playback.getFrame();
      const drill = drillRef.current;

      if (frame.puck) {
        if (!frame.puck.visible) return null;
        // When carried in 3D, place the puck right in front of the 3D skater's
        // stick reach (~0.74m) rather than 2D's enlarged token bladePosition (~1.6m).
        if (frame.puck.state === 'possessed' && frame.puck.carrierId) {
          const carrierPos = frame.positions[frame.puck.carrierId];
          const carrierFrame = frame.playerFrames[frame.puck.carrierId];
          if (carrierPos && carrierFrame) {
            const stickReachRink = 0.74 / RINK_SCALE;
            const lateralRink = 0.16 / RINK_SCALE;
            const h = carrierFrame.heading;
            return {
              point: {
                x: carrierPos.x + Math.cos(h) * stickReachRink - Math.sin(h) * lateralRink,
                y: carrierPos.y + Math.sin(h) * stickReachRink + Math.cos(h) * lateralRink,
              },
              y: PUCK_HALF_HEIGHT,
            };
          }
        }
        // Subtle realistic height arc for shots in flight so they visibly rise toward the net/pads
        let y = PUCK_HALF_HEIGHT;
        if (frame.puck.state === 'shot') {
          y = 0.28;
        }
        return { point: { x: frame.puck.x, y: frame.puck.y }, y };
      }

      // EMPTY_FRAME: place on the starting carrier's stick or at `drill.initialPuck`.
      const holder = drill.players.find(player => player.hasPuck);
      if (holder) {
        const heading = holder.role === 'G'
          ? (holder.x < RINK.centerX ? 0 : Math.PI)
          : (holder.team === 'home' ? 0 : Math.PI);
        const reach = 0.74 / RINK_SCALE;
        return {
          point: { x: holder.x + Math.cos(heading) * reach, y: holder.y + Math.sin(heading) * reach },
          y: PUCK_HALF_HEIGHT,
        };
      }
      if (drill.initialPuck) {
        return { point: { ...drill.initialPuck }, y: PUCK_HALF_HEIGHT };
      }
      return null;
    };

    const renderFrame = () => {
      positionFrame();
      renderRef.current();
    };
    renderFrameRef.current = renderFrame;

    /** Places every actor, shadow, spray and the puck for the current frame, without drawing. */
    const positionFrame = () => {
      const frame = playback.getFrame();
      // `wrapped` is the same test `resolveMixerDelta` used internally to
      // zero out `dt` on a loop wrap, computed again here because a wrapped
      // dt=0 and a genuinely-paused dt=0 must be told apart downstream: a
      // pause should hold a clip crossfade mid-blend, a wrap should snap it
      // (see actors.ts's `isProgressWrap` doc comment).
      const wrapped = isProgressWrap(frame.progress, lastProgress);
      const dt = resolveMixerDelta(frame.progress, lastProgress, frame.durationSeconds);
      lastProgress = frame.progress;

      const drill = drillRef.current;
      const carrierId = frame.puck?.carrierId ?? (frame.progress === 0 ? drill.players.find(player => player.hasPuck)?.id : undefined);
      const carrier = drill.players.find(player => player.id === carrierId);
      possessionHalo.visible = Boolean(carrier);
      if (carrier) {
        const world = rinkToWorld(frame.positions[carrier.id] ?? { x: carrier.x, y: carrier.y });
        possessionHalo.position.set(world.x, 0.025, world.z);
        const timeSeconds = frame.progress * frame.durationSeconds;
        const pulse = 1.0 + 0.06 * Math.sin(timeSeconds * 5.5);
        possessionHalo.scale.set(pulse, 1, pulse);
        outerRing.rotation.z = timeSeconds * 0.9;
      }

      const selectedId = selectedPlayerIdRef.current;
      const selected = selectedId ? drill.players.find(p => p.id === selectedId) : null;
      selectionHalo.visible = Boolean(selected);
      if (selected) {
        const world = rinkToWorld(frame.positions[selected.id] ?? { x: selected.x, y: selected.y });
        selectionHalo.position.set(world.x, 0.02, world.z);
      }
      contactShadows.begin();
      iceSpray.begin();
      drill.players.forEach((player, index) => {
        const actor = skaterActors.get(player.id);
        if (!actor) return;
        const pos = frame.positions[player.id] ?? { x: player.x, y: player.y };
        const playerFrame = frame.playerFrames[player.id];
        const defaultHeading =
          player.role === 'G'
            ? (player.x < RINK.centerX ? 0 : Math.PI)
            : (player.team === 'home' ? 0 : Math.PI);
        actor.update(pos, playerFrame, dt, wrapped, defaultHeading);
        const world = actor.root.position;
        contactShadows.place(world.x, world.z, player.role === 'G' ? GOALIE_SHADOW_RADIUS : SKATER_SHADOW_RADIUS);
        if (playerFrame?.action === 'stop' && player.role !== 'G') {
          const speed = Math.hypot(playerFrame.velocity.x, playerFrame.velocity.y);
          if (speed > 0) {
            iceSpray.emit({
              seed: index + 1,
              x: world.x,
              z: world.z,
              dirX: playerFrame.velocity.x / speed,
              dirZ: playerFrame.velocity.y / speed,
              speed: playerFrame.speed,
              timeSeconds: playerFrame.animationTimeSeconds ?? frame.progress * frame.durationSeconds,
            });
          }
        }
      });

      for (const coach of drill.coaches ?? []) {
        const marker = coachMarkers.get(coach.id);
        if (!marker) continue;
        marker.setPosition({ x: coach.x, y: coach.y });
        contactShadows.place(marker.root.position.x, marker.root.position.z, COACH_SHADOW_RADIUS);
      }

      // A goal turns on the red light behind the net it went into.
      const scored = frame.puck?.state === 'dead' && frame.puck.result === 'goal';
      goalLightRef.current(scored && frame.puck ? (frame.puck.x < RINK.centerX ? 'left' : 'right') : null);

      const puckState = resolvePuckState();
      puckActor.root.visible = puckState !== null;
      puckTrail.hide();
      if (puckState) {
        puckBaseYRef.current = puckState.y;
        puckActor.setPosition(puckState.point);
        puckActor.root.position.y = puckState.y;
        contactShadows.place(puckActor.root.position.x, puckActor.root.position.z, PUCK_SHADOW_RADIUS);
        const puck = frame.puck;
        const velocity = puck?.velocity;
        const flying = puck && (puck.state === 'in_flight' || puck.state === 'shot');
        const speed = velocity ? Math.hypot(velocity.x, velocity.y) : 0;
        if (flying && velocity && speed > 1) {
          puckTrail.show(
            { x: puckActor.root.position.x, z: puckActor.root.position.z },
            { x: velocity.x / speed, z: velocity.y / speed },
            Math.min(PUCK_TRAIL_MAX_METERS, speed * RINK_SCALE * PUCK_TRAIL_SECONDS)
          );
        }
      }
      contactShadows.end();
      iceSpray.end();
    };

    const buildActors = async () => {
      let skaterModel: Awaited<ReturnType<typeof loadModel>>;
      let goalieModel: Awaited<ReturnType<typeof loadModel>>;
      try {
        [skaterModel, goalieModel] = await Promise.all([loadModel('skater'), loadModel('goalie')]);
      } catch (error) {
        // A GLB fetch failure (offline with the app shell cached but the
        // model asset not, a dropped connection) must not leave a silent
        // empty arena for the rest of the session - modelCache.ts's own
        // rejection handling makes a LATER attempt (a fresh drill swap, a
        // future mount) retry rather than staying poisoned, but this mount
        // still has nothing to show for it, so it says so and leaves the
        // static arena visible rather than pretending nothing happened.
        if (!cancelled) {
          console.warn('phicecraft: Board3D actor models failed to load', error);
          // Visible as well as announced: an empty arena with no explanation
          // looks like the drill has vanished.
          commandsRef.current.guide('The 3D players could not load. Switch back to 2D to keep working.');
        }
        return;
      }
      if (cancelled) return;

      const drill = drillRef.current;
      for (const player of drill.players) {
        const source = player.role === 'G' ? goalieModel : skaterModel;
        const cloned = cloneSkeleton(source.scene);
        const actor = createActor(
          { scene: cloned, animations: source.animations },
          {
            kind: player.role === 'G' ? 'goalie' : 'skater',
            jersey: jerseyColor(player.team, drill.settings),
            accent: player.visual?.jerseyTrim ?? ACCENT_COLOR,
            number: player.number,
            name: player.name,
            quality,
          }
        );
        actorGroup.add(actor.root);
        skaterActors.set(player.id, actor);
      }

      for (const coach of drill.coaches ?? []) {
        const marker = createCoachMarker();
        actorGroup.add(marker.root);
        coachMarkers.set(coach.id, marker);
      }

      // Position every actor just built from the current frame - see
      // `renderFrame`'s own doc comment for why this cannot just be
      // `renderRef.current()`.
      positionFrame();
      // The players' shaders depend on the arena's lighting, so they wait for it.
      await arenaReadyRef.current;
      if (cancelled) return;
      await prepareActorsRef.current(actorGroup, () => cancelled);
      if (cancelled) return;
      actorGroup.visible = true;
      renderFrame();
      markBoard3DActorsBuilt();
    };

    void buildActors();
    const unsubscribeFrames = playback.subscribeToFrames(renderFrame);
    renderFrame();

    return () => {
      cancelled = true;
      renderFrameRef.current = () => {};
      puckRootRef.current = null;
      unsubscribeFrames();
      disposeActors();
      puckActor.dispose();
      contactShadows.dispose();
      iceSpray.dispose();
      puckTrail.dispose();
      haloGeometry.dispose();
      haloMaterial.dispose();
      discGeometry.dispose();
      discMaterial.dispose();
      selectHaloGeometry.dispose();
      selectHaloMaterial.dispose();
      scene.remove(actorGroup);
    };
  }, [playback, rosterSignature, sceneEpoch, quality]);

  // Repaint selection halo immediately whenever selection changes while paused.
  useEffect(() => {
    renderFrameRef.current();
  }, [state.selection.selectedPlayerId, state.selection.selectedCoachId]);

  // Editing a route or a coaching note must never clone every animated model.
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    const routes = createRouteOverlay3D(drillRef.current);
    routesRef.current = routes.root;
    routes.root.visible = routesVisibleRef.current;
    excludeFromReflection(routes.root);
    scene.add(routes.root);
    renderRef.current();
    return () => { routesRef.current = null; scene.remove(routes.root); routes.dispose(); };
  }, [state.drill.skatePaths, state.drill.events, state.drill.annotations, state.drill.settings?.jerseys, sceneEpoch]);

  // Direct 3D pass-target candidate rings when Pass mode is armed in 3D.
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene || state.pendingAction.kind !== 'pass') return;
    const passerId = state.pendingAction.playerId;
    const passer = drillRef.current.players.find(p => p.id === passerId);
    if (!passer) return;

    const group = new THREE.Group();
    group.name = 'pass-targets-3d';
    const ringGeo = new THREE.RingGeometry(0.68, 0.86, 36);
    ringGeo.rotateX(-Math.PI / 2);
    const receiverMat = new THREE.MeshBasicMaterial({
      color: '#34d399',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    const passerMat = new THREE.MeshBasicMaterial({
      color: '#fbbf24',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });

    for (const player of drillRef.current.players) {
      if (player.team !== passer.team) continue;
      const world = rinkToWorld({ x: player.x, y: player.y });
      const mesh = new THREE.Mesh(ringGeo, player.id === passer.id ? passerMat : receiverMat);
      mesh.position.set(world.x, 0.025, world.z);
      mesh.layers.set(NO_REFLECT_LAYER);
      group.add(mesh);
    }

    excludeFromReflection(group);
    scene.add(group);
    renderRef.current();
    return () => {
      scene.remove(group);
      ringGeo.dispose();
      receiverMat.dispose();
      passerMat.dispose();
      renderRef.current();
    };
  }, [state.pendingAction, state.drill.players, sceneEpoch]);

  useEffect(() => {
    if (routesRef.current) routesRef.current.visible = true;
    renderRef.current();
  }, [state.ui.mode]);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    const equipment = createEquipmentOverlay3D(drillRef.current, quality);
    scene.add(equipment.root);
    renderRef.current();
    return () => { scene.remove(equipment.root); equipment.dispose(); };
  }, [state.drill.equipment, sceneEpoch, quality]);

  const transientRouteGroupRef = useRef<THREE.Group | null>(null);
  const transientRouteMeshRef = useRef<THREE.Mesh | null>(null);
  const drawingRouteRef = useRef<Point[] | null>(null);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    const group = new THREE.Group();
    group.name = 'transient-routes';
    group.layers.set(NO_REFLECT_LAYER);
    scene.add(group);
    transientRouteGroupRef.current = group;
    return () => {
      if (transientRouteMeshRef.current) {
        group.remove(transientRouteMeshRef.current);
        transientRouteMeshRef.current.geometry.dispose();
        (transientRouteMeshRef.current.material as THREE.Material).dispose();
        transientRouteMeshRef.current = null;
      }
      scene.remove(group);
      transientRouteGroupRef.current = null;
    };
  }, [sceneEpoch]);

  const updateTransientRoute = useCallback((pts: Point[]) => {
    const group = transientRouteGroupRef.current;
    if (!group || pts.length < 2) return;
    if (transientRouteMeshRef.current) {
      group.remove(transientRouteMeshRef.current);
      transientRouteMeshRef.current.geometry.dispose();
      (transientRouteMeshRef.current.material as THREE.Material).dispose();
      transientRouteMeshRef.current = null;
    }
    const worldPoints = pts.map(p => {
      const w = rinkToWorld(p);
      return new THREE.Vector3(w.x, 0.03, w.z);
    });
    const curve = new THREE.CatmullRomCurve3(worldPoints);
    const geometry = new THREE.TubeGeometry(curve, Math.max(16, pts.length * 2), 0.04, 6, false);
    const material = new THREE.MeshBasicMaterial({ color: '#00e5ff' });
    const mesh = new THREE.Mesh(geometry, material);
    group.add(mesh);
    transientRouteMeshRef.current = mesh;
    renderRef.current();
  }, []);

  const clearTransientRoute = useCallback(() => {
    const group = transientRouteGroupRef.current;
    if (!group || !transientRouteMeshRef.current) return;
    group.remove(transientRouteMeshRef.current);
    transientRouteMeshRef.current.geometry.dispose();
    (transientRouteMeshRef.current.material as THREE.Material).dispose();
    transientRouteMeshRef.current = null;
    renderRef.current();
  }, []);

  // --------------------------------------------------------------------------
  // Orbit gestures - drag to spin, wheel/pinch to zoom. View-only: nothing
  // here selects a player or edits the drill (that stays CanvasSurface's
  // job - see the `aria-hidden` div below); it only ever writes `rotation`
  // or `zoom` onto the SAME camera store the flat 2D board and ViewControls
  // already share, via `setCamera({...camera, ...})` - so it never derives
  // or overwrites `tilt`, which is what keeps this view tabletop at all (see
  // `orbitGestures.ts`'s own header). The pure math lives there so it is
  // unit-testable without a DOM; this is just the imperative pointer/wheel
  // plumbing, the same split CanvasSurface.tsx uses for its own wheel/pinch.
  // --------------------------------------------------------------------------

  const pointersRef = useRef(new Map<number, PointerPoint>());
  const dragRef = useRef<{ pointerId: number; startX: number; startRotation: number } | null>(null);
  const pinchRef = useRef<{ startDistance: number; startZoom: number } | null>(null);

  const beginPinchFromCurrentPointers = useCallback(() => {
    const points = [...pointersRef.current.values()];
    if (points.length < 2) return;
    dragRef.current = null;
    pinchRef.current = {
      startDistance: pointerDistance(points[0], points[1]),
      startZoom: cameraStore.camera.zoom,
    };
  }, [cameraStore]);

  /**
   * Zoom toward a rink point (the ice under the cursor), or the centre of the
   * screen when there is none. Setting `zoom` alone scaled the 2D view about
   * its corner, so the point the 3D camera orbits slid off the ice as a coach
   * zoomed in, ending with the camera inside the boards looking at nothing.
   * Anchoring the 2D zoom at the focus point's screen position moves the orbit
   * point toward it by the zoom ratio, the way a map zooms toward the cursor.
   */
  const zoomAboutCentre = useCallback((zoom: number, focus?: Point | null) => {
    const { camera, viewport } = cameraStore.getSnapshot();
    if (camera.zoom <= 0) return;
    const anchor = focus ? worldToScreen(focus.x, focus.y, camera) : { x: viewport.width / 2, y: viewport.height / 2 };
    cameraStore.zoomAt(zoom / camera.zoom, anchor);
  }, [cameraStore]);

  const getIceIntersection = useCallback((clientX: number, clientY: number): THREE.Vector3 | null => {
    const container = containerRef.current;
    const camera = cameraRef.current;
    if (!container || !camera) return null;
    const rect = container.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    camera.updateMatrixWorld();
    mouseVecRef.current.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    mouseVecRef.current.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycasterRef.current.setFromCamera(mouseVecRef.current, camera);
    const target = new THREE.Vector3();
    return raycasterRef.current.ray.intersectPlane(icePlaneRef.current, target);
  }, []);

  const findPlayerNear = useCallback((icePoint: THREE.Vector3, thresholdMeters = 1.45): Player | null => {
    const drill = drillRef.current;
    const frame = playback.getFrame();
    let closest: Player | null = null;
    let closestDistSq = thresholdMeters * thresholdMeters;
    for (const p of drill.players) {
      const livePos = frame.positions[p.id] ?? { x: p.x, y: p.y };
      const world = rinkToWorld(livePos);
      const dx = world.x - icePoint.x;
      const dz = world.z - icePoint.z;
      const distSq = dx * dx + dz * dz;
      if (distSq < closestDistSq) {
        closestDistSq = distSq;
        closest = p;
      }
    }
    return closest;
  }, [playback]);

  const findCoachNear = useCallback((icePoint: THREE.Vector3, thresholdMeters = 1.45): CoachMarker | null => {
    const drill = drillRef.current;
    let closest: CoachMarker | null = null;
    let closestDistSq = thresholdMeters * thresholdMeters;
    for (const c of drill.coaches ?? []) {
      const world = rinkToWorld(c);
      const dx = world.x - icePoint.x;
      const dz = world.z - icePoint.z;
      const distSq = dx * dx + dz * dz;
      if (distSq < closestDistSq) {
        closestDistSq = distSq;
        closest = c;
      }
    }
    return closest;
  }, []);

  const handlePointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        /* pointer capture fallback */
      }
      pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

      if (pointersRef.current.size >= 2) {
        draggingPlayerRef.current = null;
        draggingCoachRef.current = null;
        if (drawingRouteRef.current) {
          drawingRouteRef.current = null;
          clearTransientRoute();
        }
        beginPinchFromCurrentPointers();
        return;
      }

      pinchRef.current = null;
      draggingPlayerRef.current = null;
      draggingCoachRef.current = null;

      // 3D Raycasting against ice & players (editing only allowed in Build mode while paused)
      const canEdit = state.ui.mode === 'build' && !state.playback.isPlaying;
      const iceHit = canEdit ? getIceIntersection(event.clientX, event.clientY) : null;
      const tool = state.ui.currentTool;
      const pending = state.pendingAction;
      const selectedPlayerId = state.selection.selectedPlayerId;

      if (iceHit && canEdit) {
        const rinkPt = worldToRink({ x: iceHit.x, z: iceHit.z });

        // If in 'draw-route' mode, start authoring a route in 3D pinned to the player
        if (pending.kind === 'draw-route') {
          const owner = drillRef.current.players.find(p => p.id === pending.playerId);
          drawingRouteRef.current = owner ? [{ x: owner.x, y: owner.y }, rinkPt] : [rinkPt];
          dragRef.current = null;
          return;
        }

        // If in 'pass' mode in 3D
        if (pending.kind === 'pass') {
          const hitPlayer = findPlayerNear(iceHit, 1.85);
          const passer = drillRef.current.players.find(p => p.id === pending.playerId);
          if (hitPlayer) {
            if (hitPlayer.id === pending.playerId) return;
            if (passer && hitPlayer.team === passer.team) {
              commands.requestPass(pending.playerId, hitPlayer.id);
              commands.cancelPendingAction();
            } else {
              commands.guide('Cannot pass to an opponent.');
            }
          } else {
            const targetNet = passer ? getTargetNet(passer.team) : null;
            const distToNet = targetNet ? Math.hypot(rinkPt.x - targetNet.x, rinkPt.y - targetNet.y) : 999;
            if (distToNet < 40) {
              commands.requestShot(pending.playerId, rinkPt);
            } else {
              commands.requestDump(pending.playerId, rinkPt);
            }
            commands.cancelPendingAction();
          }
          dragRef.current = null;
          return;
        }

        // Placement tools: tap ice in 3D to drop player or equipment
        if (tool === 'home' || tool === 'away' || tool === 'goalie') {
          const res = commands.addPlayer(rinkPt, tool);
          if (res.status === 'done') {
            commands.selectPlayer(res.value);
          }
          commands.setTool('move');
          return;
        }
        if (tool === 'coach') {
          const coachRes = commands.addCoach(rinkPt);
          if (coachRes.status === 'done') {
            commands.selectCoach(coachRes.value);
          }
          commands.setTool('move');
          return;
        }
        if (tool === 'cone' || tool === 'tire' || tool === 'mini-net' || tool === 'barrier') {
          const eqRes = commands.addEquipment(tool, rinkPt);
          if (eqRes.status === 'done') {
            commands.selectEquipment(eqRes.value);
          }
          commands.setTool('move');
          return;
        }

        // Coach & player selection / dragging on 3D ice
        const hitCoach = findCoachNear(iceHit);
        if (hitCoach) {
          commands.selectCoach(hitCoach.id);
          draggingCoachRef.current = { id: hitCoach.id, hasMoved: false, startX: event.clientX, startY: event.clientY };
          dragRef.current = null;
          return;
        }

        const hitPlayer = findPlayerNear(iceHit);
        if (hitPlayer) {
          if (selectedPlayerId !== hitPlayer.id) {
            commands.selectPlayer(hitPlayer.id);
          }
          draggingPlayerRef.current = { id: hitPlayer.id, hasMoved: false, startX: event.clientX, startY: event.clientY };
          dragRef.current = null;
          return;
        } else if (selectedPlayerId) {
          commands.selectPlayer(null);
          commands.cancelPendingAction();
        }
      }

      dragRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startRotation: cameraStore.camera.rotation ?? 0,
      };
    },
    [
      cameraStore,
      beginPinchFromCurrentPointers,
      getIceIntersection,
      findPlayerNear,
      findCoachNear,
      state.ui.mode,
      state.ui.currentTool,
      state.pendingAction,
      state.selection.selectedPlayerId,
      state.playback.isPlaying,
      commands,
      clearTransientRoute,
    ]
  );

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!pointersRef.current.has(event.pointerId)) return;
      pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

      const pinch = pinchRef.current;
      if (pinch && pointersRef.current.size >= 2) {
        const [a, b] = [...pointersRef.current.values()];
        zoomAboutCentre(zoomFromPinch(pinch.startZoom, pinch.startDistance, pointerDistance(a, b)));
        return;
      }

      // If drawing a route in 3D
      if (drawingRouteRef.current && state.ui.mode === 'build' && !state.playback.isPlaying) {
        const iceHit = getIceIntersection(event.clientX, event.clientY);
        if (iceHit) {
          const rinkPt = worldToRink({ x: iceHit.x, z: iceHit.z });
          const last = drawingRouteRef.current[drawingRouteRef.current.length - 1];
          if (Math.hypot(rinkPt.x - last.x, rinkPt.y - last.y) >= 2.0) {
            drawingRouteRef.current.push(rinkPt);
            updateTransientRoute(drawingRouteRef.current);
          }
          return;
        }
      }

      // If dragging a coach in 3D (require 6px threshold so taps don't jitter)
      if (draggingCoachRef.current && state.ui.mode === 'build' && !state.playback.isPlaying) {
        const d = Math.hypot(event.clientX - draggingCoachRef.current.startX, event.clientY - draggingCoachRef.current.startY);
        if (d < 6 && !draggingCoachRef.current.hasMoved) return;
        const iceHit = getIceIntersection(event.clientX, event.clientY);
        if (iceHit) {
          const rinkPt = worldToRink({ x: iceHit.x, z: iceHit.z });
          commands.moveCoach(draggingCoachRef.current.id, rinkPt.x, rinkPt.y);
          draggingCoachRef.current.hasMoved = true;
          return;
        }
      }

      if (draggingPlayerRef.current && state.ui.mode === 'build' && !state.playback.isPlaying) {
        const d = Math.hypot(event.clientX - draggingPlayerRef.current.startX, event.clientY - draggingPlayerRef.current.startY);
        if (d < 6 && !draggingPlayerRef.current.hasMoved) return;
        const iceHit = getIceIntersection(event.clientX, event.clientY);
        if (iceHit) {
          const rinkPt = worldToRink({ x: iceHit.x, z: iceHit.z });
          commands.movePlayerTo(draggingPlayerRef.current.id, rinkPt.x, rinkPt.y);
          draggingPlayerRef.current.hasMoved = true;
          return;
        }
      }

      const drag = dragRef.current;
      if (drag && drag.pointerId === event.pointerId) {
        const rotation = rotationFromDrag(drag.startRotation, event.clientX - drag.startX);
        cameraStore.setCamera({ ...cameraStore.camera, rotation });
      }
    },
    [
      cameraStore,
      getIceIntersection,
      commands,
      state.ui.mode,
      state.playback.isPlaying,
      updateTransientRoute,
      zoomAboutCentre,
    ]
  );

  /** Shared by pointerup/pointercancel: drop the finger, and resume whatever gesture the remaining fingers (if any) imply. */
  const endPointer = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      pointersRef.current.delete(event.pointerId);
      try {
        if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
      } catch {
        /* pointer release fallback */
      }

      // If drawing a route finished in 3D
      if (drawingRouteRef.current) {
        if (drawingRouteRef.current.length >= 2 && state.pendingAction?.kind === 'draw-route') {
          commands.commitRoute(state.pendingAction.playerId, drawingRouteRef.current);
          commands.cancelPendingAction();
        }
        drawingRouteRef.current = null;
        clearTransientRoute();
      }

      draggingPlayerRef.current = null;
      draggingCoachRef.current = null;

      if (pointersRef.current.size >= 2) {
        beginPinchFromCurrentPointers();
        return;
      }

      pinchRef.current = null;
      const remaining = [...pointersRef.current.entries()][0];
      dragRef.current = remaining
        ? { pointerId: remaining[0], startX: remaining[1].x, startRotation: cameraStore.camera.rotation ?? 0 }
        : null;
    },
    [cameraStore, beginPinchFromCurrentPointers, state.pendingAction, commands, clearTransientRoute]
  );

  // Native, not React's onWheel: React's synthetic wheel listener is passive
  // and cannot preventDefault, so the page would scroll while zooming - the
  // same reason CanvasSurface.tsx's own wheel handler is a native listener.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      // Only ice counts: a cursor over the stands zooms about the centre.
      const hit = getIceIntersection(event.clientX, event.clientY);
      const focus = hit ? worldToRink(hit) : null;
      const onIce = focus && focus.x >= 0 && focus.x <= RINK.width && focus.y >= 0 && focus.y <= RINK.height;
      zoomAboutCentre(zoomFromWheel(cameraStore.camera.zoom, event.deltaY), onIce ? focus : null);
    };

    container.addEventListener('wheel', onWheel, { passive: false });
    return () => container.removeEventListener('wheel', onWheel);
  }, [cameraStore, zoomAboutCentre, getIceIntersection]);

  return (
    <div
      ref={containerRef}
      className="board3d-stage rink-surface touch-none absolute inset-0 overflow-hidden"
      // Editing affordances (selection, drag, route handles) are a later
      // task's job - this task is view-only, so nothing here is interactive
      // or informative for a screen reader today. The pointer handlers below
      // only ever orbit/zoom the camera - see the section header above.
      aria-hidden="true"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endPointer}
      onPointerCancel={endPointer}
    >
      {preparing && (
        <p className="glass-pill pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full px-4 py-2 text-[13px] font-semibold text-slate-200">
          Setting up the rink…
        </p>
      )}
    </div>
  );
}
