'use client';
import {useSyncExternalStore} from 'react';
import {ChevronRight,Sparkles} from 'lucide-react';
import {reportSeason,reportYear} from '../lib/year-season';
import {watchYearSeen,yearSeen} from '../lib/client/year-report';
import './year-report-entry.css';

/** 首页的横幅（docs/YEAR_REPORT.md）：一月里才有，看完最后一屏就收起来 */
export function YearReportCard({accountId,now,onOpen}:{accountId:string;now:number;onOpen:()=>void}){
 const year=reportYear(now),seen=useSyncExternalStore(watchYearSeen,()=>yearSeen(accountId,year),()=>true);
 if(seen||!reportSeason(now))return null;
 return <button type="button" className="yre-card" onClick={onOpen}><strong>你的 {year} 年度总结</strong><span>最佳搭档、最坑搭档、克星</span><em>打开<ChevronRight size={16} aria-hidden="true"/></em></button>;
}
/** 「我的」里的入口，一直在 */
export function YearReportRow({now,onOpen}:{now:number;onOpen:()=>void}){
 return <section className="card me-achievements-entry"><div className="row"><div><h3><Sparkles size={20} aria-hidden="true"/> {reportYear(now)} 年度总结</h3><p className="hint">只有你自己看得到</p></div><button className="secondary" onClick={onOpen}>打开 ›</button></div></section>;
}
