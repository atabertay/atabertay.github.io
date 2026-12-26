#!/bin/bash
# BDDK's server leaves out its intermediate certificate. Fetch it from the address named in
# BDDK's own certificate and accept it only if it chains to a root this system already trusts.
set -euo pipefail
out=${1:?where to write the bundle}; tmp=$(mktemp -d); roots=/etc/ssl/certs/ca-certificates.crt
openssl s_client -connect www.bddk.org.tr:443 -servername www.bddk.org.tr </dev/null 2>/dev/null | openssl x509 -out "$tmp/leaf.pem"
url=$(openssl x509 -in "$tmp/leaf.pem" -noout -ext authorityInfoAccess | sed -n 's/.*CA Issuers - URI://p' | head -1)
curl -fsSL --retry 3 "$url" -o "$tmp/mid.der"
openssl x509 -inform der -in "$tmp/mid.der" -out "$tmp/mid.pem" 2>/dev/null || openssl x509 -in "$tmp/mid.der" -out "$tmp/mid.pem"
openssl verify -CAfile "$roots" "$tmp/mid.pem"
openssl verify -CAfile "$roots" -untrusted "$tmp/mid.pem" -verify_hostname www.bddk.org.tr "$tmp/leaf.pem"
openssl x509 -in "$tmp/leaf.pem" -noout -subject -issuer -enddate
cat "$roots" "$tmp/mid.pem" > "$out"
