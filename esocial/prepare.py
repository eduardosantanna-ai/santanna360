"""Prepare a restricted S-2220 SOAP request offline. Does not transmit."""
from cryptography.hazmat.primitives.serialization import pkcs12, Encoding
from .sign_event import sign, verify
from .batch import build_batch, parse, V
from .soap import envelope

def prepare(data, pfx, password, transmitter_type, transmitter_number, event_schema, batch_schema):
    signed = sign(data, pfx, password, event_schema)
    _, cert, _ = pkcs12.load_key_and_certificates(pfx, password)
    pem = cert.public_bytes(Encoding.PEM)
    batch = build_batch(signed, transmitter_type, transmitter_number, batch_schema)
    body, action = envelope(batch, "send", batch_schema)
    events = parse(body).findall(".//{" + V + "}eSocial")
    if len(events) != 1:
        raise ValueError("Exactly one S-2220 required")
    event_schema.assertValid(events[0])
    verify(events[0], pem)
    return body, action
