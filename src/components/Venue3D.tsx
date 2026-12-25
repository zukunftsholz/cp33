import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { DoubleSide, Matrix4, Vector3, type BufferGeometry, type OrthographicCamera } from "three";
import { Layers, Minus, Plus, RotateCw, Undo2 } from "lucide-react";
import { HALL_ORDER, MAP_CENTER, type Pt } from "../data/map";
import { loadBoothBlocks, type BoothBlock } from "../lib/boothData";
import { routePolyline } from "../lib/planner";
import { useApp } from "../state/AppContext";
import type { KnownHall, RoutePlan } from "../types";
import { MapLabels, activeGateRoles, type MapOptions, type Projection } from "./MapLabels";
import {
  accessMesh,
  boothBlocksMesh,
  buildingMesh,
  campusMesh,
  groundMesh,
  highlightedGates,
  paidMesh,
  palette,
  routeMesh,
  upperCampus
} from "./venueMesh";
import { cn, IconButton } from "./ui";

export interface Venue3DProps extends MapOptions {
  onFallback: () => void;
  /** Offset (px) occupied by floating desktop drawer so 3D cut-away/spin controls stay unobstructed */
  insetLeft?: number;
  /** Extra top offset (px) for mobile floating search + mode bars */
  insetTop?: number;
  /** Extra bottom offset (px) for mobile bottom sheet */
  insetBottom?: number;
}
type Controls = ComponentRef<typeof OrbitControls>;
interface RigProps {
  spin: boolean;
  reset: number;
  cut: boolean;
  insetLeft: number;
  insetTop: number;
  insetBottom: number;
  controls: React.RefObject<Controls | null>;
  onView: (v: Projection) => void;
  onFallback: () => void;
}
function Rig({ spin, reset, cut, insetLeft, insetTop, insetBottom, controls, onView, onFallback }: RigProps) {
  const { camera, size, gl, invalidate } = useThree();
  const visWidth = Math.max(280, size.width - insetLeft);
  // Keep home zoom anchored to viewport size minus stable chrome so dragging the bottom sheet doesn't rescale the model
  const stableVertPad = size.width < 1024 ? 270 : 40;
  const home = Math.min(visWidth / 1050, Math.max(200, size.height - stableVertPad) / 1040);
  const shiftX = insetLeft > 0 ? -(insetLeft / 2) / Math.max(0.2, home) : 0;
  const shiftZ = (insetBottom - insetTop) / 2 / Math.max(0.2, home);
  const previous = useRef(new Matrix4());
  const insetRef = useRef({ insetLeft, insetTop, insetBottom, sizeWidth: size.width, home, shiftX, shiftZ });
  insetRef.current = { insetLeft, insetTop, insetBottom, sizeWidth: size.width, home, shiftX, shiftZ };
  useEffect(() => {
    const lost = (e: Event) => {
      e.preventDefault();
      onFallback();
    };
    const canvas = gl.domElement;
    canvas.addEventListener("webglcontextlost", lost);
    return () => canvas.removeEventListener("webglcontextlost", lost);
  }, [gl, onFallback]);
  useLayoutEffect(() => {
    const ctrl = controls.current;
    if (!ctrl) return;
    // Drain any pending inertial pan/rotation before restoring the exact home pose.
    const { enableDamping, autoRotate } = ctrl;
    ctrl.enableDamping = false;
    ctrl.autoRotate = false;
    ctrl.update();
    const { shiftX: sx, shiftZ: sz } = insetRef.current;
    ctrl.target.set(sx, 10, sz);
    camera.position.set(sx + 156, 1390, sz + 1160);
    camera.zoom = home;
    camera.lookAt(ctrl.target);
    camera.updateProjectionMatrix();
    ctrl.update();
    ctrl.enableDamping = enableDamping;
    ctrl.autoRotate = autoRotate;
    invalidate();
  }, [camera, controls, home, shiftX, reset, invalidate]);
  // Dynamically clamp 3D horizontal and vertical pan bounds based on desktop drawer & mobile top/bottom chrome
  useEffect(() => {
    const ctrl = controls.current;
    if (!ctrl) return;
    function clampPan() {
      const z = Math.max(0.2, (camera as OrthographicCamera).zoom);
      const halfVisX = 560;
      const halfVisZ = 620;
      const drawerWorld = insetRef.current.insetLeft / z;
      const topWorld = insetRef.current.insetTop / z;
      const bottomWorld = insetRef.current.insetBottom / z;
      // Allow panning west edge out from beneath desktop drawer, and north/south edges clear of mobile bars/drawer
      const minTX = -halfVisX - drawerWorld;
      const maxTX = halfVisX;
      const tx = ctrl!.target.x;
      if (tx < minTX || tx > maxTX) {
        const clamped = Math.min(maxTX, Math.max(minTX, tx));
        const delta = clamped - tx;
        ctrl!.target.x = clamped;
        camera.position.x += delta;
      }
      const minTZ = -halfVisZ - topWorld;
      const maxTZ = halfVisZ + bottomWorld;
      const tz = ctrl!.target.z;
      if (tz < minTZ || tz > maxTZ) {
        const clampedZ = Math.min(maxTZ, Math.max(minTZ, tz));
        const deltaZ = clampedZ - tz;
        ctrl!.target.z = clampedZ;
        camera.position.z += deltaZ;
      }
    }
    clampPan();
    ctrl.addEventListener("change", clampPan);
    return () => ctrl.removeEventListener("change", clampPan);
  }, [camera, controls, insetLeft, insetTop, insetBottom]);
  useLayoutEffect(() => {
    previous.current.identity();
    invalidate();
  }, [size, cut, invalidate]);
  useFrame(() => {
    const cam = camera as OrthographicCamera;
    cam.updateMatrixWorld();
    const vp = new Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    if (previous.current.equals(vp)) return;
    previous.current.copy(vp);
    const { width, height } = size;
    // Reuse a scratch Vector3 across label projections to avoid ~200 allocations per camera frame
    const scratch = new Vector3();
    const project = (p: Pt, h = 0) => {
      scratch.set(p.x - MAP_CENTER.x, cut && h > 15 ? 8 : h, p.y - MAP_CENTER.y).applyMatrix4(vp);
      return { x: ((scratch.x + 1) * width) / 2, y: ((1 - scratch.y) * height) / 2 };
    };
    onView({ project, width, height, scale: cam.zoom });
  });
  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.15}
      autoRotate={spin}
      autoRotateSpeed={0.7}
      minPolarAngle={0.03}
      maxPolarAngle={1.27}
      minZoom={home * 0.68}
      maxZoom={home * 9}
      zoomToCursor
      screenSpacePanning={false}
    />
  );
}

