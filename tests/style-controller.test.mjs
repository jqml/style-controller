import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { build } from "esbuild";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourcePath = path.join(root, "src/main.ts");
const cssPath = path.join(root, "styles.css");
const source = await readFile(sourcePath, "utf8");
const css = await readFile(cssPath, "utf8");

const bundle = await build({
  entryPoints: [sourcePath],
  bundle: true,
  format: "cjs",
  platform: "node",
  write: false,
  plugins: [{
    name: "obsidian-test-stub",
    setup(buildApi) {
      buildApi.onResolve({ filter: /^obsidian$/ }, () => ({ path: "obsidian", namespace: "test-stub" }));
      buildApi.onLoad({ filter: /.*/, namespace: "test-stub" }, () => ({
        contents: `
          export class MarkdownView {} export class Plugin {} export class MarkdownRenderChild { constructor(containerEl) { this.containerEl = containerEl; } }
          export class PluginSettingTab {}
          export class Modal {} export class Menu {}
          export class Notice {}
          export class Setting {}
          export class TFolder {}
          export const MarkdownRenderer = { renderMarkdown: async (markdown) => { globalThis.__obsidianMarkdownCalls.push(markdown); await globalThis.__obsidianRenderHook?.(markdown); } };
          export const prepareFuzzySearch = query => globalThis.__pathFuzzySearch?.(query) || (() => null);
          export const renderMatches = () => {};
          export const normalizePath = (value) => value;
          export const setIcon = () => {};
        `,
        loader: "js"
      }));
    }
  }]
});

const moduleRecord = { exports: {} };
const context = vm.createContext({ console, exports: moduleRecord.exports, module: moduleRecord, __obsidianMarkdownCalls: [] });
new vm.Script(bundle.outputFiles[0].text, { filename: "style-controller-test-bundle.cjs" }).runInContext(context);
const pluginModule = moduleRecord.exports;

const {
  ADVANCED_LAYOUT_TEMPLATES,
  DEFAULT_ADVANCED_LAYOUTS,
  DEFAULT_SETTINGS,
  buildAdvancedLayoutCss,
  buildSingleLayoutCss,
  createAdvancedLayout,
  effectiveLayoutOptions,
  layoutMarkdownSample,
  nextLayoutMarkdownId,
  normalizeAdvancedLayouts,
  normalizeCalloutSpacingByView,
  isUntouchedAutoLayout,
  validateAdvancedLayouts,
  BORDER_STYLES,
  CALLOUT_SPACING_FIELDS,
  CALLOUT_SPACING_COMMON,
  CALLOUT_SPACING_ADVANCED,
  CALLOUT_SPACING_LEGACY,
  buildCalloutViewSpacingCss,
  calloutViewSelector,
  calloutSpacingLayers,
  calloutSpacingInheritedLayers,
  calloutSpacingPlaceholder,
  calloutSpacingPlaceholderUnit,
  StyleControllerSettingTab,
  default: StyleControllerPlugin,
  BLOCK_CODE_BACKGROUND_SELECTORS,
  BLOCK_CODE_TEXT_SELECTORS,
  CODE_BACKGROUND_CUSTOM_FIELDS,
  DEFAULT_CODE_BACKGROUND,
  DEFAULT_INTERFACE_SETTINGS,
  DEFAULT_PROFILE,
  HEADING_SPACE_ABOVE_FIELDS,
  HEADING_SPACE_ABOVE_UNITS,
  LINE_HEIGHT_UNITS,
  INLINE_CODE_SELECTORS,
  NATIVE_DEFAULT_CONFIGURATION,
  PROFILE_SECTION_FIELDS,
  SectionDraftManager,
  BOTTOM_LEFT_CONTROLS_POSITION_NATIVE,
  BOTTOM_LEFT_CONTROLS_POSITION_LEFT,
  READING_EDITING_LAYOUT_NATIVE,
  READING_EDITING_LAYOUT_MATCHED,
  BOTTOM_LEFT_CONTROLS_LEFT_SELECTOR,
  THEMEPRO_ORIGINAL_ORDER,
  THEMEPRO_ORIGINAL_SELECTOR,
  SETTINGS_SCHEMA_VERSION,
  STYLE_FIELD_REGISTRY,
  STYLE_CODE_BLOCK_COLOR_ACTIVE_CLASS,
  STYLE_EMPHASIS_ACTIVE_CLASSES,
  STYLE_BOLD_FONT_ACTIVE_CLASS,
  STYLE_BOLD_STYLE_ACTIVE_CLASS,
  STYLE_BOLD_WEIGHT_ACTIVE_CLASS,
  STYLE_BOLD_COLOR_ACTIVE_CLASS,
  STYLE_ITALIC_FONT_ACTIVE_CLASS,
  STYLE_ITALIC_STYLE_ACTIVE_CLASS,
  STYLE_ITALIC_SIZE_ACTIVE_CLASS,
  STYLE_ITALIC_WEIGHT_ACTIVE_CLASS,
  STYLE_ITALIC_COLOR_ACTIVE_CLASS,
  STYLE_SCOPE_CLASS,
  STYLE_HEADING_COLOR_ACTIVE_CLASS,
  STYLE_HEADING_COLOR_CLASSES,
  STYLE_HEADING_SPACE_ABOVE_CLASSES,
  STYLE_HEADING_SPACE_ABOVE_VARIABLES,
  STYLE_TITLE_FONT_ACTIVE_CLASS,
  STYLE_TITLE_SIZE_ACTIVE_CLASS,
  STYLE_TITLE_WEIGHT_ACTIVE_CLASS,
  STYLE_TITLE_ACTIVE_CLASSES,
  STYLE_BOTTOM_LEFT_CONTROLS_LEFT_CLASS,
  STYLE_MATCHED_DOCUMENT_LAYOUT_CLASS,
  STYLE_PROFILE_FIELD_ACTIVE_CLASSES,
  STYLE_CALLOUT_ACTIVE_CLASSES,
  FILE_EXPLORER_FIELD_ACTIVE_CLASSES,
  FILE_EXPLORER_FIELD_VARIABLES,
  applyDocumentLayoutStateClass,
  applyCalloutCssVariables,
  applyCalloutPresetToPreview,
  applyCalloutSpacingToPreview,
  applyFileExplorerCssVariables,
  applyFileExplorerIndentGuide,
  applyProfileCssVariables,
  applyProfileStateClasses,
  applyDraftAtomically,
  applyInterfaceStateClasses,
  clearProfileCssVariables,
  buildCalloutPresetCss,
  buildCalloutSpacingCss,
  calloutSpacingEntries,
  clearInterfaceStateClasses,
  codeBackgroundUiState,
  configurationToExport,
  createConfigurationSnapshot,
  createDefaultProfile,
  createNativeConfigurationData,
  effectiveCodeBackground,
  headingSpaceAboveCssValue,
  isValidHeadingSpaceAboveValue,
  lineHeightCssValue,
  normalizeHexColor,
  normalizeFontStyle,
  normalizeInterfaceSettings,
  normalizeNativeFontFamilyStack,
  normalizeOptionalProfile,
  normalizeProfile,
  normalizeSettings,
  parseConfigurationImport,
  refreshCalloutIcons,
  setCodeBackgroundCustomEnabled,
  setCodeBackgroundCustomInput,
  setCodeBackgroundCustomValue,
  singleLineScrollState,
  styleFieldActiveClass,
  validCalloutSpacingValue,
  validateCalloutSection
} = pluginModule;

class FakeClassList {
  constructor(values = []) {
    this.values = new Set(values);
  }

  add(...values) {
    values.forEach((value) => this.values.add(value));
  }

  remove(...values) {
    values.forEach((value) => this.values.delete(value));
  }

  contains(value) {
    return this.values.has(value);
  }

  [Symbol.iterator]() {
    return this.values[Symbol.iterator]();
  }
}

function fakeElement() {
  const attributes = new Map();
  const element = {
    css: new Map(),
    classList: new FakeClassList(),
    setCssProps(properties) {
      Object.entries(properties).forEach(([name, value]) => {
        if (value === "") this.css.delete(name);
        else this.css.set(name, value);
      });
    },
    addClass(name) {
      this.classList.add(name);
    },
    removeClass(name) {
      this.classList.remove(name);
    },
    toggleClass(name, enabled) {
      if (enabled) this.classList.add(name);
      else this.classList.remove(name);
    },
    setAttribute(name, value) {
      attributes.set(name, value);
    },
    removeAttribute(name) {
      attributes.delete(name);
    }
  };
  return element;
}

function cssRules(text) {
  return [...text.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((match) => ({
    selectors: match[1].trim(),
    declarations: match[2].trim()
  }));
}

function selectorExclusions(selector) {
  const match = selector.match(/:not\(([^)]+)\)$/);
  return match
    ? match[1].split(",").map((item) => item.trim().replace(/^\./, ""))
    : [];
}

function headingTokenMatches(selector, classes, level) {
  return selector.includes(`.cm-line.HyperMD-header-${level} > .cm-header-${level}`)
    && classes.has(`cm-header-${level}`)
    && !selectorExclusions(selector).some((className) => className.startsWith("[class*")
      ? [...classes].some((value) => value.startsWith("cm-html-"))
      : classes.has(className));
}

function activeHeadingFixture() {
  return {
    text: "### 5. Measure an observable $H$ and `code` with [link](url) #tag",
    line: new Set(["cm-line", "HyperMD-header-3"]),
    tokens: {
      semantic: new Set(["cm-header", "cm-header-3"]),
      markers: new Set(["cm-formatting", "cm-formatting-header", "cm-header", "cm-header-3"]),
      math: new Set(["cm-math", "cm-header", "cm-header-3"]),
      inlineCode: new Set(["cm-inline-code", "cm-header", "cm-header-3"]),
      link: new Set(["cm-link", "cm-header", "cm-header-3"]),
      url: new Set(["cm-url", "cm-header", "cm-header-3"]),
      tag: new Set(["cm-hashtag", "cm-header", "cm-header-3"]),
      comment: new Set(["cm-comment", "cm-header", "cm-header-3"]),
      html: new Set(["cm-html-embed", "cm-header", "cm-header-3"]),
      embed: new Set(["cm-embed", "cm-header", "cm-header-3"]),
      property: new Set(["cm-property", "cm-header", "cm-header-3"])
    }
  };
}

test("heading registry uses semantic Live Preview spans and excludes native token spans", () => {
  const fixture = activeHeadingFixture();
  assert.equal(fixture.text, "### 5. Measure an observable $H$ and `code` with [link](url) #tag");
  const selector = STYLE_FIELD_REGISTRY.h3Color.selectors[1];
  assert.match(selector, /\.cm-line\.HyperMD-header-3 > \.cm-header-3/);
  assert.match(selector, /:not\(/);
  assert.equal(headingTokenMatches(selector, fixture.tokens.semantic, 3), true);
  for (const name of ["markers", "math", "inlineCode", "link", "url", "tag", "comment", "html", "embed", "property"]) {
    assert.equal(headingTokenMatches(selector, fixture.tokens[name], 3), false, name);
  }
  assert.doesNotMatch(selector, /\.markdown-source-view\.mod-cm6 \.HyperMD-header-3\s*[,{}]/);
  assert.doesNotMatch(selector, /\.markdown-source-view\.mod-cm6 \.cm-header-3\s*[,{}]/);
});

test("heading levels remain independent and heading Off emits no heading color variable", () => {
  for (let level = 1; level <= 6; level += 1) {
    const selector = STYLE_FIELD_REGISTRY[`h${level}Color`].selectors[1];
    assert.equal(selector.includes(`.HyperMD-header-${level}`), true);
    assert.equal(selector.includes(`.cm-header-${level}`), true);
    for (let other = 1; other <= 6; other += 1) {
      if (other === level) continue;
      assert.doesNotMatch(selector, new RegExp(`(?:HyperMD|cm-header)-${other}(?!\\d)`));
    }
  }

  const element = fakeElement();
  applyProfileCssVariables(element, normalizeProfile({ h3Color: "#123456" }));
  assert.equal(element.css.get("--osc-h3-color"), "#123456");
  assert.equal(element.css.has("--osc-h2-color"), false);
  assert.equal(element.css.has("--osc-h4-color"), false);

  applyProfileStateClasses(element, normalizeProfile({ h3Color: "#123456" }));
  assert.equal(element.classList.contains(STYLE_HEADING_COLOR_ACTIVE_CLASS), true);
  applyProfileCssVariables(element, normalizeProfile({}));
  applyProfileStateClasses(element, normalizeProfile({}));
  assert.equal(element.css.has("--osc-h3-color"), false);
  assert.equal(element.classList.contains(STYLE_HEADING_COLOR_ACTIVE_CLASS), false);
  STYLE_HEADING_COLOR_CLASSES.forEach((className) => assert.equal(element.classList.contains(className), false));
});

test("all heading Space above fields default Off and older profiles retain heading styling", () => {
  assert.equal(Array.from(HEADING_SPACE_ABOVE_FIELDS).length, 18);
  assert.deepEqual(Array.from(HEADING_SPACE_ABOVE_UNITS), ["px", "rem", "em", "%", "pt"]);
  const legacy = normalizeProfile({
    h1FontFamily: "Georgia, Times New Roman, serif",
    h2Size: "24px",
    h3Weight: "650",
    h4Color: "#123456",
    unknownFutureHeadingField: "preserved"
  });
  assert.equal(legacy.h1FontFamily, "Georgia, Times New Roman, serif");
  assert.equal(legacy.h2Size, "24px");
  assert.equal(legacy.h3Weight, "650");
  assert.equal(legacy.h4Color, "#123456");
  assert.equal(legacy.unknownFutureHeadingField, "preserved");
  for (let level = 1; level <= 6; level += 1) {
    assert.equal(legacy[`h${level}SpaceAboveEnabled`], false);
    assert.equal(legacy[`h${level}SpaceAboveValue`], "0");
    assert.equal(legacy[`h${level}SpaceAboveUnit`], "px");
  }
});

test("H5 Space above is independent, unit-aware, and Off emits no active override", () => {
  const element = fakeElement();
  const native = normalizeProfile({});
  applyProfileCssVariables(element, native);
  applyProfileStateClasses(element, native);
  STYLE_HEADING_SPACE_ABOVE_VARIABLES.forEach((variable) => assert.equal(element.css.has(variable), false));
  STYLE_HEADING_SPACE_ABOVE_CLASSES.forEach((className) => assert.equal(element.classList.contains(className), false));

  const configured = normalizeProfile({
    h1FontFamily: "serif, sans-serif, cursive",
    h2Size: "24px",
    h3Weight: "650",
    h4Color: "#123456",
    h5SpaceAboveEnabled: true,
    h5SpaceAboveValue: "0.5",
    h5SpaceAboveUnit: "rem"
  });
  applyProfileCssVariables(element, configured);
  applyProfileStateClasses(element, configured);
  assert.equal(headingSpaceAboveCssValue(configured, 5), "0.5rem");
  assert.equal(element.css.get("--osc-h5-space-above"), "0.5rem");
  assert.equal(element.classList.contains(STYLE_HEADING_SPACE_ABOVE_CLASSES[4]), true);
  for (const level of [1, 2, 3, 4, 6]) {
    assert.equal(element.css.has(`--osc-h${level}-space-above`), false);
    assert.equal(element.classList.contains(STYLE_HEADING_SPACE_ABOVE_CLASSES[level - 1]), false);
  }
  assert.equal(element.css.get("--osc-h1-font-family"), "serif, sans-serif, cursive");
  assert.equal(element.css.get("--osc-h2-size"), "24px");
  assert.equal(element.css.get("--osc-h3-weight"), "650");
  assert.equal(element.css.get("--osc-h4-color"), "#123456");

  configured.h5SpaceAboveEnabled = false;
  applyProfileCssVariables(element, configured);
  applyProfileStateClasses(element, configured);
  assert.equal(element.css.has("--osc-h5-space-above"), false);
  assert.equal(element.classList.contains(STYLE_HEADING_SPACE_ABOVE_CLASSES[4]), false);
});

test("heading Space above validation rejects unsafe values and invalid units", () => {
  for (const value of ["", "-1", "-0.1", "Infinity", "NaN", "1e3", "  "]) {
    assert.equal(isValidHeadingSpaceAboveValue(value), false, value);
    assert.equal(headingSpaceAboveCssValue({
      h5SpaceAboveEnabled: true,
      h5SpaceAboveValue: value,
      h5SpaceAboveUnit: "px"
    }, 5), "");
  }
  for (const value of ["0", "0.1", "12", "12.5"]) {
    assert.equal(isValidHeadingSpaceAboveValue(value), true, value);
  }
  assert.equal(headingSpaceAboveCssValue({
    h5SpaceAboveEnabled: true,
    h5SpaceAboveValue: "12",
    h5SpaceAboveUnit: "vh"
  }, 5), "");
});

test("heading Space above CSS is per-level, scoped, property-correct, and has no important declarations", () => {
  const spacingRules = cssRules(css).filter((rule) => /--osc-h[1-6]-space-above/.test(rule.declarations));
  assert.equal(spacingRules.length, 12);
  for (let level = 1; level <= 6; level += 1) {
    const rules = spacingRules.filter((rule) => rule.declarations.includes(`--osc-h${level}-space-above`));
    assert.equal(rules.length, 2);
    const reading = rules.find((rule) => rule.selectors.includes(`.markdown-preview-view h${level}`));
    const editor = rules.find((rule) => rule.selectors.includes(`.cm-line.HyperMD-header-${level}`));
    assert.ok(reading);
    assert.ok(editor);
    assert.match(reading.selectors, new RegExp(`\\.osc-style-scope\\.style-controller-h${level}-space-above-active`));
    assert.match(editor.selectors, new RegExp(`\\.osc-style-scope\\.style-controller-h${level}-space-above-active`));
    assert.equal(reading.selectors.startsWith(".osc-style-scope."), true);
    assert.equal(editor.selectors.startsWith(".osc-style-scope."), true);
    assert.match(reading.declarations, /margin-block-start:/);
    assert.match(editor.declarations, /padding-top:/);
    assert.doesNotMatch(`${reading.selectors}${editor.selectors}`, /\bbody\b/);
    assert.doesNotMatch(`${reading.declarations}${editor.declarations}`, /!important/);
  }
});

test("heading settings render one Space above card per H1-H6 loop iteration", () => {
  const headingUi = source.slice(source.indexOf("  renderHeadingGroup(parent"), source.indexOf("  renderImageGroup(parent"));
  assert.equal((headingUi.match(/addHeadingSpaceAboveControl\(controlsRow, profile, level\)/g) || []).length, 1);
  const controlMethod = source.slice(source.indexOf("  addHeadingSpaceAboveControl(parent"), source.indexOf("  addColorControl(setting"));
  assert.equal((controlMethod.match(/setName\("Space above"\)/g) || []).length, 1);
  assert.match(controlMethod, /type: "number"/);
  assert.match(controlMethod, /min: "0"/);
  assert.match(controlMethod, /HEADING_SPACE_ABOVE_UNITS/);
  assert.match(controlMethod, /addToggle/);
  assert.match(controlMethod, /aria-labelledby/);
  assert.match(controlMethod, /aria-label/);
});

test("reading-view MathJax is protected only while a heading color is active", () => {
  const rules = cssRules(css);
  const headingColorRules = rules.filter((rule) => /var\(--osc-h[1-6]-color\)/.test(rule.declarations));
  assert.ok(headingColorRules.length >= 6);
  headingColorRules.forEach((rule) => {
    assert.doesNotMatch(rule.selectors, /MathJax|mjx-container|\.math/);
  });
  const mathProtection = rules.find((rule) => rule.selectors.includes(STYLE_HEADING_COLOR_ACTIVE_CLASS)
    && /MathJax|mjx-container|\.math/.test(rule.selectors));
  assert.ok(mathProtection);
  assert.match(mathProtection.declarations, /color:\s*var\(--text-normal\)/);
  assert.doesNotMatch(mathProtection.declarations, /--osc-h[1-6]-color/);
});

test("math source and rendered MathJax have no Style Controller color owner", () => {
  const directMathRules = cssRules(css).filter((rule) => {
    if (rule.selectors.includes(STYLE_HEADING_COLOR_ACTIVE_CLASS)) return false;
    const selectorsWithoutExclusions = rule.selectors.replace(/:not\([^)]*\)/g, "");
    const isMath = /(?:^|[ ,>])(?:\.cm-math|\.cm-formatting-math|\.MathJax|\.mjx-container|\.math(?:[-. ]|$))/i.test(selectorsWithoutExclusions);
    if (isMath && rule.selectors.includes(".print.osc-style-scope.osc-pdf-export")) {
      assert.doesNotMatch(rule.declarations, /(?:color|font|line-height)\s*:/);
      return false; // PDF pagination/overflow geometry does not own math color.
    }
    return isMath;
  });
  assert.equal(directMathRules.length, 0);
  const mathProtection = cssRules(css).find((rule) => rule.selectors.includes(STYLE_HEADING_COLOR_ACTIVE_CLASS)
    && /MathJax|mjx-container|\.math/.test(rule.selectors));
  assert.ok(mathProtection);
  assert.doesNotMatch(mathProtection.declarations, /var\(--osc-(?:text|bold|italic|h[1-6])-color\)/);
  assert.doesNotMatch(STYLE_FIELD_REGISTRY.textColor.selectors.join("\n"), /cm-math|MathJax|mjx-container/);
  assert.doesNotMatch(STYLE_FIELD_REGISTRY.italicColor.selectors.join("\n"), /cm-math|MathJax|mjx-container/);
  assert.doesNotMatch(source, /(?:EditorView\.inputHandler|keymap\.of|beforeinput|latex-suite)/i);
});

test("Headings and title keeps title fields before independent H1 fields", () => {
  assert.match(source, /renderCollapsibleGroup\(parent, "Headings and title"\)/);
  assert.equal(Array.from(PROFILE_SECTION_FIELDS.headings.slice(0, 3)).join(","), "titleFontFamily,titleSize,titleWeight");
  assert.equal(STYLE_FIELD_REGISTRY.titleFontFamily.selectors.join("\n"), [
    ".markdown-preview-view .inline-title:not([data-level])",
    ".markdown-source-view.mod-cm6 .inline-title:not([data-level])"
  ].join("\n"));
  for (const field of ["titleFontFamily", "titleSize", "titleWeight"]) {
    assert.doesNotMatch(STYLE_FIELD_REGISTRY[field].selectors.join("\n"), /h[1-6]|nav-|breadcrumb|tab|file-title/);
  }
  assert.notDeepEqual(STYLE_FIELD_REGISTRY.titleSize.selectors, STYLE_FIELD_REGISTRY.h1Size.selectors);

  const element = fakeElement();
  const native = createDefaultProfile();
  applyProfileCssVariables(element, native);
  applyProfileStateClasses(element, native);
  assert.equal(element.css.has("--osc-title-font-family"), false);
  assert.equal(element.css.has("--osc-title-size"), false);
  assert.equal(element.css.has("--osc-title-weight"), false);
  STYLE_TITLE_ACTIVE_CLASSES.forEach((className) => assert.equal(element.classList.contains(className), false));

  const configured = normalizeProfile({
    titleFontFamily: "serif, sans-serif",
    titleSize: "40px",
    titleWeight: "400",
    h1Size: "32px"
  });
  applyProfileCssVariables(element, configured);
  applyProfileStateClasses(element, configured);
  assert.equal(element.css.get("--osc-title-font-family"), "serif, sans-serif");
  assert.equal(element.css.get("--osc-title-size"), "40px");
  assert.equal(element.css.get("--osc-title-weight"), "400");
  assert.equal(element.css.get("--osc-h1-size"), "32px");
  assert.equal(element.classList.contains(STYLE_TITLE_FONT_ACTIVE_CLASS), true);
  assert.equal(element.classList.contains(STYLE_TITLE_SIZE_ACTIVE_CLASS), true);
  assert.equal(element.classList.contains(STYLE_TITLE_WEIGHT_ACTIVE_CLASS), true);

  applyProfileCssVariables(element, native);
  applyProfileStateClasses(element, native);
  assert.equal(element.css.has("--osc-title-font-family"), false);
  assert.equal(element.css.has("--osc-title-size"), false);
  assert.equal(element.css.has("--osc-title-weight"), false);
  STYLE_TITLE_ACTIVE_CLASSES.forEach((className) => assert.equal(element.classList.contains(className), false));
});

