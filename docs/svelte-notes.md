# Svelte notes

A learning log for the Svelte 5 and SvelteKit 3 concepts used in this app, in roughly the order to learn them. Each entry points to real code in `web/src`. Comments marked `SVELTE:` in the code explain each concept where it first appears.

**Official resources:** the interactive [Svelte tutorial](https://svelte.dev/tutorial) is the best place to start. After that, use the [Svelte docs](https://svelte.dev/docs/svelte) and the [SvelteKit docs](https://svelte.dev/docs/kit).

---

## Part 1: Svelte (components)

### 1. Components are `.svelte` files
A component has three optional parts: a `<script>`, markup, and a `<style>`. Styles are **scoped**: Svelte rewrites the CSS selectors so they only match that component's elements. To style something inside a child component, use `:global(...)`, as `routes/+page.svelte` does to hide the search box's label.
→ `lib/components/MetricToggle.svelte` is a small, complete example.

### 2. Props: `$props()`
A component's inputs. Destructure them, with defaults for optional ones, and give them a TypeScript type.
```svelte
let { placeholder = 'Type a name', compact = false, onselect }: Props = $props();
```
Event handlers are passed as ordinary function props, like `onselect` here.
→ `lib/components/SearchBox.svelte`

### 3. Reactive state: `$state`
`let query = $state('')` creates a variable that updates the page whenever it changes. Plain `let` variables don't do this. `$state.raw` is for large values that are only ever replaced, never changed in place, so Svelte doesn't track every element inside them.
→ `SearchBox.svelte` (`query`, `open`, `active`, `rows`)

### 4. Derived values: `$derived` and `$derived.by`
A value calculated from other reactive values, and recalculated automatically when they change. Use `$derived.by(() => { ... })` when the calculation needs several statements.
→ `lib/components/LineChart.svelte`, where scales, ticks and paths are all derived from the props and the chart's width.

> **Rule of thumb:** if a value can be *calculated* from other values, use `$derived`. Only use `$state` for values that something *sets*, such as user input.

### 5. Template syntax
- `{expression}` inserts a value.
- `{#if}` … `{:else}` … `{/if}` shows content conditionally.
- `{#each items as item, i (key)}` repeats content for a list. The `(key)` tells Svelte which item is which when the list changes.
- `{@const x = ...}` declares a local constant inside a block (`LineChart.svelte`, `YearList.svelte`).
- `{#if found.trend}` also narrows the type: inside the block, TypeScript knows `found.trend` exists (`routes/name/[name]/+page.svelte`).
- `{#key value}` … `{/key}` rebuilds its contents from scratch when the value changes. The game pages use it so a new game starts with fresh state (`routes/play/decade/+page.svelte`).
- `class:name={condition}` and `style:color={value}` set a class or a style property (`SearchBox.svelte`, `LineChart.svelte`).
- `onclick={handler}` and other event attributes attach handlers; they're plain HTML attribute names.

### 6. Bindings: `bind:`
- `bind:value={query}` keeps a variable and an input in sync, in both directions (`SearchBox.svelte`).
- `bind:group` does the same for a set of radio buttons (`MetricToggle.svelte`).
- `bind:this={dialog}` stores the element itself, to call its own methods. `ShareCard.svelte` uses it for `dialog.showModal()`.
- `bind:clientWidth={width}` gives you an element's measured width, which the chart uses to resize itself (`LineChart.svelte`).
- **Binding to a component prop** requires the child to mark the prop with `$bindable()` (`MetricToggle.svelte`, `NameChart.svelte`).
- **Function bindings:** `bind:metric={() => metric, (m) => updateQuery(...)}` take a getter and a setter. The name page uses one so the chart's metric is read from the URL and written back to it (`routes/name/[name]/+page.svelte`).

### 7. Unique ids: `$props.id()`
Gives each instance of a component its own id, for `<label for>` and ARIA attributes. The header search and the home page search can then both be on screen without their ids clashing.
→ `SearchBox.svelte`, `MetricToggle.svelte`

### 8. Snippets: `{#snippet}` and `{@render}`
Reusable chunks of markup inside one component. They work like functions that return markup.
→ `routes/year/[year]/+page.svelte` defines `movers` and `debuts` once and renders them for each sex.
→ `routes/+layout.svelte`: the current page arrives as the `children` snippet.

A snippet written between a component's tags is passed to it as a prop, and can take arguments. `StoryNames` lays out the cards and calls the page's `caption(row)` snippet for each one, so every story can word its own captions.
→ `routes/discover/+page.svelte`, `lib/components/StoryNames.svelte`, which is also a **generic component** (`<script generics="Row extends StoryRow">`): the snippet's `row` has the exact type of the rows passed in.

### 9. Module scripts
`<script module>` runs once for the whole component, not per instance. It's the place for exported types or shared constants.
→ `LineChart.svelte` exports its `ChartSeries` type this way.

### 10. Big lists: promises, attachments and generics
The "All" list on a year page brings in several ideas at once:
- A `$derived` value can be a promise, and `{#await promise}…{:then value}…{:catch}…{/await}` shows the loading, finished and failed states.
- `{#key value}` throws away its contents and rebuilds them when the value changes.
- `{@attach fn}` runs a function with the element once it's on the page, for things markup can't express.
- `<script generics="T">` gives a component a type parameter, like a generic function.
→ `YearList.svelte` (the first two), `VirtualList.svelte` (the last two)

`VirtualList` also shows how far `$derived` goes: the rows to draw are just a calculation from the scroll position.

### 10b. Side effects: `$effect`
An `$effect` runs after the page updates, and again when a reactive value it read has changed. It's for things outside Svelte, such as timers; if you only want to calculate a value, use `$derived`. The function it returns cleans up before the next run and when the component goes away.

The race chart uses one to run its clock. The effect reads only `playing`, so it starts a `requestAnimationFrame` loop on Play and stops it on Pause. Everything on screen is still `$derived` from one `$state`: the time.
→ `RaceChart.svelte`, which also reads `prefersReducedMotion` from `svelte/motion`

### 10c. Not used yet
These will come up in later milestones:
- Context: `setContext` / `getContext`.
- Transitions and animations: `transition:`, `animate:`.

---

## Part 2: SvelteKit (the app around the components)

### 11. File-based routing
Folders under `src/routes` become URLs. `+page.svelte` is the page, and `[name]` is a URL parameter.
```
routes/+page.svelte              → /
routes/name/[name]/+page.svelte  → /name/Mary
routes/year/[year]/+page.svelte  → /year/1990
```
`+layout.svelte` wraps every page below it, and `+error.svelte` is shown when something fails.

### 12. Loading data: `+page.ts` and `load`
A `load` function runs before its page renders. Whatever it returns becomes the page's `data` prop, typed automatically through `./$types` (`PageLoad`, `PageProps`). Use the `fetch` it provides: it works during prerendering, and SvelteKit can reuse its responses when the page starts up in the browser.
→ `routes/name/[name]/+page.ts`, `routes/year/[year]/+page.ts`

A `load` function can call `redirect(307, url)` to send the visitor somewhere else. The games use it to add a game number to the address (`routes/play/decade/+page.ts`).

A `load` function can also return a promise without awaiting it. The page renders right away, and an `{#await}` block fills in when the data arrives. The name page does this for its spellings (`routes/name/[name]/+page.ts`, `FamilySection.svelte`).

SvelteKit tracks what a `load` function reads. The compare page's `load` reads `url.searchParams.get('n')`, so changing `?n=` re-runs it, while changing only `?m=` (the metric) doesn't.

### 13. Page options: `prerender`, `ssr`
These are exported from `+layout.ts` or `+page.ts`:
- `prerender = true` (set in `routes/+layout.ts`) renders pages to HTML at build time. The 146 year pages are found by following links.
- Name and compare pages set `prerender = false` and `ssr = false`, so they're rendered in the browser from the `200.html` fallback. There are too many possible names to prerender.

A `$derived` can also hold a promise for an `{#await}` block: `LetterStory.svelte` derives one from the chosen letter, so picking another letter loads its file.

A prerendered page can't know the query string at build time, so reading `page.url.searchParams` there is an error. Read it in `onMount`, which only runs in the browser (`LetterStory.svelte`).

### 14. `$app/*` modules
- `$app/state` → `page`, the current URL, route, params and error (`+layout.svelte`, `+error.svelte`).
- `$app/navigation` → `goto()`, to navigate from code. Its options in SvelteKit 3 are `replace` and `reset`; older guides show `replaceState`, `noScroll` and `keepFocus` (`lib/url.ts`).
- `$app/navigation` → `snapshot()`, to save a component's state when leaving a page and restore it on Back (`YearList.svelte`).
- `$app/paths` → `resolve('/name/[name]', { name })` builds links that respect the base path. `asset()` does the same for files in `static/` (`lib/data.ts`).

### 14b. Hooks, environment variables and files
- `src/env.ts` declares the environment variables the build reads, with a check for each. They're imported from `$app/env/public`.
- `src/hooks.server.ts` exports `handle`, which wraps the making of every page. Here it only runs during the build, to add the link-preview tags.
- `+server.ts` makes a file instead of a page (`routes/sitemap.xml/+server.ts`, `routes/robots.txt/+server.ts`).

### 15. Imports: `#lib/...`
SvelteKit 3 uses Node's *subpath imports* (see `"imports"` in `package.json`) instead of the older `$lib` alias. Subpath imports need exact file names, so it's `#lib/data.ts` and not `#lib/data`.

### 16. Configuration
In SvelteKit 3, the configuration lives in `vite.config.ts`, inside the `sveltekit({...})` plugin call. There's no `svelte.config.js`. The adapter, the base path and the compiler options all go there.

### 17. Service workers: `src/service-worker`
A script the browser runs beside the site, which can answer requests from saved copies. SvelteKit builds and registers it automatically. `$app/manifest` lists the files to save and `$app/env` gives the build's `version`. It has its own `tsconfig.json` because it runs without a page: there's no `document` or `window`.
→ `src/service-worker/index.ts`. It only runs in a production build, so to try it use `npm run build && npm run preview`, then pick "Offline" in the browser's network tools.
