// CSV export with formula-injection guard: cells starting with = + - @ tab or CR are prefixed with an apostrophe.
export function csvCell(value:unknown):string{
 if(value===null||value===undefined)return '';
 let text=typeof value==='string'?value:typeof value==='number'||typeof value==='bigint'||typeof value==='boolean'?String(value):JSON.stringify(value);
 if(/^[=+\-@\t\r]/.test(text))text="'"+text;
 return /[",\n\r]/.test(text)?'"'+text.replace(/"/g,'""')+'"':text;
}
export function toCsv(rows:Record<string,unknown>[],columns?:string[]):string{
 const keys=columns??[...new Set(rows.flatMap(row=>Object.keys(row)))];
 return [keys.map(csvCell).join(','),...rows.map(row=>keys.map(key=>csvCell(row[key])).join(','))].join('\r\n')+'\r\n';
}
export function downloadCsv(filename:string,rows:Record<string,unknown>[],columns?:string[]){
 const blob=new Blob(['\uFEFF'+toCsv(rows,columns)],{type:'text/csv;charset=utf-8'});
 const url=URL.createObjectURL(blob),link=document.createElement('a');
 link.href=url;link.download=filename;document.body.append(link);link.click();link.remove();URL.revokeObjectURL(url);
}
