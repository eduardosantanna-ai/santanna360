import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const src=await readFile(new URL('../sst/history.js',import.meta.url));
const {renderHistory}=await import('data:text/javascript;base64,'+src.toString('base64'));
const id='11111111-1111-4111-8111-111111111111';
const row={empresa_id:id,ambiente:2,evento:'S-2220',status:'processado',protocolo:'teste',recibo:'exemplo'};
async function render(data,error=false){
  const cells=[];
  const table={createTHead(){return this},createTBody(){return this},insertRow(){return this},append(){},
    insertCell(){const cell={};cells.push(cell);return cell}};
  globalThis.document={createElement:tag=>tag==='table'?table:{}};
  const container={textContent:'',replaceChildren(){}};
  const db={from(){return this},select(fields){assert.match(fields,/empresa_id,ambiente/);return this},
    eq(col,val){assert.equal(col,'empresa_id');assert.equal(val,id);return this},order(){return this},limit(){return {data,error}}};
  await renderHistory(db,id,container);
  return [container.textContent,...cells.map(c=>c.textContent)].join(' ');
}
for(const other of [{empresa_id:'outro'},{ambiente:1},{evento:'S-2200'},{empresa_id:null}]){
  test('Rejeita resposta mista '+JSON.stringify(other),async()=>{
    const view=await render([row,{...row,...other}]);
    assert.match(view,/ocultado/);assert.doesNotMatch(view,/exemplo/);
  });
}
test('Mostra recibo da empresa',async()=>assert.match(await render([row]),/exemplo/));
test('Distingue recibo ausente',async()=>assert.match(await render([{...row,recibo:null}]),/sem recibo confirmado/));
test('Erro de consulta',async()=>assert.match(await render([row],true),/Não foi possível/));
test('Histórico vazio',async()=>assert.match(await render([]),/Nenhum evento/));

test('Rascunho identificado sem envio',async()=>assert.match(await render([{...row,aso_id:21,status:'rascunho',recibo:null,protocolo:null}]),/21.*Rascunho.*sem envio/));
