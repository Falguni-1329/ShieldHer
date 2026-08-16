import re

html = open('web/index.html', encoding='utf-8').read()
ids = re.findall(r'id=["\']([^"\']+)["\']', html)
screen_ids = [i for i in ids if 'screen' in i]
print("All Screen IDs in web/index.html:")
for s in screen_ids:
    print(f" - {s}")
