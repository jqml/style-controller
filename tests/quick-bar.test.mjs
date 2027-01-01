import { compileFunction } from "node:vm";
import { test } from "node:test";
import * as assert from "node:assert/strict";
import { build } from "esbuild";
import { JSDOM } from "jsdom";

const bundle = await build({
  entryPoints: ["src/main.ts"], bundle: true, write: false, platform: "node",
  format: "cjs", external: ["obsidian"]
});
const record = {};
class Stub {}

// Minimal Obsidian Setting surface used by the override editor.
class Setting {
  constructor(parent) {
    this.settingEl = parent.createDiv({ cls: "setting-item" });
    this.controlEl = this.settingEl.createDiv({ cls: "setting-item-control" });
  }
  setClass(name) { this.settingEl.addClass(name); return this; }
  setName(name) { this.settingEl.dataset.name = name; return this; }
  setDesc() { return this; }
  addButton(init) {
    const buttonEl = this.controlEl.createEl("button");
    init({
      buttonEl,
      setButtonText(text) { buttonEl.textContent = text; return this; },
      setDisabled(value) { buttonEl.disabled = value; return this; },
      setDestructive() { return this; },
      onClick(fn) { buttonEl.onclick = fn; }
    });
    return this;
  }
  addText(init) {
    const inputEl = this.controlEl.createEl("input");
    init({
      inputEl,
      setPlaceholder(text) { inputEl.placeholder = text; return this; },
      setValue(value) { inputEl.value = value; return this; },
      onChange(fn) { inputEl.oninput = () => fn(inputEl.value); return this; }
    });
    return this;
  }
  addDropdown(init) {
    init({ addOption() { return this; }, setValue() { return this; }, onChange() {} });
    return this;
  }
  addToggle(init) {
    const input = this.controlEl.createEl("input");
    input.type = "checkbox";
    init({
      setValue(value) { input.checked = value; return this; },
      onChange(fn) { input.onchange = () => fn(input.checked); }
    });
    return this;
  }
}
const notices = [];
const obsidian = {
  Setting, Plugin: Stub, MarkdownView: Stub, MarkdownRenderChild: Stub, Modal: Stub,
  PluginSettingTab: Stub, normalizePath: value => value,
  Notice: class { constructor(message) { notices.push(message); } }
};
const documentStub = { fonts: { check: () => true } };
compileFunction(bundle.outputFiles[0].text, ["module", "require", "document", "window"])(
  record, () => obsidian, documentStub, { getComputedStyle: el => el.ownerDocument.defaultView.getComputedStyle(el) }
);
const { default: Plugin, normalizeInterfaceSettings, DEFAULT_INTERFACE_SETTINGS } = record.exports;
const tick = () => new Promise(resolve => globalThis.setImmediate(resolve));

async function setup(t, visible = true, ready = false) {
  const { window } = new JSDOM("<body></body>");
  const doc = window.document;
  Object.assign(documentStub, {
    body: doc.body, createElement: doc.createElement.bind(doc), getElementById: doc.getElementById.bind(doc)
  });
  const proto = window.HTMLElement.prototype;
  proto.setCssStyles = function(styles) { Object.assign(this.style, styles); };
  proto.createEl = function(tag, options = {}) {
    const el = doc.createElement(tag);
    for (const [name, value] of Object.entries(options.attr || {})) el.setAttribute(name, value);
    if (options.value) el.value = options.value;
    el.textContent = options.text || "";
    el.className = options.cls || "";
    this.append(el);
    return el;
  };
  proto.empty = function() { this.replaceChildren(); };
  proto.setText = function(value) { this.textContent = value; };
  proto.createDiv = function(options) { return this.createEl("div", options); };
  proto.createSpan = function(options) { return this.createEl("span", options); };
  proto.toggleClass = function(name, on) { this.classList.toggle(name, on); };
  proto.removeClass = function(...names) { this.classList.remove(...names); };
  proto.addClass = function(...names) { this.classList.add(...names); };
  proto.setCssProps = function(props) {
    for (const [key, value] of Object.entries(props)) this.style.setProperty(key, value);
  };
  let renders = 0;
  const views = ["source", "preview"].map(mode => {
    const containerEl = doc.body.createDiv();
    containerEl.createDiv({ cls: "view-header" });
    return {
      containerEl, contentEl: containerEl.createDiv({ cls: "view-content" }),
      getMode: () => mode, previewMode: { rerender: () => renders++ },
      file: { path: "Work/Note.md", parent: { path: "Work", name: "Work" }, basename: "Note" }
    };
  });
  const listeners = new Map(), commands = new Map(), calls = [], writes = [];
  const api = {
    version: 1, enabled: true, registrations: 0,
    registerSection(section) {
      this.section = section;
      this.registrations++;
      return () => { this.section = undefined; };
    },
    isHosting: key => key === "style-controller" && api.enabled && !!api.section,
    refresh: key => calls.push(key)
  };
  const plugin = new Plugin();
  const plugins = ready ? { "bar-organizer": { api } } : {};
  plugin.app = {
    plugins: { plugins },
    commands: { executeCommandById: key => calls.push(key) },
    setting: { open: () => calls.push("open"), openTabById: key => calls.push(key) },
    vault: { getFileByPath: path => path === "Other.md" ? { path } : null },
    workspace: {
      getLeaf: () => ({ openFile: async file => calls.push(file.path) }),
      on(name, fn) {
        if (!listeners.has(name)) listeners.set(name, []);
        listeners.get(name).push(fn);
        return { name, fn };
      },
      offref({ name, fn }) {
        listeners.set(name, listeners.get(name).filter(handler => handler !== fn));
      },
      onLayoutReady: fn => fn(),
      getLeavesOfType: () => views.map(view => ({ view })),
      getActiveViewOfType: () => views[0]
    }
  };
  Object.assign(plugin, {
    loadData: async () => ({
      interface: { quickBarVisible: visible }, global: { imageWidth: "800px" },
      overrides: [{ id: "other", name: "Other", type: "file", pattern: "Other.md" }]
    }),
    saveData: async data => { writes.push(data); },
    registerEvent() {}, addSettingTab() {}, registerMarkdownPostProcessor() {},
    applyStyles() {}, getMarkdownContainers: () => [], clearFileExplorerStyles() {},
    addCommand: command => commands.set(command.id, command.callback)
  });
  await plugin.onload();
  t.after(() => { plugin.onunload(); window.close(); });
  const get = selector => doc.querySelector(selector);
  const click = async selector => { get(selector).click(); await tick(); };
  const chip = async (field, label) => {
    const buttons = doc.querySelectorAll('[data-field="' + field + '"] button');
    [...buttons].find(el => el.textContent === label).click();
    await tick();
  };
  return {
    plugin, api, calls, writes, doc, window, views, get, click, chip, renders: () => renders,
    command: key => commands.get(key)(),
    emit: event => listeners.get(event).forEach(fn => fn(api)),
    count: () => doc.querySelectorAll(".osc-quick-bar").length
  };
}

test("quick bar defaults off and only persists a boolean", () => {
  assert.equal(DEFAULT_INTERFACE_SETTINGS.quickBarVisible, false);
  assert.equal(normalizeInterfaceSettings().quickBarVisible, false);
  assert.equal(normalizeInterfaceSettings({ quickBarVisible: "true" }).quickBarVisible, false);
  assert.equal(normalizeInterfaceSettings({ quickBarVisible: true }).quickBarVisible, true);
});

