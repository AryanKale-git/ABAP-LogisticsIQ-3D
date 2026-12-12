import { useState } from 'react';
import inventorySource from '../../abap/src/zcl_wiq_inventory_calc.clas.abap?raw';
import logisticsSource from '../../abap/src/zcl_wiq_logistics.clas.abap?raw';
const operations = [
 {id:'stock_value',label:'Inventory value (cents)',fields:['quantity','price_cents'],defaults:[20,150]},
 {id:'needs_reorder',label:'Reorder required',fields:['stock','reorder_point'],defaults:[10,15]},
 {id:'can_issue',label:'Goods issue validation',fields:['stock','issue_qty'],defaults:[20,5]},
 {id:'cargo_ok',label:'Cargo payload (kg)',fields:['weight','capacity'],defaults:[800,1000]},
 {id:'temperature_ok',label:'Cold chain (tenths of °C)',fields:['reading','minimum','maximum'],defaults:[50,20,80]},
 {id:'storage_ok',label:'Warehouse capacity (units)',fields:['used','incoming','capacity'],defaults:[80,10,100]},
 {id:'replenishment',label:'Replenishment quantity',fields:['stock','target'],defaults:[20,100]},
];
export default function AbapStudioPage(){
 const [index,setIndex]=useState(0); const [values,setValues]=useState<string[]>(operations[0].defaults.map(String));
 const [result,setResult]=useState('');const [busy,setBusy]=useState(false);const op=operations[index];
 async function run(){setBusy(true);setResult('');try{if(values.some(v=>v.trim()===''))throw Error('Enter every input');const response=await fetch('/api/abap',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({operation:op.id,inputs:Object.fromEntries(op.fields.map((f,i)=>[f,Number(values[i])]))})});const data=await response.json();if(!response.ok)throw Error(data.error||'Request failed');setResult(JSON.stringify(data,null,2));}catch(e){setResult('Execution failed: '+String(e)+'. Start the ABAP API locally or use a configured Vercel deployment.');}finally{setBusy(false);}}
 return <main className="space-y-5 p-6"><h1 className="text-2xl font-bold">ABAP Developer Studio</h1><p className="text-muted-foreground">Independent business-rule sandbox by Aryan Kale. Existing logistics simulations remain unchanged. Results require a real transpiled ABAP runtime.</p><section className="space-y-4 rounded-xl border bg-card p-5"><label className="block">Business operation<select disabled={busy} className="mt-2 block w-full rounded border bg-background p-2" value={index} onChange={e=>{const i=Number(e.target.value);setIndex(i);setValues(operations[i].defaults.map(String));setResult('');}}>{operations.map((o,i)=><option key={o.id} value={i}>{o.label}</option>)}</select></label><div className="grid gap-3 sm:grid-cols-3">{op.fields.map((f,i)=><label key={f}>{f}<input type="number" step="1" disabled={busy} className="block w-full rounded border bg-background p-2" value={values[i]} onChange={e=>setValues(old=>old.map((v,j)=>i===j?e.target.value:v))}/></label>)}</div><button disabled={busy} onClick={()=>void run()} className="rounded bg-primary px-4 py-2 text-primary-foreground">{busy?'Executing…':'Execute ABAP'}</button><pre role="status" className="whitespace-pre-wrap rounded bg-muted p-3">{result||'No execution yet.'}</pre></section><section className="rounded-xl border bg-card p-5"><h2 className="font-semibold">ABAP source</h2><pre className="mt-3 overflow-auto text-xs">{index<3?inventorySource:logisticsSource}</pre></section></main>;
}
