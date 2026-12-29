export type Milestone={id:string;title:string;completed:boolean;date:string|null};
export type Session=Milestone & {minutes:number;date:string;finished?:string};
export type Resource={id:string;title:string;url:string};
export type Path={
  id:string;title:string;deadline:string|null;
  milestones:Milestone[];sessions:Session[];resources:Resource[];
};
export const interests=["School or university","Career development","Languages","Programming & technology",
  "Personal growth","Creative skills & hobbies","Exam preparation","Reading","Something else"];

export function newPath(title:string,deadline:string|null=null):Path{
  return {id:crypto.randomUUID(),title,deadline,milestones:[],resources:[],sessions:[]};
}
export function completion(path:Path){
  const count=path.milestones.filter(item=>item.completed).length;
  return {count,total:path.milestones.length,percent:path.milestones.length?Math.round(count*100/path.milestones.length):0};
}
export function dateLabel(date:string|null){
  return date?new Date(date+"T12:00").toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"}):"";
}
export function toggleSession(paths:Path[],id:string,key:string){
  return paths.map(path=>path.id!==id?path:{...path,sessions:path.sessions.map(item=>
    item.id===key?{...item,completed:!item.completed,finished:item.completed?undefined:new Date().toLocaleDateString("sv-SE")}:item)});
}
