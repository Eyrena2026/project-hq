import {Capacitor,registerPlugin} from '@capacitor/core';

type NativeBackupExportResult={uri:string;fileName:string;bytes:number;sha256:string};
type NativeBackupExportStatus={status:string;fileName:string;bytes:number;message:string;crash:string};
type NativeBackupExportPlugin={
 prepareBackup(options:{content:string}):Promise<{bytes:number}>;
 saveBackup(options:{filename:string}):Promise<NativeBackupExportResult>;
 getLastExportStatus():Promise<NativeBackupExportStatus>;
};

const NativeBackupExport=registerPlugin<NativeBackupExportPlugin>('BackupExport');

export async function saveBackupFile(content:string,filename:string):Promise<{native:boolean;uri?:string;bytes?:number;sha256?:string}>{
 if(!content.trim())throw new Error('Резервная копия пуста');
 let parsed:unknown;
 try{parsed=JSON.parse(content)}catch{throw new Error('Не удалось проверить сформированную резервную копию')}
 if(!parsed||typeof parsed!=='object'||(parsed as {format?:unknown}).format!=='project-hq-backup'){
  throw new Error('Сформированные данные не являются резервной копией Project HQ');
 }
 if(Capacitor.getPlatform()==='android'){
  const prepared=await NativeBackupExport.prepareBackup({content});
  if(!Number.isFinite(prepared.bytes)||prepared.bytes<=0)throw new Error('Android не подтвердил подготовку резервной копии');
  const result=await NativeBackupExport.saveBackup({filename});
  if(!result.uri||!Number.isFinite(result.bytes)||result.bytes<=0||!/^[a-f0-9]{64}$/i.test(result.sha256)){
   throw new Error('Android не подтвердил целостность сохранённой резервной копии');
  }
  return {native:true,uri:result.uri,bytes:result.bytes,sha256:result.sha256};
 }

 const url=URL.createObjectURL(new Blob([content],{type:'application/json;charset=utf-8'}));
 const link=document.createElement('a');
 link.href=url;
 link.download=filename;
 link.style.display='none';
 document.body.appendChild(link);
 try{link.click()}
 finally{
  link.remove();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 return {native:false,bytes:new Blob([content]).size};
}

export async function readLastBackupExportStatus():Promise<NativeBackupExportStatus|null>{
 if(Capacitor.getPlatform()!=='android')return null;
 try{return await NativeBackupExport.getLastExportStatus()}catch{return null}
}
