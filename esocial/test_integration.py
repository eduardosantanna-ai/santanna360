import unittest
from datetime import datetime, timedelta, timezone
from cryptography import x509
from cryptography.x509.oid import NameOID
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.serialization import pkcs12
from lxml import etree as E
from esocial.sign_event import sign, verify
from esocial.batch import build_batch, parse, V
from esocial.soap import envelope

class StructuralStub:
    """Not an official XSD: isolates signature and assembly behavior."""
    def assertValid(self, root):
        pass

class Integration(unittest.TestCase):
    def test_signature_inside_batch(self):
        key=rsa.generate_private_key(public_exponent=65537,key_size=2048)
        name=x509.Name([x509.NameAttribute(NameOID.COMMON_NAME,"Synthetic")])
        now=datetime.now(timezone.utc)
        cert=x509.CertificateBuilder().subject_name(name).issuer_name(name).public_key(key.public_key()).serial_number(x509.random_serial_number()).not_valid_before(now-timedelta(days=1)).not_valid_after(now+timedelta(days=1)).sign(key,hashes.SHA256())
        blob=pkcs12.serialize_key_and_certificates(b"test",key,cert,None,serialization.BestAvailableEncryption(b"test-password"))
        pem=cert.public_bytes(serialization.Encoding.PEM)
        data=f'<eSocial xmlns="{V}"><evtMonit Id="TEST"><ideEvento><tpAmb>2</tpAmb></ideEvento><ideEmpregador><tpInsc>1</tpInsc><nrInsc>00000000</nrInsc></ideEmpregador></evtMonit></eSocial>'.encode()
        from esocial.prepare import prepare
        from esocial.soap import SOAP
        body, action = prepare(data,blob,b"test-password",1,"00000000000000",StructuralStub(),StructuralStub())
        self.assertEqual(parse(body).tag,"{"+SOAP+"}Envelope")
        self.assertTrue(action.endswith("/EnviarLoteEventos"))
        signed=sign(data,blob,b"test-password",StructuralStub())
        verify(parse(signed),pem)
        batch=build_batch(signed,1,"00000000000000",StructuralStub())
        embedded=parse(batch).find(".//{"+V+"}eSocial")
        verify(embedded,pem)
        request, _ = envelope(batch, "send", StructuralStub())
        verify(parse(request).find(".//{" + V + "}eSocial"), pem)
        with self.assertRaises(ValueError):
            build_batch(data,1,"00000000000000",StructuralStub())
        with self.assertRaises(ValueError):
            sign(data.replace(b"<tpAmb>2",b"<tpAmb>1"),blob,b"test-password",StructuralStub())

    def test_protocol_boundaries(self):
        from esocial.batch import build_query, C
        from esocial.soap import envelope
        schema=StructuralStub()
        for provider in ("1","2"):
            for environment in ("2","3"):
                protocol=f"{provider}.{environment}."+"0"*19
                payload=build_query(protocol,schema)
                envelope(payload,"query",schema)
        for protocol in ("", "1.1."+"0"*19, "1.2.123", "1.2."+"a"*19, "3.2."+"0"*19, "1.2."+"0"*20):
            with self.subTest(protocol=protocol):
                with self.assertRaises(ValueError):
                    build_query(protocol,schema)
                payload=f'<eSocial xmlns="{C}"><consultaLoteEventos><protocoloEnvio>{protocol}</protocoloEnvio></consultaLoteEventos></eSocial>'.encode()
                with self.assertRaises(ValueError):
                    envelope(payload,"query",schema)

if __name__=="__main__":
    unittest.main()
