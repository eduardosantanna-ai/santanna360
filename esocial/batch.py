"""Offline batch construction for restricted S-2220; no transmission."""
from lxml import etree as E
import re
N="http://www.esocial.gov.br/schema/lote/eventos/envio/v1_1_1"
V="http://www.esocial.gov.br/schema/evt/evtMonit/v_S_01_03_00"
D="http://www.w3.org/2000/09/xmldsig#"
C="http://www.esocial.gov.br/schema/lote/eventos/envio/consulta/retornoProcessamento/v1_0_0"
def parse(data):
    root=E.fromstring(data,E.XMLParser(resolve_entities=False,no_network=True,load_dtd=False))
    if root.getroottree().docinfo.doctype: raise ValueError("DOCTYPE prohibited")
    return root
def build_batch(data, transmitter_type, transmitter_number, schema):
    root=parse(data)
    if root.tag != "{"+V+"}eSocial": raise ValueError("Not S-2220")
    event=root.find("{"+V+"}evtMonit")
    if event is None or event.findtext(".//{"+V+"}tpAmb")!="2": raise ValueError("Restricted environment only")
    if root.find("{"+D+"}Signature") is None: raise ValueError("Signature required")
    if transmitter_type not in (1,2) or not re.fullmatch(r"[0-9]{14}" if transmitter_type==1 else r"[0-9]{11}",transmitter_number): raise ValueError("Invalid transmitter")
    out=E.Element("{"+N+"}eSocial",nsmap={None:N})
    def add(parent,name,value=None,**attrs):
        node=E.SubElement(parent,"{"+N+"}"+name,**attrs)
        node.text=value
        return node
    batch=add(out,"envioLoteEventos",grupo="2")
    employer=add(batch,"ideEmpregador")
    for field in ("tpInsc","nrInsc"):
        add(employer,field,event.findtext("{"+V+"}ideEmpregador/{"+V+"}"+field))
    tx=add(batch,"ideTransmissor")
    add(tx,"tpInsc",str(transmitter_type))
    add(tx,"nrInsc",transmitter_number)
    add(add(batch,"eventos"),"evento",Id=event.get("Id")).append(root)
    schema.assertValid(out)
    return E.tostring(out,encoding="UTF-8",xml_declaration=True)
def build_query(protocol,schema):
    if not re.fullmatch(r"[12]\.[23]\.[0-9]{19}",protocol): raise ValueError("Restricted protocol required")
    root=E.Element("{"+C+"}eSocial",nsmap={None:C})
    E.SubElement(E.SubElement(root,"{"+C+"}consultaLoteEventos"),"{"+C+"}protocoloEnvio").text=protocol
    schema.assertValid(root)
    return E.tostring(root,encoding="UTF-8",xml_declaration=True)
# Signature presence is not cryptographic verification. Verify event XSD,
# signature integrity after embedding, authorization and WSDL before sending.
