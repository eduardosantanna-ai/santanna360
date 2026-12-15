"""Create a verified TLS context from an A1 credential, server side only."""
import ssl
import tempfile
from pathlib import Path
from datetime import datetime, timezone
from cryptography.hazmat.primitives.serialization import pkcs12, Encoding, PrivateFormat, BestAvailableEncryption
from cryptography.hazmat.primitives.asymmetric import rsa
import secrets

def create_context(blob: bytes, password: bytes) -> ssl.SSLContext:
    if not blob or len(blob)>1048576:
        raise ValueError('Invalid A1 size')
    key, cert, chain = pkcs12.load_key_and_certificates(blob,password)
    if not isinstance(key,rsa.RSAPrivateKey) or cert is None:
        raise ValueError('RSA key and certificate required')
    now=datetime.now(timezone.utc)
    if not cert.not_valid_before_utc <= now <= cert.not_valid_after_utc:
        raise ValueError('Certificate outside validity period')
    if key.public_key().public_numbers()!=cert.public_key().public_numbers():
        raise ValueError('Certificate key mismatch')
    context=ssl.create_default_context(ssl.Purpose.SERVER_AUTH)
    context.minimum_version=ssl.TLSVersion.TLSv1_2
    ephemeral=secrets.token_bytes(32)
    with tempfile.TemporaryDirectory() as directory:
        k=Path(directory)/'key.pem'; c=Path(directory)/'cert.pem'
        k.touch(mode=0o600); c.touch(mode=0o600)
        k.write_bytes(key.private_bytes(Encoding.PEM,PrivateFormat.PKCS8,BestAvailableEncryption(ephemeral)))
        c.write_bytes(cert.public_bytes(Encoding.PEM)+b''.join(x.public_bytes(Encoding.PEM) for x in (chain or [])))
        context.load_cert_chain(str(c),str(k),password=ephemeral)
    return context
