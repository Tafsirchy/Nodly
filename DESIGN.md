# Nodly — DESIGN.md ("Calm Ink & Deep Emerald" Gallery Canvas)

## 1. Visual & Psychological Philosophy
Nodly serves two high-stress human moments: **creative review** (fear of endless revisions) and **billing/payment** (fear of unpaid work or fraud). Every visual decision follows four cognitive psychology laws:

1. **Gallery Canvas Rule (Cognitive Fluency):** 90% of the UI stays calm editorial monochrome (`#FAFAFA` alabaster canvas, `#FFFFFF` surfaces, `1px #E4E4E7` hairlines) so client deliverables lead and chrome recedes.
2. **Hick's Law (Single Primary Action):** Every view surfaces one clear next action—never 4 competing CTAs. Secondary controls stay quiet until needed.
3. **Progressive Disclosure (Zero Wall-of-Forms):** Complex settings and secondary details live behind clean tabs (`Branding` / `BD Payments` / `Team`) instead of overwhelming long pages.
4. **Low-Anxiety Semantics:** Revision requests and payment verifications use calm Amber (`#FFFBEB` / `#B45309`), never punitive red. Red (`#FFF1F2` / `#BE123C`) is reserved exclusively for genuine overdue/urgent or destructive states.

## 2. Color Tokens
- **Canvas:** `--bg-canvas: #FAFAFA`
- **Surface:** `--bg-surface: #FFFFFF`
- **Subtle Surface:** `--bg-muted: #F4F4F5`
- **Hairline Border:** `--border-subtle: #E4E4E7`
- **Primary Ink:** `--brand-ink: #18181B` (hover `#27272A`)
- **White-Label Accent ("The Nod"):** `--brand-accent: #0F766E` (dynamically overridden per workspace via `deriveBrandPalette()`)
- **Text Hierarchy:** Primary `#09090B`, Secondary `#52525B`, Muted `#71717A` / `#A1A1AA`

## 3. Structural Discipline (Craft Floor)
- **No Kicker/Eyebrow Spam:** Go straight to clear `<h1>` titles with optional concise context.
- **No Nested Card Soup:** Use a single `#FFFFFF` surface with hairline dividers (`divide-y divide-[#E4E4E7]`) instead of bordered boxes inside bordered boxes.
- **Segmented Metric Strips:** Group KPI numbers into one crisp horizontal hairline-divided strip with `tabular-nums` alignment.
- **Artwork Above the Fold:** On deliverable review screens, compress headers and tabs into slim strips so the visual canvas commands immediate focus.
- **Purposeful Motion:** `150–200ms` exponential ease-out (`cubic-bezier(0.16, 1, 0.3, 1)`) strictly for state changes, respecting `prefers-reduced-motion`.
