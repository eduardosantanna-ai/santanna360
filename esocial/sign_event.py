"""Restricted S-2220 signing; caller must authorize tenant and certificate."""
from lxml import etree as E
from signxml import XMLSigner, XMLVerifier, methods, SignatureConfiguration
from cryptography.hazmat.primitives.serialization import pkcs12, Encoding
from cryptography.hazmat.primitives.asymmetric import rsa
from datetime import datetime, timezone
from .batch import parse, V, D

def event(root):
    if root.tag != "{"+V+"}eSocial": raise ValueError("Unexpected namespace")
    nodes=root.findall("{"+V+"}evtMonit")
    if len(nodes)!=1 or nodes[0].findtext("{"+V+"}ideEvento/{"+V+"}tpAmb")!="2":
        raise ValueError("Restricted S-2220 only")
    ident=nodes[0].get("Id")
    if not ident or len(root.xpath(".//*[@Id=$ident]",ident=ident))!=1:
        raise ValueError("Invalid or duplicate Id")
    return nodes[0]

def verify(root, pem):
    # Verify the standalone event, not the outer batch wrapper with its repeated Id.
    root=parse(E.tostring(root))
    target=event(root)
    signatures=root.findall("{"+D+"}Signature")
    if len(signatures)!=1: raise ValueError("Expected one signature")
    result=XMLVerifier().verify(root,x509_cert=pem,id_attribute="Id",expect_config=SignatureConfiguration(location="./",expect_references=1))
    if result.signed_xml.tag!=target.tag or result.signed_xml.get("Id")!=target.get("Id"):
        raise ValueError("Wrong signed element")
    return result

def sign(data, blob, password, schema):
    root=parse(data)
    target=event(root)
    if root.xpath("//*[local-name()='Signature']"): raise ValueError("Already signed")
    key,cert,_=pkcs12.load_key_and_certificates(blob,password)
    if not isinstance(key,rsa.RSAPrivateKey) or cert is None: raise ValueError("RSA A1 required")
    now=datetime.now(timezone.utc)
    if not cert.not_valid_before_utc<=now<=cert.not_valid_after_utc: raise ValueError("Expired or not yet valid")
    pem=cert.public_bytes(Encoding.PEM)
    signed=XMLSigner(method=methods.enveloped,signature_algorithm="rsa-sha256",digest_algorithm="sha256",c14n_algorithm="http://www.w3.org/TR/2001/REC-xml-c14n-20010315").sign(root,key=key,cert=pem,reference_uri="#"+target.get("Id"),id_attribute="Id")
    schema.assertValid(signed)
    verify(signed,pem)
    return E.tostring(signed,encoding="UTF-8",xml_declaration=True)
