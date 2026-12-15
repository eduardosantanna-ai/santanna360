"""Offline SOAP request construction. No network or credentials."""
from lxml import etree as E
SOAP="http://schemas.xmlsoap.org/soap/envelope/"
BASE="http://www.esocial.gov.br/servicos/empregador/lote/eventos/envio"
OPERATIONS={
    "send": (BASE+"/v1_1_0","EnviarLoteEventos","loteEventos","http://www.esocial.gov.br/schema/lote/eventos/envio/v1_1_1"),
    "query": (BASE+"/consulta/retornoProcessamento/v1_1_0","ConsultarLoteEventos","consulta","http://www.esocial.gov.br/schema/lote/eventos/envio/consulta/retornoProcessamento/v1_0_0"),
}
def envelope(payload, operation, schema):
    ns, op, arg, payload_ns=OPERATIONS[operation]
    root=E.fromstring(payload,E.XMLParser(resolve_entities=False,no_network=True,load_dtd=False))
    if root.getroottree().docinfo.doctype or root.tag!="{"+payload_ns+"}eSocial":
        raise ValueError("Unexpected payload")
    schema.assertValid(root)
    if operation=="send":
        envs=root.xpath("//*[local-name()='tpAmb']/text()")
        if not envs or any(x!="2" for x in envs):
            raise ValueError("Restricted environment only")
    else:
        protocol=root.findtext(".//{"+payload_ns+"}protocoloEnvio")
        import re
        if not re.fullmatch(r"[12]\.[23]\.[0-9]{19}",protocol or ""):
            raise ValueError("Restricted protocol required")
    out=E.Element("{"+SOAP+"}Envelope",nsmap={"soap":SOAP})
    body=E.SubElement(out,"{"+SOAP+"}Body")
    wrapper=E.SubElement(body,"{"+ns+"}"+op,nsmap={"svc":ns})
    E.SubElement(wrapper,"{"+ns+"}"+arg).append(root)
    return E.tostring(out,encoding="UTF-8",xml_declaration=True),ns+"/Servico"+op+"/"+op
# Verify signature after wrapping; transport and client certificate not configured here.
