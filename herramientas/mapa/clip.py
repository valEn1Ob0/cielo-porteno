import json
d=json.load(open('node_modules/@geo-maps/earth-lands-10m/map.geo.json'))
print(d['type'],d.keys())
def geoms(d):
    if d['type']=='GeometryCollection':
        for g in d['geometries']: yield from geoms(g)
    elif d['type']=='FeatureCollection':
        for f in d['features']: yield from geoms(f['geometry'])
    elif d['type']=='Feature': yield from geoms(d['geometry'])
    else: yield d
B=(-58.62,-34.76,-58.22,-34.44)
out=[]
for g in geoms(d):
    ps=[g['coordinates']] if g['type']=='Polygon' else g['coordinates']
    for p in ps:
        for r in p:
            c=[(i,q) for i,q in enumerate(r) if B[0]<q[0]<B[2] and B[1]<q[1]<B[3]]
            if c:
                print(len(r),len(c),c[0],c[-1]); out.append([q for i,q in c])
json.dump(out,open('coast.json','w'))
