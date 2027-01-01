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

export class FontPresets {
  private views = new Map<HTMLElement, () => void>();
  private busy = false;

  constructor(private read: () => Preset[], private write: (items: Preset[]) => Promise<void>,
    private valid: (value: string) => boolean, private kind: "font" | NumericKind = "font") {}

  detach(root?: HTMLElement) {
    for (const line of this.views.keys()) {
      if (!root || root.contains(line)) {
        this.views.delete(line);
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
    this.views.forEach(render => render());
    done();
  }

  mount(line: HTMLElement, current: () => string, choose: (value: string) => void,
    buttons: Map<string, HTMLButtonElement>, sync: () => void, resize = () => {}) {
    const editor = line.parentElement.createDiv({ cls: "osc-preset-editor" });
    line.after(editor);
    let remove: HTMLButtonElement | undefined;
    const reset = () => {
      remove = undefined;
      editor.onkeydown = null;
      editor.replaceChildren();
      resize();
    };
    const confirm = (item: Preset) => {
      reset();
      editor.createDiv({ text: 'Remove “' + item.label + '” from all pickers? Existing styles will stay unchanged.' });
      action(editor, "Cancel", reset).focus();
      action(editor, "Remove", () => {
        const remaining = this.read().filter(p => p.label !== item.label || p.value !== item.value);
        if (remaining.length < this.read().length) void this.persist(remaining, reset);
      }).addClass("mod-warning");
      resize();
    };
    const manage = () => {
      reset();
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
              if (this.views.has(line)) {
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
      action(editor, "Cancel", reset);
      remove = action(editor, "Remove…", () => {
        reset();
        editor.createDiv({ text: "Choose a preset to remove" });
        for (const item of this.read()) action(editor, item.label, () => confirm(item));
        action(editor, "Cancel", reset);
        resize();
      });
      remove.hidden = !this.read().length;
      resize();
      field.focus();
    };
    const render = () => {
      if (remove) remove.hidden = !this.read().length;
      else reset();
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
      const plus = action(line, "+", manage);
      plus.title = "Add or remove " + this.kind + " presets";
      plus.setAttribute("aria-label", plus.title);
      sync();
      resize();
    };
    this.views.set(line, render);
    render();
  }
}
