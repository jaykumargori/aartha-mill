# Mill update key rotation

The first Mill signing key was lost before any GitHub release was published. The previous public key was shipped in unreleased source and may exist in manually distributed builds. Those builds cannot authenticate updates signed by the new key. Upgrade them using a separately verified installer, with a company backup, before using automatic updates. Never disable signature or checksum verification to bridge the two keys.

The replacement public key is embedded in desktop packages. The CI secret is a base64-encoded PKCS#8 DER private key. Keep an offline backup under restricted access and test recovery before relying on automated updates. Confirm the release repository and installer checksums through a trusted channel before manual installation.
