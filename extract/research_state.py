"""Oracle: research unlocked keys + powerup levels from a Main Sequence *_S.sav.
usage: python -I research_state.py <file_S.sav>   -> {"unlocked":[...],"total":N,"pu":[solar,shipyard,relic]}
"""
import struct, sys, json, re, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import import_station as S

def research(path):
    d, I = S.load(path)
    top, te = S.top_table(d, I)
    p = te + 56
    n = I(p); p += 4
    u = []
    for _ in range(n):
        nm, p = S.fstr(d, I, p)
        k = I(p); p += 4
        for _ in range(k):
            _s, p = S.fstr(d, I, p); p += 8
        a, b, L = struct.unpack_from('<3I', d, p); p += 12
        for _ in range(L):
            _s, p = S.fstr(d, I, p)
        if a == 1: u.append(nm.lower())
    # Faction node anchor u32 1,3,3; levels at +14,+15,+16 u32 after it = [solar, shipyard, relic]
    m = re.search(bytes.fromhex('010000000300000003000000'), d[te:te + 400000])
    pu = [0, 0, 0]
    if m and I(4) >= 41:
        q = te + m.start() + 12
        for s in range(q + 32, min(q + 160, len(d) - 12), 4):
            if I(s) == 0 and I(s + 4) == 0 and I(s + 8) == 40:   # levels [solar, shipyard, relic] sit right before u32 0,0,40
                pu = [I(s - 12), I(s - 8), I(s - 4)]
                break
    return {'unlocked': u, 'total': n, 'pu': pu}

if __name__ == '__main__':
    print(json.dumps(research(sys.argv[1])))
