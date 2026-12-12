/**
 * Sahyadri EcoPacks — High-Craft Interactive 3D WebGL Packaging Studio & Hero Universe
 * Uses Three.js ES module (with graceful CSS 3D fallback if offline).
 */

const THREE_CDN = "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

function hexToRgb(hex) {
  const clean = hex.replace("#", "");
  const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, "$1$1") : clean, 16);
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function shadeHex(hex, percent) {
  const { r, g, b } = hexToRgb(hex);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v + (percent / 100) * 255)));
  return `rgb(${f(r)}, ${f(g)}, ${f(b)})`;
}

export class PackagingStudio3D {
  constructor(container, onFallbackNeeded) {
    this.container = container;
    this.onFallbackNeeded = onFallbackNeeded;
    this.THREE = null;
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.productGroup = null;
    this.lidGroup = null;
    this.particles = null;
    this.isAutoSpin = true;
    this.isLidOpen = false;
    this.isDragging = false;
    this.prevPointer = { x: 0, y: 0 };
    this.targetRot = { x: 0.18, y: -0.42 };
    this.currentRot = { x: 0.18, y: -0.42 };
    this.spinBoost = 0;
    this.zoomDist = 4.2;
    this.targetZoom = 4.2;
    this.lastState = null;
    this.animFrame = null;
    this.clock = null;
    this.kraftTexCache = new Map();
  }

  async init() {
    try {
      this.THREE = await import(THREE_CDN);
    } catch (err) {
      console.warn("Three.js CDN unavailable, activating CSS 3D fallback:", err);
      if (this.onFallbackNeeded) this.onFallbackNeeded();
      return false;
    }

    const THREE = this.THREE;
    this.clock = new THREE.Clock();

    const w = this.container.clientWidth || 440;
    const h = this.container.clientHeight || 360;

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 50);
    this.camera.position.set(0, 0.55, this.zoomDist);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;

    this.container.innerHTML = "";
    this.container.appendChild(this.renderer.domElement);

    this._setupLighting();
    this._setupStagePedestal();
    this._setupAmbientParticles();
    this._bindInteractions();

