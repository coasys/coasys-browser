#!/usr/bin/env bash
# Port the three We templates to trees and write the test data. Needs the We checkout in `.we`.
set -e
cd "$(dirname "$0")/.."
tsx=.we/packages/templates/cartridges/node_modules/.bin/tsx
$tsx scripts/port.mts
[ -f scripts/testdata.mts ] && $tsx scripts/testdata.mts || true
