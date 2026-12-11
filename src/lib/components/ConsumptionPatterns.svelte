<script>
	import { SERIES_CONFIG } from '#lib/data/netflix2026.js';

	/** @type {{ daily?: any[], selectedSeries?: string }} */
	let { daily = [], selectedSeries = 'Alle' } = $props();

	let hoveredSeg = $state('');

	// Berechnet die Werte live aus den Tagesdaten (reagiert auch auf Serien-Filter)
	let stats = $derived.by(() => {
		const relevantDays =
			selectedSeries === 'Alle'
				? daily
				: daily
						.map((d) => ({
							...d,
							n: d.c[selectedSeries] || 0
						}))
						.filter((d) => d.n > 0);

		const total = relevantDays.length || 1;
		const snack = relevantDays.filter((d) => d.n <= 2).length;
		const miniBinge = relevantDays.filter((d) => d.n >= 3 && d.n <= 9).length;
		const marathon = relevantDays.filter((d) => d.n >= 10).length;

		// Serien-Monogamie (nur sinnvoll bei 'Alle', sonst Hinweis anzeigen)
		const monogam = daily.filter((d) => d.uniqueShows === 1).length;
		const mixed = daily.filter((d) => d.uniqueShows > 1).length;
		const totalAll = daily.length || 1;

		return {
			count: relevantDays.length,
			snack,
			snackPct: Math.round((snack / total) * 100),
			miniBinge,
			miniBingePct: Math.round((miniBinge / total) * 100),
			marathon,
			marathonPct: Math.round((marathon / total) * 100),
			monogam,
			monogamPct: Math.round((monogam / totalAll) * 1000) / 10,
			mixed,
			mixedPct: Math.round((mixed / totalAll) * 1000) / 10
		};
	});

	let accentColor = $derived.by(() => {
		if (selectedSeries === 'Alle') return '#991b1b';
		const found = SERIES_CONFIG.find((s) => s.name === selectedSeries);
		return found ? found.color : '#991b1b';
	});
</script>