for (const ready of [true, false]) {
  test("organizer discovery, badges and fallback, already loaded = " + ready, async t => {
    const { api, plugin, views, emit, command, count, calls, doc, click, chip } = await setup(t, true, ready);
    assert.equal(count(), ready ? 0 : 2);
    emit("bar-organizer:ready");
    assert.equal(api.registrations, 1);
    const section = api.section, view = views[0];
    assert.deepEqual([section.id, section.label, section.icon, section.order, section.modes],
      ["style-controller", "Style", "palette", 20, ["source", "preview"]]);
    assert.equal(count(), 0);
    command("toggle-quick-bar");
    assert.deepEqual(calls, ["bar-organizer:toggle-bar"]);
    assert.equal(section.getBadge(view), "Style");
    const holder = doc.body.createDiv();
    const cleanup = section.render(view, holder, { compact: false, placement: "top" });
    assert.ok(holder.matches(".osc-qb-controls.osc-qb-hosted"));
    await click(".osc-qb-scope");
    await click(".osc-qb-img");
    await chip("imageWidth", "400px");
    await click(apply);
    assert.equal(section.getBadge(view), "Style · Folder");
    assert.equal(calls.at(-1), "style-controller");
    await click(".osc-qb-scope");
    await click(".osc-qb-text");
    await chip("textWeight", "500");
    await click(apply);
    assert.equal(section.getBadge(view), "Style · File");
    plugin.settings.overrides.at(-1).enabled = false;
    assert.equal(section.getBadge(view), "Style · Folder");
    cleanup();
    assert.equal(holder.childElementCount, 0);
    api.enabled = false;
    emit("bar-organizer:change");
    assert.equal(count(), 2);
    api.enabled = true;
    emit("bar-organizer:change");
    assert.equal(count(), 0);
    emit("bar-organizer:unload");
    assert.equal(count(), 2);
    assert.equal(api.section, undefined);
  });
}

test("standalone toggle, root scope, hide and command with hidden controls", async t => {
  const { views, command, emit, count, click, get, writes, calls } = await setup(t, false);
  assert.equal(count(), 0);
  command("toggle-quick-bar");
  await tick();
  assert.equal(writes.at(-1).interface.quickBarVisible, true);
  views[0].file.parent.path = "/";
  emit("layout-change");
  assert.equal(count(), 2);
  for (const view of views) assert.ok(view.contentEl.previousElementSibling.matches(".osc-quick-bar"));
  await click(".osc-qb-scope");
  assert.equal(get(".osc-qb-scope").textContent, "File");
  assert.match(get(".osc-qb-scope").title, /root/);
  command("toggle-quick-bar");
  await tick();
  assert.equal(count(), 0);
  assert.equal(writes.at(-1).interface.quickBarVisible, false);
  command("open-quick-style-panel");
  assert.ok(get('.osc-qb-popover[aria-label="Text"]'));
  command("open-quick-rules-overview");
  assert.ok(get('.osc-qb-popover[aria-label="Rules"]'));
  await click(".osc-qb-popover > button");
  assert.deepEqual(calls, ["open", "style-controller"]);
});

for (const scope of ["file", "folder"]) {
  test(scope + " isolated edits, inheritance, validation and reset", async t => {
    const { get, click, chip, plugin, window, writes, views } = await setup(t);
    const before = structuredClone(plugin.settings);
    const item = () => plugin.settings.overrides.at(-1);
    const input = async (value, enter = false) => {
      const el = get(".osc-qb-popover input");
      el.focus();
      el.value = value;
      el.dispatchEvent(new window.Event("input"));
      if (enter) el.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter" }));
      else el.blur();
      await tick();
    };
    if (scope === "folder") await click(".osc-qb-scope");
    assert.ok(get(".osc-qb-reset").disabled);
    await click(".osc-qb-img");
    await input("url(bad)");
    await chip("imageWidth", "Inherit");
    await click(apply);
    assert.equal(plugin.settings.overrides.length, 1);
    await chip("imageWidth", "500px");
    await click(apply);
    assert.match(item().id, /^qb-/);
    assert.equal(item().type, scope);
    assert.equal(item().pattern, scope === "folder" ? "Work" : "Work/Note.md");
    assert.ok(get(".osc-qb-scope.osc-qb-active"));
    assert.ok(get(".osc-qb-img.osc-qb-active"));
    await chip("imageWidth", "Inherit");
    await click(apply);
    assert.equal(item().modules.images, false);
    item().enabled = false;
    await input("60%", true);
    assert.ok(item().enabled && item().modules.images);
    await chip("imageAlignment", "Center");
    await click(apply);
    await chip("imageRespectExplicitSize", "Off");
    await click(apply);
    await click(".osc-qb-text");
    await input("invalid");
    assert.equal(item().profile.fontFamily, "");
    await input("Custom, Arial, serif", true);
    assert.equal(item().profile.fontFamily, "Custom, Arial, serif");
    await chip("fontFamily", "Georgia");
    await click(apply);
    for (const field of ["textColor", "backgroundColor"]) {
      const color = get('[data-field="' + field + '"] input');
      color.value = "#123456";
      color.dispatchEvent(new window.Event("change"));
      await click(apply);
      await tick();
      assert.equal(item().profile[field], "#123456");
    }
    await chip("textWeight", "500");
    await click(apply);
    const expected = {
      imageWidth: "60%", imageAlignment: "center", imageRespectExplicitSize: "off",
      fontFamily: georgia, textWeight: "500",
      textColor: "#123456", backgroundColor: "#123456"
    };
    const profile = plugin.getProfileForPath(views[0].file.path).profile;
    for (const [key, value] of Object.entries(expected)) {
      assert.equal(profile[key], value, key);
      assert.equal(writes.at(-1).overrides.at(-1).profile[key], value);
    }
    for (const field of ["textColor", "backgroundColor", "textWeight", "fontFamily"]) {
      assert.equal(item().modules.baseText, true);
      await chip(field, field.endsWith("Color") ? "Clear" : "Inherit");
      await click(apply);
      assert.equal(item().profile[field], "");
    }
    assert.equal(item().modules.baseText, false);
    await chip("fontFamily", "Georgia");
    await click(apply);
    await click(".osc-qb-reset");
    assert.equal(plugin.getProfileForPath(views[0].file.path).overrideFontFamily, "");
    await click(".osc-qb-reset");
    assert.match(notices.at(-1), /Cleared style override for (Note|Work)/);
    assert.deepEqual(plugin.settings.overrides, before.overrides);
    assert.deepEqual(plugin.settings.global, before.global);
    assert.equal(plugin.getProfileForPath(views[0].file.path).profile.imageWidth, "800px");
  });
}

test("compact captures the rect before closing, flips upward and disposes listeners", async t => {
  const { plugin, api, views, window, doc, get, command, emit } = await setup(t, true, true);
  const log = [];
  const viewport = Object.assign(new window.EventTarget(), {
    width: 400, height: 600, offsetLeft: 10, offsetTop: 5
  });
  window.visualViewport = viewport;
  const tracked = new Set();
  for (const [name, target] of Object.entries({ window, viewport, doc })) {
    for (const method of ["addEventListener", "removeEventListener"]) {
      const original = target[method].bind(target);
      target[method] = (event, handler, options) => {
        if (["resize", "scroll", "keydown", "pointerdown", "click"].includes(event)) {
          const key = name + event;
          if (method === "addEventListener") tracked.add(key);
          else tracked.delete(key);
        }
        original(event, handler, options);
      };
    }
  }
  window.HTMLElement.prototype.getBoundingClientRect = () => ({ width: 270, height: 220 });
  for (const panel of ["img", "text", "headings", "rules"]) {
    const holder = doc.body.createDiv();
    const cleanup = api.section.render(views[0], holder, {
      compact: true, placement: "status",
      closePopover() { log.push("close"); cleanup(); holder.remove(); }
    });
    const anchor = get(".osc-qb-" + panel);
    anchor.getBoundingClientRect = () => {
      log.push("rect");
      return { left: 350, top: 570, bottom: 592 };
    };
    anchor.click();
    await tick();
    assert.deepEqual(log.splice(0), ["rect", "close"]);
    const box = get(".osc-qb-popover");
    assert.equal(box.style.top, "344px");
    assert.equal(box.style.left, "134px");
    assert.equal(tracked.size, 6);
    if (panel === "img") doc.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape" }));
    else doc.body.dispatchEvent(new window.Event(panel === "text" ? "click" : "pointerdown", { bubbles: true }));
    assert.equal(get(".osc-qb-popover"), null);
    assert.equal(tracked.size, 0);
  }
  for (const event of ["file-open", "layout-change"]) {
    command("open-quick-style-panel");
    emit(event);
    await tick();
    assert.equal(get(".osc-qb-popover"), null);
    assert.equal(tracked.size, 0);
  }
  command("open-quick-style-panel");
  await tick();
  plugin.onunload();
  assert.equal(tracked.size, 0);
  assert.equal(api.section, undefined);
  assert.equal(get(".osc-qb-popover"), null);
});

