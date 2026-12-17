const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN});
 try{
 const page=await browser.newPage();
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const id='11111111-1111-4111-8111-111111111111';
 let saved=false,grant=true,receipt=null;
 await page.clock.install();
 page.setDefaultTimeout(6000);
 await page.route('https://reqquwehcizyzzkorhjm.supabase.co/**',async route=>{
 const url=new URL(route.request().url());
 const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,OPTIONS'};
 if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
 let data;
 if(url.pathname==='/auth/v1/token')data={access_token:'synthetic-token'};
 else if(url.pathname==='/auth/v1/user')data={id:'33333333-3333-4333-8333-333333333333'};
 else if(url.pathname==='/rest/v1/usuarios_empresas')data=[{empresa_id:id},{empresa_id:'22222222-2222-4222-8222-222222222222'}];
 else if(url.pathname==='/rest/v1/sst_permissoes_piloto')data=grant?[{empresa_id:id}]:[];
 else if(url.pathname==='/rest/v1/sst_aso_piloto'){if(route.request().method()==='POST')saved=true;data=[];}
 else if(url.pathname==='/rest/v1/empresas')data=[{id,razao_social:'Empresa Ficticia'},{id:'22222222-2222-4222-8222-222222222222',razao_social:'Outra Empresa'}];
 else if(url.pathname==='/rest/v1/sst_historico_piloto'){
 assert.equal(url.searchParams.get('empresa_id'),'eq.'+id);
 assert.equal(route.request().headers().authorization,'Bearer synthetic-token');
 data=[{empresa_id:id,ambiente:2,evento:'S-2220',aso_id:saved?21:10,status:receipt?'processado':saved?'rascunho':'validado',protocolo:null,recibo:receipt,criado_em:'2026-12-01'}];
 }else if(url.pathname==='/auth/v1/logout')return route.fulfill({status:204,headers});
 else return route.abort();
 return route.fulfill({status:200,headers,json:data});
 });
 await page.goto('http://127.0.0.1:8080');
 await page.locator('#email').fill('teste@example.invalid');
 await page.locator('#password').fill('synthetic-password');
 await page.locator('#auth button').first().click();
 await page.locator('#history table').waitFor();
 assert.match(await page.locator('#history').innerText(),/S-2220/);
 assert.equal(await page.locator('#company').inputValue(),id);
 assert.equal(await page.locator('#company option').count(),1);
 assert.equal(await page.locator('#password').inputValue(),'');
 await page.fill('[name=matricula]','TESTE-001');
 await page.fill('[name=data_aso]','2026-12-16');
 await page.fill('[name=data_exame]','2026-12-16');
 await page.click('#aso button');
 await page.locator('#history').getByText('Rascunho · sem envio').waitFor({timeout:4000});
 assert.match(await page.locator('#history').innerText(),/21/);
 console.log('Chromium API simulada OK • salvamento e atualização do histórico sem recarregar');
 await page.fill('[name=matricula]','TESTE-987');
 receipt='SIMULADO-1';
 await page.click('#refreshHistory');
 await page.getByText(receipt).waitFor();
 receipt='SIMULADO-2';
 await page.clock.fastForward(61000);
 await page.getByText(receipt).waitFor();
 assert.equal(await page.inputValue('[name=matricula]'),'TESTE-987');
 console.log('Chromium API simulada OK • atualização manual e automática em 60 s, formulário preservado');
 grant=false;
 await page.clock.fastForward(61000);
 await page.locator('#aso').waitFor({state:'hidden'});
 assert.equal(await page.innerText('#history'),'');
 assert.equal(await page.innerText('#rascunhos'),'');
 assert.equal(await page.inputValue('[name=matricula]'),'');
 console.log('Chromium API simulada OK • revogação limpa histórico, rascunhos e formulário');
 await page.locator('#logout').click();
 await page.locator('#login').waitFor({state:'visible'});
 assert.equal(await page.locator('#history').innerText(),'');
 assert.deepEqual(errors,[]);
 console.log('Mocked browser login, company history and logout passed');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
