import {renderHistory} from './history.js';
const $=id=>document.getElementById(id);
const base='https://reqquwehcizyzzkorhjm.supabase.co';
const key='sb_publishable_6yLpz6EpX1HXpjm54phZDg_o2paEzNA';
let token=null;
$('modo').textContent=document.documentElement.dataset.worker==='local'?'XML de teste gerado pelo serviço local.':'XML de teste gerado no navegador com identificadores zerados.';
async function request(path,options={}){
 const response=await fetch(base+path,{...options,headers:{apikey:key,...(token?{Authorization:'Bearer '+token}:{}),'Content-Type':'application/json',...options.headers}});
 if(!response.ok)throw new Error('Request failed');
 return response.status===204?null:response.json();
}
let historySeq=0;
const refresh=document.createElement('button');
refresh.type='button';
refresh.id='refreshHistory';
refresh.textContent='Atualizar histórico';
const note=document.createElement('small');
note.setAttribute('role','status');
$('history').before(refresh,document.createElement('br'),note);
async function allowedNow(company){
 const grants=await request('/rest/v1/sst_permissoes_piloto?select=empresa_id&empresa_id=eq.'+encodeURIComponent(company),
   {cache:'no-store',signal:AbortSignal.timeout(12000)});
 return grants.some(g=>g.empresa_id===company);
}
function revokeView(){
 clean();
 $('acesso').textContent='Acesso SST não confirmado. Verifique a conexão ou a permissão e entre novamente.';
}
async function history(){
 if(!token||!$('company').value||$('panel').hidden)return;
 const seq=++historySeq;
 refresh.disabled=true;
 note.textContent='Consultando o histórico do portal…';
 const id=$('company').value,version=generation;
 const current=()=>seq===historySeq&&version===generation&&token&&$('company').value===id;
 try{
  if(!await allowedNow(id))throw Error();
 }catch{if(current())revokeView();return;}
 if(!current())return;
 let failed=false;
 const client={from:table=>({select:fields=>({eq:(column,value)=>({order:()=>({limit:async n=>{
 try{return {data:await request('/rest/v1/'+table+'?select='+encodeURIComponent(fields)+'&'+column+'=eq.'+encodeURIComponent(value)+'&order=criado_em.desc&limit='+n,{cache:'no-store',signal:AbortSignal.timeout(12000)})};
 }catch{failed=true;return {error:true};}
}})})})})};
 const target=document.createElement('div');
 try{
  await renderHistory(client,id,target);
  if(!current())return;
  $('history').replaceChildren(target);
  note.textContent=failed?'Consulta indisponível. Tente novamente.':
    'Consulta ao portal às '+new Date().toLocaleTimeString('pt-BR')+' · atualização a cada 60 s com esta aba visível.';
 }finally{if(current())refresh.disabled=false;}
}
$('auth').addEventListener('submit',async e=>{
 e.preventDefault();$('status').textContent='';
 await entrar(()=>request('/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify({email:$('email').value,password:$('password').value})}));
});
function bloquear(b){$('auth').querySelector('button').disabled=b;$('magic').disabled=b;}
async function entrar(login){
 if($('magic').disabled)return;
 bloquear(true);
 try{
 const session=await login();
 if(!session.access_token)throw Error();
 token=session.access_token;
 const user=await request('/auth/v1/user');
 const memberships=await request('/rest/v1/usuarios_empresas?select=empresa_id&ativo=eq.true&usuario_id=eq.'+encodeURIComponent(user.id));
 const grants=await request('/rest/v1/sst_permissoes_piloto?select=empresa_id');
 const authorized=new Set(grants.map(g=>g.empresa_id));
 const allowed=new Set(memberships.map(m=>m.empresa_id).filter(id=>authorized.has(id)));
 const companies=(await request('/rest/v1/empresas?select=id,razao_social&ativo=eq.true&order=razao_social')).filter(c=>allowed.has(c.id));
 if(!companies.length){
 const previous=token,publicKeyUsed=key;
 token=null;clean();
 $('status').textContent='Sua conta não tem empresa ativa com permissão para o piloto SST.';
 fetch(base+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:publicKeyUsed,Authorization:'Bearer '+previous}}).catch(()=>{});
 return;
 }
 $('company').replaceChildren();
 for(const c of companies){const o=document.createElement('option');o.value=c.id;o.textContent=c.razao_social;$('company').append(o);}
 $('login').hidden=true;$('panel').hidden=false;clean();await Promise.all([history(),drafts()]);
 }catch{token=null;$('panel').hidden=true;$('login').hidden=false;$('company').replaceChildren();$('history').replaceChildren();$('status').textContent='Não foi possível autenticar ou consultar empresas.';}
 finally{$('password').value='';bloquear(false);}
}
$('company').addEventListener('change',()=>{clean();history();drafts()});
$('logout').addEventListener('click',async()=>{const pendingLogout=request('/auth/v1/logout?scope=local',{method:'POST'}).catch(()=>{});clean();token=null;$('history').replaceChildren();$('company').replaceChildren();$('panel').hidden=true;$('login').hidden=false;$('email').value='';await pendingLogout;});

