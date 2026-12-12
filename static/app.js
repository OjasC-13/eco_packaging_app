import { PackagingStudio3D, initHeroUniverse } from "/static/studio3d.js";

const state = {
  catalog: [],
  inkColor: "#14532d",
  kraftHex: "#c99d6b",
  adminPin: "",
  validStatuses: [],
  studio3d: null,
  use3DFallback: false,
  displayedNums: { unit: 0, subtotal: 0, gst: 0, total: 0, advance: 0 },
};

const el = (id) => document.getElementById(id);

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatINR(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));
}

function animateCurrency(node, key, targetVal, suffix = "") {
  const startVal = state.displayedNums[key] || 0;
  const startTime = performance.now();
  const duration = 360;

  function step(now) {
    const t = Math.min(1, (now - startTime) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    const current = startVal + (targetVal - startVal) * eased;
    node.textContent = `${formatINR(current)}${suffix}`;
    if (t < 1) {
      requestAnimationFrame(step);
    } else {
      state.displayedNums[key] = targetVal;
      node.textContent = `${formatINR(targetVal)}${suffix}`;
    }
  }
  requestAnimationFrame(step);
}

function spawnSparkles(originEl) {
  if (!originEl) return;
  const rect = originEl.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const colors = ["#16a34a", "#fbbf24", "#4ade80", "#b45309", "#bbf7d0"];

  for (let i = 0; i < 18; i++) {
    const dot = document.createElement("span");
    dot.className = "sparkle-dot";
    const angle = (Math.PI * 2 * i) / 18 + Math.random() * 0.3;
    const dist = 42 + Math.random() * 68;
    dot.style.left = `${cx}px`;
    dot.style.top = `${cy}px`;
    dot.style.background = colors[i % colors.length];
    dot.style.setProperty("--tx", `${Math.cos(angle) * dist}px`);
    dot.style.setProperty("--ty", `${Math.sin(angle) * dist}px`);
    document.body.appendChild(dot);
    setTimeout(() => dot.remove(), 900);
  }
}

function initTiltCards() {
  document.querySelectorAll("[data-tilt]").forEach((card) => {
    card.addEventListener("mousemove", (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      const rx = (0.5 - y) * 11;
      const ry = (x - 0.5) * 12;
      card.style.transform = `perspective(1000px) rotateX(${rx}deg) rotateY(${ry}deg) translateZ(6px)`;
      card.style.setProperty("--mx", `${x * 100}%`);
      card.style.setProperty("--my", `${y * 100}%`);
    });
    card.addEventListener("mouseleave", () => {
      card.style.transform = "perspective(1000px) rotateX(0deg) rotateY(0deg) translateZ(0px)";
    });
  });
}

function getSelectedProduct() {
  const id = el("productSelect").value;
  return state.catalog.find((p) => p.id === id) || state.catalog[0];
}

function syncProductSizes() {
  const product = getSelectedProduct();
  if (!product) return;

  const sizeSelect = el("sizeSelect");
  sizeSelect.innerHTML = product.available_sizes
    .map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`)
    .join("");

  el("gsmBadge").textContent = product.default_gsm;
  el("productDesc").textContent = product.description;

  const isBox = product.id === "corrugated_bakery_box" || product.id === "bagasse_meal_box";
  const lidBtn = el("toggleLidBtn");
  if (lidBtn) {
    lidBtn.classList.toggle("hidden", !isBox);
    if (state.studio3d) {
      state.studio3d.isLidOpen = false;
      lidBtn.classList.remove("active");
      lidBtn.textContent = "📦 Open Lid";
    }
  }
}

function getCurrentDesignState() {
  const product = getSelectedProduct();
  const kraftOpt = el("kraftColor").selectedOptions[0];
  return {
    productId: product ? product.id : "twisted_handle_bag",
    gsm: product ? product.default_gsm : "120 GSM",
    shopName: el("shopName").value.trim() || "Your Shop Name",
    city: el("cityInput").value.trim() || "Maharashtra",
    customPrint: el("customPrintToggle").checked,
    tagline: el("taglineInput").value.trim() || "100% Plastic-Free Packaging",
    baseHex: kraftOpt ? kraftOpt.dataset.hex : "#c99d6b",
    inkColor: state.inkColor,
  };
}

function renderSvgFallback(design) {
  const isDarkPaper = design.baseHex === "#2f312e";
  const ink = isDarkPaper && design.inkColor === "#1c1917" ? "#f5f5f4" : design.inkColor;
  const shadeHex = isDarkPaper ? "#1f201e" : design.baseHex === "#f5f3ee" ? "#e4dfd3" : "#b38452";

  const printMarkup = design.customPrint
    ? `
      <text x="150" y="138" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="16" font-weight="800" fill="${ink}">
        ${escapeHtml(design.shopName.slice(0, 22))}
      </text>
      <line x1="88" y1="149" x2="212" y2="149" stroke="${ink}" stroke-width="1.5" opacity="0.65"/>
      <text x="150" y="168" text-anchor="middle" font-family="Plus Jakarta Sans, Noto Sans Devanagari, sans-serif" font-size="10.5" font-weight="600" fill="${ink}">
        ${escapeHtml(design.tagline.slice(0, 38))}
      </text>
      <text x="150" y="190" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="9.5" font-weight="700" fill="${ink}" opacity="0.82">
        🌿 ${escapeHtml(design.city.toUpperCase())} • PLASTIC-FREE
      </text>
    `
    : `
      <text x="150" y="160" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="11" font-weight="600" fill="${isDarkPaper ? '#d6d3d1' : '#6b4f32'}" opacity="0.7">
        Plain Unprinted ${escapeHtml(design.gsm)}
      </text>
    `;

  let bodySvg = "";
  if (design.productId === "corrugated_bakery_box" || design.productId === "bagasse_meal_box") {
    const isBagasse = design.productId === "bagasse_meal_box";
    const boxFill = isBagasse ? "#efe9da" : design.baseHex;
    const lidShade = isBagasse ? "#dcd3be" : shadeHex;
    bodySvg = `
      <div class="svg-3d-fallback" id="svgFallbackInner">
        <svg viewBox="0 0 300 260" width="280" height="245" aria-label="Eco Box Preview">
          <polygon points="45,105 150,70 255,105 150,140" fill="${boxFill}" stroke="${lidShade}" stroke-width="2"/>
          <polygon points="45,105 150,140 150,210 45,172" fill="${lidShade}" stroke="${boxFill}" stroke-width="1.5"/>
          <polygon points="255,105 150,140 150,210 255,172" fill="${boxFill}" stroke="${lidShade}" stroke-width="1.5"/>
          <g transform="translate(0, 22)">${printMarkup}</g>
        </svg>
      </div>`;
  } else {
    const hasHandles = design.productId === "twisted_handle_bag";
    const isVBottom = design.productId === "v_bottom_kraft";
    const handlesSvg = hasHandles
      ? `<path d="M112,72 C112,34 188,34 188,72" fill="none" stroke="${shadeHex}" stroke-width="6" stroke-linecap="round"/>`
      : "";
    const topNotch = isVBottom ? `<polygon points="132,72 150,84 168,72" fill="#e8e1d2"/>` : "";
    bodySvg = `
      <div class="svg-3d-fallback" id="svgFallbackInner">
        <svg viewBox="0 0 300 260" width="275" height="245" aria-label="Paper Bag Preview">
          ${handlesSvg}
          <polygon points="72,72 228,72 238,228 62,228" fill="${design.baseHex}" stroke="${shadeHex}" stroke-width="2"/>
          <polygon points="228,72 246,84 252,220 238,228" fill="${shadeHex}"/>
          ${topNotch}
          ${printMarkup}
        </svg>
      </div>`;
  }

  const stage = el("mockupStage");
  stage.innerHTML = bodySvg;
  const inner = el("svgFallbackInner");
  stage.onmousemove = (e) => {
    const r = stage.getBoundingClientRect();
    const rx = (0.5 - (e.clientY - r.top) / r.height) * 24;
    const ry = ((e.clientX - r.left) / r.width - 0.5) * 32;
    if (inner) inner.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg) scale(1.03)`;
  };
  stage.onmouseleave = () => {
    if (inner) inner.style.transform = "rotateX(0deg) rotateY(0deg) scale(1)";
  };
}