test("compact reset stays open, clears only the matching file and refreshes on close", async t => {
  const { plugin, api, views, doc, get, click, calls, emit } = await setup(t, true, true);
  plugin.settings.overrides.push(
    { type: "folder", pattern: "Work", name: "Work", modules: { images: true }, profile: { imageWidth: "240px" } },
    { type: "file", pattern: "/Work\\Note.md", name: "Note", modules: { images: true }, profile: { imageWidth: "700px" } }
  );
  await plugin.saveSettings();
  calls.length = 0;
  const holder = doc.body.createDiv();
  const cleanup = api.section.render(views[0], holder, {
    compact: true, placement: "header", closePopover: () => calls.push("close")
  });
  assert.equal(get(".osc-qb-reset").disabled, false);
  await click(".osc-qb-reset");
  assert.ok(get(".osc-qb-reset").disabled);
  assert.equal(plugin.getProfileForPath("Work/Note.md").profile.imageWidth, "240px");
  await click(".osc-qb-scope");
  assert.equal(get(".osc-qb-scope").textContent, "Folder");
  assert.equal(get(".osc-qb-reset").disabled, false);
  assert.deepEqual(calls, []);
  cleanup();
  await tick();
  assert.deepEqual(calls, ["style-controller"]);
  plugin.removeStyles();
  emit("bar-organizer:ready");
  assert.equal(api.section, undefined);
});

const georgia = "Georgia, 'Times New Roman', serif";
const inter = "Inter, Arial, sans-serif";

test("native body font only follows enabled, valid overrides and clears on scope cleanup", async t => {
  const { plugin, doc } = await setup(t);
  const container = doc.body.createDiv();
  const path = "Work/Note.md";
  plugin.settings.global.fontFamily = georgia;
  const check = value => {
    assert.equal(plugin.getProfileForPath(path).overrideFontFamily, value);
    plugin.applyNoteProfile(container, path);
    assert.equal(container.style.getPropertyValue("--osc-override-font-family"), value);
    assert.equal(container.classList.contains("style-controller-override-font-family-active"), !!value);
    assert.equal(container.style.getPropertyValue("--font-text"), "");
  };
  check("");
  const folder = { type: "folder", pattern: "Work", enabled: true, modules: { baseText: true }, profile: { fontFamily: inter } };
  const file = { type: "file", pattern: path, enabled: true, modules: { baseText: true }, profile: { fontFamily: georgia } };
  plugin.settings.overrides.push(folder);
  check(inter);
  plugin.settings.overrides.push(file);
  check(georgia);
  file.enabled = false;
  check(inter);
  file.enabled = true;
  file.modules.baseText = false;
  check(inter);
  file.modules.baseText = true;
  file.profile.fontFamily = "invalid";
  check(inter);
  file.profile.fontFamily = "inherit";
  check("");
  file.profile.fontFamily = "";
  check(inter);
  plugin.getMarkdownContainers = () => [container];
  plugin.removeStyles();
  assert.equal(container.style.getPropertyValue("--osc-override-font-family"), "");
  assert.ok(!container.classList.contains("style-controller-override-font-family-active"));
});

test("minimal controls reuse the existing image rule and preserve other modules", async t => {
  const { plugin, views, click, chip, get } = await setup(t);
  const path = "Cambridge/Appendix/pKa.md";
  views[0].file = { path, basename: "pKa", parent: { path: "Cambridge/Appendix" } };
  plugin.settings.overrides.push({
    id: "existing", type: "file", pattern: path, name: "Chemistry",
    profile: { lineHeight: "24px", imageWidth: "240px" }, modules: { baseText: true, images: true }
  });
  await plugin.saveSettings();
  assert.deepEqual([...get(".osc-quick-bar").children].map(el => el.textContent),
    ["File", "Text", "Headings", "Img", "Rules", "↺"]);
  await click(".osc-qb-img");
  assert.equal(get('[data-field="imageWidth"] [aria-pressed="true"]').textContent, "240px");
  await chip("imageAlignment", "Left");
  await click(apply);
  await click(".osc-qb-text");
  await chip("fontFamily", "Inter");
  await click(apply);
  await chip("fontFamily", "Inherit");
  await click(apply);
  assert.equal(plugin.settings.overrides.length, 2);
  const item = plugin.settings.overrides.at(-1);
  assert.equal(item.id, "existing");
  assert.equal(item.profile.imageWidth, "240px");
  assert.equal(item.profile.imageAlignment, "left");
  assert.equal(item.profile.lineHeight, "24px");
  assert.ok(item.modules.baseText);
});

test("All edits six headings relative to effective sizes and leaves Title alone", async t => {
  const { plugin, click, chip, get, window } = await setup(t);
  plugin.settings.global.h1FontFamily = inter;
  const levels = ["h1", "h2", "h3", "h4", "h5", "h6"];
  levels.forEach((level, i) => { plugin.settings.global[level + "Size"] = (30 - i) + "px"; });
  const item = () => plugin.settings.overrides.at(-1);
  await click(".osc-qb-headings");
  await chip("level", "Title");
  await chip("titleSize", "40px");
  await click(apply);
  await chip("level", "H1");
  assert.match(get('[data-field="h1Size"] .osc-qb-hint').textContent, /30px/);
  assert.match(get('[data-field="h1FontFamily"] .osc-qb-hint').textContent, /Inter/);
  const custom = get('[data-field="h1Size"] input');
  for (const size of ["1.4rem", "invalid"]) {
    custom.focus();
    custom.value = size;
    custom.dispatchEvent(new window.Event("input"));
    custom.blur();
    await click(apply);
    await tick();
    assert.equal(item().profile.h1Size, "1.4rem");
  }
  await chip("h1Size", "24px");
  await click(apply);
  await chip("level", "All");
  await chip("allFontFamily", "Georgia");
  await click(apply);
  assert.equal(get('[data-field="level"]').querySelectorAll(".osc-qb-active").length, 8);
  await chip("allSize", "+2px");
  await click(apply);
  levels.forEach((level, i) => {
    assert.equal(item().profile[level + "FontFamily"], georgia);
    assert.equal(item().profile[level + "Size"], i ? (32 - i) + "px" : "26px");
  });
  await chip("allSize", "−2px");
  await click(apply);
  assert.equal(item().profile.h1Size, "24px");
  await chip("allSize", "Reset sizes");
  await chip("allSize", "+2px");
  await chip("level", "H1");
  assert.equal(get(fieldInput("h1Size")).value, "32px");
  await chip("level", "All");
  await chip("allSize", "Reset sizes");
  await click(apply);
  await chip("allFontFamily", "Inherit");
  await click(apply);
  for (const level of levels) {
    assert.equal(item().profile[level + "Size"], "");
    assert.equal(item().profile[level + "FontFamily"], "");
  }
  assert.equal(item().profile.titleSize, "40px");
  assert.equal(item().profile.titleFontFamily, "");
  for (const level of ["Title", "H1", "H2", "H3", "H4", "H5", "H6"]) {
    const font = level.toLowerCase() + "FontFamily", size = level.toLowerCase() + "Size";
    await chip("level", level);
    await chip(font, "Inter");
    await click(apply);
    await chip(size, "20px");
    await click(apply);
    assert.ok(item().modules.headings);
    assert.equal(item().profile[font], inter);
    assert.equal(item().profile[size], "20px");
    await chip(font, "Inherit");
    await click(apply);
    await chip(size, "Inherit");
    await click(apply);
    assert.equal(item().modules.headings, false);
  }
});

