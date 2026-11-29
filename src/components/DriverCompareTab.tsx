import { useEffect, useMemo, useState } from "react";
import { champions, titleCounts } from "@/lib/champions";
import { championStats } from "@/lib/championStats";

type Profile = {
  name: string; country: string; titles: number; years: number[]; teams: string[];
  starts: number; wins: number; podiums: number; poles: number; points: number; winRate: number;
};
const profiles: Profile[] = titleCounts().map(([name, titles]) => {
  const records = champions.filter(c => c.driver === name);
  const st = championStats[name] ?? { starts: 0, wins: 0, podiums: 0, poles: 0, points: 0 };
  return { name, country: records[0]?.country ?? "", titles, years: records.map(c => c.year),
    teams: [...new Set(records.map(c => c.team))], ...st, winRate: st.starts ? st.wins / st.starts * 100 : 0 };
});
const SORTS = ["A–Z", "Z–A", "Mais títulos", "Campeão mais recente", "Campeão mais antigo"];
const fmt = (n:number) => Number.isInteger(n) ? String(n) : n.toLocaleString("pt-BR",{maximumFractionDigits:1});
function Selector({label,value,onChange,other}:{label:string;value:string;onChange:(v:string)=>void;other:string}) {
  const [search,setSearch]=useState(""); const [sort,setSort]=useState(SORTS[0]);
  const list=useMemo(()=>profiles.filter(p=>p.name!==other && [p.name,p.country,p.teams.join(" ")].join(" ").toLowerCase().includes(search.toLowerCase())).sort((a,b)=>{
    if(sort==="Z–A") return b.name.localeCompare(a.name);
    if(sort==="Mais títulos") return b.titles-a.titles || a.name.localeCompare(b.name);
    if(sort==="Campeão mais recente") return Math.max(...b.years)-Math.max(...a.years);
    if(sort==="Campeão mais antigo") return Math.min(...a.years)-Math.min(...b.years);
    return a.name.localeCompare(b.name);
  }),[search,sort,other]);
  return <div className="rounded-xl border border-[#606066]/30 bg-[#1C1C27] p-4">
    <label className="mb-2 block text-xs uppercase tracking-widest text-[#606066]">{label}</label>
    <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar piloto, equipe ou país" className="mb-2 w-full rounded border border-[#606066]/40 bg-[#15151E] px-3 py-2 text-sm text-white outline-none focus:border-[#E10600]"/>
    <select value={sort} onChange={e=>setSort(e.target.value)} className="mb-3 w-full rounded border border-[#606066]/40 bg-[#15151E] px-3 py-2 text-sm text-white">{SORTS.map(s=><option key={s}>{s}</option>)}</select>
    <select value={value} onChange={e=>onChange(e.target.value)} className="w-full rounded border border-[#606066]/40 bg-[#15151E] px-3 py-3 text-white" size={5}>
      {list.map(p=><option key={p.name} value={p.name}>{p.name} · {p.country} · {p.titles} {p.titles===1?"título":"títulos"}</option>)}
    </select>
  </div>;
}
function ProfileCard({p,accent}:{p:Profile|null;accent:string}) {
  if(!p)return <div className="flex min-h-48 items-center justify-center rounded-xl border border-[#606066]/30 bg-[#1C1C27] text-[#606066]">Selecione um piloto</div>;
  return <div className="rounded-xl border border-[#606066]/30 bg-[#1C1C27] p-5">
    <div className="text-xs uppercase tracking-widest text-[#606066]">{p.country}</div><h3 className="mt-2 text-2xl font-bold text-white">{p.name}</h3>
    <div className="mt-3 text-3xl font-bold tabular-nums" style={{color:accent}}>{p.titles} <span className="text-sm"> {p.titles===1?"TÍTULO":"TÍTULOS"}</span></div>
    <div className="mt-3 flex flex-wrap gap-2">{p.years.map(y=><span key={y} className="rounded border border-[#606066]/40 px-2 py-1 text-xs tabular-nums text-white">{y}</span>)}</div>
    <div className="mt-4 text-sm text-[#606066]">Equipe(s) campeã(s)</div><p className="mt-1 text-sm text-white">{p.teams.join(" · ")}</p>
  </div>;
}
export function DriverCompareTab() {
  const [a,setA]=useState("Lewis Hamilton"); const [b,setB]=useState("Michael Schumacher");
  const [fl,setFl]=useState<Record<string,number>>({});
  const pa=profiles.find(p=>p.name===a)??null; const pb=profiles.find(p=>p.name===b)??null;
  const swap=()=>{setA(b);setB(a)};
  useEffect(()=>{ let cancelled=false; async function load(){ try{
    const base="https://api.jolpi.ca/ergast/f1";
    const dr=await fetch(base+"/drivers/?limit=1000").then(r=>r.json());
    const list=dr?.MRData?.DriverTable?.Drivers??[];
    for(const name of [a,b]){const d=list.find((x:any)=>((x.givenName+" "+x.familyName).normalize("NFC"))===name.normalize("NFC"));if(!d)continue;
      const data=await fetch(base+"/drivers/"+d.driverId+"/results/?limit=1000").then(r=>r.json());
      const races=data?.MRData?.RaceTable?.Races??[];const count=races.flatMap((race:any)=>race.Results??[]).filter((r:any)=>r.fastestLap?.rank==="1").length;
      if(!cancelled)setFl(old=>({...old,[name]:count}));
    }
  }catch{} } load(); return ()=>{cancelled=true}; },[a,b]);

  const rows=[{label:"Títulos mundiais",key:"titles"},{label:"Vitórias na carreira",key:"wins"},{label:"Pódios",key:"podiums"},{label:"Pole positions",key:"poles"},{label:"Voltas mais rápidas",key:"fastestLaps"},{label:"GPs disputados",key:"starts"},{label:"Taxa de vitórias",key:"winRate"}] as const;
  const values=(p:Profile,key:string)=>key==="fastestLaps"?(fl[p.name]??0):(p as any)[key]??0;
  return <section className="mx-auto max-w-6xl px-4 py-12 text-white" id="comparativo-pilotos">
    <header className="mb-6"><p className="text-sm tracking-[.25em] text-[#E10600]">HEAD-TO-HEAD</p><h2 className="mt-2 text-3xl font-bold uppercase">Comparativo de pilotos</h2><p className="mt-2 text-sm text-[#606066]">Compare os campeões mundiais de 1950 a 2024.</p></header>
    <div className="grid items-center gap-4 md:grid-cols-[1fr_auto_1fr]"><Selector label="Piloto 1" value={a} onChange={setA} other={b}/><button onClick={swap} title="Inverter pilotos" className="rounded-full border border-[#606066]/40 bg-[#1C1C27] px-5 py-3 font-semibold transition hover:border-[#E10600] hover:text-[#E10600]">⇄ Inverter</button><Selector label="Piloto 2" value={b} onChange={setB} other={a}/></div>
    <div className="mt-6 grid gap-4 md:grid-cols-3"><ProfileCard p={pa} accent="#E10600"/><div className="hidden items-center justify-center text-center text-xs uppercase tracking-widest text-[#606066] md:flex">Comparação<br/>estatística</div><ProfileCard p={pb} accent="#FFFFFF"/></div>
    {pa&&pb&&<div className="mt-8 space-y-5">{rows.map(row=>{
      const x=values(pa,row.key),y=values(pb,row.key),sum=x+y,px=sum===0?50:x/sum*100,py=100-px;
      const display=(v:number)=>row.key==="winRate"?v.toFixed(1)+"%":fmt(v);
      return <div key={row.key} className="rounded-lg border border-[#606066]/30 bg-[#1C1C27] p-4">
        <div className="mb-2 flex items-center justify-between"><span className={x>=y?"font-bold text-white":"text-[#606066]"}>{display(x)}</span><span className="text-center text-xs uppercase tracking-widest text-[#606066]">{row.label}</span><span className={y>=x?"font-bold text-white":"text-[#606066]"}>{display(y)}</span></div>
        <div className="flex h-3 overflow-hidden rounded-full bg-[#606066]/20"><div className="h-full bg-[#E10600] transition-all duration-500" style={{width:px+"%"}}/><div className="h-full bg-white transition-all duration-500" style={{width:py+"%"}}/></div>
        <div className="mt-1 flex justify-between text-xs tabular-nums text-[#606066]"><span>{px.toFixed(0)}%</span><span>{py.toFixed(0)}%</span></div>
      </div>;
    })}</div>}
    <p className="mt-4 text-xs text-[#606066]">Voltas mais rápidas: informação não incluída na base estática atual, exibida como zero. Pontos históricos disponíveis na base não são mostrados nesta comparação.</p>
  </section>;
}
