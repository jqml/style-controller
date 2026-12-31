import { MarkdownView, Notice, type App, type Events, type EventRef, type Plugin } from "obsidian";

const id = "style-controller";
type Scope = "file" | "folder";
type Panel = "Img" | "Text" | "Headings" | "Rules";
type Group = "images" | "baseText" | "headings";
type Target = { type: Scope; pattern: string; name: string };
type Override = {
  id: string; name: string; type: string; pattern: string; enabled: boolean;
  modules: Record<string, boolean>; profile: Record<string, string>;
};
type Host = Plugin & {
  settingTab?: { blockIfDirty(action: string): boolean };
  getProfileForPath(path: string, excludedOverride?: Override): { profile: Record<string, string> };
  openOverrideInSettings(overrideId?: string): void;
  settings: { "global": Record<string, string>; interface: { quickBarVisible: boolean }; overrides: Override[] };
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
  ensureFontDatalist(doc: Document): void;
  validateFont(value: string): { valid: boolean };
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
};

function button(parent: HTMLElement, text: string, action: () => void, cls = "") {
  const el = parent.createEl("button", { text, cls });
  el.type = "button";
  el.onmousedown = event => event.preventDefault();
  el.onclick = action;
  return el;
}

const headings = ["h1", "h2", "h3", "h4", "h5", "h6"];
const fonts = {
  System: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  Georgia: "Georgia, 'Times New Roman', serif",
  Times: "'Times New Roman', Times, serif",
  Inter: "Inter, Arial, sans-serif",
  Mono: "'SFMono-Regular', Menlo, monospace"
};

