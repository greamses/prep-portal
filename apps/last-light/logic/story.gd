extends RefCounted

const DATA = "res://content/story.json"
const SAVE = "user://save.json"

class RandomSource:
	var n: int
	func _init(seed_value):
		n = int(seed_value) & 0xffffffff

	func next() -> float:
		n = (n * 1664525 + 1013904223) & 0xffffffff
		return n / 4294967296.0

	func draw(lo, hi):
		return lo + floori(next() * (hi - lo + 1))

	func pick(a):
		return a[draw(0, a.size() - 1)]

	func mix(a):
		var pairs = []
		for v in a:
			pairs.append([next(), v])
		pairs.sort_custom(func(x, y): return x[0] < y[0])
		return pairs.map(func(x): return x[1])

# JSON numbers are doubles in Godot. No fractional numbers in the save format.
static func integers(v):
	if v is Array:
		for i in v.size():
			v[i] = integers(v[i])
	elif v is Dictionary:
		for k in v:
			v[k] = integers(v[k])
	elif v is float:
		return int(v)
	return v

static func read(path):
	if not FileAccess.file_exists(path):
		return null
	return integers(JSON.parse_string(FileAccess.get_file_as_string(path)))

static func fresh(level, seed_value):
	return {"level":level,"seed":seed_value,"seals":10,"misses":0,"gate":0,"health":100,
		"heals":2,"arrows":6,"loot":[],"notes":[],"freed":[],"weapon":"Recurve","hero":"Erika","bow":true}

static func save(book,path=SAVE):
	var f = FileAccess.open(path+".tmp", FileAccess.WRITE)
	if not f:
		return false
	f.store_string(JSON.stringify(book))
	f.flush()
	var ok = f.get_error() == OK
	f.close()
	return ok and DirAccess.rename_absolute(path+".tmp", path) == OK

static func encounter(data, level, gate, seed_value):
	var a = data.accounts[level][0 if gate < 5 else 1]
	if gate in [1,6]:
		return {"title":a[0],"lines":a[1]}
	if gate not in [3,7,9]:
		return null
	var riddle = gate == 7
	var q = data.riddles[level] if riddle else [a[2]] + a[3]
	var shift = (((seed_value & 0xffffffff) >> gate) + level + gate) % 3
	return {"title":"The whispering stone" if riddle else "A choice in the dark",
		"question":q[0],"choices":[q[1+shift],q[1+(shift+1)%3],q[1+(shift+2)%3]],
		"correct":(3-shift)%3, "result":"The whisper dies away. A vial drops into your palm." if riddle else a[4],
		"reason":q[1] if riddle else a[5]}

static func cages(data, level, first):
	var result = []
	var ids = data.roster[level]
	for i in ids.size():
		result.append([ids[i], first[i*5]+3])
	return result
