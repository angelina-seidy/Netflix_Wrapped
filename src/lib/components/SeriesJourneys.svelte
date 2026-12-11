<script>
	import { fly, scale } from 'svelte/transition';

	let { journeys = [], entries = [], selectedSeries = 'Alle' } = $props();
	/** @type {any} */
	let aktiveSerie = $state(null);

	let gefiltert = $derived(
		journeys.filter((j) => selectedSeries === 'Alle' || j.name === selectedSeries)
	);

	// Links: Alle komplett bis zum Finale geschauten Serien (ohne "Rewatch"-Sonderlabel)
	let durchgezogen = $derived(
		gefiltert.filter((j) => j.isFinished || j.badgeType === 'finished')
	);

	// Rechts: Nach <= 3 Folgen abgebrochen
	let abgebrochen = $derived(
		gefiltert.filter((j) => j.badgeType === 'dropped')
	);

	let gesamt = $derived(durchgezogen.length + abgebrochen.length);
	let quoteDurchgezogen = $derived(
		gesamt > 0 ? Math.round((durchgezogen.length / gesamt) * 100) : 0
	);

	// Berechnet live aus entries2026 genaue Deep-Dive-Stats für die angeklickte Serie
	let serienSteckbrief = $derived.by(() => {
		if (!aktiveSerie) return null;
		const zielName = aktiveSerie.name.trim().toLowerCase();

		const serieEntries = entries.filter((/** @type {any} */ e) => {
			const kandidat = (e.series || e.show || e.name || e.title || '').toString().trim().toLowerCase();
			return kandidat === zielName || kandidat.startsWith(zielName + ':');
		});

		/** @type {Record<string, number>} */
		const proTag = {};
		for (const e of serieEntries) {
			const tag = e.date || e.datum || e.day || 'Unbekannt';
			proTag[tag] = (proTag[tag] || 0) + 1;
		}

		const tageListe = Object.entries(proTag).sort((a, b) => b[1] - a[1]);
		const aktiveTage = tageListe.length;
		const besterTag = tageListe[0] || ['–', 0];
		const folgensumme = serieEntries.length > 0 ? serieEntries.length : aktiveSerie.count;
		const schnittProTag =
			aktiveTage > 0 ? (Math.round((folgensumme / aktiveTage) * 10) / 10).toFixed(1) : '–';

		return {
			...aktiveSerie,
			aktiveTage,
			besterTagDatum: besterTag[0],
			besterTagFolgen: besterTag[1],
			schnittProTag
		};
	});
</script>

