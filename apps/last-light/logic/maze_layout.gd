extends RefCounted

const Story = preload("res://logic/story.gd")
# Use row-major cell ids internally. The four bits are north, east, south, west.
const SIZES = [23,27,29,33,35]
var size: int
var grid = []
var path = []
var cuts = []
var first = [0]
var marks = []

func _init(side):
	size = side
	grid.resize(size*size)
	grid.fill(15)

func wall(a,b,closed):
	var d = [ -size, 1, size, -1 ].find(b-a)
	var f = 1 << d
	var r = 1 << ((d+2)%4)
	grid[a] = grid[a] | f if closed else grid[a] & ~f
	grid[b] = grid[b] | r if closed else grid[b] & ~r

func solution():
	var parent = []
	parent.resize(grid.size())
	parent.fill(-1)
	parent[0] = 0
	var stack = [0]
	var offsets = [-size,1,size,-1]
	while not stack.is_empty():
		var p = stack.pop_back()
		if p == grid.size()-1:
			var route = [p]
			while p:
				p = parent[p]
				route.append(p)
			route.reverse()
			return route
		for i in 4:
			if not (grid[p] & (1<<i)):
				var q = p + offsets[i]
				if parent[q] < 0:
					parent[q] = p
					stack.append(q)
	return []

func original(r):
	var visited = {0:true}
	var stack = [0]
	while visited.size() < grid.size():
		var p = stack.back()
		var ns = []
		if p >= size and not visited.has(p-size): ns.append(p-size)
		if p%size+1 < size and not visited.has(p+1): ns.append(p+1)
		if p+size < grid.size() and not visited.has(p+size): ns.append(p+size)
		if p%size > 0 and not visited.has(p-1): ns.append(p-1)
		if ns.is_empty():
			stack.pop_back()
		else:
			var q = ns[-1] if visited.size()==1 else r.pick(ns)
			wall(p,q,false)
			stack.append(q)
			visited[q] = true
	return solution().size()-1

func detour(r, distance):
	path = [0,size]
	var used = {0:true}
	used[size] = true
	var y = 1
	var x = 0
	while y < size-1 or x < size-1:
		if y == size-1 or (x<size-1 and r.next()<0.5):
			x += 1
		else:
			y += 1
		path.append(y*size+x)
		used[path[-1]] = true
	while path.size()-1 < distance:
		var order = range(1,path.size()-1)
		for j in range(order.size()-1,0,-1):
			var k = r.draw(0,j)
			var tmp = order[k]
			order[k] = order[j]
			order[j] = tmp
		var insert = {}
		for i in order:
			var a = path[i]
			var b = path[i+1]
			var s = 1 if r.next()<0.5 else -1
			for d in [s,-s]:
				var dy = d*(b%size-a%size)
				var dx = d*(b/size-a/size)
				if a%size+dx<0 or a%size+dx>=size or b%size+dx<0 or b%size+dx>=size:
					continue
				var u = a+dy*size+dx
				var v = b+dy*size+dx
				if u<0 or v<0 or u>=grid.size() or v>=grid.size() or used.has(u) or used.has(v):
					continue
				used[u]=true
				used[v]=true
				insert[i]=[u,v]
				break
			if used.size()==distance+1:
				break
		if insert.is_empty():
			break
		var expanded = []
		for i in path.size():
			expanded.append(path[i])
			if insert.has(i): expanded.append_array(insert[i])
		path = expanded

func generate(seed_value, shift={}):
	var r = Story.RandomSource.new(seed_value)
	var small = get_script().new(7+SIZES.find(size))
	var distance = small.original(r)*10
	for trial in 12:
		detour(r,distance)
		if path.size()==distance+1: break
	if path.size()!=distance+1:
		path = range(0,size*size,size)
		var extra = (distance-2*(size-1))/2
		for x in range(1,size,2):
			var h = mini(size-1,extra)
			extra -= h
			for y in range(size-1,size-2-h,-1): path.append(y*size+x)
			for y in range(size-1-h,size): path.append(y*size+x+1)
	if not shift.is_empty():
		if shift.route.size()==path.size(): path = shift.route
		r = Story.RandomSource.new(seed_value+shift.count*7919)
	var fringe = path.duplicate()
	var seen = {}
	for p in path: seen[p]=true
	for i in range(1,path.size()): wall(path[i-1],path[i],false)
	while not fringe.is_empty():
		var i = r.draw(0,fringe.size()-1)
		var p = fringe[i]
		var ns = []
		if p+size<grid.size() and not seen.has(p+size): ns.append(p+size)
		if p>=size and not seen.has(p-size): ns.append(p-size)
		if p%size<size-1 and not seen.has(p+1): ns.append(p+1)
		if p%size>0 and not seen.has(p-1): ns.append(p-1)
		if ns.is_empty():
			fringe[i]=fringe[-1]
			fringe.pop_back()
		else:
			var q = r.pick(ns)
			seen[q]=true
			wall(p,q,false)
			fringe.append(q)
	for i in 10:
		cuts.append(roundi(distance*(i+1)/11.0))
		first.append(cuts[-1]+1)
	return self

func reshuffle(anchor, seed_value, count=1):
	var r = Story.RandomSource.new(seed_value+count*65537)
	var route = path.duplicate()
	var occupied = {}
	for p in path: occupied[p]=true
	for i in range(maxi(2,anchor+2),route.size()-1):
		var a = route[i-1]
		var b = route[i+1]
		if a/size==b/size or a%size==b%size or r.next()<0.16: continue
		var other = a+b-route[i]
		if occupied.has(other): continue
		occupied.erase(route[i])
		occupied[other]=true
		route[i]=other
	return {"route":route,"count":count}

# Checkpoints sit two cells past the web hazard slots, even before traps ship.
func milestones(anchor):
	marks.clear()
	var i = 7
	while i < path.size()-5:
		var p = path[i]
		if abs(anchor-i)<2 or i==cuts[4]+4 or cuts.any(func(c):return i>=c-4 and i<=c+3) or path[i-1]+path[i+1]!=2*p:
			i+=1
			continue
		var mask = 5 if abs(path[i+1]-p)==1 else 10
		if marks.size()%4==3 and (grid[p]&mask)!=mask:
			i+=1
			continue
		marks.append(i+2)
		i+=13
