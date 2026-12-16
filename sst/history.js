// Receives the existing authenticated Supabase client; never uses service credentials.
export async function renderHistory(client, companyId, container) {
  container.replaceChildren();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(companyId)) {
    container.textContent = "Selecione uma empresa válida.";
    return;
  }
  const {data,error}=await client.from("esocial_sst_homologacao")
    .select("evento,status,protocolo,recibo,criado_em")
    .eq("empresa_id",companyId).order("criado_em",{ascending:false}).limit(100);
  if(error){container.textContent="Não foi possível consultar o histórico.";return;}
  if(!data?.length){container.textContent="Nenhum evento disponível para esta empresa.";return;}
  const table=document.createElement("table");
  const head=table.createTHead().insertRow();
  for(const label of ["Evento","Status","Protocolo","Recibo","Data"]){
    const th=document.createElement("th");th.textContent=label;head.append(th);
  }
  const body=table.createTBody();
  for(const item of data){
    const row=body.insertRow();
    for(const key of ["evento","status","protocolo","recibo","criado_em"]){
      row.insertCell().textContent=String(item[key]??"—");
    }
  }
  container.replaceChildren(table);
}
