"""Read restricted eSocial SOAP responses using the supplied official schemas."""

from copy import deepcopy

from .batch import parse
from .soap import OPERATIONS, SOAP

SEND = "http://www.esocial.gov.br/schema/lote/eventos/envio/retornoEnvio/v1_1_0"
BATCH = "http://www.esocial.gov.br/schema/lote/eventos/envio/retornoProcessamento/v1_3_0"
EVENT = "http://www.esocial.gov.br/schema/evt/retornoEvento/v1_3_0"


def read_response(data, operation, batch_schema, event_schema=None):
    service, name, _, _ = OPERATIONS[operation]
    root = parse(data)
    if root.tag != f"{{{SOAP}}}Envelope":
        raise ValueError("Expected a SOAP 1.1 envelope")
    body = root.find(f"{{{SOAP}}}Body")
    if body is None or len(body) != 1:
        raise ValueError("Unexpected SOAP body")
    if body[0].tag == f"{{{SOAP}}}Fault":
        raise ValueError("eSocial returned a SOAP fault")

    wrapper = f"{{{service}}}{name}Response/{{{service}}}{name}Result"
    result = body.find(wrapper)
    namespace = SEND if operation == "send" else BATCH
    if result is None or len(result) != 1 or result[0].tag != f"{{{namespace}}}eSocial":
        raise ValueError("Unexpected eSocial response payload")
    payload = result[0]
    batch_schema.assertValid(payload)
    container = "retornoEnvioLoteEventos" if operation == "send" else "retornoProcessamentoLoteEventos"
    batch = payload.find(f"{{{namespace}}}{container}")
    ns = {"b": namespace, "e": EVENT}
    report = {
        "status": int(batch.findtext("b:status/b:cdResposta", namespaces=ns)),
        "description": batch.findtext("b:status/b:descResposta", namespaces=ns),
        "protocol": batch.findtext("b:dadosRecepcaoLote/b:protocoloEnvio", namespaces=ns),
        "events": [],
    }
    for item in batch.findall("b:retornoEventos/b:evento", ns):
        embedded = item.find("b:retornoEvento/e:eSocial", ns)
        if embedded is None or event_schema is None:
            raise ValueError("Event response and its official schema are required")
        # The lot wrapper and event return carry separate XML IDs.
        event_schema.assertValid(deepcopy(embedded))
        event = embedded.find("e:retornoEvento", ns)
        if event.findtext("e:recepcao/e:tpAmb", namespaces=ns) != "2":
            raise ValueError("Restricted event response required")
        report["events"].append({
            "id": item.get("Id"),
            "status": int(event.findtext("e:processamento/e:cdResposta", namespaces=ns)),
            "description": event.findtext("e:processamento/e:descResposta", namespaces=ns),
            "receipt": event.findtext("e:recibo/e:nrRecibo", namespaces=ns),
        })
    return report
