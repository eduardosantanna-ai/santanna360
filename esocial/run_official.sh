#!/usr/bin/env bash
set -euo pipefail
: "${ESOCIAL_EVENT_ZIP:?Official event ZIP required}"
: "${ESOCIAL_COMMUNICATION_ZIP:?Official communication ZIP required}"
: "${ESOCIAL_SYNTHETIC_XML:?Synthetic event XML required}"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
python -m esocial.check_schemas "$ESOCIAL_EVENT_ZIP" "$ESOCIAL_COMMUNICATION_ZIP" "$work"
export ESOCIAL_EVENT_XSD="$work/event/evtMonit.xsd"
export ESOCIAL_BATCH_XSD="$work/communication/EnvioLoteEventos-v1_1_1.xsd"
python -m unittest esocial.test_official -v
