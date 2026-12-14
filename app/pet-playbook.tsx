import './pet-playbook.css';

/** 仅随各玩法载入。原生折叠面板不启动对局、不取进度，也不改变读档状态。 */
export function PetPlaybook({name,tips}:{name:string;tips:readonly (readonly [string,string])[]}){
 return <details className="pet-playbook">
  <summary>{name} · 玩法说明</summary>
  <dl>{tips.map(([tag,tip])=><div key={tag}><dt>{tag}</dt><dd>{tip}</dd></div>)}</dl>
 </details>;
}
