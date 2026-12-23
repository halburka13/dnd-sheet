"""Signs the app: python sign.py unsigned.apk signed.apk key-folder
Updates only install over an app signed with the same key, so keep the key folder safe and never put it in the repo.
Writes APK Signature Scheme v2 (Android 7 and later). Needs openssl, which comes with Git for Windows. GitHub checks the result with Google's own tool."""
import hashlib, os, struct, subprocess, sys

src, dst, folder = sys.argv[1:4]
key, cert = os.path.join(folder, "key.pem"), os.path.join(folder, "cert.pem")
def ssl(*a, data=None): return subprocess.run(["openssl", *a], input=data, stdout=subprocess.PIPE, check=True, env={**os.environ, "MSYS_NO_PATHCONV": "1"}).stdout
if not os.path.exists(key):
    os.makedirs(folder, exist_ok=True)
    ssl("req", "-x509", "-newkey", "rsa:3072", "-sha256", "-nodes", "-days", "14600", "-subj", "/CN=Evermore Wallpaper", "-keyout", key, "-out", cert)

apk = open(src, "rb").read()
end = apk.rindex(b"PK\x05\x06"); size, start = struct.unpack("<II", apk[end + 12:end + 20])
assert start + size == end, "unexpected zip layout"
parts = [apk[:start], apk[start:end], apk[end:]]  # files, index, index footer
u32 = lambda n: struct.pack("<I", n)
lp = lambda *b: u32(len(b"".join(b))) + b"".join(b)  # length first, then the bytes
chunks = [p[i:i + 1048576] for p in parts for i in range(0, len(p), 1048576)]
digest = hashlib.sha256(b"\x5a" + u32(len(chunks)) + b"".join(hashlib.sha256(b"\xa5" + u32(len(c)) + c).digest() for c in chunks)).digest()
RSA_SHA256 = u32(0x0103)
signed = lp(lp(RSA_SHA256, lp(digest))) + lp(lp(ssl("x509", "-in", cert, "-outform", "DER"))) + lp()
signature = ssl("dgst", "-sha256", "-sign", key, data=signed)
signer = lp(signed) + lp(lp(RSA_SHA256, lp(signature))) + lp(ssl("pkey", "-in", key, "-pubout", "-outform", "DER"))
value = lp(lp(signer)); pair = struct.pack("<QI", len(value) + 4, 0x7109871A) + value
n = struct.pack("<Q", len(pair) + 24); block = n + pair + n + b"APK Sig Block 42"
footer = parts[2][:16] + u32(start + len(block)) + parts[2][20:]
open(dst, "wb").write(parts[0] + block + parts[1] + footer)
print("signed", dst, os.path.getsize(dst), "bytes")
