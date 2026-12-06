"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, Droplets, FlaskConical, MoveHorizontal, Truck } from "lucide-react";
import { CHAPTER_STOPS, PINNED_STORY, scrollProgress, storyFrame } from "../lib/story-timeline.mjs";

const STEPS = [
  { label: "Delivery", description: "The tanker pulls up at the village testing point.", icon: Truck },
  { label: "Take a sample", description: "A volunteer places the prepared sample beside the reference card.", icon: Droplets },
  { label: "Compare colours", description: "The reader matches a band or asks for a clearer photo.", icon: FlaskConical },
];

function buildScene(T, element, control, onReady) {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.65));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.setClearColor(0xffffff, 0);
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.13;
  const scene = new T.Scene();
  const target = new T.Vector3(0, .48, 0);
  const camera = new T.OrthographicCamera(-4, 4, 4, -4, .1, 55);
  const actual = { yaw: .56, zoom: 1, x: 0, y: .48, z: 0 };
  const ambient = new T.HemisphereLight(0xffffff, 0x7b8ec7, 2.25);
  scene.add(ambient);
  const key = new T.DirectionalLight(0xfff6ed, 2.65);
  key.position.set(-5, 9, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: .3, far: 30 });
  key.shadow.normalBias = .035;
  key.shadow.bias = -.00025;
  scene.add(key);
  const fill = new T.DirectionalLight(0xd3e1ff, .86);
  fill.position.set(2, 3, -6);
  scene.add(fill);

  const colors = {
    top: 0xdde7ff, rim: 0x315ce9, ring: 0x718af5, road: 0x243456, stripe: 0xc9d8f9,
    navy: 0x122356, blue: 0x2f5bed, glass: 0x739cad, white: 0xf0f7ff, metal: 0xbfcfec,
    rubber: 0x202938, hub: 0x7b91b0, light: 0xfafaed, orange: 0xffa353, green: 0x5f8fd1,
    darkGreen: 0x3e65aa, water: 0x62c4ff, sample: 0xc86aa9, black: 0x0b1331,
    bandA: 0xf6d6ed, bandB: 0xe39dca, bandC: 0xc86aa9, bandD: 0x934685,
  };
  const materials = Object.fromEntries(Object.entries(colors).map(([name, value]) =>
    [name, new T.MeshStandardMaterial({ color: value, roughness: name === "metal" ? .38 : .72, metalness: name === "metal" ? .3 : .03 })]));
  const assembled = new T.Group();
  scene.add(assembled);

  function part(geometry, material, x, y, z, parent = assembled) {
    const object = new T.Mesh(geometry, materials[material]);
    object.position.set(x, y, z);
    object.castShadow = true;
    object.receiveShadow = true;
    parent.add(object);
    return object;
  }
  const box = (w, h, d, mat, x, y, z, parent) => part(new T.BoxGeometry(w, h, d), mat, x, y, z, parent);
  const cyl = (r, h, mat, x, y, z, parent, segments = 28) =>
    part(new T.CylinderGeometry(r, r, h, segments), mat, x, y, z, parent);
  const sphere = (r, mat, x, y, z, parent) => part(new T.SphereGeometry(r, 24, 16), mat, x, y, z, parent);
  const group = (x, y, z) => {
    const g = new T.Group();
    g.position.set(x, y, z);
    assembled.add(g);
    return g;
  };

  cyl(3.74, .24, "rim", 0, -.21, 0, assembled, 100);
  cyl(3.78, .12, "ring", 0, -.08, 0, assembled, 100);
  cyl(3.74, .10, "top", 0, .005, 0, assembled, 100);
  const perimeter = part(new T.TorusGeometry(3.58, .012, 5, 96), "white", 0, .062, 0);
  perimeter.rotation.x = Math.PI / 2;
  box(6.34, .034, 1.33, "road", -.02, .055, .83);
  for (let x = -2.72; x < 3; x += .55) box(.28, .005, .027, "stripe", x, .075, .84);
  for (const z of [.25, 1.42]) box(6.26, .009, .022, "stripe", -.02, .076, z);
  box(1.62, .033, .66, "metal", 1.87, .05, -.20);
  box(.20, .033, 1.03, "metal", 1.86, .052, .35);

  const truck = group(-1.66, .07, .84);
  const wheelParts = [];
  box(2.9, .16, .69, "black", 0, .32, 0, truck);
  box(.83, .72, .81, "blue", .98, .79, 0, truck);
  box(.57, .12, .80, "blue", 1.34, .51, 0, truck);
  box(.04, .23, .66, "glass", 1.41, .91, 0, truck);
  for (const z of [-.412, .412]) {
    box(.54, .24, .018, "glass", .99, .95, z, truck);
    box(.028, .28, .025, "navy", 1.05, .92, z, truck);
    box(.17, .039, .028, "metal", .79, .71, z, truck);
    box(.05, .09, .12, "light", 1.61, .52, z * .75, truck);
    box(.13, .03, .1, "black", 1.32, .91, z * 1.17, truck);
    for (const x of [-1.06, -.58, 1.01]) {
      const wheel = new T.Group();
      wheel.position.set(x, .245, z);
      truck.add(wheel);
      wheelParts.push(wheel);
      cyl(.253, .16, "rubber", 0, 0, 0, wheel, 22).rotation.x = Math.PI / 2;
      const face = Math.sign(z) * .009;
      cyl(.143, .164, "hub", 0, 0, face, wheel, 22).rotation.x = Math.PI / 2;
      cyl(.049, .17, "metal", 0, 0, face * 1.7, wheel, 16).rotation.x = Math.PI / 2;
      for (let bolt = 0; bolt < 5; bolt++) {
        const angle = bolt * 2 * Math.PI / 5;
        sphere(.018, "white", Math.sin(angle) * .093, Math.cos(angle) * .093, Math.sign(z) * .092, wheel);
      }
    }
  }
  box(.12, .085, .82, "metal", 1.59, .36, 0, truck);
  const tank = cyl(.44, 1.58, "white", -.64, .77, 0, truck, 42);
  tank.rotation.z = Math.PI / 2;
  for (const x of [-1.43, .15]) {
    sphere(.44, "white", x, .77, 0, truck).scale.set(.38, 1, 1);
  }
  for (const x of [-1.11, -.28]) cyl(.447, .049, "metal", x, .77, 0, truck, 38).rotation.z = Math.PI / 2;
  for (const z of [-.414, .414]) box(1.51, .11, .015, "blue", -.64, .83, z, truck);
  cyl(.125, .08, "metal", -.68, 1.23, 0, truck);
  for (const y of [.48, .62, .76, .90, 1.04]) box(.024, .023, .16, "metal", -1.59, y, .04, truck);
  for (const z of [-.055, .125]) box(.024, .64, .023, "metal", -1.59, .76, z, truck);

  const station = group(1.90, .061, -.81);
  box(1.52, .15, 1.08, "white", 0, .07, 0, station);
  box(1.30, .10, .87, "top", 0, .17, 0, station);
  box(1.28, .83, .09, "white", 0, .64, -.36, station);
  for (const x of [-.60, .60]) {
    for (const z of [-.36, .32]) box(.087, 1.15, .083, "navy", x, .68, z, station);
  }
  const canopy = [
    box(1.62, .13, 1.10, "blue", 0, 1.29, -.03, station),
    box(1.43, .08, .88, "white", 0, 1.39, -.05, station),
    box(1.13, .13, .04, "blue", 0, 1.19, .53, station),
  ];
  box(.88, .09, .51, "white", 0, .72, .05, station);
  for (const x of [-.36, .36]) box(.055, .55, .35, "navy", x, .43, .01, station);
  cyl(.073, .43, "metal", .47, .50, -.1, station, 20);
  box(.14, .043, .11, "water", .46, .73, -.02, station);
  const sample = cyl(.09, .21, "sample", -.22, .86, .10, station, 22);
  cyl(.093, .032, "white", -.22, .972, .10, station, 22);
  const drop = sphere(.033, "water", .45, .72, .03, station);
  drop.scale.y = 1.35;
  box(.31, .022, .21, "white", .18, .775, .12, station);
  for (let i = 0; i < 4; i++) box(.046, .007, .11, i > 1 ? "sample" : "ring", .077 + .061 * i, .79, .12, station);

  const tankTower = group(-1.51, .06, -1.89);
  for (const x of [-.28, .28]) {
    for (const z of [-.28, .28]) box(.09, 1.14, .09, "white", x, .57, z, tankTower);
  }
  cyl(.55, .18, "blue", 0, 1.13, 0, tankTower);
  cyl(.47, .57, "white", 0, 1.45, 0, tankTower);
  cyl(.51, .10, "blue", 0, 1.78, 0, tankTower);
  cyl(.12, .09, "metal", .04, 1.87, 0, tankTower);
  box(.055, .91, .055, "water", .50, .51, .07, tankTower);
  for (let y = .22; y <= 1.05; y += .15) box(.17, .025, .023, "metal", 0, y, .345, tankTower);

  function tree(x, z, scale) {
    const plant = group(x, .055, z);
    cyl(.055, .63, "darkGreen", 0, .31, 0, plant, 9);
    for (const [px, py, pz, radius] of [[0,.80,0,.33],[-.17,.61,.04,.23],[.17,.66,-.05,.24]]) {
      part(new T.DodecahedronGeometry(radius, 1), py > .75 ? "green" : "darkGreen", px, py, pz, plant);
    }
    plant.scale.setScalar(scale);
  }
  tree(-2.31, -1.28, 1);
  tree(-.48, -2.42, .76);
  tree(2.74, -1.53, .87);
  tree(.39, -2.76, .72);
  for (let i = 0; i < 8; i++) {
    const x = -2.8 + i * .25;
    const z = 2.03 + Math.sin(i * 1.3) * .19;
    sphere(.06 + (i % 3) * .017, "green", x, .1, z).scale.y = .6;
  }

  const route = new T.CatmullRomCurve3([
    new T.Vector3(-2.05, 1.76, -1.61), new T.Vector3(-1.24, 2.48, -.75),
    new T.Vector3(.30, 2.79, -.59), new T.Vector3(1.48, 2.35, -.54),
    new T.Vector3(1.91, 1.61, -.46),
  ]);
  for (let i = 0; i < 21; i++) {
    const p = route.getPoint(i / 20);
    sphere(i % 5 === 0 ? .049 : .024, "blue", p.x, p.y, p.z);
  }
  const trace = sphere(.072, "water", 0, 0, 0);
  const markers = [
    [-.50, 1.22, .84], [2.37, .78, -.89], [1.68, 1.05, -.71],
  ].map(([x, y, z]) => {
    const marker = part(new T.TorusGeometry(.19, .022, 8, 30), "blue", x, y, z);
    marker.rotation.x = Math.PI / 2;
    return marker;
  });
  const comparator = new T.Group();
  scene.add(comparator);
  const boardTextResources = [];
  box(5.25, .29, 2.99, "rim", 0, -.10, 0, comparator);
  box(5.20, .20, 2.93, "white", 0, .106, 0, comparator);
  box(1.21, .036, 1.54, "metal", -1.65, .22, -.12, comparator);
  box(3.18, .039, 1.54, "top", .72, .22, -.12, comparator);
  cyl(.38, .063, "navy", -1.65, .260, -.22, comparator);
  cyl(.31, .42, "white", -1.65, .481, -.22, comparator);
  cyl(.33, .067, "bandC", -1.65, .715, -.22, comparator);
  cyl(.22, .064, "bandC", -1.65, .754, -.22, comparator);
  const outline = part(new T.TorusGeometry(.35, .021, 8, 40), "rim", -1.65, .795, -.22, comparator);
  outline.rotation.x = Math.PI / 2;
  for (const [index, name] of ["A", "B", "C", "D"].entries()) {
    const x = -.41 + index * .75;
    box(.60, .064, 1.09, `band${name}`, x, .268, -.22, comparator);
    if (index === 2) {
      for (const z of [-.815, .375]) box(.69, .025, .032, "blue", x, .30, z, comparator);
      for (const side of [-1, 1]) box(.032, .025, 1.20, "blue", x + .34 * side, .30, -.22, comparator);
    }
  }
  function boardLabel(text, x, z, width, size = 36) {
    const surface = document.createElement("canvas");
    surface.width = 384;
    surface.height = 80;
    const ctx = surface.getContext("2d");
    ctx.fillStyle = "#192955";
    ctx.font = `700 ${size}px system-ui`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 192, 40);
    const map = new T.CanvasTexture(surface);
    map.colorSpace = T.SRGBColorSpace;
    const material = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
    const label = new T.Mesh(new T.PlaneGeometry(width, .22), material);
    label.rotation.x = -Math.PI / 2;
    label.position.set(x, .258, z);
    comparator.add(label);
    boardTextResources.push({ map, material });
  }
  boardLabel("SAMPLE", -1.65, 1.04, 1.46, 54);
  ["A", "B", "C", "D"].forEach((name, i) => boardLabel(name, -.41 + i * .75, .79, 1.00, 66));
  boardLabel("PRACTICE COLOUR CARD", 0, -1.12, 3.7, 52);
  comparator.visible = false;

  const contact = document.createElement("canvas");
  contact.width = contact.height = 128;
  const brush = contact.getContext("2d");
  const shade = brush.createRadialGradient(64, 64, 10, 64, 64, 64);
  shade.addColorStop(0, "rgba(28,57,138,.35)");
  shade.addColorStop(.6, "rgba(44,73,154,.17)");
  shade.addColorStop(1, "rgba(54,82,164,0)");
  brush.fillStyle = shade;
  brush.fillRect(0, 0, 128, 128);
  const shadowTexture = new T.CanvasTexture(contact);
  const shadowMaterial = new T.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false });
  const shadow = new T.Mesh(new T.PlaneGeometry(11, 9), shadowMaterial);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(.08, -.35, .24);
  scene.add(shadow);

  element.appendChild(renderer.domElement);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  function resize() {
    const width = element.clientWidth;
    const height = element.clientHeight;
    if (!width || !height) return;
    const ratio = width / height;
    const half = ratio < 1 ? 4.01 / Math.max(ratio, .71) : 4.09;
    camera.left = -half * ratio;
    camera.right = half * ratio;
    camera.top = half;
    camera.bottom = -half;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(element);
  resize();
  let visible = true;
  const viewObserver = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
  viewObserver.observe(element);
  let first = true;
  renderer.setAnimationLoop(() => {
    if (!visible || document.hidden) return;
    const chapter = storyFrame(control.current.progress);
    const next = chapter.camera;
    const speed = reduced.matches ? 1 : .12;
    actual.yaw += (next.yaw + control.current.drag - actual.yaw) * speed;
    for (const name of ["zoom", "x", "y", "z"]) actual[name] += (next[name] - actual[name]) * speed;
    target.set(actual.x, actual.y, actual.z);
    camera.zoom = actual.zoom;
    camera.position.set(target.x + Math.sin(actual.yaw) * 11, target.y + 8.7, target.z + Math.cos(actual.yaw) * 11);
    camera.lookAt(target);
    camera.updateProjectionMatrix();

    const distance = chapter.drive * 1.86;
    truck.position.x = -1.66 + distance;
    wheelParts.forEach(wheel => { wheel.rotation.z = -distance / .253; });
    assembled.visible = chapter.step !== 2;
    comparator.visible = chapter.step === 2;
    canopy.forEach(piece => { piece.visible = chapter.step !== 1; });
    trace.position.copy(route.getPoint(chapter.flow));
    const sampleHeight = .35 + .65 * chapter.fill;
    sample.scale.y = sampleHeight;
    sample.position.y = .755 + .105 * sampleHeight;
    drop.visible = chapter.step === 1;
    drop.position.y = .72 - .30 * chapter.fill;
    markers[0].position.x = truck.position.x + .57;
    markers.forEach((marker, i) => { marker.visible = i === chapter.step; });
    renderer.domElement.style.opacity = String(reduced.matches ? 1 : chapter.sceneOpacity);
    renderer.render(scene, camera);
    if (first) { first = false; onReady(); }
  });
  return () => {
    resizeObserver.disconnect();
    viewObserver.disconnect();
    renderer.setAnimationLoop(null);
    scene.traverse(item => { if (item.isMesh) item.geometry.dispose(); });
    Object.values(materials).forEach(material => material.dispose());
    boardTextResources.forEach(({ map, material }) => { map.dispose(); material.dispose(); });
    shadowMaterial.dispose();
    shadowTexture.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };
}

