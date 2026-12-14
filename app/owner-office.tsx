'use client';
import type {ReactNode} from 'react';
import type {ClubData} from '../lib/contracts/club';
import type {CardContext} from './match-card';
import AuditLog from './audit-log';
import Disclosure from './disclosure';
import OwnerPoints from './owner-points';
import './owner-office.css';

type Props={
 data:ClubData;labels:Record<string,string>;open:CardContext['open'];busy:boolean;
 members:ReactNode;rules:ReactNode;
};

/** 仅在原有宗门事务页加载。账号、参赛和计分表单仍由各自组件处理。 */
export default function OwnerOffice({data,labels,open,busy,members,rules}:Props){
 return <div className="om-office">
  <h1 className="om-heading">宗门事务</h1>
  <Disclosure label="操作日志" className="om-journal"><AuditLog data={data} labels={labels}/></Disclosure>
  {data.me.isOwner&&<section className="om-group" aria-label="修为与积分"><OwnerPoints data={data} open={open} busy={busy}/></section>}
  <section className="om-group" aria-label="道友与权限">
   <h2>道友与权限</h2>{members}
  </section>
  <section className="om-group" aria-label="对局与赛季">
   <h2>对局与赛季</h2>{rules}
  </section>
 </div>;
}