function normalizeQuickFont(raw: string) {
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

function customized(profile: Override["profile"], prefix: string) {
  return Object.keys(profile).some(key => key.startsWith(prefix) && String(profile[key] ?? "").trim());
}

export function overrideSummary({ modules, profile }: Override): string[] {
  const tags: string[] = [];
  if (modules.images) tags.push(profile.imageWidth ? "Img " + profile.imageWidth : "Img");
  if (modules.baseText) {
    const font = profile.fontFamily?.split(",")[0].replace(/['"]/g, "").trim();
    tags.push(font ? "Font " + font : "Text");
  }
  if (modules.headings) {
    const levels = headings.filter(level => customized(profile, level));
    if (levels.length === 6) tags.push("H1–H6");
    else if (levels.length) tags.push(levels.map(level => level.toUpperCase()).join(", "));
    if (customized(profile, "title")) tags.push(("Title " + (profile.titleSize || "")).trim());
  }
  if (modules.fileExplorer) tags.push("Sidebar");
  if (modules.links) tags.push("Links");
  if (modules.boldItalic) tags.push("Bold & italic");
  if (modules.tablesCodeQuotes) tags.push("Tables & code");
  if (modules.advancedCss) tags.push("CSS");
  return tags;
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
        if (view?.file) this.open(view, "Text", view.contentEl);
      }
    });
    this.host.addCommand({
      id: "open-quick-rules-overview", name: "Open style overrides overview",
      callback: () => {
        const view = workspace.getActiveViewOfType(MarkdownView);
        if (view?.file) this.open(view, "Rules", view.contentEl);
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
    if (this.host.settingTab?.blockIfDirty("change overrides")) return;
    const item = this.lookup(target);
    if (!item) return;
    this.host.settings.overrides = this.host.settings.overrides.filter(other => other !== item);
    await this.persist(item.modules.baseText);
    new Notice("Cleared style override for " + (item.name || target.name));
  }

  private async edit(target: Target, group: Group, patch: Record<string, string>) {
    if (this.host.settingTab?.blockIfDirty("change overrides")) return "Apply or revert your Settings edits first.";
    const h = this.helpers;
    for (const field of Object.keys(patch)) {
      const value = patch[field].trim();
      const level = field.match(/^(title|h[1-6])/)?.[0];
      const prefix = level ? level.toUpperCase() + " · " : "";
      if (/fontFamily$/i.test(field)) {
        const font = field === "fontFamily" && /^inherit$/i.test(value) ? "inherit" : normalizeQuickFont(value);
        if (font === null || !h.validateFont(font).valid) {
          return prefix + "Check font names, commas and matching quotes.";
        }
        patch[field] = font;
      } else if (field === "imageWidth" || (group === "headings" && field.endsWith("Size"))) {
        const size = h.normalizeCssSizeText(value);
        if (value && (!size || value.startsWith("-"))) {
          return level ? prefix + "Enter a size like 22px or 1.4rem." : "Enter a width like 60% or 480px.";
        }
        patch[field] = size;
      } else if (field.endsWith("Color")) {
        patch[field] = h.normalizeHexColor(value);
        if (value && !patch[field]) return "Choose a valid color.";
      }
    }
    const old = this.lookup(target);
    if (!target.pattern || (!old && !Object.keys(patch).some(key => patch[key]))) return;
    const item = h.normalizeOverride({
      ...(old ?? { ...target, id: "qb-" + Date.now() }),
      enabled: true,
      modules: { ...h.defaults, ...old?.modules, [group]: true },
      profile: { ...old?.profile, ...patch }
    });
    item.modules[group] = h.fields[group].some(key => !!item.profile[key]?.toString().trim());
    const errors = h.validateOverrideSection(item);
    if (errors.length) return errors.join(" ");
    const items = this.host.settings.overrides;
    if (old) items[items.indexOf(old)] = item;
    else items.push(item);
    try {
      await this.persist(!!(old?.enabled && old.modules.baseText) !== item.modules.baseText);
    } catch {
      const current = this.host.settings.overrides;
      const index = current.findIndex(rule => rule.id === item.id);
      if (index >= 0) {
        if (old) current[index] = old;
        else current.splice(index, 1);
      }
      return "Could not save changes. Try again.";
    }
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
    const text = panel("Text"), heading = panel("Headings"), img = panel("Img");
    panel("Rules");
    const reset = button(el, "↺", () => void this.reset(this.target(view)), "osc-qb-reset");
    reset.setAttribute("aria-label", "Reset override for current scope");
    const update = () => {
      const target = this.target(view);
      const item = this.lookup(target);
      const active = item?.enabled && item.modules;
      scope.textContent = target.type === "file" ? "File" : "Folder";
      scope.title = this.helpers.normalizePathText(view.file?.parent?.path)
        ? target.pattern + " · Switch scope" : "Vault root notes use File scope";
      scope.classList.toggle("osc-qb-active", !!active);
      img.classList.toggle("osc-qb-active", !!active?.images);
      text.classList.toggle("osc-qb-active", !!active?.baseText);
      heading.classList.toggle("osc-qb-active", !!active?.headings);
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
    // Palette commands use the top edge of the note as a virtual button.
    const bottom = anchor === view.contentEl ? rect.top : rect.bottom;
    if (ctx?.compact) ctx.closePopover?.();
    this.close?.();
    const box = doc.body.createDiv({ cls: "osc-qb-popover" });
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", panel);

    const viewport = win.visualViewport;
    const position = () => {
      const x = (viewport?.offsetLeft ?? 0) + 6, y = (viewport?.offsetTop ?? 0) + 6;
      const width = Math.max(0, (viewport?.width ?? win.innerWidth) - 12);
      const height = Math.max(0, (viewport?.height ?? win.innerHeight) - 12);
      const above = rect.top - y - 6, below = y + height - bottom - 6;
      const limits = {
        "max-width": width + "px",
        "max-height": Math.min(height, Math.max(above, below, Math.min(140, height))) + "px"
      };
      box.setCssProps(limits);
      const size = box.getBoundingClientRect();
      const top = below < size.height && above > below ? rect.top - size.height - 6 : bottom + 6;
      box.setCssProps({
        left: Math.max(x, Math.min(rect.left, x + width - size.width)) + "px",
        top: Math.max(y, Math.min(top, y + height - size.height)) + "px"
      });
    };
    const outside = (event: Event) => {
      if (!event.composedPath().includes(box)) {
        if (dirty?.()) new Notice("Unapplied style changes were discarded.");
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
    const dirty = this.populate(box, panel, view, position);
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

  private rules(box: HTMLElement, path: string, position: () => void) {
    const manage = (key?: string) => {
      this.close?.();
      this.host.openOverrideInSettings(key);
    };
    const render = () => {
      const items = this.host.settings.overrides;
      const offset = box.scrollTop;
      box.replaceChildren();
      box.createEl("strong", { text: "Rules (" + items.length + ")" });
      if (!items.length) box.createDiv({ cls: "osc-qb-hint", text: "No customized file or folder rules yet." });
      items.forEach((item, index) => {
        const card = box.createDiv({ cls: "osc-qb-rule" });
        card.classList.toggle("is-match", this.helpers.matchesOverride(path, item));
        const name = item.name || "Override " + (index + 1);
        card.createSpan({ cls: "osc-qb-name", text: name });
        card.createSpan({ cls: "osc-qb-type", text: item.type === "file" ? "File" : item.type === "folder" ? "Folder" : "Path" });
        card.createDiv({ cls: "osc-qb-path", text: item.pattern || "(empty path)" });
        card.createDiv({ cls: "osc-qb-summary", text: overrideSummary(item).join(" · ") });
        const actions = card.createDiv({ cls: "osc-qb-row" });
        const change = (remove: boolean) => {
          if (this.host.settingTab?.blockIfDirty("change overrides")) return;
          const rules = this.host.settings.overrides;
          const current = rules.find(rule => rule.id === item.id);
          if (!current) return;
          if (remove) {
            rules.splice(rules.indexOf(current), 1);
            new Notice("Deleted style override for " + name);
          } else current.enabled = !current.enabled;
          void this.persist(current.modules.baseText);
          render();
        };
        button(actions, item.enabled ? "Disable" : "Enable", () => change(false));
        const file = item.type === "file" && this.app.vault?.getFileByPath(this.helpers.normalizePathText(item.pattern));
        if (file) button(actions, "Open", () => {
          this.close?.();
          void this.app.workspace.getLeaf().openFile(file);
        });
        button(actions, "Edit", () => manage(item.id));
        button(actions, "Delete", () => change(true));
      });
      button(box, "Manage in Settings…", () => manage());
      position();
      box.scrollTop = offset;
    };
    render();
  }

  private headingPixels(view: MarkdownView, level: string, value: string) {
    const doc = view.contentEl.ownerDocument;
    const style = (el: Element) => doc.defaultView.getComputedStyle(el);
    const content = view.contentEl.querySelector(".cm-content, .markdown-preview-view") || view.contentEl;
    const base = parseFloat(style(content).fontSize) || 16;
    const native = style(content).getPropertyValue("--" + level + "-size").trim();
    const size = this.helpers.normalizeCssSizeText(value || native).toLowerCase();
    const number = parseFloat(size);
    if (size.endsWith("px")) return number;
    if (size.endsWith("rem")) return number * (parseFloat(style(doc.documentElement).fontSize) || 16);
    if (size.endsWith("em")) return number * base;
    if (size.endsWith("%")) return number * base / 100;
    if (size.endsWith("pt")) return number * 4 / 3;
    const heading = content.querySelector(level + ", .cm-header-" + level.slice(1));
    return (heading && parseFloat(style(heading).fontSize)) || base;
  }

  private populate(box: HTMLElement, panel: Panel, view: MarkdownView, position: () => void) {
    const path = view.file.path;
    if (panel === "Rules") {
      this.rules(box, path, position);
      return;
    }
    const target = this.target(view);
    const group = panel === "Img" ? "images" : panel === "Text" ? "baseText" : "headings";
    const body = box.createDiv({ cls: "osc-qb-fields" });
    const footer = box.createDiv({ cls: "osc-qb-footer" });
    const error = footer.createDiv({ cls: "osc-qb-error" });
    error.setAttribute("role", "alert");
    const actions = footer.createDiv({ cls: "osc-qb-actions" });
    const controls: (() => void)[] = [];
    let baseline = this.lookup(target)?.profile ?? {};
    let draft: Record<string, string> = {};
    let saving = false;
    const dirty = () => Object.keys(draft).length > 0;
    const saved = (field: string) => {
      const value = baseline[field] || "";
      return value === "true" ? "on" : value === "false" ? "off" : value;
    };
    const current = (field: string) => draft[field] ?? saved(field);
    const update = (message = "") => {
      const resize = error.textContent !== message;
      error.textContent = message;
      revert.disabled = applyButton.disabled = saving || !dirty();
      body.inert = saving;
      if (resize) position();
    };
    const restore = () => {
      baseline = this.lookup(target)?.profile ?? {};
      draft = {};
      controls.forEach(sync => sync());
      dots();
      update();
    };
    const commit = async () => {
      if (saving || !dirty()) return;
      saving = true;
      update();
      const message = await this.edit(target, group, { ...draft });
      saving = false;
      if (!box.isConnected) return;
      if (message) update(message);
      else restore();
    };
    const revert = button(actions, "Revert", restore);
    const applyButton = button(actions, "Apply", () => void commit(), "mod-cta");
    const change = (patch: Record<string, string>) => {
      for (const [field, value] of Object.entries(patch)) {
        if (value === saved(field)) delete draft[field];
        else draft[field] = value;
      }
      controls.forEach(sync => sync());
      dots();
      update();
    };
    const row = (label: string, field: string) => {
      const section = body.createDiv();
      section.dataset.field = field;
      section.createSpan({ text: label });
      return section.createDiv({ cls: "osc-qb-row" });
    };
    const levels = new Map<string, HTMLButtonElement>();
    const dots = () => {
      if (!levels.size) return;
      const profile = { ...baseline, ...draft };
      levels.forEach((el, key) => {
        const keys = key === "all" ? headings : [key];
        el.classList.toggle("osc-qb-active", keys.some(prefix => customized(profile, prefix)));
      });
    };
    const chips = (label: string, field: string, choices: Record<string, string>, placeholder?: string) => {
      const line = row(label, field);
      const fields = field.startsWith("all") ? headings.map(level => level + field.slice(3)) : [field];
      const buttons = new Map<string, HTMLButtonElement>();
      let input: HTMLInputElement;
      const sync = () => {
        const value = current(fields[0]);
        const mixed = fields.some(key => current(key) !== value);
        buttons.forEach((el, key) => el.setAttribute("aria-pressed", String(!mixed && value === key)));
        if (input) {
          const text = mixed ? "" : value;
          if (input.value !== text) input.value = text;
          input.classList.toggle("is-custom", !!text.trim() && !buttons.has(text));
          input.placeholder = mixed ? "Mixed" : placeholder;
        }
      };
      const apply = (value: string) => {
        const patch: Record<string, string> = {};
        fields.forEach(key => { patch[key] = value; });
        change(patch);
      };
      for (const [name, value] of [["Inherit", ""], ...Object.entries(choices)]) {
        buttons.set(value, button(line, name, () => apply(value)));
      }
      if (placeholder) {
        input = line.parentElement.createEl("input");
        input.type = "text";
        input.setAttribute("aria-label", label);
        if (/fontFamily$/i.test(field)) {
          this.helpers.ensureFontDatalist(box.ownerDocument);
          input.setAttribute("list", "osc-font-suggestions");
        }
        input.oninput = () => apply(input.value);
        input.onkeydown = event => {
          if (event.key === "Enter" && !event.isComposing) {
            event.preventDefault();
            event.stopPropagation();
            applyButton.click();
          }
        };
        const hint = group === "headings" && this.host.settings.global[field];
        if (hint) line.parentElement.createDiv({ cls: "osc-qb-hint", text: "Global · " + hint });
      }
      controls.push(sync);
      sync();
    };
    const color = (label: string, field: string) => {
      const line = row(label, field);
      const input = line.createEl("input");
      input.type = "color";
      input.setAttribute("aria-label", label);
      const apply = (value: string) => {
        change({ [field]: value });
      };
      input.oninput = input.onchange = () => apply(input.value);
      const clear = button(line, "Clear", () => apply(""));
      const sync = () => {
        input.value = this.helpers.normalizeHexColor(current(field)) || "#000000";
        clear.disabled = !current(field);
      };
      controls.push(sync);
      sync();
    };
    if (panel === "Img") {
      chips("Image width", "imageWidth", { "240px": "240px", "400px": "400px", "500px": "500px", "700px": "700px" }, "e.g. 60% or 480px");
      chips("Image alignment", "imageAlignment", { Left: "left", Center: "center", Right: "right" });
      chips("Respect explicit size (![[img|300]])", "imageRespectExplicitSize", { On: "on", Off: "off" });
    } else if (panel === "Text") {
      chips("Main text font family", "fontFamily", fonts, "Custom font stack…");
      color("Text color", "textColor");
      color("Background color", "backgroundColor");
      chips("Text weight", "textWeight", { "400": "400", "500": "500" });
    } else {
      const strip = row("Level", "level");
      const select = (selected: string) => {
        levels.forEach((el, name) => el.setAttribute("aria-pressed", String(name === selected)));
        controls.length = 0;
        body.replaceChildren(strip.parentElement);
        chips("Font family", selected + "FontFamily", fonts, "Custom font stack…");
        if (selected !== "all") {
          chips("Font size", selected + "Size", {
            "16px": "16px", "18px": "18px", "20px": "20px", "24px": "24px",
            "28px": "28px", "32px": "32px", "40px": "40px"
          }, "e.g. 22px or 1.4rem");
        } else {
          const line = row("Font size", "allSize");
          const nudge = (step: number) => {
            const patch: Record<string, string> = {};
            const effective = this.host.getProfileForPath(target.pattern, this.lookup(target)).profile;
            for (const level of headings) {
              const field = level + "Size";
              const size = current(field) || effective[field];
              if (step && size && (!this.helpers.normalizeCssSizeText(size) || size.startsWith("-"))) {
                update(level.toUpperCase() + " · Correct the size before adjusting all levels.");
                return;
              }
              const pixels = step && this.headingPixels(view, level, size);
              patch[field] = step ? Math.max(1, Math.round((pixels + step) * 100) / 100) + "px" : "";
            }
            change(patch);
          };
          button(line, "−2px", () => nudge(-2));
          button(line, "+2px", () => nudge(2));
          button(line, "Reset sizes", () => nudge(0));
        }
        dots();
        position();
      };
      for (const name of ["All", "Title", "H1", "H2", "H3", "H4", "H5", "H6"]) {
        const key = name.toLowerCase();
        levels.set(key, button(strip, name, () => select(key)));
      }
      select("all");
    }
    update();
    return () => !saving && dirty();
  }
}