<div class="patterns-wrap">
	<!-- Teil A: Session-Typen -->
	<div class="block">
		<div class="block-head">
			<span class="label">Session-Intensität ({stats.count} aktive Tage)</span>
			{#if hoveredSeg}
				<span class="pill-info">{hoveredSeg}</span>
			{/if}
		</div>

		<div class="stacked-bar" role="img" aria-label="Session-Intensität nach Folgen pro Tag">
			{#if stats.snack > 0}
				<div
					class="seg snack"
					role="presentation"
					style="width: {stats.snackPct}%;"
					onmouseenter={() => (hoveredSeg = `Snack (1–2 Folgen): ${stats.snack} Tage`)}
					onmouseleave={() => (hoveredSeg = '')}
				>
					{#if stats.snackPct >= 14}{stats.snackPct}%{/if}
				</div>
			{/if}

			{#if stats.miniBinge > 0}
				<div
					class="seg mini"
					role="presentation"
					style="width: {stats.miniBingePct}%; background: {accentColor};"
					onmouseenter={() => (hoveredSeg = `Mini-Binge (3–9 Folgen): ${stats.miniBinge} Tage`)}
					onmouseleave={() => (hoveredSeg = '')}
				>
					{#if stats.miniBingePct >= 14}{stats.miniBingePct}%{/if}
				</div>
			{/if}

			{#if stats.marathon > 0}
				<div
					class="seg marathon"
					role="presentation"
					style="width: {stats.marathonPct}%;"
					onmouseenter={() => (hoveredSeg = `Marathon (10+ Folgen): ${stats.marathon} Tage`)}
					onmouseleave={() => (hoveredSeg = '')}
				>
					{#if stats.marathonPct >= 12}{stats.marathonPct}%{/if}
				</div>
			{/if}
		</div>

		<div class="legend-grid">
			<div class="leg-item">
				<span class="swatch snack"></span>
				<div>
					<strong>{stats.snack} Tage</strong>
					<small>Snack (1–2)</small>
				</div>
			</div>
			<div class="leg-item">
				<span class="swatch" style="background: {accentColor};"></span>
				<div>
					<strong>{stats.miniBinge} Tage</strong>
					<small>Mini-Binge (3–9)</small>
				</div>
			</div>
			<div class="leg-item">
				<span class="swatch marathon"></span>
				<div>
					<strong>{stats.marathon} Tage</strong>
					<small>Marathon (10+)</small>
				</div>
			</div>
		</div>
	</div>

	<!-- Teil B: Serien-Monogamie -->
	<div class="block divider">
		<div class="block-head">
			<span class="label">Fokus pro Streaming-Tag</span>
			<span class="ratio-tag">{stats.monogamPct} % Treue</span>
		</div>

		<div class="stacked-bar" role="img" aria-label="Serien-Monogamie vs. Serien-Mix">
			<div
				class="seg mono"
				role="presentation"
				style="width: {stats.monogamPct}%;"
				onmouseenter={() => (hoveredSeg = `Nur 1 Serie am Tag: ${stats.monogam} Tage`)}
				onmouseleave={() => (hoveredSeg = '')}
			>
				{stats.monogam} Tage (1 Serie)
			</div>
			<div
				class="seg mix"
				role="presentation"
				style="width: {stats.mixedPct}%;"
				onmouseenter={() => (hoveredSeg = `Serien-Hopping (2+ Serien): ${stats.mixed} Tage`)}
				onmouseleave={() => (hoveredSeg = '')}
			>
				{stats.mixed} Mix
			</div>
		</div>

		<p class="insight">
			An <strong>{stats.monogam} von 76 Tagen</strong> lief ausschließlich eine einzige Serie – kein Zapping zwischen Formaten.
		</p>
	</div>
</div>

<style>
	.patterns-wrap {
		display: flex;
		flex-direction: column;
		gap: 1.1rem;
		margin-top: 0.75rem;
	}
	.block-head {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 0.5rem;
		margin-bottom: 0.5rem;
		min-height: 1.4rem;
	}
	.label {
		font-size: 0.82rem;
		font-weight: 600;
		color: #44403c;
	}
	.pill-info {
		font-size: 0.75rem;
		background: #f5f5f4;
		padding: 0.2rem 0.55rem;
		border-radius: 6px;
		color: #1c1917;
	}
	.ratio-tag {
		font-size: 0.78rem;
		font-weight: 700;
		color: #e50914;
	}
	.stacked-bar {
		display: flex;
		width: 100%;
		height: 32px;
		border-radius: 9px;
		overflow: hidden;
		gap: 2px;
		background: #f5f5f4;
	}
	.seg {
		display: flex;
		align-items: center;
		justify-content: center;
		color: #fff;
		font-size: 0.76rem;
		font-weight: 600;
		transition: width 0.3s ease, filter 0.2s ease;
		white-space: nowrap;
		padding: 0 6px;
	}
	.seg:hover {
		filter: brightness(1.08);
	}
	.snack {
		background: #a8a29e;
	}
	.marathon {
		background: #f59e0b;
	}
	.mono {
		background: #e50914;
	}
	.mix {
		background: #d6d3d1;
		color: #292524;
	}
	.legend-grid {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 0.5rem;
		margin-top: 0.65rem;
	}
	.leg-item {
		display: flex;
		align-items: center;
		gap: 0.45rem;
	}
	.swatch {
		width: 10px;
		height: 10px;
		border-radius: 3px;
		flex-shrink: 0;
	}
	.leg-item strong {
		display: block;
		font-size: 0.82rem;
		line-height: 1.2;
	}
    .leg-item small {
		font-size: 0.72rem;
		color: #78716c;
	}
	.divider {
		padding-top: 0.95rem;
		border-top: 1px solid #f5f5f4;
	}
	.insight {
		margin: 0.65rem 0 0;
		font-size: 0.8rem;
		color: #78716c;
	}
</style>