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

export class FontPresets {
  private views = new Map<HTMLElement, () => void>();
  private busy = false;

  constructor(private read: () => Preset[], private write: (items: Preset[]) => Promise<void>,
    private valid: (value: string) => boolean) {}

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
      new Notice("Could not save font presets. Try again.");
      return;
    } finally {
      this.busy = false;
    }
    this.views.forEach(render => render());
    done();
  }

  mount(line: HTMLElement, input: HTMLInputElement, choose: (value: string) => void,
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
      const font = editor.createEl("input");
      font.type = "text";
      font.placeholder = "Font name or CSS stack";
      font.setAttribute("aria-label", font.placeholder);
      font.setAttribute("list", "osc-font-suggestions");
      if (!buttons.has(input.value)) font.value = input.value;
      const name = editor.createEl("input");
      name.type = "text";
      name.placeholder = "Label (optional)";
      name.setAttribute("aria-label", name.placeholder);
      const error = editor.createDiv();
      error.setAttribute("role", "alert");
      const add = () => {
        const starter = starters.find(p => p.label.toLowerCase() === font.value.trim().toLowerCase());
        const value = starter?.value ?? normalizeQuickFont(font.value);
        if (!value || !this.valid(value)) {
          error.textContent = "Enter a valid font name or stack.";
        } else {
          const label = name.value.trim() || starter?.label || value.split(",")[0].replace(/['"]/g, "").trim();
          const item = { label, value };
          if (!label || conflicts([...permanent, ...this.read()], item)) {
            error.textContent = "Use a unique label and font stack.";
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
        if (event.key === "Enter" && !event.isComposing && (event.target === font || event.target === name)) {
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
      font.focus();
    };
    const render = () => {
      if (remove) remove.hidden = !this.read().length;
      else reset();
      buttons.clear();
      line.replaceChildren();
      for (const item of [...permanent, ...this.read()]) {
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
      plus.title = "Add or remove font presets";
      plus.setAttribute("aria-label", plus.title);
      sync();
      resize();
    };
    this.views.set(line, render);
    render();
  }
}