function xmlTeste(row){
 const {matricula,tipo,data_aso,resultado,data_exame,id,criado_em}=row;
 if(!/^TESTE-[0-9]{1,10}$/.test(matricula)||![0,1,2,3,4,9].includes(tipo)||
    ![1,2].includes(resultado)||![data_aso,data_exame].every(d=>/^\d{4}-\d\d-\d\d$/.test(d))||
    data_exame>data_aso||!Number.isSafeInteger(id)||id<1||id>99999)throw Error();
 let extra='';
 if(row.data_0281||row.ordem_0281){
 if(![1,2].includes(row.ordem_0281)||!/^\d{4}-\d\d-\d\d$/.test(row.data_0281)||row.data_0281>data_aso)throw Error();
 extra=`<exame><dtExm>${row.data_0281}</dtExm><procRealizado>0281</procRealizado><ordExame>${row.ordem_0281}</ordExame></exame>`;
 }
 const stamp=new Date(criado_em).toISOString().slice(0,19).replace(/\D/g,'');
 const ident='ID1'+'0'.repeat(14)+stamp+String(id).padStart(5,'0');
 return `<eSocial xmlns="http://www.esocial.gov.br/schema/evt/evtMonit/v_S_01_03_00"><evtMonit Id="${ident}"><ideEvento><indRetif>1</indRetif><tpAmb>2</tpAmb><procEmi>1</procEmi><verProc>1.0</verProc></ideEvento><ideEmpregador><tpInsc>1</tpInsc><nrInsc>00000000</nrInsc></ideEmpregador><ideVinculo><cpfTrab>00000000000</cpfTrab><matricula>${matricula}</matricula></ideVinculo><exMedOcup><tpExameOcup>${tipo}</tpExameOcup><aso><dtAso>${data_aso}</dtAso><resAso>${resultado}</resAso><exame><dtExm>${data_exame}</dtExm><procRealizado>0295</procRealizado></exame>${extra}<medico><nmMed>Medico Ficticio</nmMed><nrCRM>12345</nrCRM><ufCRM>ES</ufCRM></medico></aso></exMedOcup></evtMonit></eSocial>`;
}
let generation=0;
function clean(){
 generation++;historySeq++;refresh.disabled=false;note.textContent='';$('aso').hidden=true;$('acesso').textContent='';$('aso').reset();$('rascunhos').replaceChildren();$('aviso').textContent='';$('history').replaceChildren();
}
refresh.onclick=()=>{if(!$('aso').hidden)history();else Promise.allSettled([drafts(),history()]);};
function tick(){
 if(!document.hidden&&!$('aso').hidden&&!refresh.disabled)history();
}
document.addEventListener('visibilitychange',tick);
setInterval(tick,60000);
async function drafts(){
 const epoch=generation,company=$('company').value;
 if(!token||!company)return;
 $('acesso').textContent='Verificando o acesso ao SST…';
 try{
 const grants=await request('/rest/v1/sst_permissoes_piloto?select=empresa_id&empresa_id=eq.'+encodeURIComponent(company));
 if(epoch!==generation)return;
 if(!grants.some(g=>g.empresa_id===company))throw Error();
 const list=await request('/rest/v1/sst_aso_piloto?empresa_id=eq.'+encodeURIComponent(company)+'&order=id.desc&limit=50');
 if(epoch!==generation)return;
 if(!Array.isArray(list)||list.some(r=>r.empresa_id!==company))throw Error();
 $('aso').hidden=false;
 $('acesso').textContent='Acesso SST confirmado · '+$('company').selectedOptions[0].textContent;
 $('rascunhos').replaceChildren();
 for(const row of list){
 const b=document.createElement('button');
 b.textContent='Baixar XML de teste · '+row.matricula+' · '+row.data_aso;
 b.onclick=async()=>{
 if(epoch!==generation||!token)return;
 try{if(!await allowedNow(company))throw Error();}
 catch{if(epoch===generation)revokeView();return;}
 if(epoch!==generation||!token)return;
 try{
 let blob;
 if(document.documentElement.dataset.worker==='local'){
 const fields=['id','criado_em','matricula','tipo','data_aso','resultado','data_exame','data_0281','ordem_0281'];
 const res=await fetch('/s2220',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify(row,fields)});
 if(!res.ok)throw Error();
 blob=await res.blob();
 }else blob=new Blob([xmlTeste(row)],{type:'application/xml'});
 if(epoch!==generation)return;
 const a=document.createElement('a');
 a.href=URL.createObjectURL(blob);
 a.download='S2220-teste-'+row.id+'.xml';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
 }catch{if(epoch===generation)$('aviso').textContent='Não foi possível gerar o XML. Confira o cadastro.';}
 };
 $('rascunhos').append(b,document.createElement('br'));
 }
 }catch{if(epoch===generation){
 clean();$('acesso').textContent='Acesso SST não confirmado. Verifique a conexão ou a permissão da empresa.';
 $('aso').hidden=true;
 }}
}
$('aso').onsubmit=async e=>{
 e.preventDefault();
 const epoch=generation,form=e.target,b=form.querySelector('button');
 const row=Object.fromEntries(new FormData(form));row.empresa_id=$('company').value;
 if(!token||!row.empresa_id)return;
 if(!row.ordem_0281&&!row.data_0281){delete row.ordem_0281;delete row.data_0281;}
 else if(!row.ordem_0281||!row.data_0281||row.data_0281>row.data_aso){$('aviso').textContent='Informe ordem e data do exame complementar até a data do ASO.';return;}
 else row.ordem_0281=Number(row.ordem_0281);
 if(row.data_exame>row.data_aso){$('aviso').textContent='O exame deve ocorrer até a data do ASO.';return;}
 b.disabled=true;
 try{
 await request('/rest/v1/sst_aso_piloto',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify(row)});
 if(epoch!==generation)return;
 form.reset();$('aviso').textContent='ASO de teste salvo. Nenhum envio ao eSocial.';await Promise.allSettled([drafts(),history()]);
 }catch{if(epoch===generation)$('aviso').textContent='ASO não confirmado. Confira datas, acesso e duplicidade.';}
 finally{b.disabled=false;}
};

