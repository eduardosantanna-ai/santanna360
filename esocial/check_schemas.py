"""Extract only XSD files from locally supplied official packages."""
import argparse
from pathlib import Path
from zipfile import ZipFile
from lxml import etree as E

def extract(archive, destination):
    destination.mkdir(parents=True, exist_ok=True)
    with ZipFile(archive) as z:
        for member in z.infolist():
            name=Path(member.filename).name
            if not name.endswith(".xsd"):
                continue
            target=destination/name
            data=z.read(member)
            if target.exists() and target.read_bytes()!=data:
                raise ValueError("Conflicting schema: "+name)
            target.write_bytes(data)

def main():
    p=argparse.ArgumentParser()
    p.add_argument("event_zip",type=Path)
    p.add_argument("communication_zip",type=Path)
    p.add_argument("destination",type=Path)
    a=p.parse_args()
    extract(a.event_zip,a.destination/"event")
    extract(a.communication_zip,a.destination/"communication")
    for folder,name in [("event","evtMonit.xsd"),("communication","EnvioLoteEventos-v1_1_1.xsd"),("communication","ConsultaLoteEventos-v1_0_0.xsd")]:
        E.XMLSchema(E.parse(str(a.destination/folder/name),E.XMLParser(no_network=True,resolve_entities=False,load_dtd=False)))
        print("Schema compiled:",name)

if __name__=="__main__":
    main()