const pendingGeometryDispose = new WeakMap<BufferGeometry, number>();

function Shell({
  geometry,
  select,
  shade = false,
  overlay = false,
  soft = false,
  dark = false
}: {
  geometry: BufferGeometry;
  select?: () => void;
  shade?: boolean;
  overlay?: boolean;
  soft?: boolean;
  dark?: boolean;
}) {
  useEffect(() => {
    const pending = pendingGeometryDispose.get(geometry);
    if (pending !== undefined) {
      window.cancelAnimationFrame(pending);
      pendingGeometryDispose.delete(geometry);
    }
    return () => {
      const id = window.requestAnimationFrame(() => {
        pendingGeometryDispose.delete(geometry);
        geometry.dispose();
      });
      pendingGeometryDispose.set(geometry, id);
    };
  }, [geometry]);
  return (
    <mesh
      geometry={geometry}
      castShadow={shade}
      receiveShadow={!overlay && !shade}
      onClick={
        select
          ? (e) => {
              e.stopPropagation();
              if (e.delta < 5) select();
            }
          : undefined
      }
    >
      {soft ? (
        <meshBasicMaterial
          side={DoubleSide}
          vertexColors
          transparent
          opacity={dark ? 0.57 : 0.48}
          depthWrite={false}
        />
      ) : overlay ? (
        <meshBasicMaterial side={DoubleSide} vertexColors />
      ) : (
        <meshStandardMaterial side={DoubleSide} vertexColors roughness={0.79} metalness={0.08} />
      )}
    </mesh>
  );
}
function Building({
  id,
  colors,
  cut,
  selected,
  select
}: {
  id: KnownHall;
  colors: ReturnType<typeof palette>;
  cut: boolean;
  selected: boolean;
  select: () => void;
}) {
  const geometry = useMemo(() => buildingMesh(id, colors, cut, selected), [id, colors, cut, selected]);
  return <Shell geometry={geometry} select={select} shade />;
}
function Model({
  plan,
  dark,
  cut,
  options
}: {
  plan: RoutePlan;
  dark: boolean;
  cut: boolean;
  options: Venue3DProps;
}) {
  const colors = useMemo(() => palette(dark), [dark]);
  const ground = useMemo(() => groundMesh(colors), [colors]);
  const campus = useMemo(() => campusMesh(colors, cut), [colors, cut]);
  const top = useMemo(() => upperCampus(colors), [colors]);
  const perimeter = useMemo(() => accessMesh(colors), [colors]);
  const paid = useMemo(
    () => paidMesh(colors, plan.entryChannel, plan.returnLeg?.exitPortal ?? null, cut),
    [colors, plan.entryChannel, plan.returnLeg?.exitPortal, cut]
  );
  const route = useMemo(() => routeMesh(routePolyline(plan), colors), [plan, colors]);
  const gates = useMemo(
    () => highlightedGates(colors, activeGateRoles(plan), options.selectedHall, options.showAllGates),
    [plan, colors, options.selectedHall, options.showAllGates]
  );
  const [boothBlocks, setBoothBlocks] = useState<BoothBlock[]>([]);
  useEffect(() => {
    if (!cut || options.showBooths === false) return;
    let alive = true;
    loadBoothBlocks().then((b) => alive && setBoothBlocks(b)).catch(() => {});
    return () => {
      alive = false;
    };
  }, [cut, options.showBooths]);
  const boothsGeo = useMemo(
    () => (cut && options.showBooths !== false && boothBlocks.length > 0 ? boothBlocksMesh(boothBlocks, colors, dark) : null),
    [cut, options.showBooths, boothBlocks, colors, dark]
  );
  return (
    <>
      <hemisphereLight args={[dark ? "#b8e6ff" : "#f4fbff", dark ? "#001424" : "#c7dff0", dark ? 1.5 : 1.85]} />
      <directionalLight
        castShadow
        position={[-400, 760, -290]}
        intensity={dark ? 1.65 : 1.95}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.00065}
        shadow-normalBias={0.65}
        shadow-camera-near={100}
        shadow-camera-far={1750}
        shadow-camera-top={680}
        shadow-camera-bottom={-680}
        shadow-camera-left={-680}
        shadow-camera-right={680}
      />
      <Shell geometry={ground} />
      <Shell geometry={campus} shade />
      {!cut && <Shell geometry={top} shade />}
      {HALL_ORDER.map((id) => (
        <Building
          key={id}
          id={id}
          colors={colors}
          selected={id === options.selectedHall}
          cut={cut}
          select={() => options.onSelectHall?.(id)}
        />
      ))}
      {options.showPerimeterGates && <Shell geometry={perimeter} />}
      {boothsGeo && <Shell geometry={boothsGeo} shade />}
      {options.showPaidArea !== false && <Shell geometry={paid} overlay />}
      {plan.legs.length > 0 && <Shell geometry={route} overlay />}
      {gates.attributes.position.count > 0 && <Shell geometry={gates} overlay />}
      {options.userLocation && (
        <group position={[options.userLocation.point.x - MAP_CENTER.x, 2.6, options.userLocation.point.y - MAP_CENTER.y]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.3, 0]}>
            <circleGeometry args={[Math.min(55, Math.max(8, options.userLocation.accuracyU)), 32]} />
            <meshBasicMaterial color="#1A73E8" transparent opacity={0.18} depthWrite={false} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[5.8, 8.2, 24]} />
            <meshBasicMaterial color="#FFFFFF" side={DoubleSide} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.1, 0]}>
            <circleGeometry args={[6, 24]} />
            <meshBasicMaterial color="#1A73E8" side={DoubleSide} />
          </mesh>
        </group>
      )}
    </>
  );
}

