// src/lib/data/netflix2026.js

export const SERIES_CONFIG = [
	{ name: 'Brooklyn Nine-Nine', color: '#e50914' }, // Signature Netflix-Rot
	{ name: 'The Rookie', color: '#ff6b4a' },         // Warmes Korall-Rot
	{ name: 'Élite', color: '#f59e0b' },              // Cinema-Gold / Amber
	{ name: 'Heartstopper', color: '#fda4af' },       // Helles Rosé / Lachs
	{ name: 'Stranger Things', color: '#991b1b' },    // Tiefes Upside-Down-Bordeaux
	{ name: 'Sonstige / Filme', color: '#52525b' }    // Edles Dunkelgrau
];

const TOP_SHOWS = SERIES_CONFIG.slice(0, 5).map((s) => s.name);

/**
 * Parst eine CSV-Zeile sauber (auch wenn Kommas in Anführungszeichen vorkommen)
 * @param {string} line
 */
function parseCsvLine(line) {
	const match = line.match(/^"(.+)",\s*"?(\d{1,2}\/\d{1,2}\/\d{2})"?\s*$/);
	if (match) {
		return { title: match[1].replace(/""/g, '"').trim(), dateStr: match[2] };
	}
	const lastComma = line.lastIndexOf(',');
	if (lastComma === -1) return null;
	const title = line.slice(0, lastComma).replace(/^"|"$/g, '').trim();
	const dateStr = line.slice(lastComma + 1).replace(/^"|"$/g, '').trim();
	return { title, dateStr };
}

/**
 * Wandelt den rohen CSV-Text in alle Kennzahlen für 2026 um
 * @param {string} csvText
 */
