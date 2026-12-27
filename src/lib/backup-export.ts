import {Capacitor,registerPlugin} from '@capacitor/core';

type NativeBackupExportResult={uri:string;fileName:string};
type NativeBackupExportPlugin={
 saveBackup(options:{filename:string;content:string}):Promise<NativeBackupExportResult>;
};

const NativeBackupExport=registerPlugin<NativeBackupExportPlugin>('BackupExport');

export async function saveBackupFile(content:string,filename:string):Promise<{native:boolean;uri?:string}>{
 if(Capacitor.getPlatform()==='android'){
  const result=await NativeBackupExport.saveBackup({filename,content});
  if(!result.uri)throw new Error('Android не подтвердил сохранение резервной копии');
  return {native:true,uri:result.uri};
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
 return {native:false};
}
