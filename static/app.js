/* Lab 06 — FET Bias & Q-Point Analyzer
 * Vanilla JS front-end: bias-type dropdown navigation, blank input forms,
 * explicit Analyze / Clear actions, dynamic SVG schematic, worked derivation,
 * and two offline HTML5 Canvas plots.
 */
(() => {
  "use strict";

  /* ───────────────────────── Static configuration ───────────────────────── */

  const DEVICE_SHORT = {
    JFET: "JFET",
    D_MOSFET: "d-MOSFET",
    E_MOSFET: "e-MOSFET",
  };

  const DEVICE_LONG = {
    JFET: "N-channel JFET",
    D_MOSFET: "N-channel d-MOSFET (depletion)",
    E_MOSFET: "N-channel e-MOSFET (enhancement)",
  };

  const DEVICE_DESC = {
    JFET: "N-channel depletion mode",
    D_MOSFET: "N-channel depletion mode",
    E_MOSFET: "N-channel enhancement mode",
  };

  const BIAS_LABEL = {
    FIXED_BIAS: "Fixed Bias",
    SELF_BIAS: "Self-Bias",
    VOLTAGE_DIVIDER: "Voltage Divider",
    DRAIN_FEEDBACK: "Drain Feedback",
  };

  const BIAS_MENUS = [
    {
      id: "FIXED_BIAS",
      label: "Fixed Bias",
      devices: ["JFET", "D_MOSFET", "E_MOSFET"],
      disabledNotes: [],
    },
    {
      id: "SELF_BIAS",
      label: "Self-Bias",
      devices: ["JFET", "D_MOSFET"],
      disabledNotes: ["e-MOSFET — Not typical for Self-Bias"],
    },
    {
      id: "VOLTAGE_DIVIDER",
      label: "Voltage Divider",
      devices: ["JFET", "D_MOSFET", "E_MOSFET"],
      disabledNotes: [],
    },
    {
      id: "DRAIN_FEEDBACK",
      label: "Drain Feedback",
      devices: ["E_MOSFET"],
      disabledNotes: [],
    },
  ];

  const BIAS_INFO = {
    FIXED_BIAS: {
      summary:
        "VG sets the gate potential directly. With RS = 0 the bias line is vertical at VGS = VG; with RS > 0, VGS = VG − ID·RS.",
      note:
        "<strong>Fixed gate bias:</strong> VG fixes the gate potential. With RS = 0 (source grounded), VGS = VG and the transfer bias line is vertical at VGS = VG. If RS &gt; 0, VGS = VG − ID·RS.",
      schematicNote: "Fixed bias: VG sets the gate; with RS = 0, VGS = VG.",
    },
    SELF_BIAS: {
      summary:
        "RG ties the gate to DC ground (IG ≈ 0), while RS develops the negative gate-to-source voltage VGS = −ID·RS.",
      note:
        "<strong>RG and IG ≈ 0:</strong> the gate resistor RG ties the gate to DC ground. Because essentially no gate current flows, there is no DC drop across RG, so VG = 0 V and the source resistor sets VGS = −ID·RS.",
      schematicNote: "Self-bias: IG ≈ 0 ⇒ VG = 0 V; VGS = −ID·RS.",
    },
    VOLTAGE_DIVIDER: {
      summary:
        "R1 and R2 set the gate voltage; because IG ≈ 0 the divider is unloaded and RS sets VGS = VG − ID·RS.",
      note:
        "<strong>Gate divider:</strong> R1 and R2 set the DC gate voltage. Because IG ≈ 0, the divider is unloaded: VG = VDD·R2/(R1 + R2); RS then sets VGS = VG − ID·RS.",
      schematicNote: "Voltage divider: IG ≈ 0 ⇒ VG = VDD·R2/(R1 + R2).",
    },
    DRAIN_FEEDBACK: {
      summary:
        "RG connects drain to gate. With IG ≈ 0 there is no DC drop across RG, so VG = VD and VGS = VDD − ID·(RD + RS).",
      note:
        "<strong>RG and IG ≈ 0:</strong> RG is the drain-to-gate feedback resistor. With no gate current there is no DC drop across RG, so VG = VD and VGS = VDS = VDD − ID·(RD + RS). Leave RG blank for the ideal case, or enter any value ≥ 0 kΩ.",
      schematicNote: "Drain feedback: IG ≈ 0 ⇒ VG = VD; VGS = VDD − ID·(RD + RS).",
    },
  };

  const FIELD_DEFS = {
    vdd: {
      label: "VDD",
      unit: "V",
      placeholder: "Enter value",
      hint: "Positive DC supply voltage (VDD > 0 V).",
    },
    rd: {
      label: "RD",
      unit: "kΩ",
      placeholder: "Enter value",
      hint: "Drain resistor (RD ≥ 0 kΩ).",
    },
    rs: {
      label: "RS",
      unit: "kΩ",
      placeholder: "Enter value",
      hint: "Source resistor (RS ≥ 0 kΩ; enter 0 for a grounded source).",
    },
    idss: {
      label: "IDSS",
      unit: "mA",
      placeholder: "Enter value",
      hint: "Shockley saturation current at VGS = 0 (IDSS > 0 mA).",
    },
    vp: {
      label: "VP",
      unit: "V",
      placeholder: "Enter value",
      hint: "Pinch-off voltage; negative for an N-channel depletion device (VP < 0 V).",
    },
    vt: {
      label: "VT",
      unit: "V",
      placeholder: "Enter value",
      hint: "Threshold voltage; positive for an N-channel e-MOSFET (VT > 0 V).",
    },
    k: {
      label: "K",
      unit: "mA/V²",
      placeholder: "Enter value",
      hint: "Conduction parameter in ID = K(VGS − VT)² (K > 0 mA/V²).",
    },
    vg: {
      label: "VG",
      unit: "V",
      placeholder: "Enter value",
      hint: "Fixed DC gate supply voltage.",
    },
    r1: {
      label: "R1",
      unit: "kΩ",
      placeholder: "Enter value",
      hint: "Upper divider resistor from VDD to gate (R1 ≥ 0 kΩ).",
    },
    r2: {
      label: "R2",
      unit: "kΩ",
      placeholder: "Enter value",
      hint: "Lower divider resistor from gate to ground (R2 ≥ 0 kΩ; R1 + R2 > 0).",
    },
    rg: {
      label: "RG",
      unit: "kΩ",
      placeholder: "Optional — blank = ideal",
      hint: "Drain-to-gate feedback resistor. Optional: leave blank for ideal feedback; IG ≈ 0 means RG causes no DC voltage drop.",
    },
  };

  const els = {
    backendChip: document.getElementById("backend-chip"),
    backendStatus: document.getElementById("backend-status"),
    biasNav: document.getElementById("bias-nav"),
    activeCircuitTitle: document.getElementById("active-circuit-title"),
    topologyHint: document.getElementById("topology-hint"),
    paramForm: document.getElementById("param-form"),
    fieldGrid: document.getElementById("field-grid"),
    inputNotes: document.getElementById("input-notes"),
    analyzeBtn: document.getElementById("analyze-btn"),
    clearBtn: document.getElementById("clear-btn"),
    schematicWrap: document.getElementById("schematic-wrap"),
    schematicCaseChip: document.getElementById("schematic-case-chip"),
    resultsPanel: document.getElementById("results-panel"),
    statusBadge: document.getElementById("status-badge"),
    statusBanner: document.getElementById("status-banner"),
    statusIcon: document.getElementById("status-icon"),
    resultTitle: document.getElementById("result-title"),
    statusMessage: document.getElementById("status-message"),
    metricIdq: document.getElementById("metric-idq"),
    metricVgsq: document.getElementById("metric-vgsq"),
    metricVdsq: document.getElementById("metric-vdsq"),
    metricVdsqSub: document.getElementById("metric-vdsq-sub"),
    metricVg: document.getElementById("metric-vg"),
    metricVs: document.getElementById("metric-vs"),
    metricVd: document.getElementById("metric-vd"),
    resultMeta: document.getElementById("result-meta"),
    derivationCaseChip: document.getElementById("derivation-case-chip"),
    equationSteps: document.getElementById("equation-steps"),
    quadraticBox: document.getElementById("quadratic-box"),
    legendTransferCurve: document.getElementById("legend-transfer-curve"),
    legendBiasLine: document.getElementById("legend-bias-line"),
    transferWrap: document.getElementById("transfer-wrap"),
    transferCanvas: document.getElementById("transfer-canvas"),
    transferTooltip: document.getElementById("transfer-tooltip"),
    drainWrap: document.getElementById("drain-wrap"),
    drainCanvas: document.getElementById("drain-canvas"),
    drainTooltip: document.getElementById("drain-tooltip"),
  };

  const state = {
    bias: "FIXED_BIAS",
    device: "JFET",
    openMenu: null,
    result: null,
    seq: 0,
    loading: false,
    plotState: {
      transfer: null,
      drain: null,
      hover: { transfer: null, drain: null },
    },
  };

  /* ───────────────────────── Generic helpers ───────────────────────── */

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[char]));
  }

  function isFiniteNumber(value) {
    return typeof value === "number" && Number.isFinite(value);
  }

  function cleanText(value) {
    // Strip any internal catalog codes from backend messages so the UI only
    // ever shows human-readable device and bias names.
    return String(value == null ? "" : value)
      .replace(/\b[A-Z]{2}\d{2}\b\s*[–—\-]\s*\b[A-Z]{2}\d{2}\b/gi, "the supported circuits")
      .replace(/\b[A-Z]{2}\d{2}\b/gi, "this circuit")
      .replace(/\s{2,}/g, " ")
      .trim();
  }

  function formatMetric(value) {
    const num = Number(value);
    if (value === null || value === undefined || !Number.isFinite(num)) return "—";
    let text = num.toFixed(3);
    if (/^-0(\.0+)?$/.test(text)) text = text.slice(1);
    return text;
  }

  function trimZeros(text) {
    if (!text.includes(".")) return text;
    return text.replace(/(\.\d*?[1-9])0+$/, "$1").replace(/\.0+$/, "");
  }

  function formatCompact(value, digits = 4) {
    const num = Number(value);
    if (value === null || value === undefined || !Number.isFinite(num)) return "—";
    if (Math.abs(num) < 1e-12) return "0";
    if (Math.abs(num) >= 1e6 || Math.abs(num) < 1e-4) return num.toExponential(3);
    return trimZeros(num.toFixed(digits));
  }

  function formatCoef(value) {
    const num = Number(value);
    if (value === null || value === undefined || !Number.isFinite(num)) return "—";
    if (Math.abs(num) < 1e-12) return "0";
    if (Math.abs(num) >= 1e6 || Math.abs(num) < 1e-4) return num.toExponential(3);
    return trimZeros(num.toFixed(5));
  }

  function getStatusInfo(status) {
    switch (status) {
      case "VALID_SATURATION":
        return { tone: "valid", badge: "VALID SATURATION", title: "Valid Saturation", icon: "✓" };
      case "CUTOFF":
        return { tone: "warning", badge: "CUTOFF", title: "Cutoff Region", icon: "!" };
      case "WARNING_NON_SATURATION":
        return {
          tone: "warning",
          badge: "WARNING · NON-SATURATION",
          title: "Warning — Non-Saturation",
          icon: "!",
        };
      case "WARNING_MODEL_LIMIT":
        return {
          tone: "warning",
          badge: "WARNING · MODEL LIMIT",
          title: "Warning — Model Limit",
          icon: "!",
        };
      case "ERROR":
        return { tone: "error", badge: "ERROR", title: "Error — No Q-Point", icon: "✕" };
      default:
        return {
          tone: "neutral",
          badge: String(status || "UNKNOWN").replace(/_/g, " "),
          title: "Awaiting analysis",
          icon: "•",
        };
    }
  }

  function setBackendStatus(mode, text) {
    if (!els.backendChip) return;
    els.backendChip.classList.remove("online", "offline");
    if (mode === "online") els.backendChip.classList.add("online");
    if (mode === "offline") els.backendChip.classList.add("offline");
    if (els.backendStatus) els.backendStatus.textContent = text;
  }

  function isSupported(bias, device) {
    const menu = BIAS_MENUS.find((item) => item.id === bias);
    return Boolean(menu && menu.devices.includes(device));
  }

  function fieldsFor(bias, device) {
    const fields = ["vdd", "rd", "rs"];
    if (device === "E_MOSFET") {
      fields.push("vt", "k");
    } else {
      fields.push("idss", "vp");
    }
    if (bias === "FIXED_BIAS") fields.push("vg");
    else if (bias === "VOLTAGE_DIVIDER") fields.push("r1", "r2");
    else if (bias === "DRAIN_FEEDBACK") fields.push("rg");
    return fields;
  }

  /* ───────────────────────── Bias menu navigation ───────────────────────── */

  function buildBiasNav() {
    if (!els.biasNav) return;
    els.biasNav.innerHTML = BIAS_MENUS.map((menu) => {
      const options = menu.devices
        .map(
          (device) =>
            `<button type="button" class="device-option" role="menuitemradio" aria-checked="false" data-bias="${menu.id}" data-device="${device}">` +
            `<span class="device-option-text">` +
            `<span class="device-option-name">${escapeHtml(DEVICE_SHORT[device])}</span>` +
            `<span class="device-option-desc">${escapeHtml(DEVICE_DESC[device])}</span>` +
            `</span>` +
            `<span class="device-option-check" aria-hidden="true">✓</span>` +
            `</button>`
        )
        .join("");
      const disabled = menu.disabledNotes
        .map(
          (text) =>
            `<div class="device-option disabled" role="menuitem" aria-disabled="true">${escapeHtml(text)}</div>`
        )
        .join("");
      return (
        `<div class="bias-menu" data-bias="${menu.id}">` +
        `<button type="button" class="bias-menu-btn" data-bias-trigger="${menu.id}" aria-haspopup="menu" aria-expanded="false" aria-controls="bias-dropdown-${menu.id}">` +
        `<span class="bias-menu-text">` +
        `<span class="bias-menu-title">${escapeHtml(menu.label)}</span>` +
        `<span class="bias-menu-sub" data-bias-sub>Select device</span>` +
        `</span>` +
        `<span class="bias-menu-chevron" aria-hidden="true">` +
        `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>` +
        `</span>` +
        `</button>` +
        `<div class="bias-dropdown" id="bias-dropdown-${menu.id}" role="menu" aria-label="${escapeHtml(menu.label)} devices" hidden>` +
        options +
        disabled +
        `</div>` +
        `</div>`
      );
    }).join("");
  }

  function updateBiasNav() {
    if (!els.biasNav) return;
    els.biasNav.querySelectorAll(".bias-menu").forEach((menuEl) => {
      const bias = menuEl.dataset.bias;
      const active = bias === state.bias;
      const trigger = menuEl.querySelector("[data-bias-trigger]");
      const sub = menuEl.querySelector("[data-bias-sub]");
      const dropdown = menuEl.querySelector(".bias-dropdown");
      if (!trigger || !sub || !dropdown) return;

      trigger.classList.toggle("active", active);
      const open = state.openMenu === bias;
      trigger.setAttribute("aria-expanded", open ? "true" : "false");
      dropdown.hidden = !open;
      sub.textContent = active ? DEVICE_SHORT[state.device] : "Select device";

      menuEl.querySelectorAll(".device-option[data-device]").forEach((option) => {
        const selected = active && option.dataset.device === state.device;
        option.classList.toggle("active", selected);
        option.setAttribute("aria-checked", selected ? "true" : "false");
      });
    });
  }

  function closeMenus() {
    if (state.openMenu === null) return;
    state.openMenu = null;
    updateBiasNav();
  }

  function selectCircuit(bias, device) {
    if (!isSupported(bias, device)) return;

    state.bias = bias;
    state.device = device;
    state.openMenu = null;
    state.result = null;
    state.seq += 1;
    setLoading(false);

    updateBiasNav();
    updateCircuitMeta();
    renderFields();
    renderInputNotes();
    renderSchematic();
    renderWaitingState();
  }

  function updateCircuitMeta() {
    const deviceLabel = DEVICE_LONG[state.device];
    const biasLabel = BIAS_LABEL[state.bias];
    const shortLabel = `${DEVICE_SHORT[state.device]} · ${biasLabel}`;

    if (els.activeCircuitTitle) els.activeCircuitTitle.textContent = `${deviceLabel} · ${biasLabel}`;
    if (els.topologyHint) els.topologyHint.textContent = BIAS_INFO[state.bias].summary;
    if (els.schematicCaseChip) els.schematicCaseChip.textContent = shortLabel;
    if (els.derivationCaseChip) els.derivationCaseChip.textContent = shortLabel;
  }

  /* ───────────────────────── Dynamic input form ───────────────────────── */

  function renderFields() {
    if (!els.fieldGrid) return;
    els.fieldGrid.innerHTML = "";

    fieldsFor(state.bias, state.device).forEach((key) => {
      const def = FIELD_DEFS[key] || {
        label: key.toUpperCase(),
        unit: "",
        placeholder: "Enter value",
        hint: "",
      };
      const field = document.createElement("div");
      field.className = `field${key === "rg" ? " field-wide" : ""}`;

      const head = document.createElement("div");
      head.className = "field-head";
      const label = document.createElement("label");
      label.htmlFor = `input-${key}`;
      label.textContent = def.label;
      const unit = document.createElement("span");
      unit.className = "unit-pill";
      unit.textContent = def.unit;
      head.append(label, unit);

      const input = document.createElement("input");
      input.type = "number";
      input.step = "any";
      input.id = `input-${key}`;
      input.name = key;
      input.dataset.key = key;
      input.autocomplete = "off";
      input.inputMode = "decimal";
      input.placeholder = def.placeholder || "Enter value";
      input.value = "";
      if (def.hint) input.setAttribute("aria-describedby", `hint-${key}`);

      field.append(head, input);

      if (def.hint) {
        const hint = document.createElement("div");
        hint.className = "field-hint";
        hint.id = `hint-${key}`;
        hint.textContent = def.hint;
        field.appendChild(hint);
      }
      els.fieldGrid.appendChild(field);
    });
  }

  function renderInputNotes() {
    if (!els.inputNotes) return;
    const notes = [BIAS_INFO[state.bias].note];
    if (state.device === "E_MOSFET") {
      notes.push(
        "<strong>Enhancement model:</strong> the device conducts only when VGS &gt; VT, with ID = K(VGS − VT)². Saturation requires VDS ≥ VGS − VT."
      );
    } else {
      notes.push(
        "<strong>Depletion model:</strong> Shockley law ID = IDSS(1 − VGS/VP)² for VP ≤ VGS ≤ 0. Saturation requires VDS ≥ VGS − VP."
      );
    }
    els.inputNotes.innerHTML = notes
      .map(
        (text) =>
          `<div class="note"><span class="note-icon" aria-hidden="true">i</span><div>${text}</div></div>`
      )
      .join("");
  }

  function readTypedParams() {
    const params = {};
    if (!els.fieldGrid) return params;
    els.fieldGrid.querySelectorAll("input[data-key]").forEach((input) => {
      const raw = input.value.trim();
      if (raw === "") return;
      const num = Number(raw);
      if (Number.isFinite(num)) params[input.dataset.key] = num;
    });
    return params;
  }

  function clearInvalidFields() {
    if (!els.fieldGrid) return;
    els.fieldGrid.querySelectorAll("input[data-key]").forEach((input) => {
      input.classList.remove("invalid");
      input.removeAttribute("aria-invalid");
    });
  }

  function markInvalidFields(errors) {
    errors.forEach(({ key }) => {
      const input = els.fieldGrid ? els.fieldGrid.querySelector(`input[data-key="${key}"]`) : null;
      if (!input) return;
      input.classList.add("invalid");
      input.setAttribute("aria-invalid", "true");
    });
  }

  function validateInputs() {
    const values = {};
    const errors = [];
    const keys = fieldsFor(state.bias, state.device);
    const inputs = els.fieldGrid ? Array.from(els.fieldGrid.querySelectorAll("input[data-key]")) : [];
    const inputByKey = new Map(inputs.map((input) => [input.dataset.key, input]));

    const addError = (key, message) => {
      if (errors.some((entry) => entry.key === key)) return;
      errors.push({ key, message });
    };

    keys.forEach((key) => {
      const def = FIELD_DEFS[key] || { label: key.toUpperCase() };
      const input = inputByKey.get(key);
      const raw = input ? input.value.trim() : "";
      if (raw === "") {
        if (key === "rg") {
          values.rg = null;
          return;
        }
        addError(key, `Enter a numeric value for ${def.label}.`);
        return;
      }
      const num = Number(raw);
      if (!Number.isFinite(num)) {
        addError(key, `${def.label} must be a finite number.`);
        return;
      }
      values[key] = num;
    });

    const has = (key) => typeof values[key] === "number" && Number.isFinite(values[key]);

    if (has("vdd") && values.vdd <= 0) addError("vdd", "VDD must be greater than 0 V.");
    if (has("rd") && values.rd < 0) addError("rd", "RD must be 0 kΩ or greater.");
    if (has("rs") && values.rs < 0) addError("rs", "RS must be 0 kΩ or greater.");

    if (state.device === "E_MOSFET") {
      if (has("vt") && values.vt <= 0) addError("vt", "VT must be greater than 0 V for an N-channel e-MOSFET.");
      if (has("k") && values.k <= 0) addError("k", "K must be greater than 0 mA/V².");
    } else {
      if (has("idss") && values.idss <= 0) addError("idss", "IDSS must be greater than 0 mA.");
      if (has("vp") && values.vp >= 0) addError("vp", "VP must be less than 0 V for an N-channel depletion device.");
    }

    if (state.bias === "VOLTAGE_DIVIDER") {
      if (has("r1") && values.r1 < 0) addError("r1", "R1 must be 0 kΩ or greater.");
      if (has("r2") && values.r2 < 0) addError("r2", "R2 must be 0 kΩ or greater.");
      if (has("r1") && has("r2") && values.r1 + values.r2 <= 0) {
        addError("r1", "R1 + R2 must be greater than 0 kΩ.");
      }
    }

    if (state.bias === "DRAIN_FEEDBACK" && has("rg") && values.rg < 0) {
      addError("rg", "RG must be 0 kΩ or greater, or leave it blank for ideal feedback.");
    }

    return { ok: errors.length === 0, errors, params: values };
  }

  /* ───────────────────────── Waiting / error / loading views ───────────────────────── */

  function makeClientError(message, errors, params, kind) {
    const messages = Array.isArray(errors) && errors.length ? errors : [message];
    return {
      case_id: "",
      case_name: "",
      device_type: state.device,
      topology: state.bias,
      status: "ERROR",
      message,
      warnings: [],
      errors: messages,
      inputs: params || {},
      _clientKind: kind || "client",
      quadratic: {
        applicable: false,
        a: null,
        b: null,
        c: null,
        discriminant: null,
        candidate_roots: [],
        selected_root_id_ma: null,
      },
      q_point: {
        idq_ma: null,
        vgsq_v: null,
        vdsq_v: null,
        vg_v: null,
        vs_v: null,
        vd_v: null,
        vds_sat_v: null,
        saturated: null,
      },
      equation_steps: [],
      plots: {
        transfer_curve: { vgs_v: [], id_ma: [] },
        bias_line: { vgs_v: [], id_ma: [] },
        drain_load_line: { vds_v: [], id_ma: [] },
        q_point: { vgs_v: null, id_ma: null, vds_v: null },
      },
    };
  }

  function setLoading(loading) {
    state.loading = loading;
    if (els.resultsPanel) els.resultsPanel.classList.toggle("is-loading", loading);
    if (els.analyzeBtn) {
      els.analyzeBtn.disabled = loading;
      els.analyzeBtn.textContent = loading ? "Analyzing…" : "Analyze";
    }
  }

  function renderWaitingState(options = {}) {
    closeTooltips();
    state.plotState.hover.transfer = null;
    state.plotState.hover.drain = null;

    const badgeText = options.badge || "WAITING";
    const title = options.title || "Awaiting analysis";
    const message = options.message || "Enter parameters and click Analyze.";

    if (els.statusBadge) {
      els.statusBadge.className = "status-badge neutral";
      els.statusBadge.textContent = badgeText;
    }
    if (els.statusBanner) els.statusBanner.className = "status-banner neutral";
    if (els.statusIcon) els.statusIcon.textContent = options.icon || "•";
    if (els.resultTitle) els.resultTitle.textContent = title;
    if (els.statusMessage) els.statusMessage.textContent = message;

    ["metricIdq", "metricVgsq", "metricVdsq", "metricVg", "metricVs", "metricVd"].forEach((key) => {
      if (els[key]) els[key].textContent = "—";
    });
    if (els.metricVdsqSub) {
      els.metricVdsqSub.textContent = "Drain-to-source voltage";
      els.metricVdsqSub.classList.remove("warn-text");
    }

    if (els.resultMeta) {
      els.resultMeta.innerHTML =
        `<span class="meta-chip"><b>Device</b> ${escapeHtml(DEVICE_LONG[state.device])}</span>` +
        `<span class="meta-chip"><b>Bias</b> ${escapeHtml(BIAS_LABEL[state.bias])}</span>` +
        `<span class="meta-chip"><b>Status</b> ${escapeHtml(options.statusText || "Waiting for input")}</span>`;
    }

    if (els.derivationCaseChip) {
      els.derivationCaseChip.textContent = `${DEVICE_SHORT[state.device]} · ${BIAS_LABEL[state.bias]}`;
    }
    if (els.equationSteps) {
      els.equationSteps.innerHTML =
        `<li class="placeholder">${escapeHtml(
          options.stepText || "Enter parameters and click Analyze to see the step-by-step derivation."
        )}</li>`;
    }
    if (els.quadraticBox) {
      els.quadraticBox.innerHTML =
        `<div class="quad-note">${escapeHtml(
          options.quadText ||
            "Enter parameters and click Analyze to see the quadratic coefficients and candidate roots."
        )}</div>`;
    }

    updatePlotLegend();
    drawAllPlots(null);
  }

  function clearInputs() {
    closeMenus();
    state.seq += 1;
    setLoading(false);
    state.result = null;
    clearInvalidFields();
    if (els.fieldGrid) {
      els.fieldGrid.querySelectorAll("input[data-key]").forEach((input) => {
        input.value = "";
      });
    }
    renderSchematic();
    renderWaitingState();
  }

  /* ───────────────────────── Explicit Analyze action ───────────────────────── */

  async function analyze() {
    if (state.loading) return;
    closeMenus();

    const check = validateInputs();
    if (!check.ok) {
      state.seq += 1;
      state.result = null;
      markInvalidFields(check.errors);
      const errorMessages = check.errors.map((entry) => entry.message);
      const message =
        "Please correct the highlighted inputs and click Analyze again. " + errorMessages.join(" ");
      const errorResult = makeClientError(message, errorMessages, check.params, "validation");
      state.result = errorResult;
      renderResult(errorResult);
      return;
    }

    clearInvalidFields();
    const seq = ++state.seq;
    state.result = null;
    setLoading(true);
    renderWaitingState({
      badge: "ANALYZING",
      icon: "…",
      title: "Analyzing…",
      message: "Solving the DC operating point with the Flask backend.",
      statusText: "Solving…",
      stepText: "Solving the DC operating point…",
      quadText: "Waiting for the solver response…",
    });

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          device_type: state.device,
          topology: state.bias,
          params: check.params,
        }),
      });

      let data;
      try {
        data = await response.json();
      } catch (parseError) {
        throw new Error(`The backend returned a non-JSON response (HTTP ${response.status}).`);
      }

      if (seq !== state.seq) return;

      setBackendStatus("online", "Flask solver online");
      state.result = data;
      renderResult(data);
    } catch (error) {
      if (seq !== state.seq) return;
      setBackendStatus("offline", "Backend unreachable");
      const message =
        "Could not complete the real backend calculation. Check that the Flask server is running and reachable. " +
        (error && error.message ? `(${error.message})` : "");
      const errorResult = makeClientError(message, [message], check.params, "network");
      state.result = errorResult;
      renderResult(errorResult);
    } finally {
      if (seq === state.seq) setLoading(false);
    }
  }

  /* ───────────────────────── Results, derivation & legend ───────────────────────── */

  function renderResult(result) {
    const info = getStatusInfo(result && result.status);
    let title = info.title;
    if (result && result.status === "ERROR" && result._clientKind === "validation") {
      title = "Check your inputs";
    }

    if (els.statusBadge) {
      els.statusBadge.className = `status-badge ${info.tone}`;
      els.statusBadge.textContent = info.badge;
      els.statusBadge.title = result && result.status ? String(result.status) : "";
    }
    if (els.statusBanner) els.statusBanner.className = `status-banner ${info.tone}`;
    if (els.statusIcon) els.statusIcon.textContent = info.icon;
    if (els.resultTitle) els.resultTitle.textContent = title;

    if (els.statusMessage) {
      const baseMessage = result && result.message ? cleanText(result.message) : "";
      const warnings = result && Array.isArray(result.warnings) ? result.warnings.map(cleanText) : [];
      const parts = [];
      if (baseMessage) parts.push(baseMessage);
      warnings.forEach((warning) => {
        if (warning && !parts.includes(warning)) parts.push(warning);
      });
      if (!parts.length && result && Array.isArray(result.errors)) {
        result.errors.forEach((error) => {
          const text = cleanText(error);
          if (text && !parts.includes(text)) parts.push(text);
        });
      }
      if (!parts.length) {
        parts.push(
          info.tone === "valid"
            ? "Operating point solved in the saturation region."
            : "No additional engineering details were returned."
        );
      }
      els.statusMessage.textContent = parts.join(" ");
    }

    const q = (result && result.q_point) || {};
    if (els.metricIdq) els.metricIdq.textContent = formatMetric(q.idq_ma);
    if (els.metricVgsq) els.metricVgsq.textContent = formatMetric(q.vgsq_v);
    if (els.metricVdsq) els.metricVdsq.textContent = formatMetric(q.vdsq_v);
    if (els.metricVg) els.metricVg.textContent = formatMetric(q.vg_v);
    if (els.metricVs) els.metricVs.textContent = formatMetric(q.vs_v);
    if (els.metricVd) els.metricVd.textContent = formatMetric(q.vd_v);

    if (els.metricVdsqSub) {
      let sub = "Drain-to-source voltage";
      let warnSub = false;
      if (result && result.status === "CUTOFF") {
        sub = "Cutoff region — IDQ = 0 mA; the channel is off";
        warnSub = true;
      } else if (
        q.vdsq_v !== null &&
        q.vdsq_v !== undefined &&
        q.vds_sat_v !== null &&
        q.vds_sat_v !== undefined
      ) {
        const isSat = q.saturated === true;
        sub =
          `VDS(sat) = ${formatMetric(q.vds_sat_v)} V · ` +
          (isSat ? "VDSQ ≥ VDS(sat) ✓ saturation" : "VDSQ < VDS(sat) — not saturated");
        warnSub = q.saturated === false;
      }
      els.metricVdsqSub.textContent = sub;
      els.metricVdsqSub.classList.toggle("warn-text", warnSub);
    }

    renderResultMeta(result);
    renderDerivation(result);
    updatePlotLegend(result);
    renderSchematic(result);
    drawAllPlots(result);
  }

  function renderResultMeta(result) {
    if (!els.resultMeta) return;
    const q = (result && result.q_point) || {};
    const device = state.device;
    const bias = state.bias;
    const chips = [];

    chips.push(`<span class="meta-chip"><b>Device</b> ${escapeHtml(DEVICE_LONG[device])}</span>`);
    chips.push(`<span class="meta-chip"><b>Bias</b> ${escapeHtml(BIAS_LABEL[bias])}</span>`);

    if (result && result.status === "CUTOFF") {
      chips.push(
        `<span class="meta-chip warn"><b>Operating region</b> Cutoff — IDQ = 0 mA, channel off</span>`
      );
    } else if (
      q.vdsq_v !== null &&
      q.vdsq_v !== undefined &&
      q.vds_sat_v !== null &&
      q.vds_sat_v !== undefined
    ) {
      const ok = q.saturated === true;
      chips.push(
        `<span class="meta-chip ${ok ? "good" : "warn"}"><b>Saturation check</b> ` +
          `${ok ? "VDSQ ≥ VDS(sat)" : "VDSQ &lt; VDS(sat)"} ` +
          `(${escapeHtml(formatMetric(q.vdsq_v))} V vs ${escapeHtml(formatMetric(q.vds_sat_v))} V)</span>`
      );
    }

    const selectedRoot = result && result.quadratic ? result.quadratic.selected_root_id_ma : null;
    if (isFiniteNumber(selectedRoot)) {
      chips.push(
        `<span class="meta-chip"><b>Selected root</b> ID = ${escapeHtml(formatMetric(selectedRoot))} mA</span>`
      );
    }

    if (result && result.status !== "ERROR" && Array.isArray(result.equation_steps) && result.equation_steps.length) {
      chips.push(
        `<span class="meta-chip"><b>Method</b> ${
          device === "E_MOSFET" ? "Square-law" : "Shockley"
        } + DC bias constraint</span>`
      );
    }

    els.resultMeta.innerHTML = chips.join("");
  }

  function renderDerivation(result) {
    if (els.equationSteps) {
      els.equationSteps.innerHTML = "";
      const steps = result && Array.isArray(result.equation_steps) ? result.equation_steps : [];
      if (!steps.length) {
        const placeholder = document.createElement("li");
        placeholder.className = "placeholder";
        if (result && result.status === "ERROR") {
          placeholder.textContent =
            result._clientKind === "validation"
              ? "No derivation yet — correct the highlighted inputs and click Analyze again."
              : "No derivation is available until the input or model errors are resolved, then click Analyze again.";
        } else {
          placeholder.textContent = "No derivation steps were returned for this operating point.";
        }
        els.equationSteps.appendChild(placeholder);
      } else {
        steps.forEach((step) => {
          const li = document.createElement("li");
          li.textContent = cleanText(step);
          els.equationSteps.appendChild(li);
        });
      }
    }

    if (!els.quadraticBox) return;
    const quad = (result && result.quadratic) || {};
    const roots = Array.isArray(quad.candidate_roots) ? quad.candidate_roots : [];
    let html = "";

    if (
      quad.applicable &&
      quad.a !== null &&
      quad.a !== undefined &&
      quad.b !== null &&
      quad.b !== undefined &&
      quad.c !== null &&
      quad.c !== undefined
    ) {
      const a = formatCoef(quad.a);
      const b = formatCoef(quad.b);
      const c = formatCoef(quad.c);
      const disc = formatCoef(quad.discriminant);
      html +=
        `<div class="quad-eq">` +
        `<div class="quad-expression">(${escapeHtml(a)})·ID² + (${escapeHtml(b)})·ID + (${escapeHtml(c)}) = 0</div>` +
        `<div class="quad-coeffs">` +
        `<span class="quad-coeff"><span>a</span>${escapeHtml(a)}</span>` +
        `<span class="quad-coeff"><span>b</span>${escapeHtml(b)}</span>` +
        `<span class="quad-coeff"><span>c</span>${escapeHtml(c)}</span>` +
        `<span class="quad-coeff"><span>Δ = b² − 4ac</span>${escapeHtml(disc)}</span>` +
        `</div></div>`;
    } else if (roots.length) {
      html +=
        `<div class="quad-note"><strong>Direct solution:</strong> no quadratic equation is needed for this bias arrangement. ` +
        `The solver evaluates the transfer equation directly and still reports the candidate operating point below.</div>`;
    } else {
      html +=
        `<div class="quad-note">${
          result && result.status === "ERROR"
            ? "The quadratic was not formed because one or more inputs are invalid or the model does not apply. Correct the inputs above and click Analyze again."
            : "No quadratic equation was formed for this operating point — for example, the device is in cutoff or the transfer model does not apply."
        }</div>`;
    }

    if (roots.length) {
      const selectedId = quad.selected_root_id_ma;
      const rootHtml = roots
        .map((root) => {
          const accepted = Boolean(root.accepted);
          const isSelected =
            accepted &&
            selectedId !== null &&
            selectedId !== undefined &&
            Math.abs(Number(root.id_ma) - Number(selectedId)) <= 1e-6;
          const title = `ID = ${formatMetric(root.id_ma)} mA · VGS = ${formatMetric(root.vgs_v)} V`;
          const reason = cleanText(
            root.reason ||
              (accepted
                ? "Accepted: the root satisfies the physical operating region of the device."
                : "Rejected: the root lies outside the physical operating region of the device.")
          );
          const badge = accepted ? (isSelected ? "Selected root" : "Accepted") : "Rejected";
          return (
            `<div class="root-card ${accepted ? "accepted" : "rejected"}">` +
            `<div class="root-head">` +
            `<span class="root-title">${escapeHtml(title)}</span>` +
            `<span class="root-badge">${escapeHtml(badge)}</span>` +
            `</div>` +
            `<div class="root-reason">${escapeHtml(reason)}</div>` +
            `</div>`
          );
        })
        .join("");
      html += `<div class="quadratic-box" aria-label="Candidate roots" style="display:flex;flex-direction:column;gap:9px">${rootHtml}</div>`;
    }

    if (roots.length > 1 && quad.selected_root_id_ma !== null && quad.selected_root_id_ma !== undefined) {
      html +=
        `<div class="quad-note"><strong>Why the physical root wins:</strong> only roots with ID ≥ 0 that also satisfy the device's valid gate-voltage window ` +
        `(VP ≤ VGS ≤ 0 for JFET / d-MOSFET, or VGS &gt; VT for e-MOSFET) are kept. The other mathematical root is spurious and is discarded.</div>`;
    }

    els.quadraticBox.innerHTML = html;
  }

  function updatePlotLegend(result) {
    const device = state.device;
    const bias = state.bias;
    const params = readTypedParams();

    if (els.legendTransferCurve) {
      els.legendTransferCurve.textContent =
        device === "E_MOSFET" ? "Square-law transfer curve" : "Shockley transfer curve";
    }
    if (els.legendBiasLine) {
      const rs = Number(params.rs);
      let label = "Bias line";
      if (bias === "FIXED_BIAS") {
        label =
          Number.isFinite(rs) && params.rs !== undefined && Math.abs(rs) > 1e-12
            ? "Bias line: VGS = VG − ID·RS"
            : "Fixed-bias line: VGS = VG";
      } else if (bias === "SELF_BIAS") {
        label = "Bias line: VGS = −ID·RS";
      } else if (bias === "VOLTAGE_DIVIDER") {
        label = "Bias line: VGS = VG − ID·RS";
      } else if (bias === "DRAIN_FEEDBACK") {
        label = "Bias line: VGS = VDD − ID·(RD + RS)";
      }
      els.legendBiasLine.textContent = label;
    }
  }

  /* ───────────────────────── Dynamic inline SVG schematic ───────────────────────── */

  function formatVolts(value) {
    return isFiniteNumber(value) ? `${formatCompact(value)} V` : "—";
  }

  function formatKOhm(value) {
    if (value === null || value === undefined) return "—";
    return isFiniteNumber(value) ? `${formatCompact(value)} kΩ` : "—";
  }

  function svgText(x, y, text, cls, anchor = "start") {
    return (
      `<text class="${cls}" x="${x}" y="${y}" text-anchor="${anchor}">` +
      `${escapeHtml(text)}</text>`
    );
  }

  function groundSvg(x, y) {
    return (
      `<line class="sch-gnd" x1="${x - 11}" y1="${y}" x2="${x + 11}" y2="${y}"/>` +
      `<line class="sch-gnd" x1="${x - 7}" y1="${y + 5}" x2="${x + 7}" y2="${y + 5}"/>` +
      `<line class="sch-gnd" x1="${x - 3.5}" y1="${y + 10}" x2="${x + 3.5}" y2="${y + 10}"/>`
    );
  }

  function buildDeviceSymbol(device) {
    const X = 386;
    const gateY = 195;
    let s = "";

    // Drain and source leads from the channel to the surrounding circuit.
    s += `<line class="sch-wire" x1="${X}" y1="138" x2="${X}" y2="154"/>`;
    s += `<line class="sch-wire" x1="${X}" y1="236" x2="${X}" y2="262"/>`;

    if (device === "JFET") {
      // Continuous channel with a gate arrow touching and pointing INTO it.
      s += `<line class="sch-channel-jfet" x1="${X}" y1="154" x2="${X}" y2="236"/>`;
      s += `<line class="sch-wire" x1="300" y1="${gateY}" x2="370" y2="${gateY}"/>`;
      s += `<polygon class="sch-arrow" points="${X - 1},${gateY} 370,${gateY - 6.5} 370,${gateY + 6.5}"/>`;
    } else {
      // Insulated gate: vertical gate bar separated from the channel by a gap.
      s += `<line class="sch-gatebar" x1="368" y1="166" x2="368" y2="224"/>`;
      s += `<line class="sch-wire" x1="300" y1="${gateY}" x2="368" y2="${gateY}"/>`;

      if (device === "D_MOSFET") {
        // Depletion MOSFET: continuous channel.
        s += `<line class="sch-channel" x1="${X}" y1="154" x2="${X}" y2="236"/>`;
      } else {
        // Enhancement MOSFET: broken / dashed 3-segment channel.
        s += `<line class="sch-channel" x1="${X}" y1="154" x2="${X}" y2="174"/>`;
        s += `<line class="sch-channel" x1="${X}" y1="184" x2="${X}" y2="206"/>`;
        s += `<line class="sch-channel" x1="${X}" y1="216" x2="${X}" y2="236"/>`;
      }

      // Substrate arrow pointing IN toward the middle channel segment, body tied to source.
      s += `<line class="sch-wire" x1="426" y1="196" x2="400" y2="196"/>`;
      s += `<polygon class="sch-arrow" points="${X + 1},196 400,189 400,203"/>`;
      s += `<polyline class="sch-wire" points="426,196 426,262 ${X},262"/>`;
      s += `<text class="sch-note" x="432" y="191">B</text>`;
    }

    return s;
  }

  function buildGateBias(topology, params) {
    const gateY = 195;
    let s = "";

    if (topology === "FIXED_BIAS") {
      // VG battery between the gate node and ground.
      s += `<line class="sch-wire" x1="300" y1="${gateY}" x2="220" y2="${gateY}"/>`;
      s += `<line class="sch-wire" x1="220" y1="${gateY}" x2="220" y2="212"/>`;
      s += `<line class="sch-wire" x1="205" y1="212" x2="235" y2="212"/>`;
      s += `<line class="sch-wire" x1="213" y1="220" x2="227" y2="220"/>`;
      s += `<line class="sch-wire" x1="205" y1="228" x2="235" y2="228"/>`;
      s += `<line class="sch-wire" x1="213" y1="236" x2="227" y2="236"/>`;
      s += `<line class="sch-wire" x1="220" y1="236" x2="220" y2="256"/>`;
      s += groundSvg(220, 256);
      s += `<text class="sch-note-accent" x="242" y="215">+</text>`;
      s += `<text class="sch-note-accent" x="242" y="238">−</text>`;
      s += svgText(220, 183, `VG = ${formatVolts(params.vg)}`, "sch-val", "middle");
    } else if (topology === "SELF_BIAS") {
      // RG from gate to ground: IG ~ 0 means no DC drop across RG, so VG = 0 V.
      s += `<line class="sch-wire" x1="300" y1="${gateY}" x2="250" y2="${gateY}"/>`;
      s += `<line class="sch-wire" x1="250" y1="${gateY}" x2="250" y2="207"/>`;
      s += `<rect class="sch-comp" x="241" y="207" width="18" height="40" rx="2"/>`;
      s += `<line class="sch-wire" x1="250" y1="247" x2="250" y2="268"/>`;
      s += groundSvg(250, 268);
      s += svgText(232, 222, "RG", "sch-ref", "end");
      s += svgText(232, 237, "IG ≈ 0", "sch-val", "end");
      s += `<text class="sch-note-accent" x="268" y="214">VG = 0 V</text>`;
    } else if (topology === "VOLTAGE_DIVIDER") {
      // R1 from VDD rail to gate node, R2 from gate node to ground.
      s += `<line class="sch-wire" x1="232" y1="58" x2="232" y2="76"/>`;
      s += `<rect class="sch-comp" x="223" y="76" width="18" height="42" rx="2"/>`;
      s += `<line class="sch-wire" x1="232" y1="118" x2="232" y2="195"/>`;
      s += `<circle class="sch-node" cx="232" cy="58" r="3.2"/>`;
      s += `<circle class="sch-node" cx="232" cy="195" r="3.2"/>`;
      s += `<line class="sch-wire" x1="232" y1="195" x2="300" y2="195"/>`;
      s += `<line class="sch-wire" x1="232" y1="195" x2="232" y2="222"/>`;
      s += `<rect class="sch-comp" x="223" y="222" width="18" height="42" rx="2"/>`;
      s += `<line class="sch-wire" x1="232" y1="264" x2="232" y2="286"/>`;
      s += groundSvg(232, 286);
      s += svgText(214, 93, "R1", "sch-ref", "end");
      s += svgText(214, 108, formatKOhm(params.r1), "sch-val", "end");
      s += svgText(214, 239, "R2", "sch-ref", "end");
      s += svgText(214, 254, formatKOhm(params.r2), "sch-val", "end");
      s += `<text class="sch-note" x="262" y="214">IG ≈ 0</text>`;
    } else if (topology === "DRAIN_FEEDBACK") {
      // Drain-to-gate feedback resistor RG (IG ~ 0 => VG = VD).
      s += `<line class="sch-wire" x1="386" y1="138" x2="360" y2="138"/>`;
      s += `<rect class="sch-comp" x="322" y="129" width="38" height="18" rx="2"/>`;
      s += `<line class="sch-wire" x1="322" y1="138" x2="300" y2="138"/>`;
      s += `<line class="sch-wire" x1="300" y1="138" x2="300" y2="195"/>`;
      const rgValue = isFiniteNumber(params.rg) ? formatKOhm(params.rg) : "ideal";
      s += svgText(320, 123, "RG", "sch-ref", "end");
      s += svgText(326, 123, rgValue, "sch-val", "start");
      s += svgText(356, 214, "IG ≈ 0 ⇒ VG = VD", "sch-note", "end");
    }

    // Source resistor RS to ground (always shown; value appears after entry).
    s += `<line class="sch-wire" x1="386" y1="262" x2="386" y2="278"/>`;
    s += `<rect class="sch-comp" x="377" y="278" width="18" height="40" rx="2"/>`;
    s += `<line class="sch-wire" x1="386" y1="318" x2="386" y2="338"/>`;
    s += groundSvg(386, 338);
    s += svgText(368, 296, "RS", "sch-ref", "end");
    s += svgText(368, 311, formatKOhm(params.rs), "sch-val", "end");

    return s;
  }

  function renderSchematic() {
    if (!els.schematicWrap) return;
    const device = state.device;
    const topology = state.bias;
    const params = readTypedParams();

    let svg = "";
    // Top VDD rail.
    svg += `<circle class="sch-terminal" cx="192" cy="58" r="3.5"/>`;
    svg += `<line class="sch-wire" x1="192" y1="58" x2="386" y2="58"/>`;
    svg += `<circle class="sch-node" cx="386" cy="58" r="3.2"/>`;
    svg += svgText(192, 30, "VDD", "sch-ref", "middle");
    svg += svgText(192, 44, formatVolts(params.vdd), "sch-val", "middle");

    // Heading at top right.
    svg += svgText(546, 30, DEVICE_LONG[device], "sch-device-label", "end");
    svg += svgText(546, 45, BIAS_LABEL[topology], "sch-kicker", "end");

    // Drain resistor RD.
    svg += `<line class="sch-wire" x1="386" y1="58" x2="386" y2="76"/>`;
    svg += `<rect class="sch-comp" x="377" y="76" width="18" height="42" rx="2"/>`;
    svg += `<line class="sch-wire" x1="386" y1="118" x2="386" y2="138"/>`;
    svg += `<circle class="sch-node" cx="386" cy="138" r="3.2"/>`;
    svg += svgText(406, 92, "RD", "sch-ref", "start");
    svg += svgText(406, 107, formatKOhm(params.rd), "sch-val", "start");

    // Gate bias network (includes RS and ground).
    svg += buildGateBias(topology, params);

    // Device symbol and leads.
    svg += buildDeviceSymbol(device);

    // Terminal labels and node dots.
    svg += `<circle class="sch-node" cx="386" cy="262" r="3.2"/>`;
    svg += svgText(400, 147, "D", "sch-note", "start");
    svg += svgText(400, 274, "S", "sch-note", "start");
    svg += svgText(307, 187, "G", "sch-note", "start");

    // Bottom engineering note matching the equations used by the solver.
    svg += svgText(22, 382, BIAS_INFO[topology].schematicNote, "sch-note", "start");

    els.schematicWrap.innerHTML =
      `<svg viewBox="0 0 560 400" xmlns="http://www.w3.org/2000/svg" role="img" ` +
      `aria-label="${escapeHtml(
        `${DEVICE_LONG[device]} ${BIAS_LABEL[topology]} circuit schematic`
      )}" focusable="false">${svg}</svg>`;
  }

  /* ───────────────────────── Offline HTML5 Canvas plots ───────────────────────── */

  const FONT_SANS = '"Segoe UI", "Inter", system-ui, sans-serif';
  const FONT_MONO = '"Cascadia Code", "JetBrains Mono", Consolas, monospace';

  const PLOT_COLORS = {
    background: "#0d0d0f",
    grid: "#27272a",
    axis: "#3f3f46",
    tick: "#a1a1aa",
    axisTitle: "#f4f4f5",
    curve: "#facc15",
    curveHi: "#fde047",
    bias: "#f4f4f5",
    load: "#38bdf8",
    loadHi: "#7dd3fc",
    q: "#facc15",
    qRing: "#f4f4f5",
    qStroke: "#09090b",
    crosshair: "rgba(244, 244, 245, 0.28)",
  };

  function isNumeric(value) {
    return value !== null && value !== undefined && value !== "" && Number.isFinite(Number(value));
  }

  function roundedRectPath(ctx, x, y, w, h, r) {
    const rr = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function prepareCanvas(canvas) {
    const box = canvas.getBoundingClientRect();
    const width = Math.max(1, Math.round(box.width));
    const height = Math.max(1, Math.round(box.height));
    const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2.5));
    const pixelWidth = Math.max(1, Math.round(width * dpr));
    const pixelHeight = Math.max(1, Math.round(height * dpr));
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    return { ctx, width, height, dpr };
  }

  function niceStep(span, targetTicks) {
    if (!Number.isFinite(span) || span <= 0) return 1;
    const raw = span / Math.max(2, targetTicks);
    const magnitude = Math.pow(10, Math.floor(Math.log10(raw)));
    const normalized = raw / magnitude;
    let nice;
    if (normalized <= 1) nice = 1;
    else if (normalized <= 2) nice = 2;
    else if (normalized <= 2.5) nice = 2.5;
    else if (normalized <= 5) nice = 5;
    else nice = 10;
    return nice * magnitude;
  }

  function buildScale(minValue, maxValue, targetTicks = 6) {
    let min = Number.isFinite(minValue) ? minValue : 0;
    let max = Number.isFinite(maxValue) ? maxValue : 1;
    if (max < min) {
      const tmp = min;
      min = max;
      max = tmp;
    }
    if (max - min < 1e-9) {
      const pad = Math.max(Math.abs(max) * 0.2, 1);
      min -= pad;
      max += pad;
    }
    const step = niceStep(max - min, targetTicks);
    // Small inward tolerances keep exact domain endpoints on the boundary
    // without dropping/adding an extra tick because of binary floating point.
    const niceMin = Number((Math.floor((min + step * 1e-9) / step) * step).toFixed(10));
    const niceMax = Number((Math.ceil((max - step * 1e-9) / step) * step).toFixed(10));
    const ticks = [];
    const count = Math.max(1, Math.round((niceMax - niceMin) / step));
    for (let i = 0; i <= count; i += 1) {
      let value = niceMin + i * step;
      if (Math.abs(value) < step * 1e-9) value = 0;
      ticks.push(Number(value.toFixed(10)));
    }
    return { min: niceMin, max: niceMax, step, ticks };
  }

  function tickLabel(value, step) {
    const span = Math.abs(step);
    if (!span) return String(value);
    let decimals = Math.max(0, -Math.floor(Math.log10(span) + 1e-12));
    const scaled = span / Math.pow(10, -decimals);
    if (Math.abs(scaled - Math.round(scaled)) > 1e-8) decimals += 1;
    decimals = Math.min(decimals, 4);
    let text = Number(value).toFixed(decimals);
    if (/^-0(\.0+)?$/.test(text)) text = text.slice(1);
    return text;
  }

  function computePlotRect(width, height) {
    const margins = { left: 68, right: 22, top: 22, bottom: 52 };
    return {
      x: margins.left,
      y: margins.top,
      w: Math.max(10, width - margins.left - margins.right),
      h: Math.max(10, height - margins.top - margins.bottom),
    };
  }

  function drawPlotFrame(ctx, rect, width, height, xScale, yScale, xToPx, yToPx, xLabel, yLabel) {
    // Subtle plotting-area gradient on dark charcoal.
    const gradient = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
    gradient.addColorStop(0, "rgba(24, 24, 27, 0.78)");
    gradient.addColorStop(1, "rgba(13, 13, 15, 0.94)");
    ctx.fillStyle = gradient;
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

    // Grid lines and ticks.
    ctx.save();
    ctx.lineWidth = 1;
    ctx.font = `500 11px ${FONT_SANS}`;

    xScale.ticks.forEach((tick) => {
      const px = Math.round(xToPx(tick)) + 0.5;
      if (px < rect.x - 1 || px > rect.x + rect.w + 1) return;
      ctx.strokeStyle = PLOT_COLORS.grid;
      ctx.beginPath();
      ctx.moveTo(px, rect.y);
      ctx.lineTo(px, rect.y + rect.h);
      ctx.stroke();

      ctx.strokeStyle = PLOT_COLORS.axis;
      ctx.beginPath();
      ctx.moveTo(px, rect.y + rect.h);
      ctx.lineTo(px, rect.y + rect.h + 5);
      ctx.stroke();

      ctx.fillStyle = PLOT_COLORS.tick;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(tickLabel(tick, xScale.step), px, rect.y + rect.h + 9);
    });

    yScale.ticks.forEach((tick) => {
      const py = Math.round(yToPx(tick)) + 0.5;
      if (py < rect.y - 1 || py > rect.y + rect.h + 1) return;
      ctx.strokeStyle = PLOT_COLORS.grid;
      ctx.beginPath();
      ctx.moveTo(rect.x, py);
      ctx.lineTo(rect.x + rect.w, py);
      ctx.stroke();

      ctx.strokeStyle = PLOT_COLORS.axis;
      ctx.beginPath();
      ctx.moveTo(rect.x - 5, py);
      ctx.lineTo(rect.x, py);
      ctx.stroke();

      ctx.fillStyle = PLOT_COLORS.tick;
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(tickLabel(tick, yScale.step), rect.x - 9, py);
    });

    ctx.strokeStyle = PLOT_COLORS.axis;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(rect.x + 0.5, rect.y + 0.5, rect.w - 1, rect.h - 1);
    ctx.restore();

    // Axis titles with units.
    ctx.save();
    ctx.fillStyle = PLOT_COLORS.axisTitle;
    ctx.font = `600 12px ${FONT_SANS}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(xLabel, rect.x + rect.w / 2, height - 12);

    ctx.translate(17, rect.y + rect.h / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(yLabel, 0, 0);
    ctx.restore();
  }

  function strokeSeries(ctx, rect, xs, ys, xToPx, yToPx, color, width, dash) {
    if (!Array.isArray(xs) || !Array.isArray(ys) || xs.length < 2 || ys.length < 2) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(rect.x, rect.y, rect.w, rect.h);
    ctx.clip();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.setLineDash(Array.isArray(dash) ? dash : []);
    ctx.beginPath();
    let started = false;
    const count = Math.min(xs.length, ys.length);
    for (let i = 0; i < count; i += 1) {
      if (!isNumeric(xs[i]) || !isNumeric(ys[i])) continue;
      const px = xToPx(Number(xs[i]));
      const py = yToPx(Number(ys[i]));
      if (!started) {
        ctx.moveTo(px, py);
        started = true;
      } else {
        ctx.lineTo(px, py);
      }
    }
    if (started) ctx.stroke();
    ctx.restore();
  }

  function valueAtX(xs, ys, x) {
    if (!Array.isArray(xs) || !Array.isArray(ys) || xs.length < 2 || ys.length < 2) return null;
    let minX = Infinity;
    let maxX = -Infinity;
    const count = Math.min(xs.length, ys.length);
    for (let i = 0; i < count; i += 1) {
      if (!isNumeric(xs[i]) || !isNumeric(ys[i])) continue;
      const xv = Number(xs[i]);
      if (xv < minX) minX = xv;
      if (xv > maxX) maxX = xv;
    }
    if (!Number.isFinite(minX) || x < minX - 1e-9 || x > maxX + 1e-9) return null;
    for (let i = 0; i < count - 1; i += 1) {
      if (!isNumeric(xs[i]) || !isNumeric(xs[i + 1]) || !isNumeric(ys[i]) || !isNumeric(ys[i + 1])) {
        continue;
      }
      const x0 = Number(xs[i]);
      const x1 = Number(xs[i + 1]);
      const y0 = Number(ys[i]);
      const y1 = Number(ys[i + 1]);
      if (x < Math.min(x0, x1) - 1e-9 || x > Math.max(x0, x1) + 1e-9) continue;
      if (Math.abs(x1 - x0) < 1e-12) return { x: x0, y: Math.max(y0, y1) };
      const t = (x - x0) / (x1 - x0);
      return { x, y: y0 + t * (y1 - y0) };
    }
    return null;
  }

  function drawQMarkerAndAnnotation(ctx, rect, qPx, qPy, lines) {
    const title = "Q-point";
    ctx.save();

    // Connector from Q marker to its annotation card.
    ctx.font = `700 11.5px ${FONT_SANS}`;
    let widest = ctx.measureText(title).width;
    ctx.font = `500 11px ${FONT_MONO}`;
    lines.forEach((line) => {
      widest = Math.max(widest, ctx.measureText(line).width);
    });
    const boxW = Math.max(138, Math.ceil(widest) + 30);
    const lineH = 15;
    const boxH = 27 + lines.length * lineH + 4;

    let bx = qPx + 16;
    let by = qPy - boxH - 12;
    if (bx + boxW > rect.x + rect.w - 6) bx = qPx - boxW - 16;
    if (by < rect.y + 6) by = qPy + 16;
    bx = Math.max(rect.x + 6, Math.min(bx, rect.x + rect.w - boxW - 6));
    by = Math.max(rect.y + 6, Math.min(by, rect.y + rect.h - boxH - 6));

    const nearX = Math.max(bx, Math.min(qPx, bx + boxW));
    const nearY = Math.max(by, Math.min(qPy, by + boxH));
    ctx.strokeStyle = "rgba(250, 204, 21, 0.6)";
    ctx.lineWidth = 1.2;
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(qPx, qPy);
    ctx.lineTo(nearX, nearY);
    ctx.stroke();

    roundedRectPath(ctx, bx, by, boxW, boxH, 8);
    ctx.fillStyle = "rgba(9, 9, 11, 0.96)";
    ctx.fill();
    ctx.strokeStyle = "rgba(250, 204, 21, 0.45)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = PLOT_COLORS.q;
    roundedRectPath(ctx, bx + 9, by + 8, 3, boxH - 16, 1.5);
    ctx.fill();

    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.font = `700 11.5px ${FONT_SANS}`;
    ctx.fillStyle = "#f4f4f5";
    ctx.fillText(title, bx + 19, by + 17);
    ctx.font = `500 11px ${FONT_MONO}`;
    ctx.fillStyle = "#d4d4d8";
    lines.forEach((line, index) => {
      ctx.fillText(line, bx + 19, by + 34 + index * lineH);
    });

    // Q-point glow, high-contrast ring, and yellow dot drawn last.
    ctx.beginPath();
    ctx.arc(qPx, qPy, 13, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(250, 204, 21, 0.18)";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(qPx, qPy, 9.4, 0, Math.PI * 2);
    ctx.strokeStyle = PLOT_COLORS.qRing;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(qPx, qPy, 5.8, 0, Math.PI * 2);
    ctx.fillStyle = PLOT_COLORS.q;
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = PLOT_COLORS.qStroke;
    ctx.stroke();
    ctx.restore();
  }

  function drawHoverOverlay(ctx, meta, hover, kind) {
    if (!hover) return;
    const rect = meta.rect;
    if (hover.px < rect.x || hover.px > rect.x + rect.w || hover.py < rect.y || hover.py > rect.y + rect.h) {
      return;
    }
    ctx.save();
    ctx.strokeStyle = PLOT_COLORS.crosshair;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(Math.round(hover.px) + 0.5, rect.y);
    ctx.lineTo(Math.round(hover.px) + 0.5, rect.y + rect.h);
    ctx.moveTo(rect.x, Math.round(hover.py) + 0.5);
    ctx.lineTo(rect.x + rect.w, Math.round(hover.py) + 0.5);
    ctx.stroke();
    ctx.setLineDash([]);

    const dataX = meta.invX(hover.px);
    const series =
      kind === "transfer"
        ? valueAtX(meta.data.transfer.x, meta.data.transfer.y, dataX)
        : valueAtX(meta.data.load.x, meta.data.load.y, dataX);
    if (series) {
      const cx = meta.xToPx(series.x);
      const cy = meta.yToPx(series.y);
      if (cy >= rect.y - 2 && cy <= rect.y + rect.h + 2) {
        ctx.beginPath();
        ctx.arc(cx, cy, 4.6, 0, Math.PI * 2);
        ctx.fillStyle = kind === "transfer" ? PLOT_COLORS.curveHi : PLOT_COLORS.loadHi;
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = "#09090b";
        ctx.stroke();
      }
    }

    ctx.beginPath();
    ctx.arc(hover.px, hover.py, 2.6, 0, Math.PI * 2);
    ctx.fillStyle = "#f4f4f5";
    ctx.fill();
    ctx.restore();
  }

  function drawWrappedCenteredText(ctx, text, cx, startY, maxWidth, lineHeight) {
    const words = String(text).split(/\s+/);
    let line = "";
    let y = startY;
    words.forEach((word) => {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, cx, y);
        line = word;
        y += lineHeight;
      } else {
        line = test;
      }
    });
    if (line) ctx.fillText(line, cx, y);
  }

  function drawEmptyState(ctx, width, height, title, subtext) {
    ctx.save();
    ctx.fillStyle = PLOT_COLORS.background;
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = "rgba(244, 244, 245, 0.16)";
    ctx.lineWidth = 1;
    ctx.setLineDash([6, 5]);
    roundedRectPath(ctx, 18.5, 18.5, width - 37, height - 37, 12);
    ctx.stroke();
    ctx.setLineDash([]);

    // Small yellow engineering accent above the waiting message.
    ctx.fillStyle = PLOT_COLORS.curve;
    roundedRectPath(ctx, width / 2 - 18, height / 2 - 50, 36, 3, 1.5);
    ctx.fill();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#f4f4f5";
    ctx.font = `650 13px ${FONT_SANS}`;
    ctx.fillText(title, width / 2, height / 2 - 24);
    ctx.fillStyle = "#a1a1aa";
    ctx.font = `500 11.5px ${FONT_SANS}`;
    drawWrappedCenteredText(ctx, subtext, width / 2, height / 2 + 2, Math.max(120, width - 96), 17);
    ctx.restore();
  }

  function pushFinite(target, values) {
    if (!Array.isArray(values)) return;
    values.forEach((value) => {
      if (isNumeric(value)) target.push(Number(value));
    });
  }

  function waitingEmptyState(ctx, width, height, kind, result) {
    if (!result) {
      drawEmptyState(
        ctx,
        width,
        height,
        "Enter parameters and click Analyze",
        kind === "transfer"
          ? "The transfer characteristic and bias line will appear here after analysis."
          : "The DC drain load line will appear here after analysis."
      );
      return;
    }
    drawEmptyState(
      ctx,
      width,
      height,
      result.status === "ERROR" ? "No plot — check your inputs" : "No plot data for this operating point",
      result.status === "ERROR"
        ? "Correct the highlighted inputs and click Analyze again; the Flask solver will then return plot data."
        : "The solver returned no curve or load-line data for this operating point."
    );
  }

  function drawTransferPlot(canvas, result, hover) {
    if (!canvas) return null;
    const { ctx, width, height } = prepareCanvas(canvas);
    const plots = (result && result.plots) || {};
    const tc = plots.transfer_curve || {};
    const bl = plots.bias_line || {};
    const qObj = plots.q_point || {};
    const tcX = Array.isArray(tc.vgs_v) ? tc.vgs_v : [];
    const tcY = Array.isArray(tc.id_ma) ? tc.id_ma : [];
    const blX = Array.isArray(bl.vgs_v) ? bl.vgs_v : [];
    const blY = Array.isArray(bl.id_ma) ? bl.id_ma : [];
    const hasTc = tcX.length >= 2 && tcY.length >= 2;
    const hasBl = blX.length >= 2 && blY.length >= 2;
    const hasQ = isNumeric(qObj.vgs_v) && isNumeric(qObj.id_ma);

    if (!hasTc && !hasBl && !hasQ) {
      waitingEmptyState(ctx, width, height, "transfer", result);
      state.plotState.transfer = {
        kind: "transfer",
        ready: false,
        empty: true,
        canvas,
        wrap: els.transferWrap,
        tooltip: els.transferTooltip,
        result: result || null,
      };
      return null;
    }

    const xs = [0];
    const ys = [0];
    pushFinite(xs, tcX);
    pushFinite(ys, tcY);
    pushFinite(xs, blX);
    pushFinite(ys, blY);
    if (hasQ) {
      xs.push(Number(qObj.vgs_v));
      ys.push(Number(qObj.id_ma));
    }

    const xMinRaw = Math.min(...xs);
    const xMaxRaw = Math.max(...xs);
    const yMaxRaw = Math.max(0.001, ...ys);
    // Keep the Q-point and DC bias line readable when a transfer curve spans a
    // very large current range; Canvas clipping still preserves the true curve.
    const biasCurrents = blY.filter(isNumeric).map(Number);
    const relevantCurrent = Math.max(
      hasQ ? Number(qObj.id_ma) : 0,
      biasCurrents.length ? Math.max(...biasCurrents) : 0
    );
    let displayMax = yMaxRaw;
    if (relevantCurrent > 0 && yMaxRaw > relevantCurrent * 5) {
      displayMax = relevantCurrent * 2;
    }
    const xScale = buildScale(xMinRaw, xMaxRaw, 7);
    const yScale = buildScale(0, displayMax * 1.10 + 0.02, 5);
    const rect = computePlotRect(width, height);
    const xToPx = (value) => rect.x + ((value - xScale.min) / (xScale.max - xScale.min)) * rect.w;
    const yToPx = (value) => rect.y + rect.h - ((value - yScale.min) / (yScale.max - yScale.min)) * rect.h;
    const invX = (px) => xScale.min + ((px - rect.x) / rect.w) * (xScale.max - xScale.min);
    const invY = (py) => yScale.min + ((rect.y + rect.h - py) / rect.h) * (yScale.max - yScale.min);

    ctx.fillStyle = PLOT_COLORS.background;
    ctx.fillRect(0, 0, width, height);
    drawPlotFrame(ctx, rect, width, height, xScale, yScale, xToPx, yToPx, "VGS (V)", "ID (mA)");

    if (hasTc) strokeSeries(ctx, rect, tcX, tcY, xToPx, yToPx, PLOT_COLORS.curve, 2.6, null);
    if (hasBl) strokeSeries(ctx, rect, blX, blY, xToPx, yToPx, PLOT_COLORS.bias, 2.3, [7, 5]);

    const meta = {
      kind: "transfer",
      ready: true,
      empty: false,
      canvas,
      wrap: els.transferWrap,
      tooltip: els.transferTooltip,
      result: result || null,
      rect,
      width,
      height,
      xScale,
      yScale,
      xToPx,
      yToPx,
      invX,
      invY,
      data: {
        transfer: { x: tcX, y: tcY },
        bias: { x: blX, y: blY },
        q: hasQ ? { x: Number(qObj.vgs_v), y: Number(qObj.id_ma) } : null,
      },
    };

    if (hasQ) {
      const qx = Number(qObj.vgs_v);
      const qy = Number(qObj.id_ma);
      drawQMarkerAndAnnotation(ctx, rect, xToPx(qx), yToPx(qy), [
        `IDQ = ${formatMetric(qy)} mA`,
        `VGSQ = ${formatMetric(qx)} V`,
      ]);
    }

    drawHoverOverlay(ctx, meta, hover, "transfer");
    state.plotState.transfer = meta;
    return meta;
  }

  function drawDrainPlot(canvas, result, hover) {
    if (!canvas) return null;
    const { ctx, width, height } = prepareCanvas(canvas);
    const plots = (result && result.plots) || {};
    const dl = plots.drain_load_line || {};
    const qObj = plots.q_point || {};
    const dlX = Array.isArray(dl.vds_v) ? dl.vds_v : [];
    const dlY = Array.isArray(dl.id_ma) ? dl.id_ma : [];
    const hasLoad = dlX.length >= 2 && dlY.length >= 2;
    const hasQ = isNumeric(qObj.vds_v) && isNumeric(qObj.id_ma);

    if (!hasLoad && !hasQ) {
      waitingEmptyState(ctx, width, height, "drain", result);
      state.plotState.drain = {
        kind: "drain",
        ready: false,
        empty: true,
        canvas,
        wrap: els.drainWrap,
        tooltip: els.drainTooltip,
        result: result || null,
      };
      return null;
    }

    const params = readTypedParams();
    const xs = [0];
    const ys = [0];
    pushFinite(xs, dlX);
    pushFinite(ys, dlY);
    if (isNumeric(params.vdd)) xs.push(Number(params.vdd));
    if (hasQ) {
      xs.push(Number(qObj.vds_v));
      ys.push(Number(qObj.id_ma));
    }

    const xMinRaw = Math.min(0, ...xs);
    const xMaxRaw = Math.max(0.001, ...xs);
    const yMaxRaw = Math.max(0.001, ...ys);
    const xScale = buildScale(xMinRaw, xMaxRaw, 6);
    const yScale = buildScale(0, yMaxRaw * 1.10 + 0.02, 5);
    const rect = computePlotRect(width, height);
    const xToPx = (value) => rect.x + ((value - xScale.min) / (xScale.max - xScale.min)) * rect.w;
    const yToPx = (value) => rect.y + rect.h - ((value - yScale.min) / (yScale.max - yScale.min)) * rect.h;
    const invX = (px) => xScale.min + ((px - rect.x) / rect.w) * (xScale.max - xScale.min);
    const invY = (py) => yScale.min + ((rect.y + rect.h - py) / rect.h) * (yScale.max - yScale.min);

    ctx.fillStyle = PLOT_COLORS.background;
    ctx.fillRect(0, 0, width, height);
    drawPlotFrame(ctx, rect, width, height, xScale, yScale, xToPx, yToPx, "VDS (V)", "ID (mA)");

    if (hasLoad) strokeSeries(ctx, rect, dlX, dlY, xToPx, yToPx, PLOT_COLORS.load, 2.6, null);

    const meta = {
      kind: "drain",
      ready: true,
      empty: false,
      canvas,
      wrap: els.drainWrap,
      tooltip: els.drainTooltip,
      result: result || null,
      rect,
      width,
      height,
      xScale,
      yScale,
      xToPx,
      yToPx,
      invX,
      invY,
      data: {
        load: { x: dlX, y: dlY },
        q: hasQ ? { x: Number(qObj.vds_v), y: Number(qObj.id_ma) } : null,
      },
    };

    if (hasQ) {
      const qx = Number(qObj.vds_v);
      const qy = Number(qObj.id_ma);
      drawQMarkerAndAnnotation(ctx, rect, xToPx(qx), yToPx(qy), [
        `IDQ = ${formatMetric(qy)} mA`,
        `VDSQ = ${formatMetric(qx)} V`,
      ]);
    }

    drawHoverOverlay(ctx, meta, hover, "drain");
    state.plotState.drain = meta;
    return meta;
  }

  function closeTooltips() {
    if (els.transferTooltip) {
      els.transferTooltip.hidden = true;
      els.transferTooltip.innerHTML = "";
    }
    if (els.drainTooltip) {
      els.drainTooltip.hidden = true;
      els.drainTooltip.innerHTML = "";
    }
  }

  function drawAllPlots(result) {
    closeTooltips();
    state.plotState.hover.transfer = null;
    state.plotState.hover.drain = null;
    if (els.transferCanvas) drawTransferPlot(els.transferCanvas, result, null);
    if (els.drainCanvas) drawDrainPlot(els.drainCanvas, result, null);
  }

  /* ───────────────────────── Plot tooltips & interactions ───────────────────────── */

  function tooltipRow(label, value, cls = "") {
    return (
      `<div class="tt-row"><span>${escapeHtml(label)}</span>` +
      `<span class="${cls}">${escapeHtml(value)}</span></div>`
    );
  }

  function populatePlotTooltip(kind, meta, hover, wrapX, wrapY) {
    if (!meta || !meta.ready || !meta.tooltip) return;
    const tooltip = meta.tooltip;
    const xVal = meta.invX(hover.px);
    const yVal = Math.max(0, meta.invY(hover.py));
    const q = meta.data.q;
    let html = `<strong>${kind === "transfer" ? "Transfer plane" : "DC drain plane"}</strong>`;

    if (kind === "transfer") {
      html += tooltipRow("VGS", `${xVal.toFixed(2)} V`);
      html += tooltipRow("Cursor ID", `${yVal.toFixed(2)} mA`);
      const curve = valueAtX(meta.data.transfer.x, meta.data.transfer.y, xVal);
      if (curve) {
        const curveName =
          state.device === "E_MOSFET" ? "Square-law ID" : "Shockley ID";
        html += tooltipRow(curveName, `${Math.max(0, curve.y).toFixed(2)} mA`, "tt-accent");
      }
      if (q) {
        html += tooltipRow("Q-point", `(${q.x.toFixed(2)} V, ${q.y.toFixed(2)} mA)`, "tt-rose");
      }
    } else {
      html += tooltipRow("VDS", `${xVal.toFixed(2)} V`);
      html += tooltipRow("Cursor ID", `${yVal.toFixed(2)} mA`);
      const load = valueAtX(meta.data.load.x, meta.data.load.y, xVal);
      if (load) {
        html += tooltipRow("Load line", `${Math.max(0, load.y).toFixed(2)} mA`, "tt-cyan");
      }
      if (q) {
        html += tooltipRow("Q-point", `(${q.x.toFixed(2)} V, ${q.y.toFixed(2)} mA)`, "tt-rose");
      }
    }

    tooltip.innerHTML = html;
    tooltip.hidden = false;

    const wrap = meta.wrap || (kind === "transfer" ? els.transferWrap : els.drainWrap);
    const wrapWidth = wrap ? wrap.clientWidth : 300;
    const wrapHeight = wrap ? wrap.clientHeight : 340;
    const tipWidth = tooltip.offsetWidth;
    const tipHeight = tooltip.offsetHeight;
    const maxLeft = Math.max(6, wrapWidth - tipWidth - 6);
    const maxTop = Math.max(6, wrapHeight - tipHeight - 6);

    let left = wrapX + 16;
    let top = wrapY - tipHeight - 10;
    if (left > maxLeft) left = wrapX - tipWidth - 16;
    if (top < 6) top = wrapY + 16;
    left = Math.max(6, Math.min(left, maxLeft));
    top = Math.max(6, Math.min(top, maxTop));

    tooltip.style.left = `${Math.round(left)}px`;
    tooltip.style.top = `${Math.round(top)}px`;
  }

  function handlePlotPointerMove(kind, event) {
    const canvas = kind === "transfer" ? els.transferCanvas : els.drainCanvas;
    const tooltip = kind === "transfer" ? els.transferTooltip : els.drainTooltip;
    const meta = state.plotState[kind];
    if (!canvas || !meta || !meta.ready) {
      if (tooltip) tooltip.hidden = true;
      return;
    }

    const canvasRect = canvas.getBoundingClientRect();
    const px = event.clientX - canvasRect.left;
    const py = event.clientY - canvasRect.top;
    if (
      px < meta.rect.x ||
      px > meta.rect.x + meta.rect.w ||
      py < meta.rect.y ||
      py > meta.rect.y + meta.rect.h
    ) {
      handlePlotPointerLeave(kind);
      return;
    }

    const wrap = meta.wrap || (kind === "transfer" ? els.transferWrap : els.drainWrap);
    const wrapRect = wrap.getBoundingClientRect();
    const wrapX = event.clientX - wrapRect.left;
    const wrapY = event.clientY - wrapRect.top;
    const hover = { px, py };
    state.plotState.hover[kind] = hover;

    if (kind === "transfer") {
      drawTransferPlot(canvas, state.result, hover);
    } else {
      drawDrainPlot(canvas, state.result, hover);
    }

    const newMeta = state.plotState[kind];
    if (newMeta && newMeta.ready) {
      populatePlotTooltip(kind, newMeta, hover, wrapX, wrapY);
    }
  }

  function handlePlotPointerLeave(kind) {
    const canvas = kind === "transfer" ? els.transferCanvas : els.drainCanvas;
    const tooltip = kind === "transfer" ? els.transferTooltip : els.drainTooltip;
    const meta = state.plotState[kind];
    if (tooltip) tooltip.hidden = true;
    state.plotState.hover[kind] = null;
    if (!canvas || !meta || !meta.ready) return;
    const result = state.result || meta.result || null;
    if (kind === "transfer") drawTransferPlot(canvas, result, null);
    else drawDrainPlot(canvas, result, null);
  }

  function bindPlotEvents() {
    if (els.transferCanvas) {
      els.transferCanvas.addEventListener("pointermove", (event) =>
        handlePlotPointerMove("transfer", event)
      );
      els.transferCanvas.addEventListener("pointerleave", () => handlePlotPointerLeave("transfer"));
      els.transferCanvas.addEventListener("pointercancel", () => handlePlotPointerLeave("transfer"));
    }
    if (els.drainCanvas) {
      els.drainCanvas.addEventListener("pointermove", (event) =>
        handlePlotPointerMove("drain", event)
      );
      els.drainCanvas.addEventListener("pointerleave", () => handlePlotPointerLeave("drain"));
      els.drainCanvas.addEventListener("pointercancel", () => handlePlotPointerLeave("drain"));
    }
  }

  /* ───────────────────────── Events & boot ───────────────────────── */

  function bindEvents() {
    if (els.biasNav) {
      els.biasNav.addEventListener("click", (event) => {
        const trigger = event.target.closest("[data-bias-trigger]");
        if (trigger) {
          event.stopPropagation();
          const bias = trigger.dataset.biasTrigger;
          state.openMenu = state.openMenu === bias ? null : bias;
          updateBiasNav();
          return;
        }
        const option = event.target.closest(".device-option[data-device]");
        if (option) {
          event.stopPropagation();
          selectCircuit(option.dataset.bias, option.dataset.device);
        }
      });
    }

    document.addEventListener("click", (event) => {
      if (!event.target.closest || !event.target.closest(".bias-menu")) {
        closeMenus();
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && state.openMenu !== null) {
        const active = els.biasNav ? els.biasNav.querySelector(`[data-bias-trigger="${state.openMenu}"]`) : null;
        closeMenus();
        if (active) active.focus();
      }
    });

    if (els.paramForm) {
      els.paramForm.addEventListener("submit", (event) => {
        event.preventDefault();
        analyze();
      });
    }

    if (els.fieldGrid) {
      els.fieldGrid.addEventListener("input", (event) => {
        const target = event.target;
        if (!target || !target.matches || !target.matches("input[data-key]")) return;
        target.classList.remove("invalid");
        target.removeAttribute("aria-invalid");
        renderSchematic();
        // Editing while a request is in flight cancels its result; editing
        // after an analysis or validation message returns the results to the
        // clean waiting state without showing live validation errors.
        if (state.loading) {
          state.seq += 1;
          setLoading(false);
          state.result = null;
          renderWaitingState();
          return;
        }
        if (state.result !== null) {
          state.result = null;
          renderWaitingState();
        }
      });
    }

    if (els.clearBtn) {
      els.clearBtn.addEventListener("click", clearInputs);
    }

    bindPlotEvents();

    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(() => {
        closeTooltips();
        state.plotState.hover.transfer = null;
        state.plotState.hover.drain = null;
        drawAllPlots(state.result);
      });
      if (els.transferWrap) observer.observe(els.transferWrap);
      if (els.drainWrap) observer.observe(els.drainWrap);
    } else {
      window.addEventListener("resize", () => {
        closeTooltips();
        state.plotState.hover.transfer = null;
        state.plotState.hover.drain = null;
        drawAllPlots(state.result);
      });
    }
  }

  async function checkBackend() {
    try {
      const response = await fetch("/api/cases", {
        method: "GET",
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      setBackendStatus("online", "Flask solver online");
    } catch (error) {
      setBackendStatus("offline", "Backend unreachable");
    }
  }

  function init() {
    buildBiasNav();
    bindEvents();
    selectCircuit("FIXED_BIAS", "JFET");
    checkBackend();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
