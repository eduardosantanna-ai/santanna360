"""Local A1 inspection primitive. Not an upload endpoint or credential store."""
from datetime import datetime, timezone
from cryptography.hazmat.primitives.serialization.pkcs12 import load_key_and_certificates
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives import hashes

def inspect_a1(blob: bytes, password: bytes):
    if not blob or len(blob) > 1024 * 1024:
        raise ValueError("Invalid certificate size")
    key, cert, chain = load_key_and_certificates(blob, password)
    if not isinstance(key, rsa.RSAPrivateKey) or cert is None:
        raise ValueError("RSA certificate and private key required")
    now = datetime.now(timezone.utc)
    if not cert.not_valid_before_utc <= now <= cert.not_valid_after_utc:
        raise ValueError("Certificate outside validity period")
    if key.public_key().public_numbers() != cert.public_key().public_numbers():
        raise ValueError("Certificate key mismatch")
    return {"expires_at": cert.not_valid_after_utc.isoformat(),
            "fingerprint": cert.fingerprint(hashes.SHA256()).hex()}
# Trust chain, ICP-Brasil authorization, tenant checks and revocation
# must be implemented before accepting real credentials.