test("Rules lists all targets, highlights matches, opens, edits, toggles and deletes", async t => {
  const { plugin, calls, get, doc, command, click, chip } = await setup(t);
  await click(".osc-qb-scope");
  await click(".osc-qb-img");
  await chip("imageWidth", "240px");
  await click(apply);
  const id = plugin.settings.overrides.at(-1).id;
  const rows = () => [...doc.querySelectorAll(".osc-qb-rule")];
  const action = async (index, label) => {
    [...rows()[index].querySelectorAll("button")].find(el => el.textContent === label).click();
    await tick();
  };
  await click(".osc-qb-rules");
  assert.equal(rows().length, 2);
  assert.ok(!rows()[0].matches(".is-match"));
  assert.ok(rows()[1].matches(".is-match"));
  assert.match(rows()[1].querySelector(".osc-qb-summary").textContent, /240px/);
  assert.match(rows()[0].textContent, /Other.md/);
  await action(0, "Open");
  assert.equal(calls.at(-1), "Other.md");
  command("open-quick-rules-overview");
  await action(1, "Disable");
  assert.equal(plugin.settings.overrides[1].enabled, false);
  await action(1, "Enable");
  assert.equal(plugin.settings.overrides[1].enabled, true);
  await action(1, "Edit");
  assert.equal(get(".osc-qb-popover"), null);
  assert.equal(plugin.settings.activeSettingsTab, "overrides");
  assert.ok(plugin.settingTab.expandedOverrides.has(id));
  assert.deepEqual(calls.slice(-2), ["open", "style-controller"]);
  command("open-quick-rules-overview");
  const noticeCount = notices.length;
  await action(1, "Delete");
  assert.equal(notices.length, noticeCount + 1);
  assert.deepEqual(plugin.settings.overrides.map(item => item.id), ["other"]);
  await action(0, "Delete");
  assert.match(get(".osc-qb-popover").textContent, /No customized file or folder rules yet/);
});

test("compact cards filter 21 rules and keep metadata and module edits in one guarded draft", async t => {
  const { plugin, doc, window, get, click, writes } = await setup(t);
  const tab = plugin.settingTab;
  for (let i = 0; i < 20; i++) {
    plugin.settings.overrides.push(record.exports.normalizeOverride({
      id: "r" + i, name: "Project " + i, pattern: "Notes/" + i,
      modules: { baseText: true, boldItalic: false }, profile: { fontFamily: inter }
    }));
  }
  const page = doc.body.createDiv();
  tab.containerEl = tab.pageEl = page;
  tab.app = plugin.app;
  // Exercise the real card, font field, PathSuggest and draft lifecycle in isolation.
  tab.renderBaseTextControls = tab.renderViewsExportControls = () => {};
  tab.display = () => {
    tab.clearScrollableTextFields();
    page.replaceChildren();
    tab.renderOverridesSection(page, false);
  };
  tab.display();
  const input = (selector, value) => {
    const el = get(selector);
    el.value = value;
    el.dispatchEvent(new window.Event("input"));
  };
  const visible = () => page.querySelectorAll(".osc-override-card:not([hidden])");
  assert.equal(visible().length, 21);
  assert.equal(page.querySelectorAll(".osc-override-summary").length, 21);
  assert.equal(tab.drafts.entries.size, 0);
  assert.equal(get(".osc-override-subnav"), null);
  for (const [term, count] of [["folder", 20], ["PROJECT 19", 1], ["Notes/19", 1]]) {
    input(".osc-override-filter", term);
    assert.equal(visible().length, count);
    assert.equal(plugin.settings.overrides.length, 21);
  }
  await click(".osc-override-card:not([hidden]) .osc-override-expand");
  assert.equal(get(".osc-override-subnav .is-enabled").dataset.module, "baseText");
  assert.equal(page.querySelectorAll(".osc-override-subnav button").length, 7);
  assert.equal(tab.pathSuggests.length, 1);
  const name = '[data-name="Name"] input', font = '[data-osc-field="fontFamily"] input';
  const settingsApply = ".osc-section-actions .mod-cta";
  const saved = () => plugin.settings.overrides.at(-1);
  const before = writes.length;
  input(name, "Renamed");
  input(font, "invalid");
  await click('[data-module="images"]');
  assert.equal(get(font), null);
  assert.equal(get(name).value, "Renamed");
  await click(settingsApply);
  assert.equal(writes.length, before);
  assert.equal(saved().name, "Project 19");
  await click('[data-module="baseText"]');
  assert.equal(get(font).value, "invalid");
  const previewFont = () => get(".osc-base-preview").style.getPropertyValue("--osc-override-font-family");
  input(font, georgia);
  assert.equal(previewFont(), georgia);
  assert.equal(saved().profile.fontFamily, inter);
  await click(".osc-override-toolbar button");
  assert.equal(plugin.settings.overrides.length, 21);
  await click(".osc-section-actions button");
  assert.equal(get(name).value, "Project 19");
  assert.equal(get(font).value, inter);
  assert.equal(previewFont(), inter);
  input(name, "Renamed");
  input(font, georgia);
  await click('[data-module="images"]');
  await click(settingsApply);
  assert.equal(writes.length, before + 1);
  assert.equal(saved().profile.fontFamily, georgia);
  const note = doc.body.createDiv();
  plugin.applyNoteProfile(note, "Notes/19/Test.md");
  assert.equal(note.style.getPropertyValue("--osc-override-font-family"), georgia);
  assert.equal(saved().name, "Renamed");
  assert.equal(tab.hasDirtyDrafts(), false);
  await click(".osc-override-toolbar button");
  assert.equal(visible().length, 22);
  assert.ok(page.lastElementChild.querySelector(".osc-override-subnav"));
  plugin.openOverrideInSettings("other");
  assert.ok(page.querySelector('[data-osc-draft="override:other"] .osc-section-actions'));
});

test("matched PDF export uses the override on the scope and its typography probe, then restores the scope", async t => {
  const { plugin, doc, window } = await setup(t);
  const sourcePath = "Other.md";
  const scope = doc.body.createDiv({ cls: "native" });
  const containerEl = scope.createDiv({ cls: "markdown-preview-view" });
  plugin.app.workspace.containerEl = doc.body;
  plugin.app.vault.getAbstractFileByPath = () => ({ path: sourcePath });
  plugin.app.vault.cachedRead = async () => "";
  plugin.app.metadataCache = { getFileCache: () => null };
  plugin.settings.global.pdfMatchLivePreview = "on";
  const rule = plugin.settings.overrides[0];
  rule.modules.baseText = true;
  rule.profile.fontFamily = inter;
  // JSDOM lacks Chromium's iterable CSSStyleDeclaration.
  window.CSSStyleDeclaration.prototype[Symbol.iterator] ??= Array.prototype[Symbol.iterator];
  const computed = window.getComputedStyle.bind(window);
  let probeFont, child;
  window.getComputedStyle = element => {
    if (element.matches(".osc-style-scope:not(.osc-pdf-export)")) {
      probeFont = element.style.getPropertyValue("--osc-override-font-family");
    }
    return computed(element);
  };
  await plugin.stylePdfExport(containerEl, { sourcePath, containerEl, addChild: entry => { child = entry; } });
  assert.equal(probeFont, inter);
  assert.ok(scope.classList.contains("style-controller-override-font-family-active"));
  assert.equal(scope.style.getPropertyValue("--osc-override-font-family"), inter);
  child.onunload();
  assert.equal(scope.className, "native");
  assert.equal(scope.getAttribute("style"), null);
});

const footer = ".osc-qb-footer";
const apply = footer + " .mod-cta";
const revert = footer + " button:first-child";
const fieldInput = field => '[data-field="' + field + '"] input';
function typeValue({ get, window }, field, value) {
  const input = get(fieldInput(field));
  input.focus();
  input.value = value;
  input.dispatchEvent(new window.Event("input", { bubbles: true }));
  return input;
}
function checkFooter({ get }, dirty) {
  const buttons = [...get(footer).querySelectorAll("button")];
  assert.deepEqual(buttons.map(button => [button.textContent, button.disabled]),
    [["Revert", !dirty], ["Apply", !dirty]]);
}

