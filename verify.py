import json
version=json.load(open("package.json"))["version"]
import sys, pathlib, zlib, struct, hashlib
root = pathlib.Path(sys.argv[1])
expected = {hashlib.sha256(p.read_bytes()).digest(): p for p in root.rglob('*') if p.is_file()}
assert expected
for mode in ('Portable','Setup'):
    b = pathlib.Path('../shared/TouchRail-'+version+'-'+mode+'-x64.exe').read_bytes()
    assert b[:2]==b'MZ' and struct.unpack_from('<I',b,len(b)-4)[0]==zlib.crc32(b[512:-4])
    j=b.index(b'NullsoftInst')+20
    found=set()
    while j<len(b)-4 and set(expected)-found:
        size=struct.unpack_from('<I',b,j)[0]
        n=size&0x7fffffff
        blob=b[j+4:j+4+n]
        if size>>31: blob=zlib.decompress(blob,-15)
        found.add(hashlib.sha256(blob).digest())
        j+=4+n
    assert not set(expected)-found,[expected[k] for k in set(expected)-found]
    print(mode,len(expected),'payload hashes and CRC OK')
