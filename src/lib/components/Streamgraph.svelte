<script>
	import { SERIES_CONFIG } from '#lib/data/netflix2026.js';

	/** @type {{ monthly: any[], selectedSeries?: string, onSelectSeries?: (name: string) => void }} */
	let { monthly = [], selectedSeries = 'Alle', onSelectSeries = () => {} } = $props();

	let mode = $state('stream');
	/** @type {number | null} */
	let hoveredMonth = $state(null);

	const width = 960;
	const height = 340;
	const pad = { top: 36, right: 32, bottom: 38, left: 32 };
	const innerW = width - pad.left - pad.right;
	const innerH = height - pad.top - pad.bottom;

	let layers = $derived.by(() => {
		if (!monthly.length) return [];

		const totals = monthly.map((m) => m.total || 1);
		const maxTotal = Math.max(...totals, 1);

		const stacked = SERIES_CONFIG.map((s) => ({
			name: s.name,
			color: s.color,
			points: monthly.map((m, i) => ({
				x: pad.left + (i / (monthly.length - 1)) * innerW,
				val: m[s.name] || 0,
				total: m.total || 0,
				y0: 0,
				y1: 0
			}))
		}));

		for (let i = 0; i < monthly.length; i++) {
			const sum = monthly[i].total;
			let running = mode === 'stream' ? -sum / 2 : 0;

			for (let sIdx = 0; sIdx < stacked.length; sIdx++) {
				const val = stacked[sIdx].points[i].val;
				const y0Val = running;
				const y1Val = running + val;
				running = y1Val;

				if (mode === 'stream') {
					const scale = (innerH * 0.86) / maxTotal;
					const centerY = pad.top + innerH / 2;
					stacked[sIdx].points[i].y0 = centerY + y0Val * scale;
					stacked[sIdx].points[i].y1 = centerY + y1Val * scale;
				} else {
					const pct0 = sum > 0 ? y0Val / sum : 0;
					const pct1 = sum > 0 ? y1Val / sum : 0;
					stacked[sIdx].points[i].y0 = pad.top + innerH - pct0 * innerH;
					stacked[sIdx].points[i].y1 = pad.top + innerH - pct1 * innerH;
				}
			}
		}

		return stacked.map((layer) => {
			const pts = layer.points;
			let topPath = `M ${pts[0].x} ${pts[0].y1}`;
			for (let i = 0; i < pts.length - 1; i++) {
				const cx = (pts[i].x + pts[i + 1].x) / 2;
				topPath += ` C ${cx} ${pts[i].y1}, ${cx} ${pts[i + 1].y1}, ${pts[i + 1].x} ${pts[i + 1].y1}`;
			}
			let bottomPath = ` L ${pts[pts.length - 1].x} ${pts[pts.length - 1].y0}`;
			for (let i = pts.length - 1; i > 0; i--) {
				const cx = (pts[i].x + pts[i - 1].x) / 2;
				bottomPath += ` C ${cx} ${pts[i].y0}, ${cx} ${pts[i - 1].y0}, ${pts[i - 1].x} ${pts[i - 1].y0}`;
			}
			return { ...layer, path: `${topPath} ${bottomPath} Z` };
		});
	});
</script>

<div class="stream-wrap">
	<div class="controls">
		<div class="toggle">
			<button class:active={mode === 'stream'} onclick={() => (mode = 'stream')}>
				Fließender Streamgraph
			</button>
			<button class:active={mode === 'percent'} onclick={() => (mode = 'percent')}>
				100 % Anteils-Fluss
			</button>
		</div>

		{#if hoveredMonth !== null && monthly[hoveredMonth]}
			<div class="hover-info">
				<strong>{monthly[hoveredMonth].label} 2026:</strong>
				{monthly[hoveredMonth].total} Titel
			</div>
		{/if}
	</div>

	<svg viewBox="0 0 {width} {height}" class="chart">
		{#each monthly as m, i}
			{@const x = pad.left + (i / (monthly.length - 1)) * innerW}
			<line x1={x} y1={pad.top - 10} x2={x} y2={height - pad.bottom + 6} class="grid-line" />
			<text {x} y={pad.top - 16} text-anchor="middle" class="top-count">{m.total}</text>
			<text {x} y={height - 10} text-anchor="middle" class="month-label">{m.label}</text>
		{/each}

		{#each layers as layer}
			{@const dimmed = selectedSeries !== 'Alle' && selectedSeries !== layer.name}
			<path
				d={layer.path}
				fill={layer.color}
				opacity={dimmed ? 0.16 : 0.92}
				class="band"
				role="button"
				tabindex="0"
				onclick={() => onSelectSeries(selectedSeries === layer.name ? 'Alle' : layer.name)}
				onkeydown={(e) => e.key === 'Enter' && onSelectSeries(selectedSeries === layer.name ? 'Alle' : layer.name)}
			/>
		{/each}

		{#each monthly as m, i}
			{@const colW = innerW / monthly.length}
			{@const x = pad.left + (i / (monthly.length - 1)) * innerW - colW / 2}
      <rect
				{x}
				y={pad.top}
				width={colW}
				height={innerH}
				fill="transparent"
				onmouseenter={() => (hoveredMonth = i)}
				onmouseleave={() => (hoveredMonth = null)}
			/>
		{/each}
	</svg>
</div>