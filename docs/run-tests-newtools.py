import quickjs, sys, os
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ctx = quickjs.Context()
stub = """
globalThis.window = globalThis;
globalThis.document = {
  readyState: 'loading',
  addEventListener: function () {},
  getElementById: function () { return null; },
  querySelector: function () { return null; },
  querySelectorAll: function () { return []; },
  createElement: function () { return { style: {}, setAttribute: function () {}, appendChild: function () {} }; },
  documentElement: { getAttribute: function () { return 'light'; } }
};
globalThis.window.DT = {};
globalThis.console = { log: function (m) { globalThis.__log = (globalThis.__log || []).concat(String(m)); } };
"""
ctx.eval(stub)
for f in ['common.js','pet-calc.js','lotto.js','menu-roulette.js','mbti-test.js']:
    ctx.eval(open('assets/js/'+f, encoding='utf-8').read())
try:
    res = ctx.eval(open('docs/test-newtools-20261213.js', encoding='utf-8').read())
except Exception as e:
    res = 'EXC: ' + str(e)
print(res)
logs = ctx.eval('(globalThis.__log||[]).join("\\n")')
print(logs)