export function TankerScene({ storyRef, stickyRef }) {
  const mount = useRef(null);
  const meter = useRef(null);
  const control = useRef({ progress: 0, drag: 0, start: null, manualY: null });
  const [active, setActive] = useState(0);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let cleanup;
    let stopped = false;
    import("three").then(T => {
      if (!stopped && mount.current) cleanup = buildScene(T, mount.current, control, () => setReady(true));
    }).catch(() => {});
    return () => { stopped = true; cleanup?.(); };
  }, []);

  function setProgress(progress) {
    control.current.progress = progress;
    if (meter.current) meter.current.value = Math.round(progress * 100);
    setActive(storyFrame(progress).step);
  }

  useEffect(() => {
    const pinned = window.matchMedia(PINNED_STORY);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let tick = 0;
    function measure() {
      tick = 0;
      if (reduced.matches || !storyRef.current || !stickyRef.current || !mount.current) return;
      const manualY = control.current.manualY;
      if (manualY !== null && Math.abs(window.scrollY - manualY) < 25) return;
      control.current.manualY = null;
      const story = storyRef.current.getBoundingClientRect();
      const canvas = mount.current.getBoundingClientRect();
      setProgress(scrollProgress({
        pinned: pinned.matches, storyTop: story.top, storyHeight: story.height,
        stickyHeight: stickyRef.current.offsetHeight, canvasTop: canvas.top,
        canvasHeight: canvas.height, viewportHeight: window.innerHeight,
      }));
    }
    function queue() {
      if (!tick) tick = window.requestAnimationFrame(measure);
    }
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    reduced.addEventListener("change", queue);
    measure();
    return () => {
      window.cancelAnimationFrame(tick);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      reduced.removeEventListener("change", queue);
    };
  }, [storyRef, stickyRef]);

  function select(index) {
    const progress = CHAPTER_STOPS[index];
    control.current.drag = 0;
    const story = storyRef.current;
    const sticky = stickyRef.current;
    if (story && sticky && window.matchMedia(PINNED_STORY).matches) {
      const rect = story.getBoundingClientRect();
      const y = window.scrollY + rect.top + progress * (rect.height - sticky.offsetHeight);
      window.scrollTo({ top: y, behavior: "smooth" });
    } else {
      control.current.manualY = window.scrollY;
      setProgress(progress);
    }
  }
  const ActiveIcon = STEPS[active].icon;
  return <figure className={`sceneFigure ${ready ? "sceneReady" : ""}`}>
    <div className="sceneStage">
      <div className="sceneHint"><span /> <span>Village field workflow</span></div>
      <div className="sceneFallback" aria-hidden="true"><ActiveIcon size={82} strokeWidth={1.1} /><span>{STEPS[active].label}</span></div>
      <div className="sceneCanvas" ref={mount} aria-hidden="true"
        onPointerDown={event => {
          if (!ready || (event.pointerType === "mouse" && event.button !== 0)) return;
          control.current.start = event.clientX;
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={event => {
          if (control.current.start === null) return;
          const state = control.current;
          state.drag = Math.max(-1.2, Math.min(1.2, state.drag + (event.clientX - state.start) * .009));
          state.start = event.clientX;
        }}
        onLostPointerCapture={() => { control.current.start = null; }} />
      {ready && <div className="orbitHint"><MoveHorizontal size={15} aria-hidden="true" /> Drag to rotate</div>}
    </div>
    <figcaption className="sceneCaption">
      <div className="storyProgress">
        <span className="scrollHint"><ArrowDown size={14} aria-hidden="true" />Scroll to move the tanker</span>
        <progress ref={meter} max="100" aria-label="Tanker story progress" />
      </div>
      <div className="sceneSteps" aria-label="Village workflow steps">
        {STEPS.map(({label, icon: Icon}, index) => <button aria-pressed={active === index} key={label} onClick={() => select(index)} type="button">
          <Icon size={16} aria-hidden="true" />{label}
        </button>)}
      </div>
      <p aria-live="polite">{STEPS[active].description}</p>
    </figcaption>
  </figure>;
}
