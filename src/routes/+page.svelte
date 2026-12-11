<script>
	import { onMount } from 'svelte';
	import { tweened } from 'svelte/motion';
	import { cubicOut } from 'svelte/easing';
	import { fly } from 'svelte/transition';
	import { parseNetflix2026, SERIES_CONFIG } from '#lib/data/netflix2026.js';
	import Streamgraph from '#lib/components/Streamgraph.svelte';
	import WeekdayChart from '#lib/components/Weekday.svelte';
	import ConsumptionPatterns from '#lib/components/ConsumptionPatterns.svelte';
	import SeriesJourneys from '#lib/components/SeriesJourneys.svelte';
	import CalendarHeatmap from '#lib/components/CalendarHeatmap.svelte';

	/** @type {ReturnType<typeof parseNetflix2026> | null} */
	let daten = $state(null);
	let ausgewaehlteSerie = $state('Alle');
	let aktiveSzene = $state(0);
	let aktuellesKapitel = $state('INTRO');
	let scrollFortschritt = $state(0);
	let scrollY = $state(0);

	// Interaktive Maus-Position für Cinema-Spotlight
	let mausX = $state(50);
	let mausY = $state(35);

	// Interaktiver Grafik-Zoom für Episode 01
	let zoomFaktor = $state(1);
	let zoomFokus = $state('jahr');

	// Animierte Counter für das Intro
	const animTitel = tweened(0, { duration: 1200, easing: cubicOut });
	const animSerienProzent = tweened(0, { duration: 1300, easing: cubicOut });
	const animTage = tweened(0, { duration: 1100, easing: cubicOut });
	const animRekord = tweened(0, { duration: 1400, easing: cubicOut });
	let kpisGestartet = false;

	const titelZahl = $derived(daten ? daten.stats.totalTitles : '…');
	const tageZahl = $derived(daten ? daten.stats.activeDays : '…');

	/** @param {string} iso */
	const fmtKurz = (iso) =>
		new Date(iso + 'T00:00:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric' });
	/** @param {string} iso */
	const fmtLang = (iso) =>
		new Date(iso + 'T00:00:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });

	const episodenNav = [
		{ id: 'intro', label: 'INTRO' },
		{ id: 'ep1', label: 'EP 01' },
		{ id: 'ep2', label: 'EP 02' },
		{ id: 'ep3', label: 'EP 03' },
		{ id: 'ep4', label: 'EP 04' },
		{ id: 'ep5', label: 'EP 05' },
		{ id: 'finale', label: 'FINALE' }
	];

	/** @param {string} n */
	const cfg = (n) => (SERIES_CONFIG.some((c) => c.name === n) ? n : 'Alle');

	/** Story-Szenen: Zahlen und Serien kommen aus den Daten, nur die Dramaturgie ist von Hand
	 * @param {NonNullable<typeof daten>} d
	 */
	function baueSzenen(d) {
		const s = d.story;
		const herbst = s.autumn.tops.map((t) => `${t.name} (${t.n} Folgen)`).join(' und ');
		return [
			{
				tag: 'AKT I · JANUAR & FEBRUAR',
				titel: 'Der sichere Hafen im Winter',
				text: `${s.winter.jan} Titel im Januar, ${s.winter.feb} im Februar. Das Jahr startet ohne Experimente: ${s.winter.top} läuft als vertrauter Comfort-Rewatch – Abend für Abend in dichten Blöcken.`,
				serie: cfg(s.winter.top),
				zoom: 1.35,
				fokus: 'fruehjahr'
			},
			{
				tag: `AKT II · ${s.peak.label.toUpperCase()} 2026`,
				titel: `Kontrollverlust im ${s.peak.label}`,
				text: `Nach einem ruhigen Frühjahr explodiert die Kurve: ${s.peak.total} geschaute Titel in nur ${s.peak.days} Tagen. ${s.peak.top} ${s.peak.topShare === 100 ? 'übernimmt komplett' : 'dominiert'} – es ist die intensivste Phase des gesamten Jahres.`,
				serie: cfg(s.peak.top),
				zoom: 1.5,
				fokus: 'mai'
			},
			{
				tag: 'AKT III · JUNI BIS SEPTEMBER',
				titel: 'Vier Monate Funkstille',
				text: `Und dann – Stille. Von Juni bis September stürzt die Linie auf fast null ab. Gerade einmal ${s.quiet.total} Titel in vier Monaten. Netflix wird praktisch nicht geöffnet.`,
				serie: 'Alle',
				zoom: 1.4,
				fokus: 'sommer'
			},
			{
				tag: 'AKT IV · OKTOBER & NOVEMBER',
				titel: 'Die Rückkehr aufs Sofa',
				text: `Sobald es draußen dunkel wird, kehrt das Ritual zurück: ${herbst} ziehen die Kurve wieder steil nach oben.`,
				serie: cfg(s.autumn.tops[0]?.name ?? ''),
				zoom: 1.45,
				fokus: 'herbst'
			},
			{
				tag: 'AKT V · DEIN BLICK',
				titel: 'Jede Serie eine eigene Ära',
				text: 'Im Gesamtjahr wird das Muster sichtbar: Keine Serie läuft dauerhaft nebenher – jede hat ihr eigenes, scharf abgegrenztes Zeitfenster.',
				serie: 'Alle',
				zoom: 1,
				fokus: 'jahr'
			}
		];
	}

	const storySzenen = $derived(daten ? baueSzenen(daten) : []);

	/** @type {Record<string, string>} */
	const fokusVersatz = {
		jahr: '0%',
		fruehjahr: '0%',
		mai: '-24%',
		sommer: '-45%',
		herbst: '-65%'
	};

	onMount(() => {
		(async () => {
			const antwort = await fetch('/NetflixViewingHistory.csv');
			const text = await antwort.text();
			daten = parseNetflix2026(text);
		})();

		const updateScroll = () => {
			scrollY = window.scrollY;
			const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
			scrollFortschritt = maxScroll > 0 ? Math.min(100, (window.scrollY / maxScroll) * 100) : 0;
		};

		const updateMouse = (/** @type {MouseEvent} */ e) => {
			mausX = (e.clientX / window.innerWidth) * 100;
			mausY = (e.clientY / window.innerHeight) * 100;
		};

		window.addEventListener('scroll', updateScroll, { passive: true });
		window.addEventListener('mousemove', updateMouse, { passive: true });
		return () => {
			window.removeEventListener('scroll', updateScroll);
			window.removeEventListener('mousemove', updateMouse);
		};
	});

	/** 3D-Neigung zur Maus für Karten (aus bei „weniger Bewegung“)
	 * @param {HTMLElement} node
	 */
	function tilt(node) {
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const move = (/** @type {MouseEvent} */ e) => {
			const r = node.getBoundingClientRect();
			const x = (e.clientX - r.left) / r.width - 0.5;
			const y = (e.clientY - r.top) / r.height - 0.5;
			node.style.transition = 'transform 0.1s ease-out, border-color 0.28s, box-shadow 0.28s';
			node.style.transform = `perspective(700px) rotateX(${-y * 12}deg) rotateY(${x * 14}deg) translateY(-6px) scale(1.04)`;
		};
		const leave = () => {
			node.style.transition = '';
			node.style.transform = '';
		};
		node.addEventListener('mousemove', move);
		node.addEventListener('mouseleave', leave);
		return {
			destroy() {
				node.removeEventListener('mousemove', move);
				node.removeEventListener('mouseleave', leave);
			}
		};
	}

	/** @param {string} id */
	function springeZu(id) {
		document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
	}

	/**
	 * @param {HTMLElement} node
	 * @param {string} kapitelName
	 */
	function trackChapter(node, kapitelName) {
		const observer = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) {
					if (entry.isIntersecting) {
						aktuellesKapitel = kapitelName;
					}
				}
			},
			{ rootMargin: '-35% 0px -35% 0px' }
		);
		observer.observe(node);
		return {
			destroy() {
				observer.disconnect();
			}
		};
	}

	/**
	 * @param {HTMLElement} node
	 * @param {{ index: number, serie: string, zoom: number, fokus: string }} params
	 */
	function trackScene(node, params) {
		const observer = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) {
					if (entry.isIntersecting) {
						aktiveSzene = params.index;
						ausgewaehlteSerie = params.serie;
						zoomFaktor = params.zoom;
						zoomFokus = params.fokus;
					}
				}
			},
			{ rootMargin: '-40% 0px -40% 0px', threshold: 0.1 }
		);
		observer.observe(node);
		return {
			destroy() {
				observer.disconnect();
			}
		};
	}

	/**
	 * @param {HTMLElement} node
	 * @param {boolean} [triggerKpis]
	 */
	function revealOnScroll(node, triggerKpis = false) {
		const observer = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) {
					if (entry.isIntersecting) {
						node.classList.add('is-visible');
						if (triggerKpis && daten && !kpisGestartet) {
							kpisGestartet = true;
							animTitel.set(daten.stats.totalTitles);
							animSerienProzent.set(
								Math.round((daten.stats.seriesCount / daten.stats.totalTitles) * 1000) / 10
							);
							animTage.set(daten.stats.activeDays);
							animRekord.set(daten.stats.recordDay.n);
						}
					}
				}
			},
			{ threshold: 0.18 }
		);
		observer.observe(node);
		return {
			destroy() {
				observer.disconnect();
			}
		};
	}