const storageKey='sst-homologacao-pkce';
function pending(){
 try{return JSON.parse(localStorage.getItem(storageKey));}catch{return null;}
}
function statusLink(message){
 $('status').textContent=message;
 $('status').scrollIntoView({block:'nearest'});
}
function encodeUrl(bytes){
 return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}
$('magic').onclick=async()=>{
 if(!$('email').reportValidity())return;
 const previous=pending();
 if(previous&&Date.now()-previous.at<65000){
 statusLink('Já existe um pedido recente. Confira o Gmail antes de solicitar outro link.');return;
 }
 bloquear(true);$('password').value='';
 try{
 const verifier=encodeUrl(crypto.getRandomValues(new Uint8Array(48)));
 const challenge=encodeUrl(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
 const callback=location.origin+location.pathname;
 const probe=storageKey+'-check';
 localStorage.setItem(probe,'ok');
 localStorage.removeItem(probe);
 await request('/auth/v1/otp?redirect_to='+encodeURIComponent(callback),{method:'POST',body:JSON.stringify({
 email:$('email').value.trim(),create_user:false,code_challenge:challenge,code_challenge_method:'s256'
 })});
 localStorage.setItem(storageKey,JSON.stringify({verifier,at:Date.now()}));
 statusLink('Solicitação recebida. Abra o Gmail em outra aba deste navegador e clique uma vez em Sign in no e-mail mais recente.');
 }catch{$('status').textContent='Não foi possível solicitar o link. Confira a conexão e aguarde antes de tentar novamente.';}
 finally{bloquear(false);}
};
async function retorno(){
 const params=new URLSearchParams(location.search);
 const code=params.get('code');
 if(!code&&!params.has('error')&&!location.hash)return;
 const hash=new URLSearchParams(location.hash.slice(1));
 window.history.replaceState(null,'',location.pathname);
 const state=pending();
 const error=params.get('error_code')||hash.get('error_code');
 if(error==='otp_expired'){
 statusLink('O link expirou ou já foi usado. Solicite outro link e abra apenas a mensagem mais recente.');return;
 }
 if(!code){
 statusLink('Retorno sem código de acesso. Confira se está usando o último e-mail e solicite um novo link.');return;
 }
 if(!state||!state.verifier||Date.now()-state.at>3600000){
 statusLink('Link inválido nesta aba. Abra http://localhost:3000 no mesmo perfil em que usa o Gmail e solicite outro link.');return;
 }
 localStorage.removeItem(storageKey);
 await entrar(()=>request('/auth/v1/token?grant_type=pkce',{method:'POST',body:JSON.stringify({auth_code:code,code_verifier:state.verifier})}));
}
retorno();
window.addEventListener('hashchange',retorno);
