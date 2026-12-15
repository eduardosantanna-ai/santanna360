"""Offline S-2220 XSD validation. No network, signing or transmission."""
import argparse
from pathlib import Path
from lxml import etree

def validate(xml_path, xsd_path):
    parser = etree.XMLParser(resolve_entities=False, no_network=True, load_dtd=False)
    doc = etree.parse(str(xml_path), parser)
    if doc.docinfo.doctype:
        raise ValueError("DOCTYPE not permitted")
    ns = "http://www.esocial.gov.br/schema/evt/evtMonit/v_S_01_03_00"
    if doc.getroot().tag != "{"+ns+"}eSocial":
        raise ValueError("Expected S-2220 S-1.3")
    if doc.findtext(".//{"+ns+"}tpAmb") != "2":
        raise ValueError("Only restricted production (tpAmb=2) permitted")
    schema = etree.XMLSchema(etree.parse(str(xsd_path), parser))
    return schema.validate(doc)

if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("xml", type=Path)
    p.add_argument("xsd", type=Path, help="Official evtMonit XSD from trusted local package")
    args = p.parse_args()
    try:
        ok = validate(args.xml, args.xsd)
    except (ValueError, OSError, etree.LxmlError):
        ok = False
    print("XSD valid" if ok else "Validation failed; no transmission")
    raise SystemExit(0 if ok else 1)