</script>

<div class="series-experience">
	<!-- BEWEGTER NETFLIX-HINTERGRUND + MAUS-SPOTLIGHT -->
	<div class="ambient-bg" aria-hidden="true" style="--mx: {mausX}%; --my: {mausY}%;">
		<div class="cursor-spotlight"></div>
		<div class="glow-orb orb-1"></div>
		<div class="glow-orb orb-2"></div>
		<div class="netflix-ribbons">
			<span></span><span></span><span></span><span></span><span></span>
		</div>
	</div>

	<!-- ROTER NETFLIX-WIEDERGABEBALKEN OBEN -->
	<div class="progress-track">
		<div class="progress-fill" style="width: {scrollFortschritt}%"></div>
	</div>

	<!-- TOP-LEISTE MIT EPISODEN-NAVIGATION -->
	<header class="top-bar">
		<div class="brand">
			<span class="n-mark">N</span>
			<span>WRAPPED · STAFFEL 2026</span>
		</div>

		<nav class="ep-nav" aria-label="Episoden">
			{#each episodenNav as ep}
				<button
					type="button"
					class:active={aktuellesKapitel === ep.label}
					onclick={() => springeZu(ep.id)}
				>
					{ep.label}
				</button>
			{/each}
		</nav>
	</header>

	<!-- COLD OPEN / SERIEN-INTRO -->
	<section id="intro" class="full-stage hero-stage" use:trackChapter={'INTRO'}>
		<div
			class="stage-inner hero-zoom"
			style="transform: scale({1 + Math.min(scrollY, 600) * 0.00035}); opacity: {Math.max(0.15, 1 - scrollY / 650)};"
			in:fly={{ y: 24, duration: 800 }}
		>
			<div class="n-series-tag">
				<span class="n-pill">N</span> EINE DATEN-DOKU IN 5 EPISODEN
			</div>
			<h1>
				<span class="wort" style="--i: 0">{titelZahl}</span>
				<span class="wort" style="--i: 1">Titel.</span><br />
				<span class="wort" style="--i: 2">{tageZahl}</span>
				<span class="wort" style="--i: 3">Ausnahmezustände.</span>
			</h1>
			<p class="hero-premise">
				Auf dem Papier klingt ein Jahr mit {titelZahl} geschauten Folgen nach Dauer-Berieselung.
				Doch die Chronik meiner Daten erzählt eine ganz andere Geschichte: die von monatelanger Funkstille
				und plötzlichen Binge-Räuschen.
			</p>
			<div class="scroll-cue">
				<span>INTRO ÜBERSPRINGEN ODER SCROLLEN</span>
				<div class="scroll-line"></div>
			</div>
		</div>
	</section>

	{#if !daten}
		<section class="full-stage"><p class="loading">Lade Staffel 2026…</p></section>
	{:else}
		<!-- INTRO TEIL 2: DIE AUSGANGSLAGE -->
		<section class="full-stage prolog-stage" use:trackChapter={'INTRO'}>
			<div class="stage-inner wide reveal-block" use:revealOnScroll={true}>
				<span class="ep-kicker">DIE AUSGANGSLAGE · 2026</span>
				<h2>An {daten.story.blackDays} Tagen blieb der Bildschirm komplett schwarz</h2>
				<p class="intro-sub">
					Fast alles, was 2026 geschaut wurde, konzentriert sich auf nur {daten.story.activePct} % der Tage –
					und fast ausschließlich auf Serien statt Filme.
				</p>

				<div class="kpi-row">
					<div use:tilt class="kpi-item">
						<strong>{Math.round($animTitel)}</strong>
						<span>Geschaute Titel 2026</span>
					</div>
					<div use:tilt class="kpi-item">
						<strong>{$animSerienProzent.toFixed(1)} %</strong>
						<span>Serienanteil (nur {daten.stats.movieCount} Filme)</span>
					</div>
					<div use:tilt class="kpi-item">
						<strong>{Math.round($animTage)}</strong>
						<span>Aktive Streaming-Tage</span>
					</div>
					<div use:tilt class="kpi-item accent">
						<strong>{Math.round($animRekord)} Folgen</strong>
						<span>Binge-Rekord ({fmtKurz(daten.stats.recordDay.d)})</span>
					</div>
				</div>

				<div class="viz-panel kalender-panel">
					<CalendarHeatmap
						daily={daten.daily}
						selectedSeries={ausgewaehlteSerie}
						onSelectSeries={(name) => (ausgewaehlteSerie = name)}
					/>
				</div>
			</div>
		</section>

		<!-- EPISODE 01: TITELKARTE -->
		<section id="ep1" class="full-stage title-card" use:trackChapter={'EP 01'}>
			<div class="stage-inner reveal-block" use:revealOnScroll={false}>
				<span class="ep-kicker">EPISODE 01</span>
				<h2>Chronik einer Achterbahn</h2>
				<p>Wie sich ein ganzes Jahr in fünf scharf getrennte Serien-Ären zerlegt.</p>
			</div>
		</section>

		<!-- EPISODE 01: SCROLLYTELLING MIT LIVE-ZOOM -->
		<section class="scrolly-section" use:trackChapter={'EP 01'}>
			<div class="scrolly-container">
				<div class="scrolly-steps">
					{#each storySzenen as szene, i}
						<div
							class="step-wrapper"
							use:trackScene={{
								index: i,
								serie: szene.serie,
								zoom: szene.zoom,
								fokus: szene.fokus
							}}
						>
							<article class="story-card" class:active={aktiveSzene === i}>
								<span class="scene-tag">{szene.tag}</span>
								<h3>{szene.titel}</h3>
								<p>{szene.text}</p>
							</article>
						</div>
					{/each}
				</div>

				<div class="scrolly-graphic">
					<div class="sticky-panel">
						<div class="panel-filter">
							<button
								class:active={ausgewaehlteSerie === 'Alle'}
								onclick={() => (ausgewaehlteSerie = 'Alle')}
							>
								Alle
							</button>
							{#each SERIES_CONFIG as serie}
								<button
									class:active={ausgewaehlteSerie === serie.name}
									style="--dot: {serie.color}"
									onclick={() => (ausgewaehlteSerie = serie.name)}
								>
									<span class="dot"></span>
									{serie.name}
								</button>
							{/each}
						</div>

						<div class="zoom-toolbar">
							<div class="zoom-group">
								<span class="zoom-label">ZOOM</span>
								{#each [1, 1.45, 1.85] as level}
									<button
										type="button"
										class:active={Math.abs(zoomFaktor - level) < 0.12}
										onclick={() => {
											zoomFaktor = level;
											if (level === 1) zoomFokus = 'jahr';
										}}
									>
										{Math.round(level * 100)} %
									</button>
								{/each}
							</div>

							<div class="zoom-group">
								<span class="zoom-label">FOKUS</span>
								{#each [
									{ id: 'jahr', label: 'Jahr' },
									{ id: 'fruehjahr', label: 'Jan–Feb' },
									{ id: 'mai', label: 'Mai-Peak' },
									{ id: 'sommer', label: 'Sommer' },
									{ id: 'herbst', label: 'Herbst' }
								] as f}
									<button
										type="button"
										class:active={zoomFokus === f.id}
										onclick={() => {
											zoomFokus = f.id;
											if (f.id === 'jahr') zoomFaktor = 1;
											else if (zoomFaktor === 1) zoomFaktor = 1.45;
										}}
									>
										{f.label}
									</button>
								{/each}
							</div>
						</div>

						<div class="zoom-viewport">
							<div
								class="zoom-canvas chart-stage"
								style="transform: scale({zoomFaktor}) translateX({zoomFaktor > 1
									? fokusVersatz[zoomFokus] || '0%'
									: '0%'});"
							>
								<Streamgraph
									monthly={daten.monthly}
									selectedSeries={ausgewaehlteSerie}
									onSelectSeries={(name) => (ausgewaehlteSerie = name)}
								/>
							</div>
						</div>
					</div>
				</div>
			</div>
		</section>

		<!-- EPISODE 02: TITELKARTE -->
		<section id="ep2" class="full-stage title-card" use:trackChapter={'EP 02'}>
			<div class="stage-inner reveal-block" use:revealOnScroll={false}>
				<span class="ep-kicker">EPISODE 02</span>
				<h2>Das {daten.story.weekday.topAvg.name}s-Alibi</h2>
				<p>Alle verdächtigen das Wochenende – doch der Haupttäter ist ein anderer Tag.</p>
			</div>
		</section>

		<!-- EPISODE 02: WOCHENTAGE -->
		<section class="episode-stage" use:trackChapter={'EP 02'}>
			<div class="episode-inner reveal-block" use:revealOnScroll={false}>
				<div class="episode-lead">
					<span class="scene-tag">SPURENSUCHE · WOCHENRHYTHMUS</span>
					<h3>{daten.story.weekday.topTotals[0]} sammelt die Masse, {daten.story.weekday.topAvg.name} bricht die Rekorde</h3>
					<p>
						Auf den ersten Blick dominieren {daten.story.weekday.topTotals.join(' und ')}. Doch schaltet man in der Grafik auf
						<strong>Ø pro aktivem Tag</strong> um, kippt das Bild: Wenn {daten.story.weekday.topAvg.name.toLowerCase()}s geschaut wird, laufen
						im Schnitt {daten.story.weekday.topAvg.avgPerActiveDay.toLocaleString('de-DE')} Folgen am Stück.
					</p>
				</div>

				<div class="viz-panel hover-zoom-panel chart-stage">
					<WeekdayChart
						entries={daten.entries2026}
						weekdays={daten.weekdays}
						selectedSeries={ausgewaehlteSerie}
					/>
				</div>
			</div>
		</section>

		<!-- EPISODE 03: TITELKARTE -->
		<section id="ep3" class="full-stage title-card" use:trackChapter={'EP 03'}>
			<div class="stage-inner reveal-block" use:revealOnScroll={false}>
				<span class="ep-kicker">EPISODE 03</span>
				<h2>Tunnelblick</h2>
				<p>Warum an {daten.story.monogamPct} % aller Streaming-Abende nur eine einzige Welt existiert.</p>
			</div>
		</section>

		<!-- EPISODE 03: SESSION-MUSTER (OHNE ZEIT-SLIDER) -->
		<section class="episode-stage" use:trackChapter={'EP 03'}>
			<div class="episode-inner reveal-block" use:revealOnScroll={false}>
				<div class="episode-lead">
					<span class="scene-tag">BEWEISSTÜCK · SERIEN-MONOGAMIE</span>
					<h3>Keine Nebenhandlungen, kein Zapping</h3>
					<p>
						An <strong>{daten.patterns.monogamDays} von {daten.stats.activeDays} Streaming-Tagen</strong> lief ausschließlich eine einzige Serie.
						An {daten.patterns.miniBingeDays} Tagen liefen 3 bis 9 Folgen am Stück, an {daten.patterns.marathonDays} Tagen sogar 10 oder mehr –
						wenn eine Welt einmal aufgeht, bleibt sie den ganzen Abend offen.
					</p>
				</div>

				<div class="viz-panel hover-zoom-panel chart-stage">
					<ConsumptionPatterns
						daily={daten.daily}
						selectedSeries={ausgewaehlteSerie}
					/>
				</div>
			</div>
		</section>

		<!-- EPISODE 04: TITELKARTE -->
		<section id="ep4" class="full-stage title-card" use:trackChapter={'EP 04'}>
			<div class="stage-inner reveal-block" use:revealOnScroll={false}>
				<span class="ep-kicker">EPISODE 04</span>
				<h2>Alles oder nichts</h2>
				<p>Die Gnadenlosigkeit der ersten drei Folgen.</p>
			</div>
		</section>

		<!-- EPISODE 04: SERIEN-SCHICKSALE -->
		<section class="episode-stage" use:trackChapter={'EP 04'}>
			<div class="episode-inner reveal-block" use:revealOnScroll={false}>
				<div class="episode-lead">
					<span class="scene-tag">URTEIL · BIS ZUM FINALE ODER RAUS</span>
					<h3>Wer Episode 3 überlebt, wird bis zur letzten Staffel geschaut</h3>
					<p>
						In der Bilanz gibt es kaum ein Dazwischen: Serien scheitern entweder schon nach wenigen Minuten
						– oder sie werden komplett durchgezogen. Klicke auf eine Serie für ihren Binge-Steckbrief.
					</p>
				</div>

				<div class="viz-panel hover-zoom-panel chart-stage">
					<SeriesJourneys
						journeys={daten.seriesJourneys}
						entries={daten.entries2026}
						selectedSeries={ausgewaehlteSerie}
					/>
				</div>
			</div>
		</section>

		<!-- EPISODE 05: DER HÖHEPUNKT (KLIMAX-SZENE) -->
		<section id="ep5" class="full-stage climax-stage" use:trackChapter={'EP 05'}>
			<div class="stage-inner reveal-block" use:revealOnScroll={false}>
				<span class="ep-kicker">EPISODE 05 · DER HÖHEPUNKT</span>
				<h2>Ein einziger Tag.<br />{daten.stats.recordDay.n} Folgen am Stück.</h2>
				<p class="climax-text">
					Am <strong>{fmtLang(daten.stats.recordDay.d)}</strong> verdichtet sich das gesamte Muster dieses Jahres
					auf 24 Stunden: Kein Nebenbei-Laufenlassen, sondern komplettes Abtauchen in {daten.story.record.single ? daten.story.record.show : 'nur wenige Welten'} –
					{daten.stats.recordDay.n} Folgen an nur einem Tag.
				</p>
				<div class="climax-pill-row">
					<span>{fmtKurz(daten.stats.recordDay.d)}</span>
					<span>•</span>
					<span>{daten.stats.recordDay.n} Episoden</span>
					<span>•</span>
					<span>Absoluter Jahresrekord</span>
				</div>
			</div>
		</section>

		<!-- STAFFELFINALE / POST-PLAY -->
		<section id="finale" class="full-stage finale-stage" use:trackChapter={'FINALE'}>
			<div class="post-play reveal-block" use:revealOnScroll={false}>
				<div class="post-play-main">
					<div class="n-series-tag">
						<span class="n-pill">N</span> STAFFEL 2026 ABGESCHLOSSEN
					</div>
					<h2>Kein Dauer-Berieseln, sondern bewusstes Eintauchen</h2>
					<p>
						{daten.stats.totalTitles} Titel in {daten.stats.activeDays} intensiven Tagen: Mein Streaming-Jahr funktioniert nicht wie lineares Fernsehen,
						sondern wie eine gute Serie selbst – in dichten Staffeln, mit langen Pausen dazwischen (Datenstand: {fmtKurz(daten.story.lastDate)}).
					</p>
				</div>

				<div class="next-season-card">
					<span class="next-label">NÄCHSTE STAFFEL</span>
					<strong>Mein Netflix-Jahr 2027</strong>
					<p>Neue Serien-Ären, neue Binge-Rekorde – ab Januar 2027.</p>
					<button
						type="button"
						class="play-btn"
						onclick={() => springeZu('intro')}
					>
						<span>▶</span> Staffel 2026 noch einmal abspielen
					</button>
				</div>
			</div>
		</section>
	{/if}
</div>
<style>
	:global(body) {
		background: #0b0b0b;
		color: #ffffff;
		font-family: 'Helvetica Neue', Helvetica, Arial, system-ui, -apple-system, sans-serif;
		margin: 0;
		line-height: 1.6;
	}

	.series-experience {
		position: relative;
		z-index: 1;
	}

	/* BEWEGTER NETFLIX-HINTERGRUND + MAUS-SPOTLIGHT */
	.ambient-bg {
		position: fixed;
		inset: 0;
		z-index: 0;
		overflow: hidden;
		pointer-events: none;
		background: #0b0b0b;
	}

	.cursor-spotlight {
		position: absolute;
		inset: 0;
		background: radial-gradient(
			620px circle at var(--mx) var(--my),
			rgba(229, 9, 20, 0.16),
			transparent 70%
		);
		transition: background 0.12s ease-out;
	}

	.glow-orb {
		position: absolute;
		border-radius: 50%;
		filter: blur(110px);
		opacity: 0.24;
	}

	.orb-1 {
		width: 520px;
		height: 520px;
		background: #e50914;
		top: -120px;
		left: 15%;
		animation: driftOne 18s ease-in-out infinite alternate;
	}

	.orb-2 {
		width: 460px;
		height: 460px;
		background: #831010;
		bottom: -100px;
		right: 10%;
		animation: driftTwo 22s ease-in-out infinite alternate;
	}

	@keyframes driftOne {
		0% { transform: translate(0, 0) scale(1); opacity: 0.2; }
		100% { transform: translate(140px, 180px) scale(1.25); opacity: 0.3; }
	}

	@keyframes driftTwo {
		0% { transform: translate(0, 0) scale(1.1); opacity: 0.18; }
		100% { transform: translate(-160px, -140px) scale(0.95); opacity: 0.28; }
	}

	.netflix-ribbons {
		position: absolute;
		inset: 0;
		display: flex;
		justify-content: space-around;
		opacity: 0.14;
	}

	.netflix-ribbons span {
		width: 2px;
		height: 140%;
		background: linear-gradient(180deg, transparent 0%, #e50914 45%, #ff4d4d 50%, #e50914 55%, transparent 100%);
		animation: ribbonSlide 12s linear infinite;
	}

	.netflix-ribbons span:nth-child(2) { animation-duration: 16s; animation-delay: -4s; width: 3px; }
	.netflix-ribbons span:nth-child(3) { animation-duration: 14s; animation-delay: -8s; }
	.netflix-ribbons span:nth-child(4) { animation-duration: 19s; animation-delay: -2s; width: 4px; }
	.netflix-ribbons span:nth-child(5) { animation-duration: 15s; animation-delay: -6s; }

	@keyframes ribbonSlide {
		0% { transform: translateY(-25%); }
		100% { transform: translateY(25%); }
	}

	/* Roter Netflix-Fortschrittsbalken */
	.progress-track {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		height: 3px;
		background: rgba(255, 255, 255, 0.08);
		z-index: 100;
	}

	.progress-fill {
		height: 100%;
		background: #e50914;
		box-shadow: 0 0 12px rgba(229, 9, 20, 0.85);
		transition: width 0.08s linear;
	}

	/* Scroll-Reveal mit Zoom-Einblende */
	.reveal-block {
		opacity: 0;
		transform: translateY(28px) scale(0.96);
		transition: opacity 0.8s cubic-bezier(0.22, 1, 0.36, 1),
			transform 0.8s cubic-bezier(0.22, 1, 0.36, 1);
	}

	:global(.reveal-block.is-visible) {
		opacity: 1;
		transform: translateY(0) scale(1);
	}

	.top-bar {
		position: fixed;
		top: 3px;
		left: 0;
		right: 0;
		z-index: 50;
		padding: 0.85rem 2rem;
		display: flex;
		justify-content: space-between;
		align-items: center;
		background: linear-gradient(180deg, rgba(11, 11, 11, 0.94) 0%, rgba(11, 11, 11, 0) 100%);
	}

	.brand {
		display: flex;
		align-items: center;
		gap: 0.65rem;
		font-size: 0.8rem;
		font-weight: 800;
		letter-spacing: 0.14em;
		color: #e5e5e5;
	}

	.n-mark,
	.n-pill {
		background: #e50914;
		color: #fff;
		font-weight: 900;
		border-radius: 3px;
	}

	.n-mark {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 24px;
		height: 24px;
	}

	.n-pill { padding: 2px 7px; }

	/* Episoden-Navigation oben rechts */
	.ep-nav {
		display: flex;
		gap: 0.35rem;
		background: rgba(20, 20, 20, 0.85);
		backdrop-filter: blur(8px);
		padding: 0.25rem;
		border-radius: 8px;
		border: 1px solid #262626;
	}

	.ep-nav button {
		background: transparent;
		border: none;
		color: #737373;
		font-size: 0.68rem;
		font-weight: 800;
		letter-spacing: 0.12em;
		padding: 0.32rem 0.6rem;
		border-radius: 5px;
		cursor: pointer;
		transition: all 0.18s ease;
	}

	.ep-nav button:hover {
		color: #ffffff;
	}

	.ep-nav button.active {
		background: #e50914;
		color: #ffffff;
	}

	.full-stage,
	.scrolly-section,
	.episode-stage {
		position: relative;
		z-index: 2;
	}

	.full-stage {
		min-height: 100vh;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 4rem 1.5rem;
		box-sizing: border-box;
	}

	.hero-stage { text-align: center; overflow: hidden; }
	.hero-zoom { will-change: transform, opacity; transition: transform 0.08s linear; }
	.stage-inner { max-width: 720px; margin: 0 auto; }
	.stage-inner.wide { max-width: 960px; width: 100%; }

	.n-series-tag {
		display: inline-flex;
		align-items: center;
		gap: 0.55rem;
		font-size: 0.75rem;
		font-weight: 800;
		letter-spacing: 0.16em;
		color: #d4d4d4;
		margin-bottom: 1.25rem;
	}

	.hero-stage h1 {
		font-size: clamp(2.8rem, 6.5vw, 5rem);
		font-weight: 900;
		line-height: 1.04;
		margin: 0 0 1.4rem;
	}

	.hero-premise {
		font-size: clamp(1.08rem, 2vw, 1.28rem);
		color: #b3b3b3;
		max-width: 640px;
		margin: 0 auto;
		line-height: 1.65;
	}

	.scroll-cue {
		margin-top: 3.5rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.75rem;
		font-size: 0.68rem;
		font-weight: 800;
		letter-spacing: 0.2em;
		color: #737373;
		animation: pulseCue 2.2s infinite ease-in-out;
	}

	@keyframes pulseCue {
		0%, 100% { opacity: 0.55; transform: translateY(0); }
		50% { opacity: 1; transform: translateY(6px); }
	}

	.scroll-line {
		width: 1px;
		height: 44px;
		background: linear-gradient(180deg, #e50914 0%, rgba(229, 9, 20, 0) 100%);
	}

	.prolog-stage,
	.title-card,
	.climax-stage {
		text-align: center;
		border-top: 1px solid rgba(255, 255, 255, 0.06);
	}

	.climax-stage {
		background: radial-gradient(circle at 50% 50%, rgba(229, 9, 20, 0.18) 0%, rgba(11, 11, 11, 0) 60%);
	}

	.ep-kicker,
	.scene-tag,
	.next-label {
		display: inline-block;
		font-size: 0.72rem;
		font-weight: 800;
		letter-spacing: 0.16em;
		color: #e50914;
		margin-bottom: 0.6rem;
	}

	.prolog-stage h2,
	.title-card h2,
	.climax-stage h2 {
		font-size: clamp(2rem, 4.5vw, 3.2rem);
		font-weight: 800;
		line-height: 1.12;
		margin: 0 0 1rem;
	}

	.intro-sub,
	.title-card p,
	.climax-text {
		font-size: 1.15rem;
		color: #a3a3a3;
		max-width: 580px;
		margin: 0 auto;
		line-height: 1.65;
	}

	.climax-text strong {
		color: #ffffff;
	}

	.climax-pill-row {
		margin-top: 2rem;
		display: inline-flex;
		align-items: center;
		gap: 0.75rem;
		padding: 0.55rem 1.2rem;
		border-radius: 999px;
		background: rgba(229, 9, 20, 0.14);
		border: 1px solid rgba(229, 9, 20, 0.45);
		font-size: 0.82rem;
		font-weight: 700;
		color: #ffffff;
	}

	.kpi-row {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
		gap: 1.25rem;
		margin-top: 3rem;
		text-align: left;
	}

	.kpi-item {
		padding: 1.5rem;
		background: rgba(22, 22, 22, 0.88);
		backdrop-filter: blur(8px);
		border: 1px solid #262626;
		border-radius: 12px;
		transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.28s ease, box-shadow 0.28s ease;
	}

	.kpi-item:hover {
		transform: translateY(-6px) scale(1.03);
		border-color: #e50914;
		box-shadow: 0 16px 36px rgba(229, 9, 20, 0.18);
	}

	.kpi-item.accent { border-left: 3px solid #e50914; }
	.kpi-item strong { display: block; font-size: 2.2rem; font-weight: 900; margin-bottom: 0.25rem; }
	.kpi-item span { font-size: 0.86rem; color: #8c8c8c; }

	/* Scrollytelling */
	.scrolly-section { padding: 0 1.5rem 6rem; }

	.scrolly-container {
		max-width: 1180px;
		margin: 0 auto;
		display: grid;
		grid-template-columns: 360px 1fr;
		gap: 3rem;
		align-items: start;
	}

	.scrolly-steps { padding: 15vh 0 25vh; }
	.step-wrapper { min-height: 72vh; display: flex; align-items: center; }

	.story-card {
		background: rgba(22, 22, 22, 0.9);
		backdrop-filter: blur(10px);
		border: 1px solid #262626;
		border-left: 3px solid #333333;
		border-radius: 12px;
		padding: 1.65rem;
		opacity: 0.28;
		transform: scale(0.95);
		transition: all 0.45s cubic-bezier(0.22, 1, 0.36, 1);
	}

	.story-card.active {
		opacity: 1;
		transform: scale(1.02);
		background: rgba(28, 28, 28, 0.95);
		border-color: #363636;
		border-left-color: #e50914;
		box-shadow: 0 20px 45px rgba(0, 0, 0, 0.7);
	}

	.story-card h3 { font-size: 1.35rem; font-weight: 800; margin: 0 0 0.6rem; }
	.story-card p { font-size: 0.95rem; color: #b3b3b3; margin: 0; }

	.scrolly-graphic { position: sticky; top: 12vh; }

	.sticky-panel,
	.viz-panel {
		background: rgba(22, 22, 22, 0.92);
		backdrop-filter: blur(10px);
		border: 1px solid #262626;
		border-radius: 16px;
		padding: 1.75rem;
		box-shadow: 0 20px 50px rgba(0, 0, 0, 0.65);
		transition: transform 0.35s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.3s ease;
	}

	.hover-zoom-panel:hover {
		transform: scale(1.012);
		border-color: #383838;
	}

	.zoom-toolbar {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 0.75rem;
		padding: 0.6rem 0.85rem;
		margin-bottom: 1rem;
		background: #141414;
		border: 1px solid #282828;
		border-radius: 10px;
	}

	.zoom-group {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 0.35rem;
	}

	.zoom-label {
		font-size: 0.65rem;
		font-weight: 800;
		letter-spacing: 0.14em;
		color: #737373;
		margin-right: 0.25rem;
	}

	.zoom-group button {
		padding: 0.28rem 0.6rem;
		border-radius: 5px;
		border: 1px solid #2e2e2e;
		background: #1e1e1e;
		color: #b3b3b3;
		font-size: 0.72rem;
		font-weight: 700;
		cursor: pointer;
	}

	.zoom-group button.active {
		background: #e50914;
		border-color: #e50914;
		color: #ffffff;
	}

	.zoom-viewport { overflow: hidden; border-radius: 10px; }

	.zoom-canvas {
		transform-origin: 18% 50%;
		transition: transform 0.65s cubic-bezier(0.22, 1, 0.36, 1);
		will-change: transform;
	}

	.panel-filter { display: flex; flex-wrap: wrap; gap: 0.45rem; margin-bottom: 0.9rem; }
	.panel-filter button {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		padding: 0.38rem 0.8rem;
		border-radius: 6px;
		border: 1px solid #303030;
		background: #1f1f1f;
		color: #cccccc;
		font-size: 0.78rem;
		font-weight: 600;
		cursor: pointer;
	}
	.panel-filter button.active { background: #e50914; border-color: #e50914; color: #ffffff; }
	.dot { width: 8px; height: 8px; border-radius: 50%; background: var(--dot); }

	.episode-stage { min-height: 100vh; display: flex; align-items: center; padding: 5rem 1.5rem 7rem; }
	.episode-inner { max-width: 960px; width: 100%; margin: 0 auto; }
	.episode-lead { max-width: 680px; margin-bottom: 2rem; }
	.episode-lead h3 { font-size: 1.85rem; font-weight: 800; margin: 0 0 0.65rem; }
	.episode-lead p { color: #b3b3b3; margin: 0; line-height: 1.75; }
	.episode-lead strong { color: #ffffff; }

	/* Dark-Mode Charts */
	.chart-stage :global(svg text) { fill: #e5e5e5 !important; }
	.chart-stage :global(svg rect[fill="#1c1917"]) { fill: #e50914 !important; }
	.chart-stage :global(svg rect[fill="#e7e5e4"]),
	.chart-stage :global(svg rect[fill="#f5f5f4"]) { fill: #262626 !important; }
	.chart-stage :global(button) { background: #222; color: #d4d4d4; border-color: #333; }
	.chart-stage :global(button.active) { background: #e50914 !important; color: #fff !important; border-color: #e50914 !important; }
	.chart-stage :global(.row) { background: #1e1e1e; border-color: #2c2c2c; }
	.chart-stage :global(.title),
	.chart-stage :global(strong) { color: #fff; }
	.chart-stage :global(.meta),
	.chart-stage :global(.insight),
	.chart-stage :global(.legend-mini),
	.chart-stage :global(.leg-item),
	.chart-stage :global(.leg-item small),
	.chart-stage :global(p) { color: #a3a3a3; }
	.chart-stage :global(.tabs),
	.chart-stage :global(.toggle) { background: #222; }
	.chart-stage :global(.s-block:not(.now):not(.before)) { background: #292929; color: #737373; }

	/* Post-Play */
	.finale-stage { border-top: 1px solid rgba(255, 255, 255, 0.06); }
	.post-play {
		max-width: 960px;
		width: 100%;
		padding: 2.5rem;
		background: linear-gradient(110deg, rgba(27, 27, 27, 0.95) 0%, rgba(18, 18, 18, 0.95) 100%);
		border: 1px solid #2b2b2b;
		border-radius: 16px;
		display: grid;
		grid-template-columns: 1.45fr 1fr;
		gap: 2.25rem;
		align-items: center;
	}
	.post-play-main h2 { font-size: 1.75rem; margin: 0 0 0.85rem; }
	.post-play-main p { color: #b3b3b3; margin: 0; }
	.next-season-card { background: #212121; border: 1px solid #333; border-left: 4px solid #e50914; border-radius: 12px; padding: 1.5rem; display: flex; flex-direction: column; gap: 0.45rem; }
	.next-season-card p { font-size: 0.85rem; color: #a3a3a3; margin: 0 0 0.8rem; }
	.play-btn { display: inline-flex; align-items: center; justify-content: center; gap: 0.5rem; background: #ffffff; color: #0f0f0f; border: none; border-radius: 6px; padding: 0.7rem 1.15rem; font-weight: 700; cursor: pointer; transition: transform 0.15s ease, background 0.15s ease; }
	.play-btn:hover { background: #e5e5e5; transform: scale(1.03); }

	.hero-stage h1 { perspective: 700px; }
	.wort {
		display: inline-block;
		animation: wortIn 0.8s cubic-bezier(0.22, 1, 0.36, 1) backwards;
		animation-delay: calc(0.25s + var(--i) * 0.16s);
	}
	@keyframes wortIn {
		from { opacity: 0; transform: translateY(0.5em) rotateX(-50deg); filter: blur(8px); }
		to { opacity: 1; transform: none; filter: blur(0); }
	}

	.kalender-panel { margin-top: 2rem; }

	@media (prefers-reduced-motion: reduce) {
		.glow-orb, .netflix-ribbons span, .scroll-cue, .wort { animation: none; }
		.reveal-block { opacity: 1; transform: none; transition: none; }
		.zoom-canvas, .story-card, .kpi-item, .viz-panel { transition: none; }
	}

	@media (max-width: 900px) {
		.scrolly-container { grid-template-columns: 1fr; }
		.scrolly-graphic { order: -1; top: 3.5rem; z-index: 15; }
		.step-wrapper { min-height: 45vh; }
		.post-play { grid-template-columns: 1fr; }
		.ep-nav { display: none; }
	}
</style>