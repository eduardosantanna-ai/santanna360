"""Run with official schema paths supplied locally; never upload real employee XML."""
import os
import unittest
from pathlib import Path
from datetime import datetime, timedelta, timezone
from cryptography import x509
from cryptography.x509.oid import NameOID
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.serialization import pkcs12
from lxml import etree as E
from esocial.sign_event import sign, verify
from esocial.batch import build_batch, parse, V

class OfficialIntegration(unittest.TestCase):
    def test_official(self):
        event_schema=E.XMLSchema(E.parse(os.environ["ESOCIAL_EVENT_XSD"]))
        batch_schema=E.XMLSchema(E.parse(os.environ["ESOCIAL_BATCH_XSD"]))
        key=rsa.generate_private_key(public_exponent=65537,key_size=2048)
        name=x509.Name([x509.NameAttribute(NameOID.COMMON_NAME,"Synthetic")])
        now=datetime.now(timezone.utc)
        cert=x509.CertificateBuilder().subject_name(name).issuer_name(name).public_key(key.public_key()).serial_number(x509.random_serial_number()).not_valid_before(now-timedelta(days=1)).not_valid_after(now+timedelta(days=1)).sign(key,hashes.SHA256())
        blob=pkcs12.serialize_key_and_certificates(b"test",key,cert,None,serialization.BestAvailableEncryption(b"test-password"))
        pem=cert.public_bytes(serialization.Encoding.PEM)
        data=Path(os.environ["ESOCIAL_SYNTHETIC_XML"]).read_bytes()
        signed=sign(data,blob,b"test-password",event_schema)
        batch=build_batch(signed,1,"00000000000000",batch_schema)
        embedded=parse(batch).find(".//{"+V+"}eSocial")
        event_schema.assertValid(embedded)
        verify(embedded,pem)
        batch_schema.assertValid(parse(batch))
        from esocial.prepare import prepare
        body, action = prepare(data,blob,b"test-password",1,"00000000000000",event_schema,batch_schema)
        embedded=parse(body).find(".//{"+V+"}eSocial")
        event_schema.assertValid(embedded)
        verify(embedded,pem)
        self.assertTrue(action.endswith("/EnviarLoteEventos"))

if __name__=="__main__":
    unittest.main()