for (const panel of ["text", "headings", "img"]) {
  test(panel + " starts clean and discards only pending edits on dismissal", async t => {
    const ui = await setup(t);
    const { click, get, doc, window, writes } = ui;
    const count = writes.length, messages = notices.length;
    for (const escape of [true, false]) {
      await click(".osc-qb-" + panel);
      checkFooter(ui, false);
      const field = { text: "fontFamily", headings: "allFontFamily", img: "imageWidth" }[panel];
      const el = typeValue(ui, field, panel === "img" ? "60%" : "Palatino");
      el.blur();
      checkFooter(ui, true);
      if (escape) doc.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape" }));
      else doc.body.click();
      await tick();
      assert.equal(get(".osc-qb-popover"), null);
      assert.equal(writes.length, count);
      assert.equal(notices.length, messages + Number(!escape));
    }
    assert.equal(notices.at(-1), "Unapplied style changes were discarded.");
  });
}

test("font suggestions, fallback stacks, native override and Enter share one commit path", async t => {
  const ui = await setup(t);
  const { get, click, writes, window, plugin } = ui;
  await click(".osc-qb-text");
  const box = get(".osc-qb-popover");
  assert.ok(get("#osc-font-suggestions option"));
  for (const [raw, expected] of [
    ["Avenir Next", "Avenir Next, Arial, sans-serif"], ["Georgia, serif", georgia],
    ["'Linux Libertine'", "'Linux Libertine', Georgia, serif"],
    ["JetBrains Mono, monospace", "JetBrains Mono, Menlo, monospace"],
    ["Custom, Arial, sans-serif", "Custom, Arial, sans-serif"], ["InHerit", "inherit"]
  ]) {
    const count = writes.length;
    const previous = plugin.settings.overrides.at(-1).profile.fontFamily;
    const el = typeValue(ui, "fontFamily", raw);
    assert.equal(el.list.id, "osc-font-suggestions");
    assert.ok(el.matches(".is-custom"));
    checkFooter(ui, true);
    assert.equal(writes.length, count);
    assert.equal(plugin.settings.overrides.at(-1).profile.fontFamily, previous);
    if (raw === "Avenir Next") el.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter" }));
    else await click(apply);
    await tick();
    assert.equal(writes.length, count + 1);
    assert.equal(writes.at(-1).overrides.at(-1).profile.fontFamily, expected);
    assert.equal(el.value, expected);
    assert.equal(el.matches(".is-custom"), expected !== georgia);
    assert.equal(get(".osc-qb-popover"), box);
    checkFooter(ui, false);
  }
});

test("Revert restores custom values, color and chips without writing", async t => {
  const ui = await setup(t);
  const { chip, click, get, writes } = ui;
  await click(".osc-qb-text");
  typeValue(ui, "fontFamily", "Palatino");
  typeValue(ui, "textColor", "#123456");
  await chip("textWeight", "500");
  await click(apply);
  const count = writes.length;
  await chip("fontFamily", "System");
  await chip("textColor", "Clear");
  typeValue(ui, "backgroundColor", "#ff9933");
  await chip("textWeight", "400");
  await click(revert);
  checkFooter(ui, false);
  assert.equal(get(fieldInput("fontFamily")).value, "Palatino, Georgia, serif");
  assert.equal(get(fieldInput("textColor")).value, "#123456");
  assert.ok(get('[data-field="backgroundColor"] button').disabled);
  assert.equal(get('[data-field="textWeight"] [aria-pressed=true]').textContent, "500");
  assert.equal(writes.length, count);
});

test("heading drafts span levels, nudge unsaved sizes and revert together", async t => {
  const ui = await setup(t);
  const { click, chip, get, writes, doc } = ui;
  await click(".osc-qb-headings");
  const count = writes.length;
  const dots = () => [...doc.querySelectorAll('[data-field="level"] .osc-qb-active')].map(el => el.textContent);
  for (const action of [revert, apply]) {
    await chip("level", "H1");
    typeValue(ui, "h1FontFamily", "Avenir Next");
    await chip("level", "H2");
    typeValue(ui, "h2Size", "23px");
    assert.deepEqual(dots(), ["All", "H1", "H2"]);
    await chip("level", "All");
    await chip("allSize", "+2px");
    await chip("level", "H2");
    assert.equal(get(fieldInput("h2Size")).value, "25px");
    await chip("level", "H1");
    assert.equal(get(fieldInput("h1FontFamily")).value, "Avenir Next");
    assert.equal(writes.length, count);
    await click(action);
    checkFooter(ui, false);
    if (action === revert) {
      assert.deepEqual(dots(), []);
      assert.equal(get(fieldInput("h1FontFamily")).value, "");
      assert.equal(writes.length, count);
    }
  }
  assert.equal(writes.length, count + 1);
  const profile = writes.at(-1).overrides.at(-1).profile;
  assert.equal(profile.h1FontFamily, "Avenir Next, Arial, sans-serif");
  assert.equal(profile.h2Size, "25px");
  assert.ok(profile.h6Size);
});

test("invalid input remains editable and blocks the entire panel until fixed or reverted", async t => {
  const ui = await setup(t);
  const { click, chip, get, writes, plugin } = ui;
  const count = writes.length;
  for (const [panel, field, bad] of [
    ["text", "fontFamily", ["'Broken", "Bad; color:red", "Bad{}", "A,,B"]],
    ["img", "imageWidth", ["url(bad)", "-5px"]],
    ["headings", "titleSize", ["oops", "1px;"]]
  ]) {
    await click(".osc-qb-" + panel);
    if (panel === "headings") await chip("level", "Title");
    if (panel === "img") await chip("imageAlignment", "Right");
    for (const raw of bad) {
      const el = typeValue(ui, field, raw);
      assert.equal(get(".osc-qb-error").textContent, "");
      await click(apply);
      assert.ok(get(".osc-qb-error").textContent);
      assert.equal(el.value, raw);
      assert.equal(plugin.settings.overrides.length, 1);
      checkFooter(ui, true);
    }
    await click(revert);
    assert.equal(get(".osc-qb-error").textContent, "");
    checkFooter(ui, false);
  }
  assert.equal(writes.length, count);
});

test("Img keeps a guarded or failed draft available for a single retry", async t => {
  const ui = await setup(t);
  const { plugin, writes, click, chip, get } = ui;
  const count = writes.length;
  await click(".osc-qb-img");
  const width = typeValue(ui, "imageWidth", "65%");
  assert.ok(width.matches(".is-custom"));
  await chip("imageAlignment", "Center");
  await chip("imageRespectExplicitSize", "On");
  plugin.settingTab.blockIfDirty = action => action === "change overrides";
  await click(apply);
  assert.match(get(".osc-qb-error").textContent, /Settings/);
  plugin.settingTab.blockIfDirty = () => false;
  const save = plugin.saveData;
  plugin.saveData = async () => { throw new Error("write failed"); };
  await click(apply);
  assert.match(get(".osc-qb-error").textContent, /save/);
  assert.equal(plugin.settings.overrides.length, 1);
  assert.equal(writes.length, count);
  assert.equal(width.value, "65%");
  checkFooter(ui, true);
  plugin.saveData = save;
  get(apply).click();
  get(apply).click();
  await tick();
  checkFooter(ui, false);
  assert.equal(writes.length, count + 1);
  const profile = writes.at(-1).overrides.at(-1).profile;
  assert.equal(profile.imageWidth, "65%");
  assert.equal(profile.imageAlignment, "center");
  assert.equal(profile.imageRespectExplicitSize, "on");
});

