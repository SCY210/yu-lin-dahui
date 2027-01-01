import type {ClubData} from '../lib/contracts/club';
import './my-records.css';

type SocialStat=ClubData['social']['stats'][number];

const records=[
 {key:'maxWins',title:'长虹贯日',label:'最长连胜'},
 {key:'maxLosses',title:'百折不挠',label:'最长连败'},
 {key:'wins',title:'百战扬威',label:'累计胜局'},
 {key:'losses',title:'历劫修心',label:'累计负局'},
 {key:'games',title:'踏遍诸峰',label:'出战总数'},
] as const;

export default function RealmRecords({stats,name,onOpen}:{
 stats:SocialStat[];
 name:(id:string)=>string;
 onOpen:(id:string)=>void;
}){
 return <section className="card realm-records">
  <h2>宗门极境榜 · 历代题名</h2>
  <p className="hint">自开宗以来，凡有实录的对局皆计入。一场三局按三局算，连胜连败可跨场、跨月。并列者一同题名。</p>
  <div className="highlights">
   {records.map(({key,title,label})=>{
    const best=stats.reduce((highest,row)=>Math.max(highest,row[key]),0);
    const holders=best?stats.filter(row=>row[key]===best):[];
    return <section className="mini-stat" key={key}>
     <span>{label}</span>
     <strong>{title}</strong>
     {best>0?<><b>{best} 局</b>
      <div className="record-holders">{holders.map(({playerId})=>
       <button type="button" className="ghost" key={playerId} onClick={()=>onOpen(playerId)}>{name(playerId)}</button>
      )}</div></>:<small>尚待道友题名</small>}
    </section>;
   })}
  </div>
 </section>;
}