<div class="verdict-wrapper">
	{#if gesamt === 0}
		<p class="empty">
			Für diese Serie liegt weder ein komplettes Serienfinale noch ein früher Abbruch in 2026 vor.
		</p>
	{:else}
		<!-- 1. VISUELLER VERHÄLTNIS-BALKEN OBEN -->
		<div class="ratio-card">
			<div class="ratio-labels">
				<span class="lbl-win">
					<strong>{durchgezogen.length}</strong> bis zum Finale geschaut ({quoteDurchgezogen} %)
				</span>
				<span class="lbl-drop">
					<strong>{abgebrochen.length}</strong> nach ≤ 3 Folgen abgebrochen ({100 - quoteDurchgezogen} %)
				</span>
			</div>

			<div class="ratio-bar">
				<div class="bar-win" style="width: {quoteDurchgezogen}%"></div>
				<div class="bar-drop" style="width: {100 - quoteDurchgezogen}%"></div>
			</div>
		</div>

		<!-- 2. ZWEI-SPALTEN-GEGENÜBERSTELLUNG -->
		<div class="verdict-columns">
			<!-- LINKE SPALTE: BIS ZUM FINALE -->
			<div class="col-box win-col">
				<div class="col-head">
					<span class="col-tag win">✓ BIS ZUM FINALE</span>
					<span class="col-count">{durchgezogen.length} Serien</span>
				</div>

				<div class="cards-stack">
					{#each durchgezogen as item}
						<button
							type="button"
							class="verdict-card win"
							class:selected={aktiveSerie?.name === item.name}
							onclick={() => (aktiveSerie = aktiveSerie?.name === item.name ? null : item)}
						>
							<div class="vc-top">
								<span class="vc-title">{item.name}</span>
								<span class="vc-pill win">Bis Staffel {item.maxS}</span>
							</div>

							<div class="vc-bar">
								<div class="vc-fill win" style="width: 100%"></div>
							</div>

							<div class="vc-sub">
								<span>{item.count} Folgen in 2026 ({item.totalAllTime} gesamt)</span>
								<span class="inspect-hint">Steckbrief →</span>
							</div>
						</button>
					{/each}
				</div>
			</div>

			<!-- RECHTE SPALTE: FRÜH ABGEBROCHEN -->
			<div class="col-box drop-col">
				<div class="col-head">
					<span class="col-tag drop">✕ FRÜH ABGEBROCHEN</span>
					<span class="col-count">{abgebrochen.length} Serien</span>
				</div>

				{#if abgebrochen.length === 0}
					<p class="empty-col">Keine frühen Abbrüche in dieser Auswahl.</p>
				{:else}
					<div class="cards-stack">
						{#each abgebrochen as item}
							<button
								type="button"
								class="verdict-card drop"
								class:selected={aktiveSerie?.name === item.name}
								onclick={() => (aktiveSerie = aktiveSerie?.name === item.name ? null : item)}
							>
								<div class="vc-top">
									<span class="vc-title">{item.name}</span>
									<span class="vc-pill drop">
										Stopp nach {item.totalAllTime} {item.totalAllTime === 1 ? 'Folge' : 'Folgen'}
									</span>
								</div>

								<div class="vc-bar">
									<div class="vc-fill drop" style="width: {Math.min(24, item.totalAllTime * 7)}%"></div>
								</div>

								<div class="vc-sub">
									<span>{item.count} {item.count === 1 ? 'Folge' : 'Folgen'} in 2026</span>
									<span class="inspect-hint">Steckbrief →</span>
								</div>
							</button>
						{/each}
					</div>
				{/if}
			</div>
		</div>

		<!-- 3. INTERAKTIVER SERIEN-STECKBRIEF BEIM ANKLICKEN -->
		{#if serienSteckbrief}
			<div class="dossier-panel" in:fly={{ y: 12, duration: 280 }}>
				<div class="dossier-head">
					<div>
						<span class="dossier-kicker">SERIEN-STECKBRIEF · DETAILANALYSE</span>
						<h4>{serienSteckbrief.name}</h4>
					</div>
					<button type="button" class="close-btn" onclick={() => (aktiveSerie = null)}>
						✕ Schließen
					</button>
				</div>

				<div class="dossier-stats">
					<div class="d-stat">
						<strong>{serienSteckbrief.count}</strong>
						<span>Folgen 2026 ({serienSteckbrief.totalAllTime} gesamt)</span>
					</div>
					<div class="d-stat">
						<strong>{serienSteckbrief.aktiveTage} {serienSteckbrief.aktiveTage === 1 ? 'Tag' : 'Tage'}</strong>
						<span>Aktive Streaming-Tage</span>
					</div>
					<div class="d-stat">
						<strong>Ø {serienSteckbrief.schnittProTag}</strong>
						<span>Folgen pro Session</span>
					</div>
					<div class="d-stat">
						<strong>{serienSteckbrief.besterTagFolgen} Folgen</strong>
						<span>Rekord ({serienSteckbrief.besterTagDatum})</span>
					</div>
				</div>

				<div class="dossier-footer">
					<div class="season-chips">
						<span class="chip-label">Geschaute Staffeln:</span>
						{#each serienSteckbrief.allSeasons as s}
							<span class="s-chip" class:in2026={serienSteckbrief.s2026.includes(s)}>
								Staffel {s}
							</span>
						{/each}
					</div>
					<span class="date-span">
						Zeitraum 2026: {serienSteckbrief.firstDate} – {serienSteckbrief.lastDate}
					</span>
				</div>
			</div>
		{:else}
			<p class="click-prompt">
				Klicke auf eine beliebige Serien-Karte oben, um ihren detaillierten Binge-Steckbrief zu öffnen.
			</p>
		{/if}
	{/if}
</div>

<style>
	.verdict-wrapper {
		display: flex;
		flex-direction: column;
		gap: 1.35rem;
	}

	.ratio-card {
		background: #141414;
		border: 1px solid #282828;
		border-radius: 12px;
		padding: 1rem 1.25rem;
	}

	.ratio-labels {
		display: flex;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 0.5rem;
		font-size: 0.84rem;
		margin-bottom: 0.6rem;
	}

	.lbl-win { color: #34d399; }
	.lbl-drop { color: #f87171; }

	.ratio-bar {
		height: 10px;
		border-radius: 999px;
		background: #262626;
		overflow: hidden;
		display: flex;
		gap: 3px;
	}

	.bar-win { background: #10b981; height: 100%; transition: width 0.5s ease; }
	.bar-drop { background: #e50914; height: 100%; transition: width 0.5s ease; }

	.verdict-columns {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 1.25rem;
		align-items: start;
	}

	.col-box {
		background: #141414;
		border: 1px solid #262626;
		border-radius: 12px;
		padding: 1.1rem;
	}

	.col-head {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 0.9rem;
		padding-bottom: 0.6rem;
		border-bottom: 1px solid #242424;
	}

	.col-tag {
		font-size: 0.7rem;
		font-weight: 800;
		letter-spacing: 0.14em;
	}

	.col-tag.win { color: #10b981; }
	.col-tag.drop { color: #e50914; }
	.col-count { font-size: 0.78rem; color: #8c8c8c; font-weight: 600; }

	.cards-stack {
		display: flex;
		flex-direction: column;
		gap: 0.65rem;
	}

	.verdict-card {
		width: 100%;
		text-align: left;
		background: #1c1c1c;
		border: 1px solid #2b2b2b;
		border-radius: 10px;
		padding: 0.85rem 1rem;
		cursor: pointer;
		transition: transform 0.18s ease, border-color 0.18s ease, background 0.18s ease;
	}

	.verdict-card:hover {
		transform: translateY(-2px);
		background: #242424;
	}

	.verdict-card.win.selected {
		border-color: #10b981;
		background: rgba(16, 185, 129, 0.08);
	}

	.verdict-card.drop.selected {
		border-color: #e50914;
		background: rgba(229, 9, 20, 0.1);
	}

	.vc-top {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 0.5rem;
		margin-bottom: 0.55rem;
	}

	.vc-title { font-size: 0.94rem; font-weight: 700; color: #ffffff; }

	.vc-pill {
		font-size: 0.7rem;
		font-weight: 700;
		padding: 0.2rem 0.55rem;
		border-radius: 999px;
		white-space: nowrap;
	}

	.vc-pill.win { background: rgba(16, 185, 129, 0.16); color: #34d399; }
	.vc-pill.drop { background: rgba(229, 9, 20, 0.18); color: #f87171; }

	.vc-bar {
		height: 5px;
		background: #2b2b2b;
		border-radius: 999px;
		overflow: hidden;
		margin-bottom: 0.5rem;
	}

	.vc-fill.win { height: 100%; background: #10b981; }
	.vc-fill.drop { height: 100%; background: #e50914; }

	.vc-sub {
		display: flex;
		justify-content: space-between;
		font-size: 0.74rem;
		color: #8c8c8c;
	}

	.inspect-hint {
		color: #d4d4d4;
		font-weight: 600;
	}

	/* Serien-Steckbrief Panel */
	.dossier-panel {
		background: #191919;
		border: 1px solid #383838;
		border-left: 4px solid #e50914;
		border-radius: 12px;
		padding: 1.35rem 1.5rem;
		box-shadow: 0 14px 35px rgba(0, 0, 0, 0.55);
	}

	.dossier-head {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 1rem;
		margin-bottom: 1.1rem;
	}

	.dossier-kicker {
		display: block;
		font-size: 0.68rem;
		font-weight: 800;
		letter-spacing: 0.14em;
		color: #e50914;
		margin-bottom: 0.2rem;
	}

	.dossier-head h4 {
		margin: 0;
		font-size: 1.35rem;
		font-weight: 800;
		color: #ffffff;
	}

	.close-btn {
		background: #262626;
		border: 1px solid #3a3a3a;
		color: #d4d4d4;
		border-radius: 6px;
		padding: 0.35rem 0.7rem;
		font-size: 0.75rem;
		font-weight: 700;
		cursor: pointer;
	}

	.close-btn:hover {
		background: #e50914;
		border-color: #e50914;
		color: #ffffff;
	}

	.dossier-stats {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
		gap: 0.85rem;
		margin-bottom: 1.1rem;
	}

	.d-stat {
		background: #121212;
		border: 1px solid #262626;
		border-radius: 8px;
		padding: 0.75rem 0.9rem;
	}

	.d-stat strong {
		display: block;
		font-size: 1.2rem;
		font-weight: 800;
		color: #ffffff;
		margin-bottom: 0.15rem;
	}

	.d-stat span {
		font-size: 0.75rem;
		color: #999999;
	}

	.dossier-footer {
		display: flex;
		justify-content: space-between;
		align-items: center;
		flex-wrap: wrap;
		gap: 0.75rem;
		padding-top: 0.85rem;
		border-top: 1px solid #282828;
		font-size: 0.78rem;
		color: #a3a3a3;
	}

	.season-chips {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 0.35rem;
	}

	.s-chip {
		padding: 0.18rem 0.55rem;
		border-radius: 5px;
		background: #262626;
		color: #a3a3a3;
		font-size: 0.72rem;
		font-weight: 700;
	}

	.s-chip.in2026 {
		background: rgba(229, 9, 20, 0.2);
		color: #ffffff;
		border: 1px solid rgba(229, 9, 20, 0.5);
	}

	.click-prompt,
	.empty,
	.empty-col {
		font-size: 0.82rem;
		color: #8c8c8c;
		margin: 0;
		text-align: center;
	}

	@media (max-width: 768px) {
		.verdict-columns { grid-template-columns: 1fr; }
	}
</style>