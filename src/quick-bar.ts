import { MarkdownView, Notice, type App, type Events, type EventRef, type Plugin } from "obsidian";

const id = "style-controller";
type Scope = "file" | "folder";
type Panel = "Img" | "View" | "Style";
type Group = "images" | "baseText" | "boldItalic";
type Target = { type: Scope; pattern: string; name: string };
type Override = {
  id: string; name: string; type: string; pattern: string; enabled: boolean;
  modules: Record<string, boolean>; profile: Record<string, string>;
};
type Host = Plugin & {
  settings: { interface: { quickBarVisible: boolean }; overrides: Override[] };
  getMarkdownViews(): MarkdownView[];
  saveSettings(): Promise<void>;
};
interface Helpers {
  normalizePathText(value: string): string;
  matchesOverride(path: string, item: Override): boolean;
  normalizeOverride(item: Override): Override;
  validateOverrideSection(item: Override): string[];
  normalizeCssSizeText(value: string): string;
  normalizeHexColor(value: string): string;
  isValidLineHeightValue(value: string): boolean;
  defaults: Record<string, boolean>;
  fields: Record<Group, string[]>;
}

// Structural subset of BarOrganizerApi v1, with no runtime dependency.
type Context = { placement: "top" | "status" | "header"; compact: boolean; closePopover?: () => void };
interface Organizer {
  version: 1;
  registerSection(section: {
    id: string; label: string; icon: string; order: number; modes: ("source" | "preview")[];
    getBadge(view: MarkdownView): string;
    render(view: MarkdownView, container: HTMLElement, ctx: Context): () => void;
  }): () => void;
  isHosting(id: string): boolean;
  refresh(id?: string): void;
}
type AppExtras = App & {
  plugins?: { plugins?: Record<string, { api?: Organizer }> };
  commands?: { executeCommandById(command: string): void };
  setting?: { open?(): void; openTabById?(tab: string): void };
};

function button(parent: HTMLElement, text: string, action: () => void, cls = "") {
  const el = parent.createEl("button", { text, cls });
  el.type = "button";
  el.onmousedown = event => event.preventDefault();
  el.onclick = action;
  return el;
}

export class QuickBar {
  private app: AppExtras;
  private organizer?: Organizer;
  private unregister?: () => void;
  private scopes = new WeakMap<MarkdownView, Scope>();
  private bars = new Map<MarkdownView, () => void>();
  private controls = new Map<() => void, () => void>();
  private close?: () => void;
  private subscriptions: EventRef[] = [];
  private disposed = false;
  private compactOpen = false;
  private pendingRefresh = false;
  private lastOverrides: string;

  constructor(private host: Host, private helpers: Helpers) {
    this.app = host.app;
    this.lastOverrides = JSON.stringify(host.settings.overrides);
  }

  start() {
    const workspace = this.app.workspace;
    const events: Events = workspace;
    const discover = () => this.app.plugins?.plugins?.["bar-organizer"]?.api;
    const connect = (api = discover()) => {
      if (api?.version === 1 && this.organizer !== api) {
        this.unregister?.();
        this.organizer = api;
        this.unregister = api.registerSection({
          id, label: "Style", icon: "palette", order: 20, modes: ["source", "preview"],
          getBadge: view => this.badge(view),
          render: (view, container, ctx) => {
            this.clearBars();
            return this.render(view, container, ctx);
          }
        });
      }
      this.sync();
    };
    for (const event of ["ready", "change"]) {
      this.subscriptions.push(events.on("bar-organizer:" + event, connect));
    }
    this.subscriptions.push(events.on("bar-organizer:unload", () => {
      this.unregister?.();
      this.unregister = this.organizer = undefined;
      this.sync();
    }));
    for (const event of ["file-open", "layout-change"]) {
      this.subscriptions.push(events.on(event, () => {
        this.close?.();
        this.sync();
      }));
    }
    this.host.addCommand({
      id: "toggle-quick-bar", name: "Toggle per-file style quick bar",
      callback: () => {
        if (this.hosted()) this.app.commands?.executeCommandById("bar-organizer:toggle-bar");
        else void this.visible(!this.host.settings.interface.quickBarVisible);
      }
    });
    this.host.addCommand({
      id: "open-quick-style-panel", name: "Open per-file style controls",
      callback: () => {
        const view = workspace.getActiveViewOfType(MarkdownView);
        if (view?.file) this.open(view, "Style", view.contentEl);
      }
    });
    connect();
    workspace.onLayoutReady(() => { if (!this.disposed) connect(); });
  }

