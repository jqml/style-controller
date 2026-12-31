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
compileFunction(bundle.outputFiles[0].text, ["module", "require", "document"])(record, () => obsidian, { fonts: { check: () => true }, getElementById: () => ({}) });
const { default: Plugin, normalizeInterfaceSettings, DEFAULT_INTERFACE_SETTINGS } = record.exports;
const tick = () => new Promise(resolve => globalThis.setImmediate(resolve));

async function setup(t, visible = true, ready = false) {
  const { window } = new JSDOM("<body></body>");
  const doc = window.document;
  const proto = window.HTMLElement.prototype;
  proto.createEl = function(tag, options = {}) {
    const el = doc.createElement(tag);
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
    assert.equal(section.getBadge(view), "Style · Folder");
    assert.equal(calls.at(-1), "style-controller");
    await click(".osc-qb-scope");
    await click(".osc-qb-text");
    await chip("textWeight", "500");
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
      if (enter) el.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter" }));
      else el.blur();
      await tick();
    };
    if (scope === "folder") await click(".osc-qb-scope");
    assert.ok(get(".osc-qb-reset").disabled);
    await click(".osc-qb-img");
    await input("url(bad)");
    await chip("imageWidth", "Inherit");
    assert.equal(plugin.settings.overrides.length, 1);
    await chip("imageWidth", "500px");
    assert.match(item().id, /^qb-/);
    assert.equal(item().type, scope);
    assert.equal(item().pattern, scope === "folder" ? "Work" : "Work/Note.md");
    assert.ok(get(".osc-qb-scope.osc-qb-active"));
    assert.ok(get(".osc-qb-img.osc-qb-active"));
    await chip("imageWidth", "Inherit");
    assert.equal(item().modules.images, false);
    item().enabled = false;
    await input("60%", true);
    assert.ok(item().enabled && item().modules.images);
    await chip("imageAlignment", "Center");
    await chip("imageRespectExplicitSize", "Off");
    await click(".osc-qb-text");
    await input("invalid");
    assert.equal(item().profile.fontFamily, "");
    await input("Custom, Arial, serif", true);
    assert.equal(item().profile.fontFamily, "Custom, Arial, serif");
    await chip("fontFamily", "Georgia");
    for (const field of ["textColor", "backgroundColor"]) {
      const color = get('[data-field="' + field + '"] input');
      color.value = "#123456";
      color.dispatchEvent(new window.Event("change"));
      await tick();
      assert.equal(item().profile[field], "#123456");
    }
    await chip("textWeight", "500");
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
      assert.equal(item().profile[field], "");
    }
    assert.equal(item().modules.baseText, false);
    await chip("fontFamily", "Georgia");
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
  await click(".osc-qb-text");
  await chip("fontFamily", "Inter");
  await chip("fontFamily", "Inherit");
  assert.equal(plugin.settings.overrides.length, 2);
  const item = plugin.settings.overrides.at(-1);
  assert.equal(item.id, "existing");
  assert.equal(item.profile.imageWidth, "240px");
  assert.equal(item.profile.imageAlignment, "left");
  assert.equal(item.profile.lineHeight, "24px");
  assert.ok(item.modules.baseText);
});

test("All edits six headings relative to effective sizes and leaves Title alone", async t => {
  const { plugin, click, chip, get } = await setup(t);
  plugin.settings.global.h1FontFamily = inter;
  const levels = ["h1", "h2", "h3", "h4", "h5", "h6"];
  levels.forEach((level, i) => { plugin.settings.global[level + "Size"] = (30 - i) + "px"; });
  const item = () => plugin.settings.overrides.at(-1);
  await click(".osc-qb-headings");
  await chip("level", "Title");
  await chip("titleSize", "40px");
  await chip("level", "H1");
  assert.match(get('[data-field="h1Size"] .osc-qb-hint').textContent, /30px/);
  assert.match(get('[data-field="h1FontFamily"] .osc-qb-hint').textContent, /Inter/);
  const custom = get('[data-field="h1Size"] input');
  for (const size of ["1.4rem", "invalid"]) {
    custom.focus();
    custom.value = size;
    custom.blur();
    await tick();
    assert.equal(item().profile.h1Size, "1.4rem");
  }
  await chip("h1Size", "24px");
  await chip("level", "All");
  await chip("allFontFamily", "Georgia");
  assert.equal(get('[data-field="level"]').querySelectorAll(".osc-qb-active").length, 8);
  await chip("allSize", "+2px");
  levels.forEach((level, i) => {
    assert.equal(item().profile[level + "FontFamily"], georgia);
    assert.equal(item().profile[level + "Size"], i ? (32 - i) + "px" : "26px");
  });
  await chip("allSize", "−2px");
  assert.equal(item().profile.h1Size, "24px");
  await chip("allSize", "Reset sizes");
  await chip("allFontFamily", "Inherit");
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
    await chip(size, "20px");
    assert.ok(item().modules.headings);
    assert.equal(item().profile[font], inter);
    assert.equal(item().profile[size], "20px");
    await chip(font, "Inherit");
    await chip(size, "Inherit");
    assert.equal(item().modules.headings, false);
  }
});

test("Rules lists all targets, highlights matches, opens, edits, toggles and deletes", async t => {
  const { plugin, calls, get, doc, command, click, chip } = await setup(t);
  await click(".osc-qb-scope");
  await click(".osc-qb-img");
  await chip("imageWidth", "240px");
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
  tab.renderSectionPreview = tab.renderBaseTextControls = tab.renderViewsExportControls = () => {};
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
  const apply = ".osc-section-actions .mod-cta";
  const saved = () => plugin.settings.overrides.at(-1);
  const before = writes.length;
  input(name, "Renamed");
  input(font, "invalid");
  await click('[data-module="images"]');
  assert.equal(get(font), null);
  assert.equal(get(name).value, "Renamed");
  await click(apply);
  assert.equal(writes.length, before);
  assert.equal(saved().name, "Project 19");
  await click('[data-module="baseText"]');
  assert.equal(get(font).value, "invalid");
  input(font, georgia);
  await click(".osc-override-toolbar button");
  assert.equal(plugin.settings.overrides.length, 21);
  await click(".osc-section-actions button");
  assert.equal(get(name).value, "Project 19");
  assert.equal(get(font).value, inter);
  input(name, "Renamed");
  input(font, georgia);
  await click('[data-module="images"]');
  await click(apply);
  assert.equal(writes.length, before + 1);
  assert.equal(saved().profile.fontFamily, georgia);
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