test("legacy settings seed removable presets once and preserve empty lists, profiles and unknown settings", () => {
  const { normalizeSettings } = record.exports;
  const legacy = normalizeSettings({ schemaVersion: 9, global: { fontFamily: inter }, extra: "keep" });
  assert.deepEqual(legacy.fontPresets.map(p => p.label), ["Georgia", "Times", "Inter", "Mono"]);
  legacy.fontPresets.length = 0;
  const saved = normalizeSettings(JSON.parse(JSON.stringify(legacy)));
  assert.deepEqual(saved.fontPresets, []);
  assert.equal(saved.global.fontFamily, inter);
  assert.equal(saved.extra, "keep");
  const custom = { label: " Book ", value: "Linux Libertine" };
  assert.deepEqual(normalizeSettings({ fontPresets: [
    null, {}, { label: "system", value: inter }, { label: " Inherit ", value: georgia },
    { label: "Bad", value: "Bad; color:red" }, custom, custom
  ] }).fontPresets, [{ label: "Book", value: "Linux Libertine, Georgia, serif" }]);
});

function presetButton(root, label) {
  const button = [...root.querySelectorAll("button")].find(el => el.textContent === label);
  assert.ok(button, label);
  return button;
}

test("shared picker saves independently, synchronizes Settings and Quick Bar and confirms every removal", async t => {
  const { plugin, doc, window, click, get, writes, chip } = await setup(t);
  const tab = plugin.settingTab;
  tab.containerEl = doc.body.createDiv();
  const heading = new Setting(tab.containerEl), explorer = new Setting(tab.containerEl);
  const draft = { h1FontFamily: "", fontFamily: "" };
  let previews = 0;
  tab.updateDraftPreview = () => previews++;
  tab.addFontControl(heading, draft, "h1FontFamily", "Font");
  tab.addDirectFontControl(explorer, draft, "fontFamily", "Font", () => previews++);
  await click(".osc-qb-text");
  const row = get('[data-field="fontFamily"] .osc-qb-row');
  const editor = get(".osc-qb-popover .osc-preset-editor");
  const context = el => el.dispatchEvent(new window.MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
  for (const label of ["Inherit", "System"]) {
    context(presetButton(row, label));
    assert.equal(editor.childElementCount, 0);
  }
  const before = writes.length;
  presetButton(row, "+").click();
  const [font, name] = editor.querySelectorAll("input");
  font.value = "Avenir Next";
  name.value = "SYSTEM";
  presetButton(editor, "Add").click();
  assert.match(editor.textContent, /unique/);
  name.value = "Book";
  font.value = "Bad; color:red";
  presetButton(editor, "Add").click();
  assert.equal(writes.length, before);
  font.value = "Avenir Next";
  presetButton(editor, "Add").click();
  await tick();
  const stack = "Avenir Next, Arial, sans-serif";
  assert.equal(writes.length, before + 1);
  assert.equal(writes.at(-1).overrides.length, 1);
  assert.deepEqual(record.exports.normalizeSettings(writes.at(-1)).fontPresets.at(-1), { label: "Book", value: stack });
  assert.equal(presetButton(row, "Book").getAttribute("aria-pressed"), "true");
  context(presetButton(row, "Georgia"));
  presetButton(editor, "Cancel").click();
  assert.equal(writes.length, before + 1);
  context(presetButton(row, "Georgia"));
  presetButton(editor, "Remove").click();
  await tick();
  assert.doesNotMatch(tab.containerEl.textContent, /Georgia/);
  for (const setting of [heading, explorer]) presetButton(setting.controlEl, "Book").click();
  assert.deepEqual(draft, { h1FontFamily: stack, fontFamily: stack });
  assert.equal(previews, 2);
  await click(".osc-qb-headings");
  await chip("allFontFamily", "Book");
  const touchEditor = get(".osc-qb-popover .osc-preset-editor");
  await chip("allFontFamily", "+");
  presetButton(touchEditor, "Remove…").click();
  assert.doesNotMatch(touchEditor.textContent, /Inherit|System/);
  presetButton(touchEditor, "Book").click();
  assert.equal(writes.length, before + 2);
  presetButton(touchEditor, "Remove").click();
  await tick();
  assert.equal(writes.length, before + 3);
  assert.doesNotMatch(get(".osc-qb-popover").textContent, /Book/);
  assert.equal(get(fieldInput("allFontFamily")).value, stack);
  assert.equal(draft.h1FontFamily, stack);
  assert.equal(plugin.fontPresets.views.size, 3);
  plugin.onunload();
  assert.equal(plugin.fontPresets.views.size, 0);
  assert.equal(get(".osc-qb-popover"), null);
});

test("Settings can restore a starter after a failed save without changing the draft prematurely", async t => {
  const { plugin, doc, writes } = await setup(t);
  plugin.settings.fontPresets = [];
  const tab = plugin.settingTab;
  tab.containerEl = doc.body.createDiv();
  const setting = new Setting(tab.containerEl);
  const draft = { titleFontFamily: inter };
  tab.addDirectFontControl(setting, draft, "titleFontFamily", "Font");
  const root = setting.controlEl;
  presetButton(root, "+").click();
  root.querySelector(".osc-preset-editor input").value = "Georgia";
  const save = plugin.saveData;
  plugin.saveData = async () => { throw new Error("offline"); };
  presetButton(root, "Add").click();
  await tick();
  assert.deepEqual(plugin.settings.fontPresets, []);
  assert.equal(draft.titleFontFamily, inter);
  plugin.saveData = save;
  presetButton(root, "Add").click();
  await tick();
  assert.equal(draft.titleFontFamily, georgia);
  assert.deepEqual(writes.at(-1).fontPresets, [{ label: "Georgia", value: georgia }]);
  tab.hide();
  assert.equal(plugin.fontPresets.views.size, 0);
});

test("Inherit excludes the edited rule, honors folder and global fields, then reads live native styles", async t => {
  const { plugin, views, click, chip, get, doc } = await setup(t);
  const { settings } = plugin;
  const native = '"Native Book", Arial, sans-serif';
  const note = views[0].contentEl.createDiv({ cls: "cm-content" });
  const bodyStyles = { "--font-text": native, "font-weight": "350" };
  note.setCssProps(bodyStyles);
  const heading = note.createEl("h1");
  const headingStyles = { "font-family": "Cambria, Georgia, serif", "font-size": "29px" };
  heading.setCssProps(headingStyles);
  Object.assign(settings.global, { fontFamily: georgia, h1FontFamily: inter, h1Size: "22px" });
  const folder = { id: "parent", enabled: true, type: "folder", pattern: "Work",
    modules: { baseText: true, headings: true },
    profile: { fontFamily: inter, h1FontFamily: georgia, textWeight: "550", h1Size: "2rem" } };
  const file = { ...folder, id: "child", type: "file", pattern: "Work/Note.md",
    profile: { fontFamily: georgia, h1FontFamily: inter, textWeight: "900", h1Size: "40px" } };
  settings.overrides.push(folder, file);
  const check = (field, label, full = label) => {
    const root = get('[data-field="' + field + '"]');
    const hint = root.querySelector(".osc-qb-hint");
    assert.equal(hint.textContent, "Inherit · " + label);
    assert.equal(hint.title, full);
    assert.equal(presetButton(root, "Inherit").title, full);
  };
  await click(".osc-qb-text");
  check("fontFamily", "Inter", inter);
  check("textWeight", "550");
  await click(".osc-qb-headings");
  await chip("level", "H1");
  check("h1FontFamily", "Georgia", georgia);
  check("h1Size", "2rem");
  const tab = plugin.settingTab;
  tab.containerEl = doc.body.createDiv();
  const draft = tab.getOverrideContext(file).value.profile;
  const setting = new Setting(tab.containerEl);
  tab.addFontControl(setting, draft, "h1FontFamily", "");
  assert.equal(setting.controlEl.querySelector(".osc-inherit-hint").title, georgia);
  folder.enabled = false;
  await click(".osc-qb-text");
  check("fontFamily", "Native Book", native);
  check("textWeight", "350");
  await click(".osc-qb-headings");
  await chip("level", "H1");
  check("h1FontFamily", "Inter", inter);
  check("h1Size", "22px");
  settings.global.h1FontFamily = settings.global.h1Size = "";
  await chip("level", "H2");
  await chip("level", "H1");
  check("h1FontFamily", "Cambria", heading.style.fontFamily);
  check("h1Size", "29px");
});

test("numeric preset settings normalize, deduplicate and preserve intentional empty lists", () => {
  const { normalizeSettings } = record.exports;
  const settings = normalizeSettings({ schemaVersion: 9,
    weightPresets: [1, "001", 1000, 1001, 0, -1, "bold", "1.5", null],
    sizePresets: ["1.50rem", "1.5rem", "0px", "-1em", "12pt", "2em", "120%", "16PX", "12vw", "1px;"]
  });
  assert.deepEqual(settings.weightPresets, ["1", "1000"]);
  assert.deepEqual(settings.sizePresets, ["1.5rem", "12pt", "2em", "120%", "16px"]);
  for (const key of ["weightPresets", "sizePresets"]) {
    assert.deepEqual(normalizeSettings({ [key]: [] })[key], []);
    assert.ok(normalizeSettings({ schemaVersion: 9 })[key].length >= 4);
  }
});

test("custom weight validates before writing, reverts and applies independently of presets", async t => {
  const ui = await setup(t);
  const { click, writes, get } = ui;
  await click(".osc-qb-text");
  const before = writes.length;
  for (const value of ["0", "1001", "bold", "1.5", "5e2", "0x10"]) {
    typeValue(ui, "textWeight", value);
    await click(apply);
    assert.match(get(".osc-qb-error").textContent, /1000/);
    assert.equal(writes.length, before);
  }
  for (const value of ["1", "450", "1000"]) {
    typeValue(ui, "textWeight", value);
    await click(apply);
    assert.equal(writes.at(-1).overrides.at(-1).profile.textWeight, value);
  }
  typeValue(ui, "textWeight", "300");
  await click(revert);
  assert.equal(get(fieldInput("textWeight")).value, "1000");
});

for (const size of [false, true]) {
  const field = size ? "h1Size" : "textWeight";
  const key = size ? "sizePresets" : "weightPresets";
  const starter = size ? "16px" : "400";
  const custom = size ? "1.25rem" : "450";
  test(field + " presets sync live, confirm removal both ways and detach", async t => {
    const { plugin, click, chip, window, get, writes, doc } = await setup(t);
    const tab = plugin.settingTab;
    tab.containerEl = doc.body.createDiv();
    const setting = new Setting(tab.containerEl);
    const draft = { [field]: "" };
    if (size) tab.addSizeControl(setting, draft, field, "20px");
    else tab.addWeightControl(setting, draft, field, "");
    await click(size ? ".osc-qb-headings" : ".osc-qb-text");
    if (size) await chip("level", "H1");
    const root = get('[data-field="' + field + '"]');
    const editor = root.querySelector(".osc-preset-editor");
    const press = label => presetButton(editor, label).click();
    const context = label => presetButton(root, label).dispatchEvent(new window.MouseEvent("contextmenu", { bubbles: true }));
    context("Inherit");
    assert.equal(editor.childElementCount, 0);
    await chip(field, "+");
    assert.equal(editor.querySelectorAll("input").length, 1);
    const input = editor.querySelector("input");
    if (size) {
      const select = editor.querySelector("select");
      assert.deepEqual([...select.options].map(o => o.value), ["px", "rem", "em", "%", "pt"]);
      select.value = "rem";
    }
    const before = writes.length;
    for (const invalid of ["", "-1", "0", "bad", size ? "12px" : "1001"]) {
      input.value = invalid;
      press("Add");
      assert.ok(editor.querySelector('[role="alert"]').textContent);
      assert.equal(writes.length, before);
    }
    input.value = size ? "1.25" : "450";
    press("Add");
    await tick();
    assert.equal(writes.at(-1)[key].at(-1), custom);
    assert.equal(get(fieldInput(field)).value, custom);
    assert.equal(draft[field], "");
    assert.ok(presetButton(setting.controlEl, custom));
    await click(revert);
    assert.equal(get(fieldInput(field)).value, "");
    await chip(field, custom);
    await click(apply);
    context(starter);
    press("Cancel");
    assert.ok(plugin.settings[key].includes(starter));
    context(starter);
    press("Remove");
    await tick();
    assert.ok(!plugin.settings[key].includes(starter));
    assert.ok(!setting.controlEl.textContent.includes(starter));
    await chip(field, "+");
    editor.querySelector("input").value = size ? "16" : "400";
    press("Add");
    await tick();
    assert.equal(writes.at(-1)[key].at(-1), starter);
    await chip(field, "+");
    press("Remove…");
    assert.doesNotMatch(editor.textContent, /Inherit/);
    press(custom);
    assert.ok(plugin.settings[key].includes(custom));
    press("Remove");
    await tick();
    assert.ok(!writes.at(-1)[key].includes(custom));
    assert.equal(writes.at(-1).overrides.at(-1).profile[field], custom);
    assert.equal(plugin[key].views.size, 2);
    await click(".osc-qb-img");
    assert.equal(plugin[key].views.size, 1);
    plugin.onunload();
    assert.equal(plugin[key].views.size, 0);
  });
}

test("native fallback ignores the applied font class and restores scope, with per-level mixed tooltips", async t => {
  const { plugin, views, doc, click, get } = await setup(t);
  const view = views[0];
  const scope = view.containerEl;
  scope.className = "osc-style-scope style-controller-override-font-family-active sample";
  const original = scope.className;
  const content = view.contentEl.createDiv({ cls: "cm-content" });
  const computed = doc.defaultView.getComputedStyle.bind(doc.defaultView);
  doc.defaultView.getComputedStyle = element => {
    const style = computed(element);
    if (element === content) {
      const overridden = scope.classList.contains("style-controller-override-font-family-active");
      style.setProperty("--font-text", overridden ? inter : '"Native Serif", Cambria, serif');
    }
    return style;
  };
  plugin.settings.overrides.push({ type: "file", pattern: view.file.path, enabled: true,
    modules: { baseText: true }, profile: { fontFamily: inter } });
  await click(".osc-qb-text");
  assert.equal(get('[data-field="fontFamily"] .osc-qb-hint').textContent, "Inherit · Native Serif");
  assert.equal(scope.className, original);
  plugin.settings.global.h2FontFamily = georgia;
  await click(".osc-qb-headings");
  const mixed = get('[data-field="allFontFamily"] .osc-qb-hint');
  assert.equal(mixed.textContent, "Inherit · Mixed");
  assert.match(mixed.title, /H1 · Inter, Arial, sans-serif\nH2 · Georgia, 'Times New Roman', serif/);
  assert.equal(scope.className, original);
});

test("failed numeric saves roll back and a late save cannot select a detached preset", async t => {
  const { plugin, click, get, chip } = await setup(t);
  await click(".osc-qb-text");
  await chip("textWeight", "+");
  const editor = get('[data-field="textWeight"] .osc-preset-editor');
  const input = get('[data-field="textWeight"] > input');
  editor.querySelector("input").value = "455";
  plugin.saveData = async () => { throw new Error("write failed"); };
  presetButton(editor, "Add").click();
  await tick();
  assert.ok(!plugin.settings.weightPresets.includes("455"));
  assert.equal(input.value, "");
  let finish;
  plugin.saveData = () => new Promise(resolve => { finish = resolve; });
  presetButton(editor, "Add").click();
  await tick();
  await click(".osc-qb-img");
  finish();
  await tick();
  assert.equal(input.value, "");
  assert.equal(plugin.weightPresets.views.size, 0);
  assert.equal(plugin.settings.weightPresets.at(-1), "455");
});

test("only one inline preset confirmation or add editor stays open at a time", async t => {
  const { doc, click, get } = await setup(t);
  const context = (field, label) => {
    const button = presetButton(get(`[data-field="${field}"] .osc-qb-row`), label);
    button.dispatchEvent(new doc.defaultView.MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
  };
  await click(".osc-qb-text");
  const fontEditor = get('[data-field="fontFamily"] .osc-preset-editor');
  const weightEditor = get('[data-field="textWeight"] .osc-preset-editor');
  context("fontFamily", "Inter");
  assert.match(fontEditor.textContent, /Remove “Inter”/);
  assert.equal(weightEditor.textContent, "");
  context("textWeight", "500");
  assert.equal(fontEditor.textContent, "");
  assert.match(weightEditor.textContent, /Remove “500”/);
  presetButton(get('[data-field="fontFamily"] .osc-qb-row'), "+").click();
  assert.equal(weightEditor.textContent, "");
  assert.ok(fontEditor.querySelector("input"));
  presetButton(get('[data-field="textWeight"] .osc-qb-row'), "400").click();
  assert.equal(fontEditor.textContent, "");
  assert.equal(weightEditor.textContent, "");
  await click(".osc-qb-headings");
  presetButton(get('[data-field="level"] .osc-qb-row'), "H1").click();
  const hFontEditor = get('[data-field="h1FontFamily"] .osc-preset-editor');
  const hSizeEditor = get('[data-field="h1Size"] .osc-preset-editor');
  context("h1FontFamily", "Georgia");
  assert.match(hFontEditor.textContent, /Remove “Georgia”/);
  context("h1Size", "24px");
  assert.equal(hFontEditor.textContent, "");
  assert.match(hSizeEditor.textContent, /Remove “24px”/);
});

test("preset menus switch, toggle and yield to the first click without moving its target on press", async t => {
  const { window, get, click } = await setup(t);
  await click(".osc-qb-text");
  const weight = get('[data-field="textWeight"] .osc-qb-row');
  const font = get('[data-field="fontFamily"] .osc-qb-row');
  const box = get(".osc-qb-popover");
  const open = () => box.querySelectorAll(".osc-preset-editor:not(:empty)");
  const menu = target => {
    const event = new window.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2 });
    assert.equal(target.dispatchEvent(event), false);
  };
  const six = presetButton(weight, "600");
  presetButton(weight, "500").click();
  for (const label of ["600", "400", "500", "700", "700"]) {
    const target = presetButton(weight, label);
    const toggle = open()[0]?.textContent.includes("“" + label + "”");
    menu(target);
    assert.equal(open().length, toggle ? 0 : 1);
    if (!toggle) assert.ok(open()[0].textContent.includes("“" + label + "”"));
    assert.equal(weight.querySelector('[aria-pressed=true]').textContent, "500");
  }
  for (const target of [presetButton(weight, "Inherit"), presetButton(font, "System"), presetButton(font, "+"), box]) {
    menu(six);
    menu(target);
    assert.equal(open().length, 0);
  }
  for (const label of ["400", "600", "700", "Inherit"]) {
    menu(six);
    if (label === "700") menu(presetButton(font, "Inter"));
    const target = presetButton(weight, label);
    assert.equal(target.dispatchEvent(new window.MouseEvent("mousedown", { bubbles: true, cancelable: true })), false);
    assert.equal(open().length, 1);
    target.dispatchEvent(new window.MouseEvent("mouseup", { bubbles: true }));
    target.click();
    assert.equal(target.getAttribute("aria-pressed"), "true");
    assert.equal(open().length, 0);
  }
});

