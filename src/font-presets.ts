import { Notice } from "obsidian";

type Preset = { label: string; value: string };
const permanent = [
  { label: "Inherit", value: "" },
  { label: "System", value: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" }
];
const starters = [
  { label: "Georgia", value: "Georgia, 'Times New Roman', serif" },
  { label: "Times", value: "'Times New Roman', Times, serif" },
  { label: "Inter", value: "Inter, Arial, sans-serif" },
  { label: "Mono", value: "'SFMono-Regular', Menlo, monospace" }
];

export function normalizeQuickFont(raw: string) {
  const value = raw.trim();
  if (!value || /^inherit$/i.test(value)) return "";
  const families = value.split(",").map(part => part.trim());
  // CSS.supports is unavailable in some hosts. Reject incomplete names before adding fallbacks.
  if (/[;{}]/.test(value) || families.some(name =>
    !/^(?:"[^"]+"|'[^']+'|[\p{L}_-][\p{L}\p{M}\d_ -]*)$/u.test(name))) return null;
  if (families.length >= 3) return value;
  const [first, last] = families;
  if (last) {
    if (/^(serif|ui-serif)$/i.test(last)) return first + ", 'Times New Roman', " + last;
    if (/^(monospace|ui-monospace)$/i.test(last)) return first + ", Menlo, " + last;
    if (/^(sans-serif|system-ui|cursive|fantasy|emoji|math|fangsong|ui-sans-serif|ui-rounded)$/i.test(last)) {
      return first + ", Arial, " + last;
    }
    return value + ", sans-serif";
  }
  if (/mono|code|courier|menlo|consolas/i.test(first)) return first + ", Menlo, monospace";
  if (!/sans-serif/i.test(first) && /serif|georgia|times|garamond|palatino|baskerville|libertine|songti/i.test(first)) {
    return first + ", Georgia, serif";
  }
  return first + ", Arial, sans-serif";
}

function conflicts(items: Preset[], candidate: Preset) {
  return items.some(item => item.label.toLowerCase() === candidate.label.toLowerCase()
    || item.value === candidate.value);
}

export function normalizeFontPresets(raw: unknown): Preset[] {
  const result: Preset[] = [];
  for (const entry of (Array.isArray(raw) ? raw : starters) as unknown[]) {
    if (!entry || typeof entry !== "object" || !("label" in entry) || !("value" in entry)
      || typeof entry.label !== "string" || typeof entry.value !== "string") continue;
    const label = entry.label.trim();
    const value = normalizeQuickFont(entry.value);
    if (!label || !value || conflicts(permanent, { label, value }) || conflicts(result, { label, value })) continue;
    result.push({ label, value });
  }
  return result;
}

function action(parent: HTMLElement, text: string, run: () => void) {
  const button = parent.createEl("button", { text });
  button.type = "button";
  button.onmousedown = event => event.preventDefault();
  button.onclick = run;
  return button;
}

export const SIZE_UNITS = ["px", "rem", "em", "%", "pt"];
type NumericKind = "weight" | "size";
const defaults = {
  weight: ["400", "500", "600", "700"],
  size: ["16px", "18px", "20px", "24px", "28px", "32px", "40px"]
};

export function numericValue(kind: NumericKind, raw: string) {
  const text = raw.trim().toLowerCase();
  if (kind === "weight") {
    return /^\d+$/.test(text) && +text >= 1 && +text <= 1000 ? String(+text) : "";
  }
  const match = /^(\d*\.?\d+)([a-z%]+)$/.exec(text);
  if (!match || !SIZE_UNITS.includes(match[2]) || !Number.isFinite(+match[1]) || +match[1] <= 0) return "";
  const number = String(+match[1]);
  return number.includes("e") ? "" : number + match[2];
}

export function normalizeNumericPresets(kind: NumericKind, raw?: unknown): string[] {
  if (!Array.isArray(raw)) return [...defaults[kind]];
  const values = new Set<string>();
  for (const item of raw as unknown[]) {
    if (typeof item !== "string" && typeof item !== "number") continue;
    const value = numericValue(kind, String(item));
    if (value) values.add(value);
  }
  return [...values];
}

export function numericPresets(kind: NumericKind, read: () => string[], write: (items: string[]) => Promise<void>) {
  return new FontPresets(() => read().map(value => ({ label: value, value })),
    items => write(items.map(item => item.value)), Boolean, kind);
}

export function describeInheritance(target: HTMLElement, buttons: Map<string, HTMLButtonElement>,
  values: string[], font: boolean) {
  const unique = [...new Set(values)];
  const full = unique.length === 1 ? unique[0] : values.map((value, i) =>
    "H" + String(i + 1) + " · " + (value || "Default")).join("\n");
  if (!full) return;
  const primary = font ? full.match(/^(?:"([^"]+)"|'([^']+)'|([^,]+))/)?.slice(1).find(Boolean)?.trim() : full;
  target.textContent = "Inherit · " + (unique.length > 1 ? "Mixed" : primary || full);
  target.title = full;
  const chip = buttons.get("");
  if (chip) {
    chip.title = full;
    chip.setAttribute("aria-label", "Inherit · " + full);
  }
}

const activeEditors = new WeakMap<Document, { editor: HTMLElement; close: (restoreFocus?: boolean) => void }>();

export function dismissPresetEditor(root: HTMLElement, restoreFocus = false) {
  const active = activeEditors.get(root.ownerDocument);
  if (!active || !root.contains(active.editor)) return false;
  active.close(restoreFocus);
  return true;
}

export class FontPresets {
  private views = new Map<HTMLElement, { render: () => void; reset: () => void }>();
  private busy = false;

  constructor(private read: () => Preset[], private write: (items: Preset[]) => Promise<void>,
    private valid: (value: string) => boolean, private kind: "font" | NumericKind = "font") {}

  detach(root?: HTMLElement) {
    for (const [line, view] of this.views) {
      if (!root || root.contains(line)) {
        this.views.delete(line);
        view.reset();
        line.replaceChildren();
        if (line.nextElementSibling?.classList.contains("osc-preset-editor")) line.nextElementSibling.remove();
      }
    }
  }

  private async persist(items: Preset[], done: () => void) {
    if (this.busy) return;
    this.busy = true;
    try {
      await this.write(items);
    } catch {
      new Notice("Could not save presets. Try again.");
      return;
    } finally {
      this.busy = false;
    }
    this.views.forEach(view => view.render());
    done();
  }

  mount(line: HTMLElement, current: () => string, choose: (value: string) => void,
    buttons: Map<string, HTMLButtonElement>, sync: () => void, resize = () => {}) {
    const doc = line.ownerDocument;
    const editor = line.parentElement.createDiv({ cls: "osc-preset-editor" });
    line.after(editor);
    let remove: HTMLButtonElement | undefined;
    let trigger: HTMLButtonElement;
    let confirming: string | undefined;
    // Wait for click. Collapsing an earlier row on pointerdown can move the
    // intended target out from under the pointer before mouseup.
    const outside = (event: Event) => {
      if (!event.composedPath().includes(editor)) reset();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.isComposing) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) reset(true);
    };
    const reset = (restoreFocus = false) => {
      if (activeEditors.get(doc)?.editor !== editor) return;
      activeEditors.delete(doc);
      doc.removeEventListener("click", outside, true);
      doc.removeEventListener("keydown", escape, true);
      confirming = undefined;
      remove = undefined;
      editor.onkeydown = null;
      editor.replaceChildren();
      resize();
      if (restoreFocus) trigger.focus({ preventScroll: true });
    };
    const claim = (source: HTMLButtonElement) => {
      activeEditors.get(doc)?.close();
      trigger = source;
      activeEditors.set(doc, { editor, close: reset });
      doc.addEventListener("click", outside, true);
      // Quick Bar already handles Escape at the dialog level.
      if (!line.closest(".osc-qb-popover")) doc.addEventListener("keydown", escape, true);
    };
    const dismissMenu = (event: MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();
      activeEditors.get(doc)?.close();
    };
    line.oncontextmenu = editor.oncontextmenu = dismissMenu;
    const confirm = (item: Preset) => {
      if (confirming === item.value) {
        reset();
        return;
      }
      claim(buttons.get(item.value));
      confirming = item.value;
      editor.createDiv({ text: 'Remove “' + item.label + '” from all pickers? Existing styles will stay unchanged.' });
      const cancel = action(editor, "Cancel", () => reset(true));
      action(editor, "Remove", () => {
        const remaining = this.read().filter(p => p.label !== item.label || p.value !== item.value);
        if (remaining.length < this.read().length) void this.persist(remaining, () => {
          if (editor.contains(cancel)) reset();
        });
      }).addClass("mod-warning");
      resize();
      cancel.focus({ preventScroll: true });
    };
    let plus: HTMLButtonElement;
    const manage = () => {
      claim(plus);
      const field = editor.createEl("input");
      const kind = this.kind;
      field.type = "text";
      field.placeholder = kind === "font" ? "Font name or CSS stack" : kind === "weight" ? "Weight (1–1000)" : "Font size";
      field.setAttribute("aria-label", field.placeholder);
      let name: HTMLInputElement | undefined;
      let unit: HTMLSelectElement | undefined;
      if (kind === "font") {
        field.setAttribute("list", "osc-font-suggestions");
        name = editor.createEl("input");
        name.placeholder = "Label (optional)";
        name.setAttribute("aria-label", name.placeholder);
      } else {
        field.inputMode = kind === "weight" ? "numeric" : "decimal";
        if (kind === "size") {
          unit = editor.createEl("select");
          unit.setAttribute("aria-label", "Size unit");
          for (const value of SIZE_UNITS) unit.createEl("option", { text: value, value });
        }
      }
      const selected = current();
      if (!buttons.has(selected)) {
        const size = unit && numericValue("size", selected).match(/^([\d.]+)(.+)$/);
        if (unit && size) {
          field.value = size[1];
          unit.value = size[2];
        } else field.value = selected;
      }
      const error = editor.createDiv();
      error.setAttribute("role", "alert");
      const add = () => {
        const starter = kind === "font" ? starters.find(p => p.label.toLowerCase() === field.value.trim().toLowerCase()) : undefined;
        const value = kind === "font" ? starter?.value ?? normalizeQuickFont(field.value)
          : numericValue(kind, field.value.trim() + (unit?.value ?? ""));
        if (!value || !this.valid(value)) {
          error.textContent = kind === "font" ? "Enter a valid font name or stack."
            : kind === "weight" ? "Enter a whole number from 1 to 1000." : "Enter a positive size.";
        } else {
          const label = name?.value.trim() || starter?.label || value.split(",")[0].replace(/['"]/g, "").trim();
          const item = { label, value };
          if (!label || conflicts([...permanent, ...this.read()], item)) {
            error.textContent = name ? "Use a unique label and font stack." : "This preset already exists.";
          } else {
            void this.persist([...this.read(), item], () => {
              if (this.views.has(line) && editor.contains(field)) {
                reset();
                choose(value);
              }
            });
          }
        }
        resize();
      };
      editor.onkeydown = event => {
        if (event.key === "Enter" && !event.isComposing && (event.target === field || event.target === name)) {
          event.preventDefault();
          event.stopPropagation();
          add();
        }
      };
      action(editor, "Add", add).addClass("mod-cta");
      action(editor, "Cancel", () => reset(true));
      remove = action(editor, "Remove…", () => {
        claim(plus);
        editor.createDiv({ text: "Choose a preset to remove" });
        for (const item of this.read()) action(editor, item.label, () => confirm(item));
        const cancel = action(editor, "Cancel", () => reset(true));
        resize();
        cancel.focus({ preventScroll: true });
      });
      remove.hidden = !this.read().length;
      resize();
      field.focus({ preventScroll: true });
    };
    const render = () => {
      if (remove) remove.hidden = !this.read().length;
      buttons.clear();
      line.replaceChildren();
      const fixed = this.kind === "font" ? permanent : permanent.slice(0, 1);
      for (const item of [...fixed, ...this.read()]) {
        const chip = action(line, item.label, () => choose(item.value));
        chip.title = item.value || "Inherit";
        buttons.set(item.value, chip);
        if (!permanent.includes(item)) {
          chip.oncontextmenu = event => {
            event.preventDefault();
            event.stopPropagation();
            confirm(item);
          };
        }
      }
      plus = action(line, "+", manage);
      if (activeEditors.get(doc)?.editor === editor) {
        trigger = buttons.get(confirming) ?? plus;
        if (confirming && !buttons.has(confirming)) reset();
      }
      plus.title = "Add or remove " + this.kind + " presets";
      plus.setAttribute("aria-label", plus.title);
      sync();
      resize();
    };
    this.views.set(line, { render, reset });
    render();
  }
}
