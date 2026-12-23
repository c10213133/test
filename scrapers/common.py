import os
LB=os.path.expanduser('~/lb')
L=LB+'/syslibs/root/usr/lib/x86_64-linux-gnu'
if L not in os.environ.get('LD_LIBRARY_PATH',''): os.environ['LD_LIBRARY_PATH']=L+':'+os.environ.get('LD_LIBRARY_PATH','')
import json as _json
KEEP_TABS = _json.load(open(LB + '/work/keep_tabs.json')) if os.path.exists(LB + '/work/keep_tabs.json') else ['dec', 'xmas', 'ny', 'jan']
UA='Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
def new_context(p):
    b=p.chromium.launch(channel=os.environ.get('PW_CHANNEL') or None,args=['--disable-blink-features=AutomationControlled'])
    c=b.new_context(locale='zh-TW',timezone_id='Asia/Taipei',user_agent=UA,viewport={'width':1280,'height':900},
                    extra_http_headers={'Accept-Language':'zh-TW,zh;q=0.9,en;q=0.8'})
    return b,c