  private hosted() { return this.organizer?.isHosting(id); }

  private async visible(value: boolean) {
    this.host.settings.interface.quickBarVisible = value;
    this.sync();
    await this.host.saveSettings();
  }

  saved() {
    this.sync();
    const current = JSON.stringify(this.host.settings.overrides);
    if (this.lastOverrides === current) return;
    this.lastOverrides = current;
    // v1 refresh tears down the compact menu. Keep reset usable in place.
    if (this.compactOpen) this.pendingRefresh = true;
    else if (this.hosted()) this.organizer.refresh(id);
  }

  private clearBars() {
    this.bars.forEach(remove => remove());
    this.bars.clear();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    for (const ref of this.subscriptions) this.app.workspace.offref(ref);
    this.subscriptions = [];
    this.close?.();
    this.unregister?.();
    this.clearBars();
    this.controls.forEach(remove => remove());
  }

  private sync() {
    const views = new Set(this.hosted() || !this.host.settings.interface.quickBarVisible
      ? [] : this.host.getMarkdownViews().filter(view => view.file && view.contentEl?.parentElement));
    this.bars.forEach((remove, view) => {
      if (!views.has(view)) {
        remove();
        this.bars.delete(view);
      }
    });
    for (const view of views) {
      if (this.bars.has(view)) continue;
      const bar = view.contentEl.parentElement.createDiv();
      bar.className = "osc-quick-bar";
      view.contentEl.before(bar);
      const cleanup = this.render(view, bar);
      this.bars.set(view, () => { cleanup(); bar.remove(); });
    }
    this.controls.forEach((_, update) => update());
  }

  private badge(view: MarkdownView) {
    const path = view.file?.path;
    if (!path) return "Style";
    const matches = (type: Scope) => this.host.settings.overrides.some(item =>
      item.enabled && item.type === type && this.helpers.matchesOverride(path, item));
    return matches("file") ? "Style · File" : matches("folder") ? "Style · Folder" : "Style";
  }

  private target(view: MarkdownView): Target {
    const file = view.file;
    const folder = this.helpers.normalizePathText(file?.parent?.path);
    if (folder && this.scopes.get(view) === "folder") {
      return { type: "folder", pattern: folder, name: file.parent.name || folder.split("/").pop() };
    }
    return { type: "file", pattern: this.helpers.normalizePathText(file?.path), name: file?.basename };
  }

  private findScopeOverride(overrides: Override[], scope: Scope, pattern: string) {
    return overrides.find(item => item.type === scope && this.helpers.normalizePathText(item.pattern) === pattern);
  }

  private lookup(target: Target) {
    return this.findScopeOverride(this.host.settings.overrides, target.type, target.pattern);
  }

  private async persist(reading: boolean) {
    await this.host.saveSettings();
    if (reading && !this.disposed) {
      this.host.getMarkdownViews().forEach(view => view.previewMode?.rerender(true));
    }
  }

  private async reset(target: Target) {
    const item = this.lookup(target);
    if (!item) return;
    this.host.settings.overrides = this.host.settings.overrides.filter(other => other !== item);
    await this.persist(item.modules.baseText);
    new Notice("Cleared style override for " + (item.name || target.name));
  }

  private async edit(target: Target, group: Group, field: string, raw: string) {
    const h = this.helpers;
    const value = raw.trim();
    const valid = field === "imageWidth" ? !value.startsWith("-") && h.normalizeCssSizeText(value)
      : field === "lineHeight" ? h.isValidLineHeightValue(value)
      : field.endsWith("Color") ? h.normalizeHexColor(value) : true;
    if (value && !valid) {
      new Notice("Invalid style value");
      return;
    }
    const old = this.lookup(target);
    if (!target.pattern || (!old && !value)) return;
    const patch = field === "lineHeight"
      ? { lineHeight: value, lineHeightValue: value, lineHeightUnit: value ? "unitless" : "" }
      : { [field]: typeof valid === "string" ? valid : value };
    const item = h.normalizeOverride({
      ...(old ?? { ...target, id: "qb-" + Date.now() }),
      enabled: true,
      modules: { ...h.defaults, ...old?.modules, [group]: true },
      profile: { ...old?.profile, ...patch }
    });
    item.modules[group] = h.fields[group].some(key => !!item.profile[key]?.toString().trim());
    const errors = h.validateOverrideSection(item);
    if (errors.length) {
      new Notice(errors.join("\n"));
      return;
    }
    const items = this.host.settings.overrides;
    if (old) items[items.indexOf(old)] = item;
    else items.push(item);
    await this.persist(field === "paragraphSpacing" || field === "preserveExtraBlankLines"
      || (!old?.enabled && item.modules.baseText) || (!old?.modules.baseText && group === "baseText"));
  }

