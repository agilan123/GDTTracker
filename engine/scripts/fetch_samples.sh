#!/bin/sh
# Download the NIST MBE PMI test models (STEP files with the designer's GD&T)
# into samples/ at the repo root. Safe to run again: it skips the download if
# the zip is already there.
#
# Source: https://www.nist.gov/document/nist-pmi-step-files
set -eu

URL="https://www.nist.gov/system/files/documents/noindex/2024/06/19/NIST-PMI-STEP-Files.zip"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
DEST="$ROOT/samples"
RAW="$DEST/nist_raw"
ZIP="$RAW/NIST-PMI-STEP-Files.zip"

mkdir -p "$RAW"
if [ ! -s "$ZIP" ]; then
    echo "Downloading NIST PMI STEP files..."
    curl -fSL --retry 3 -o "$ZIP.part" "$URL"
    mv "$ZIP.part" "$ZIP"
fi

echo "Unpacking into $DEST/nist ..."
rm -rf "$DEST/nist"
mkdir -p "$DEST/nist"
unzip -q -o "$ZIP" -d "$DEST/nist"

count=$(find "$DEST/nist" -type f \( -iname '*.stp' -o -iname '*.step' \) | wc -l | tr -d ' ')
echo "Done: $count STEP files under samples/nist/"
