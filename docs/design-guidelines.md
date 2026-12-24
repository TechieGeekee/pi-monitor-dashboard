# Design Guidelines: Cyberpunk Raspberry Pi Control Panel

## Design Approach

**Selected Approach:** Hybrid - Design System foundation with Reference-based cyberpunk aesthetic

**Primary References:**
- Vercel Dashboard for clean data hierarchy and layout patterns
- Linear for minimalist interface and data presentation
- Terminal/CLI interfaces for authentic tech aesthetic
- Cyberpunk 2077 UI for neon accents and futuristic elements

**Design Principles:**
1. Data density with clarity - maximize information without overwhelming
2. Instant scanability - critical metrics visible at a glance
3. Technical authenticity - embrace terminal/code aesthetics
4. Performance-first - animations only for real-time data feedback

---

## Typography System

**Font Families:**
- Primary UI: Inter or DM Sans (clean, modern sans-serif for body text and labels)
- Data/Metrics: JetBrains Mono or Fira Code (monospace for numbers, logs, terminal output)
- Headings: Space Grotesk or Rajdhani (tech-inspired, slightly condensed for headers)

**Hierarchy:**
- Page Titles: text-3xl md:text-4xl font-bold tracking-tight (Space Grotesk)
- Section Headers: text-xl md:text-2xl font-semibold (Space Grotesk)
- Card Titles: text-base md:text-lg font-medium (Inter)
- Body Text: text-sm md:text-base (Inter)
- Data/Metrics: text-lg md:text-2xl font-mono font-bold (JetBrains Mono)
- Small Data/Labels: text-xs md:text-sm font-mono (JetBrains Mono)

---

## Layout System

**Spacing Primitives:** Tailwind units of 2, 4, 6, 8, 12, 16 (p-2, m-4, gap-6, h-8, py-12, space-y-16, etc.)

**Grid Structure:**
- Sidebar Navigation: Fixed 64px (collapsed) / 256px (expanded) on desktop
- Main Content: Full remaining width with max-w-screen-2xl container
- Dashboard Cards: Grid layout - grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6
- Full-width charts: Single column on dedicated sections
- Responsive breakpoints: Mobile-first, expand at md (768px) and lg (1024px)

**Page Layouts:**

1. **Login Page:** Centered card (max-w-md) with terminal-style authentication form
2. **Dashboard (Main):** Multi-card grid showing: CPU/Temp gauge, Memory usage, Disk space, Network activity, Quick actions panel, Active processes summary
3. **Process Monitor:** Full-width table with search/filter controls, action buttons per row
4. **Website Status:** Card grid showing each hosted website with status indicators, uptime percentage, response times
5. **Network Monitor:** Split view - Live bandwidth chart (top), Active connections table (bottom)
6. **Terminal:** Full-screen terminal emulator with command history
7. **System Controls:** Large action cards for Shutdown/Reboot/Services with confirmation dialogs

---

## Component Library

**Navigation:**
- Collapsible sidebar with icons and labels
- Active state: Border accent on left edge (border-l-2)
- Icons: Lucide React (Activity, Terminal, Globe, Network, Power, Settings)

**Data Display Cards:**
- Sharp corners (rounded-none or rounded-sm max)
- Border treatment: border border-opacity-20
- Padding: p-4 md:p-6
- Headers with icon + title + timestamp (text-xs opacity-60)
- Large metric display centered or left-aligned
- Micro charts/sparklines where relevant (using Recharts)

**Charts & Graphs:**
- Area charts for time-series data (CPU, memory, network over time)
- Donut/radial charts for percentage metrics (disk usage, memory %)
- Real-time updating line charts with gradient fills
- Grid lines: Subtle, dotted (stroke-dasharray)
- Axes: Monospace font for labels

**Tables:**
- Full-width with sticky header
- Zebra striping (alternate row backgrounds)
- Monospace font for data columns
- Action buttons in rightmost column
- Compact spacing: py-2 px-4 for cells

**Buttons & Controls:**
- Primary actions: Large buttons (px-6 py-3) with sharp corners
- Danger actions (Shutdown/Reboot): Distinct styling with confirmation step
- Icon buttons: Square (w-10 h-10) with centered icon
- Terminal buttons: Monospace labels with brackets [EXECUTE]

**Status Indicators:**
- Dot indicators (w-2 h-2 rounded-full) for service status
- Pulse animation for "running" states
- Badge labels (px-2 py-1 text-xs font-mono uppercase) for states (ONLINE, OFFLINE, WARNING)

**Forms:**
- Terminal-style inputs: Monospace font, sharp borders
- Login form: Username/password with "ACCESS GRANTED" feedback
- Command input: Full-width with history dropdown

**Real-time Elements:**
- Animated counters for updating metrics (number transitions)
- Blinking cursor for terminal
- Pulse effect on live data streams
- Smooth chart updates (avoid jarring jumps)

---

## Cyberpunk Theme Elements

**Visual Motifs:**
- Terminal scanlines: Subtle repeating horizontal lines overlay (opacity-5)
- Grid patterns: Background grid on empty states
- Glitch effect: Only on critical alerts/errors (subtle distortion)
- Neon glow: Text-shadow or box-shadow on accent elements (very subtle)

**Border Treatments:**
- Sharp corners throughout (rounded-none or rounded-sm)
- Corner brackets on important cards (decorative CSS pseudo-elements)
- Diagonal cuts on large headers (clip-path)

**Typography Effects:**
- Uppercase labels for technical sections (tracking-wider)
- Monospace for all numeric data
- Small caps for section headers

**Iconography:**
- Outlined style (not filled) from Lucide React
- Size-6 for sidebar, size-4 for inline, size-8 for page headers
- Consistent stroke width

---

## Accessibility

- High contrast ratios for all text (WCAG AAA on data displays)
- Focus rings on all interactive elements (ring-2 ring-offset-2)
- Keyboard navigation for all controls (Tab, Enter, Escape)
- ARIA labels on icon-only buttons
- Screen reader announcements for real-time data updates
- Clear visual feedback for all actions (loading states, success/error messages)

---

## Animation Guidelines

**Use Sparingly:**
- Page transitions: None (instant for dashboard speed)
- Real-time data: Smooth number counting (react-countup or similar)
- Chart updates: Subtle transitions (300ms ease)
- Terminal: Typewriter effect for responses (fast, skippable)
- Hover states: Quick scale or opacity change (150ms)

**Critical Animations:**
- Loading spinners: Circular with monospace "LOADING..." text
- Success feedback: Quick checkmark or "OK" terminal response
- Error states: Red flash or terminal-style error message

---

## Images

**No Hero Images:** This is a functional dashboard - no marketing imagery needed.

**Technical Graphics:**
- Raspberry Pi logo/icon on login page (small, 64px)
- Optional: Abstract circuit board pattern as page background (very subtle, opacity-5)
- Status icons: Use Lucide React library exclusively

---

This design creates a data-rich, highly functional control panel with authentic cyberpunk aesthetics that prioritizes usability while delivering a visually striking technical interface.