export function parseNetflix2026(csvText) {
	const lines = csvText.split(/\r?\n/).slice(1); // Header überspringen
	/** @type {{ title: string, mainTitle: string, category: string, isSeries: boolean, date: Date, iso: string, month: number, weekday: number }[]} */
	const entries2026 = [];

	for (const line of lines) {
		if (!line.trim()) continue;
		const parsed = parseCsvLine(line);
		if (!parsed) continue;

		const [mStr, dStr, yStr] = parsed.dateStr.split('/');
		const year = 2000 + Number(yStr);
		if (year !== 2026) continue;

		const month = Number(mStr); // 1–12
		const day = Number(dStr);
		const date = new Date(year, month - 1, day);
		const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

		const isSeries = parsed.title.includes(':');
		const mainTitle = parsed.title.split(':')[0].trim();
		const category = TOP_SHOWS.includes(mainTitle) ? mainTitle : 'Sonstige / Filme';

		// Wochentag so umrechnen, dass Montag = 0 ... Sonntag = 6 ist
		const weekday = (date.getDay() + 6) % 7;

		entries2026.push({
			title: parsed.title,
			mainTitle,
			category,
			isSeries,
			date,
			iso,
			month,
			weekday
		});
	}

	// 1. Tages-Gruppierung
	/** @type {Map<string, { d: string, n: number, c: Record<string, number>, shows: Set<string>, titles: string[] }>} */
	const dailyMap = new Map();
	for (const item of entries2026) {
		if (!dailyMap.has(item.iso)) {
			dailyMap.set(item.iso, { d: item.iso, n: 0, c: {}, shows: new Set(), titles: [] });
		}
		const dayObj = dailyMap.get(item.iso);
        if (!dayObj) continue;
		dayObj.n += 1;
		dayObj.c[item.category] = (dayObj.c[item.category] || 0) + 1;
		dayObj.shows.add(item.mainTitle);
		dayObj.titles.push(item.title);
	}

	const daily = Array.from(dailyMap.values())
		.map((d) => ({
			d: d.d,
			n: d.n,
			c: d.c,
			uniqueShows: d.shows.size,
			titles: d.titles
		}))
		.sort((a, b) => a.d.localeCompare(b.d));

	// 2. Monatsdaten für den Streamgraph (Jan bis zum letzten Monat mit Daten, kommt ein Dezember dazu, wächst es mit)
	const allMonthNames = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
	const lastMonth = entries2026.length ? Math.max(...entries2026.map((e) => e.month)) : 1;
	const monthNames = allMonthNames.slice(0, lastMonth);
	const monthly = monthNames.map((label, idx) => {
		const m = idx + 1;
		/** @type {Record<string, any>} */
		const row = { m, label, total: 0 };
		for (const s of SERIES_CONFIG) row[s.name] = 0;

		for (const item of entries2026) {
			if (item.month === m) {
				row[item.category] += 1;
				row.total += 1;
			}
		}
		return row;
	});

	// 3. Wochentags-Statistik (Mo–So)
	const wdNames = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
	const weekdays = wdNames.map((day, idx) => {
		const items = entries2026.filter((e) => e.weekday === idx);
		const activeDays = new Set(items.map((e) => e.iso)).size;
		return {
			day,
			total: items.length,
			activeDays,
			avgPerActiveDay: activeDays > 0 ? Number((items.length / activeDays).toFixed(1)) : 0
		};
	});

	// 4. Konsummuster & Serien-Monogamie
	const patterns = {
		snackDays: daily.filter((d) => d.n <= 2).length,
		miniBingeDays: daily.filter((d) => d.n >= 3 && d.n <= 9).length,
		marathonDays: daily.filter((d) => d.n >= 10).length,
		monogamDays: daily.filter((d) => d.uniqueShows === 1).length,
		mixedDays: daily.filter((d) => d.uniqueShows > 1).length
	};

	// 5. Big Numbers
	const maxDay = daily.reduce((best, cur) => (cur.n > best.n ? cur : best), daily[0]);
	const stats = {
		totalTitles: entries2026.length,
		seriesCount: entries2026.filter((e) => e.isSeries).length,
		movieCount: entries2026.filter((e) => !e.isSeries).length,
		activeDays: daily.length,
		recordDay: maxDay
	};

	// 6. Serien-Verläufe über die gesamte CSV-Historie
	/** @type {Record<string, number>} */
	const TOTAL_SEASONS = {
		'Brooklyn Nine-Nine': 8,
		'The Rookie': 6,
		'Élite': 8,
		'Heartstopper': 3,
		'Stranger Things': 4
	};

	/** @type {Map<string, { name: string, count2026: number, totalCountAllTime: number, seasons2026: Set<number>, seasonsAllTime: Set<number>, firstDate2026: string, lastDate2026: string, episodes2026: string[] }>} */
	const showMap = new Map();

	for (const line of lines) {
		if (!line.trim()) continue;
		const parsed = parseCsvLine(line);
		if (!parsed || !parsed.title.includes(':')) continue;

		const [mStr, dStr, yStr] = parsed.dateStr.split('/');
		const year = 2000 + Number(yStr);
		const iso = `${year}-${String(Number(mStr)).padStart(2, '0')}-${String(Number(dStr)).padStart(2, '0')}`;
		const mainTitle = parsed.title.split(':')[0].trim();

		const seasonMatch = parsed.title.match(/(?:Staffel|Season|Teil|Part)\s*(\d+)/i);
		const seasonNum = seasonMatch ? Number(seasonMatch[1]) : 1;

		if (!showMap.has(mainTitle)) {
			showMap.set(mainTitle, {
				name: mainTitle,
				count2026: 0,
				totalCountAllTime: 0,
				seasons2026: new Set(),
				seasonsAllTime: new Set(),
				firstDate2026: '9999-99-99',
				lastDate2026: '0000-00-00',
				episodes2026: []
			});
		}

		const sObj = showMap.get(mainTitle);
		if (!sObj) continue;

		sObj.totalCountAllTime += 1;
		sObj.seasonsAllTime.add(seasonNum);

		if (year === 2026) {
			sObj.count2026 += 1;
			sObj.seasons2026.add(seasonNum);
			sObj.episodes2026.push(parsed.title);
			if (iso < sObj.firstDate2026) sObj.firstDate2026 = iso;
			if (iso > sObj.lastDate2026) sObj.lastDate2026 = iso;
		}
	}

	const seriesJourneys = Array.from(showMap.values())
		.filter((s) => s.count2026 > 0)
		.map((s) => {
			const allSeasons = Array.from(s.seasonsAllTime).sort((a, b) => a - b);
			const s2026 = Array.from(s.seasons2026).sort((a, b) => a - b);
			const highestWatched = allSeasons[allSeasons.length - 1] ?? 1;
			const knownTotal = TOTAL_SEASONS[s.name] ?? highestWatched;
			const maxS = Math.max(knownTotal, highestWatched);

			const startedFromBeginning2026 = s2026.includes(1);
			const hadPreviousHistory = s.totalCountAllTime > s.count2026;
			const duplicateIn2026 = new Set(s.episodes2026).size < s.episodes2026.length;
			const isRealRewatch = hadPreviousHistory || duplicateIn2026;
			const isFinished = Boolean(TOTAL_SEASONS[s.name] && highestWatched >= TOTAL_SEASONS[s.name]);

			let status = `Laufend (bis S${highestWatched}/${maxS})`;
			let badgeType = 'partial';

			if (s.totalCountAllTime <= 3 && highestWatched === 1) {
				status = `Früh abgebrochen (${s.totalCountAllTime} Folge${s.totalCountAllTime === 1 ? '' : 'n'})`;
				badgeType = 'dropped';
			} else if (isFinished && startedFromBeginning2026 && !hadPreviousHistory) {
				status = `2026 neu & komplett beendet (S1–S${maxS})`;
				badgeType = 'finished';
			} else if (isFinished) {
				status = `Komplett bis Staffel ${maxS}`;
				badgeType = 'finished';
			} else if (s.count2026 >= 6) {
				status = `2026 weitergeschaut (S${s2026[0]}–S${s2026[s2026.length - 1]})`;
				badgeType = 'partial';
			}

			const colorObj = SERIES_CONFIG.find((c) => c.name === s.name);
			return {
				name: s.name,
				color: colorObj ? colorObj.color : '#64748b',
				count: s.count2026,
				totalAllTime: s.totalCountAllTime,
				allSeasons,
				s2026,
				highestWatched,
				maxS,
				isFinished,
				firstDate: s.firstDate2026,
				lastDate: s.lastDate2026,
				status,
				badgeType
			};
		})
		.sort((a, b) => b.count - a.count);

	// 7. Story-Kennzahlen: alle Zahlen und Namen für die Erzähltexte kommen direkt aus den Daten
	const MONTH_LONG = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
	const WEEKDAY_LONG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];

	/** @param {number[]} months */
	const showsIn = (months) => {
		/** @type {Map<string, number>} */
		const counts = new Map();
		for (const e of entries2026) {
			if (months.includes(e.month)) counts.set(e.mainTitle, (counts.get(e.mainTitle) || 0) + 1);
		}
		return Array.from(counts, ([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n);
	};
	/** @param {number[]} months */
	const totalIn = (months) =>
		monthly.filter((r) => months.includes(r.m)).reduce((sum, r) => sum + r.total, 0);

	const peak = monthly.reduce((best, cur) => (cur.total > best.total ? cur : best), monthly[0]);
	const peakTop = showsIn([peak.m])[0];
	const byTotal = weekdays.map((w, i) => ({ ...w, name: WEEKDAY_LONG[i] })).sort((a, b) => b.total - a.total);
	const byAvg = [...byTotal].sort((a, b) => b.avgPerActiveDay - a.avgPerActiveDay);
	const lastIso = daily[daily.length - 1].d;
	const daysElapsed =
		Math.round((new Date(lastIso + 'T00:00:00').getTime() - new Date('2026-01-01T00:00:00').getTime()) / 86400000) + 1;
	const recordShows = new Set(maxDay.titles.map((t) => t.split(':')[0].trim()));

	const story = {
		lastDate: lastIso,
		blackDays: daysElapsed - daily.length,
		activePct: Math.round((daily.length / daysElapsed) * 100),
		monogamPct: Math.round((patterns.monogamDays / daily.length) * 100),
		winter: { jan: monthly[0].total, feb: monthly[1]?.total ?? 0, top: showsIn([1, 2])[0]?.name ?? '' },
		peak: {
			label: MONTH_LONG[peak.m - 1],
			total: peak.total,
			days: new Date(2026, peak.m, 0).getDate(),
			top: peakTop?.name ?? '',
			topShare: peak.total ? Math.round(((peakTop?.n ?? 0) / peak.total) * 100) : 0
		},
		quiet: { total: totalIn([6, 7, 8, 9]) },
		autumn: { tops: showsIn([10, 11]).slice(0, 2) },
		weekday: { topTotals: byTotal.slice(0, 2).map((w) => w.name), topAvg: byAvg[0] },
		record: { show: [...recordShows][0] ?? '', single: recordShows.size === 1 }
	};

	return { entries2026, daily, monthly, weekdays, patterns, stats, seriesJourneys, story };
}