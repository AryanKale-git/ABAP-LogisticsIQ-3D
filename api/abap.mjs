import {execute,validate} from '../server/abap.mjs';
export default async function handler(req,res) {
 if(req.method!=='POST') return res.status(405).json({error:'POST required'});
 let body; try {body=typeof req.body==='string'?JSON.parse(req.body):req.body;validate(body);} catch(e){return res.status(400).json({error:e.message});}
 try{return res.status(200).json(await execute(body));}catch(e){console.error(e);return res.status(503).json({error:'ABAP runtime unavailable. Build ABAP first.'});}
}
