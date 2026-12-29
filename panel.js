// Google Maps ve TKGM için ortak panel. Yalnız sabit arayüz şablonlarını alır.
function createPlannerPanel({ t, source, tools = "", onChange, onInvalid }) {
  const fields = [
    ["sw", "stallWidthM", "stallW", 1.8, 4, 0.1, "2.5"],
    ["sd", "stallDepthM", "stallD", 3.5, 9, 0.1, "5.0"],
    ["aw", "aisleWidthM", "aisle", 2.5, 15, 0.1, "6.0"],
    ["as", "angleStepDeg", "angleStep", 1, 45, 1, "10"],
  ];
  const panel = document.createElement("section");
  panel.id = "opl-panel";
  panel.setAttribute("aria-labelledby", "opl-title");
  panel.innerHTML = `
    <div class="opl-head">
      <h1 id="opl-title" data-i18n="title"></h1>
      <button id="opl-lang" class="opl-lang" type="button"></button>
      <button id="opl-toggle" type="button" aria-controls="opl-body" aria-expanded="true"></button>
    </div>
    <div id="opl-body">
      ${source}
      <div class="opl-fields">
        ${fields.map(([id, , label, min, max, step, value]) => `
          <label><span data-i18n="${label}"></span>
            <input id="opl-${id}" type="number" min="${min}" max="${max}" step="${step}" value="${value}" required>
          </label>`).join("")}
      </div>
      <label class="opl-check"><input id="opl-btb" type="checkbox" checked><span data-i18n="btb"></span></label>
      <label class="opl-check"><input id="opl-singlelane" type="checkbox"><span data-i18n="oneway"></span></label>
      <label class="opl-check"><input id="opl-fillempty" type="checkbox"><span data-i18n="fillEmpty"></span></label>
      ${tools}
      <div class="opl-row opl-actions">
        <button id="opl-compute" type="button" data-i18n="compute" disabled></button>
        <button id="opl-clear" class="opl-danger" type="button" data-i18n="clear"></button>
      </div>
      <div class="opl-result" id="opl-result" style="display:none" aria-live="polite"></div>
      <div class="opl-status" id="opl-status" role="status"></div>
    </div>`;
  const $ = (selector) => panel.querySelector(selector);
  const body = $("#opl-body");
  const toggle = $("#opl-toggle");
  const width = $("#opl-aw");
  const oneWay = $("#opl-singlelane");
  let customWidth = width.value;

  function updateToggle() {
    toggle.setAttribute("aria-expanded", String(!body.hidden));
    toggle.title = t(body.hidden ? "expand" : "collapse");
    toggle.setAttribute("aria-label", toggle.title);
    toggle.textContent = body.hidden ? "+" : "−";
  }

  toggle.addEventListener("click", () => {
    body.hidden = !body.hidden;
    updateToggle();
  });

  function localize(lang) {
    panel.lang = lang;
    panel.querySelectorAll("[data-i18n]").forEach((el) => {
      el.textContent = t(el.dataset.i18n);
    });
    $("#opl-lang").textContent = lang === "en" ? "TR" : "EN";
    $("#opl-lang").title = lang === "en" ? "Türkçe" : "English";
    updateToggle();
  }

  panel.addEventListener("input", ({ target }) => {
    if (target === oneWay) {
      if (oneWay.checked) customWidth = width.value;
      width.value = oneWay.checked ? "3.5" : customWidth;
      width.disabled = oneWay.checked;
      width.setCustomValidity("");
    }
    target.setCustomValidity("");
    onChange();
  });

  function readOptions(reportInvalid = true) {
    const values = {};
    for (const [id, key, label, min, max] of fields) {
      const input = $("#opl-" + id);
      const value = id === "aw" && oneWay.checked ? 3.5 : input.valueAsNumber;
      if (!Number.isFinite(value) || value < min || value > max) {
        const message = t("invalidNumber", t(label), min, max);
        input.setCustomValidity(message);
        if (reportInvalid) {
          onInvalid(message);
          input.focus();
        }
        return null;
      }
      values[key] = value;
    }
    values.backToBack = $("#opl-btb").checked;
    values.fillEmpty = $("#opl-fillempty").checked;
    return values;
  }

  function localizeWarning(warning) {
    if (warning?.code === "DISCONNECTED_NETWORK_PRUNED") return t("warningDisconnected", warning.stalls, warning.aisles);
    if (warning?.code === "OUTSIDE_POLYGON_PRUNED") return t("warningOutside", warning.stalls, warning.aisles);
    return t("warningUnknown");
  }

  function renderResult(result) {
    const { totalParking, accessible, ev } = result.classification;
    const decimal = new Intl.NumberFormat(panel.lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    const angle = result.angleDeg.toLocaleString(panel.lang, { maximumFractionDigits: 2 });
    const perCar = totalParking ? decimal.format(result.areaM2 / totalParking) : "—";
    const output = $("#opl-result");
    output.innerHTML = t("result", totalParking, accessible, ev, angle,
      decimal.format(result.laneM), Math.round(result.areaM2).toLocaleString(panel.lang),
      perCar, result.ms, result.warnings.map(localizeWarning).join(" "));
    output.style.display = "block";
  }

  return { panel, $, localize, readOptions, renderResult };
}
