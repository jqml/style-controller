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
const notices = [];
const obsidian = {
  Plugin: Stub, MarkdownView: Stub, MarkdownRenderChild: Stub, Modal: Stub,
  PluginSettingTab: Stub, normalizePath: value => value,
  Notice: class { constructor(message) { notices.push(message); } }
};
compileFunction(bundle.outputFiles[0].text, ["module", "require"])(record, () => obsidian);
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
  proto.createDiv = function(options) { return this.createEl("div", options); };
  proto.createSpan = function(options) { return this.createEl("span", options); };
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
    workspace: {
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
    await click(".osc-qb-view");
    await chip("paragraphSpacing", "Document");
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
  await click(".osc-qb-hide");
  assert.equal(count(), 0);
  assert.equal(writes.at(-1).interface.quickBarVisible, false);
  command("open-quick-style-panel");
  await click(".osc-qb-popover > button");
  assert.deepEqual(calls, ["open", "style-controller"]);
});

for (const scope of ["file", "folder"]) {
  test(scope + " isolated edits, inheritance, validation and reset", async t => {
    const { get, click, chip, plugin, renders, window, writes, views } = await setup(t);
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
    await click(".osc-qb-view");
    const start = renders();
    await chip("paragraphSpacing", "Paragraphs");
    await chip("preserveExtraBlankLines", "On");
    assert.ok(renders() >= start + 2);
    await chip("pdfMatchLivePreview", "Off");
    await chip("lineHeight", "1.4");
    await input("-1");
    assert.equal(item().profile.lineHeight, "1.4");
    await input("1.75", true);
    await click(".osc-qb-style");
    for (const field of ["textColor", "backgroundColor", "italicColor"]) {
      const color = get('[data-field="' + field + '"] input');
      color.value = "#123456";
      color.dispatchEvent(new window.Event("change"));
      await tick();
      assert.equal(item().profile[field], "#123456");
    }
    await chip("textWeight", "500");
    await chip("boldWeight", "700");
    const expected = {
      imageWidth: "60%", imageAlignment: "center", imageRespectExplicitSize: "off",
      paragraphSpacing: "matched", preserveExtraBlankLines: "on", pdfMatchLivePreview: "off",
      lineHeight: "1.75", lineHeightUnit: "unitless", lineHeightValue: "1.75",
      textWeight: "500", boldWeight: "700", italicColor: "#123456",
      textColor: "#123456", backgroundColor: "#123456"
    };
    const profile = plugin.getProfileForPath(views[0].file.path).profile;
    for (const [key, value] of Object.entries(expected)) {
      assert.equal(profile[key], value, key);
      assert.equal(writes.at(-1).overrides.at(-1).profile[key], value);
    }
    await chip("italicColor", "Clear");
    assert.equal(item().profile.italicColor, "");
    assert.equal(item().profile.boldWeight, "700");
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
  for (const panel of ["img", "view", "style"]) {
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
    else doc.body.dispatchEvent(new window.Event(panel === "view" ? "click" : "pointerdown", { bubbles: true }));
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

test("unit-based line height survives focus and blur until explicitly replaced", async t => {
  const { plugin, get, click, chip } = await setup(t);
  plugin.settings.overrides.push({
    type: "file", pattern: "Work/Note.md", name: "Note",
    profile: { lineHeight: "24px" }, modules: { baseText: true }
  });
  await plugin.saveSettings();
  await click(".osc-qb-view");
  const input = get('input[type="number"]');
  input.focus();
  input.blur();
  await tick();
  assert.equal(plugin.settings.overrides.at(-1).profile.lineHeight, "24px");
  await chip("lineHeight", "Inherit");
  assert.equal(plugin.settings.overrides.at(-1).modules.baseText, false);
});