test("Escape peels off the inline editor before closing a dirty popover", async t => {
  const { doc, window, get, click, chip } = await setup(t);
  await click(".osc-qb-text");
  await chip("textWeight", "500");
  const box = get(".osc-qb-popover");
  const escape = (repeat = false) => doc.activeElement.dispatchEvent(
    new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true, repeat }));
  for (const label of ["+", "Inter"]) {
    const trigger = presetButton(get('[data-field="fontFamily"] .osc-qb-row'), label);
    if (label === "+") trigger.click();
    else trigger.dispatchEvent(new window.MouseEvent("contextmenu", { bubbles: true }));
    assert.ok(box.querySelector(".osc-preset-editor:not(:empty)"));
    escape();
    escape(true);
    assert.equal(doc.activeElement, trigger);
    assert.equal(box.querySelector(".osc-preset-editor:not(:empty)"), null);
    assert.equal(get(fieldInput("textWeight")).value, "500");
    assert.equal(get(apply).disabled, false);
  }
  escape();
  assert.equal(box.isConnected, false);
});

test("other popover controls dismiss inline editors and still act on the draft", async t => {
  const { get, click, chip, window } = await setup(t);
  await click(".osc-qb-text");
  const box = get(".osc-qb-popover");
  const closed = () => assert.equal(box.querySelector(".osc-preset-editor:not(:empty)"), null);
  await chip("textWeight", "500");
  for (const selector of [".osc-qb-fields", '[data-field="textWeight"] > input', 'input[type="color"]', revert]) {
    await chip("fontFamily", "+");
    await click(selector);
    closed();
  }
  assert.equal(get(fieldInput("textWeight")).value, "");
  const color = get('[data-field="textColor"] input');
  color.value = "#abcdef";
  color.dispatchEvent(new window.Event("input"));
  await chip("fontFamily", "+");
  await chip("textColor", "Clear");
  closed();
  assert.equal(color.value, "#000000");
  await chip("textWeight", "500");
  presetButton(get('[data-field="fontFamily"] .osc-qb-row'), "Inter")
    .dispatchEvent(new window.MouseEvent("contextmenu", { bubbles: true }));
  await click(apply);
  closed();
  assert.equal(get(apply).disabled, true);
  assert.equal(get(fieldInput("textWeight")).value, "500");
  await click(".osc-qb-headings");
  await chip("allFontFamily", "+");
  await chip("level", "H2");
  assert.ok(get('[data-field="h2Size"]'));
  assert.equal(get(".osc-qb-popover").querySelector(".osc-preset-editor:not(:empty)"), null);
});

