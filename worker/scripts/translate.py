"""Translate an api/ source file (Express + Mongoose, CommonJS) into the Worker's style:
ES modules, M.<Model> over D1, string ids. Layout follows the original port (imports stay
where the requires were, multi-line destructuring stays multi-line) so 3-way merges line up.
Mechanical only: what it cannot translate is left in place and reported on stderr.

  python3 translate.py <api_models_dir> <path under src, e.g. controllers/x.js>  < in.js  > out.js
"""
import os, re, sys

models_dir, rel = sys.argv[1], sys.argv[2]
src = sys.stdin.read()
depth = rel.count("/")
up = "../" * depth if depth else "./"

model_name = {}
for f in os.listdir(models_dir):
    if f.endswith(".js"):
        text = open(os.path.join(models_dir, f)).read()
        m = re.search(r'mongoose\.model\(\s*["\']([^"\']+)["\']\s*,', text) or re.search(r'model\(\s*["\']([^"\']+)["\']\s*,', text)
        if m: model_name[f[:-3]] = m.group(1)

notes, model_vars = [], {}
js = lambda s: s if s.endswith((".js", ".cjs", ".json")) or not s.startswith(".") else s + ".js"
as_named = lambda inner: re.sub(r"(\b\w+)\s*:\s*(\w+\b)", r"\1 as \2", inner)

REQ_MODEL = re.compile(r'^\s*const\s+(\w+)\s*=\s*require\(\s*["\']((?:\.\.?/)+models/([^"\']+?))(?:\.js)?["\']\s*\)\s*;?\s*$')
REQ_MONGOOSE = re.compile(r'^\s*const\s+(\{\s*default\s*:\s*mongoose\s*\}|mongoose|\{\s*Types\s*\})\s*=\s*require\(["\']mongoose["\']\)\s*;?\s*$')
REQ_ROUTER = re.compile(r'^\s*const\s+router\s*=\s*require\(["\']express["\']\)\.Router\(\)\s*;?\s*$')
REQ_NAMED1 = re.compile(r'^(\s*)const\s+\{([^}]*)\}\s*=\s*require\(\s*["\']([^"\']+)["\']\s*\)\s*;?\s*$')
REQ_DEFAULT = re.compile(r'^(\s*)const\s+(\w+)\s*=\s*require\(\s*["\']([^"\']+)["\']\s*\)\s*;?\s*$')
REQ_NAMED_END = re.compile(r'^(\s*)\}\s*=\s*require\(\s*["\']([^"\']+)["\']\s*\)\s*;?\s*$')

lines, out, i, router = src.split("\n"), [], 0, False
while i < len(lines):
    line = lines[i]
    m = REQ_MODEL.match(line)
    if m and os.path.basename(m.group(3)) in model_name:
        model_vars[m.group(1)] = model_name[os.path.basename(m.group(3))]; i += 1; continue
    if REQ_MONGOOSE.match(line): i += 1; continue
    if REQ_ROUTER.match(line): router = True; i += 1; continue
    m = REQ_NAMED1.match(line)
    if m: out.append(f'{m.group(1)}import {{{as_named(m.group(2))}}} from "{js(m.group(3))}";'); i += 1; continue
    if re.match(r'^\s*const\s+\{\s*$', line):            # multi-line destructuring require
        j = i + 1
        while j < len(lines) and not lines[j].lstrip().startswith("}"): j += 1
        if j < len(lines) and REQ_NAMED_END.match(lines[j]):
            e = REQ_NAMED_END.match(lines[j])
            out.append(line.replace("const {", "import {", 1))
            out += [as_named(l) for l in lines[i + 1:j]]
            out.append(f'{e.group(1)}}} from "{js(e.group(2))}";'); i = j + 1; continue
    m = REQ_DEFAULT.match(line)
    if m: out.append(f'{m.group(1)}import {m.group(2)} from "{js(m.group(3))}";'); i += 1; continue
    out.append(line); i += 1

if router:                                                # const router = Router(); after the imports
    last = max([k for k, l in enumerate(out) if re.match(r'^\s*(import\b|\} from )', l)], default=-1)
    out[last + 1:last + 1] = ["", "const router = Router();"] if last >= 0 else ["const router = Router();"]
body = "\n".join(out)

def inline(m):
    base = os.path.basename(m.group(1)); return f"M.{model_name[base]}" if base in model_name else m.group(0)
body = re.sub(r'require\(\s*["\'](?:\.\.?/)+models/([^"\']+?)(?:\.js)?["\']\s*\)', inline, body)
for var, name in model_vars.items():
    body = re.sub(rf'(?<![\w.$]){re.escape(var)}\.', f"M.{name}.", body)
    if re.search(rf'new\s+{re.escape(var)}\s*\(', body): notes.append(f"new {var}(...)")
body = re.sub(r'mongoose\.Types\.ObjectId\.isValid\(', "isId(", body)
body = re.sub(r'mongoose\.isValidObjectId\(', "isId(", body)
body = re.sub(r'new\s+mongoose\.Types\.ObjectId\(', "String(", body)
body = re.sub(r'mongoose\.Types\.ObjectId\(', "String(", body)
body = re.sub(r'process\.env\.', "env().", body)
body = re.sub(r'^exports\.(\w+)\s*=', r'export const \1 =', body, flags=re.M)
body = re.sub(r'^module\.exports\.(\w+)\s*=', r'export const \1 =', body, flags=re.M)
body = re.sub(r'^module\.exports\s*=\s*router\s*;?', "export default router;", body, flags=re.M)
m = re.search(r'^module\.exports\s*=\s*\{([^}]*)\}\s*;?', body, flags=re.M)
if m and all(re.fullmatch(r'\w+', p.strip()) for p in m.group(1).split(",") if p.strip()):
    body = body[:m.start()] + "export {" + m.group(1) + "};" + body[m.end():]
m = re.search(r'^module\.exports\s*=\s*(\w+)\s*;?\s*$', body, flags=re.M)
if m: body = body[:m.start()] + f"export default {m.group(1)};" + body[m.end():]

for pat, msg in [(r'(?<![\w.])mongoose\b', "mongoose left"), (r'\.save\(\s*\)', ".save() calls"), (r'module\.exports|(?<![\w.])exports\.', "exports left"), (r'\brequire\(', "require left"), (r'(?<![\w.])exports\.\w+\(', "calls own exports.x()")]:
    if re.search(pat, body): notes.append(msg)

head = []
ctx = [n for n in ("M", "env") if re.search(rf'(?<![\w.]){n}(\.|\(\))', body)]
if ctx: head.append(f'import {{ {", ".join(ctx)} }} from "{up}context.js";')
if re.search(r'(?<![\w.])isId\(', body): head.append(f'import {{ isId }} from "{up}db/cast.js";')
if router: head.insert(0, f'import {{ Router }} from "{up}http.js";')
lead = re.match(r'^((?:[ \t]*//[^\n]*\n|[ \t]*/\*.*?\*/[ \t]*\n)*)', body, flags=re.S).group(1)
rest = body[len(lead):]
sys.stdout.write(lead + ("\n".join(head) + "\n" if head else "") + rest)
for n in dict.fromkeys(notes): sys.stderr.write(f"NOTE {rel}: {n}\n")
