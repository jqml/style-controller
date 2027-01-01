# Style Controller 0.1.46

- Only one inline preset confirmation or add/remove editor stays open at a time across font, weight, and size pickers.
- Click a preset to select it immediately, right-click to switch or dismiss removal, or press Escape once to keep your Quick Bar draft.

# Style Controller 0.1.45

- See the inherited font beside the picker and hover for its full stack. Global body fonts remain under Obsidian Appearance.
- Enter a custom Text weight (1–1000). Save weights and heading sizes with **+** and confirm removals by right-click or **+ → Remove…**. Presets sync independently of style drafts and keep schema 9.

# Style Controller 0.1.44

- Share font presets across Quick Bar and every Settings font picker. Add a name or stack with optional shorthand and automatic fallbacks.
- Right-click or use **+ → Remove…** and confirm. Only Inherit and System are permanent. Removing a preset preserves applied fonts.

# Style Controller 0.1.43

- Draft Text, Headings and Img changes with a sticky **Revert** and **Apply** footer. Apply multiple heading levels together and keep the panel open to see the result.
- Quick Bar adds fallbacks to short font stacks, suggests fonts as you type and flags invalid values inline. Custom values have an accent border and heading sizes use two even rows.
- Escape discards pending changes. Clicking outside also discards them and shows a notice.

# Style Controller 0.1.42

- Set a native body font per file or folder while keeping global typography in Obsidian Appearance.
- Use Text, Headings and Img for quick edits. Rules shows every override and opens its Settings card. The new **Open style overrides overview** command opens Rules directly.
- Filter compact override cards and edit one module at a time. Each rule keeps a single draft across tabs, including Views & Export under Base text.

# Style Controller 0.1.41

The new per-file quick bar docks in Bar Organizer v1 across Editing and Reading views. Without a host, enable **Show per-file quick bar** in Interface. The standalone preference defaults to off.

Choose File or Folder to edit image rules, view and PDF options, colors, and typography. Reset removes the selected override. The two new commands toggle the bar and open style controls directly. Existing image-size preferences remain supported, and repeated saves preserve inherited code-background fields.

# Style Controller 0.1.40

This release adds the validated settings and image improvements developed since 0.1.39. The compact two-level navigation, lazy rendering, existing profiles, saved configurations, Reading View matching, and PDF export remain available.

- **Context-aware sticky Apply/Revert:** compact action rows stay at the top of the content scroller while their owning group is visible. Each section, override, callout style/spacing group, and advanced layout retains its independent draft and save boundary. Saved-state feedback stays in the action row without success popups covering controls.
- **Original Named Callouts layout:** retain the published responsive two-column card grid, card dimensions, spacing, and ordering. Each card has independent, ordinary non-sticky Revert/Apply actions; narrow windows wrap as before.
- **Stable Live Preview table images:** preserve the native shrink-to-fit image wrapper inside editable table cells, preventing a configured wrapper width from becoming a new column minimum on selection. Image width styling, explicit dimensions, aspect ratios, resize handles, lightbox, Reading View, and PDF styling remain intact.
- **Note and folder Image Rules:** configure image width, alignment, and respect for explicit dimensions under Global Defaults → Images. Rules reuse the existing path-override engine, independently Apply/Revert, inherit unspecified fields, and retain existing override precedence and configuration export/import behavior.
- **Shared fuzzy path autocomplete:** Overrides, File Explorer Overrides, and Image Rules use one compact owner-window dropdown with match highlighting, full-path tooltips, keyboard and mouse selection, bounded scrolling, and automatic placement near window edges. Image Rules filter suggestions by Markdown note or folder and include Use current note. No dependency on another plugin.

Includes source-level regression tests and Pro-only native checks for sticky group boundaries, published Named Callout geometry, independent saving, table image selection, shared autocomplete, draft preservation, and persistence at 620/720/1000px widths. Existing saved settings and note contents require no migration.