function renderPreview() {
  const design = getCurrentDesignState();
  if (!state.use3DFallback && state.studio3d) {
    state.studio3d.updateModel(design);
  } else {
    renderSvgFallback(design);
  }
}

async function refreshQuote() {
  const product = getSelectedProduct();
  if (!product) return;

  const quantity = Math.max(500, Math.min(100000, Number(el("quantityInput").value) || 500));
  const payload = {
    product_id: product.id,
    size: el("sizeSelect").value || product.available_sizes[0],
    quantity,
    custom_print: el("customPrintToggle").checked,
    print_colors: Number(el("printColors").value) || 1,
  };

  try {
    const res = await fetch("/api/quote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return;
    const q = await res.json();

    el("qQtyLabel").textContent = q.quantity.toLocaleString("en-IN");
    animateCurrency(el("qUnitPrice"), "unit", q.unit_price_inr, " / pc");
    el("qDiscount").textContent = q.bulk_discount_percent > 0 ? `${q.bulk_discount_percent}% OFF` : "Standard (500+ MOQ)";
    animateCurrency(el("qSubtotal"), "subtotal", q.subtotal_inr);
    el("qGstPct").textContent = q.gst_percent;
    animateCurrency(el("qGst"), "gst", q.gst_amount_inr);
    animateCurrency(el("qTotal"), "total", q.total_payable_inr);
    animateCurrency(el("qAdvance"), "advance", q.advance_50_percent_inr);
  } catch (err) {
    console.error("Quote error:", err);
  }
}

async function generateAIConcept() {
  const btn = el("aiGenerateBtn");
  const resultBox = el("aiResult");
  const product = getSelectedProduct();

  btn.disabled = true;
  btn.textContent = "Generating...";

  try {
    const res = await fetch("/api/ai/design", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        shop_name: el("shopName").value.trim(),
        business_type: el("businessType").value,
        city: el("cityInput").value.trim(),
        product_id: product ? product.id : "twisted_handle_bag",
        quantity: Number(el("quantityInput").value) || 1000,
      }),
    });
    const data = await res.json();
    resultBox.classList.remove("hidden", "ai-scanning");
    void resultBox.offsetWidth;
    resultBox.classList.add("ai-scanning");

    resultBox.innerHTML = `
      <div class="ai-card-row">
        <strong>Mode:</strong> ${escapeHtml(data.mode_label)}
        ${data.note ? `<div class="muted-sm">${escapeHtml(data.note)}</div>` : ""}
      </div>
      <div class="ai-card-row">
        <strong>Recommended Material &amp; GSM:</strong> ${escapeHtml(data.recommended_gsm)}
      </div>
      <div class="ai-card-row">
        <strong>English Bag Tagline:</strong>
        <div class="ai-tagline-actions">
          <span>${escapeHtml(data.english_tagline)}</span>
          <button type="button" class="btn btn-outline btn-sm" id="useEngTagBtn">Use on 3D Bag</button>
        </div>
      </div>
      <div class="ai-card-row">
        <strong>Marathi Bag Tagline:</strong>
        <div class="ai-tagline-actions">
          <span>${escapeHtml(data.marathi_tagline)}</span>
          <button type="button" class="btn btn-outline btn-sm" id="useMarTagBtn">Use on 3D Bag</button>
        </div>
      </div>
      <div class="ai-card-row">
        <strong>Print Layout Tip:</strong> ${escapeHtml(data.print_layout_tip)}
      </div>
      <div class="ai-card-row">
        <strong>Maharashtra Plastic-Ban Compliance:</strong> ${escapeHtml(data.compliance_note)}
      </div>
      <div class="ai-card-row">
        <strong>Smart Bundle Idea:</strong> ${escapeHtml(data.upsell_bundle)}
      </div>
    `;

    el("useEngTagBtn").addEventListener("click", (e) => {
      el("customPrintToggle").checked = true;
      el("printOptionsGroup").classList.remove("hidden");
      el("taglineInput").value = data.english_tagline;
      renderPreview();
      refreshQuote();
      if (state.studio3d) state.studio3d.triggerShowcaseSpin();
      spawnSparkles(e.currentTarget);
    });

    el("useMarTagBtn").addEventListener("click", (e) => {
      el("customPrintToggle").checked = true;
      el("printOptionsGroup").classList.remove("hidden");
      el("taglineInput").value = data.marathi_tagline;
      renderPreview();
      refreshQuote();
      if (state.studio3d) state.studio3d.triggerShowcaseSpin();
      spawnSparkles(e.currentTarget);
    });
  } catch (err) {
    resultBox.classList.remove("hidden");
    resultBox.innerHTML = `<div class="error-text">Could not generate concept right now. Please try again.</div>`;
  } finally {
    btn.disabled = false;
    btn.textContent = "Generate AI Concept";
  }
}