    window.addEventListener("resize", () => this._handleResize());
    this._animate();
    return true;
  }

  _setupLighting() {
    const THREE = this.THREE;

    const hemi = new THREE.HemisphereLight(0xfffaf0, 0x1e3a2a, 0.85);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff4e0, 1.85);
    key.position.set(3.2, 5.2, 4.0);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 15;
    key.shadow.camera.left = -2.5;
    key.shadow.camera.right = 2.5;
    key.shadow.camera.top = 2.5;
    key.shadow.camera.bottom = -2.5;
    key.shadow.bias = -0.0005;
    this.scene.add(key);

    // Emerald studio rim light
    const rim = new THREE.DirectionalLight(0x6ee7b7, 0.95);
    rim.position.set(-3.8, 2.5, -3.2);
    this.scene.add(rim);

    // Warm golden fill
    const fill = new THREE.PointLight(0xfbbf24, 0.65, 10);
    fill.position.set(2.6, 0.8, -1.8);
    this.scene.add(fill);
  }

  _setupStagePedestal() {
    const THREE = this.THREE;

    // Subtle reflective studio turntable disc
    const discGeo = new THREE.CylinderGeometry(1.38, 1.44, 0.07, 64);
    const discMat = new THREE.MeshStandardMaterial({
      color: 0xe6dfd0,
      roughness: 0.42,
      metalness: 0.08,
    });
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.position.y = -1.06;
    disc.receiveShadow = true;
    this.scene.add(disc);

    // Glowing emerald ring accent around pedestal
    const ringGeo = new THREE.TorusGeometry(1.41, 0.014, 16, 96);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x15803d,
      emissive: 0x16a34a,
      emissiveIntensity: 0.55,
      roughness: 0.25,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -1.025;
    this.scene.add(ring);
  }

  _setupAmbientParticles() {
    const THREE = this.THREE;
    const count = 48;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 1.2 + Math.random() * 1.3;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = (Math.random() - 0.4) * 2.2;
      positions[i * 3 + 2] = Math.sin(angle) * radius;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0x22c55e,
      size: 0.035,
      transparent: true,
      opacity: 0.55,
    });
    this.particles = new THREE.Points(geo, mat);
    this.scene.add(this.particles);
  }

  _getKraftTextures(baseHex) {
    if (this.kraftTexCache.has(baseHex)) {
      return this.kraftTexCache.get(baseHex);
    }
    const THREE = this.THREE;
    const size = 512;

    const colorCanvas = document.createElement("canvas");
    colorCanvas.width = size;
    colorCanvas.height = size;
    const cctx = colorCanvas.getContext("2d");

    const bumpCanvas = document.createElement("canvas");
    bumpCanvas.width = size;
    bumpCanvas.height = size;
    const bctx = bumpCanvas.getContext("2d");

    cctx.fillStyle = baseHex;
    cctx.fillRect(0, 0, size, size);

    bctx.fillStyle = "#808080";
    bctx.fillRect(0, 0, size, size);

    // Organic kraft fiber strokes & pulp flecks
    for (let i = 0; i < 3500; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const len = 3 + Math.random() * 14;
      const angle = (Math.random() - 0.5) * 0.5;
      const dark = Math.random() > 0.45;
      cctx.strokeStyle = dark ? "rgba(45,28,12,0.06)" : "rgba(255,248,235,0.06)";
      cctx.lineWidth = 0.8 + Math.random() * 0.9;
      cctx.beginPath();
      cctx.moveTo(x, y);
      cctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
      cctx.stroke();

      bctx.strokeStyle = dark ? "rgba(70,70,70,0.22)" : "rgba(195,195,195,0.22)";
      bctx.lineWidth = 1;
      bctx.beginPath();
      bctx.moveTo(x, y);
      bctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
      bctx.stroke();
    }

    const map = new THREE.CanvasTexture(colorCanvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const bumpMap = new THREE.CanvasTexture(bumpCanvas);

    const result = { map, bumpMap };
    this.kraftTexCache.set(baseHex, result);
    return result;
  }

  _createPrintTexture(state) {
    const THREE = this.THREE;
    const size = 1024;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");

    const { map } = this._getKraftTextures(state.baseHex);
    ctx.drawImage(map.image, 0, 0, size, size);

    // Subtle paper edge shading
    const grad = ctx.createLinearGradient(0, 0, size, 0);
    grad.addColorStop(0, "rgba(0,0,0,0.09)");
    grad.addColorStop(0.08, "rgba(0,0,0,0)");
    grad.addColorStop(0.92, "rgba(0,0,0,0)");
    grad.addColorStop(1, "rgba(0,0,0,0.09)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    const isDark = state.baseHex === "#2f312e";
    const ink = isDark && state.inkColor === "#1c1917" ? "#f5f5f4" : state.inkColor;

    if (state.customPrint) {
      // Decorative print border
      ctx.strokeStyle = ink;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 5;
      ctx.strokeRect(78, 120, size - 156, size - 240);

      // Corner eco accents
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = ink;

      // Leaf emblem at top
      ctx.save();
      ctx.translate(size / 2, 245);
      ctx.beginPath();
      ctx.moveTo(0, -48);
      ctx.quadraticCurveTo(54, -22, 34, 34);
      ctx.quadraticCurveTo(0, 52, 0, 52);
      ctx.quadraticCurveTo(0, 52, -34, 34);
      ctx.quadraticCurveTo(-54, -22, 0, -48);
      ctx.fill();
      ctx.strokeStyle = state.baseHex;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, -32);
      ctx.lineTo(0, 44);
      ctx.stroke();
      ctx.restore();

      // Shop Name
      ctx.fillStyle = ink;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const shopText = (state.shopName || "Your Shop Name").slice(0, 24);
      let fontSize = shopText.length > 16 ? 68 : 84;
      ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(shopText, size / 2, 415, size - 190);

      // Divider rule
      ctx.globalAlpha = 0.55;
      ctx.fillRect(size / 2 - 220, 488, 440, 5);
      ctx.globalAlpha = 0.95;

      // Tagline (supports English + Marathi Devanagari)
      const tag = (state.tagline || "100% Plastic-Free Packaging").slice(0, 48);
      ctx.font = `600 38px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif`;
      this._wrapText(ctx, tag, size / 2, 570, size - 210, 50);

      // City + Compliance Seal
      ctx.globalAlpha = 0.82;
      ctx.font = `700 30px "Plus Jakarta Sans", sans-serif`;
      const cityLabel = `${(state.city || "MAHARASHTRA").toUpperCase()}  •  100% PLASTIC-FREE`;
      ctx.fillText(cityLabel, size / 2, 790, size - 190);

      // Stamp badge
      ctx.strokeStyle = ink;
      ctx.lineWidth = 4;
      ctx.strokeRect(size / 2 - 190, 825, 380, 52);
      ctx.font = `700 22px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText("MAHARASHTRA ECO-COMPLIANT", size / 2, 852);
    } else {
      ctx.fillStyle = isDark ? "rgba(255,255,255,0.45)" : "rgba(65,42,20,0.45)";
      ctx.textAlign = "center";
      ctx.font = `700 34px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText("PLAIN UNPRINTED KRAFT", size / 2, size / 2 - 20);
      ctx.font = `600 26px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(state.gsm || "70–120 GSM", size / 2, size / 2 + 28);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  _wrapText(ctx, text, x, y, maxWidth, lineHeight) {
    const words = text.split(" ");
    let line = "";
    let lines = [];
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    lines = lines.slice(0, 2);
    lines.forEach((ln, idx) => {
      ctx.fillText(ln, x, y + idx * lineHeight);
    });
  }

  updateModel(state) {
    this.lastState = state;
    if (!this.THREE || !this.scene) return;

    const THREE = this.THREE;
    if (this.productGroup) {
      this.scene.remove(this.productGroup);
    }
    this.lidGroup = null;

    const group = new THREE.Group();
    const isBagasse = state.productId === "bagasse_meal_box";
    const paperHex = isBagasse ? "#ece4d0" : state.baseHex;
    const { map: kraftMap, bumpMap } = this._getKraftTextures(paperHex);
    const printMap = this._createPrintTexture({ ...state, baseHex: paperHex });

    const sideMat = new THREE.MeshStandardMaterial({
      map: kraftMap,
      bumpMap,
      bumpScale: 0.018,
      roughness: isBagasse ? 0.82 : 0.72,
      metalness: 0.03,
    });

    const frontMat = new THREE.MeshStandardMaterial({
      map: printMap,
      bumpMap,
      bumpScale: 0.014,
      roughness: 0.66,
      metalness: state.inkColor === "#854d0e" && state.customPrint ? 0.14 : 0.04,
    });

    if (state.productId === "corrugated_bakery_box") {
      this._buildBakeryBox(group, sideMat, frontMat);
    } else if (state.productId === "bagasse_meal_box") {
      this._buildBagasseBox(group, sideMat, frontMat);
    } else {
      this._buildPaperBag(group, state.productId, sideMat, frontMat, paperHex);
    }

    // Center above pedestal
    group.position.y = state.productId.includes("box") ? -0.45 : -0.1;
    this.productGroup = group;
    this.scene.add(group);
  }

  _buildPaperBag(group, productId, sideMat, frontMat, paperHex) {
    const THREE = this.THREE;
    const isVBottom = productId === "v_bottom_kraft";
    const isSOS = productId === "square_bottom_sos";
    const hasHandles = productId === "twisted_handle_bag";

    const w = isVBottom ? 1.05 : isSOS ? 1.18 : 1.32;
    const h = isVBottom ? 1.48 : isSOS ? 1.56 : 1.45;
    const d = isVBottom ? 0.14 : isSOS ? 0.62 : 0.56;

    // Multi-material box: +x, -x, +y (top inside), -y (bottom), +z (front), -z (back)
    const innerMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(shadeHex(paperHex, -12)),
      roughness: 0.85,
    });
    const bagGeo = new THREE.BoxGeometry(w, h, d);
    const materials = [sideMat, sideMat, innerMat, sideMat, frontMat, frontMat];
    const bagMesh = new THREE.Mesh(bagGeo, materials);
    bagMesh.castShadow = true;
    bagMesh.receiveShadow = true;
    group.add(bagMesh);

    // Side gusset fold strips for realism
    if (!isVBottom) {
      const gussetGeo = new THREE.BoxGeometry(0.025, h * 0.96, 0.03);
      [-w / 2 - 0.005, w / 2 + 0.005].forEach((xPos) => {
        const fold = new THREE.Mesh(gussetGeo, innerMat);
        fold.position.set(xPos, 0, 0);
        group.add(fold);
      });
    }

    // Top folded cuff rim
    const rimGeo = new THREE.BoxGeometry(w + 0.02, 0.075, d + 0.02);
    const rim = new THREE.Mesh(rimGeo, sideMat);
    rim.position.y = h / 2 - 0.035;
    rim.castShadow = true;
    group.add(rim);

    // 3D Twisted Paper Rope Handles
    if (hasHandles) {
      const ropeMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(shadeHex(paperHex, -8)),
        roughness: 0.78,
      });
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.27, h / 2 - 0.06, 0),
        new THREE.Vector3(-0.25, h / 2 + 0.25, 0),
        new THREE.Vector3(0, h / 2 + 0.37, 0),
        new THREE.Vector3(0.25, h / 2 + 0.25, 0),
        new THREE.Vector3(0.27, h / 2 - 0.06, 0),
      ]);
      const tubeGeo = new THREE.TubeGeometry(curve, 32, 0.024, 12, false);
      [-d / 2 + 0.06, d / 2 - 0.06].forEach((zOff) => {
        const handle = new THREE.Mesh(tubeGeo, ropeMat);
        handle.position.z = zOff;
        handle.castShadow = true;
        group.add(handle);
      });
    }
  }

  _buildBakeryBox(group, sideMat, frontMat) {
    const THREE = this.THREE;
    const w = 1.65;
    const h = 0.48;
    const d = 1.55;

    // Bottom tray
    const trayGeo = new THREE.BoxGeometry(w, h, d);
    const tray = new THREE.Mesh(trayGeo, sideMat);
    tray.castShadow = true;
    tray.receiveShadow = true;
    group.add(tray);

    // Inner food-safe cake liner preview (visible when lid opens!)
    const linerGeo = new THREE.BoxGeometry(w - 0.14, 0.06, d - 0.14);
    const linerMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.5 });
    const liner = new THREE.Mesh(linerGeo, linerMat);
    liner.position.y = h / 2 + 0.01;
    group.add(liner);

    // Hinged Lid Pivot at back edge
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, h / 2 + 0.02, -d / 2);

    const lidGeo = new THREE.BoxGeometry(w + 0.04, 0.07, d + 0.04);
    const lidMaterials = [sideMat, sideMat, frontMat, sideMat, sideMat, sideMat];
    const lidMesh = new THREE.Mesh(lidGeo, lidMaterials);
    lidMesh.position.set(0, 0.02, d / 2);
    lidMesh.castShadow = true;
    lidPivot.add(lidMesh);

    this.lidGroup = lidPivot;
    group.add(lidPivot);
  }

  _buildBagasseBox(group, sideMat, frontMat) {
    const THREE = this.THREE;
    const w = 1.48;
    const h = 0.34;
    const d = 1.18;

    // Rounded organic tray base
    const baseGeo = new THREE.BoxGeometry(w, h, d);
    const base = new THREE.Mesh(baseGeo, sideMat);
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    // Inner compartment dividers (visible when opened!)
    const divMat = new THREE.MeshStandardMaterial({ color: 0xd8ceb8, roughness: 0.88 });
    const div1 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, d - 0.18), divMat);
    div1.position.set(-0.15, h / 2 + 0.01, 0);
    group.add(div1);

    // Hinged clamshell lid
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, h / 2 + 0.01, -d / 2);

    const lidGeo = new THREE.BoxGeometry(w + 0.03, 0.18, d + 0.03);
    const lidMesh = new THREE.Mesh(lidGeo, [sideMat, sideMat, frontMat, sideMat, sideMat, sideMat]);
    lidMesh.position.set(0, 0.09, d / 2);
    lidMesh.castShadow = true;
    lidPivot.add(lidMesh);

    this.lidGroup = lidPivot;
    group.add(lidPivot);
  }

  triggerShowcaseSpin() {
    this.spinBoost = Math.PI * 2;
  }

  toggleAutoSpin() {
    this.isAutoSpin = !this.isAutoSpin;
    return this.isAutoSpin;
  }

  toggleLid() {
    this.isLidOpen = !this.isLidOpen;
    return this.isLidOpen;
  }

  _bindInteractions() {
    const dom = this.renderer.domElement;
    dom.style.cursor = "grab";

    const getPos = (e) => {
      const t = e.touches ? e.touches[0] : e;
      return { x: t.clientX, y: t.clientY };
    };

    const onDown = (e) => {
      this.isDragging = true;
      this.prevPointer = getPos(e);
      dom.style.cursor = "grabbing";
    };

    const onMove = (e) => {
      if (!this.isDragging) return;
      const pos = getPos(e);
      const dx = pos.x - this.prevPointer.x;
      const dy = pos.y - this.prevPointer.y;
      this.targetRot.y += dx * 0.011;
      this.targetRot.x = Math.max(-0.55, Math.min(0.85, this.targetRot.x + dy * 0.008));
      this.prevPointer = pos;
    };

    const onUp = () => {
      this.isDragging = false;
      dom.style.cursor = "grab";
    };

    dom.addEventListener("mousedown", onDown);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    dom.addEventListener("touchstart", onDown, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchend", onUp);

    dom.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        this.targetZoom = Math.max(2.9, Math.min(5.6, this.targetZoom + e.deltaY * 0.0025));
      },
      { passive: false }
    );
  }

  _handleResize() {
    if (!this.renderer || !this.camera || !this.container) return;
    const w = this.container.clientWidth || 440;
    const h = this.container.clientHeight || 360;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  _animate() {
    this.animFrame = requestAnimationFrame(() => this._animate());
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.getElapsedTime();

    if (this.spinBoost > 0.02) {
      const step = this.spinBoost * Math.min(1, dt * 6);
      this.targetRot.y += step;
      this.spinBoost -= step;
    } else if (this.isAutoSpin && !this.isDragging) {
      this.targetRot.y += dt * 0.42;
    }

    this.currentRot.x += (this.targetRot.x - this.currentRot.x) * 0.1;
    this.currentRot.y += (this.targetRot.y - this.currentRot.y) * 0.1;
    this.zoomDist += (this.targetZoom - this.zoomDist) * 0.1;
    this.camera.position.z = this.zoomDist;

    if (this.productGroup) {
      this.productGroup.rotation.x = this.currentRot.x;
      this.productGroup.rotation.y = this.currentRot.y;
      const baseFloat = this.lastState?.productId?.includes("box") ? -0.45 : -0.1;
      this.productGroup.position.y = baseFloat + Math.sin(elapsed * 1.8) * 0.04;
    }

    if (this.lidGroup) {
      const targetAngle = this.isLidOpen ? -0.72 : 0;
      this.lidGroup.rotation.x += (targetAngle - this.lidGroup.rotation.x) * 0.12;
    }

    if (this.particles) {
      this.particles.rotation.y = elapsed * 0.08;
    }

    this.renderer.render(this.scene, this.camera);
  }
}

/**
 * Ambient 3D WebGL Background for the Hero Section
 */
export async function initHeroUniverse(canvasEl) {
  if (!canvasEl) return;
  let THREE;
  try {
    THREE = await import(THREE_CDN);
  } catch {
    return;
  }

  const scene = new THREE.Scene();
  const rect = canvasEl.parentElement.getBoundingClientRect();
  const camera = new THREE.PerspectiveCamera(50, rect.width / Math.max(1, rect.height), 0.1, 100);
  camera.position.z = 8.5;

  const renderer = new THREE.WebGLRenderer({ canvas: canvasEl, alpha: true, antialias: true });
  renderer.setSize(rect.width, rect.height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  // Floating 3D kraft prisms & wireframe eco-rings
  const shapes = [];
  const wireMat = new THREE.MeshBasicMaterial({
    color: 0x4ade80,
    wireframe: true,
    transparent: true,
    opacity: 0.22,
  });
  const goldWireMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    wireframe: true,
    transparent: true,
    opacity: 0.18,
  });

  const geometries = [
    new THREE.BoxGeometry(1.5, 1.9, 0.7),
    new THREE.TorusGeometry(1.3, 0.04, 12, 64),
    new THREE.IcosahedronGeometry(1.05, 0),
  ];

  const placements = [
    [3.4, 0.6, -1.2],
    [3.8, -0.8, -2.5],
    [-4.1, 1.1, -2.8],
  ];

  geometries.forEach((geo, i) => {
    const mesh = new THREE.Mesh(geo, i === 1 ? goldWireMat : wireMat);
    mesh.position.set(...placements[i]);
    scene.add(mesh);
    shapes.push(mesh);
  });

  // Glowing 3D Particle Field
  const pCount = 260;
  const pos = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 18;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 9;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 8 - 1;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const pMat = new THREE.PointsMaterial({
    color: 0x86efac,
    size: 0.055,
    transparent: true,
    opacity: 0.65,
  });
  const field = new THREE.Points(pGeo, pMat);
  scene.add(field);

  const mouse = { x: 0, y: 0 };
  window.addEventListener("mousemove", (e) => {
    mouse.x = (e.clientX / window.innerWidth - 0.5) * 2;
    mouse.y = (e.clientY / window.innerHeight - 0.5) * 2;
  });

  window.addEventListener("resize", () => {
    const r = canvasEl.parentElement.getBoundingClientRect();
    camera.aspect = r.width / Math.max(1, r.height);
    camera.updateProjectionMatrix();
    renderer.setSize(r.width, r.height);
  });

  const clock = new THREE.Clock();
  function tick() {
    requestAnimationFrame(tick);
    const t = clock.getElapsedTime();

    camera.position.x += (mouse.x * 0.65 - camera.position.x) * 0.05;
    camera.position.y += (-mouse.y * 0.45 - camera.position.y) * 0.05;
    camera.lookAt(0, 0, 0);

    shapes.forEach((m, idx) => {
      m.rotation.x = t * (0.18 + idx * 0.08);
      m.rotation.y = t * (0.26 + idx * 0.07);
      m.position.y += Math.sin(t * 1.4 + idx) * 0.0025;
    });
    field.rotation.y = t * 0.035;
    renderer.render(scene, camera);
  }
  tick();
}
