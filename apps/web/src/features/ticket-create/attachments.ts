import { ATTACHMENT_MAX_TOTAL_BYTES, ATTACHMENT_MIME_TYPES } from "@fasticket/shared";
export const attachmentError="Please Upload File in JPG, JPEG, PNG with Size Maximum 10 Mb";
export async function validateAttachments(files:File[]):Promise<string|undefined>{
  if(files.reduce((sum,file)=>sum+file.size,0)>ATTACHMENT_MAX_TOTAL_BYTES)return attachmentError;
  for(const file of files){
    if(!ATTACHMENT_MIME_TYPES.some(type=>type===file.type)||!(/\.(jpe?g|png)$/i.test(file.name)))return attachmentError;
    const bytes=new Uint8Array(await file.slice(0,8).arrayBuffer());
    const jpg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
    const png=[137,80,78,71,13,10,26,10].every((value,index)=>bytes[index]===value);
    if(!(file.type === "image/png"?png:jpg))return attachmentError;
  }
  return undefined;
}
