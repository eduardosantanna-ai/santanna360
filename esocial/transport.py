"""Restricted SOAP transport primitive; not yet an integrated eSocial client."""
import ssl
import http.client

HOST = "webservices.producaorestrita.esocial.gov.br"
PATH = "/servicos/empregador/enviarloteeventos/WsEnviarLoteEventos.svc"

def send_restricted(envelope: bytes, soap_action: str, context: ssl.SSLContext):
    if context.verify_mode != ssl.CERT_REQUIRED or not context.check_hostname:
        raise ValueError("TLS verification required")
    if not envelope or len(envelope) > 5_000_000:
        raise ValueError("Invalid envelope size")
    conn = http.client.HTTPSConnection(HOST, timeout=30, context=context)
    try:
        conn.request("POST", PATH, body=envelope, headers={
            "Content-Type": "text/xml; charset=utf-8",
            "SOAPAction": soap_action,
        })
        response = conn.getresponse()
        body = response.read(5_000_001)
        if len(body) > 5_000_000:
            raise ValueError("Response too large")
        return response.status, body
    finally:
        conn.close()
# Requires official WSDL verification, signed batch construction,
# authenticated tenant authorization, and configured client certificate.
# Do not expose this primitive directly as an API.
