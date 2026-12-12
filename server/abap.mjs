const operations = {
  stock_value: ['ZCL_WIQ_INVENTORY_CALC', ['quantity','price_cents'], 'number'],
  needs_reorder: ['ZCL_WIQ_INVENTORY_CALC', ['stock','reorder_point'], 'flag'],
  can_issue: ['ZCL_WIQ_INVENTORY_CALC', ['stock','issue_qty'], 'flag'],
  cargo_ok: ['ZCL_WIQ_LOGISTICS', ['weight','capacity'], 'binary'],
  temperature_ok: ['ZCL_WIQ_LOGISTICS', ['reading','minimum','maximum'], 'binary'],
  storage_ok: ['ZCL_WIQ_LOGISTICS', ['used','incoming','capacity'], 'binary'],
  replenishment: ['ZCL_WIQ_LOGISTICS', ['stock','target'], 'number'],
};
export function validate(body) {
  if (!body || !Object.hasOwn(operations, body.operation)) throw new Error('Unknown operation');
  const [cls, fields, kind] = operations[body.operation];
  const args = {};
  for (const field of fields) {
    const v = body.inputs?.[field];
    if (!Number.isInteger(v) || Math.abs(v)>1000000 || (body.operation !== 'temperature_ok' && v<0)) throw new Error('Invalid '+field);
    args['iv_'+field]=v;
  }
  if (body.operation==='stock_value' && args.iv_quantity*args.iv_price_cents>2147483647) throw new Error('ABAP integer overflow');
  if (body.operation==='temperature_ok' && args.iv_minimum>args.iv_maximum) throw new Error('Invalid temperature range');
  return {cls,kind,args};
}
export async function execute(body) {
  const {cls,kind,args}=validate(body);
  await import('../build/abap-js/init.mjs');
  const start=performance.now();
  const result=await globalThis.abap.Classes[cls][body.operation](args);
  const value=result.get();
  return {engine:'Transpiled ABAP', operation:body.operation, result:kind==='flag'?value==='X':kind==='binary'?Number(value)===1:Number(value), elapsedMs:performance.now()-start};
}
