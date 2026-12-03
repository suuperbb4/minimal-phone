"""고운바탕(Gowun Batang, SIL OFL 1.1) 글꼴을 앱에 넣을 크기로 줄이기.
npm pack @fontsource/gowun-batang 으로 받아 package/ 에 풀어 둔 폴더에서 실행:
  python3 tools/make_font.py 400 && python3 tools/make_font.py 700
→ gowun-batang-400.woff2 / 700.woff2 를 public/fonts/ 로 복사.
자주 쓰는 한글 2350자(KS X 1001) + 앱 안의 모든 글자만 남겨요.
"""
import glob, sys, re
from fontTools.ttLib import TTFont
from fontTools.merge import Merger, Options
from fontTools import subset
w=sys.argv[1]
fs=sorted(glob.glob(f'package/files/gowun-batang-*-{w}-normal.woff2'))
tt=[]
for i,f in enumerate(fs):
    t=TTFont(f); t.flavor=None; p=f'tmp-{w}-{i}.ttf'; t.save(p); tt.append(p)
m=Merger(options=Options(drop_tables=['vmtx','vhea','GSUB','GPOS','GDEF']))
font=m.merge(tt); font.save(f'merged-{w}.ttf')
# 남길 글자: KS X 1001 한글 2350자 + 앱 안의 모든 글자 + 영문·숫자·기호
chars=set(range(0x20,0x7f))|set(range(0xa0,0x100))|set(range(0x2000,0x206f))|set(range(0x3000,0x3040))|{0x2190,0x2192,0x2191,0x2193,0x25cf,0x25cb,0xb7,0x2715}
for b1 in range(0xb0,0xc9):
    for b2 in range(0xa1,0xff):
        try: chars.add(ord(bytes([b1,b2]).decode('euc-kr')))
        except: pass
for f in ['/home/user/minimal-phone-gh/public/app.js','/home/user/minimal-phone-gh/public/index.html']:
    chars|={ord(c) for c in open(f,encoding='utf-8').read()}
o=subset.Options(); o.flavor='woff2'; o.layout_features=['*']; o.name_IDs=['*']; o.notdef_outline=True
s=subset.Subsetter(o); s.populate(unicodes=sorted(chars)); s.subset(font)
font.flavor='woff2'; font.save(f'gowun-batang-{w}.woff2')
import os; print(w, os.path.getsize(f'gowun-batang-{w}.woff2')//1024,'KB', len(font.getBestCmap()))
