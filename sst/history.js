// Receives the existing authenticated Supabase client; never uses service credentials.
export async function renderHistory(client, companyId, container) {
  container.replaceChildren();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(companyId)) {
    container.textContent = "Selecione uma empresa válida.";
    return;
  }
  const {data,error}=await client.from("esocial_sst_homologacao")
    .select("empresa_id,ambiente,evento,status,protocolo,recibo,criado_em")
    .eq("empresa_id",companyId).order("criado_em",{ascending:false}).limit(100);
  if(error){container.textContent="Não foi possível consultar o histórico.";return;}
  if(!Array.isArray(data)||data.some(item=>item?.empresa_id!==companyId ||
      item.ambiente!==2 || item.evento!=="S-2220")){
    container.textContent="Histórico ocultado por divergência de empresa, ambiente ou evento.";
    return;
  }
  if(!data.length){container.textContent="Nenhum evento disponível para esta empresa.";return;}
  const table=document.createElement("table");
  const head=table.createTHead().insertRow();
  for(const label of ["Evento","Status","Protocolo","Recibo","Data"]){
    const th=document.createElement("th");th.textContent=label;head.append(th);
  }
  const body=table.createTBody();
  for(const item of data){
    const row=body.insertRow();
    for(const key of ["evento","status","protocolo","recibo","criado_em"]){
      const pending=key==="status" && item.status==="processado" && !String(item.recibo??"").trim();
      row.insertCell().textContent=pending?"Processado sem recibo confirmado":String(item[key]??"—");
    }
  }
  container.replaceChildren(table);
}
