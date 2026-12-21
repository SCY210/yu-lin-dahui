import {rememberHistoryKey} from './history-key';
import { env } from 'cloudflare:workers';
import { DomainError, emptyState, type State, type Account } from './domain/types';
import { parseStoredObject, PersistenceError } from './persistence-payload';
import type { ClubReadVersion } from './club-read-cache';
import {profileRestrictionsFromConfig} from './profile-policy-config';
import {createIncrementalStore,type CheckedWrite} from './incremental-store';
import {petChangeIn,petsFrozen} from './pet-freeze';
// 积分变化 (ratingChanges) is not here since 2026-12-12: every maintenance pass rebuilds it (lib/domain/ranking.ts
// replayRating), so it is neither loaded nor saved; its D1 rows stay untouched (drizzle/0019_audit_archive.sql).
const names = ['accounts', 'players', 'events', 'bookings', 'registrations', 'attendance', 'rounds', 'matches', 'costs', 'settlements', 'payments', 'seasons', 'audits', 'challenges', 'tagVotes', 'awardVotes', 'photos', 'treasureProducts', 'treasureOrders', 'treasureLedger', 'treasureRewardClaims', 'accountNoticeReceipts'] as const;
const sourceHeads=new WeakMap<State,{db:D1Database;cursor:number;revision:number}>();
const incrementalStores=new WeakMap<D1Database,ReturnType<typeof createIncrementalStore>>();
export function raw() { if (!env.DB)
    throw new Error('数据库暂不可用，请稍后重试'); return env.DB; }
// 轮询只需设置里的初始化标记和宗主标识。D1 在同一条查询中验证原来的必需字段，
// 无需传输首领战、红包和其他大字段。账号仍逐次完整读取，权限变动立即影响校验码。
const settingsFields=`json_type(s.payload,'$.initialized') AS initialized,
    json_type(s.payload,'$.name') AS nameType,json_type(s.payload,'$.inviteHash') AS inviteType,
    json_type(s.payload,'$.rules') AS rulesType,json_extract(s.payload,'$.ownerAccountId') AS ownerAccountId`;
type SettingsFields={initialized:string|null;nameType:string|null;inviteType:string|null;rulesType:string|null;ownerAccountId:string|null};
function checkedSettings(row:SettingsFields){
    if ((row.initialized!=='true'&&row.initialized!=='false')||row.nameType!=='text'||row.inviteType!=='text'
        ||(row.rulesType!=='object'&&row.rulesType!=='array')||(row.ownerAccountId!==null&&typeof row.ownerAccountId!=='string'))
        throw new PersistenceError('settings');
    return {initialized:row.initialized==='true',ownerAccountId:row.ownerAccountId??undefined};
}
export async function clubReadVersion(accountId: string): Promise<ClubReadVersion> {
    const row=await raw().prepare(`SELECT v.revision, s.id AS settingsId, a.payload AS account, ${settingsFields}
        FROM (SELECT COALESCE(MAX(revision),0) AS revision FROM commits) v
        LEFT JOIN settings s ON s.id='club' LEFT JOIN accounts a ON a.id=?`).bind(accountId)
        .first<SettingsFields & {revision:number;settingsId:string|null;account:string|null}>();
    if (!row) throw new PersistenceError('revision');
    return {profileRestrictions:profileRestrictionsFromConfig(env.PROFILE_GENDER_ONLY_PLAYER_IDS),revision:revisionFrom(row),
        settings:row.settingsId===null?{initialized:false}:checkedSettings(row),
        account:row.account===null?null:storedRecord('accounts',{id:accountId,payload:row.account}) as Account};
}
/** 通知只需要当前账号和启用状态。与 clubReadVersion 相同的设置和账号校验，
 * 在同一条查询里按账号记录中的球友 ID 查找，不把整个灵宠和战报传给 Worker。 */