  private render(view: MarkdownView, el: HTMLElement, ctx?: Context) {
    el.classList.add("osc-qb-controls");
    if (ctx) el.classList.add("osc-qb-hosted");
    if (ctx?.compact) this.compactOpen = true;
    const scope = button(el, "File", () => {
      if (!this.helpers.normalizePathText(view.file?.parent?.path)) return;
      this.scopes.set(view, this.target(view).type === "file" ? "folder" : "file");
      update();
    }, "osc-qb-scope");
    const panel = (name: Panel) => {
      const trigger = button(el, name, () => this.open(view, name, trigger, ctx), "osc-qb-" + name.toLowerCase());
      return trigger;
    };
    const img = panel("Img"), layout = panel("View"), style = panel("Style");
    const reset = button(el, "↺", () => void this.reset(this.target(view)), "osc-qb-reset");
    reset.setAttribute("aria-label", "Reset override for current scope");
    if (!ctx) button(el, "×", () => void this.visible(false), "osc-qb-hide").setAttribute("aria-label", "Hide quick bar");
    const update = () => {
      const target = this.target(view);
      const item = this.lookup(target);
      const active = item?.enabled && item.modules;
      scope.textContent = target.type === "file" ? "File" : "Folder";
      scope.title = this.helpers.normalizePathText(view.file?.parent?.path)
        ? target.pattern + " · Switch scope" : "Vault root notes use File scope";
      scope.classList.toggle("osc-qb-active", !!active);
      img.classList.toggle("osc-qb-active", !!active?.images);
      layout.classList.toggle("osc-qb-active", !!active?.baseText);
      style.classList.toggle("osc-qb-active", !!(active?.baseText || active?.boldItalic));
      reset.disabled = !item;
    };
    const cleanup = () => {
      if (!this.controls.delete(update)) return;
      el.replaceChildren();
      el.classList.remove("osc-qb-controls", "osc-qb-hosted");
      if (ctx?.compact) {
        this.compactOpen = false;
        if (this.pendingRefresh) {
          this.pendingRefresh = false;
          queueMicrotask(() => { if (!this.disposed && this.hosted()) this.organizer.refresh(id); });
        }
      }
    };
    this.controls.set(update, cleanup);
    update();
    return cleanup;
  }