export default function Venue3D(options: Venue3DProps) {
  const { resolvedTheme, plan } = useApp();
  const [spin, setSpin] = useState(false);
  const [cut, setCut] = useState(false);
  const [reset, setReset] = useState(0);
  const [view, setView] = useState<Projection>();
  const controls = useRef<Controls>(null);
  function zoom(factor: number) {
    const c = controls.current;
    if (!c) return;
    c.object.zoom = Math.max(c.minZoom, Math.min(c.maxZoom, c.object.zoom * factor));
    c.object.updateProjectionMatrix();
    c.update();
    c.dispatchEvent({ type: "change", target: c });
  }
  return (
    <div
      data-venue="3d"
      className={cn("venue-paper @container relative size-full overflow-hidden rounded-[24px]", options.className)}
    >
      <Canvas
        shadows="percentage"
        orthographic
        dpr={[1, 1.6]}
        frameloop={spin ? "always" : "demand"}
        camera={{ near: 1, far: 5000, position: [156, 1390, 1160], zoom: 0.5 }}
        gl={{ antialias: true, alpha: true }}
        onCreated={({ gl }) =>
          gl.domElement.setAttribute("aria-label", "国家会展中心（上海）三维示意图，可拖动旋转、缩放和选择展馆")
        }
      >
        <Rig
          spin={spin}
          reset={reset}
          cut={cut}
          insetLeft={options.insetLeft ?? 0}
          insetTop={options.insetTop ?? 0}
          insetBottom={options.insetBottom ?? 0}
          controls={controls}
          onView={setView}
          onFallback={options.onFallback}
        />
        <Model options={options} plan={plan} dark={resolvedTheme === "dark"} cut={cut} />
      </Canvas>
      {view && <MapLabels {...options} view={view} spatial plan={plan} />}
      <div
        role="group"
        aria-label="沙盘视图切换"
        style={{
          left: (options.insetLeft ?? 0) + 12,
          top: options.insetTop ?? 12
        }}
        className="pointer-events-auto absolute z-20 flex gap-[2px] rounded-full bg-surface-lowest/95 p-1 text-[11.5px] font-extrabold shadow-medium ring-1 ring-outline-variant/65 backdrop-blur-xl"
      >
        <button
          type="button"
          aria-pressed={cut}
          data-pos="first"
          data-selected={cut ? "true" : "false"}
          onClick={() => setCut((v) => !v)}
          className="state-layer m3e-connected-btn inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap px-3 text-on-surface aria-pressed:bg-primary aria-pressed:text-on-primary"
        >
          <Layers className="size-3.5" />
          {cut ? "合盖" : "揭盖"}
        </button>
        <button
          type="button"
          aria-pressed={spin}
          data-pos="last"
          data-selected={spin ? "true" : "false"}
          onClick={() => setSpin((v) => !v)}
          className="state-layer m3e-connected-btn inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap px-3 text-on-surface-variant aria-pressed:bg-secondary-container aria-pressed:text-on-secondary-container"
        >
          <RotateCw className="size-3.5" />
          {spin ? "停转" : "旋转"}
        </button>
      </div>
      <div
        role="group"
        aria-label="沙盘缩放控制"
        style={{ bottom: (options.insetBottom ?? 0) + 12 }}
        className="absolute right-3 z-20 flex flex-col items-center gap-[2px] rounded-[24px] bg-surface-lowest/95 p-1 shadow-medium ring-1 ring-outline-variant/65"
      >
        <IconButton
          label="放大沙盘"
          variant="ghost"
          size="sm"
          shape="square"
          className="size-11 rounded-t-full rounded-b-[8px] lg:size-9"
          onClick={() => zoom(1.5)}
        >
          <Plus />
        </IconButton>
        <IconButton
          label="缩小沙盘"
          variant="ghost"
          size="sm"
          shape="square"
          className="size-11 rounded-[8px] lg:size-9"
          onClick={() => zoom(1 / 1.5)}
        >
          <Minus />
        </IconButton>
        <IconButton
          label="重置 3D 视角"
          variant="ghost"
          size="sm"
          shape="square"
          className="size-11 rounded-t-[8px] rounded-b-full lg:size-9"
          onClick={() => {
            setSpin(false);
            setReset((n) => n + 1);
          }}
        >
          <Undo2 />
        </IconButton>
      </div>
    </div>
  );
}