async function submitOrder(event) {
  event.preventDefault();
  const product = getSelectedProduct();
  if (!product) return;

  const btn = el("submitOrderBtn");
  btn.disabled = true;
  btn.textContent = "Saving Quote...";

  const payload = {
    customer_name: el("customerName").value.trim(),
    shop_name: el("shopName").value.trim() || "Local Store",
    business_type: el("businessType").value,
    city: el("cityInput").value.trim() || "Maharashtra",
    phone: el("customerPhone").value.trim(),
    product_id: product.id,
    size: el("sizeSelect").value,
    quantity: Math.max(500, Number(el("quantityInput").value) || 500),
    custom_print: el("customPrintToggle").checked,
    print_colors: Number(el("printColors").value) || 1,
    kraft_color: el("kraftColor").value,
    ink_color: state.inkColor,
    tagline: el("taglineInput").value.trim(),
    notes: el("orderNotes").value.trim(),
  };

  try {
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || "Order validation failed");
    }

    spawnSparkles(btn);
    if (state.studio3d) state.studio3d.triggerShowcaseSpin();

    const box = el("orderSuccess");
    box.classList.remove("hidden");
    box.innerHTML = `
      <div><strong>Order Quote Saved! Code:</strong> <code>${escapeHtml(data.order_code)}</code></div>
      <div>Total (incl. GST): <strong>${formatINR(data.total_payable_inr)}</strong> • 50% Advance: <strong>${formatINR(data.advance_50_percent_inr)}</strong></div>
      <div class="action-stack">
        <a class="btn btn-whatsapp" href="${escapeHtml(data.whatsapp_url)}" target="_blank" rel="noopener noreferrer">
          Send Order Summary on WhatsApp
        </a>
        <a class="btn btn-primary" href="${escapeHtml(data.upi_url)}">
          Pay 50% Advance via UPI (${formatINR(data.advance_50_percent_inr)})
        </a>
      </div>
      <div class="muted-sm">UPI ID: <code>${escapeHtml(data.upi_id)}</code> (Works on GPay, PhonePe, Paytm on mobile)</div>
    `;
  } catch (err) {
    alert(err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = "Confirm Quote & Get WhatsApp / UPI Link";
  }
}