test("Settings right-click and Escape follow the same preset rules", async t => {
  const { plugin, doc, window } = await setup(t);
  const tab = plugin.settingTab;
  tab.containerEl = doc.body.createDiv();
  const setting = new Setting(tab.containerEl);
  const draft = { textWeight: "500" };
  tab.addWeightControl(setting, draft, "textWeight", "");
  const row = setting.controlEl.querySelector(".osc-preset-row");
  const editor = setting.controlEl.querySelector(".osc-preset-editor");
  const menu = label => assert.equal(presetButton(row, label).dispatchEvent(
    new window.MouseEvent("contextmenu", { bubbles: true, cancelable: true })), false);
  menu("600");
  menu("Inherit");
  assert.equal(editor.childElementCount, 0);
  menu("600");
  menu("700");
  assert.match(editor.textContent, /Remove “700”/);
  presetButton(row, "400").click();
  assert.equal(draft.textWeight, "400");
  assert.equal(editor.childElementCount, 0);
  presetButton(row, "+").click();
  editor.querySelector("input").dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  assert.equal(editor.childElementCount, 0);
  assert.equal(doc.activeElement, presetButton(row, "+"));
});

test("a late preset save respects a newer selection and confirmation", async t => {
  const { plugin, click, chip, window, get } = await setup(t);
  await click(".osc-qb-text");
  await chip("textWeight", "+");
  const root = get('[data-field="textWeight"]');
  const editor = root.querySelector(".osc-preset-editor");
  editor.querySelector("input").value = "455";
  let finish;
  plugin.saveData = () => new Promise(resolve => { finish = resolve; });
  presetButton(editor, "Add").click();
  await chip("textWeight", "700");
  presetButton(root, "600").dispatchEvent(new window.MouseEvent("contextmenu", { bubbles: true }));
  finish();
  await tick();
  assert.equal(presetButton(root, "700").getAttribute("aria-pressed"), "true");
  assert.match(editor.textContent, /Remove “600”/);
  assert.ok(presetButton(root, "455"));
});