export async function notificationMember(accountId: string) {
    const row = await raw().prepare(`SELECT ${settingsFields}, a.payload AS account,
        json_extract(p.payload,'$.enabled') AS enabled
        FROM accounts a JOIN settings s ON s.id='club'
        LEFT JOIN players p ON p.id=json_extract(a.payload,'$.playerId')
        WHERE a.id=?`).bind(accountId).first<SettingsFields & {account:string;enabled:number|null}>();
    if (!row || !checkedSettings(row).initialized) return null;
    return {account:storedRecord('accounts', {id:accountId,payload:row.account}), enabled:row.enabled === 1};
}
type TableName = typeof names[number];
type PayloadRow = {
    id: string;
    payload: string;
};
function revisionFrom(row: unknown) { if (!row || typeof row !== 'object' || !('revision' in row)) throw new PersistenceError('revision'); const revision = Number(row.revision); if (!Number.isSafeInteger(revision) || revision < 0)
    throw new PersistenceError('revision'); return revision; }
function storedSettings(payload: string): State['settings'] { const value = parseStoredObject(payload, 'settings'); if (typeof value.name !== 'string' || typeof value.initialized !== 'boolean' || typeof value.inviteHash !== 'string' || !value.rules || typeof value.rules !== 'object')
    throw new PersistenceError('settings'); return value as State['settings']; }
function storedRecord<K extends TableName>(table: K, row: PayloadRow): State[K][number] { const value = parseStoredObject(row.payload, table); if (typeof value.id !== 'string' || !value.id || value.id !== row.id)
    throw new PersistenceError(table); return value as State[K][number]; }
function assignRecords<K extends TableName>(state: State, table: K, rows: PayloadRow[]) { state[table] = rows.map(row => storedRecord(table, row)) as State[K]; }
export async function load(): Promise<State> { return (await loadWithRestore()).state; }
/** The loaded state plus `restore`, which rebuilds an independent copy from the same fetched rows. Callers that only
 * sometimes need an untouched "previous" snapshot (maintenance, before saving) avoid cloning on every request. */
export async function loadWithRestore(options:{incremental?:boolean}={}): Promise<{ state: State; restore: () => State }> {
    if(options.incremental){
        const {restore}=await readClubSnapshot();
        return {state:restore(),restore};
    }
    const result = await raw().batch<Record<string, unknown>>([
        raw().prepare('SELECT COALESCE(MAX(revision),0) AS revision FROM commits'),
        raw().prepare('SELECT payload FROM settings WHERE id = ?').bind('club'),
        ...names.map(table => raw().prepare(`SELECT id,payload FROM ${table}`)),
    ]);
    const restore = () => stateFromRows(result);
    return { state: restore(), restore };
}
// 在共享维护和只读查询中复用不会原地改写的行。外层数组仍然独立，允许追加、归档和过滤。
const reusable = new Set<TableName>(['bookings','registrations','attendance','rounds','matches','costs','settlements',
    'payments','audits','challenges','tagVotes','awardVotes','photos','treasureProducts','treasureOrders',
    'treasureLedger','treasureRewardClaims','accountNoticeReceipts']);
const decoded = new WeakMap<object, State[TableName]>();
// 原始行属于唯一一张表。整表版本变化时也不必重新解析、冻结未改动的历史。
const decodedRows = new WeakMap<PayloadRow, State[TableName][number]>();
// 这里全部是从 JSON 解码的普通对象，嵌套数组也必须只读。
function freezeRecord<T>(value: T): T {
    if (value && typeof value === 'object') {
        for (const child of Object.values(value)) freezeRecord(child);
        Object.freeze(value);
    }
    return value;
}
function reusableRows<K extends TableName>(name: K, identity: object, rows: () => PayloadRow[]) {
    let records = decoded.get(identity);
    if (!records) {
        records = rows().map(row => {
            const hit = decodedRows.get(row);
            if (hit) return hit;
            const value = freezeRecord(storedRecord(name, row));
            decodedRows.set(row, value);
            return value;
        }) as State[K];
        decoded.set(identity, records);
    }
    return records.slice() as State[K];
}
/** The incremental snapshot's revision, known before any row is decoded, plus `restore`, which decodes an independent
 * state from it. Readers that already hold a maintained state of this revision skip decoding (lib/club-maintenance.ts). */