async function loadAdminOrders() {
  const pin = el("adminPinInput").value.trim();
  const errEl = el("adminError");
  errEl.classList.add("hidden");

  try {
    const res = await fetch("/api/admin/orders", {
      headers: { "X-Admin-Pin": pin },
    });
    if (!res.ok) {
      throw new Error("Wrong Founder PIN. Check .env (default demo PIN is 1234).");
    }
    const data = await res.json();
    state.adminPin = pin;
    state.validStatuses = data.valid_statuses;

    el("adminPinBox").classList.add("hidden");
    el("adminContent").classList.remove("hidden");

    el("kpiOrders").textContent = data.summary.total_orders;
    el("kpiRevenue").textContent = formatINR(data.summary.total_revenue_inr);
    el("kpiProfit").textContent = formatINR(data.summary.total_estimated_profit_inr);

    const tbody = el("ordersTableBody");
    if (data.orders.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="muted-sm">No orders yet. Submit a test quote on the main page to see live profit tracking!</td></tr>`;
      return;
    }

    tbody.innerHTML = data.orders
      .map((o) => {
        const statusOptions = state.validStatuses
          .map(
            (st) =>
              `<option value="${escapeHtml(st)}" ${o.status === st ? "selected" : ""}>${escapeHtml(st)}</option>`
          )
          .join("");
        return `
          <tr>
            <td><strong>${escapeHtml(o.order_code)}</strong><div class="muted-sm">${escapeHtml(o.created_at)}</div></td>
            <td><strong>${escapeHtml(o.shop_name)}</strong><div>${escapeHtml(o.city)} • ${escapeHtml(o.phone)}</div></td>
            <td>${escapeHtml(o.product_name)}<div class="muted-sm">${escapeHtml(o.size)} • ${o.quantity.toLocaleString("en-IN")} pcs</div></td>
            <td><strong>${formatINR(o.total_payable_inr)}</strong></td>
            <td class="text-green"><strong>${formatINR(o.estimated_founder_profit_inr)}</strong></td>
            <td>
              <select class="status-select" data-order-id="${o.id}">${statusOptions}</select>
            </td>
          </tr>
        `;
      })
      .join("");

    tbody.querySelectorAll(".status-select").forEach((sel) => {
      sel.addEventListener("change", async (e) => {
        const orderId = e.target.dataset.orderId;
        await fetch(`/api/admin/orders/${orderId}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "X-Admin-Pin": state.adminPin,
          },
          body: JSON.stringify({ status: e.target.value }),
        });
      });
    });
  } catch (err) {
    errEl.textContent = err.message;
    errEl.classList.remove("hidden");
  }
}

