import { useEffect, useMemo, useState } from "react";

type Driver = { driverId: string; givenName: string; familyName: string; nationality?: string };
type Stats = { races: number; wins: number; podiums: number; poles: number; fastestLaps: number; titles: number };

const EMPTY: Stats = { races: 0, wins: 0, podiums: 0, poles: 0, fastestLaps: 0, titles: 0 };

async function fetchDriverStats(driverId: string): Promise<Stats> {
  const base = "https://api.jolpi.ca/ergast/f1";
  const [resultsRes, qualiRes] = await Promise.all([
    fetch(`${base}/drivers/${driverId}/results/?limit=1000`),
    fetch(`${base}/drivers/${driverId}/qualifying/?limit=1000`),
  ]);
  const [resultsData, qualiData] = await Promise.all([resultsRes.json(), qualiRes.json()]);
  const results = resultsData?.MRData?.RaceTable?.Races ?? [];
  const qualifying = qualiData?.MRData?.RaceTable?.Races ?? [];
  const raceResults = results.flatMap((race: any) => race.Results ?? []);
  const qualiResults = qualifying.flatMap((race: any) => race.QualifyingResults ?? []);
  const seasons = new Set(results.map((race: any) => race.season));
  let titles = 0;
  // Count championship-winning seasons from each season's final standings.
  await Promise.all([...seasons].map(async (season) => {
    try {
      const response = await fetch(`${base}/${season}/driverstandings/?limit=100`);
      const data = await response.json();
      const leader = data?.MRData?.StandingsTable?.StandingsLists?.[0]?.DriverStandings?.[0];
      if (leader?.Driver?.driverId === driverId) titles++;
    } catch { /* ignore individual season failures */ }
  }));
  return {
    races: results.length,
    wins: raceResults.filter((r: any) => r.position === "1").length,
    podiums: raceResults.filter((r: any) => ["1", "2", "3"].includes(r.position)).length,
    poles: qualiResults.filter((r: any) => r.position === "1").length,
    fastestLaps: raceResults.filter((r: any) => r.fastestLap?.rank === "1").length,
    titles,
  };
}

export function DriverCompareTab() {
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [statsA, setStatsA] = useState<Stats | null>(null);
  const [statsB, setStatsB] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("https://api.jolpi.ca/ergast/f1/drivers/?limit=1000")
      .then(r => r.json())
      .then(d => {
        const list: Driver[] = d?.MRData?.DriverTable?.Drivers ?? [];
        setDrivers(list.sort((x, y) => `${x.familyName}`.localeCompare(`${y.familyName}`)));
      })
      .catch(() => setError("Não foi possível carregar a lista de pilotos."));
  }, []);

  useEffect(() => {
    if (!a || !b || a === b) { setStatsA(null); setStatsB(null); return; }
    let cancelled = false;
    setLoading(true); setError("");
    Promise.all([fetchDriverStats(a), fetchDriverStats(b)])
      .then(([sa, sb]) => { if (!cancelled) { setStatsA(sa); setStatsB(sb); } })
      .catch(() => { if (!cancelled) setError("Falha ao carregar estatísticas. Tente novamente."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [a, b]);

  const driverA = drivers.find(d => d.driverId === a);
  const driverB = drivers.find(d => d.driverId === b);
  const metrics: { label: string; key: keyof Stats }[] = [
    { label: "Títulos mundiais", key: "titles" }, { label: "Vitórias", key: "wins" },
    { label: "Pole positions", key: "poles" }, { label: "Pódios", key: "podiums" },
    { label: "Corridas", key: "races" }, { label: "Voltas mais rápidas", key: "fastestLaps" },
  ];

  return <section className="mx-auto w-full max-w-5xl px-4 py-8">
    <div className="mb-6"><h2 className="text-3xl font-display uppercase tracking-wide">Comparativo de pilotos</h2>
      <p className="text-sm text-muted-foreground mt-1">Compare estatísticas de carreira na Fórmula 1.</p></div>
    <div className="grid gap-4 md:grid-cols-2">
      {[{value:a,set:setA,label:"Piloto 1"},{value:b,set:setB,label:"Piloto 2"}].map((item, i) =>
        <label key={i} className="block text-sm font-medium">{item.label}
          <select value={item.value} onChange={e=>item.set(e.target.value)} className="mt-2 w-full rounded-md border border-input bg-background p-3 text-foreground">
            <option value="">Selecione um piloto</option>
            {drivers.map(d=><option key={d.driverId} value={d.driverId}>{d.givenName} {d.familyName}</option>)}
          </select>
        </label>)}
    </div>
    {error && <p className="mt-4 text-sm text-destructive">{error}</p>}
    {loading && <p className="mt-6 text-muted-foreground">Buscando estatísticas históricas…</p>}
    {statsA && statsB && driverA && driverB && !loading && <div className="mt-8 overflow-hidden rounded-xl border border-border">
      <div className="grid grid-cols-3 bg-card px-3 py-4 text-center font-semibold md:px-6">
        <div className="truncate">{driverA.givenName} {driverA.familyName}</div><div className="text-muted-foreground">Comparação</div><div className="truncate">{driverB.givenName} {driverB.familyName}</div>
      </div>
      {metrics.map(({label,key}) => <div key={key} className="grid grid-cols-3 items-center border-t border-border px-3 py-4 text-center md:px-6">
        <div className={statsA[key] > statsB[key] ? "font-bold text-primary" : ""}>{statsA[key]}</div>
        <div className="text-sm text-muted-foreground">{label}</div>
        <div className={statsB[key] > statsA[key] ? "font-bold text-primary" : ""}>{statsB[key]}</div>
      </div>)}
    </div>}
    {!loading && a && b && a === b && <p className="mt-4 text-sm text-muted-foreground">Escolha dois pilotos diferentes.</p>}
  </section>;
}