  private open(view: MarkdownView, panel: Panel, anchor: HTMLElement, ctx?: Context) {
    if (!view.file) return;
    const doc = anchor.ownerDocument;
    const win = doc.defaultView;
    const rect = anchor.getBoundingClientRect();
    if (ctx?.compact) ctx.closePopover?.();
    this.close?.();
    const box = doc.body.createDiv({ cls: "osc-qb-popover" });
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", panel);
    this.populate(box, panel, this.target(view));
    const viewport = win.visualViewport;
    const position = () => {
      const x = (viewport?.offsetLeft ?? 0) + 6, y = (viewport?.offsetTop ?? 0) + 6;
      const width = Math.max(0, (viewport?.width ?? win.innerWidth) - 12);
      const height = Math.max(0, (viewport?.height ?? win.innerHeight) - 12);
      const above = rect.top - y - 6, below = y + height - rect.bottom - 6;
      const limits = {
        "max-width": width + "px",
        "max-height": Math.min(height, Math.max(above, below, Math.min(140, height))) + "px"
      };
      box.setCssProps(limits);
      const size = box.getBoundingClientRect();
      const top = below < size.height && above > below ? rect.top - size.height - 6 : rect.bottom + 6;
      box.setCssProps({
        left: Math.max(x, Math.min(rect.left, x + width - size.width)) + "px",
        top: Math.max(y, Math.min(top, y + height - size.height)) + "px"
      });
    };
    const outside = (event: Event) => {
      if (!event.composedPath().includes(box)) {
        box.querySelector<HTMLInputElement>("input:focus")?.blur();
        close();
      }
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        close();
      }
    };
    const close = () => {
      this.close = undefined;
      doc.removeEventListener("keydown", key, true);
      doc.removeEventListener("pointerdown", outside, true);
      doc.removeEventListener("click", outside, true);
      win.removeEventListener("resize", position);
      viewport?.removeEventListener("resize", position);
      viewport?.removeEventListener("scroll", position);
      box.remove();
    };
    this.close = close;
    position();
    queueMicrotask(() => {
      if (this.close !== close) return;
      doc.addEventListener("keydown", key, true);
      doc.addEventListener("pointerdown", outside, true);
      doc.addEventListener("click", outside, true);
      win.addEventListener("resize", position);
      viewport?.addEventListener("resize", position);
      viewport?.addEventListener("scroll", position);
    });
  }

  private populate(box: HTMLElement, panel: Panel, target: Target) {
    const current = (field: string) => {
      const value = this.lookup(target)?.profile[field] || "";
      return value === "true" ? "on" : value === "false" ? "off" : value;
    };
    const row = (label: string, field: string) => {
      const group = box.createDiv();
      group.dataset.field = field;
      group.createSpan({ text: label });
      return group.createDiv({ cls: "osc-qb-row" });
    };
    const chips = (label: string, field: string, choices: Record<string, string>, group: Group = "baseText") => {
      const line = row(label, field);
      const buttons = new Map<string, HTMLButtonElement>();
      let input: HTMLInputElement;
      const sync = () => {
        const value = current(field);
        buttons.forEach((el, key) => el.setAttribute("aria-pressed", String(value === key)));
        if (input) {
          input.value = field === "lineHeight" && !this.helpers.isValidLineHeightValue(value) ? "" : value;
          input.defaultValue = input.value;
        }
      };
      const apply = (value: string) => {
        void this.edit(target, group, field, value);
        sync();
      };
      for (const [name, value] of [["Inherit", ""], ...Object.entries(choices)]) {
        buttons.set(value, button(line, name, () => apply(value)));
      }
      if (field === "imageWidth" || field === "lineHeight") {
        input = line.parentElement.createEl("input");
        input.type = field === "imageWidth" ? "text" : "number";
        input.step = "any";
        input.placeholder = field === "imageWidth" ? "e.g. 60% or 480px" : "e.g. 1.5";
        input.setAttribute("aria-label", label);
        input.onblur = () => {
          if (input.validity.badInput) sync();
          else if (input.value !== input.defaultValue) apply(input.value);
        };
        input.onkeydown = event => {
          if (event.key === "Enter") {
            event.preventDefault();
            input.blur();
          }
        };
      }
      sync();
    };
    const color = (label: string, field: string, group: Group = "baseText") => {
      const line = row(label, field);
      const input = line.createEl("input");
      input.type = "color";
      input.setAttribute("aria-label", label);
      const apply = (value: string) => {
        void this.edit(target, group, field, value);
        sync();
      };
      input.onchange = () => apply(input.value);
      const clear = button(line, "Clear", () => apply(""));
      const sync = () => {
        input.value = this.helpers.normalizeHexColor(current(field)) || "#000000";
        clear.disabled = !current(field);
      };
      sync();
    };
    const toggle = { On: "on", Off: "off" };
    if (panel === "Img") {
      chips("Image width", "imageWidth", { "240px": "240px", "400px": "400px", "500px": "500px", "700px": "700px" }, "images");
      chips("Image alignment", "imageAlignment", { Left: "left", Center: "center", Right: "right" }, "images");
      chips("Respect explicit size (![[img|300]])", "imageRespectExplicitSize", toggle, "images");
    } else if (panel === "View") {
      chips("Reading match", "paragraphSpacing", { Native: "native", Paragraphs: "matched", Document: "document" });
      chips("Extra blank lines", "preserveExtraBlankLines", toggle);
      chips("PDF match", "pdfMatchLivePreview", toggle);
      chips("Line height", "lineHeight", { "1.4": "1.4", "1.5": "1.5", "1.6": "1.6", "1.8": "1.8" });
    } else {
      color("Text", "textColor");
      color("Background", "backgroundColor");
      chips("Text weight", "textWeight", { "400": "400", "500": "500" });
      chips("Bold weight", "boldWeight", { "600": "600", "700": "700" }, "boldItalic");
      color("Italic color", "italicColor", "boldItalic");
      button(box, "Open Settings…", () => {
        this.close?.();
        this.app.setting?.open?.();
        this.app.setting?.openTabById?.(id);
      });
    }
  }
}