test("Title uses one heading card with a full-width font row and wrapping metric cards", () => {
  const start = source.indexOf("  renderHeadingGroup(parent, profile, context = null) {");
  const end = source.indexOf("\n  renderImageGroup(", start);
  const headingMethod = source.slice(start, end);
  const titleStart = headingMethod.indexOf('cls: "osc-heading-card osc-title-card"');
  const h1Start = headingMethod.indexOf("for (let level = 1; level <= 6; level += 1)");
  const titleSection = headingMethod.slice(titleStart, h1Start);

  assert.ok(titleStart >= 0 && h1Start > titleStart);
  assert.match(titleSection, /createEl\("div", \{ text: "Title", cls: "osc-heading-card-title" \}\)/);
  assert.match(titleSection, /titleCard\.createDiv\(\{ cls: "osc-heading-font-row" \}\)/);
  assert.match(titleSection, /addTextSetting\(titleFontRow, profile, "titleFontFamily", "Title font", ""\)/);
  assert.match(titleSection, /titleCard\.createDiv\(\{ cls: "osc-heading-controls-row osc-title-controls-row" \}\)/);
  assert.match(titleSection, /addTextSetting\(titleMetrics, profile, "titleSize", "Title size", ""\)/);
  assert.match(titleSection, /addTextSetting\(titleMetrics, profile, "titleWeight", "Title weight", ""\)/);
  assert.doesNotMatch(titleSection, /osc-title-controls"/);

  const titleLabelRule = cssRules(css).find((rule) => rule.selectors === ".osc-title-card .setting-item-name");
  assert.ok(titleLabelRule);
  assert.match(titleLabelRule.declarations, /overflow:\s*visible/);
  assert.match(titleLabelRule.declarations, /text-overflow:\s*clip/);
  assert.match(titleLabelRule.declarations, /white-space:\s*normal/);
  assert.doesNotMatch(titleLabelRule.declarations, /ellipsis/);

  const headingCardRule = cssRules(css).find((rule) => rule.selectors.includes(".osc-heading-card .setting-item")
    && /display:\s*block/.test(rule.declarations));
  assert.ok(headingCardRule);
  const controlsRule = cssRules(css).find((rule) => rule.selectors === ".osc-heading-controls-row"
    && /minmax\(150px,\s*1fr\)/.test(rule.declarations));
  assert.ok(controlsRule);
  assert.match(css, /@media \(max-width: 820px\)[\s\S]*?\.osc-heading-controls-row\s*\{\s*grid-template-columns:\s*1fr/);
  assert.doesNotMatch(css, /\.osc-title-card[^{}]*\{[^}]*(?:overflow-x|white-space:\s*nowrap|text-overflow:\s*ellipsis)/s);
});

test("Title card keeps the production field, scroll, draft, Apply, and Revert pipelines", () => {
  assert.deepEqual(Array.from(PROFILE_SECTION_FIELDS.headings.slice(0, 3)), ["titleFontFamily", "titleSize", "titleWeight"]);
  assert.match(source, /addFontControl\(setting, profile, key, resolvedPlaceholder\)/);
  assert.match(source, /addScrollableTextField\(input, resolvedDefault \|\| placeholder\)/);
  assert.match(source, /const status = wrapper\.createEl\("span", \{ cls: "osc-font-status"[\s\S]*addScrollableTextField\(input/);
  assert.match(source, /renderHeadingGroup[\s\S]*renderSectionActions\(content, context\)/);
  assert.match(source, /profile\[key\] = input\.value[\s\S]*noteDraftMutation\(profile\)[\s\S]*updateDraftPreview\(profile\)/);
  assert.match(source, /applyDraftContext[\s\S]*applyDraftAtomically/);
  assert.match(source, /revertDraftContext/);

  const saved = normalizeProfile({
    titleFontFamily: '"Linux Libertine", Georgia, "Times New Roman", serif',
    titleSize: "41px",
    titleWeight: "450"
  });
  assert.equal(saved.titleFontFamily, '"Linux Libertine", Georgia, "Times New Roman", serif');
  assert.equal(saved.titleSize, "41px");
  assert.equal(saved.titleWeight, "450");
});

test("title CSS is static, class-gated, and cannot target tabs, explorer, or breadcrumbs", () => {
  const titleRules = cssRules(css).filter((rule) => /--osc-title-(?:font-family|size|weight)/.test(rule.declarations));
  assert.equal(titleRules.length, 4);
  titleRules.forEach((rule) => {
    assert.match(rule.selectors, /style-controller-(?:title-(?:font|size|weight)-active|matched-document-layout)/);
    assert.match(rule.selectors, /inline-title:not\(\[data-level\]\)/);
    assert.doesNotMatch(rule.selectors, /nav-|breadcrumb|tab-|\.workspace-tab-header|nav-file-title/);
  });
  assert.match(css, /\.osc-heading-preview-title/);
  assert.doesNotMatch(css, /--osc-preview-title-/);
  assert.match(source, /applyProfileToPreview\(preview, profile\)/);
});

test("heading preview uses a full-width title followed by two three-heading rows", () => {
  const headingPreview = source.slice(
    source.indexOf("  renderHeadingPreview(parent, profile)"),
    source.indexOf("  updatePreview(profile", source.indexOf("  renderHeadingPreview(parent, profile)"))
  );
  assert.match(headingPreview, /osc-heading-preview-grid/);
  assert.match(headingPreview, /grid\.createDiv\(\{ text: "Note title", cls: "inline-title osc-heading-preview-title" \}\)/);
  assert.match(headingPreview, /grid\.createEl\(`h\$\{level\}`/);
  assert.match(headingPreview, /for \(let level = 1; level <= 6; level \+= 1\)/);

  const gridRule = cssRules(css).find((rule) => rule.selectors === ".osc-heading-preview-grid"
    && rule.declarations.includes("repeat(3, minmax(0, 1fr))"));
  assert.ok(gridRule);
  const titleRule = cssRules(css).find((rule) => rule.selectors === ".osc-heading-preview-title"
    && rule.declarations.includes("grid-column: 1 / -1"));
  assert.ok(titleRule);
});

test("heading preview narrows without overflow and preserves heading typography", () => {
  assert.match(css, /@container \(max-width: 480px\)[\s\S]*?repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(css, /@container \(max-width: 280px\)[\s\S]*?grid-template-columns: minmax\(0, 1fr\)/);
  assert.doesNotMatch(css, /\.osc-heading-preview(?:-grid)?[^{}]*\{[^}]*overflow-x\s*:/s);
  assert.doesNotMatch(css, /\.osc-heading-preview(?:-grid)?[^{}]*\{[^}]*width\s*:/s);

  assert.doesNotMatch(css, /--osc-preview-heading-/);
  assert.match(css, /\.osc-style-scope\.style-controller-field-h1-size-active \.markdown-preview-view h1/);
});

test("narrow settings widths collapse fixed control grids without horizontal scrolling", () => {
  assert.match(css, /@media \(max-width: 820px\)[\s\S]*?\.osc-base-text-row\.is-metrics-row,[\s\S]*?\.osc-base-text-row\.is-color-row[\s\S]*?grid-template-columns: 1fr/);
  assert.match(css, /@media \(max-width: 820px\)[\s\S]*?\.osc-images-grid\s*\{\s*grid-template-columns: 1fr/);
  assert.doesNotMatch(css, /\.osc-mini-preview[^{}]*\{[^}]*overflow-x:\s*(?:auto|scroll)/s);
});

test("content-facing rules stay scoped and emphasis does not style formatting markers", () => {
  const contentRules = cssRules(css).filter((rule) => /markdown-(?:preview|source|rendered)/.test(rule.selectors));
  contentRules.forEach((rule) => assert.match(rule.selectors, /\.osc-style-scope/));
  assert.match(STYLE_FIELD_REGISTRY.boldColor.selectors.at(-1), /:not\(\.cm-formatting\)/);
  assert.match(STYLE_FIELD_REGISTRY.italicColor.selectors.at(-1), /:not\(\.cm-formatting\)/);
  assert.doesNotMatch(css, /\.osc-style-scope \.markdown-source-view\.mod-cm6 \.HyperMD-header-[1-6]\s*\{/);
});

test("italic geometry is opt-in and semantic tokens stay separate from formatting markers", () => {
  const rules = cssRules(css);
  const italicGeometryRules = rules.filter((rule) => /font-(?:family|size|weight):\s*var\(--osc-(?:italic-font-family|italic-size|italic-weight)/.test(rule.declarations));
  assert.ok(italicGeometryRules.length >= 3);
  italicGeometryRules.forEach((rule) => {
    assert.match(rule.selectors, /style-controller-italic-(?:font|size|weight)-active/);
    assert.match(rule.selectors, /:not\(\.cm-formatting\)/);
    assert.doesNotMatch(rule.selectors, /cm-formatting-header|cm-math|cm-inline-code|cm-link|cm-url|cm-tag|cm-comment|cm-html|cm-embed/);
  });
  assert.doesNotMatch(css, /\.osc-style-scope[^{}]*\.cm-em\s*\{[^}]*font-(?:family|size|weight)/s);
  assert.doesNotMatch(css, /\.osc-style-scope[^{}]*\.markdown-preview-view\s+(?:em|i)\s*\{[^}]*font-(?:family|size|weight)/s);

  const element = fakeElement();
  const native = createDefaultProfile();
  applyProfileCssVariables(element, native);
  applyProfileStateClasses(element, native);
  assert.equal(element.css.has("--osc-italic-font-family"), false);
  assert.equal(element.css.has("--osc-italic-size"), false);
  assert.equal(element.css.has("--osc-italic-weight"), false);
  STYLE_EMPHASIS_ACTIVE_CLASSES.forEach((className) => assert.equal(element.classList.contains(className), false));

  const colorOnly = normalizeProfile({ italicColor: "#123456" });
  applyProfileCssVariables(element, colorOnly);
  applyProfileStateClasses(element, colorOnly);
  assert.equal(element.classList.contains(STYLE_ITALIC_COLOR_ACTIVE_CLASS), true);
  assert.equal(element.classList.contains(STYLE_ITALIC_FONT_ACTIVE_CLASS), false);
  assert.equal(element.classList.contains(STYLE_ITALIC_SIZE_ACTIVE_CLASS), false);
  assert.equal(element.classList.contains(STYLE_ITALIC_WEIGHT_ACTIVE_CLASS), false);
  assert.equal(element.css.has("--osc-italic-font-family"), false);
  assert.equal(element.css.has("--osc-italic-size"), false);
  assert.equal(element.css.has("--osc-italic-weight"), false);
});

test("bold and italic font styles are independent, opt-in, and scoped to semantic emphasis", () => {
  assert.equal(DEFAULT_PROFILE.boldFontStyle, "");
  assert.equal(DEFAULT_PROFILE.italicFontStyle, "");
  assert.equal(normalizeFontStyle("NORMAL"), "normal");
  assert.equal(normalizeFontStyle(" italic "), "italic");
  assert.equal(normalizeFontStyle("oblique"), "");

  const boldMeta = STYLE_FIELD_REGISTRY.boldFontStyle;
  const italicMeta = STYLE_FIELD_REGISTRY.italicFontStyle;
  assert.equal(boldMeta.type, "style");
  assert.equal(boldMeta.property, "font-style");
  assert.equal(boldMeta.variable, "--osc-bold-font-style");
  assert.equal(italicMeta.type, "style");
  assert.equal(italicMeta.property, "font-style");
  assert.equal(italicMeta.variable, "--osc-italic-font-style");
  assert.deepEqual(Array.from(boldMeta.selectors), [
    ".markdown-preview-view strong",
    ".markdown-preview-view b",
    ".markdown-source-view.mod-cm6 .cm-strong:not(.cm-formatting)"
  ]);
  assert.deepEqual(Array.from(italicMeta.selectors), [
    ".markdown-preview-view em",
    ".markdown-preview-view i",
    ".markdown-source-view.mod-cm6 .cm-em:not(.cm-formatting)"
  ]);

  const rules = cssRules(css);
  const boldRule = rules.find((rule) => rule.declarations.includes("font-style: var(--osc-bold-font-style)"));
  const italicRule = rules.find((rule) => rule.declarations.includes("font-style: var(--osc-italic-font-style)"));
  assert.ok(boldRule);
  assert.ok(italicRule);
  assert.match(boldRule.selectors, new RegExp(STYLE_BOLD_STYLE_ACTIVE_CLASS));
  assert.match(italicRule.selectors, new RegExp(STYLE_ITALIC_STYLE_ACTIVE_CLASS));
  assert.match(boldRule.selectors, /:not\(\.cm-formatting\)/);
  assert.match(italicRule.selectors, /:not\(\.cm-formatting\)/);
  assert.doesNotMatch(boldRule.declarations + italicRule.declarations, /!important/);

  const element = fakeElement();
  const configured = normalizeProfile({
    boldFontFamily: "serif, Times New Roman, Georgia",
    boldFontStyle: "italic",
    boldWeight: "700",
    italicFontFamily: "serif, Times New Roman, Georgia",
    italicFontStyle: "normal",
    italicWeight: "400"
  });
  applyProfileCssVariables(element, configured);
  applyProfileStateClasses(element, configured);
  assert.equal(element.css.get("--osc-bold-font-family"), "serif, Times New Roman, Georgia");
  assert.equal(element.css.get("--osc-bold-font-style"), "italic");
  assert.equal(element.css.get("--osc-bold-weight"), "700");
  assert.equal(element.css.get("--osc-italic-font-family"), "serif, Times New Roman, Georgia");
  assert.equal(element.css.get("--osc-italic-font-style"), "normal");
  assert.equal(element.css.get("--osc-italic-weight"), "400");
  assert.equal(element.classList.contains(STYLE_BOLD_STYLE_ACTIVE_CLASS), true);
  assert.equal(element.classList.contains(STYLE_ITALIC_STYLE_ACTIVE_CLASS), true);

  const native = normalizeProfile({ boldFontStyle: "", italicFontStyle: "" });
  applyProfileCssVariables(element, native);
  applyProfileStateClasses(element, native);
  assert.equal(element.css.has("--osc-bold-font-style"), false);
  assert.equal(element.css.has("--osc-italic-font-style"), false);
  assert.equal(element.classList.contains(STYLE_BOLD_STYLE_ACTIVE_CLASS), false);
  assert.equal(element.classList.contains(STYLE_ITALIC_STYLE_ACTIVE_CLASS), false);
});

test("explicit italic font and size apply independently and clear on profile switching", () => {
  const element = fakeElement();
  const configured = normalizeProfile({
    italicFontFamily: "serif, Arial, sans-serif",
    italicSize: "18px"
  });
  applyProfileCssVariables(element, configured);
  applyProfileStateClasses(element, configured);
  assert.equal(element.css.get("--osc-italic-font-family"), "serif, Arial, sans-serif");
  assert.equal(element.css.get("--osc-italic-size"), "18px");
  assert.equal(element.classList.contains(STYLE_ITALIC_FONT_ACTIVE_CLASS), true);
  assert.equal(element.classList.contains(STYLE_ITALIC_SIZE_ACTIVE_CLASS), true);
  assert.equal(element.classList.contains(STYLE_ITALIC_WEIGHT_ACTIVE_CLASS), false);

  const native = createDefaultProfile();
  applyProfileCssVariables(element, native);
  applyProfileStateClasses(element, native);
  assert.equal(element.css.has("--osc-italic-font-family"), false);
  assert.equal(element.css.has("--osc-italic-size"), false);
  assert.equal(element.classList.contains(STYLE_ITALIC_FONT_ACTIVE_CLASS), false);
  assert.equal(element.classList.contains(STYLE_ITALIC_SIZE_ACTIVE_CLASS), false);
});

test("Bottom-left controls position targets the current primary sidebar footer group", () => {
  assert.equal(DEFAULT_INTERFACE_SETTINGS.bottomLeftControlsPosition, BOTTOM_LEFT_CONTROLS_POSITION_NATIVE);
  assert.equal(THEMEPRO_ORIGINAL_SELECTOR, ".workspace-drawer-vault-actions");
  assert.equal(THEMEPRO_ORIGINAL_ORDER, -1);
  assert.equal(BOTTOM_LEFT_CONTROLS_LEFT_SELECTOR, ".workspace-drawer-vault-actions");
  const rule = cssRules(css).find((candidate) => candidate.selectors.includes(STYLE_BOTTOM_LEFT_CONTROLS_LEFT_CLASS));
  assert.ok(rule);
  assert.match(rule.selectors, /\.workspace-split\.mod-primary-split/);
  assert.doesNotMatch(rule.selectors, /\.workspace-split\.mod-left-split/);
  assert.match(rule.selectors, /\.workspace-sidedock-vault-profile/);
  assert.match(rule.selectors, /\.workspace-drawer-vault-actions\b/);
  assert.match(rule.declarations, /order:\s*-1/);
  assert.doesNotMatch(rule.selectors, />|nth-(?:child|of-type)|:has|\.lucide-settings|clickable-icon/);
  assert.doesNotMatch(rule.selectors, /button|\.sidebar|\.workspace-ribbon|\.workspace-drawer-vault-switcher|collapse/);
  assert.doesNotMatch(css, /\.style-controller-bottom-left-controls-left[^{}]*(?:button|\.sidebar|\.workspace-drawer-vault-switcher|collapse)\b/);
});

test("Native and Left interface states toggle only the bottom-left group class", () => {
  const root = fakeElement();
  root.classList.add("style-controller-settings-icon-themepro");
  applyInterfaceStateClasses(root, normalizeInterfaceSettings(null));
  assert.equal(root.classList.contains(STYLE_BOTTOM_LEFT_CONTROLS_LEFT_CLASS), false);
  assert.equal(root.classList.contains("style-controller-settings-icon-themepro"), false);

  applyInterfaceStateClasses(root, { bottomLeftControlsPosition: BOTTOM_LEFT_CONTROLS_POSITION_LEFT });
  assert.equal(root.classList.contains(STYLE_BOTTOM_LEFT_CONTROLS_LEFT_CLASS), true);

  applyInterfaceStateClasses(root, { bottomLeftControlsPosition: BOTTOM_LEFT_CONTROLS_POSITION_NATIVE });
  assert.equal(root.classList.contains(STYLE_BOTTOM_LEFT_CONTROLS_LEFT_CLASS), false);
  clearInterfaceStateClasses(root);
  assert.equal(root.classList.contains(STYLE_BOTTOM_LEFT_CONTROLS_LEFT_CLASS), false);
});

test("Reading/editing layout normalizes to Native and preserves only Matched", () => {
  assert.equal(DEFAULT_INTERFACE_SETTINGS.readingEditingLayout, READING_EDITING_LAYOUT_NATIVE);
  assert.equal(normalizeInterfaceSettings(null).readingEditingLayout, READING_EDITING_LAYOUT_NATIVE);
  assert.equal(normalizeInterfaceSettings({ readingEditingLayout: "invalid" }).readingEditingLayout, READING_EDITING_LAYOUT_NATIVE);
  assert.equal(
    normalizeInterfaceSettings({ readingEditingLayout: READING_EDITING_LAYOUT_MATCHED }).readingEditingLayout,
    READING_EDITING_LAYOUT_MATCHED
  );
  assert.equal(
    normalizeSettings({ interface: { bottomLeftControlsPosition: BOTTOM_LEFT_CONTROLS_POSITION_LEFT } }).interface.readingEditingLayout,
    READING_EDITING_LAYOUT_NATIVE
  );
});

test("Matched layout class follows only the applied Interface state", () => {
  const root = fakeElement();
  const persisted = normalizeInterfaceSettings(null);
  const drafts = new SectionDraftManager();
  const entry = drafts.get("interface:root", persisted);

  entry.value.readingEditingLayout = READING_EDITING_LAYOUT_MATCHED;
  drafts.mark(entry.value);
  applyDocumentLayoutStateClass(root, persisted);
  assert.equal(root.classList.contains(STYLE_MATCHED_DOCUMENT_LAYOUT_CLASS), false);

  applyDocumentLayoutStateClass(root, entry.value);
  assert.equal(root.classList.contains(STYLE_MATCHED_DOCUMENT_LAYOUT_CLASS), true);

  drafts.revert("interface:root", persisted);
  applyDocumentLayoutStateClass(root, entry.value);
  assert.equal(entry.value.readingEditingLayout, READING_EDITING_LAYOUT_NATIVE);
  assert.equal(root.classList.contains(STYLE_MATCHED_DOCUMENT_LAYOUT_CLASS), false);
});

test("Matched document layout CSS is native-variable based and Markdown-scoped", () => {
  const matchedRules = cssRules(css).filter((rule) => rule.selectors.includes(STYLE_MATCHED_DOCUMENT_LAYOUT_CLASS));
  assert.ok(matchedRules.length >= 5);
  matchedRules.forEach((rule) => {
    const selectors = rule.selectors.replace(/\/\*[\s\S]*?\*\//g, "").trim();
    assert.match(selectors, /^\.osc-style-scope\.style-controller-matched-document-layout/);
    assert.doesNotMatch(selectors, /\bbody\b|\.workspace-split|\.workspace-leaf(?!-content)/);
    assert.doesNotMatch(rule.declarations, /!important|transform|position|(?:^|[;\s])(?:top|bottom|height)\s*:/);
  });
  assert.match(css, /--osc-matched-document-line-width:\s*var\(--file-line-width\)/);
  assert.match(css, /--osc-matched-document-margin-x:\s*var\(--file-margins-x\)/);
  assert.match(css, /\.markdown-preview-view\.is-readable-line-width \.markdown-preview-sizer/);
  assert.match(css, /\.markdown-source-view\.mod-cm6\.is-readable-line-width \.cm-sizer/);
  assert.match(css, /padding-inline:\s*var\(--osc-matched-document-margin-x\)/);
  assert.match(css, /max-width:\s*var\(--osc-matched-document-line-width\)/);
  assert.doesNotMatch(matchedRules.map((rule) => rule.declarations).join("\n"), /\b\d+px\b/);
});

test("Matched body and title metrics use native fallbacks while Native remains untouched", () => {
  const matchedRules = cssRules(css).filter((rule) => rule.selectors.includes(STYLE_MATCHED_DOCUMENT_LAYOUT_CLASS));
  const bodyRule = matchedRules.find((rule) =>
    rule.selectors.includes(".markdown-preview-view")
    && rule.selectors.includes(".markdown-source-view.mod-cm6")
    && rule.declarations.includes("--font-text-size")
  );
  const titleRule = matchedRules.find((rule) =>
    rule.selectors.includes(".inline-title:not([data-level])")
    && rule.declarations.includes("--inline-title-line-height")
  );

  assert.ok(bodyRule);
  assert.match(bodyRule.declarations, /font-family:\s*var\(--font-text\)/);
  assert.match(bodyRule.declarations, /font-size:\s*var\(--font-text-size\)/);
  assert.match(bodyRule.declarations, /font-weight:\s*var\(--osc-text-weight,\s*var\(--font-normal\)\)/);
  assert.match(bodyRule.declarations, /line-height:\s*var\(--osc-line-height,\s*var\(--line-height-normal\)\)/);
  assert.ok(titleRule);
  assert.match(titleRule.declarations, /font-size:\s*var\(--osc-title-size,\s*var\(--inline-title-size\)\)/);
  assert.match(titleRule.declarations, /font-weight:\s*var\(--osc-title-weight,\s*var\(--inline-title-weight\)\)/);
  assert.match(titleRule.declarations, /line-height:\s*var\(--inline-title-line-height\)/);

  const nativeRules = cssRules(css).filter((rule) =>
    !rule.selectors.includes(STYLE_MATCHED_DOCUMENT_LAYOUT_CLASS)
    && /--osc-text-size,|--osc-title-size,/.test(rule.declarations)
  );
  assert.equal(nativeRules.length, 0);
});

test("Matched H1-H6 metrics target Reading headings and Live Preview heading lines", () => {
  const matchedRules = cssRules(css).filter((rule) => rule.selectors.includes(STYLE_MATCHED_DOCUMENT_LAYOUT_CLASS));
  for (let level = 1; level <= 6; level += 1) {
    const rule = matchedRules.find((candidate) =>
      candidate.selectors.includes(`.markdown-preview-view h${level}`)
      && candidate.selectors.includes(`.cm-line.HyperMD-header-${level}`)
    );
    assert.ok(rule, `missing matched H${level} rule`);
    assert.doesNotMatch(rule.selectors, new RegExp(`HyperMD-header-${level}\\s*>\\s*\\.cm-header-${level}`));
    assert.match(rule.declarations, new RegExp(`font-family:\\s*var\\(--osc-h${level}-font-family,\\s*var\\(--h${level}-font\\)\\)`));
    assert.match(rule.declarations, new RegExp(`font-size:\\s*var\\(--osc-h${level}-size,\\s*var\\(--h${level}-size\\)\\)`));
    assert.match(rule.declarations, new RegExp(`font-weight:\\s*var\\(--osc-h${level}-weight,\\s*var\\(--h${level}-weight\\)\\)`));
    assert.match(rule.declarations, new RegExp(`line-height:\\s*var\\(--h${level}-line-height\\)`));
  }
});

test("Matched layout does not manipulate CodeMirror or native syntax behavior", () => {
  const renderingSource = source.replace(/class PathSuggest[\s\S]*?PathSuggest.nextId = 0;/, "");
  assert.doesNotMatch(renderingSource, /MutationObserver|EditorView|ViewPlugin|requestMeasure|\.dispatch\(/);
  const matchedCss = cssRules(css)
    .filter((rule) => rule.selectors.includes(STYLE_MATCHED_DOCUMENT_LAYOUT_CLASS))
    .map((rule) => `${rule.selectors} { ${rule.declarations} }`)
    .join("\n");
  assert.doesNotMatch(matchedCss, /\.cm-formatting|\.cm-cursor|\.cm-selection|color\s*:|visibility\s*:|display\s*:|transform\s*:|!important/);
});

test("bottom-left controls selection survives settings normalization but is not profile- or path-controlled", () => {
  const loaded = normalizeSettings({
    interface: { settingsIconPosition: "themepro" },
    global: { h3Color: "#123456" },
    overrides: [{
      id: "work",
      type: "folder",
      pattern: "Work",
      modules: { headings: true },
      profile: { bottomLeftControlsPosition: BOTTOM_LEFT_CONTROLS_POSITION_LEFT, settingsIconPosition: "themepro", h3Color: "#abcdef" }
    }]
  });
  assert.equal(loaded.interface.bottomLeftControlsPosition, BOTTOM_LEFT_CONTROLS_POSITION_LEFT);
  assert.equal(normalizeSettings(loaded).interface.bottomLeftControlsPosition, BOTTOM_LEFT_CONTROLS_POSITION_LEFT);
  assert.equal(Object.hasOwn(loaded.overrides[0].profile, "bottomLeftControlsPosition"), false);
  assert.equal(Object.hasOwn(loaded.overrides[0].profile, "settingsIconPosition"), false);
  const match = StyleControllerPlugin.prototype.getProfileForPath.call({ settings: loaded }, "Work/Note.md");
  assert.equal(Object.hasOwn(match.profile, "settingsIconPosition"), false);

  const snapshot = createConfigurationSnapshot(loaded);
  assert.equal(Object.hasOwn(snapshot, "interface"), false);
});

test("Interface settings use the section Apply/Revert transaction", () => {
  assert.match(source, /\["interface", "Interface"\]/);
  assert.match(source, /activeTab === "interface"/);
  assert.match(source, /getSectionContext\("interface:root"/);
  assert.match(source, /setName\("Bottom-left controls position"\)/);
  assert.match(source, /addOption\(BOTTOM_LEFT_CONTROLS_POSITION_NATIVE, "Native"\)/);
  assert.match(source, /addOption\(BOTTOM_LEFT_CONTROLS_POSITION_LEFT, "Left"\)/);
  assert.match(source, /setName\("Reading\/editing layout"\)/);
  assert.match(source, /share safe text metrics and horizontal document geometry/);
  assert.match(source, /addOption\(READING_EDITING_LAYOUT_NATIVE, "Native"\)/);
  assert.match(source, /addOption\(READING_EDITING_LAYOUT_MATCHED, "Matched"\)/);
  assert.match(source, /context\.value\.readingEditingLayout = value/);
  assert.match(source, /this\.noteDraftMutation\(context\.value\)/);
  assert.match(source, /status\.setText\(dirty \? "Unsaved changes" : "Applied"\)/);
});

test("section drafts stay independent until their own Apply", () => {
  const persisted = { baseText: "native", links: "native" };
  const drafts = new SectionDraftManager();
  const base = drafts.get("base", persisted);
  const links = drafts.get("links", persisted);

  base.value.baseText = "draft base";
  drafts.mark(base.value);
  assert.equal(persisted.baseText, "native");
  assert.equal(base.dirty, true);
  assert.equal(links.dirty, false);

  links.value.links = "draft link";
  drafts.mark(links.value);
  assert.equal(drafts.dirtyEntries().map((entry) => entry.key).sort().join(","), "base,links");
  assert.equal(persisted.links, "native");
});

test("bold and italic style drafts apply, revert, and persist with profiles and overrides", async () => {
  const persisted = normalizeProfile({ boldFontStyle: "normal", italicFontStyle: "italic" });
  const drafts = new SectionDraftManager();
  const entry = drafts.get("global:boldItalic", persisted);
  entry.value.boldFontStyle = "italic";
  entry.value.italicFontStyle = "normal";
  drafts.mark(entry.value);
  assert.equal(persisted.boldFontStyle, "normal");
  assert.equal(persisted.italicFontStyle, "italic");

  await applyDraftAtomically({
    draft: entry.value,
    normalize: normalizeProfile,
    validate: () => [],
    commit: (candidate) => {
      persisted.boldFontStyle = candidate.boldFontStyle;
      persisted.italicFontStyle = candidate.italicFontStyle;
    },
    persist: async () => {}
  });
  assert.equal(persisted.boldFontStyle, "italic");
  assert.equal(persisted.italicFontStyle, "normal");

  entry.value.boldFontStyle = "normal";
  drafts.mark(entry.value);
  drafts.revert("global:boldItalic", persisted);
  assert.equal(entry.value.boldFontStyle, "italic");
  assert.equal(entry.value.italicFontStyle, "normal");

  const restored = normalizeSettings({
    schemaVersion: SETTINGS_SCHEMA_VERSION,
    global: persisted,
    overrides: [{
      id: "emphasis",
      name: "Emphasis",
      pattern: "Notes",
      modules: { boldItalic: true },
      profile: { boldFontStyle: "normal", italicFontStyle: "italic" }
    }],
    storedConfigurations: [{
      id: "saved-emphasis",
      name: "Saved emphasis",
      data: { global: { boldFontStyle: "italic", italicFontStyle: "normal" } }
    }]
  });
  assert.equal(restored.global.boldFontStyle, "italic");
  assert.equal(restored.global.italicFontStyle, "normal");
  assert.equal(restored.overrides[0].profile.boldFontStyle, "normal");
  assert.equal(restored.overrides[0].profile.italicFontStyle, "italic");
  const saved = restored.storedConfigurations.find((config) => config.id === "saved-emphasis");
  assert.equal(saved.data.global.boldFontStyle, "italic");
  assert.equal(saved.data.global.italicFontStyle, "normal");
});

test("Revert restores the last applied section baseline without persistence", () => {
  const drafts = new SectionDraftManager();
  const source = { value: "applied" };
  const entry = drafts.get("section", source);
  entry.value.value = "unsaved";
  drafts.mark(entry.value);
  assert.equal(entry.dirty, true);

  drafts.revert("section", source);
  assert.equal(entry.value.value, "applied");
  assert.equal(entry.baseline.value, "applied");
  assert.equal(entry.dirty, false);
  assert.equal(source.value, "applied");
});

test("Apply validates before commit and commits only the requested section atomically", async () => {
  const persisted = { baseText: "native", links: "native" };
  let persistCount = 0;
  const result = await applyDraftAtomically({
    draft: { baseText: "draft", links: "other draft" },
    normalize: (value) => value,
    validate: () => [],
    commit: (candidate) => {
      persisted.baseText = candidate.baseText;
    },
    persist: async () => {
      persistCount += 1;
    }
  });
  assert.equal(result.applied, true);
  assert.equal(persistCount, 1);
  assert.deepEqual(persisted, { baseText: "draft", links: "native" });

  let committed = false;
  const invalid = await applyDraftAtomically({
    draft: { baseText: "bad" },
    normalize: (value) => value,
    validate: () => ["invalid draft"],
    commit: () => {
      committed = true;
    },
    persist: async () => {
      throw new Error("must not persist invalid draft");
    }
  });
  assert.equal(invalid.applied, false);
  assert.equal(committed, false);
});

test("failed persistence rolls back the section commit", async () => {
  const persisted = { value: "native" };
  await assert.rejects(() => applyDraftAtomically({
    draft: { value: "draft" },
    normalize: (value) => value,
    validate: () => [],
    commit: (candidate) => {
      persisted.value = candidate.value;
    },
    persist: async () => {
      throw new Error("save failed");
    },
    rollback: () => {
      persisted.value = "native";
    }
  }), /save failed/);
  assert.equal(persisted.value, "native");
});

test("settings UI exposes section Apply/Revert actions and navigation guard", () => {
  for (const title of ["Base text", "Bold and italic", "Links", "Tables", "Code", "Quotes"]) {
    assert.match(source, new RegExp(`renderSettingGroup\\([^\\n]+\\"${title}\\"`));
  }
  assert.match(source, /renderHeadingGroup\([^\n]+context/);
  assert.match(source, /renderImageGroup\([^\n]+context/);
  assert.match(source, /createEl\("button", \{ text: "Apply"/);
  assert.match(source, /createEl\("button", \{ text: "Revert"/);
  assert.match(source, /Apply or Revert unsaved changes before you/);
  assert.match(source, /Unsaved Style Controller changes were not applied/);
  assert.match(source, /global:baseText/);
  assert.match(source, /global:boldItalic/);
  assert.match(source, /global:code/);
  assert.match(source, /override:\$\{override\.id\}/);
  assert.match(source, /callouts:style/);
  assert.match(source, /callouts:spacing/);
  assert.deepEqual(PROFILE_SECTION_FIELDS.baseText.includes("boldColor"), false);
  assert.deepEqual(PROFILE_SECTION_FIELDS.boldItalic.includes("boldColor"), true);
});

test("Base text owns only base controls and its preview contains regular text only", () => {
  assert.deepEqual(Array.from(PROFILE_SECTION_FIELDS.baseText), [
    "textWeight", "lineHeight", "lineHeightValue", "lineHeightUnit", "textColor", "backgroundColor", "accentColor"
  ]);
  const baseControls = source.slice(source.indexOf("  renderBaseTextControls(parent"), source.indexOf("  renderHeadingGroup(parent"));
  assert.doesNotMatch(baseControls, /bold|italic/i);
  assert.doesNotMatch(baseControls, /fontFamily|textSize|Font family|Text size/);
  assert.equal(STYLE_FIELD_REGISTRY.fontFamily, undefined);
  assert.equal(STYLE_FIELD_REGISTRY.textSize, undefined);
  assert.match(baseControls, /\["lineHeight", "Line height", "1\.65"\]/);
  assert.match(source, /addLineHeightControl[\s\S]*type: "number"[\s\S]*LINE_HEIGHT_UNITS\.forEach/);
  assert.doesNotMatch(css, /var\(--osc-font-family/);
  assert.doesNotMatch(css, /var\(--osc-text-size/);
  assert.match(css, /font-family:\s*var\(--font-text\)/);
  assert.match(css, /font-size:\s*var\(--font-text-size\)/);
  const previewMethod = source.slice(source.indexOf("  renderSectionPreview(parent"), source.indexOf("  renderHeadingPreview(parent"));
  const baseBranch = previewMethod.slice(previewMethod.indexOf('title === "Base text"'), previewMethod.indexOf('title === "Bold and italic"'));
  assert.match(baseBranch, /Regular body text preview/);
  assert.doesNotMatch(baseBranch, /createEl\("strong"|createEl\("em"|\*\*|\*italic/);
});

test("Appearance-owned legacy values are preserved but no longer applied", () => {
  const profile = normalizeProfile({
    fontFamily: "Legacy Font, serif",
    textSize: "19px",
    lineHeight: "1.7rem",
    textColor: "#123456",
    unrelatedFutureField: "preserved"
  });
  assert.equal(profile.fontFamily, "Legacy Font, serif");
  assert.equal(profile.textSize, "19px");
  assert.equal(profile.lineHeight, "1.7rem");
  assert.equal(profile.lineHeightValue, "1.7");
  assert.equal(profile.lineHeightUnit, "rem");
  assert.equal(profile.textColor, "#123456");
  assert.equal(profile.unrelatedFutureField, "preserved");

  const element = fakeElement();
  applyProfileCssVariables(element, profile);
  assert.equal(element.css.has("--osc-font-family"), false);
  assert.equal(element.css.has("--osc-text-size"), false);
  assert.equal(element.css.get("--osc-line-height"), "1.7rem");
});

test("Line height migrates to explicit value and unit without changing legacy CSS semantics", () => {
  assert.deepEqual(Array.from(LINE_HEIGHT_UNITS), ["unitless", "px", "rem", "em", "%", "pt"]);
  const unitless = normalizeProfile({ lineHeight: "1.65" });
  assert.equal(unitless.lineHeightValue, "1.65");
  assert.equal(unitless.lineHeightUnit, "unitless");
  assert.equal(lineHeightCssValue(unitless), "1.65");

  const sized = normalizeProfile({ lineHeight: "24px" });
  assert.equal(sized.lineHeightValue, "24");
  assert.equal(sized.lineHeightUnit, "px");
  assert.equal(lineHeightCssValue(sized), "24px");

  const structured = normalizeProfile({ lineHeight: "9px", lineHeightValue: "1.8", lineHeightUnit: "em" });
  assert.equal(structured.lineHeight, "1.8em");
  assert.equal(lineHeightCssValue(structured), "1.8em");
  const optional = normalizeOptionalProfile({ unrelatedFutureField: "preserved" });
  assert.equal(optional.lineHeight, "");
  assert.equal(optional.lineHeightValue, "");
  assert.equal(optional.lineHeightUnit, "");
  assert.equal(optional.unrelatedFutureField, "preserved");
  assert.match(source, /fields\.includes\("lineHeightValue"\)[\s\S]*isValidLineHeightValue[\s\S]*LINE_HEIGHT_UNITS\.includes/);
});

test("Bold and italic owns exactly one complete control set and a real Markdown preview", () => {
  assert.deepEqual(Array.from(PROFILE_SECTION_FIELDS.boldItalic), [
    "boldFontFamily", "boldFontStyle", "boldWeight", "boldColor",
    "italicFontFamily", "italicFontStyle", "italicSize", "italicWeight", "italicColor"
  ]);
  PROFILE_SECTION_FIELDS.boldItalic.forEach((field) => assert.equal(STYLE_FIELD_REGISTRY[field].group, "boldItalic"));
  const profileSection = source.slice(source.indexOf("  renderProfileSection(parent"), source.indexOf("  renderSettingGroup(parent"));
  PROFILE_SECTION_FIELDS.boldItalic.forEach((field) => {
    assert.equal((profileSection.match(new RegExp(`\\["${field}"`, "g")) || []).length, 1, field);
  });
  const previewMethod = source.slice(source.indexOf("  renderSectionPreview(parent"), source.indexOf("  renderHeadingPreview(parent"));
  const emphasisBranch = previewMethod.slice(previewMethod.indexOf('title === "Bold and italic"'), previewMethod.indexOf('title === "Links"'));
  assert.match(emphasisBranch, /MarkdownRenderer\.renderMarkdown/);
  assert.match(emphasisBranch, /\*\*bold text\*\*/);
  assert.match(emphasisBranch, /\*italic text\*/);
  assert.match(emphasisBranch, /createCompactPreview\(parent, "osc-emphasis-preview"\)/);
  assert.match(source, /addFontStyleControl[\s\S]*addOption\("", "Native\/default"\)[\s\S]*addOption\("normal", "Upright"\)[\s\S]*addOption\("italic", "Italic"\)/);
});

test("every first-tab preview uses one compact semantic shell without pane layout classes", () => {
  const helper = source.slice(source.indexOf("  createCompactPreview(parent"), source.indexOf("  renderTablePreview(parent"));
  assert.match(helper, /osc-mini-preview osc-compact-preview osc-style-scope/);
  assert.match(helper, /osc-compact-preview-content markdown-preview-view markdown-rendered/);
  assert.doesNotMatch(helper, /markdown-source-view|mod-cm6|(?:^|[\s"])view-content/u);

  for (const previewClass of [
    "osc-base-preview",
    "osc-emphasis-preview",
    "osc-links-preview",
    "osc-heading-preview",
    "osc-table-preview",
    "osc-code-preview",
    "osc-quote-preview",
    "osc-image-preview"
  ]) {
    assert.match(source, new RegExp(`createCompactPreview\\([^\\n]+${previewClass}`), previewClass);
  }

  const compactRule = cssRules(css).find((rule) => rule.selectors === ".osc-mini-preview.osc-compact-preview");
  assert.ok(compactRule);
  assert.match(compactRule.declarations, /height: auto/);
  assert.match(compactRule.declarations, /min-height: 0/);
  assert.match(compactRule.declarations, /flex: 0 0 auto/);
  assert.doesNotMatch(compactRule.declarations, /(?:min-)?height:\s*\d+(?:px|rem|vh)/);

  const contentRule = cssRules(css).find((rule) => rule.selectors.includes("osc-compact-preview-content.markdown-preview-view"));
  assert.ok(contentRule);
  assert.match(contentRule.declarations, /height: auto/);
  assert.match(contentRule.declarations, /min-height: 0/);
  assert.match(contentRule.declarations, /overflow: visible/);
  assert.match(contentRule.declarations, /padding: 0/);
  assert.match(contentRule.declarations, /position: static/);
  assert.doesNotMatch(contentRule.declarations, /flex-grow:\s*[1-9]/);
});

test("heading preview restores H1 locally and preserves the three-row grid order", () => {
  assert.match(css, /\.osc-heading-preview \.osc-heading-preview-grid > h1\s*\{\s*display: block/);
  assert.doesNotMatch(css, /(?:^|,)\s*h1\s*\{[^}]*display: block/s);
  assert.match(css, /\.osc-heading-preview-title\s*\{[^}]*grid-column: 1 \/ -1/s);
  assert.match(css, /\.osc-heading-preview-grid > h1,[\s\S]*\.osc-heading-preview-grid > h6\s*\{[^}]*margin: 0/s);
  const headingMethod = source.slice(source.indexOf("  renderHeadingPreview(parent"), source.indexOf("  updatePreview(profile"));
  assert.match(headingMethod, /createCompactPreview\(parent, "osc-heading-preview"\)/);
  assert.match(headingMethod, /for \(let level = 1; level <= 6; level \+= 1\)/);
  assert.doesNotMatch(headingMethod, /markdown-source-view|mod-cm6/);
});

test("native font stacks remove corrupted tokens and duplicates without losing Unicode families", () => {
  const raw = '"??", "??", ui-sans-serif, "system-ui", system-ui, "Noto Sans CJK JP", 游ゴシック, "�"';
  assert.equal(
    normalizeNativeFontFamilyStack(raw),
    'ui-sans-serif, system-ui, "Noto Sans CJK JP", 游ゴシック'
  );
  assert.equal(normalizeNativeFontFamilyStack('"宋体", "宋体", sans-serif'), '宋体, sans-serif');
  assert.match(source, /resolvedNativeDisplayValueForField[\s\S]*normalizeNativeFontFamilyStack/);
  assert.match(source, /data-osc-native-value", nativeValue/);
  assert.doesNotMatch(source, /profile\[key\]\s*=\s*resolvedNativeDisplayValueForField/);
});

test("active and Off text values use one native horizontal scrollbar without persisting native display text", () => {
  assert.match(source, /class ScrollableSingleLineTextField/);
  assert.match(source, /this\.nativeDisplay\.textContent = this\.displayValue/);
  assert.deepEqual({ ...singleLineScrollState("", "native stack", false) }, {
    native: true,
    nativeVisible: true,
    target: "native"
  });
  assert.deepEqual({ ...singleLineScrollState("", "native stack", true) }, {
    native: true,
    nativeVisible: false,
    target: "input"
  });
  assert.deepEqual({ ...singleLineScrollState("custom stack", "native stack", false) }, {
    native: false,
    nativeVisible: false,
    target: "input"
  });
  assert.deepEqual({ ...singleLineScrollState("", "", false) }, {
    native: false,
    nativeVisible: false,
    target: "input"
  });
  assert.doesNotMatch(source, /singleLineScrollGeometry|osc-scroll-text-track|osc-scroll-text-thumb/);
  assert.doesNotMatch(source, /setPointerCapture|releasePointerCapture|handleWheel|startTrackDrag|moveTrackDrag/);
  assert.doesNotMatch(source, /scrollLeft\s*=|scrollLeft\s*\+=/);
  assert.doesNotMatch(source, /profile\[[^\]]+\]\s*=\s*(?:displayValue|this\.displayValue|nativeDisplay\.textContent)/);

  assert.match(css, /\.osc-scroll-text-field\s*\{[\s\S]*min-width:\s*0[\s\S]*overflow:\s*hidden/);
  assert.match(source, /this\.viewport\.className = "osc-scroll-text-viewport"[\s\S]*this\.viewport\.appendChild\(input\)[\s\S]*this\.viewport\.appendChild\(this\.nativeDisplay\)/);
  assert.match(css, /\.osc-scroll-text-viewport\s*\{[\s\S]*overflow-x:\s*auto[\s\S]*overflow-y:\s*hidden/);
  assert.match(css, /\.osc-scroll-text-viewport > input\[type="text"\]\s*\{[\s\S]*field-sizing:\s*content[\s\S]*min-width:\s*100%[\s\S]*width:\s*max-content/);
  assert.match(css, /\.osc-scroll-text-native\s*\{[\s\S]*min-width:\s*100%[\s\S]*width:\s*max-content/);
  assert.match(css, /height:\s*calc\(var\(--osc-control-height\) \+ var\(--osc-native-scrollbar-space\)\)/);
  assert.match(css, /--osc-native-scrollbar-space:\s*var\(--size-4-3\)/);
  assert.match(css, /padding-bottom:\s*var\(--osc-native-scrollbar-space\)/);
  assert.match(css, /\.osc-scroll-text-native\s*\{[\s\S]*color:\s*var\(--text-muted\)/);
  assert.match(css, /\.osc-scroll-text-native\s*\{[\s\S]*display:\s*none[\s\S]*opacity:\s*0/);
  assert.match(css, /\.osc-scroll-text-native\s*\{[\s\S]*pointer-events:\s*none/);
  assert.match(css, /\.osc-scroll-text-field\.is-native:not\(\.is-editing-native\) \.osc-scroll-text-native/);
  assert.match(css, /\.osc-scroll-text-field\.is-native:not\(\.is-editing-native\) \.osc-scroll-text-native\s*\{[^}]*display:\s*block[^}]*pointer-events:\s*auto/s);
  assert.doesNotMatch(css, /osc-scroll-text-(?:track|thumb)|scrollbar-width:\s*none|::-webkit-scrollbar/);
});

test("clicking the native Off viewport focuses the real empty input for immediate editing", () => {
  assert.match(source, /this\.nativeDisplay\.addEventListener\("click"[\s\S]*this\.editingBlank = true[\s\S]*this\.update\(\)[\s\S]*input\.focus\(\{ preventScroll: true \}\)/);
  assert.match(source, /input\.addEventListener\("focus"[\s\S]*this\.editingBlank = this\.isNativeValue\(\)[\s\S]*this\.update\(\)/);
  assert.match(source, /input\.addEventListener\("input"[\s\S]*this\.editingBlank = false[\s\S]*this\.update\(\)/);
  assert.match(source, /input\.addEventListener\("blur"[\s\S]*this\.editingBlank = false[\s\S]*this\.update\(\)/);
  assert.doesNotMatch(source, /(?:wheel|keydown|keyup|select)"[^\n]*preventDefault/);
});

test("scrollable text enhancement preserves editing, layout, and accessibility while excluding specialized controls", () => {
  assert.match(source, /input\.setAttribute\("aria-describedby"/);
  assert.doesNotMatch(source, /input\.addEventListener\("keydown"[\s\S]{0,200}preventDefault/);
  assert.match(source, /addFontControl[\s\S]*addScrollableTextField\(input, resolvedDefault \|\| placeholder\)/);
  assert.match(source, /addDirectFontControl[\s\S]*addScrollableTextField\(input, resolvedDefault \|\| placeholder\)/);
  assert.match(source, /const status = wrapper\.createEl\("span", \{ cls: "osc-font-status"[\s\S]*addScrollableTextField\(input/);

  const scrollCss = css.match(/\.osc-scroll-text-field\s*\{[\s\S]*?\.osc-scroll-text-field:has\(input:disabled\)[\s\S]*?\}/)?.[0] || "";
  assert.match(scrollCss, /min-width:\s*0/);
  assert.match(scrollCss, /overflow:\s*hidden/);
  assert.doesNotMatch(scrollCss, /input\[type="(?:number|color)"\]|select|textarea|checkbox/);
  assert.match(source, /addSizeControl[\s\S]*type: "number"/);
  assert.match(source, /addColorControl[\s\S]*type: "color"/);
  assert.match(source, /new PathSuggest\(this\.app, text\.inputEl/);
});

test("all applicable Off controls share muted value styling without fading labels or status", () => {
  assert.match(source, /function bindControlInactiveState\(setting, isActive\)/);
  assert.match(source, /settingEl\.toggleClass\("osc-control-off", !active\)/);
  assert.match(source, /addTextSetting[\s\S]*bindControlInactiveState\(setting/);
  assert.match(source, /addDirectSetting[\s\S]*bindControlInactiveState\(setting/);
  assert.match(source, /addImageAlignmentControl[\s\S]*bindControlInactiveState\(setting/);
  assert.match(source, /addHeadingSpaceAboveControl[\s\S]*updateControlInactiveState\(setting\.settingEl, enabled\)/);
  assert.match(css, /\.setting-item\.osc-control-off \.setting-item-control input:not\(\[type="checkbox"\]\):not\(\[type="color"\]\)/);
  assert.match(css, /\.setting-item\.osc-control-off \.setting-item-control input\[type="color"\]\s*\{[^}]*opacity:\s*var\(--icon-opacity\)/s);
  assert.match(css, /\.setting-item\.osc-control-off \.osc-scroll-text-native\s*\{[^}]*color:\s*var\(--text-faint\)[^}]*opacity:\s*var\(--icon-opacity\)/s);
  assert.match(css, /\.setting-item\.osc-control-off \.setting-item-control input:not\(\.osc-scroll-text-input\)::placeholder/);
  assert.match(css, /\.osc-scroll-text-field\.is-native input\[type="text"\]::placeholder\s*\{[^}]*color:\s*transparent/s);
  assert.doesNotMatch(css, /\.osc-control-off[^{}]*(?:\.setting-item-name|\.setting-item-info|\.osc-value-status)/);
});

test("preview corrections introduce no important declarations", () => {
  assert.doesNotMatch(css, /!important/);
  assert.doesNotMatch(source, /!important/);
});

test("all section previews use the production profile pipeline and draft handlers update immediately", () => {
  assert.match(source, /function applyProfileToPreview\(element, profile\)[\s\S]*applyProfileCssVariables\(element, profile\)[\s\S]*applyProfileStateClasses\(element, profile\)/);
  for (const selector of ["osc-base-preview", "osc-emphasis-preview", "osc-links-preview", "osc-heading-preview", "osc-rich-preview"]) {
    assert.match(source, new RegExp(selector));
  }
  for (const method of ["addTextSetting", "addSizeControl", "addColorControl", "addFontControl", "addWeightControl", "addFontStyleControl", "addImageAlignmentControl", "addImageRespectExplicitSizeControl"]) {
    const start = source.indexOf(`  ${method}(`);
    const next = source.indexOf("\n  }\n\n  ", start);
    assert.ok(start >= 0, method);
    assert.match(source.slice(start, next > start ? next : source.length), /updateDraftPreview/, method);
  }
  assert.doesNotMatch(css, /--osc-preview-(?:font|title|heading|link|table|blockquote)/);
});

test("native values are resolved semantically, displayed without persistence, and refreshed on theme changes", () => {
  assert.match(source, /nativeSemanticElementForField/);
  assert.match(source, /function nativeActiveElementForField\(field\)/);
  assert.match(source, /STYLE_FIELD_REGISTRY\[field\]\?\.selectors/);
  assert.match(source, /nativeSemanticProbeUsesReadingView[\s\S]*\.markdown-preview-view[\s\S]*\.markdown-source-view/);
  assert.match(source, /nativeActiveElementForField\(field\)[\s\S]*nativeSemanticElementForField\(probe, field\)/);
  assert.match(source, /\.markdown-source-view\.mod-cm6 \.cm-inline-code/);
  assert.match(source, /--osc-native-inline-code-line-height/);
  assert.match(source, /function resolvedNativePreviewValueForField\(field, profile = null\)/);
  assert.match(source, /return "transparent"/);
  assert.match(source, /String\(style\[property\] \|\| ""\)\.trim\(\)/);
  assert.match(source, /nativeProps\[variable\] = resolvedNativePreviewValueForField\(field, profile\)/);
  assert.match(source, /createEl\("p", \{ cls: "osc-inline-code-row" \}\)[\s\S]*createEl\("code", \{ text: "inline code sample"/);
  assert.match(css, /\.osc-rich-preview \.osc-inline-code-preview[\s\S]*line-height: var\(--osc-native-inline-code-line-height\)/);
  assert.match(source, /inline-title/);
  assert.match(source, /probe\.ownerDocument\.defaultView/);
  assert.match(source, /view\.getComputedStyle\(element\)/);
  assert.match(source, /nativeSemanticProbeScope/);
  assert.match(source, /profileWithNativeField/);
  assert.match(source, /data-osc-native-value/);
  assert.doesNotMatch(source, /"Title size", "40"|"Title weight", "400"/);
  assert.match(source, /workspace\.on\("css-change"[\s\S]*refreshNativeDefaults/);
  assert.match(source, /refreshNativeDefaults\(\)[\s\S]*refreshPreservingScroll/);
  assert.doesNotMatch(source, /profile\[key\]\s*=\s*nativeValue/);
});

test("legacy Base text override modules retain emphasis through the new logical module", () => {
  const settings = normalizeSettings({
    overrides: [{ id: "legacy", modules: { baseText: true }, profile: { boldWeight: "650" } }]
  });
  assert.equal(settings.overrides[0].modules.baseText, true);
  assert.equal(settings.overrides[0].modules.boldItalic, true);
  assert.equal(settings.overrides[0].profile.boldWeight, "650");
  assert.match(source, /renderOverrideModuleToggle\(card, draft, "boldItalic", "Bold and italic"\)/);
});

test("the real fenced code block has an auditable ownership fixture", () => {
  const notePath = "Metadata class/Untitled 1.md";
  const fixture = "```text\\nQMSE circuit\\n→ trainable quantum circuit\\n→ quantum measurements\\n→ classical regression\\n→ atomization energy\\n```";
  assert.match(notePath, /Metadata class/);
  assert.match(fixture, /QMSE circuit/);
  assert.deepEqual([...BLOCK_CODE_BACKGROUND_SELECTORS], [
    ".markdown-rendered pre",
    ".markdown-source-view.mod-cm6 .HyperMD-codeblock-bg"
  ]);
  assert.deepEqual([...BLOCK_CODE_TEXT_SELECTORS], [
    ".markdown-rendered pre",
    ".markdown-source-view.mod-cm6 .cm-line.HyperMD-codeblock"
  ]);
  assert.notEqual(STYLE_FIELD_REGISTRY.codeBackground.variable, STYLE_FIELD_REGISTRY.codeBlockBackground.variable);
  assert.equal(STYLE_FIELD_REGISTRY.codeBlockColor.property, "color");
});

test("block background and text stay native unless explicitly active", () => {
  const rules = cssRules(css);
  const backgroundRule = rules.find((rule) => rule.selectors.includes(".markdown-source-view.mod-cm6 .HyperMD-codeblock-bg")
    && rule.declarations.includes("background-color"));
  assert.ok(backgroundRule);
  assert.match(backgroundRule.declarations, /--osc-code-block-background/);
  assert.doesNotMatch(backgroundRule.selectors, /\.markdown-rendered pre code/);

  const blockTextRule = rules.find((rule) => rule.selectors.includes(STYLE_CODE_BLOCK_COLOR_ACTIVE_CLASS)
    && rule.declarations.includes("var(--osc-code-block-color)"));
  assert.ok(blockTextRule);
  assert.match(blockTextRule.selectors, new RegExp(STYLE_CODE_BLOCK_COLOR_ACTIVE_CLASS));
  assert.doesNotMatch(blockTextRule.selectors, /HyperMD-codeblock-bg/);

  const element = fakeElement();
  applyProfileCssVariables(element, normalizeProfile({}));
  applyProfileStateClasses(element, normalizeProfile({}));
  assert.equal(element.css.has("--osc-code-block-background"), false);
  assert.equal(element.classList.contains(STYLE_CODE_BLOCK_COLOR_ACTIVE_CLASS), false);
  applyProfileStateClasses(element, normalizeProfile({ codeBlockColor: "#123456" }));
  assert.equal(element.classList.contains(STYLE_CODE_BLOCK_COLOR_ACTIVE_CLASS), true);
});

test("inline and block code fields have independent authoritative registry entries", () => {
  const inline = STYLE_FIELD_REGISTRY.codeBackground;
  const block = STYLE_FIELD_REGISTRY.codeBlockBackground;

  assert.equal(inline.variable, "--osc-code-background");
  assert.equal(block.variable, "--osc-code-block-background");
  assert.notEqual(inline.variable, block.variable);
  assert.equal(inline.property, "background-color");
  assert.equal(block.property, "background-color");
  assert.deepEqual(inline.selectors, INLINE_CODE_SELECTORS);
  assert.deepEqual(block.selectors, BLOCK_CODE_BACKGROUND_SELECTORS);
  assert.ok(block.selectors.some((selector) => selector.endsWith("pre")));
  assert.ok(block.selectors.some((selector) => selector.includes("HyperMD-codeblock")));
  assert.ok(BLOCK_CODE_TEXT_SELECTORS.includes(".markdown-source-view.mod-cm6 .cm-line.HyperMD-codeblock"));
  assert.ok(!BLOCK_CODE_TEXT_SELECTORS.includes(".markdown-source-view.mod-cm6 .HyperMD-codeblock-bg"));
  assert.ok(!inline.selectors.some((selector) => block.selectors.includes(selector)));
  assert.equal(CODE_BACKGROUND_CUSTOM_FIELDS.codeBackground.enabled, "codeBackgroundCustomEnabled");
  assert.equal(CODE_BACKGROUND_CUSTOM_FIELDS.codeBackground.value, "codeBackgroundCustomValue");
  assert.equal(CODE_BACKGROUND_CUSTOM_FIELDS.codeBlockBackground.enabled, "codeBlockBackgroundCustomEnabled");
  assert.equal(CODE_BACKGROUND_CUSTOM_FIELDS.codeBlockBackground.value, "codeBlockBackgroundCustomValue");
});

test("stored code controls retain their editable default while Off emits no override", () => {
  assert.equal(DEFAULT_CODE_BACKGROUND, "#fafafa");
  assert.equal(DEFAULT_PROFILE.codeBackground, "");
  assert.equal(DEFAULT_PROFILE.codeBlockBackground, "");
  assert.equal(DEFAULT_PROFILE.codeBackgroundCustomEnabled, false);
  assert.equal(DEFAULT_PROFILE.codeBlockBackgroundCustomEnabled, false);
  assert.equal(DEFAULT_PROFILE.codeBackgroundCustomValue, "#fafafa");
  assert.equal(DEFAULT_PROFILE.codeBlockBackgroundCustomValue, "#fafafa");

  const created = createDefaultProfile();
  const newSettings = normalizeSettings(null);
  const reset = createNativeConfigurationData();
  const bundledDefault = NATIVE_DEFAULT_CONFIGURATION.data.global;

  for (const profile of [created, newSettings.global, reset.global, bundledDefault]) {
    assert.equal(profile.codeBackground, "");
    assert.equal(profile.codeBlockBackground, "");
    for (const field of ["codeBackground", "codeBlockBackground"]) {
      const state = codeBackgroundUiState(profile, field);
      assert.equal(state.enabled, false);
      assert.equal(state.status, "Off");
      assert.equal(state.displayedValue, "#fafafa");
      assert.equal(state.effectiveValue, "");
    }
  }

  const element = fakeElement();
  applyProfileCssVariables(element, created);
  assert.equal(element.css.has("--osc-code-background"), false);
  assert.equal(element.css.has("--osc-code-block-background"), false);
});

test("custom values survive Off, save/load, export/import, and restore when On", () => {
  assert.equal(normalizeHexColor("#fafafa"), "#fafafa");
  const profile = createDefaultProfile();
  setCodeBackgroundCustomValue(profile, "codeBackground", "#e8e8e8");
  setCodeBackgroundCustomValue(profile, "codeBlockBackground", "#eeeeee");
  setCodeBackgroundCustomEnabled(profile, "codeBackground", true);
  setCodeBackgroundCustomEnabled(profile, "codeBlockBackground", true);

  assert.equal(profile.codeBackground, "#e8e8e8");
  assert.equal(profile.codeBlockBackground, "#eeeeee");
  setCodeBackgroundCustomEnabled(profile, "codeBackground", false);
  assert.equal(profile.codeBackground, "");
  assert.equal(profile.codeBackgroundCustomValue, "#e8e8e8");
  assert.equal(profile.codeBlockBackground, "#eeeeee");

  const loaded = normalizeSettings(JSON.parse(JSON.stringify({ schemaVersion: 2, global: profile })));
  assert.equal(loaded.global.codeBackgroundCustomEnabled, false);
  assert.equal(loaded.global.codeBackgroundCustomValue, "#e8e8e8");
  const snapshot = createConfigurationSnapshot(loaded);
  const exported = configurationToExport({ name: "Code fixture", description: "", data: snapshot });
  const imported = parseConfigurationImport(exported);
  assert.equal(imported.data.global.codeBackground, "");
  assert.equal(imported.data.global.codeBackgroundCustomEnabled, false);
  assert.equal(imported.data.global.codeBackgroundCustomValue, "#e8e8e8");
  assert.equal(imported.data.global.codeBlockBackground, "#eeeeee");
  assert.equal(imported.data.global.codeBlockBackgroundCustomEnabled, true);

  setCodeBackgroundCustomEnabled(imported.data.global, "codeBackground", true);
  assert.equal(imported.data.global.codeBackground, "#e8e8e8");
});

test("Off emits no code variables and custom On remains independent", () => {
  const element = fakeElement();
  const profile = createDefaultProfile();
  applyProfileCssVariables(element, profile);
  assert.equal(element.css.has("--osc-code-background"), false);
  assert.equal(element.css.has("--osc-code-block-background"), false);

  setCodeBackgroundCustomValue(profile, "codeBackground", "#123456");
  setCodeBackgroundCustomEnabled(profile, "codeBackground", true);
  applyProfileCssVariables(element, profile);
  assert.equal(element.css.get("--osc-code-background"), "#123456");
  assert.equal(element.css.has("--osc-code-block-background"), false);

  setCodeBackgroundCustomEnabled(profile, "codeBackground", false);
  applyProfileCssVariables(element, profile);
  assert.equal(element.css.has("--osc-code-background"), false);
  assert.equal(profile.codeBackgroundCustomValue, "#123456");

  clearProfileCssVariables(element);
  assert.equal(element.css.has("--osc-code-block-background"), false);
  assert.equal(element.css.has("--osc-code-background"), false);
});

test("legacy blank and #fafafa migrate Off while custom colors migrate On", () => {
  const migrated = normalizeSettings({
    schemaVersion: 1,
    global: { codeBackground: "", codeBlockBackground: "#fafafa", textColor: "#123456" },
    storedConfigurations: [
      { id: "blank", name: "Blank", data: { global: { codeBackground: "", codeBlockBackground: "" } } },
      { id: "custom", name: "Custom", data: { global: { codeBackground: "#112233", codeBlockBackground: "#445566" } } }
    ]
  });
  assert.equal(migrated.schemaVersion, SETTINGS_SCHEMA_VERSION);
  assert.equal(migrated.global.codeBackground, "");
  assert.equal(migrated.global.codeBlockBackground, "");
  assert.equal(migrated.global.codeBackgroundCustomEnabled, false);
  assert.equal(migrated.global.codeBlockBackgroundCustomEnabled, false);
  assert.equal(migrated.global.codeBackgroundCustomValue, "#fafafa");
  assert.equal(migrated.global.codeBlockBackgroundCustomValue, "#fafafa");
  assert.equal(migrated.global.textColor, "#123456");

  const blank = migrated.storedConfigurations.find((config) => config.id === "blank").data.global;
  const custom = migrated.storedConfigurations.find((config) => config.id === "custom").data.global;
  assert.equal(blank.codeBackgroundCustomEnabled, false);
  assert.equal(blank.codeBlockBackgroundCustomEnabled, false);
  assert.equal(custom.codeBackgroundCustomEnabled, true);
  assert.equal(custom.codeBlockBackgroundCustomEnabled, true);
  assert.equal(custom.codeBackgroundCustomValue, "#112233");
  assert.equal(custom.codeBlockBackgroundCustomValue, "#445566");
  assert.equal(custom.codeBackground, "#112233");
  assert.equal(custom.codeBlockBackground, "#445566");
  assert.deepEqual(normalizeSettings(migrated), migrated);

  const explicitlyOff = normalizeSettings({
    schemaVersion: SETTINGS_SCHEMA_VERSION,
    global: {
      codeBackground: "#fafafa",
      codeBackgroundCustomEnabled: false,
      codeBackgroundCustomValue: "#abcdef",
      codeBlockBackground: "#fafafa",
      codeBlockBackgroundCustomEnabled: false,
      codeBlockBackgroundCustomValue: "#fedcba"
    }
  });
  assert.equal(explicitlyOff.global.codeBackgroundCustomEnabled, false);
  assert.equal(explicitlyOff.global.codeBackgroundCustomValue, "#abcdef");
  assert.equal(explicitlyOff.global.codeBackground, "");
  assert.equal(explicitlyOff.global.codeBlockBackgroundCustomEnabled, false);
  assert.equal(explicitlyOff.global.codeBlockBackgroundCustomValue, "#fedcba");
  assert.equal(explicitlyOff.global.codeBlockBackground, "");
});

test("untouched 0.1.22 automatic defaults migrate to native for global and stored profiles", () => {
  const legacyAutomaticProfile = {
    linkColor: "#00ff33",
    linkHoverColor: "#ff6b9f",
    internalLinkColor: "#6eb47c",
    externalLinkColor: "#66d9ef",
    h1Size: "32px",
    h1Weight: "700",
    h2Size: "24px",
    h2Weight: "700",
    h3Size: "20px",
    h3Weight: "650",
    h4Size: "18px",
    h4Weight: "650",
    h5Size: "16px",
    h5Weight: "600",
    h6Size: "14px",
    h6Weight: "600",
    codeBackground: "#fafafa",
    codeBackgroundCustomEnabled: false,
    codeBackgroundCustomValue: "#fafafa",
    codeBlockBackground: "#fafafa",
    codeBlockBackgroundCustomEnabled: false,
    codeBlockBackgroundCustomValue: "#fafafa"
  };
  const legacyAutomaticCallouts = {
    borderWidth: "2px",
    radius: "8px",
    titleSize: "18px",
    multiColumnBorderColor: "#000000",
    multiColumnBorderWidth: "1px",
    multiColumnBorderStyle: "groove"
  };
  const migrated = normalizeSettings({
    schemaVersion: 4,
    global: legacyAutomaticProfile,
    callouts: legacyAutomaticCallouts,
    storedConfigurations: [{
      id: "legacy-default",
      name: "Legacy default",
      data: { global: legacyAutomaticProfile, callouts: legacyAutomaticCallouts }
    }]
  });

  for (const field of [
    "linkColor", "linkHoverColor", "internalLinkColor", "externalLinkColor",
    ...Array.from({ length: 6 }, (_, index) => [`h${index + 1}Size`, `h${index + 1}Weight`]).flat()
  ]) {
    assert.equal(migrated.global[field], "", `${field} should migrate to native`);
  }
  for (const field of [
    "borderWidth", "radius", "titleSize",
    "multiColumnBorderColor", "multiColumnBorderWidth", "multiColumnBorderStyle"
  ]) {
    assert.equal(migrated.callouts[field], "", `${field} should migrate to native`);
  }
  assert.equal(migrated.global.codeBackground, "");
  assert.equal(migrated.global.codeBlockBackground, "");
  assert.equal(migrated.global.codeBackgroundCustomEnabled, false);
  assert.equal(migrated.global.codeBlockBackgroundCustomEnabled, false);

  const applied = fakeElement();
  applyProfileCssVariables(applied, migrated.global);
  applyProfileStateClasses(applied, migrated.global);
  assert.equal(applied.css.has(STYLE_FIELD_REGISTRY.linkColor.variable), false);
  assert.equal(applied.css.has(STYLE_FIELD_REGISTRY.h1Size.variable), false);
  assert.equal(applied.classList.contains(styleFieldActiveClass("linkColor")), false);
  assert.equal(applied.classList.contains(styleFieldActiveClass("h1Size")), false);
  applyCalloutCssVariables(applied, migrated.callouts);
  STYLE_CALLOUT_ACTIVE_CLASSES.forEach((className) => {
    assert.equal(applied.classList.contains(className), false);
  });

  const stored = migrated.storedConfigurations.find((config) => config.id === "legacy-default").data;
  assert.equal(stored.global.linkColor, "");
  assert.equal(stored.global.h1Size, "");
  assert.equal(stored.global.h6Weight, "");
  assert.equal(stored.callouts.borderWidth, "");
  assert.equal(stored.callouts.multiColumnBorderStyle, "");
  assert.deepEqual(normalizeSettings(migrated), migrated);
});

test("0.1.22 customized groups and shipped state remain exact through migration", () => {
  const migrated = normalizeSettings({
    schemaVersion: 4,
    interface: { readingEditingLayout: READING_EDITING_LAYOUT_MATCHED },
    global: {
      linkColor: "#123456",
      linkHoverColor: "#ff6b9f",
      internalLinkColor: "#6eb47c",
      externalLinkColor: "#66d9ef",
      h1Size: "36px",
      h1Weight: "700",
      h2Size: "24px",
      h2Weight: "700",
      h3Size: "20px",
      h3Weight: "650",
      h4Size: "18px",
      h4Weight: "650",
      h5Size: "16px",
      h5Weight: "600",
      h6Size: "14px",
      h6Weight: "600",
      lineHeight: "1.8em",
      lineHeightValue: "1.8",
      lineHeightUnit: "em",
      boldWeight: "650",
      italicColor: "#abcdef",
      codeBackground: "#135790",
      codeBackgroundCustomEnabled: true,
      codeBackgroundCustomValue: "#135790",
      codeBlockBackground: "#246801",
      codeBlockBackgroundCustomEnabled: true,
      codeBlockBackgroundCustomValue: "#246801"
    },
    callouts: {
      borderWidth: "3px",
      radius: "8px",
      titleSize: "18px",
      multiColumnBorderColor: "#000000",
      multiColumnBorderWidth: "1px",
      multiColumnBorderStyle: "groove"
    },
    overrides: [{
      id: "path-style",
      name: "Path style",
      enabled: true,
      type: "folder",
      pattern: "Notes",
      modules: { baseText: true, boldItalic: true, headings: true },
      profile: { boldWeight: "725", italicColor: "#fedcba", h2Size: "24px" }
    }],
    storedConfigurations: [{
      id: "custom-profile",
      name: "Custom profile",
      data: {
        global: {
          linkColor: "#654321",
          linkHoverColor: "#ff6b9f",
          internalLinkColor: "#6eb47c",
          externalLinkColor: "#66d9ef",
          h1Size: "38px",
          h1Weight: "700",
          h2Size: "24px",
          h2Weight: "700",
          h3Size: "20px",
          h3Weight: "650",
          h4Size: "18px",
          h4Weight: "650",
          h5Size: "16px",
          h5Weight: "600",
          h6Size: "14px",
          h6Weight: "600"
        },
        callouts: {
          borderWidth: "4px",
          radius: "8px",
          titleSize: "18px",
          multiColumnBorderColor: "#000000",
          multiColumnBorderWidth: "1px",
          multiColumnBorderStyle: "groove"
        },
        overrides: [{
          id: "stored-path",
          enabled: true,
          type: "folder",
          pattern: "Archive",
          modules: { boldItalic: true },
          profile: { italicWeight: "575" }
        }]
      }
    }]
  });

  assert.equal(migrated.interface.readingEditingLayout, READING_EDITING_LAYOUT_MATCHED);
  assert.equal(migrated.global.linkColor, "#123456");
  assert.equal(migrated.global.linkHoverColor, "#ff6b9f");
  assert.equal(migrated.global.h1Size, "36px");
  assert.equal(migrated.global.h2Size, "24px");
  assert.equal(migrated.global.lineHeight, "1.8em");
  assert.equal(migrated.global.lineHeightValue, "1.8");
  assert.equal(migrated.global.lineHeightUnit, "em");
  assert.equal(migrated.global.boldWeight, "650");
  assert.equal(migrated.global.italicColor, "#abcdef");
  assert.equal(migrated.global.codeBackground, "#135790");
  assert.equal(migrated.global.codeBlockBackground, "#246801");
  assert.equal(migrated.callouts.borderWidth, "3px");
  assert.equal(migrated.callouts.radius, "8px");
  assert.equal(migrated.overrides[0].modules.boldItalic, true);
  assert.equal(migrated.overrides[0].profile.boldWeight, "725");
  assert.equal(migrated.overrides[0].profile.italicColor, "#fedcba");
  assert.equal(migrated.overrides[0].profile.h2Size, "24px");
  const stored = migrated.storedConfigurations.find((config) => config.id === "custom-profile").data;
  assert.equal(stored.global.linkColor, "#654321");
  assert.equal(stored.global.linkHoverColor, "#ff6b9f");
  assert.equal(stored.global.h1Size, "38px");
  assert.equal(stored.global.h2Size, "24px");
  assert.equal(stored.callouts.borderWidth, "4px");
  assert.equal(stored.callouts.radius, "8px");
  assert.equal(stored.overrides[0].profile.italicWeight, "575");
});

test("current-schema values matching the legacy signature are treated as intentional", () => {
  const current = normalizeSettings({
    schemaVersion: SETTINGS_SCHEMA_VERSION,
    global: {
      linkColor: "#00ff33",
      linkHoverColor: "#ff6b9f",
      internalLinkColor: "#6eb47c",
      externalLinkColor: "#66d9ef",
      h1Size: "32px",
      h1Weight: "700",
      h2Size: "24px",
      h2Weight: "700",
      h3Size: "20px",
      h3Weight: "650",
      h4Size: "18px",
      h4Weight: "650",
      h5Size: "16px",
      h5Weight: "600",
      h6Size: "14px",
      h6Weight: "600"
    },
    callouts: {
      borderWidth: "2px",
      radius: "8px",
      titleSize: "18px",
      multiColumnBorderColor: "#000000",
      multiColumnBorderWidth: "1px",
      multiColumnBorderStyle: "groove"
    }
  });
  assert.equal(current.global.linkColor, "#00ff33");
  assert.equal(current.global.h1Size, "32px");
  assert.equal(current.global.h6Weight, "600");
  assert.equal(current.callouts.borderWidth, "2px");
  assert.equal(current.callouts.multiColumnBorderStyle, "groove");
});

test("legacy imported italic geometry is cleared only during schema migration", () => {
  const migrated = normalizeSettings({
    schemaVersion: 2,
    global: {
      italicFontFamily: "Times New Roman, Times, serif",
      italicWeight: "400",
      italicColor: "#ac38de"
    }
  });
  assert.equal(migrated.schemaVersion, SETTINGS_SCHEMA_VERSION);
  assert.equal(migrated.global.italicFontFamily, "");
  assert.equal(migrated.global.italicWeight, "");
  assert.equal(migrated.global.italicColor, "#ac38de");
  assert.equal(migrated.global.italicSize, "");

  const explicit = normalizeSettings({
    schemaVersion: SETTINGS_SCHEMA_VERSION,
    global: {
      italicFontFamily: "Times New Roman, Times, serif",
      italicSize: "18px",
      italicWeight: "400"
    }
  });
  assert.equal(explicit.global.italicFontFamily, "Times New Roman, Times, serif");
  assert.equal(explicit.global.italicSize, "18px");
  assert.equal(explicit.global.italicWeight, "400");
});

test("partial path overrides inherit unless an effective background is explicitly configured", () => {
  const optional = normalizeOptionalProfile({});
  assert.equal(optional.codeBackground, "");
  assert.equal(optional.codeBlockBackground, "");
  assert.equal(optional.codeBackgroundCustomEnabled, "");
  assert.equal(optional.codeBlockBackgroundCustomEnabled, "");
  assert.equal(codeBackgroundUiState(optional, "codeBackground", true).status, "Inherit");

  const customOverride = normalizeOptionalProfile({ codeBlockBackground: "#123456" });
  assert.equal(customOverride.codeBackground, "");
  assert.equal(customOverride.codeBlockBackground, "#123456");
  assert.equal(customOverride.codeBlockBackgroundCustomEnabled, true);
});

test("code background UI retains its editable color without applying it while Off", () => {
  const profile = createDefaultProfile();
  for (const field of ["codeBackground", "codeBlockBackground"]) {
    assert.equal(effectiveCodeBackground(profile, field), "");
    const state = codeBackgroundUiState(profile, field);
    assert.equal(state.enabled, false);
    assert.equal(state.inherited, false);
    assert.equal(state.customValue, "#fafafa");
    assert.equal(state.displayedValue, "#fafafa");
    assert.equal(state.effectiveValue, "");
    assert.equal(state.status, "Off");
  }

  setCodeBackgroundCustomValue(profile, "codeBlockBackground", "#334455");
  setCodeBackgroundCustomEnabled(profile, "codeBlockBackground", true);
  assert.equal(codeBackgroundUiState(profile, "codeBlockBackground").displayedValue, "#334455");
  assert.equal(codeBackgroundUiState(profile, "codeBlockBackground").effectiveValue, "#334455");
  assert.match(source, /input\.value = state\.displayedValue/);
  assert.match(source, /toggleClass\("osc-default-color-value", false\)/);
  assert.doesNotMatch(source, /Built-in default:\s*#fafafa/i);
});

test("one compact control automatically maps typed custom values and clearing to On and Off", () => {
  const profile = normalizeProfile({
    codeBackground: "#fafafa",
    codeBackgroundCustomEnabled: false,
    codeBackgroundCustomValue: "#778899",
    codeBlockBackground: "#fafafa",
    codeBlockBackgroundCustomEnabled: false,
    codeBlockBackgroundCustomValue: "#fafafa"
  });
  assert.equal(codeBackgroundUiState(profile, "codeBackground").displayedValue, "#fafafa");
  assert.equal(codeBackgroundUiState(profile, "codeBackground").status, "Off");

  setCodeBackgroundCustomInput(profile, "codeBackground", "#e8e8e8");
  assert.equal(profile.codeBackgroundCustomEnabled, true);
  assert.equal(profile.codeBackgroundCustomValue, "#e8e8e8");
  assert.equal(codeBackgroundUiState(profile, "codeBackground").status, "On");
  assert.equal(codeBackgroundUiState(profile, "codeBackground").displayedValue, "#e8e8e8");
  assert.equal(codeBackgroundUiState(profile, "codeBackground").effectiveValue, "#e8e8e8");
  assert.equal(profile.codeBlockBackground, "");
  assert.equal(profile.codeBlockBackgroundCustomEnabled, false);

  const applied = fakeElement();
  applyProfileCssVariables(applied, profile);
  assert.equal(applied.css.get("--osc-code-background"), "#e8e8e8");
  assert.equal(applied.css.has("--osc-code-block-background"), false);

  setCodeBackgroundCustomInput(profile, "codeBackground", "");
  const cleared = codeBackgroundUiState(profile, "codeBackground");
  assert.equal(profile.codeBackgroundCustomEnabled, false);
  assert.equal(cleared.status, "Off");
  assert.equal(cleared.displayedValue, "#fafafa");
  assert.equal(cleared.effectiveValue, "");
  applyProfileCssVariables(applied, profile);
  assert.equal(applied.css.has("--osc-code-background"), false);
  assert.notEqual(applied.css.get("--osc-code-background"), "#ffffff");

  setCodeBackgroundCustomInput(profile, "codeBlockBackground", "not-a-color");
  assert.equal(codeBackgroundUiState(profile, "codeBlockBackground").status, "Error");
  assert.equal(codeBackgroundUiState(profile, "codeBlockBackground").effectiveValue, "");
});

test("code backgrounds use the standard single-row color-control structure without a toggle", () => {
  const colorMethod = source.slice(source.indexOf("  addColorControl("), source.indexOf("  addFontControl("));
  const codeBranch = colorMethod.slice(colorMethod.indexOf("    if (codeStateFields)"), colorMethod.indexOf("      return;"));
  const textSettingMethod = source.slice(source.indexOf("  addTextSetting("), source.indexOf("  addSizeControl("));

  assert.match(colorMethod, /createDiv\(\{ cls: "osc-color-control" \}\)/);
  assert.doesNotMatch(colorMethod, /osc-code-background-(?:setting|control)/);
  assert.doesNotMatch(codeBranch, /addToggle|ToggleComponent|setDesc/);
  assert.equal((codeBranch.match(/createSpan\(\{ cls: "osc-value-status" \}\)/g) || []).length, 1);
  assert.doesNotMatch(textSettingMethod, /addCodeBackgroundControl/);
  assert.doesNotMatch(css, /osc-code-background-(?:setting|control)/);
  assert.match(colorMethod, /aria-label[^\n]*color picker/);
  assert.match(colorMethod, /aria-label[^\n]*color value/);
});

test("path overrides resolve and apply independently per Markdown leaf", () => {
  const settings = normalizeSettings({
    global: { codeBlockBackground: "#fafafa" },
    overrides: [{
      id: "work",
      name: "Work",
      type: "folder",
      pattern: "Work",
      enabled: true,
      modules: { tablesCodeQuotes: true },
      profile: { codeBlockBackground: "#123456" }
    }]
  });
  const context = { settings };
  const work = StyleControllerPlugin.prototype.getProfileForPath.call(context, "Work/One.md");
  const personal = StyleControllerPlugin.prototype.getProfileForPath.call(context, "Personal/Two.md");
  const workLeaf = fakeElement();
  const personalLeaf = fakeElement();

  applyProfileCssVariables(workLeaf, work.profile);
  applyProfileCssVariables(personalLeaf, personal.profile);
  assert.equal(workLeaf.css.get("--osc-code-block-background"), "#123456");
  assert.equal(personalLeaf.css.has("--osc-code-block-background"), false);
});

test("heading path overrides can control Title without changing H1", () => {
  const settings = normalizeSettings({
    global: { titleSize: "40px", h1Size: "32px" },
    overrides: [{
      id: "title-work",
      name: "Title work",
      type: "folder",
      pattern: "Work",
      enabled: true,
      modules: { headings: true },
      profile: { titleSize: "48px" }
    }]
  });
  const context = { settings };
  const work = StyleControllerPlugin.prototype.getProfileForPath.call(context, "Work/One.md");
  const personal = StyleControllerPlugin.prototype.getProfileForPath.call(context, "Personal/Two.md");
  assert.equal(work.profile.titleSize, "48px");
  assert.equal(work.profile.h1Size, "32px");
  assert.equal(personal.profile.titleSize, "40px");
  assert.equal(personal.profile.h1Size, "32px");
});

test("unload cleanup removes plugin variables and scope classes", () => {
  const element = fakeElement();
  const interfaceRoot = fakeElement();
  applyInterfaceStateClasses(interfaceRoot, { bottomLeftControlsPosition: BOTTOM_LEFT_CONTROLS_POSITION_LEFT });
  element.classList.add(STYLE_SCOPE_CLASS, "osc-scope-0", "style-controller-image-width", STYLE_HEADING_COLOR_ACTIVE_CLASS, STYLE_CODE_BLOCK_COLOR_ACTIVE_CLASS, STYLE_MATCHED_DOCUMENT_LAYOUT_CLASS, ...STYLE_TITLE_ACTIVE_CLASSES);
  element.classList.add(...STYLE_HEADING_COLOR_CLASSES);
  element.classList.add(...STYLE_HEADING_SPACE_ABOVE_CLASSES);
  element.classList.add(...STYLE_PROFILE_FIELD_ACTIVE_CLASSES, ...STYLE_CALLOUT_ACTIVE_CLASSES);
  applyProfileCssVariables(element, normalizeProfile({
    codeBlockBackground: "#fafafa",
    h3Color: "#123456",
    h5SpaceAboveEnabled: true,
    h5SpaceAboveValue: "8",
    h5SpaceAboveUnit: "px"
  }));
  let explorerCleared = false;
  let presetStyleRemoved = false;
  const presetStyles = new Map([[{}, { remove: () => { presetStyleRemoved = true; } }]]);

  element.classList.add("style-controller-match-paragraph-spacing");
  StyleControllerPlugin.prototype.removeStyles.call({
    calloutPresetStyleEls: presetStyles,
    calloutPresetIconTypes: new Set(["email"]),
    getInterfaceRoot: () => interfaceRoot,
    getMarkdownContainers: () => [element],
    clearFileExplorerStyles: () => {
      explorerCleared = true;
    }
  });

  assert.equal(interfaceRoot.classList.contains(STYLE_BOTTOM_LEFT_CONTROLS_LEFT_CLASS), false);
  assert.equal(element.css.has("--osc-code-block-background"), false);
  assert.equal(element.css.has("--osc-h5-space-above"), false);
  assert.equal(element.classList.contains(STYLE_SCOPE_CLASS), false);
  assert.equal(element.classList.contains("osc-scope-0"), false);
  assert.equal(element.classList.contains("style-controller-match-paragraph-spacing"), false);
  assert.equal(element.classList.contains("style-controller-image-width"), false);
  assert.equal(element.classList.contains(STYLE_HEADING_COLOR_ACTIVE_CLASS), false);
  assert.equal(element.classList.contains(STYLE_CODE_BLOCK_COLOR_ACTIVE_CLASS), false);
  assert.equal(element.classList.contains(STYLE_MATCHED_DOCUMENT_LAYOUT_CLASS), false);
  STYLE_HEADING_COLOR_CLASSES.forEach((className) => assert.equal(element.classList.contains(className), false));
  STYLE_HEADING_SPACE_ABOVE_CLASSES.forEach((className) => assert.equal(element.classList.contains(className), false));
  STYLE_TITLE_ACTIVE_CLASSES.forEach((className) => assert.equal(element.classList.contains(className), false));
  STYLE_PROFILE_FIELD_ACTIVE_CLASSES.forEach((className) => assert.equal(element.classList.contains(className), false));
  STYLE_CALLOUT_ACTIVE_CLASSES.forEach((className) => assert.equal(element.classList.contains(className), false));
  assert.equal(explorerCleared, true);
  assert.equal(presetStyleRemoved, true);
  assert.equal(presetStyles.size, 0);
});

test("preview, reading view, and Live Preview use the same dedicated block variable", () => {
  const rules = cssRules(css);
  const readingBlock = rules.find((rule) => rule.selectors.includes(".markdown-rendered pre") && rule.declarations.includes("background-color"));
  const editorBlock = rules.find((rule) => rule.selectors.includes(".HyperMD-codeblock-bg") && rule.declarations.includes("background-color"));
  const inlineRule = rules.find((rule) => rule.selectors.includes(":not(pre) > code") && rule.declarations.includes("background-color"));

  assert.match(readingBlock.declarations, /background-color:\s*var\(--osc-code-block-background\)/);
  assert.match(editorBlock.declarations, /background-color:\s*var\(--osc-code-block-background\)/);
  assert.match(inlineRule.declarations, /background-color:\s*var\(--osc-code-background\)/);
  assert.doesNotMatch(inlineRule.declarations, /--osc-code-block-background/);
  assert.match(source, /osc-code-block-rendered-preview markdown-rendered/);
  assert.match(source, /applyProfileToPreview\(preview, profile\)/);

  const blockRules = rules.filter((rule) => (
    /code-block-rendered-preview|markdown-rendered pre|HyperMD-codeblock/.test(rule.selectors)
    && !/:not\(.HyperMD-codeblock\)/.test(rule.selectors)
  ));
  blockRules.forEach((rule) => assert.doesNotMatch(rule.declarations, /--osc-code-background(?:\W|$)/));
  const inlineRules = rules.filter((rule) => /osc-inline-code-preview|cm-inline-code|:not\(pre\) > code/.test(rule.selectors));
  inlineRules.forEach((rule) => assert.doesNotMatch(rule.declarations, /--osc-code-block-background/));

  const focusedFixture = normalizeProfile({ codeBackground: "#fafafa", codeBlockBackground: "#fafafa" });
  const element = fakeElement();
  applyProfileCssVariables(element, focusedFixture);
  assert.equal(element.css.has("--osc-code-background"), false);
  assert.equal(element.css.has("--osc-code-block-background"), false);
});

test("code preview keeps native fallback and runtime CSS is limited to callout presets, opt-in layouts and PDF export", () => {
  const codeRules = cssRules(css).filter((rule) => /osc-(?:inline-code-preview|code-block-rendered-preview)/.test(rule.selectors));
  codeRules.forEach((rule) => {
    assert.doesNotMatch(rule.declarations, /background(?:-color)?:\s*(?:#fff(?:fff)?\b|white\b)/i);
    assert.doesNotMatch(rule.declarations, /background(?:-color)?:\s*(?:transparent|inherit|unset)\b/i);
  });
  assert.equal([...source.matchAll(/create(?:El|Element)\(\s*["']style["']/g)].length, 4);
  assert.match(source, /style\.id = CALLOUT_PRESET_STYLE_ID/);
  assert.match(source, /style\.id = ADVANCED_LAYOUT_STYLE_ID/);
  assert.doesNotMatch(source, /CSSStyleSheet|adoptedStyleSheets|insertRule|replaceSync/);
  assert.doesNotMatch(source, /buildProfileRuntimeCss|buildFileExplorerCss/);
  assert.doesNotMatch(source, /\.obsidian(?:\/|\\\\)/);
  assert.doesNotMatch(source, /\b(?:fetch|XMLHttpRequest|WebSocket)\s*\(/);
});

test("fresh settings leave note fields and global callout geometry native", () => {
  const settings = normalizeSettings(null);
  const element = fakeElement();
  applyProfileCssVariables(element, settings.global);
  applyProfileStateClasses(element, settings.global);
  for (const field of [
    "textWeight", "lineHeight", "textColor", "backgroundColor",
    "linkColor", "linkHoverColor", "internalLinkColor", "externalLinkColor",
    "codeBackground", "codeBlockBackground"
  ]) {
    const variable = STYLE_FIELD_REGISTRY[field].variable;
    assert.equal(element.css.has(variable), false, field);
    assert.equal(element.classList.contains(styleFieldActiveClass(field)), false, field);
  }
  for (let level = 1; level <= 6; level += 1) {
    for (const property of ["FontFamily", "Size", "Weight", "Color"]) {
      const field = "h" + level + property;
      assert.equal(settings.global[field], "", field);
      assert.equal(element.classList.contains(styleFieldActiveClass(field)), false, field);
    }
  }
  for (const field of ["borderWidth", "radius", "titleSize", "multiColumnBorderWidth"]) {
    assert.equal(settings.callouts[field], "", field);
  }
  applyCalloutCssVariables(element, settings.callouts);
  STYLE_CALLOUT_ACTIVE_CLASSES.forEach((className) => {
    assert.equal(element.classList.contains(className), false, className);
  });
});

test("title and every H1-H6 property use independent registry classes in both note views", () => {
  const values = {
    FontFamily: "serif, sans-serif, monospace",
    Size: "23px",
    Weight: "620",
    Color: "#123456"
  };
  const rules = cssRules(css);
  const fields = [
    ["titleFontFamily", values.FontFamily],
    ["titleSize", values.Size],
    ["titleWeight", values.Weight]
  ];
  for (let level = 1; level <= 6; level += 1) {
    for (const property of ["FontFamily", "Size", "Weight", "Color"]) {
      fields.push(["h" + level + property, values[property]]);
    }
  }
  for (const [field, value] of fields) {
    const profile = normalizeProfile({ [field]: value });
    const element = fakeElement();
    applyProfileCssVariables(element, profile);
    applyProfileStateClasses(element, profile);
    const className = styleFieldActiveClass(field);
    assert.equal(element.classList.contains(className), true, field);
    const rule = rules.find((candidate) => candidate.selectors.includes(className));
    assert.ok(rule, field + " CSS rule");
    assert.match(rule.selectors, /\.markdown-preview-view/, field);
    assert.match(rule.selectors, /\.markdown-source-view\.mod-cm6/, field);
    profile[field] = "";
    applyProfileCssVariables(element, profile);
    applyProfileStateClasses(element, profile);
    assert.equal(element.classList.contains(className), false, field + " Off");
    assert.equal(element.css.has(STYLE_FIELD_REGISTRY[field].variable), false, field + " variable cleanup");
  }
});

test("current image wrappers and legacy rendered images are narrowly supported", () => {
  const rules = cssRules(css);
  const centeredEmbed = rules.find((rule) => (
    rule.selectors.includes("style-controller-image-align-center")
    && rule.selectors.includes(".markdown-preview-view .image-embed")
  ));
  assert.ok(centeredEmbed);
  assert.match(centeredEmbed.declarations, /display:\s*flex/);
  assert.match(centeredEmbed.declarations, /justify-content:\s*center/);
  assert.match(centeredEmbed.declarations, /width:\s*100%/);
  assert.match(centeredEmbed.selectors, /\.markdown-source-view\.mod-cm6 \.image-embed/);
  const boundedEmbed = rules.find((rule) => (
    rule.declarations.includes("max-width: 100%")
    && rule.selectors.includes(".image-embed:not([width]):not([height])")
    && rule.selectors.includes(":has(> .image-wrapper > img:not([width])")
  ));
  assert.ok(boundedEmbed);
  assert.match(boundedEmbed.selectors, /\.markdown-preview-view/);
  assert.match(boundedEmbed.selectors, /\.markdown-source-view\.mod-cm6/);
  const sizedWrapper = rules.find((rule) => (
    rule.declarations.includes("width: var(--osc-image-width)")
    && rule.selectors.includes(".image-wrapper:has(> img:not([width])")
  ));
  assert.ok(sizedWrapper);
  assert.match(sizedWrapper.declarations, /max-width:\s*100%/);
  // Only the Live Preview wrapper is excluded inside tables; image width,
  // explicit-size guards, and Reading/PDF wrapper styling stay intact.
  const liveWrapper = sizedWrapper.selectors.split(",\n").find((selector) => selector.includes(".markdown-source-view.mod-cm6"));
  const readingWrapper = sizedWrapper.selectors.split(",\n").find((selector) => selector.includes(".markdown-preview-view"));
  assert.match(liveWrapper, /:not\(table \.image-wrapper\)$/);
  assert.doesNotMatch(readingWrapper, /:not\(table/);
  for (const view of ["markdown-preview-view", "markdown-source-view.mod-cm6"]) {
    assert.ok(sizedWrapper.selectors.includes(view), view);
  }
  assert.match(sizedWrapper.selectors, /\.image-embed:not\(\[width\]\):not\(\[height\]\)/);
  assert.match(sizedWrapper.selectors, /\.image-wrapper:has\(> img:not\(\[width\]\):not\(\[height\]\)/);
  const respectedWidth = rules.find((rule) => (
    rule.declarations.includes("width: var(--osc-image-width)")
    && rule.selectors.includes("style-controller-respect-explicit-image-size")
    && rule.selectors.includes(":is(p, li, td, th) > img")
  ));
  assert.ok(respectedWidth);
  assert.match(respectedWidth.selectors, /\.image-embed[^,]+ img:not\(\[width\]\)/);
  assert.match(respectedWidth.selectors, /:is\(p, li, td, th\) > img/);
  assert.doesNotMatch(respectedWidth.selectors, /(?:^|,)\s*(?:body\s+)?img/);
  assert.match(source, /image-embed[\s\S]*image-wrapper[\s\S]*createEl\("img"/);
  assert.doesNotMatch(centeredEmbed.declarations + "\n" + boundedEmbed.declarations + "\n" + sizedWrapper.declarations + "\n" + respectedWidth.declarations, /!important/);

  const element = fakeElement();
  const pixelWidth = normalizeProfile({ imageWidth: "500px" });
  applyProfileCssVariables(element, pixelWidth);
  applyProfileStateClasses(element, pixelWidth);
  assert.equal(element.css.get("--osc-image-width"), "500px");
  assert.equal(element.classList.contains("style-controller-respect-explicit-image-size"), true);

  const percentWidth = normalizeProfile({ imageAlignment: "right", imageWidth: "45%" });
  applyProfileCssVariables(element, percentWidth);
  applyProfileStateClasses(element, percentWidth);
  assert.equal(element.css.get("--osc-image-width"), "45%");
  assert.equal(element.classList.contains("style-controller-image-align-right"), true);
  assert.equal(element.classList.contains("style-controller-image-width"), true);
  assert.equal(element.classList.contains("style-controller-respect-explicit-image-size"), true);

  percentWidth.imageRespectExplicitSize = "false";
  applyProfileStateClasses(element, percentWidth);
  assert.equal(element.classList.contains("style-controller-respect-explicit-image-size"), false);
  assert.equal(element.classList.contains("style-controller-ignore-explicit-image-size"), true);
});

test("File Explorer fields and prefix are independently opt-in", () => {
  const element = fakeElement();
  const blank = Object.fromEntries(Object.keys(FILE_EXPLORER_FIELD_ACTIVE_CLASSES).map((field) => [field, ""]));
  applyFileExplorerCssVariables(element, blank);
  Object.entries(FILE_EXPLORER_FIELD_ACTIVE_CLASSES).forEach(([field, className]) => {
    assert.equal(element.classList.contains(className), false, field);
    assert.equal(element.css.has(FILE_EXPLORER_FIELD_VARIABLES[field]), false, field);
  });
  applyFileExplorerCssVariables(element, { ...blank, folderColor: "#123456" });
  assert.equal(element.classList.contains(FILE_EXPLORER_FIELD_ACTIVE_CLASSES.folderColor), true);
  assert.equal(element.css.get(FILE_EXPLORER_FIELD_VARIABLES.folderColor), "#123456");
  applyFileExplorerCssVariables(element, { ...blank, fontFamily: "inherit" });
  assert.equal(element.classList.contains(FILE_EXPLORER_FIELD_ACTIVE_CLASSES.fontFamily), false);
  assert.equal(element.css.has(FILE_EXPLORER_FIELD_VARIABLES.fontFamily), false);
  assert.match(css, /\.style-controller-file-explorer-file\[data-style-controller-prefix\]::before/);
  assert.match(css, /\.osc-file-explorer-preview \.nav-file-title\[data-osc-file-preview-prefix\]::before/);
});

test("File Explorer indentation color reaches folder children and clears on Off", () => {
  const folder = fakeElement();
  folder.classList.add("nav-folder");
  const title = fakeElement();
  title.parentElement = folder;
  applyFileExplorerIndentGuide(title, { indentLineColor: "#123456" });
  assert.equal(folder.css.get(FILE_EXPLORER_FIELD_VARIABLES.indentLineColor), "#123456");
  assert.equal(folder.classList.contains(FILE_EXPLORER_FIELD_ACTIVE_CLASSES.indentLineColor), true);
  applyFileExplorerIndentGuide(title, { indentLineColor: "" });
  assert.equal(folder.css.has(FILE_EXPLORER_FIELD_VARIABLES.indentLineColor), false);
  assert.equal(folder.classList.contains(FILE_EXPLORER_FIELD_ACTIVE_CLASSES.indentLineColor), false);
  assert.match(css, /\.nav-folder\.style-controller-file-explorer-indent-line-color-active\s*\{\s*--nav-indentation-guide-color:/);
  assert.doesNotMatch(css, /\.style-controller-file-explorer-folder\.style-controller-file-explorer-indent-line-color-active\s*\{/);
});

test("alternating table rows cover Reading View and Live Preview widgets", () => {
  const rule = cssRules(css).find((candidate) => candidate.selectors.includes("style-controller-field-table-row-alt-background-active"));
  assert.ok(rule);
  assert.match(rule.selectors, /\.markdown-preview-view tbody tr:nth-child\(even\)/);
  assert.match(rule.selectors, /\.markdown-source-view\.mod-cm6 \.cm-table-widget tbody tr:nth-child\(even\)/);
  assert.match(rule.declarations, /background:\s*var\(--osc-table-row-alt-background\)/);
  assert.doesNotMatch(rule.declarations, /!important/);
});

test("global callout preview and note callouts share opt-in runtime state", () => {
  const element = fakeElement();
  applyCalloutCssVariables(element, {
    borderWidth: "3px",
    radius: "",
    titleSize: "",
    titleFontFamily: "",
    multiColumnBorderWidth: "",
    multiColumnBorderStyle: "",
    multiColumnBorderColor: "",
    presets: []
  });
  assert.equal(element.classList.contains(STYLE_CALLOUT_ACTIVE_CLASSES[0]), true);
  STYLE_CALLOUT_ACTIVE_CLASSES.slice(1).forEach((className) => {
    assert.equal(element.classList.contains(className), false);
  });
  applyCalloutCssVariables(element, { titleFontFamily: "inherit", presets: [] });
  assert.equal(element.classList.contains(STYLE_CALLOUT_ACTIVE_CLASSES[3]), false);
  assert.equal(element.css.has("--style-controller-callout-title-font-family"), false);
  assert.match(source, /updateGlobalCalloutPreview[\s\S]*applyCalloutCssVariables\(preview, callouts\)/);
  assert.match(css, /\.osc-style-scope\.style-controller-callout-border-width-active \.callout/);
});

test("named callout CSS matches arbitrary types in both note views without overriding explicit icons", () => {
  const generated = buildCalloutPresetCss([
    { type: "Research-note", color: "#123456", titleColor: "#abcdef", backgroundColor: "#fedcba", icon: "lucide-mail" },
    { type: "white", icon: "none", hideIcon: true },
    { type: 'odd"] { color: red; } /*', color: "#654321" }
  ]);
  assert.match(generated, /\.osc-style-scope:not\(\.osc-callout-preview\) \.callout\[data-callout="research-note" i\]/);
  assert.match(generated, /--callout-color: #123456;/);
  assert.match(generated, /--callout-title-color: #abcdef;/);
  assert.match(generated, /background-color: #fedcba;/);
  assert.match(generated, /:not\(\[data-callout-icon\]\) \{ --callout-icon: lucide-mail; \}/);
  assert.match(generated, /\[data-callout="white" i\]:not\(\[data-callout-icon\]\) > \.callout-title > \.callout-icon \{ display: none; \}/);
  assert.match(generated, /odd\\22 \]/);
  assert.doesNotMatch(generated, /!important|MutationObserver/);
  assert.equal((generated.match(/\[data-callout="research-note" i\] \{/g) || []).length, 1);
  assert.equal(buildCalloutPresetCss([{ type: "a", color: "#111111" }, { type: "A", color: "#222222" }]).includes("#111111"), false);
  assert.doesNotMatch(buildCalloutPresetCss([{ type: "a", icon: "lucide-mail; color: red" }]), /--callout-icon/);
});

test("saved named callout preset fields survive settings normalization", () => {
  const preset = { type: "Research-note", color: "#123456", titleColor: "#abcdef", backgroundColor: "#fedcba", icon: "lucide-mail", hideIcon: false };
  const normalized = normalizeSettings({ callouts: { presets: [preset] } });
  Object.entries(preset).forEach(([key, value]) => assert.equal(normalized.callouts.presets[0][key], value));
  assert.match(source, /updateGlobalCalloutPreview[\s\S]*const preset = spacing \? null : effectiveCalloutPresets\(callouts\.presets\)\.get\("note"\);[\s\S]*applyCalloutPresetToPreview\(preview, preset\)/);
  assert.match(source, /updateCalloutPreview[\s\S]*const effectivePreset = effectiveCalloutPresets\(callouts\.presets\)\.get\(calloutTypeKey\(type\)\) \|\| preset;[\s\S]*applyCalloutPresetToPreview\(preview, effectivePreset\)/);
});

test("callout spacing defaults stay Off and saved global/preset values survive normalization", () => {
  assert.equal(CALLOUT_SPACING_FIELDS.length, 19);
  const settings = normalizeSettings({ callouts: {
    marginTop: "2em", paddingLeft: "5px", bodyFirstMarginTop: "0px", bodyBlockGap: "3px",
    presets: [{ type: "research", marginTop: "4px", titlePaddingBottom: "3px", bodyLastMarginBottom: "0px", bodyBlockGap: "5px" }]
  } });
  assert.equal(settings.callouts.marginTop, "2em");
  assert.equal(settings.callouts.paddingLeft, "5px");
  assert.equal(settings.callouts.bodyFirstMarginTop, "0px");
  assert.equal(settings.callouts.bodyBlockGap, "3px");
  assert.equal(settings.callouts.presets[0].marginTop, "4px");
  assert.equal(settings.callouts.presets[0].titlePaddingBottom, "3px");
  assert.equal(settings.callouts.presets[0].bodyLastMarginBottom, "0px");
  assert.equal(settings.callouts.presets[0].bodyBlockGap, "5px");
  CALLOUT_SPACING_FIELDS.forEach((field) => assert.equal(normalizeSettings({}).callouts[field], ""));
  assert.equal(buildCalloutSpacingCss({}, ".osc-style-scope .callout"), "");
  assert.equal(validCalloutSpacingValue("paddingTop", "-2px"), "");
  assert.equal(validCalloutSpacingValue("marginTop", "-2px"), "-2px");
  assert.equal(validCalloutSpacingValue("bodyBlockGap", "-2px"), "");
  assert.ok(validateCalloutSection({ presets: [{ paddingTop: "-2px" }] }).some((error) => error.includes("paddingTop")));
});

test("global and named spacing target native callout layers without affecting other elements", () => {
  const global = buildCalloutSpacingCss({ marginTop: "2em", paddingRight: "6px", titlePaddingBottom: "4px", bodyPaddingLeft: "3px", bodyFirstMarginTop: "0px", bodyLastMarginBottom: "0px", bodyBlockGap: "3px" }, ".osc-style-scope:not(.osc-callout-preview) .callout");
  const named = buildCalloutPresetCss([{ type: "Research-note", marginTop: "5px", paddingRight: "2px", bodyFirstMarginTop: "1px", bodyBlockGap: "5px" }]);
  assert.match(global, /\.callout \{ margin-top: 2em; padding-right: 6px; \}/);
  assert.match(global, /\.callout > \.callout-title \{ padding-bottom: 4px; \}/);
  assert.match(global, /\.callout > \.callout-content \{ padding-left: 3px; padding-top: 0px; padding-bottom: 0px; \}/);
  assert.match(global, /\.callout > \.callout-content > :first-child \{ margin-top: 0px; \}/);
  assert.match(global, /\.callout > \.callout-content > :last-child \{ margin-bottom: 0px; \}/);
  assert.match(global, /\.callout > \.callout-content > :not\(:last-child\) \{ margin-bottom: 0px; \}/);
  assert.match(global, /\.callout > \.callout-content > \* \+ \* \{ margin-top: 0px; padding-top: 3px; \}/);
  assert.match(named, /\.callout\[data-callout="research-note" i\] \{ margin-top: 5px; padding-right: 2px; \}/);
  assert.match(named, /\.callout\[data-callout="research-note" i\] > \.callout-content \{ padding-top: 1px; \}/);
  assert.match(named, /\.callout\[data-callout="research-note" i\] > \.callout-content > \* \+ \* \{ margin-top: 0px; padding-top: 5px; \}/);
  assert.doesNotMatch(buildCalloutSpacingCss({ paddingTop: "-2px", marginTop: "1px; color: red" }, ".callout"), /color: red|padding-top/);
  assert.match(source, /buildCalloutSpacingCss\(this\.settings\.callouts, globalSelector\)/);
  assert.match(source, /applyCalloutSpacingToPreview\(preview, callouts, effectivePreset, spacing \? preview\.getAttribute/);
  assert.doesNotMatch(global + named, /!important|MutationObserver/);
});

test("every directional callout spacing control maps to its own CSS longhand", () => {
  const values = Object.fromEntries([...CALLOUT_SPACING_FIELDS].map((field, index) => [field, `${index + 1}px`]));
  const entries = [...calloutSpacingEntries(values)];
  for (const [prefix, selector, propertyPrefix] of [
    ["margin", "", "margin"],
    ["padding", "", "padding"],
    ["titlePadding", " > .callout-title", "padding"],
    ["bodyPadding", " > .callout-content", "padding"]
  ]) {
    for (const direction of ["Top", "Right", "Bottom", "Left"]) {
      const field = `${prefix}${direction}`;
      const entry = entries.find((item) => item.field === field);
      assert.equal(entry.selector, selector, field);
      assert.equal(entry.property, `${propertyPrefix}-${direction.toLowerCase()}`, field);
      assert.equal(entry.value, values[field], field);
    }
  }
  assert.equal(entries.length, 23, "title/body and paragraph spacing include reset and padding layers");
  assert.deepEqual(entries.filter((entry) => entry.field === "bodyBlockGap").map((entry) => entry.value), ["0px", "0px", values.bodyBlockGap]);
});

test("spacing preview applies named values after global and leaves Off directions native", () => {
  const values = new Map();
  const target = (name) => ({ style: { setProperty(property, value) { values.set(`${name}:${property}`, value); } } });
  const title = target("title");
  const first = target("first");
  const callout = {
    ...target("callout"),
    querySelectorAll(selector) {
      const found = ({ ":scope > .callout-title": title, ":scope > .callout-content > :first-child": first })[selector];
      return found ? [found] : [];
    }
  };
  applyCalloutSpacingToPreview({ querySelector: () => callout },
    { marginTop: "2em", paddingLeft: "8px", titlePaddingTop: "3px", bodyFirstMarginTop: "1em" },
    { marginTop: "4px", titlePaddingTop: "0px", bodyFirstMarginTop: "0px" });
  assert.equal(values.get("callout:margin-top"), "4px");
  assert.equal(values.get("callout:padding-left"), "8px");
  assert.equal(values.get("title:padding-top"), "0px");
  assert.equal(values.get("first:margin-top"), "0px");
  assert.equal(values.has("callout:margin-right"), false);
});

test("negative named gaps clear inherited positive gap padding in CSS and preview", () => {
  const global = { bodyFirstMarginTop: "12px", bodyLastMarginBottom: "9px" };
  const named = { type: "std", bodyFirstMarginTop: "-3px", bodyLastMarginBottom: "-2px" };
  const css = buildCalloutPresetCss([named]);
  assert.match(css, /\.callout\[data-callout="std" i\] > \.callout-content \{ padding-top: 0px; padding-bottom: 0px; \}/);
  assert.match(css, /\.callout-content > :first-child \{ margin-top: -3px; \}/);
  assert.match(css, /\.callout-content > :last-child \{ margin-bottom: -2px; \}/);
  const values = new Map();
  const target = (name) => ({ style: { setProperty(property, value) { values.set(`${name}:${property}`, value); } } });
  const content = target("content");
  const first = target("first");
  const last = target("last");
  const callout = { querySelectorAll(selector) {
    const found = ({ ":scope > .callout-content": content,
      ":scope > .callout-content > :first-child": first,
      ":scope > .callout-content > :last-child": last })[selector];
    return found ? [found] : [];
  } };
  applyCalloutSpacingToPreview({ querySelector: () => callout }, global, named);
  assert.equal(values.get("content:padding-top"), "0px");
  assert.equal(values.get("content:padding-bottom"), "0px");
  assert.equal(values.get("first:margin-top"), "-3px");
  assert.equal(values.get("last:margin-bottom"), "-2px");
});

test("multi-column border style uses native dropdown and retains saved values", () => {
  assert.deepEqual([...BORDER_STYLES], ["solid", "dashed", "dotted", "double", "groove", "ridge", "inset", "outset", "none"]);
  assert.match(source, /"multiColumnBorderStyle", "Multi-column border style", "groove", "border-style"/);
  assert.match(source, /setting\.addDropdown\(\(dropdown\) => \{[\s\S]*BORDER_STYLES\.forEach/);
  assert.equal(normalizeSettings({ callouts: { multiColumnBorderStyle: "groove" } }).callouts.multiColumnBorderStyle, "groove");
  assert.equal(normalizeSettings({ callouts: { multiColumnBorderStyle: "hidden" } }).callouts.multiColumnBorderStyle, "hidden");
  const element = fakeElement();
  applyCalloutCssVariables(element, { multiColumnBorderStyle: "hidden", multiColumnBorderWidth: "1px", multiColumnBorderColor: "#000000" });
  assert.equal(element.classList.contains(STYLE_CALLOUT_ACTIVE_CLASSES[4]), true, "existing valid hidden value remains effective");
  applyCalloutCssVariables(element, { multiColumnBorderStyle: "bogus", multiColumnBorderWidth: "1px", multiColumnBorderColor: "#000000" });
  assert.equal(element.classList.contains(STYLE_CALLOUT_ACTIVE_CLASSES[4]), false);
  applyCalloutCssVariables(element, { multiColumnBorderStyle: "groove", multiColumnBorderWidth: "1px", multiColumnBorderColor: "#000000" });
  assert.equal(element.classList.contains(STYLE_CALLOUT_ACTIVE_CLASSES[4]), true);
});

test("grey native settings displays and placeholders are left-aligned without changing status or scrolling", () => {
  assert.match(css, /\.osc-settings :is\(input\[type="text"\], input\[type="number"\], select, textarea, \.osc-scroll-text-native\) \{\s*text-align: left;/);
  assert.match(css, /\.osc-settings select \{\s*text-align-last: left;/);
  assert.match(css, /\.osc-scroll-text-viewport\s*\{[^}]*overflow-x:\s*auto/s);
  assert.match(css, /\.osc-value-status\s*\{[^}]*text-align:\s*center/s);
});

test("preset preview uses the saved visual fields and preserves explicit Markdown icons", () => {
  const style = new Map();
  const iconEl = {};
  const classes = new Set();
  const callout = {
    style: { setProperty: (name, value) => style.set(name, value) },
    getAttribute: () => "EMAIL",
    hasAttribute: () => false,
    querySelector: () => iconEl,
    toggleClass: (name, active) => active ? classes.add(name) : classes.delete(name)
  };
  const preview = { querySelector: () => callout };
  const icons = [];
  const preset = { type: "email", color: "#123456", titleColor: "#abcdef", backgroundColor: "#fedcba", icon: "lucide-mail" };
  applyCalloutPresetToPreview(preview, preset, (...args) => icons.push(args));
  assert.equal(style.get("--callout-color"), "#123456");
  assert.equal(style.get("--callout-title-color"), "#abcdef");
  assert.equal(style.get("background-color"), "#fedcba");
  assert.equal(icons[0][1], "lucide-mail");
  applyCalloutPresetToPreview(preview, { ...preset, icon: "none", hideIcon: true }, (...args) => icons.push(args));
  assert.equal(classes.has("style-controller-preview-hide-callout-icon"), true);
  assert.match(css, /\.osc-callout-preview \.callout\.style-controller-preview-hide-callout-icon:not\(\[data-callout-icon\]\)/);
  callout.hasAttribute = () => true;
  applyCalloutPresetToPreview(preview, preset, (...args) => icons.push(args));
  assert.equal(icons.length, 1);
});

test("existing callout icons refresh only for affected types and leave explicit icons alone", () => {
  const iconEl = {};
  const makeCallout = (type, explicit, icon) => ({
    getAttribute: () => type,
    hasAttribute: () => explicit,
    querySelector: () => iconEl,
    getCssPropertyValue: () => icon
  });
  const scope = { querySelectorAll: () => [
    makeCallout("EMAIL", false, "lucide-mail"),
    makeCallout("email", true, "lucide-mail"),
    makeCallout("note", false, "lucide-pencil")
  ] };
  const icons = [];
  refreshCalloutIcons([scope], new Set(["email"]), (_element, icon) => icons.push(icon));
  assert.deepEqual(icons, ["lucide-mail"]);
});

test("saved callout preset stylesheet updates, reverts and cleans up across documents", () => {
  const makeDocument = () => {
    const styles = [];
    return {
      styles,
      head: { appendChild(style) { style.isConnected = true; styles.push(style); } },
      createElement() { return { textContent: "", isConnected: false, remove() { this.isConnected = false; } }; }
    };
  };
  const mainDocument = makeDocument();
  const popoutDocument = makeDocument();
  let iconQueries = 0;
  const scopes = [mainDocument, popoutDocument].map((ownerDocument) => ({
    ownerDocument,
    querySelectorAll: () => { iconQueries += 1; return []; }
  }));
  const plugin = {
    app: { workspace: { containerEl: { ownerDocument: mainDocument } } },
    settings: { callouts: { presets: [{ type: "email", color: "#123456" }] } }
  };
  const views = scopes.map((containerEl) => ({ containerEl }));
  StyleControllerPlugin.prototype.syncCalloutPresetStyles.call(plugin, views);
  assert.equal(mainDocument.styles.length, 1);
  assert.equal(popoutDocument.styles.length, 1);
  assert.match(mainDocument.styles[0].textContent, /#123456/);
  StyleControllerPlugin.prototype.syncCalloutPresetStyles.call(plugin, views);
  assert.equal(mainDocument.styles.length, 1);
  assert.equal(popoutDocument.styles.length, 1);
  const draft = [{ type: "email", color: "#abcdef" }];
  assert.match(mainDocument.styles[0].textContent, /#123456/);
  plugin.settings.callouts.presets = draft;
  StyleControllerPlugin.prototype.syncCalloutPresetStyles.call(plugin, views);
  assert.match(mainDocument.styles[0].textContent, /#abcdef/);
  plugin.settings.callouts.presets = [{ type: "email", color: "#123456" }];
  StyleControllerPlugin.prototype.syncCalloutPresetStyles.call(plugin, views);
  assert.match(mainDocument.styles[0].textContent, /#123456/);
  plugin.settings.callouts = { marginTop: "4px", presets: [] };
  StyleControllerPlugin.prototype.syncCalloutPresetStyles.call(plugin, views);
  assert.equal(mainDocument.styles[0].isConnected, true);
  assert.match(mainDocument.styles[0].textContent, /margin-top: 4px/);
  plugin.settings.callouts = { presets: [] };
  StyleControllerPlugin.prototype.syncCalloutPresetStyles.call(plugin, views);
  assert.equal(mainDocument.styles[0].isConnected, false);
  assert.equal(popoutDocument.styles[0].isConnected, false);
  assert.equal(plugin.calloutPresetStyleEls.size, 0);
  assert.equal(iconQueries, 0, "color-only presets should not touch existing icons");
});

test("successful section Apply relies on saveSettings for one workspace style traversal", () => {
  const method = source.slice(
    source.indexOf("  async applyDraftContext(context)"),
    source.indexOf("  revertDraftContext(context)")
  );
  assert.match(method, /persist:\s*\(\) => this\.plugin\.saveSettings\(\)/);
  assert.doesNotMatch(method, /if \(!result\.applied\)[\s\S]*?\n\s*this\.plugin\.applyStyles\(\);\n\s*const current/);
});

test("advanced layouts migrate off, preserve stored instances, and expose only the multi-column template", () => {
  assert.deepEqual([...ADVANCED_LAYOUT_TEMPLATES].map((template) => template.id), ["multi-column"]);
  const fresh = normalizeSettings({ callouts: {} }).callouts.advancedLayouts;
  assert.equal(fresh.enabled, false);
  assert.equal(fresh.layouts.length, 0);
  assert.equal(Object.hasOwn(fresh, "defaults"), false);
  assert.equal(buildAdvancedLayoutCss(DEFAULT_ADVANCED_LAYOUTS), "");
  const existing = { enabled: true, pinToTop: true,
    defaults: { columnCount: 3, gap: "12px", minWidth: "180px", breakpoint: "640px", wrap: "wrap", responsive: "stack",
      widths: [{ mode: "ratio", value: "2" }, { mode: "percent", value: "30" }, { mode: "fixed", value: "220" }] },
    layouts: [{ id: "saved", template: "multi-column", displayName: "Chemistry", markdownId: "multi-column1", enabled: true,
      options: { columnCount: "", widths: [], gap: "2em", minWidth: "", breakpoint: "", wrap: "", responsive: "" } }] };
  const normalized = normalizeAdvancedLayouts(existing);
  assert.equal(normalized.layouts[0].displayName, "Chemistry");
  assert.equal(normalized.layouts[0].options.columnCount, 3);
  assert.equal(normalized.layouts[0].options.gap, "2em");
  assert.equal(normalized.layouts[0].options.minWidth, "180px");
  assert.equal(normalized.layouts[0].options.widths[2].mode, "fixed");
  assert.equal(normalized.pinToTop, true);
  assert.equal(Object.hasOwn(normalized, "defaults"), false);
  assert.equal(normalizeSettings({ callouts: { advancedLayouts: existing } }).callouts.advancedLayouts.layouts[0].id, "saved");
  assert.equal(SETTINGS_SCHEMA_VERSION, 9);
  const future = normalizeAdvancedLayouts({ layouts: [{ template: "future-grid", markdownId: "grid1", options: { rows: 4 } }] });
  assert.equal(future.layouts[0].options.rows, 4);
  assert.equal(Object.hasOwn(future.layouts[0].options, "columnCount"), false);
});

test("0.1.28 multi-column entries and callout appearance survive migration", () => {
  const saved = normalizeSettings({ schemaVersion: 6, callouts: {
    presets: [{ type: "multi-column", color: "#123456", titleColor: "#abcdef", backgroundColor: "#fedcba", icon: "none" }],
    advancedLayouts: { enabled: true, defaults: { columnCount: 3, gap: "10px", minWidth: "180px", breakpoint: "620px", wrap: "wrap", responsive: "auto-fit",
      widths: [{ mode: "ratio", value: "1" }, { mode: "ratio", value: "2" }, { mode: "ratio", value: "1" }] },
    layouts: [{ id: "old-exact", template: "multi-column", displayName: "Legacy", markdownId: "multi-column", enabled: true,
      options: { columnCount: "", widths: [], gap: "4px", minWidth: "", breakpoint: "", wrap: "", responsive: "" } }] }
  } });
  const advanced = saved.callouts.advancedLayouts;
  assert.equal(advanced.layouts.length, 1);
  assert.equal(advanced.layouts[0].id, "old-exact");
  assert.equal(advanced.layouts[0].displayName, "Legacy");
  assert.equal(advanced.layouts[0].builtIn, false);
  assert.equal(advanced.layouts[0].enabled, true);
  assert.equal(advanced.layouts[0].options.columnCount, 3);
  assert.equal(advanced.layouts[0].options.gap, "4px");
  assert.equal(advanced.layouts[0].options.widths[1].value, "2");
  assert.equal(saved.callouts.presets[0].backgroundColor, "#fedcba");
  assert.match(buildAdvancedLayoutCss(advanced), /data-callout="multi-column" i/);
  assert.equal(buildAdvancedLayoutCss(advanced, true), "", "MCL owns the exact type when enabled");
  assert.equal(Object.hasOwn(advanced, "defaults"), false);
  const configuration = normalizeSettings({ schemaVersion: 6, storedConfigurations: [{ id: "user-layout", name: "User layout",
    data: { callouts: { advancedLayouts: { enabled: true, defaults: { columnCount: 3 }, layouts: [
      { id: "saved-custom", template: "multi-column", markdownId: "multi-column2", enabled: true, options: {} }
    ] } } } }] }).storedConfigurations.find((item) => item.id === "user-layout");
  assert.equal(configuration.data.callouts.advancedLayouts.layouts[0].id, "saved-custom");
  assert.equal(configuration.data.callouts.advancedLayouts.layouts[0].options.columnCount, 3);
  assert.equal(Object.hasOwn(configuration.data.callouts.advancedLayouts, "defaults"), false);
  const hidden = normalizeAdvancedLayouts({ defaults: { columnCount: 2 }, layouts: [{ template: "multi-column", markdownId: "multi-column3",
    options: { widths: [{ mode: "ratio", value: "1" }, { mode: "ratio", value: "2" }, { mode: "fixed", value: "350" }] } }] });
  assert.equal(hidden.layouts[0].options.widths[2].value, "350", "inactive third-column width remains saved");
  assert.doesNotMatch(buildAdvancedLayoutCss({ ...hidden, enabled: true, layouts: [{ ...hidden.layouts[0], enabled: true }] }), /350px/);
});

test("multi-column layout identifiers are distinct, validated, and never replace named appearance presets", () => {
  const first = createAdvancedLayout("multi-column", []);
  const second = createAdvancedLayout("multi-column", [first]);
  const third = createAdvancedLayout("multi-column", [first, second]);
  assert.equal(first.markdownId, "multi-column");
  assert.equal(second.markdownId, "multi-column1");
  assert.equal(third.markdownId, "multi-column2");
  assert.equal(nextLayoutMarkdownId([first, second, third]), "multi-column3");
  assert.equal(createAdvancedLayout("future-grid", []), null);
  assert.match(layoutMarkdownSample(first), /> \[!multi-column\][\s\S]*>> \[!note\] Column 1[\s\S]*>> \[!note\] Column 2/);
  assert.equal(validateAdvancedLayouts({ ...DEFAULT_ADVANCED_LAYOUTS, layouts: [first, { ...second, markdownId: "MULTI-COLUMN" }] }).some((error) => error.includes("duplicates")), true);
  assert.equal(validateAdvancedLayouts({ ...DEFAULT_ADVANCED_LAYOUTS, layouts: [{ ...first, markdownId: "note" }] }).some((error) => error.includes("identifier")), true);
  assert.equal(validateCalloutSection({ ...DEFAULT_SETTINGS.callouts, presets: [{ type: "multi-column", color: "#123456" }], advancedLayouts: { ...DEFAULT_ADVANCED_LAYOUTS, enabled: true, layouts: [first] } }).length, 0);
});

test("multi-column layout CSS is scoped, responsive, independent, and MCL-safe", () => {
  const base = createAdvancedLayout("multi-column", [{ markdownId: "multi-column" }]);
  const original = { ...createAdvancedLayout("multi-column", []), enabled: true,
    options: { columnCount: 3, gap: "12px", minWidth: "180px", breakpoint: "640px", wrap: "wrap", responsive: "auto-fit", widths: [
      { mode: "ratio", value: "2" }, { mode: "percent", value: "30" }, { mode: "fixed", value: "220" }
    ] } };
  const advanced = {
    enabled: true, layouts: [original, base]
  };
  assert.equal(base.options.columnCount, 2);
  assert.equal(original.options.columnCount, 3);
  const css = buildAdvancedLayoutCss(advanced);
  assert.match(css, /data-callout="multi-column1" i/);
  assert.match(css, /data-callout="multi-column" i/);
  assert.match(css, /grid-template-columns: minmax\(180px, 2fr\) minmax\(180px, 30%\) minmax\(180px, 220px\)/);
  assert.match(css, /@container \(max-width: 640px\)/);
  assert.match(css, /data-callout-metadata\*="wide-2"\] \{ grid-column: span 2/);
  assert.match(css, /data-callout-metadata\*="wide-3"\] \{ grid-column: span 3/);
  assert.match(buildSingleLayoutCss(base, ".scope"), /data-callout-metadata\*="wide-3"\] \{ grid-column: span 2/);
  assert.match(css, /\.callout-content > \*/);
  assert.doesNotMatch(css, /!important|MutationObserver/);
  const withMcl = buildAdvancedLayoutCss(advanced, true);
  assert.match(withMcl, /data-callout="multi-column1" i/);
  assert.doesNotMatch(withMcl, /data-callout="multi-column" i/);
  assert.equal(buildAdvancedLayoutCss({ ...advanced, enabled: false }), "");
  assert.equal(buildAdvancedLayoutCss({ ...advanced, layouts: [{ ...base, enabled: false }] }), "");
  assert.equal(buildSingleLayoutCss({ ...base, options: { ...base.options, gap: "1em; color: red" } }, ".scope"), "");
  assert.equal(validateAdvancedLayouts({ ...advanced, layouts: [{ ...base, options: { ...base.options, breakpoint: "50%" } }] }).some((error) => error.includes("percent")), true);
});

test("per-layout column counts use only their own active widths", () => {
  const first = createAdvancedLayout("multi-column", []);
  const second = createAdvancedLayout("multi-column", [first]);
  first.options.columnCount = 2;
  first.options.widths = [{ mode: "ratio", value: "1" }, { mode: "ratio", value: "3" }, { mode: "ratio", value: "9" }];
  second.options.columnCount = 3;
  second.options.widths = [{ mode: "fixed", value: "210" }, { mode: "ratio", value: "2" }, { mode: "percent", value: "25" }];
  const firstCss = buildSingleLayoutCss(first, ".scope");
  const secondCss = buildSingleLayoutCss(second, ".scope");
  assert.match(firstCss, /minmax\(200px, 1fr\) minmax\(200px, 3fr\)/);
  assert.doesNotMatch(firstCss, /9fr/);
  assert.match(secondCss, /minmax\(200px, 210px\) minmax\(200px, 2fr\) minmax\(200px, 25%\)/);
  assert.equal((layoutMarkdownSample(first).match(/\[!note\]/g) || []).length, 2);
  assert.equal((layoutMarkdownSample(second).match(/\[!note\]/g) || []).length, 3);
});

test("advanced settings contain only section controls and template-specific editors", () => {
  const section = source.slice(source.indexOf("  renderAdvancedLayoutsSection("), source.indexOf("  renderAdvancedLayoutCard("));
  assert.match(section, /"Pin to top"/);
  assert.match(section, /this\.calloutLayoutContexts\.filter/);
  assert.match(section, /"Add layout"/);
  assert.doesNotMatch(section, /Global layout defaults|renderMultiColumnOptions/);
  assert.match(source, /definition\?\.renderOptions\(this, editContent, layout, callouts, update\)/);
  assert.match(source, /const ADVANCED_LAYOUT_TEMPLATES = \[\{/);
  assert.match(source, /header\.addButton\(\(button\) => button\.setButtonText\("Delete"\)/);
  const editor = source.slice(source.indexOf("  renderAdvancedLayoutCard("), source.indexOf("  renderMultiColumnOptions("));
  assert.match(editor, /const update = \(\) => \{[\s\S]*this\.updateLayoutPreview\(preview, layout\)/);
  assert.match(editor, /definition\?\.renderOptions\(this, editContent, layout, callouts, update\)/);
  const controls = source.slice(source.indexOf("  renderMultiColumnOptions("), source.indexOf("  async updateLayoutPreview("));
  assert.match(controls, /"gap", "Column gap"[\s\S]*onChange/);
  assert.match(controls, /options\.widths\[index\] = \{ mode: current\.mode, value \};[\s\S]*onChange\?\.\(\)/);
});

test("layout runtime styles update on Apply/Revert and clean up across documents", () => {
  const makeDocument = () => {
    const styles = [];
    return { styles, head: { appendChild(style) { style.isConnected = true; styles.push(style); } },
      createElement() { return { textContent: "", isConnected: false, remove() { this.isConnected = false; } }; } };
  };
  const mainDocument = makeDocument();
  const popoutDocument = makeDocument();
  const layout = createAdvancedLayout("multi-column", []);
  const plugin = { app: { workspace: { containerEl: { ownerDocument: mainDocument } }, customCss: { enabledSnippets: new Set() } },
    settings: { callouts: { advancedLayouts: { ...DEFAULT_ADVANCED_LAYOUTS, enabled: true, layouts: [layout] } } },
    isMclSnippetEnabled: StyleControllerPlugin.prototype.isMclSnippetEnabled };
  const views = [{ containerEl: { ownerDocument: mainDocument } }, { containerEl: { ownerDocument: popoutDocument } }];
  StyleControllerPlugin.prototype.syncAdvancedLayoutStyles.call(plugin, views);
  assert.equal(mainDocument.styles.length, 1);
  assert.equal(popoutDocument.styles.length, 1);
  assert.match(mainDocument.styles[0].textContent, /1em/);
  plugin.settings.callouts.advancedLayouts.layouts[0].options.gap = "3em";
  StyleControllerPlugin.prototype.syncAdvancedLayoutStyles.call(plugin, views);
  assert.match(mainDocument.styles[0].textContent, /3em/);
  plugin.settings.callouts.advancedLayouts.layouts[0].options.gap = "";
  StyleControllerPlugin.prototype.syncAdvancedLayoutStyles.call(plugin, views);
  assert.equal(mainDocument.styles[0].isConnected, false, "invalid layout emits no CSS");
  plugin.settings.callouts.advancedLayouts.layouts[0].options.gap = "1em";
  StyleControllerPlugin.prototype.syncAdvancedLayoutStyles.call(plugin, views);
  assert.match(mainDocument.styles.at(-1).textContent, /1em/);
  plugin.settings.callouts.advancedLayouts.enabled = false;
  StyleControllerPlugin.prototype.syncAdvancedLayoutStyles.call(plugin, views);
  assert.equal(mainDocument.styles.at(-1).isConnected, false);
  assert.equal(popoutDocument.styles.at(-1).isConnected, false);
  assert.equal(plugin.advancedLayoutStyleEls.size, 0);
});

test("advanced layout drafts revert and persist only after Callouts Apply", async () => {
  const settings = normalizeSettings({ callouts: { advancedLayouts: { enabled: false, layouts: [] } } });
  const drafts = new SectionDraftManager();
  const entry = drafts.get("callouts", settings.callouts);
  entry.value.advancedLayouts.enabled = true;
  entry.value.advancedLayouts.layouts.push(createAdvancedLayout("multi-column", entry.value.advancedLayouts.layouts));
  drafts.mark(entry.value.advancedLayouts);
  assert.equal(entry.dirty, true);
  assert.equal(settings.callouts.advancedLayouts.enabled, false);
  assert.equal(settings.callouts.advancedLayouts.layouts.length, 0);
  drafts.revert("callouts", settings.callouts);
  assert.equal(entry.value.advancedLayouts.enabled, false);
  assert.equal(entry.value.advancedLayouts.layouts.length, 0);
  entry.value.advancedLayouts.enabled = true;
  entry.value.advancedLayouts.layouts.push(createAdvancedLayout("multi-column", entry.value.advancedLayouts.layouts));
  let saved = "";
  const result = await applyDraftAtomically({
    draft: entry.value,
    normalize: (value) => normalizeSettings({ callouts: value }).callouts,
    validate: validateCalloutSection,
    commit: (candidate) => { settings.callouts = candidate; },
    persist: async () => { saved = JSON.stringify(settings.callouts); }
  });
  assert.equal(result.applied, true);
  assert.equal(settings.callouts.advancedLayouts.enabled, true);
  assert.match(saved, /multi-column/);
  assert.equal(normalizeSettings(JSON.parse(JSON.stringify(settings))).callouts.advancedLayouts.layouts[0].markdownId, "multi-column");
});

test("deleting any layout persists through Apply and reload without recreating multi-column", async () => {
  const exact = createAdvancedLayout("multi-column", []);
  const custom = createAdvancedLayout("multi-column", [exact]);
  const settings = normalizeSettings({ callouts: { advancedLayouts: { enabled: true, layouts: [exact, custom] } } });
  const drafts = new SectionDraftManager();
  const entry = drafts.get("callouts", settings.callouts);
  entry.value.advancedLayouts.layouts.splice(0, 1);
  drafts.mark(entry.value.advancedLayouts);
  assert.equal(settings.callouts.advancedLayouts.layouts.length, 2, "deletion stays draft-only before Apply");
  drafts.revert("callouts", settings.callouts);
  assert.equal(entry.value.advancedLayouts.layouts.length, 2, "Revert restores the deleted layout");
  entry.value.advancedLayouts.layouts.splice(0, 1);
  let saved = "";
  const result = await applyDraftAtomically({
    draft: entry.value,
    normalize: (value) => normalizeSettings({ callouts: value }).callouts,
    validate: validateCalloutSection,
    commit: (candidate) => { settings.callouts = candidate; },
    persist: async () => { saved = JSON.stringify(settings); }
  });
  assert.equal(result.applied, true);
  let reloaded = normalizeSettings(JSON.parse(saved));
  assert.equal(reloaded.callouts.advancedLayouts.layouts.length, 1);
  assert.equal(reloaded.callouts.advancedLayouts.layouts[0].markdownId, "multi-column1");
  assert.doesNotMatch(buildAdvancedLayoutCss(reloaded.callouts.advancedLayouts), /data-callout="multi-column" i/);
  assert.equal(nextLayoutMarkdownId(reloaded.callouts.advancedLayouts.layouts), "multi-column", "the deleted exact identifier is reusable");
  reloaded.callouts.advancedLayouts.layouts.splice(0, 1);
  reloaded = normalizeSettings(JSON.parse(JSON.stringify(reloaded)));
  assert.equal(reloaded.callouts.advancedLayouts.layouts.length, 0, "an empty saved list remains empty after restart");
  assert.equal(buildAdvancedLayoutCss(reloaded.callouts.advancedLayouts), "");
});

test("0.1.29 migration removes only recognizable untouched automatic layouts", () => {
  const automatic = { id: "builtin-multi-column", template: "multi-column", displayName: "Multi-column",
    markdownId: "multi-column", builtIn: true, enabled: false, options: createAdvancedLayout("multi-column", []).options };
  const customized = { ...automatic, options: { ...automatic.options, gap: "2em" } };
  const enabled = { ...automatic, enabled: true };
  const renamed = { ...automatic, displayName: "Chemistry columns" };
  assert.equal(isUntouchedAutoLayout(automatic), true);
  for (const retained of [customized, enabled, renamed]) assert.equal(isUntouchedAutoLayout(retained), false);
  assert.equal(normalizeSettings({ schemaVersion: 7, callouts: { advancedLayouts: {
    enabled: true, layouts: [automatic, { ...createAdvancedLayout("multi-column", [automatic]), markdownId: "multi-column1" }]
  } } }).callouts.advancedLayouts.layouts.length, 1);
  assert.equal(normalizeAdvancedLayouts({ defaults: { gap: "2em" }, layouts: [automatic] }).layouts.length, 1,
    "legacy custom defaults make the apparently automatic entry ambiguous, so it stays");
  for (const retained of [customized, enabled, renamed]) {
    const migrated = normalizeSettings({ schemaVersion: 7, callouts: { advancedLayouts: { enabled: true, layouts: [retained] } } });
    assert.equal(migrated.callouts.advancedLayouts.layouts.length, 1);
    assert.equal(migrated.callouts.advancedLayouts.layouts[0].markdownId, "multi-column");
    assert.equal(migrated.callouts.advancedLayouts.layouts[0].builtIn, false, "retained layouts become deletable");
  }
});

test("spacing UI prioritizes common controls and preserves legacy overrides", () => {
  const visible = [...CALLOUT_SPACING_COMMON, ...CALLOUT_SPACING_ADVANCED, ...CALLOUT_SPACING_LEGACY].map(([field]) => field);
  assert.equal(visible.length, 19);
  assert.equal(new Set(visible).size, CALLOUT_SPACING_FIELDS.length);
  assert.equal(CALLOUT_SPACING_COMMON[0][0], "marginTop");
  assert.equal(CALLOUT_SPACING_COMMON.at(-1)[0], "bodyBlockGap");
  const ui = source.slice(source.indexOf("  renderCalloutSpacingControls("), source.indexOf("  renderCalloutPreview("));
  assert.match(ui, /CALLOUT_SPACING_COMMON\.forEach/);
  assert.match(ui, /createEl\("details", \{ cls: "osc-setting-group osc-callout-spacing-advanced" \}\)/);
  assert.match(ui, /CALLOUT_SPACING_LEGACY\.filter\(\(\[field\]\) => hasActiveValue\(values\[field\]\)\)/);
  assert.match(ui, /type: "number", step: "0\.1",[\s\S]*placeholder/);
  assert.match(ui, /SIZE_UNITS\.forEach\(\(unit\) => select\.createEl\("option"/);
  const legacy = normalizeSettings({ schemaVersion: 7, callouts: { bodyPaddingTop: "7px", presets: [{ type: "std", titlePaddingBottom: "9px" }] } });
  assert.equal(legacy.callouts.bodyPaddingTop, "7px");
  assert.equal(legacy.callouts.presets[0].titlePaddingBottom, "9px");
  assert.match(buildCalloutSpacingCss(legacy.callouts, ".callout"), /padding-top: 7px/);
  assert.match(buildCalloutSpacingCss(legacy.callouts.presets[0], '.callout[data-callout="std"]'), /padding-bottom: 9px/);
});

test("integrated spacing previews render fixed two-paragraph Markdown through the existing callout renderer", async () => {
  const calls = context.__obsidianMarkdownCalls;
  const preview = (spacing) => ({
    ...fakeElement(),
    classList: new FakeClassList(spacing ? ["osc-callout-spacing-preview"] : []),
    cloneNode() { return { childNodes: [] }; },
    replaceChildren() {}, getAttribute: () => "reading",
    querySelector: () => null, querySelectorAll: () => []
  });
  const tab = { createCalloutPreviewRenderTarget: () => ({}) };
  const preset = { type: "std", previewTitle: "Saved title", previewBody: "Saved body", marginTop: "19px" };
  const callouts = { previewTitle: "Saved global title", previewBody: "Saved global body", presets: [preset], marginTop: "7px" };
  const before = JSON.stringify(callouts);
  calls.length = 0;
  await StyleControllerSettingTab.prototype.updateGlobalCalloutPreview.call(tab, preview(true), callouts);
  await StyleControllerSettingTab.prototype.updateCalloutPreview.call(tab, preview(true), preset, callouts);
  assert.equal(calls.length, 2);
  assert.match(calls[0], /^> \[!note\] Spacing preview\n> The first paragraph[\s\S]*\n> ?\n> The second paragraph/);
  assert.match(calls[1], /^> \[!std\] Spacing preview\n> The first paragraph[\s\S]*\n> ?\n> The second paragraph/);
  assert.equal(JSON.stringify(callouts), before, "preview-only content must not enter settings");
  await StyleControllerSettingTab.prototype.updateCalloutPreview.call(tab, preview(false), preset, callouts);
  assert.match(calls.at(-1), /^> \[!std\] Saved title\n> Saved body/);
});

test("spacing preview registry refreshes all inherited drafts or only the edited named type", () => {
  const global = { id: "global" };
  const first = { type: "std", marginTop: "" };
  const second = { type: "custom", marginTop: "" };
  const calls = [];
  const tab = {
    calloutSpacingPreviews: [{ preview: global, preset: null }, { preview: { id: "first" }, preset: first },
      { preview: { id: "second" }, preset: second }],
    updateGlobalCalloutPreview(preview, draft) { calls.push([preview.id, draft.marginTop]); },
    updateCalloutPreview(preview, preset, draft) { calls.push([preview.id, preset.marginTop, draft.marginTop]); }
  };
  const draft = { marginTop: "13px" };
  StyleControllerSettingTab.prototype.refreshCalloutSpacingPreviews.call(tab, draft);
  assert.deepEqual(calls, [["global", "13px"], ["first", "", "13px"], ["second", "", "13px"]]);
  calls.length = 0;
  first.marginTop = "21px";
  StyleControllerSettingTab.prototype.refreshCalloutSpacingPreviews.call(tab, draft, first);
  assert.deepEqual(calls, [["first", "21px", "13px"]]);
  assert.match(source, /this\.refreshCalloutSpacingPreviews\(callouts\);[\s\S]*this\.refreshCalloutSpacingPlaceholders\(callouts\)/);
  assert.match(source, /this\.refreshCalloutSpacingPreviews\(callouts, preset\)/);
  const section = source.slice(source.indexOf("  renderCalloutSpacingControls("), source.indexOf("  addCalloutSpacingSetting("));
  assert.match(section, /details\.createEl\("summary", \{ text: "Spacing" \}\);[\s\S]*setName\("Preview view"\)[\s\S]*renderGlobalCalloutPreview\(body, callouts, true, view\)/);
  assert.match(css, /\.osc-callout-spacing-preview\s*\{[^}]*border:[^}]*overflow: visible;[^}]*padding: 24px;/s);
});

test("0.1.31 callout spacing migrates as shared values with separate views off", () => {
  const old = { schemaVersion: 8, callouts: { marginTop: "2em", bodyBlockGap: "6px",
    presets: [{ type: "std", paddingLeft: "19px", titlePaddingBottom: "4px" }] } };
  const migrated = normalizeSettings(old);
  assert.equal(migrated.schemaVersion, 9);
  assert.equal(migrated.callouts.marginTop, "2em");
  assert.equal(migrated.callouts.bodyBlockGap, "6px");
  assert.equal(migrated.callouts.presets[0].paddingLeft, "19px");
  assert.equal(migrated.callouts.presets[0].titlePaddingBottom, "4px");
  assert.equal(migrated.callouts.spacingByView.enabled, false);
  assert.equal(migrated.callouts.presets[0].spacingByView.enabled, false);
  for (const mode of ["reading", "live"]) for (const field of CALLOUT_SPACING_FIELDS) {
    assert.equal(migrated.callouts.spacingByView[mode][field] ?? "", "");
    assert.equal(migrated.callouts.presets[0].spacingByView[mode][field] ?? "", "");
  }
  assert.equal(buildCalloutViewSpacingCss(migrated.callouts), "");
  const normalized = normalizeCalloutSpacingByView({ enabled: false, reading: { marginTop: "17px" } });
  assert.equal(normalized.reading.marginTop, "17px", "disabled view values stay saved");
  assert.equal(buildCalloutViewSpacingCss({ spacingByView: normalized }), "");
});

test("view-specific spacing CSS is scoped and named overrides beat global view values", () => {
  const global = normalizeSettings({ callouts: { marginTop: "6px", spacingByView: { enabled: true,
    reading: { marginTop: "12px" }, live: { marginTop: "18px" } }, presets: [] } }).callouts;
  const preset = normalizeSettings({ callouts: { presets: [{ type: "std", marginTop: "22px", spacingByView: { enabled: true,
    reading: { marginTop: "30px" }, live: { marginTop: "34px" } } }] } }).callouts.presets[0];
  const cssGlobal = buildCalloutViewSpacingCss(global);
  const cssNamed = buildCalloutPresetCss([preset]);
  assert.match(calloutViewSelector("reading"), /:where\(\.markdown-preview-view\)/);
  assert.match(calloutViewSelector("live", "std"), /:where\(\.markdown-source-view\.mod-cm6\).*data-callout="std" i/);
  assert.match(cssGlobal, /margin-top: 12px/);
  assert.match(cssGlobal, /margin-top: 18px/);
  assert.match(cssNamed, /margin-top: 22px/);
  assert.match(cssNamed, /margin-top: 30px/);
  assert.match(cssNamed, /margin-top: 34px/);
  assert.doesNotMatch(cssGlobal + cssNamed, /!important/);
  assert.deepEqual([...calloutSpacingLayers(global, preset, "reading")].map((item) => item.marginTop), ["6px", "12px", "22px", "30px"]);
  assert.deepEqual([...calloutSpacingLayers(global, preset, "live")].map((item) => item.marginTop), ["6px", "18px", "22px", "34px"]);
  assert.deepEqual([...calloutSpacingInheritedLayers(global, preset, "live", true)].map((item) => item.marginTop), ["6px", "18px", "22px"]);
  preset.spacingByView.enabled = false;
  assert.deepEqual([...calloutSpacingLayers(global, preset, "live")].map((item) => item.marginTop), ["6px", "18px", "22px"]);
  assert.equal(preset.spacingByView.live.marginTop, "34px", "disabling separation keeps the saved value");
});

test("numeric Off defaults follow the selected view without becoming overrides", () => {
  const measurements = { reading: { marginTop: "16px", bodyBlockGap: "6.39px" },
    live: { marginTop: "0px", bodyBlockGap: "16px" } };
  assert.equal(calloutSpacingPlaceholder(measurements, "marginTop", "reading"), "16");
  assert.equal(calloutSpacingPlaceholder(measurements, "marginTop", "live"), "0");
  assert.equal(calloutSpacingPlaceholder(measurements, "bodyBlockGap", "reading"), "6.39");
  assert.equal(calloutSpacingPlaceholderUnit(measurements, "marginTop", "live"), "px");
  const ui = source.slice(source.indexOf("  addCalloutSpacingSetting("), source.indexOf("  refreshCalloutSpacingPlaceholders("));
  assert.match(ui, /input\.value = active \? parsed\.value : ""/);
  assert.match(ui, /select\.addEventListener\("change", \(\) => \{[\s\S]*if \(input\.value\) save\(\);[\s\S]*else select\.value = calloutSpacingPlaceholderUnit/);
  assert.match(ui, /values\[field\] = input\.value \? `\$\{input\.value\}\$\{select\.value\}` : ""/);
  assert.match(source, /measureCalloutSpacingMode\(parent\.ownerDocument, view,[\s\S]*inherited \? settings\.type : "note"/);
  assert.match(source, /measureCalloutSpacingMode\(this\.containerEl\.ownerDocument, group\.view,[\s\S]*group\.inherited \? group\.settings\.type : "note"/);
  assert.match(source, /this\.refreshCalloutSpacingPreviews\(callouts, preset\);\s*this\.refreshCalloutSpacingPlaceholders\(callouts\);/);
});

test("spacing preview builds the selected Obsidian view wrapper without persisting the selector", () => {
  const createRoot = (view) => {
    const classes = [];
    const node = () => ({ createDiv({ cls }) { classes.push(cls); return node(); } });
    const preview = { classList: { contains: () => true }, getAttribute: () => view, createDiv: node().createDiv };
    StyleControllerSettingTab.prototype.createCalloutPreviewRenderTarget.call({}, preview);
    return classes;
  };
  assert.deepEqual(createRoot("reading"), ["markdown-preview-view markdown-rendered", "markdown-preview-sizer"]);
  assert.deepEqual(createRoot("live"), ["markdown-source-view mod-cm6", "cm-content", "cm-embed-block"]);
  const ui = source.slice(source.indexOf("  renderCalloutSpacingControls("), source.indexOf("  addCalloutSpacingSetting("));
  assert.match(ui, /setName\("Preview view"\)[\s\S]*\.addOption\("reading", "Reading View"\)[\s\S]*\.addOption\("live", "Live Preview"\)/);
  assert.match(ui, /this\.calloutSpacingViewSelection\.set\(key, selected\);\s*renderBody\(\)/);
  assert.match(ui, /settings\.spacingByView\.enabled = enabled;\s*this\.noteDraftMutation\(settings\)/);
});

test("content-sized spacing view wrappers are limited to settings previews", () => {
  assert.match(css, /\.osc-style-scope\.osc-callout-spacing-preview :is\(\.markdown-preview-view, \.markdown-source-view\.mod-cm6\)\s*\{[^}]*height: auto;[^}]*min-height: 0;[^}]*padding: 0;[^}]*overflow: visible;/s);
  assert.match(css, /\.osc-style-scope\.osc-callout-spacing-preview \.markdown-source-view\.mod-cm6 \.cm-content\s*\{[^}]*min-height: 0;[^}]*width: 100%;/s);
  const rules = cssRules(css).filter((rule) => rule.selectors.includes("osc-callout-spacing-preview") && rule.declarations.includes("height: auto"));
  assert.ok(rules.length >= 1);
  rules.forEach((rule) => assert.match(rule.selectors, /\.osc-callout-spacing-preview/));
  assert.doesNotMatch(rules.map((rule) => rule.declarations).join("\n"), /!important/);
});

test("separate-view spacing drafts Apply, Revert, and retain inactive view values", async () => {
  const settings = normalizeSettings({ schemaVersion: 8, callouts: { marginTop: "9px", presets: [{ type: "std", marginTop: "14px" }] } });
  const drafts = new SectionDraftManager();
  const entry = drafts.get("callouts", settings.callouts);
  entry.value.spacingByView.enabled = true;
  entry.value.spacingByView.reading.marginTop = "21px";
  entry.value.spacingByView.live.marginTop = "3px";
  entry.value.presets[0].spacingByView.enabled = true;
  entry.value.presets[0].spacingByView.live.marginTop = "5px";
  drafts.mark(entry.value.spacingByView);
  assert.equal(settings.callouts.spacingByView.enabled, false);
  drafts.revert("callouts", settings.callouts);
  assert.equal(entry.value.spacingByView.reading.marginTop ?? "", "");
  entry.value.spacingByView.enabled = true;
  entry.value.spacingByView.reading.marginTop = "21px";
  entry.value.spacingByView.live.marginTop = "3px";
  entry.value.presets[0].spacingByView.enabled = true;
  entry.value.presets[0].spacingByView.live.marginTop = "5px";
  let persisted = "";
  const result = await applyDraftAtomically({ draft: entry.value,
    normalize: (value) => normalizeSettings({ callouts: value }).callouts,
    validate: validateCalloutSection,
    commit: (candidate) => { settings.callouts = candidate; },
    persist: async () => { persisted = JSON.stringify(settings); } });
  assert.equal(result.applied, true);
  const reloaded = normalizeSettings(JSON.parse(persisted));
  assert.equal(reloaded.callouts.marginTop, "9px");
  assert.equal(reloaded.callouts.spacingByView.reading.marginTop, "21px");
  assert.equal(reloaded.callouts.spacingByView.live.marginTop, "3px");
  assert.equal(reloaded.callouts.presets[0].spacingByView.live.marginTop, "5px");
  reloaded.callouts.spacingByView.enabled = false;
  assert.equal(reloaded.callouts.spacingByView.live.marginTop, "3px");
  assert.equal(buildCalloutViewSpacingCss(reloaded.callouts), "");
  assert.ok(validateCalloutSection({ presets: [], spacingByView: { enabled: true, live: { paddingTop: "-1px" } } })
    .some((error) => error.includes("live paddingTop")));
});

test("layout Edit panel remains open when changing column count", () => {
  const method = source.slice(source.indexOf("  renderAdvancedLayoutCard("), source.indexOf("  renderMultiColumnOptions("));
  assert.match(method, /editor\.open = this\.openLayoutEditors\?\.has\(layout\.id\) === true/);
  assert.match(method, /editor\.addEventListener\("toggle"/);
  assert.match(source, /options\.columnCount = Number\(value\);[\s\S]*renderWidths\(\)/);
});

function hoverFixture(plugin, path, native = true) {
  const container = fakeElement();
  const embed = { matches: (selector) => native && selector === ".hover-popover > .markdown-embed" };
  container.matches = (selector) => selector === ".markdown-embed-content";
  container.parentElement = embed;
  const rendered = { parentElement: container };
  const children = [];
  const context = { sourcePath: path, containerEl: { closest: () => rendered }, addChild: (child) => children.push(child) };
  // Section elements are detached during native Page Preview rendering.
  plugin.styleHoverPreview({ closest: () => null }, context);
  return { container, context, children };
}

function hoverPlugin() {
  const plugin = new StyleControllerPlugin();
  plugin.settings = normalizeSettings({ global: { h2Color: "#112233", h2Size: "25px" }, overrides: [{
    id: "linked", name: "Linked profile", type: "folder", pattern: "Linked", enabled: true,
    modules: { headings: true, boldItalic: true, baseText: true, tablesCodeQuotes: true },
    profile: { h2Color: "#a63871", h2FontFamily: "Georgia, serif", h2Size: "31px", italicColor: "#abcdef", textColor: "#123456" }
  }] });
  return plugin;
}

test("Page Preview resolves the linked path and uses the shared profile and callout pipeline", () => {
  const plugin = hoverPlugin();
  const { container, children } = hoverFixture(plugin, "Linked/Target.md");
  const expected = fakeElement();
  const { profile } = plugin.getProfileForPath("Linked/Target.md");
  applyProfileCssVariables(expected, profile);
  applyProfileStateClasses(expected, profile);
  applyCalloutCssVariables(expected, plugin.settings.callouts);
  assert.deepEqual(container.css, expected.css);
  assert.equal(container.css.get("--osc-h2-color"), "#a63871");
  assert.equal(container.css.get("--osc-h2-size"), "31px");
  assert.equal(container.classList.contains(STYLE_SCOPE_CLASS), true);
  assert.equal(container.classList.contains(STYLE_MATCHED_DOCUMENT_LAYOUT_CLASS), false);
  assert.equal(children.length, 1);
  assert.notEqual(children[0].containerEl, container);
  assert.equal(children[0].containerEl.closest().parentElement, container);
});

test("Page Preview ignores unrelated popovers, ordinary notes, and nested embeds", () => {
  const plugin = hoverPlugin();
  const { container, children } = hoverFixture(plugin, "Linked/Target.md", false);
  assert.equal(children.length, 0);
  assert.equal(container.classList.contains(STYLE_SCOPE_CLASS), false);
  plugin.styleHoverPreview({ closest: () => null }, { sourcePath: "Linked/Target.md" });
  assert.equal(plugin.hoverPreviewScopes, undefined);
});

test("Page Preview survives virtualized sections, refreshes changed profiles, and releases closed previews", () => {
  const plugin = hoverPlugin();
  const first = hoverFixture(plugin, "Linked/Target.md");
  plugin.styleHoverPreview({}, first.context);
  assert.equal(first.children.length, 1);
  // Nested links have independent native renderer contexts and destination paths.
  const nested = hoverFixture(plugin, "Other/Nested.md");
  assert.equal(nested.container.css.get("--osc-h2-color"), "#112233");
  plugin.settings.overrides[0].enabled = false;
  plugin.hoverPreviewScopes.forEach((entry, container) => plugin.applyNoteProfile(container, entry.path));
  assert.equal(first.container.css.get("--osc-h2-color"), "#112233");
  assert.equal(first.container.classList.contains(styleFieldActiveClass("italicColor")), false);
  first.children[0].onunload();
  assert.equal(first.container.classList.contains(STYLE_SCOPE_CLASS), false);
  assert.equal(first.container.css.size, 0);
  assert.equal(plugin.hoverPreviewScopes.size, 1);
  nested.children[0].onunload();
  assert.equal(plugin.hoverPreviewScopes.size, 0);
});

test("plugin unload clears an open Page Preview and late renderer cleanup is safe", () => {
  const plugin = hoverPlugin();
  const { container, children } = hoverFixture(plugin, "Linked/Target.md");
  plugin.getMarkdownContainers = () => [];
  plugin.getInterfaceRoot = () => null;
  plugin.clearFileExplorerStyles = () => {};
  plugin.removeStyles();
  assert.equal(container.classList.contains(STYLE_SCOPE_CLASS), false);
  assert.equal(container.css.size, 0);
  assert.equal(plugin.hoverPreviewScopes.size, 0);
  assert.doesNotThrow(() => children[0].onunload());
});

test("paragraph matching is opt-in, inherits through Base Text path profiles, and permits native overrides", () => {
  assert.equal(normalizeProfile({}).paragraphSpacing, "");
  assert.equal(normalizeOptionalProfile({}).paragraphSpacing, "");
  assert.equal(normalizeProfile({ paragraphSpacing: "invalid" }).paragraphSpacing, "");
  const plugin = new StyleControllerPlugin();
  plugin.settings = normalizeSettings({ global: { paragraphSpacing: "matched" }, overrides: [{
    id: "spacing", name: "Native", type: "folder", pattern: "Native", enabled: true,
    modules: { baseText: true }, profile: { paragraphSpacing: "native" }
  }] });
  assert.equal(plugin.getProfileForPath("Work/Note.md").profile.paragraphSpacing, "matched");
  assert.equal(plugin.getProfileForPath("Native/Note.md").profile.paragraphSpacing, "native");
  plugin.settings.overrides[0].modules.baseText = false;
  assert.equal(plugin.getProfileForPath("Native/Note.md").profile.paragraphSpacing, "matched");
  const element = fakeElement();
  applyProfileStateClasses(element, { paragraphSpacing: "matched" });
  assert.equal(element.classList.contains("style-controller-match-paragraph-spacing"), true);
  applyProfileStateClasses(element, { paragraphSpacing: "native" });
  assert.equal(element.classList.contains("style-controller-match-paragraph-spacing"), false);
  assert.ok(PROFILE_SECTION_FIELDS.viewsExport.includes("paragraphSpacing"));
});

test("paragraph matching uses the shared profile draft and only adjacent Reading View prose boundaries", () => {
  assert.match(source, /setName\("Match Reading View to Live Preview"\)/);
  assert.match(source, /profile\.paragraphSpacing = value;\s*this\.noteDraftMutation\(profile\);\s*this\.updateDraftPreview\(profile\)/);
  const rules = cssRules(css.replace(/\/\*[\s\S]*?\*\//g, "")).filter(rule => rule.selectors.includes("style-controller-match-paragraph-spacing"));
  assert.equal(rules.length, 2);
  for (const rule of rules) {
    assert.match(rule.selectors, /\.markdown-preview-sizer > \.el-p/);
    assert.doesNotMatch(rule.selectors, /cm-line|callout|h[1-6]|table|blockquote|\bpre\b/);
    assert.doesNotMatch(rule.declarations, /!important|--p-spacing/);
  }
});

test("Views & Export paragraph spacing applies and reverts through the existing section draft", async () => {
  const persisted = normalizeProfile({ paragraphSpacing: "" });
  const tab = new pluginModule.StyleControllerSettingTab({}, {});
  const context = tab.getProfileSectionContext("global:viewsExport", "Views & Export", () => persisted, PROFILE_SECTION_FIELDS.viewsExport);
  context.value.paragraphSpacing = "matched";
  tab.noteDraftMutation(context.value);
  assert.equal(context.dirty, true);
  assert.equal(persisted.paragraphSpacing, "");
  const result = await applyDraftAtomically({ draft: context.value, normalize: context.normalize, validate: context.validate, commit: context.commit, persist: async () => {} });
  assert.equal(result.applied, true);
  assert.equal(persisted.paragraphSpacing, "matched");
  context.value.paragraphSpacing = "native";
  tab.noteDraftMutation(context.value);
  tab.drafts.revert("global:viewsExport", persisted);
  assert.equal(context.value.paragraphSpacing, "matched");
  assert.equal(context.dirty, false);
});


test("document matching is distinct from saved paragraph-only mode and blank lines are independent", () => {
  const legacy = normalizeSettings({ global: { paragraphSpacing: "matched" } });
  assert.equal(legacy.global.paragraphSpacing, "matched");
  assert.equal(legacy.global.preserveExtraBlankLines, "");
  const element = fakeElement();
  applyProfileStateClasses(element, legacy.global);
  assert.equal(element.classList.contains("style-controller-match-reading-view"), false);
  applyProfileStateClasses(element, normalizeProfile({ paragraphSpacing: "document", preserveExtraBlankLines: "on" }));
  assert.equal(element.classList.contains("style-controller-match-paragraph-spacing"), false);
  assert.equal(element.classList.contains("style-controller-match-reading-view"), true);
  assert.equal(element.classList.contains("style-controller-preserve-blank-lines"), true);
  const plugin = new StyleControllerPlugin();
  plugin.settings = normalizeSettings({ global: { paragraphSpacing: "document", preserveExtraBlankLines: "on" }, overrides: [{
    id: "native", name: "Native", type: "file", pattern: "Native.md", enabled: true,
    modules: { baseText: true }, profile: { paragraphSpacing: "matched", preserveExtraBlankLines: "off" }
  }] });
  assert.equal(plugin.getProfileForPath("Other.md").profile.paragraphSpacing, "document");
  assert.equal(plugin.getProfileForPath("Native.md").profile.paragraphSpacing, "matched");
  assert.equal(plugin.getProfileForPath("Native.md").profile.preserveExtraBlankLines, "off");
});

test("source boundaries count whitespace without interpreting soft breaks, code or nested syntax", () => {
  const boundary = pluginModule.readingSourceBoundary;
  assert.equal(boundary(null), null);
  assert.equal(boundary({ text: "", lineStart: 2 }), null);
  assert.equal(boundary({ text: "Paragraph\n\n    indented", lineStart: 2 }), null);
  assert.deepEqual(JSON.parse(JSON.stringify(boundary({ text: "## Heading\n\nParagraph\nsoft continuation\n\n\t\nNext", lineStart: 6 }))), { blankLines: 2, afterHeadingBlank: false });
  assert.equal(boundary({ text: "## Heading\r\n\r\n### Next", lineStart: 2 }).afterHeadingBlank, true);
  assert.equal(boundary({ text: "## Heading\nText", lineStart: 1 }).blankLines, 0);
  assert.match(source, /getSectionInfo\(element\)/);
  assert.match(source, /view\?\.getViewData\?\.\(\)/);
  assert.doesNotMatch(source, /new MutationObserver/);
});

test("Views & Export choices share Apply and Revert and reject invalid blank-line values", async () => {
  const persisted = normalizeProfile({ paragraphSpacing: "matched" });
  const tab = new pluginModule.StyleControllerSettingTab({}, {});
  const context = tab.getProfileSectionContext("global:viewsExport", "Views & Export", () => persisted, PROFILE_SECTION_FIELDS.viewsExport);
  context.value.paragraphSpacing = "document";
  context.value.preserveExtraBlankLines = "on";
  context.value.pdfMatchLivePreview = "on";
  tab.noteDraftMutation(context.value);
  tab.drafts.revert("global:viewsExport", persisted);
  assert.equal(context.value.paragraphSpacing, "matched");
  assert.equal(context.value.preserveExtraBlankLines, "");
  assert.equal(context.value.pdfMatchLivePreview, "");
  context.value.paragraphSpacing = "document";
  context.value.preserveExtraBlankLines = "on";
  context.value.pdfMatchLivePreview = "on";
  const result = await applyDraftAtomically({ draft: context.value, normalize: context.normalize, validate: context.validate, commit: context.commit, persist: async () => {} });
  assert.equal(result.applied, true);
  assert.equal(persisted.paragraphSpacing, "document");
  assert.equal(persisted.preserveExtraBlankLines, "on");
  assert.equal(persisted.pdfMatchLivePreview, "on");
  assert.equal(normalizeProfile({ preserveExtraBlankLines: "invalid" }).preserveExtraBlankLines, "");
});


test("custom heading sizes reach CodeMirror's inherited semantic text without important", () => {
  for (let level = 1; level <= 6; level++) {
    const rule = cssRules(css).find(rule => rule.declarations.includes(`font-size: var(--osc-h${level}-size);`)
      && rule.selectors.includes(`style-controller-field-h${level}-size-active`));
    assert.ok(rule);
    assert.ok(rule.selectors.endsWith(`.markdown-source-view.mod-cm6 .cm-line.HyperMD-header-${level}`));
    assert.doesNotMatch(rule.declarations, /!important/);
  }
});

test("PDF matching is an inherited Base Text opt-in and survives profile resolution", () => {
  assert.equal(normalizeProfile({}).pdfMatchLivePreview, "");
  assert.equal(normalizeProfile({ pdfMatchLivePreview: "invalid" }).pdfMatchLivePreview, "");
  assert.equal(normalizeOptionalProfile({ pdfMatchLivePreview: "off" }).pdfMatchLivePreview, "off");
  assert.equal(STYLE_FIELD_REGISTRY.pdfMatchLivePreview.emitsCss, false);
  assert.ok(PROFILE_SECTION_FIELDS.viewsExport.includes("pdfMatchLivePreview"));
  const plugin = new StyleControllerPlugin();
  plugin.settings = normalizeSettings({ global: { pdfMatchLivePreview: "on" }, overrides: [
    { enabled: true, type: "file", pattern: "Native.md", modules: { baseText: true }, profile: { pdfMatchLivePreview: "off" } }
  ] });
  assert.equal(plugin.getProfileForPath("Styled.md").profile.pdfMatchLivePreview, "on");
  assert.equal(plugin.getProfileForPath("Native.md").profile.pdfMatchLivePreview, "off");
  assert.ok(pluginModule.validateProfileSection({ pdfMatchLivePreview: "invalid" }, ["pdfMatchLivePreview"]).length);
});

test("PDF processing requires the native top-level print renderer", () => {
  const container = { matches: selector => selector === ".markdown-preview-view.markdown-rendered", parentElement: { matches: selector => selector === "body > .print" } };
  assert.equal(pluginModule.isNativePdfRender(container, { containerEl: container, sourcePath: "Target.md" }), true);
  assert.equal(pluginModule.isNativePdfRender({}, { containerEl: container, sourcePath: "Target.md" }), false);
  assert.equal(pluginModule.isNativePdfRender(container, { containerEl: container, sourcePath: "" }), false);
  container.parentElement.matches = () => false;
  assert.equal(pluginModule.isNativePdfRender(container, { containerEl: container, sourcePath: "Target.md" }), false);
});

test("PDF source ranges require exact native root block alignment, excluding footnote definitions", () => {
  const block = (tag, className = "") => ({
    tagName: tag,
    matches: selector => selector === ".math-block" ? className === "math-block" : selector === "section.footnotes" && className === "footnotes"
  });
  const wrapper = child => ({ firstElementChild: child, matches: () => false });
  const blocks = [wrapper(block("H1")), wrapper(block("P")), wrapper(block("SECTION", "footnotes"))];
  const section = (type, line, offset) => ({ type, position: { start: { line, offset }, end: { line } } });
  const cache = { sections: [section("heading", 0, 0), section("paragraph", 3, 10), section("footnoteDefinition", 5, 18)] };
  const source = "# Title\n\n\nBody\n\n[^1]: footnote";
  const result = pluginModule.pdfSourceSections(source, cache, blocks);
  assert.deepEqual(Array.from(result), [cache.sections[0], cache.sections[1], null]);
  assert.equal(pluginModule.pdfSourceSections(source, null, blocks), null);
  assert.equal(pluginModule.pdfSourceSections(source, cache, blocks.slice(1)), null);
  assert.equal(pluginModule.pdfSourceSections(source, { sections: [cache.sections[0], section("table", 3, 10)] }, blocks), null);
  assert.equal(pluginModule.pdfSourceSections(source, { sections: [cache.sections[0], section("paragraph", 2, 10)] }, blocks), null);
});

test("disabled PDF matching does not mutate native DOM or read the note", async () => {
  const plugin = new StyleControllerPlugin();
  plugin.getProfileForPath = () => ({ profile: { pdfMatchLivePreview: "off" } });
  const element = Object.freeze({});
  await plugin.stylePdfExport(element, { sourcePath: "Native.md" });
  assert.equal(plugin.pdfExportScopes, undefined);
});


test("PDF callouts use the existing Live Preview spacing layers, including presets", () => {
  const settings = { marginTop: "3px", spacingByView: { enabled: true, reading: { marginTop: "11px" }, live: { marginTop: "23px" } },
    presets: [{ type: "note", paddingTop: "7px", spacingByView: { enabled: true, reading: { paddingTop: "9px" }, live: { paddingTop: "13px" } } }] };
  const css = pluginModule.buildPdfCalloutSpacingCss(settings);
  assert.match(css, /margin-top: 23px/);
  assert.match(css, /padding-top: 13px/);
  assert.doesNotMatch(css, /(?:11|9)px/);
  assert.ok(css.indexOf("7px") < css.indexOf("13px"));
  assert.ok(cssRules(css).every(rule => rule.selectors.startsWith(".print.osc-style-scope.osc-pdf-export")));
});


test("Views & Export drafts commit only their fields without overwriting typography", async () => {
  const persisted = normalizeProfile({ paragraphSpacing: "matched", textWeight: "400" });
  const tab = new StyleControllerSettingTab({}, {});
  const target = () => persisted;
  const base = tab.getProfileSectionContext("global:baseText", "Base text", target, PROFILE_SECTION_FIELDS.baseText);
  const views = tab.getProfileSectionContext("global:viewsExport", "Views & Export", target, PROFILE_SECTION_FIELDS.viewsExport);
  views.value.paragraphSpacing = "document";
  views.value.preserveExtraBlankLines = "on";
  views.value.pdfMatchLivePreview = "on";
  const apply = async context => applyDraftAtomically({ draft: context.value, normalize: context.normalize, validate: context.validate, commit: context.commit, persist: async () => {} });
  assert.equal((await apply(views)).applied, true);
  base.value.textWeight = "500";
  assert.equal((await apply(base)).applied, true);
  assert.equal(persisted.paragraphSpacing, "document");
  assert.equal(persisted.preserveExtraBlankLines, "on");
  assert.equal(persisted.pdfMatchLivePreview, "on");
  views.value.pdfMatchLivePreview = "off";
  assert.equal((await apply(views)).applied, true);
  assert.equal(persisted.textWeight, "500");
  assert.equal(persisted.pdfMatchLivePreview, "off");
});

function independentCalloutTab() {
  const tab = new StyleControllerSettingTab();
  tab.plugin = {
    settings: normalizeSettings({ callouts: { borderWidth: "2px", marginTop: "8px", presets: [
      { type: "first", color: "#112233" }, { type: "second", color: "#445566" }
    ], advancedLayouts: { enabled: true, layouts: [
      createAdvancedLayout("multi-column", []), createAdvancedLayout("multi-column", [createAdvancedLayout("multi-column", [])])
    ] } } }),
    async saveSettings() { this.settings = normalizeSettings(this.settings); this.persisted = JSON.stringify(this.settings); this.saves = (this.saves || 0) + 1; },
    applyStyles() {}
  };
  tab.refreshPreservingScroll = () => {};
  return tab;
}

test("global callout style and spacing apply and revert independently", async () => {
  const tab = independentCalloutTab();
  const style = tab.getCalloutFieldsContext("callouts:style", "Style", ["borderWidth"]);
  const spacing = tab.getCalloutFieldsContext("callouts:spacing", "Spacing", ["marginTop", "spacingByView"]);
  style.value.borderWidth = "7px";
  spacing.value.marginTop = "19px";
  spacing.value.spacingByView.reading.marginTop = "29px";
  tab.noteDraftMutation(style.value); tab.noteDraftMutation(spacing.value);
  await tab.applyDraftContext(style);
  assert.equal(tab.plugin.settings.callouts.borderWidth, "7px");
  assert.equal(tab.plugin.settings.callouts.marginTop, "8px");
  assert.equal(spacing.value.marginTop, "19px");
  assert.equal(spacing.dirty, true);
  tab.revertDraftContext(spacing);
  assert.equal(spacing.value.marginTop, "8px");
  assert.equal(style.dirty, false);
  assert.equal(tab.plugin.saves, 1);
});

test("named callout drafts retain identity across rename, deletion, creation and other applies", async () => {
  const tab = independentCalloutTab();
  const [firstRecord, secondRecord] = tab.getCalloutRecords("presets");
  const first = tab.getCalloutItemContext("presets", firstRecord);
  const second = tab.getCalloutItemContext("presets", secondRecord);
  first.value.item.type = "renamed";
  second.value.item.color = "#abcdef";
  tab.noteDraftMutation(first.value); tab.noteDraftMutation(second.value);
  await tab.applyDraftContext(first);
  assert.equal(tab.plugin.settings.callouts.presets[0].type, "renamed");
  assert.equal(tab.plugin.settings.callouts.presets[1].color, "#445566");
  assert.equal(second.dirty, true);
  first.value.present = false; tab.noteDraftMutation(first.value);
  await tab.applyDraftContext(first);
  assert.equal(secondRecord.index, 0);
  assert.equal(tab.getCalloutItemContext("presets", secondRecord), second);
  await tab.applyDraftContext(second);
  assert.equal(tab.plugin.settings.callouts.presets[0].color, "#abcdef");
  tab.addCalloutItem("presets", { type: "new", color: "#123456" });
  const created = tab.getCalloutItemContext("presets", tab.getCalloutRecords("presets").at(-1));
  assert.equal(created.dirty, true);
  tab.revertDraftContext(created);
  assert.equal(created.value.present, false);
  assert.equal(tab.plugin.settings.callouts.presets.length, 1);
  tab.addCalloutItem("presets", { type: "saved-new", color: "#123456" });
  const saved = tab.getCalloutItemContext("presets", tab.getCalloutRecords("presets").at(-1));
  await tab.applyDraftContext(saved);
  assert.equal(saved.dirty, false);
  assert.equal(tab.plugin.settings.callouts.presets.at(-1).type, "saved-new");
});

test("layout applies preserve IDs and other dirty layouts and reject only relevant validation errors", async () => {
  const tab = independentCalloutTab();
  const [a, b] = tab.getCalloutRecords("layouts").map(record => tab.getCalloutItemContext("layouts", record));
  const id = a.value.item.id;
  a.value.item.displayName = "Independent";
  a.value.item.options.columnCount = 3;
  b.value.item.options.gap = "invalid-css";
  tab.noteDraftMutation(a.value); tab.noteDraftMutation(b.value);
  await tab.applyDraftContext(a);
  assert.equal(tab.plugin.settings.callouts.advancedLayouts.layouts[0].id, id);
  assert.equal(tab.plugin.settings.callouts.advancedLayouts.layouts[0].options.columnCount, 3);
  assert.equal(b.dirty, true);
  await tab.applyDraftContext(b);
  assert.equal(b.dirty, true, "invalid layout must stay unapplied");
  assert.equal(tab.plugin.saves, 1);
  tab.revertDraftContext(b);
  assert.equal(b.dirty, false);
  assert.equal(a.value.item.displayName, "Independent");
});

test("Apply queues independent sections, suppresses duplicate activation and retains edits during persistence", async () => {
  const tab = independentCalloutTab();
  let release;
  const save = tab.plugin.saveSettings.bind(tab.plugin);
  tab.plugin.saveSettings = async () => { await new Promise(resolve => { release = resolve; }); await save(); };
  const style = tab.getCalloutFieldsContext("style", "Style", ["borderWidth"]);
  const spacing = tab.getCalloutFieldsContext("spacing", "Spacing", ["marginTop"]);
  style.value.borderWidth = "4px"; spacing.value.marginTop = "21px";
  tab.noteDraftMutation(style.value); tab.noteDraftMutation(spacing.value);
  const first = tab.applyDraftContext(style);
  await tab.applyDraftContext(style);
  const second = tab.applyDraftContext(spacing);
  await Promise.resolve();
  style.value.borderWidth = "6px"; tab.noteDraftMutation(style.value);
  release(); await first;
  assert.equal(style.value.borderWidth, "6px");
  assert.equal(style.baseline.borderWidth, "4px");
  assert.equal(style.dirty, true);
  await Promise.resolve(); release(); await second;
  assert.equal(tab.plugin.settings.callouts.borderWidth, "4px");
  assert.equal(tab.plugin.settings.callouts.marginTop, "21px");
  assert.equal(tab.plugin.saves, 2);
  assert.equal(spacing.dirty, false);
});

test("a failed callout save leaves all item records and independent drafts intact", async () => {
  const tab = independentCalloutTab();
  const records = tab.getCalloutRecords("presets");
  const a = tab.getCalloutItemContext("presets", records[0]);
  const b = tab.getCalloutItemContext("presets", records[1]);
  a.value.present = false; b.value.item.color = "#abcdef";
  tab.noteDraftMutation(a.value); tab.noteDraftMutation(b.value);
  tab.plugin.saveSettings = async () => { throw Error("disk unavailable"); };
  await tab.applyDraftContext(a);
  assert.equal(tab.plugin.settings.callouts.presets.length, 2);
  assert.deepEqual(records.map(record => record.index), [0, 1]);
  assert.equal(a.dirty, true); assert.equal(b.dirty, true);
  assert.equal(b.value.item.color, "#abcdef");
});

test("async preview updates retain existing content and discard stale completions", async () => {
  const pending = [];
  context.__obsidianRenderHook = () => new Promise(resolve => pending.push(resolve));
  const preview = { ...fakeElement(), childNodes: ["existing"],
    cloneNode() { return { childNodes: ["render-" + pending.length] }; },
    replaceChildren(...nodes) { this.childNodes = nodes; }, querySelector: () => null, querySelectorAll: () => [] };
  const tab = { createCalloutPreviewRenderTarget: () => ({}) };
  try {
    const first = StyleControllerSettingTab.prototype.updateGlobalCalloutPreview.call(tab, preview, { previewTitle: "first", presets: [] });
    const second = StyleControllerSettingTab.prototype.updateGlobalCalloutPreview.call(tab, preview, { previewTitle: "second", presets: [] });
    assert.deepEqual(preview.childNodes, ["existing"]);
    pending[1](); await second;
    assert.deepEqual(preview.childNodes, ["render-1"]);
    pending[0](); await first;
    assert.deepEqual(preview.childNodes, ["render-1"]);
  } finally { delete context.__obsidianRenderHook; }
});

test("async structural actions disable immediately, run once and unlock after completion or failure", async () => {
  const tab = new StyleControllerSettingTab();
  const button = { disabled: false, isConnected: true };
  let calls = 0, release;
  const action = async () => { calls++; await new Promise(resolve => { release = resolve; }); };
  const first = tab.runSettingsAction(button, action);
  assert.equal(button.disabled, true);
  await tab.runSettingsAction(button, action);
  assert.equal(calls, 1);
  release(); await first;
  assert.equal(button.disabled, false);
  await tab.runSettingsAction(button, async () => { throw Error("unavailable"); });
  assert.equal(button.disabled, false);
  assert.equal(tab.pendingSettingsActions.size, 0);
});

test("a layout validates its own options and identifier without validating other saved layout options", async () => {
  const tab = independentCalloutTab();
  tab.plugin.settings.callouts.advancedLayouts.layouts[1].options.gap = "invalid-css";
  const first = tab.getCalloutItemContext("layouts", tab.getCalloutRecords("layouts")[0]);
  first.value.item.displayName = "Valid independent edit"; tab.noteDraftMutation(first.value);
  await tab.applyDraftContext(first);
  assert.equal(first.dirty, false);
  assert.equal(tab.plugin.settings.callouts.advancedLayouts.layouts[0].displayName, "Valid independent edit");
  first.value.item.markdownId = tab.plugin.settings.callouts.advancedLayouts.layouts[1].markdownId;
  tab.noteDraftMutation(first.value);
  await tab.applyDraftContext(first);
  assert.equal(first.dirty, true, "identifiers still must remain unique across saved layouts");
  assert.equal(tab.plugin.saves, 1);
});

test("applying a stored configuration rebuilds callout item identities from its saved lists", async () => {
  const tab = independentCalloutTab();
  tab.display = () => {};
  tab.getCalloutRecords("presets"); tab.getCalloutRecords("layouts");
  const next = normalizeSettings({ callouts: { presets: [{ type: "configuration-type" }], advancedLayouts: { enabled: false, layouts: [] } } });
  await tab.applyStoredConfiguration({ id: "test-configuration", name: "Different lists", data: {
    global: next.global, callouts: next.callouts, overrides: next.overrides
  } });
  assert.equal(tab.getCalloutRecords("presets").length, 1);
  assert.equal(tab.getCalloutRecords("presets")[0].initial.type, "configuration-type");
  assert.equal(tab.getCalloutRecords("layouts").length, 0);
  assert.equal(tab.hasDirtyDrafts(), false);
});


test("contextual navigation keeps subsection selection separate from saved settings", () => {
  const tab = independentCalloutTab();
  tab.plugin.settings.activeSettingsTab = "global";
  const before = JSON.stringify(tab.plugin.settings);
  let renders = 0;
  tab.display = () => { renders++; };
  tab.pageEl = { scrollTop: 100 };
  assert.equal(tab.selectedSubsection(), "baseText");
  tab.selectSubsection("headings");
  assert.equal(tab.selectedSubsection(), "headings");
  assert.equal(tab.pageEl.scrollTop, 0);
  tab.selectSubsection("headings"); tab.selectSubsection("invalid");
  assert.equal(renders, 1);
  assert.equal(JSON.stringify(tab.plugin.settings), before);
  assert.equal(tab.plugin.saves, undefined);
  assert.equal(tab.selectedSubsection("callouts"), "style");
  assert.equal(tab.contextualSections("interface").length, 0);
});

test("Global Defaults initializes exactly the selected typography section", () => {
  for (const key of ["baseText", "boldItalic", "links", "headings", "tables", "code", "quotes", "images"]) {
    const tab = independentCalloutTab();
    tab.subsections = new Map([["global", key]]);
    const calls = [];
    const root = { createEl() {} };
    tab.renderSettingGroup = (...args) => calls.push(args[1]);
    tab.renderHeadingGroup = () => calls.push("Headings");
    tab.renderImageGroup = () => calls.push("Images");
    tab.renderImageRules = () => { assert.equal(key, "images"); };
    tab.renderProfileSection({ createDiv: () => root }, "Global defaults", tab.plugin.settings.global);
    assert.equal(calls.length, 1, key);
    assert.equal(tab.drafts.entries.size, 1, key);
    assert.ok(tab.drafts.entries.has(`global:${key}`), key);
  }
});

test("multiple callout drafts survive subsection navigation and still apply independently", async () => {
  const tab = independentCalloutTab();
  tab.plugin.settings.activeSettingsTab = "callouts";
  tab.display = () => {};
  tab.pageEl = { scrollTop: 0 };
  const style = tab.getCalloutFieldsContext("callouts:style", "Style", ["borderWidth"]);
  const spacing = tab.getCalloutFieldsContext("callouts:spacing", "Spacing", ["marginTop"]);
  style.value.borderWidth = "7px"; tab.noteDraftMutation(style.value);
  tab.selectSubsection("spacing");
  spacing.value.marginTop = "27px"; tab.noteDraftMutation(spacing.value);
  tab.selectSubsection("layouts"); tab.selectSubsection("presets"); tab.selectSubsection("style");
  assert.equal(tab.hasDirtyDrafts(), true);
  assert.equal(tab.getCalloutFieldsContext("callouts:style", "Style", ["borderWidth"]), style);
  assert.equal(style.value.borderWidth, "7px");
  assert.equal(spacing.value.marginTop, "27px");
  assert.equal(tab.plugin.saves, undefined);
  await tab.applyDraftContext(style);
  assert.equal(tab.plugin.settings.callouts.borderWidth, "7px");
  assert.equal(tab.plugin.settings.callouts.marginTop, "8px");
  assert.equal(spacing.dirty, true);
  tab.selectSubsection("spacing"); tab.revertDraftContext(spacing);
  assert.equal(spacing.value.marginTop, "8px");
  assert.equal(tab.plugin.saves, 1);
});

test("layout pinning orders the contextual menu without losing the saved option", () => {
  const tab = independentCalloutTab();
  tab.plugin.settings.callouts.advancedLayouts.pinToTop = true;
  assert.deepEqual(Array.from(tab.contextualSections("callouts"), item => item[0]), ["style", "spacing", "layouts", "presets"]);
  const advanced = tab.getCalloutFieldsContext("callouts:advanced", "Layouts", ["enabled", "pinToTop"], true);
  advanced.value.pinToTop = false; tab.noteDraftMutation(advanced.value);
  assert.deepEqual(Array.from(tab.contextualSections("callouts"), item => item[0]), ["style", "spacing", "presets", "layouts"]);
  assert.equal(tab.plugin.settings.callouts.advancedLayouts.pinToTop, true);
});

test("internal settings menu never replaces Obsidian's sidebar navEl", () => {
  const tab = independentCalloutTab();
  const sidebar = tab.navEl = { role: "Obsidian sidebar item" };
  const menu = navigationElement();
  tab.renderTopNav({ createEl: () => menu });
  assert.equal(tab.navEl, sidebar);
  assert.equal(tab.sectionMenuEl, menu);
  assert.equal(tab.rootSections().length, 7);
  assert.equal(tab.rootSections()[0][1], "Global Defaults");
});

function navigationElement() {
  const element = { ...fakeElement(), children: [], dataset: {}, handlers: {},
    get childElementCount() { return this.children.length; },
    empty() { this.children = []; },
    createEl(_tag, options = {}) {
      const child = navigationElement(); child.text = options.text; this.children.push(child); return child;
    },
    addEventListener(type, action) { this.handlers[type] = action; },
    querySelectorAll() { return this.children; },
    insertBefore(child, reference) {
      this.children = this.children.filter(item => item !== child);
      const index = reference ? this.children.indexOf(reference) : this.children.length;
      this.children.splice(index, 0, child);
    }
  };
  return element;
}

test("seven main tabs remain mounted and selected alongside the active subsection", () => {
  const tab = independentCalloutTab(), parent = navigationElement();
  tab.plugin.settings.activeSettingsTab = "global";
  tab.renderTopNav(parent); tab.renderSubsectionNavigation(parent); tab.updateSettingsNavigation();
  const main = [...tab.sectionMenuEl.children], secondary = [...tab.subsectionNavEl.children];
  assert.equal(main.length, 7); assert.equal(secondary.length, 9);
  assert.equal(main[0].classList.contains("is-active"), true);
  assert.equal(secondary[0].classList.contains("is-active"), true);
  tab.subsections = new Map([["global", "headings"]]); tab.updateSettingsNavigation();
  assert.deepEqual(tab.sectionMenuEl.children, main);
  assert.deepEqual(tab.subsectionNavEl.children, secondary);
  assert.equal(secondary.find(button => button.dataset.oscSubsection === "headings").classList.contains("is-active"), true);
  tab.plugin.settings.activeSettingsTab = "callouts"; tab.updateSettingsNavigation();
  assert.deepEqual(tab.sectionMenuEl.children, main);
  assert.equal(main[2].classList.contains("is-active"), true);
  assert.equal(main[0].classList.contains("is-active"), false);
  assert.equal(tab.subsectionNavEl.children.length, 4);
  assert.equal(tab.subsectionNavEl.children[0].classList.contains("is-active"), true);
  tab.plugin.settings.activeSettingsTab = "interface"; tab.updateSettingsNavigation();
  assert.equal(tab.subsectionNavEl.hidden, true);
  assert.equal(tab.subsectionNavEl.children.length, 0);
  assert.deepEqual(tab.sectionMenuEl.children, main);
});

test("main tab changes preserve the independent-draft guard and repeated selections avoid rebuilding content", async () => {
  const tab = independentCalloutTab();
  tab.plugin.settings.activeSettingsTab = "global";
  let renders = 0;
  tab.display = () => { renders++; }; tab.updateSettingsNavigation = () => {};
  tab.pageEl = { scrollTop: 50 };
  await tab.selectSettingsTab("callouts");
  assert.equal(tab.selectedSubsection(), "style"); assert.equal(renders, 1);
  const draft = tab.getCalloutFieldsContext("callouts:style", "Style", ["borderWidth"]);
  draft.value.borderWidth = "12px"; tab.noteDraftMutation(draft.value);
  await tab.selectSettingsTab("interface");
  assert.equal(tab.plugin.settings.activeSettingsTab, "callouts");
  await tab.selectSettingsTab("callouts"); tab.selectSubsection("style");
  assert.equal(renders, 1); assert.equal(draft.dirty, true); assert.equal(tab.plugin.saves, 1);
});

test("both tab rows dispatch one direct action without breadcrumb navigation", () => {
  const tab = independentCalloutTab(), parent = navigationElement(), targets = [];
  tab.plugin.settings.activeSettingsTab = "callouts";
  tab.selectSettingsTab = id => targets.push(id);
  tab.selectSubsection = id => targets.push(id);
  tab.renderTopNav(parent); tab.renderSubsectionNavigation(parent); tab.updateSettingsNavigation();
  tab.sectionMenuEl.children[0].handlers.click();
  tab.subsectionNavEl.children.find(button => button.dataset.oscSubsection === "layouts").handlers.click();
  assert.deepEqual(targets, ["global", "layouts"]);
  assert.equal(tab.subsectionNavEl.children.some(button => button.text === "SC"), false);
});

test("native-default refresh cannot render an inactive settings panel", () => {
  const tab = independentCalloutTab();
  tab.containerEl = { isConnected: true, contains: () => false, ownerDocument: { activeElement: null } };
  tab.pageEl = { isConnected: false };
  tab.refreshPreservingScroll = () => { throw Error("Inactive panel refreshed"); };
  tab.refreshNativeDefaults();
});

function actionElement() {
  return { ...fakeElement(), dataset: {}, children: [], handlers: {},
    get disabled() { return this._disabled || false; },
    set disabled(value) { this._disabled = Boolean(value); },
    createEl(tag, options = {}) {
      const child = actionElement(); child.tag = tag; child.text = options.text || "";
      (options.cls || "").split(/\s+/).filter(Boolean).forEach(name => child.addClass(name));
      this.children.push(child); return child;
    },
    createDiv(options) { return this.createEl("div", options); },
    createSpan(options) { return this.createEl("span", options); },
    setText(text) { this.text = text; },
    addEventListener(type, action) { this.handlers[type] = action; }
  };
}

test("sticky action rows identify their own draft, retain independent busy/dirty states and dispatch once", () => {
  const tab = independentCalloutTab(), first = actionElement(), second = actionElement();
  const style = tab.getCalloutFieldsContext("callouts:style", "Global callout style", ["borderWidth"]);
  const spacing = tab.getCalloutFieldsContext("callouts:spacing", "Global callout spacing", ["marginTop"]);
  let label = "Named context";
  tab.renderSectionActions(first, style, () => label);
  tab.renderSectionActions(second, spacing);
  assert.equal(first.dataset.oscActionGroup, style.key);
  assert.equal(first.classList.contains("osc-action-group"), true);
  const row = first.children[0], other = second.children[0];
  assert.deepEqual(row.children.filter(e => e.tag === "button").map(e => e.text), ["Revert", "Apply"]);
  const [revert, apply] = row.children.filter(e => e.tag === "button");
  assert.equal(apply.disabled, true); assert.equal(revert.disabled, true);
  style.value.borderWidth = "7px"; label = "Renamed context"; tab.noteDraftMutation(style.value);
  assert.equal(row.children[0].text, "Renamed context");
  assert.equal(apply.disabled, false); assert.equal(revert.disabled, false);
  assert.ok(other.children.filter(e => e.tag === "button").every(e => e.disabled));
  style.applying = true; style.updateUi();
  assert.equal(apply.disabled, true); assert.equal(revert.disabled, true);
  style.applying = false; style.updateUi();
  const calls = []; tab.applyDraftContext = context => calls.push(["apply", context.key]);
  tab.revertDraftContext = context => calls.push(["revert", context.key]);
  apply.handlers.click(); revert.handlers.click();
  assert.deepEqual(calls, [["apply", style.key], ["revert", style.key]]);
  assert.equal(spacing.dirty, false);
});

test("sticky owners stop at independent layout/override boundaries and preserve two-level navigation", () => {
  const layouts = source.slice(source.indexOf("  renderAdvancedLayoutsSection("), source.indexOf("  renderAdvancedLayoutCard("));
  assert.match(layouts, /renderSectionActions\(settingsGroup, this\.calloutAdvancedContext\)/);
  assert.doesNotMatch(layouts, /renderSectionActions\(root,/);
  assert.match(layouts, /new Setting\(settingsGroup\)[\s\S]*setName\("Pin to top"\)/);
  const overrides = source.slice(source.indexOf("  renderOverride(parent"), source.indexOf("  renderOverrideActions("));
  assert.match(overrides, /renderSectionActions\(card, context,/);
  assert.doesNotMatch(overrides, /renderSectionActions\(header,/);
  const rule = cssRules(css).find(rule => rule.selectors.trim() === ".osc-action-group:not(.osc-callout-card) > .osc-section-actions");
  assert.match(rule.declarations, /position: sticky/); assert.match(rule.declarations, /top: 0/);
  assert.match(rule.declarations, /height: 34px/); assert.doesNotMatch(rule.declarations, /fixed|overflow|transform/);
  assert.match(css, /scroll-padding-top: 42px/);
  assert.match(css, /overflow-anchor: none/);
  // The action row reports saved state; repeated success toasts covered its buttons.
  const lifecycle = source.slice(source.indexOf("  async commitDraftContext("), source.indexOf("  hasDirtyDrafts("));
  assert.doesNotMatch(lifecycle, /new Notice\(`\$\{context.label\} (applied|reverted)\./);
  assert.match(lifecycle, /Could not apply/);
});


test("named callouts retain the published responsive grid and ordinary independent actions", () => {
  const rules = cssRules(css);
  const grid = rules.filter(rule => /\.osc-callout-grid(?:\s|,|$)/.test(rule.selectors));
  assert.equal(grid.length, 1, "no single-column override may mask the published grid");
  assert.match(grid[0].declarations, /grid-template-columns: repeat\(auto-fit, minmax\(230px, 1fr\)\)/);
  assert.match(grid[0].declarations, /gap: 10px/);
  const actions = rules.find(rule => rule.selectors.trim() === ".osc-section-actions");
  assert.doesNotMatch(actions.declarations, /sticky|height:|padding:|border:/);
  assert.match(actions.declarations, /flex-wrap: wrap/);
  assert.match(actions.declarations, /gap: 8px/);
  assert.match(actions.declarations, /margin: 0 0 8px/);
  for (const rule of rules.filter(rule => /position: sticky/.test(rule.declarations) && /osc-section-actions/.test(rule.selectors))) {
    assert.match(rule.selectors, /:not\(\.osc-callout-card\)/);
  }
  const named = source.slice(source.indexOf('    if (subsection === "presets")'), source.indexOf('  renderAdvancedLayoutsSection('));
  assert.match(named, /renderSectionActions\(card, context,/);
});


test("path popup geometry remains bounded and opens upward only when useful", () => {
  for (const width of [180, 620, 720, 1000]) {
    for (const rect of [{ left: 20, top: 40, bottom: 70, width: 170 }, { left: width - 70, top: 720, bottom: 750, width: 150 }]) {
      const layout = pluginModule.pathDropdownLayout(rect, width, 800, 360);
      assert.ok(layout.left >= 8);
      assert.ok(layout.left + layout.width <= width - 8);
      assert.ok(layout.top >= 8);
      assert.ok(layout.top + Math.min(360, layout.maxHeight) <= 792);
      assert.equal(layout.opensUp, rect.top === 720);
      assert.ok(layout.maxHeight <= 260);
    }
  }
});

test("shared path search preserves normalized fuzzy matching, stable path order and bounded results", () => {
  const paths = Array.from({ length: 50 }, (_, index) => ({ path: `Cambridge/${index}.md`, folder: false }));
  let query;
  context.__pathFuzzySearch = value => { query = value; return path => path.includes("Cambridge") ? { matches: [[0, 1]] } : null; };
  try {
    const suggest = Object.create(pluginModule.PathSuggest.prototype);
    Object.assign(suggest, { paths, limit: 12, options: {} });
    const results = suggest.getSuggestions("/Cmb/");
    assert.equal(query, "Cmb");
    assert.equal(results.length, 12);
    assert.equal(results[0].path, paths[0].path);
    assert.deepEqual(Array.from(results[0].matches[0]), [0, 1]);
    assert.equal(suggest.getSuggestions("").length, 0);
    suggest.paths = [{ path: "Cambridge", folder: true }, { path: "Cambridge/pKa.md", folder: false }, { path: "Cambridge/image.png", folder: false }];
    suggest.options = { markdownOnly: true, getScope: () => "file" };
    assert.deepEqual(Array.from(suggest.getSuggestions("Cmb"), item => item.path), ["Cambridge/pKa.md"]);
    suggest.options.getScope = () => "folder";
    assert.deepEqual(Array.from(suggest.getSuggestions("Cmb"), item => item.path), ["Cambridge"]);
    suggest.options = {};
    assert.equal(suggest.getSuggestions("Cmb").length, 3, "ordinary overrides retain files of all types");
  } finally { delete context.__pathFuzzySearch; }
});

test("image rules reuse ordinary override resolution and support explicit native and respect-on overrides", () => {
  const plugin = new StyleControllerPlugin();
  plugin.settings = normalizeSettings({ global: { imageWidth: "500px", imageAlignment: "center", imageRespectExplicitSize: "false", textSize: "21px" }, overrides: [
    { id: "folder-image", name: "Folder", type: "folder", pattern: "Cambridge", modules: { images: true }, profile: { imageWidth: "320px", imageAlignment: "left" } },
    { id: "note-image", name: "Note", type: "file", pattern: "Cambridge/pKa.md", modules: { images: true }, profile: { imageAlignment: "native", imageRespectExplicitSize: "true" } }
  ] });
  const match = plugin.getProfileForPath("Cambridge/pKa.md").profile;
  assert.equal(match.imageWidth, "320px", "blank note width inherits folder width");
  assert.equal(match.imageAlignment, "native");
  assert.equal(match.imageRespectExplicitSize, "true");
  assert.equal(match.textSize, "21px");
  assert.equal(plugin.getProfileForPath("Cambridge/Other.md").profile.imageAlignment, "left");
  assert.equal(plugin.getProfileForPath("Other/pKa.md").profile.imageWidth, "500px");
  const element = fakeElement();
  applyProfileStateClasses(element, match);
  assert.equal(element.classList.contains("style-controller-image-align-center"), false);
  assert.equal(element.classList.contains("style-controller-image-align-native"), false);
  assert.equal(element.classList.contains("style-controller-respect-explicit-image-size"), true);
  const reloaded = normalizeSettings(JSON.parse(JSON.stringify(plugin.settings)));
  assert.equal(reloaded.overrides[1].profile.imageAlignment, "native");
  assert.equal(reloaded.overrides[1].profile.imageRespectExplicitSize, "true");
  assert.equal(pluginModule.isImageOnlyOverride(reloaded.overrides[0]), true);
  reloaded.overrides[0].modules.headings = true;
  assert.equal(pluginModule.isImageOnlyOverride(reloaded.overrides[0]), false);
});

test("image-rule Apply and Revert preserve simultaneous image and global drafts", async () => {
  const tab = independentCalloutTab();
  tab.plugin.settings.overrides = ["A", "B"].map(id => pluginModule.normalizeOverride({ id, name: id, type: "file", pattern: `${id}.md`, modules: { images: true }, profile: {} }));
  const a = tab.getOverrideContext(tab.plugin.settings.overrides[0]);
  const b = tab.getOverrideContext(tab.plugin.settings.overrides[1]);
  const global = tab.getProfileSectionContext("global:images", "Images", () => tab.plugin.settings.global, PROFILE_SECTION_FIELDS.images);
  a.value.profile.imageWidth = "220px";
  b.value.profile.imageAlignment = "right";
  global.value.imageWidth = "700px";
  for (const value of [a.value.profile, b.value.profile, global.value]) tab.noteDraftMutation(value);
  await tab.applyDraftContext(a);
  assert.equal(tab.plugin.settings.overrides[0].profile.imageWidth, "220px");
  assert.equal(tab.plugin.settings.overrides[1].profile.imageAlignment, "");
  assert.equal(b.dirty, true); assert.equal(global.dirty, true);
  tab.revertDraftContext(b);
  assert.equal(b.dirty, false); assert.equal(global.dirty, true);
  assert.equal(tab.plugin.settings.overrides[0].profile.imageWidth, "220px");
});

test("path popups close before callbacks and clean up owner-window listeners and accessibility state", () => {
  const body = source.slice(source.indexOf("class PathSuggest"), source.indexOf("class StyleControllerSettingTab"));
  assert.match(body, /choose\(path\) \{[\s\S]*?this.close\(\);[\s\S]*?this.onChoosePath\(path\)/);
  assert.match(body, /ownerDocument.body.append\(this.dropdownEl\)/);
  assert.match(body, /removeEventListener\("scroll", this.handleLayout, true\)/);
  assert.match(body, /removeEventListener\("pointerdown", this.handleOutsidePointer, true\)/);
  assert.match(body, /resizeObserver\?\.disconnect\(\)/);
  assert.match(body, /detachObserver\?\.disconnect\(\)/);
  assert.match(body, /this.listeners.forEach\(remove => remove\(\)\)/);
  assert.doesNotMatch(body, /setTimeout|native-property-operator/);
  assert.match(body, /event.isComposing/);
  assert.match(css, /\.osc-path-dropdown \{[^}]*overflow-x: hidden;[^}]*position: fixed;/s);
  assert.doesNotMatch(body, /text:.*["'](?:File|Folder)["']/);
});
