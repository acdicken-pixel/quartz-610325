"""sub(path, old, new): exact replacement that keeps the file's line endings (CRLF files)."""
def sub(path, old, new, count=1):
    s = open(path, encoding='utf8', newline='').read()
    if '\r\n' in s: old, new = old.replace('\r\n', '\n').replace('\n', '\r\n'), new.replace('\r\n', '\n').replace('\n', '\r\n')
    assert s.count(old) == count, (path, old[:80], s.count(old))
    open(path, 'w', encoding='utf8', newline='').write(s.replace(old, new))