async function initApp() {
  initTiltCards();
  initHeroUniverse(el("heroCanvas"));

  const [cfgRes, catRes] = await Promise.all([fetch("/api/config"), fetch("/api/catalog")]);
  const cfg = await cfgRes.json();
  const cat = await catRes.json();

  el("brandName").textContent = cfg.brand_name;
  const badge = el("aiModeBadge");
  if (cfg.ai_mode === "gemini_live") {
    badge.textContent = "Live Gemini AI Connected";
    badge.className = "pill pill-live";
  } else {
    badge.textContent = "Smart Demo Mode (Ready)";
    badge.className = "pill pill-demo";
  }

  state.catalog = cat.products;
  const prodSel = el("productSelect");
  prodSel.innerHTML = state.catalog
    .map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)} (${escapeHtml(p.category)})</option>`)
    .join("");
  prodSel.value = "twisted_handle_bag";

  syncProductSizes();

  // Initialize 3D WebGL Studio with graceful offline CSS-3D fallback
  state.studio3d = new PackagingStudio3D(el("mockupStage"), () => {
    state.use3DFallback = true;
    el("engineBadge").textContent = "CSS 3D Tilt";
    renderPreview();
  });

  const ok3d = await state.studio3d.init();
  if (ok3d) {
    el("engineBadge").textContent = "WebGL 3D PBR";
    renderPreview();
  }

  refreshQuote();

  // HUD 3D Controls
  el("toggleSpinBtn").addEventListener("click", (e) => {
    if (!state.studio3d || state.use3DFallback) return;
    const spinning = state.studio3d.toggleAutoSpin();
    e.currentTarget.classList.toggle("active", spinning);
  });

  el("spin360Btn").addEventListener("click", () => {
    if (state.studio3d && !state.use3DFallback) {
      state.studio3d.triggerShowcaseSpin();
    }
  });

  el("toggleLidBtn").addEventListener("click", (e) => {
    if (!state.studio3d || state.use3DFallback) return;
    const opened = state.studio3d.toggleLid();
    e.currentTarget.classList.toggle("active", opened);
    e.currentTarget.textContent = opened ? "📦 Close Lid" : "📦 Open Lid";
  });

  // Form Event listeners
  prodSel.addEventListener("change", () => {
    syncProductSizes();
    renderPreview();
    refreshQuote();
    if (state.studio3d && !state.use3DFallback) state.studio3d.triggerShowcaseSpin();
  });

  ["sizeSelect", "quantityInput", "printColors", "kraftColor"].forEach((id) => {
    el(id).addEventListener("change", () => {
      renderPreview();
      refreshQuote();
    });
  });

  el("quantityInput").addEventListener("input", refreshQuote);
  ["shopName", "cityInput", "taglineInput"].forEach((id) => {
    el(id).addEventListener("input", renderPreview);
  });

  el("customPrintToggle").addEventListener("change", (e) => {
    el("printOptionsGroup").classList.toggle("hidden", !e.target.checked);
    renderPreview();
    refreshQuote();
  });

  document.querySelectorAll(".qty-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".qty-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      el("quantityInput").value = btn.dataset.qty;
      refreshQuote();
    });
  });

  document.querySelectorAll(".swatch").forEach((sw) => {
    sw.addEventListener("click", () => {
      document.querySelectorAll(".swatch").forEach((s) => s.classList.remove("active"));
      sw.classList.add("active");
      state.inkColor = sw.dataset.color;
      renderPreview();
    });
  });

  el("aiGenerateBtn").addEventListener("click", generateAIConcept);
  el("orderForm").addEventListener("submit", submitOrder);

  el("openAdminBtn").addEventListener("click", () => {
    el("adminModal").classList.remove("hidden");
  });
  el("closeAdminBtn").addEventListener("click", () => {
    el("adminModal").classList.add("hidden");
  });
  el("unlockAdminBtn").addEventListener("click", loadAdminOrders);
}

initApp();
