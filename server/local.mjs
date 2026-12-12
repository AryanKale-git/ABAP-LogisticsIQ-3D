import {createServer} from 'node:http';
import {execute,validate} from './abap.mjs';
createServer(async(req,res)=>{
 res.setHeader('Content-Type','application/json');
 if(req.url!=='/api/abap'||req.method!=='POST'){res.statusCode=404;return res.end('{}');}
 let raw='';try{for await(const chunk of req){raw+=chunk;if(raw.length>16384)throw Error('Request too large');}const body=JSON.parse(raw);validate(body);try{res.end(JSON.stringify(await execute(body)));}catch(e){console.error(e);res.statusCode=503;res.end(JSON.stringify({error:'ABAP runtime unavailable. Run npm run abap:build.'}));}}catch(e){res.statusCode=400;res.end(JSON.stringify({error:e.message}));}
}).listen(8787,'127.0.0.1',()=>console.log('ABAP API: http://127.0.0.1:8787'));