export async function readClubSnapshot() {
        const db=raw();let reader=incrementalStores.get(db);
        if(!reader){reader=createIncrementalStore(db,names);incrementalStores.set(db,reader)}
        const snapshot=await reader.read();
        const decode=(mode:'history'|'maintenance'|'restore')=>{
            const state=emptyState();state.revision=snapshot.revision;
            const settings=snapshot.rows('settings')[0];if(settings)state.settings=storedSettings(settings.payload);
            function rows(name:TableName) {
                const identity=mode!=='restore' && reusable.has(name) && snapshot.tableIdentity(name);
                // 两次旧计分规则升级会原地修改对局标志。活动先于对局解码。
                const migrating = name === 'matches' && (state.settings.scoringPolicy !== 'all-ranked-v1'
                    || (state.settings.rankedEventsVersion !== 'admins-v1' && state.events.some(e => e.ranked === undefined)));
                if (identity && !migrating) return reusableRows(name,identity,()=>snapshot.rows(name));
                return snapshot.rows(name).map(row=>storedRecord(name,row));
            }
            for (const name of names) {
                // 明细和日志只解码实际访问的表。每个访问器只读取这次 D1 快照，首次访问后变回普通属性。
                if(mode==='history') Object.defineProperty(state,name,{enumerable:true,configurable:true,get(){
                    const value=rows(name);
                    Object.defineProperty(state,name,{value,enumerable:true,configurable:true,writable:true});
                    return value;
                }});
                else Object.assign(state,{[name]:rows(name)});
            }
            const policy=profileRestrictionsFromConfig(env.PROFILE_GENDER_ONLY_PLAYER_IDS);if(policy)state.profileRestrictions=policy;
            if(mode==='maintenance')sourceHeads.set(state,{db,cursor:snapshot.cursor,revision:snapshot.revision});
            rememberHistoryKey(state,snapshot.history);
            return state;
        };
        return {revision:snapshot.revision,cursor:snapshot.cursor,checked:snapshot.checked,restore:()=>decode('restore'),forRead:()=>decode('history'),forMaintenance:()=>decode('maintenance')};
}
function stateFromRows(result: D1Result<Record<string, unknown>>[]): State {
    const state = emptyState();
    state.revision = revisionFrom(result[0].results[0]);
    const settings = result[1].results[0];
    if (settings)
        state.settings = storedSettings(String(settings.payload));
    names.forEach((table, index) => assignRecords(state, table, result[index + 2].results as PayloadRow[]));
    const policy=profileRestrictionsFromConfig(env.PROFILE_GENDER_ONLY_PLAYER_IDS);
    if(policy)state.profileRestrictions=policy;
    return state;
}
export async function committed(key: string) { return !!(await raw().prepare('SELECT revision FROM commits WHERE key = ?').bind(key).first()); }
export async function save(s: State, key: string, previous: State, extra: D1PreparedStatement[] = [], beforeChanges: D1PreparedStatement[] = [], checked?: {from:number;until:number}) {
    const db = raw();
    // 灵宠搬到寻灵以后，任何改灵宠的写入整批拒绝（lib/pet-freeze.ts）。
    if (await petsFrozen(db)) { const what = petChangeIn(previous, s); if (what) throw new DomainError(`409 ${what}已经搬到寻灵，这里不能再改`); }
    const qs = [db.prepare('INSERT INTO commits(revision,key,at) VALUES(?,?,?)').bind(s.revision + 1, key, Date.now()), ...beforeChanges];
    // A unique revision is the optimistic transaction gate. A losing writer's entire D1 batch rolls back.
    // 行数、顺序及主键都没变时可以直接按位置对照，修改行内容仍须逐条比较。
    const head=checked&&sourceHeads.get(previous);
    let receipt:CheckedWrite|undefined=checked&&head&&head.db===db&&head.revision===s.revision&&!beforeChanges.length
        ?{...checked,revision:head.revision,cursor:head.cursor,rows:[]}:undefined;
    let length=0;
    function remember(table:string,id:string,payload:string) {
        if (!receipt) return;
        length+=id.length+payload.length;
        if (length>128*1024 || receipt.rows.length>=128) receipt=undefined;
        else receipt.rows.push({table,id,payload});
    }
    const aligned = new Set<TableName>();
    for (const n of [...names].reverse()) {
        if (previous[n].length === s[n].length && previous[n].every((row,i) => row.id === s[n][i].id)) {
            aligned.add(n);
            continue;
        }
        const current = new Set(s[n].map(r => r.id));
        for (const row of previous[n])
            if (!current.has(row.id)) {
                receipt=undefined;
                qs.push(db.prepare(`DELETE FROM ${n} WHERE id = ?`).bind(row.id));
            }
    }
    const settings = JSON.stringify(s.settings);
    if (settings !== JSON.stringify(previous.settings)) {
        // 仅允许首领战或红包其中一项变化。混改、超限仍回退，首次读取再逐行比对 D1。
        if (receipt && settings.length <= 128*1024 && (
            (s.settings.petRaid && settings === JSON.stringify({...previous.settings,petRaid:s.settings.petRaid})) ||
            (s.settings.petCup && settings === JSON.stringify({...previous.settings,petCup:s.settings.petCup})) ||
            (Array.isArray(s.settings.redPackets) && settings === JSON.stringify({...previous.settings,redPackets:s.settings.redPackets}))
        )) remember('settings','club',settings);
        else receipt=undefined;
        qs.push(db.prepare('INSERT INTO settings(id,payload) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload').bind('club', settings));
    }
    for (const n of names) {
        const prior = aligned.has(n) ? null : new Map(previous[n].map(row => [row.id, row] as const));
        for (let i=0; i<s[n].length; i++) {
            const row = s[n][i];
            const old = prior ? prior.get(row.id) : previous[n][i];
            if (old === row) continue;
            const payload = JSON.stringify(row);
            if (old && JSON.stringify(old) === payload)
                continue;
            if(receipt) remember(n,row.id,payload);
            const r = row as unknown as Record<string, unknown>;
            const columns = ['id'], values: unknown[] = [r.id];
            if (n === 'accounts') {
                columns.push('email', 'role', 'player_id');
                values.push(r.email, r.role, r.playerId);
            }
            else if (n === 'players') {
                columns.push('owner_id');
                values.push(r.ownerId);
            }
            else if (n === 'treasureOrders' || n === 'treasureLedger') {
                columns.push('player_id'); values.push(r.playerId);
                if(n === 'treasureOrders'){columns.push('product_id','account_id','request_id');values.push(r.productId,r.accountId,r.requestId)}
                else {columns.push('actor','request_id');values.push(r.actor,r.requestId)}
            }
            else if (n === 'accountNoticeReceipts') {
                columns.push('account_id','notice_version','content_hash'); values.push(r.accountId,r.version,r.contentHash);
            }
            else if (n === 'treasureRewardClaims') {
                columns.push('player_id','event_id'); values.push(r.playerId,r.eventId);
            }
            else if (n === 'treasureProducts') {
                // Catalog records have no activity foreign key.
            }
            else if (!['seasons', 'audits', 'events', 'ratingChanges', 'challenges', 'tagVotes', 'awardVotes', 'photos'].includes(n)) {
                columns.push('event_id');
                values.push(r.eventId);
                if (['registrations', 'attendance', 'payments'].includes(n)) {
                    columns.push('player_id');
                    values.push(r.playerId);
                }
                if (n === 'matches') {
                    columns.push('round_id');
                    values.push(r.roundId);
                }
                if (n === 'settlements') {
                    columns.push('version');
                    values.push(r.version);
                }
            }
            columns.push('payload');
            values.push(payload);
            if(n==='accountNoticeReceipts'){qs.push(db.prepare(`INSERT INTO ${n}(${columns.join(',')}) VALUES(${columns.map(()=>'?').join(',')})`).bind(...values));continue}
            qs.push(db.prepare(`INSERT INTO ${n}(${columns.join(',')}) VALUES(${columns.map(() => '?').join(',')}) ON CONFLICT(id) DO UPDATE SET ${columns.slice(1).map(c => c + '=excluded.' + c).join(',')}`).bind(...values));
        }
    }
    // Keep a bounded change window. A reader older than this window safely reloads its snapshot.
    await db.batch([...qs, ...extra, db.prepare('DELETE FROM club_changes WHERE seq<=(SELECT COALESCE(MAX(seq),0)-4096 FROM club_changes)')]);
    if(receipt?.rows.length)incrementalStores.get(db)?.rememberWrite(receipt);
    s.revision++;
}
