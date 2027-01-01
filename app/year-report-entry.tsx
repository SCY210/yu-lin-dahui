'use client';
import {useSyncExternalStore} from 'react';
import {ChevronRight,Sparkles} from 'lucide-react';
import {reportSeason,reportYear} from '../lib/year-season';
import {watchYearSeen,yearSeen} from '../lib/client/year-report';
import './year-report-entry.css';

/** 首页的横幅（docs/YEAR_REPORT.md）：1 月 1 日到 3 日才有，看完最后一屏就收起来 */
export function YearReportCard({accountId,now,onOpen}:{accountId:string;now:number;onOpen:()=>void}){
 const year=reportYear(now),seen=useSyncExternalStore(watchYearSeen,()=>yearSeen(accountId,year),()=>true);
 if(seen||!reportSeason(now))return null;
 return <button type="button" className="yre-card" onClick={onOpen}><strong>{year} 年度总结</strong><span>全年出勤、对局与搭档记录</span><em>查看<ChevronRight size={16} aria-hidden="true"/></em></button>;
}
/** 「我的」里的入口，一直在 */
export function YearReportRow({now,onOpen}:{now:number;onOpen:()=>void}){
 return <section className="card me-achievements-entry"><div className="row"><div><h3><Sparkles size={20} aria-hidden="true"/> {reportYear(now)} 年度总结</h3><p className="hint">仅本人可见</p></div><button className="secondary" onClick={onOpen}>查看 ›</button></div></section>;
}
