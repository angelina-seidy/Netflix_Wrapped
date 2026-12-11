<script>
	import { SERIES_CONFIG } from '#lib/data/netflix2026.js';

	/** @type {{ entries?: any[], weekdays?: any[], selectedSeries?: string }} */
	let { entries = [], weekdays = [], selectedSeries = 'Alle' } = $props();

	let metric = $state('total'); // 'total' oder 'avg'
	/** @type {number | null} */
	let hoveredDay = $state(null);

	const wdNames = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

	// Reaktive Berechnung: passt sich automatisch dem Serien-Filter an
	let chartData = $derived.by(() => {
		if (selectedSeries === 'Alle' && weekdays.length) {
			return weekdays;
		}

		return wdNames.map((day, idx) => {
			const filtered = entries.filter(
				(e) => e.weekday === idx && (selectedSeries === 'Alle' || e.category === selectedSeries)
			);
			const activeDays = new Set(filtered.map((e) => e.iso)).size;
			return {
				day,
				total: filtered.length,
				activeDays,
				avgPerActiveDay: activeDays > 0 ? Number((filtered.length / activeDays).toFixed(1)) : 0
			};
		});
	});

	let maxVal = $derived.by(() => {
		const vals = chartData.map((d) => (metric === 'total' ? d.total : d.avgPerActiveDay));
		return Math.max(...vals, 1);
	});

	let maxIndex = $derived.by(() => {
		let bestIdx = 0;
		let bestVal = -1;
		chartData.forEach((d, i) => {
			const v = metric === 'total' ? d.total : d.avgPerActiveDay;
			if (v > bestVal) {
				bestVal = v;
				bestIdx = i;
			}
		});
		return bestIdx;
	});

	let minIndex = $derived.by(() => {
		let lowIdx = 0;
		let lowVal = Infinity;
		chartData.forEach((d, i) => {
			const v = metric === 'total' ? d.total : d.avgPerActiveDay;
			if (v < lowVal) {
				lowVal = v;
				lowIdx = i;
			}
		});
		return lowIdx;
	});

	let accentColor = $derived.by(() => {
		if (selectedSeries === 'Alle') return '#e50914';
		const found = SERIES_CONFIG.find((s) => s.name === selectedSeries);
		return found ? found.color : '#e50914';
	});
</script>

<div class="wd-wrap">
	<div class="wd-top">
		<div class="toggle">
			<button class:active={metric === 'total'} onclick={() => (metric = 'total')}>
				Gesamtfolgen
			</button>
			<button class:active={metric === 'avg'} onclick={() => (metric = 'avg')}>
				Ø pro aktivem Tag
			</button>
		</div>

		{#if hoveredDay !== null && chartData[hoveredDay]}
			{@const item = chartData[hoveredDay]}
			<span class="badge">
				<strong>{item.day}:</strong> {item.total} Titel an {item.activeDays} Tagen (Ø {item.avgPerActiveDay})
			</span>
		{/if}
	</div>

	<div class="bars-area" role="img" aria-label="Wochentags-Verteilung">
		{#each chartData as item, i}
			{@const val = metric === 'total' ? item.total : item.avgPerActiveDay}
			{@const heightPct = Math.round((val / maxVal) * 100)}
			{@const isMax = i === maxIndex && val > 0}
			{@const isMin = i === minIndex && selectedSeries === 'Alle'}

			<div
				class="bar-col"
				role="presentation"
				onmouseenter={() => (hoveredDay = i)}
				onmouseleave={() => (hoveredDay = null)}
			>
				<span class="val-label" class:highlight={isMax}>{val}</span>
				<div class="bar-track">
					<div
						class="bar-fill"
						class:is-max={isMax}
						class:is-min={isMin}
						style="height: {heightPct}%; --accent: {accentColor};"
					></div>
				</div>
				<span class="day-label">{item.day}</span>
			</div>
		{/each}
	</div>

	<div class="wd-footer">
		{#if selectedSeries === 'Alle'}
			{#if metric === 'total'}
				Wochenend-Kontrast: <strong>Fr (75) &amp; So (67)</strong> vs. ruhiger <strong>Sa (36)</strong>
			{:else}
				Binge-Dichte: Wenn montags geschaut wird, dann im Schnitt <strong>7,9 Folgen</strong> am Stück
			{/if}
		{:else}
			Filter aktiv: <strong>{selectedSeries}</strong> ({chartData.reduce((s, d) => s + d.total, 0)} Titel)
		{/if}
	</div>
</div>

<style>
	.wd-top {
		display: flex;
		justify-content: space-between;
		align-items: center;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin: 0.6rem 0 1.25rem;
	}
	.toggle {
		display: inline-flex;
		background: #f5f5f4;
		padding: 3px;
		border-radius: 10px;
	}
	.toggle button {
		border: none;
		background: transparent;
		padding: 0.35rem 0.75rem;
		border-radius: 8px;
		font-size: 0.8rem;
		cursor: pointer;
		color: #57534e;
	}
	.toggle button.active {
		background: #1c1917;
		color: #fff;
	}
	.badge {
		font-size: 0.78rem;
		background: #f5f5f4;
		padding: 0.3rem 0.65rem;
		border-radius: 8px;
		color: #44403c;
	}
	.bars-area {
		display: grid;
		grid-template-columns: repeat(7, 1fr);
		gap: 0.65rem;
		height: 195px;
		align-items: end;
		padding: 0 0.25rem;
	}
	.bar-col {
		display: flex;
		flex-direction: column;
		align-items: center;
		height: 100%;
		justify-content: flex-end;
		cursor: default;
	}
	.val-label {
		font-size: 0.8rem;
		font-weight: 600;
		color: #57534e;
		margin-bottom: 0.35rem;
	}
	.val-label.highlight {
		color: #e50914;
	}
	.bar-track {
		width: 100%;
		max-width: 44px;
		height: 140px;
		display: flex;
		align-items: flex-end;
	}
	.bar-fill {
		width: 100%;
		background: #57534e;
		border-radius: 8px 8px 4px 4px;
		transition: height 0.3s ease, background-color 0.25s ease;
		min-height: 4px;
	}
	.bar-fill.is-max {
		background: var(--accent);
	}
	.bar-fill.is-min {
		background: #d6d3d1;
	}
	.bar-col:hover .bar-fill {
		filter: brightness(1.1);
	}
	.day-label {
		margin-top: 0.5rem;
		font-size: 0.85rem;
		font-weight: 600;
		color: #292524;
	}
	.wd-footer {
		margin-top: 1rem;
		padding-top: 0.75rem;
		border-top: 1px solid #f5f5f4;
		font-size: 0.8rem;
		color: #78716c;
	}
</style>