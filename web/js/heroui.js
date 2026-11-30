// =====================================================================
//  Controles con el aspecto de HeroUI, sin React.
//  HeroUI trae los estilos (vendor/heroui/heroui.min.css); aquí se arma su
//  HTML y se hace lo que en React hace la librería: marcar lo elegido y
//  mover la perilla. El control real es siempre un <input> o un <select>
//  del navegador, así que funcionan el teclado y los lectores de pantalla.
//
//  Cada función devuelve { el, inputs, set(...) }: "el" es lo que va en la
//  página y set() cambia el valor sin llamar a onChange.
// =====================================================================

import { h, icon } from "./ui.js";

/** Interruptor. set(encendido, bloqueado) */
export function makeSwitch({ id, onChange }) {
  const input = h("input", { type: "checkbox", id, role: "switch" });
  const el = h(
    "span",
    { class: "switch" },
    input,
    h("span", { class: "switch__control", "aria-hidden": "true" }, h("span", { class: "switch__thumb" })),
  );
  const paint = () => {
    el.dataset.selected = input.checked;
    el.dataset.disabled = input.disabled;
  };
  input.addEventListener("change", () => {
    paint();
    onChange(input.checked);
  });
  paint();
  return {
    el,
    inputs: [input],
    set(checked, disabled = false) {
      input.checked = checked;
      input.disabled = disabled;
      paint();
    },
  };
}

/** Control segmentado: una opción de varias. options: [{ value, label }, ...] */
export function makeSegmented({ name, options, label, labelledBy, onChange }) {
  const list = h("div", {
    class: "segmented tabs__list-container",
    role: "radiogroup",
    "aria-label": label,
    "aria-labelledby": labelledBy,
    style: `--n: ${options.length}`,
  });
  list.append(h("span", { class: "tabs__indicator", "aria-hidden": "true" }));

  const inputs = options.map((option, i) => {
    const input = h("input", { type: "radio", name, id: `${name}-${i}`, value: String(option.value) });
    input.addEventListener("change", () => {
      if (!input.checked) return;
      list.style.setProperty("--i", i);
      onChange(option.value);
    });
    list.append(h("label", { class: "tabs__tab" }, input, h("span", { text: option.label })));
    return input;
  });
  return {
    el: list,
    inputs,
    set(value) {
      const i = options.findIndex((option) => String(option.value) === String(value));
      if (i < 0) return;
      inputs[i].checked = true;
      list.style.setProperty("--i", i);
    },
  };
}

/** Deslizador. set(valor): fuera de los límites, la perilla se queda en el borde. */
export function makeSlider({ id, min, max, step, label, onChange }) {
  const input = h("input", { type: "range", id, min, max, step, "aria-label": label });
  const track = h(
    "div",
    { class: "slider__track" },
    h("span", { class: "slider__fill" }),
    h("span", { class: "slider__thumb", "aria-hidden": "true" }),
    input,
  );
  const el = h("div", { class: "slider", "data-orientation": "horizontal" }, track);
  const paint = (value) => {
    const clamped = Math.min(max, Math.max(min, value));
    el.style.setProperty("--pct", `${((clamped - min) / (max - min)) * 100}%`);
  };
  input.addEventListener("input", () => {
    paint(Number(input.value));
    onChange(Number(input.value));
  });
  return {
    el,
    inputs: [input],
    set(value) {
      input.value = value;
      paint(value);
    },
  };
}

/**
 * Número con botones − y +. onChange recibe el número escrito, o null si no es un número.
 * set(valor) no toca lo que la persona está escribiendo.
 */
export function makeNumber({ id, min, max, step, bigStep = step, decimals = 0, label, onChange }) {
  const input = h("input", {
    class: "number-field__input",
    type: "number",
    id,
    min,
    step,
    inputmode: decimals ? "decimal" : "numeric",
    "aria-label": label,
  });
  let current = min;
  const read = () => (input.value === "" ? null : Number(input.value));
  input.addEventListener("input", () => onChange(read()));
  // Los botones no reciben el foco del teclado: el campo ya sube y baja con las flechas.
  const button = (kind, text, sign) =>
    h("button", {
      class: `number-field__${kind}-button`,
      slot: kind,
      type: "button",
      tabindex: "-1",
      "aria-label": `${kind === "increment" ? "Subir" : "Bajar"}: ${label}`,
      text,
      // Si se escribió un número mayor que el máximo, + no lo baja.
      onclick: () => onChange(Math.min(Math.max(max, current), Math.max(min, current + sign * bigStep))),
    });
  const el = h(
    "div",
    { class: "number-field" },
    h("div", { class: "number-field__group" }, button("decrement", "−", -1), input, button("increment", "+", 1)),
  );
  return {
    el,
    inputs: [input],
    input,
    set(value) {
      current = value;
      if (document.activeElement !== input) input.value = value.toFixed(decimals);
    },
  };
}

/** Lista desplegable. options: [{ value, label }, ...] */
export function makeSelect({ id, options, label, onChange }) {
  const select = h(
    "select",
    { class: "select__trigger", id, "aria-label": label },
    options.map((option) => h("option", { value: option.value, text: option.label })),
  );
  select.addEventListener("change", () => onChange(select.value));
  return {
    el: h("span", { class: "native-select" }, select, icon("chevdown")),
    inputs: [select],
    set(value) {
      select.value = value;
    },
  };
}

/** Barra de medida, de 0 a 1 (decorativa: el número va escrito al lado). */
export function makeMeter(value, { risk } = {}) {
  return h(
    "div",
    { class: "meter meter--sm", "data-risk": risk, "aria-hidden": "true" },
    h("div", { class: "meter__track" }, h("div", { class: "meter__fill", style: `width: ${value * 100}%` })),
  );
}
