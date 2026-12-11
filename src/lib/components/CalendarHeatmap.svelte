<script>
	import { SERIES_CONFIG } from '#lib/data/netflix2026.js';

	/**
	 * @type {{ daily: { d: string, n: number, c: Record<string, number>, titles: string[] }[],
	 *          selectedSeries?: string, onSelectSeries?: (name: string) => void }}
	 */
	let { daily, selectedSeries = 'Alle', onSelectSeries = () => {} } = $props();

	const TAGE = ['Mo', '', 'Mi', '', 'Fr', '', ''];
	const MONATE = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];

	const byIso = $derived(new Map(daily.map((d) => [d.d, d])));
	const lastIso = $derived(daily.length ? daily[daily.length - 1].d : '2026-01-01');

	/** @param {Date} t */
	const toIso = (t) =>
		`${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;

	/** Alle Tage von 1.1. bis zum letzten Datenstand, Spalte = Woche, Zeile = Wochentag */
	const zellen = $derived.by(() => {
		const start = new Date(2026, 0, 1);
		const end = new Date(lastIso + 'T00:00:00');
		/** @type {({ iso: string, day: (typeof daily)[number] | undefined, col: number } | null)[]} */
		const out = [];
		for (let i = 0; i < (start.getDay() + 6) % 7; i++) out.push(null);
		for (const t = new Date(start); t <= end; t.setDate(t.getDate() + 1)) {
			const iso = toIso(t);
			out.push({ iso, day: byIso.get(iso), col: Math.floor(out.length / 7) });
		}
		return out;
	});

	const wochen = $derived(Math.ceil(zellen.length / 7));

	/** Folgen eines Tages, bei aktivem Serienfilter nur die der gewählten Serie
	 * @param {{ day?: (typeof daily)[number] } | null} z
	 */
	function zahl(z) {
		if (!z?.day) return 0;
		return selectedSeries === 'Alle' ? z.day.n : z.day.c[selectedSeries] || 0;
	}

	const maxZahl = $derived(Math.max(1, ...zellen.map(zahl)));
	const monatsMarken = $derived(
		MONATE.map((label, m) => {
			const z = zellen.find((c) => c && c.iso.endsWith(`-${String(m + 1).padStart(2, '0')}-01`));
			return z ? { label, col: z.col } : null;
		}).filter((x) => x !== null)
	);

	// Auswahl & Vorschau
	/** @type {(typeof zellen)[number]} */
	let gewaehlt = $state(null);
	/** @type {(typeof zellen)[number]} */
	let vorschau = $state(null);
	const aktiv = $derived(gewaehlt ?? vorschau);

	/** @param {string} t */
	const serieVon = (t) => t.split(':')[0].trim();
	const aktivSerien = $derived.by(() => {
		if (!aktiv?.day) return [];
		/** @type {Map<string, number>} */
		const m = new Map();
		for (const t of aktiv.day.titles) m.set(serieVon(t), (m.get(serieVon(t)) || 0) + 1);
		return [...m].sort((a, b) => b[1] - a[1]);
	});

	// „Jahr abspielen“: ein Abspielkopf wandert Woche für Woche durchs Jahr
	/** @type {number | null} */
	let spielPos = $state(null);
	let raf = 0;
	const laeuft = $derived(spielPos !== null);

	function abspielen() {
		cancelAnimationFrame(raf);
		if (laeuft) {
			spielPos = null;
			return;
		}
		gewaehlt = null;
		const t0 = performance.now();
		const dauer = 7000;
		spielPos = 0;
		/** @param {number} t */
		const tick = (t) => {
			const p = Math.min(1, (t - t0) / dauer);
			if (p >= 1) {
				spielPos = null;
				return;
			}
			const c = Math.min(wochen - 1, Math.floor(p * wochen));
			if (c !== spielPos) spielPos = c;
			raf = requestAnimationFrame(tick);
		};
		raf = requestAnimationFrame(tick);
	}
	$effect(() => () => cancelAnimationFrame(raf));

	const summe = $derived(
		zellen.reduce((s, z) => (z && (spielPos === null || z.col <= spielPos) ? s + zahl(z) : s), 0)
	);

	let sichtbar = $state(false);
	/** @param {HTMLElement} node */
	function beimEintritt(node) {
		const io = new IntersectionObserver(
			(es) => {
				if (es.some((e) => e.isIntersecting)) {
					sichtbar = true;
					io.disconnect();
				}
			},
			{ threshold: 0.25 }
		);
		io.observe(node);
		return { destroy: () => io.disconnect() };
	}

	/** @param {string} iso */
	const datumLang = (iso) =>
		new Date(iso + 'T00:00:00').toLocaleDateString('de-DE', {
			weekday: 'long',
			day: 'numeric',
			month: 'long'
		});
</script>

<div class="kalender">
	<div class="kopf">
		<div>
			<h3>Das Jahr als Kalender</h3>
			<p>Jedes Feld ein Tag. Tippe auf ein leuchtendes Feld oder spiel das Jahr ab.</p>
		</div>
		<div class="zaehler" aria-live="off">
			<strong>{summe}</strong>
			<span>Folgen {laeuft ? 'bisher' : 'gesamt'}</span>
		</div>
	</div>

	<div class="leiste">
		<button type="button" class="play" onclick={abspielen}>
			{laeuft ? '■ Stopp' : '▶ Jahr abspielen'}
		</button>
		<div class="chips">
			<button type="button" class:active={selectedSeries === 'Alle'} onclick={() => onSelectSeries('Alle')}>
				Alle
			</button>
			{#each SERIES_CONFIG as s}
				<button
					type="button"
					class:active={selectedSeries === s.name}
					style="--dot: {s.color}"
					onclick={() => onSelectSeries(s.name)}
				>
					<span class="dot"></span>{s.name}
				</button>
			{/each}
		</div>
	</div>

	<div class="scroll">
		<div class="gitter" style="--wochen: {wochen}">
			<div class="monate">
				{#each monatsMarken as m}
					<span style="grid-column: {m.col + 1}">{m.label}</span>
				{/each}
			</div>
			<div class="tage">
				{#each TAGE as t}<span>{t}</span>{/each}
			</div>
			<div class="raster" class:sichtbar use:beimEintritt>
				{#each zellen as z}
					{#if !z}
						<span class="leer"></span>
					{:else if zahl(z) > 0}
						<button
							type="button"
							class="zelle an"
							class:zukunft={spielPos !== null && z.col > spielPos}
							class:gewaehlt={gewaehlt?.iso === z.iso}
							style="--c: {z.col}; --w: {Math.round(30 + (70 * zahl(z)) / maxZahl)}%"
							aria-label="{datumLang(z.iso)}: {zahl(z)} Folgen"
							onmouseenter={() => (vorschau = z)}
							onfocus={() => (vorschau = z)}
							onclick={() => (gewaehlt = gewaehlt?.iso === z.iso ? null : z)}
						></button>
					{:else}
						<span
							class="zelle aus"
							class:zukunft={spielPos !== null && z.col > spielPos}
							style="--c: {z.col}"
						></span>
					{/if}
				{/each}
			</div>
		</div>
	</div>

	<div class="detail" aria-live="polite">
		{#if aktiv?.day}
			<strong>{datumLang(aktiv.iso)}</strong>
			<span class="anzahl">{aktiv.day.n} Folgen</span>
			<span class="serien">
				{#each aktivSerien.slice(0, 5) as [name, n]}
					<em>{name} ×{n}</em>
				{/each}
				{#if aktivSerien.length > 5}<em>+{aktivSerien.length - 5} weitere</em>{/if}
			</span>
		{:else}
			<span class="leerhinweis">Schwarze Felder: Bildschirm aus. Rote Felder: gestreamt, je heller, desto mehr Folgen.</span>
		{/if}
	</div>
</div>

<style>
	.kalender { text-align: left; }
	.kopf { display: flex; justify-content: space-between; gap: 1rem; align-items: flex-end; flex-wrap: wrap; }
	h3 { margin: 0 0 0.25rem; font-size: 1.5rem; font-weight: 800; }
	.kopf p { margin: 0; color: #a3a3a3; font-size: 0.92rem; }
	.zaehler { text-align: right; min-width: 7rem; }
	.zaehler strong { display: block; font-size: 2.4rem; font-weight: 900; line-height: 1; color: #e50914; font-variant-numeric: tabular-nums; }
	.zaehler span { font-size: 0.78rem; color: #8c8c8c; }

	.leiste { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: center; margin: 1.1rem 0; }
	.chips { display: flex; flex-wrap: wrap; gap: 0.4rem; }
	button { font: inherit; }
	.chips button, .play {
		display: inline-flex; align-items: center; gap: 0.4rem;
		padding: 0.35rem 0.75rem; border-radius: 6px; border: 1px solid #303030;
		background: #1f1f1f; color: #ccc; font-size: 0.78rem; font-weight: 600; cursor: pointer;
		transition: background 0.15s, border-color 0.15s;
	}
	.chips button:hover { border-color: #555; }
	.chips button.active { background: #e50914; border-color: #e50914; color: #fff; }
	.play { background: #fff; color: #0f0f0f; border-color: #fff; font-weight: 700; }
	.play:hover { background: #e5e5e5; }
	.dot { width: 8px; height: 8px; border-radius: 50%; background: var(--dot); }
	button:focus-visible { outline: 2px solid #ffd166; outline-offset: 2px; }

	.scroll { overflow-x: auto; padding-bottom: 0.5rem; }
	.gitter {
		display: grid; grid-template-columns: 1.4rem 1fr; grid-template-rows: auto auto;
		column-gap: 0.4rem; row-gap: 0.3rem; min-width: 640px;
	}
	.monate { grid-column: 2; display: grid; grid-template-columns: repeat(var(--wochen), 1fr); font-size: 0.68rem; color: #8c8c8c; }
	.tage { grid-row: 2; display: grid; grid-template-rows: repeat(7, 1fr); font-size: 0.66rem; color: #737373; }
	.tage span { display: flex; align-items: center; }
	.raster {
		grid-row: 2; grid-column: 2; display: grid; gap: 3px;
		grid-template-rows: repeat(7, 1fr); grid-auto-flow: column;
		grid-template-columns: repeat(var(--wochen), 1fr);
	}
	.zelle { aspect-ratio: 1; border-radius: 3px; border: 0; padding: 0; transition: transform 0.12s ease, opacity 0.25s ease, background 0.25s ease; }
	.zelle.aus { background: #1c1c1c; }
	.zelle.an { background: color-mix(in srgb, #e50914 var(--w), #2a1214); cursor: pointer; }
	.zelle.an:hover, .zelle.gewaehlt { transform: scale(1.7); position: relative; z-index: 2; background: #ff4d55; }
	.zelle.gewaehlt { outline: 2px solid #fff; }
	.zelle.zukunft { opacity: 0.1; }
	.leer { aspect-ratio: 1; }

	.raster:not(.sichtbar) .zelle { opacity: 0; }
	.raster.sichtbar .zelle { animation: pop 0.55s cubic-bezier(0.22, 1, 0.36, 1) backwards; animation-delay: calc(var(--c) * 14ms); }
	@keyframes pop { from { opacity: 0; transform: scale(0.2); } to { opacity: 1; transform: scale(1); } }

	.detail { min-height: 3.2rem; margin-top: 0.9rem; padding: 0.75rem 1rem; background: #141414; border: 1px solid #282828; border-radius: 10px; display: flex; flex-wrap: wrap; gap: 0.4rem 1rem; align-items: baseline; font-size: 0.9rem; }
	.anzahl { color: #e50914; font-weight: 800; }
	.serien { display: flex; flex-wrap: wrap; gap: 0.35rem; }
	.serien em { font-style: normal; font-size: 0.78rem; padding: 0.1rem 0.5rem; border-radius: 999px; background: #262626; color: #d4d4d4; }
	.leerhinweis { color: #8c8c8c; }

	@media (prefers-reduced-motion: reduce) {
		.raster.sichtbar .zelle { animation: none; }
		.raster:not(.sichtbar) .zelle { opacity: 1; }
		.zelle { transition: none; }
	}
</style>