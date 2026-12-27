# PlacePulse — Design System

PlacePulse should look like a calm, credible civic & destination-intelligence platform — clean, readable, and map-first, **not** a flashy generic AI dashboard.

## 1. Visual Principles

- **Restraint over decoration**: No heavy gradients, glassmorphism clutter, neon glows, or oversized hero cards.
- **Data honesty**: Always surface data provenance (`Demo`, `Manual`, `Sensor`, `Computed`), timestamp, and confidence via `DataSourceBadge`.
- **Clear hierarchy**: Strong neutral surfaces, crisp 1px borders, restrained teal-slate primary accent, and semantic status colors reserved strictly for pressure levels, severities, and task states.
- **Accessible contrast**: Meet WCAG AA contrast for text, badges, and interactive controls.
- **One brand, three tailored ergonomics**:
  - **Explore (Tourists)**: Airy, calm, editorial discovery feel; map + cards; mobile-friendly.
  - **Command (Authorities)**: Crisp, structured operational density; tables, maps, and Recharts side-by-side; desktop-first.
  - **Field (Workers)**: High-contrast, large touch targets (≥ 44px), minimal chrome, offline-tolerant ergonomics; mobile-first.

## 2. Color Tokens (Defined in `app/globals.css`)

| Token | Value | Usage |
| --- | --- | --- |
| `--background` | `#F8FAFC` | Main app canvas (cool slate-white) |
| `--surface` | `#FFFFFF` | Cards, panels, top navigation |
| `--surface-muted` | `#F1F5F9` | Subtle table headers, secondary regions |
| `--foreground` | `#0F172A` | Primary text |
| `--muted-foreground` | `#475569` | Secondary labels, captions, metadata |
| `--border` | `#E2E8F0` | Hairline dividers and card borders |
| `--primary` | `#0F766E` | PlacePulse Teal — primary CTAs, active nav |
| `--primary-foreground` | `#FFFFFF` | Text on primary accent |
| `--ring` | `#0D9488` | Keyboard focus ring |

### Semantic Pressure Level Colors
| Level | Text | Background | Border | Range |
| --- | --- | --- | --- | --- |
| `low` | `#166534` | `#F0FDF4` | `#BBF7D0` | 0–29 |
| `moderate` | `#1E40AF` | `#EFF6FF` | `#BFDBFE` | 30–49 |
| `elevated` | `#92400E` | `#FFFBEB` | `#FDE68A` | 50–69 |
| `high` | `#9A3412` | `#FFF7ED` | `#FED7AA` | 70–84 |
| `critical` | `#991B1B` | `#FEF2F2` | `#FECACA` | 85–100 |

## 3. Typography

- **Font family**: `Inter` (loaded via `next/font/google` in `app/layout.tsx`).
- **Numeric alignment**: Use `tabular-nums` for pressure scores, timestamps, KPI metrics, and table numbers.
- **Scale**:
  - Page title: `text-2xl font-semibold tracking-tight`
  - Section heading: `text-lg font-semibold`
  - Card title: `text-sm font-semibold`
  - Body: `text-sm leading-6`
  - Metadata / badges: `text-xs font-medium`

## 4. Layout & Spacing

- Container max width: `max-w-7xl mx-auto px-4 sm:px-6 lg:px-8`
- Standard section gap: `space-y-6` or `gap-6`
- Compact card padding: `p-4` or `p-5` (avoid bloated `p-10` cards)
- Border radius: `rounded-lg` (cards), `rounded-md` (buttons/inputs), `rounded-full` (status pills)

## 5. Shared Component Reuse

Always reuse primitives from `components/shared/`:
- `components/shared/ui/button.tsx`
- `components/shared/ui/badge.tsx`
- `components/shared/ui/card.tsx`
- `components/shared/brand-mark.tsx`
- `components/shared/site-header.tsx`
- `components/shared/status-badge.tsx` (pressure levels, severity)
- `components/shared/data-source-badge.tsx` (`Demo` / `Computed` / `Live` honesty badge)
- `components/shared/module-shell.tsx`

Use `lucide-react` for all icons at consistent sizes (`w-4 h-4` inline, `w-5 h-5` headers).

## 6. Map & Chart Standards

- **Maps (Leaflet + OpenStreetMap)**: Always render inside a bounded container with visible legend for pressure colors and explicit © OpenStreetMap attribution.
- **Charts (Recharts)**: Prefer clean horizontal grids, muted slate axes, semantic pressure hues, and crisp tooltips with timestamps and data-source notes.
