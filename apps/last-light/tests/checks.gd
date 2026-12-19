extends RefCounted
const R=preload("res://logic/reasoning.gd")

static func unique(values):
	if values.is_empty(): return -1
	for v in values:
		if v!=values[0]: return -1
	return values[0]

static func value(items,op,v):
	var t=1 if op=="×" else 0
	for k in items: t=R.operation(t,op,v[k])
	return t

# No answer or rule labels are used. Reconstruct each missing item
# independently from the values exposed on the figure.
static func solve(q):
	var d=q.data
	var possible=[]
	match q.type:
		"chain":
			var h=d.hole
			var step=d.seq[2]-d.seq[3] if h==1 else d.seq[0]-d.seq[1]
			return d.seq[0]-step*h
		"sequence":
			return unique(R.sequence_answers(d.seq,d.hole))
		"pyramid":
			var k=d.hole
			for i in d.levels.size():
				if k<=i:
					if i+1<d.levels.size(): return d.levels[i+1][k]+d.levels[i+1][k+1]
					return d.levels[i-1][k-1]-d.levels[i][k-1] if k else d.levels[i-1][0]-d.levels[i][1]
				k-=i+1
		"machine":
			for m in 7:
				for k in range(-20,21):
					if R.machine(d.ins[0],m,k)!=d.outs[0] or R.machine(d.ins[1],m,k)!=d.outs[1]: continue
					if d.ins.size()==4 and R.machine(d.ins[2],m,k)!=d.outs[2]: continue
					if d.back:
						for x in 31:
							if R.machine(x,m,k)==d.outs[-1]: possible.append(x)
					else: possible.append(R.machine(d.ins[-1],m,k))
		"shapes":
			for a in range(1,13):
				for b in range(1,13):
					var v={"tri":a,"sq":b,"dot":0}
					var rows=d.rows
					if value(rows[0][0],rows[0][1],v)!=rows[0][2]: continue
					if value(rows[1][0],rows[1][1],v)!=rows[1][2]: continue
					for c in range(1,13):
						v.dot=c
						if rows.size()==3 or value(rows[2][0],rows[2][1],v)==rows[2][2]:
							possible.append(value(d.ask,d.op,v))
		"grid","triangle":
			var grid=q.type=="grid"
			var rows=d.rows.map(func(t):return R.grid_rules(t[0],t[1])) if grid else d.sets.map(R.triangle_rules)
			var mid=[d.rows[0][2],d.rows[1][2]] if grid else d.centres
			for i in rows[0].size():
				if rows[0][i]==mid[0] and rows[1][i]==mid[1]: possible.append(rows[2][i])
		"wheel":
			for op in ["+","×"]:
				var valid=true
				for w in d.wheels.slice(0,2):
					if R.operation(w[0],op,w[2])!=R.operation(w[1],op,w[3]): valid=false
				if valid:
					var w=d.wheels[-1]+d.wheels[-1]
					var h=d.hole
					var v=R.operation(w[h+1],op,w[h+3])
					possible.append(v-w[h+2] if op=="+" else v/w[h+2])
		"steps":
			var ops=d.ops.duplicate()
			if d.back: ops.reverse()
			var t=d.end if d.back else d.start
			for step in ops: t=R.operation(t,R.INVERSE[step[0]] if d.back else step[0],step[1])
			return int(t)
		"series":
			var s=d.shown
			var t=s[0]
			var total=0
			var i=0
			while i<25:
				total+=t
				i+=1
				if i==d.get("n",-1) or t==d.get("last",-1): return total
				t=t+s[1]-s[0] if s[1]-s[0]==s[2]-s[1] else t*s[1]/s[0]
		"shop":
			var cost=0
			for b in d.basket: cost+=d.price[b[0]]*b[1]
			return d.paid-cost if d.paid else cost
		"gears": return d.turns*d.ta/d.tc
		"balance":
			var moment=0
			for v in d.left: moment+=v[0]*v[1]
			return moment/d.d2
		"totals":
			var result=d.rows[d.hr]
			for i in 3:
				if i!=d.hc: result-=d.grid[d.hr][i]
			return result
	return unique(possible)

static func dial(g,i,want,base):
	for j in posmod(want-g.wheels[i],base): g.press(i)

static func follow(g):
	var m=g.mark()
	var note=g.note()
	var junior=g.tier=="junior"
	match g.kind:
		"clock":
			var parts=(note.trim_prefix("Set the hands to ").trim_suffix(".") if junior else m.substr(6)).split(":")
			var target=(g.data.romans.find(parts[0])*60+int(parts[1])+(0 if junior else 625))%720
			for i in posmod(target-g.minutes,720)/5: g.press(1)
		"skulls","stones":
			if junior:
				for ch in note:
					if ch in g.data.icons: g.press(g.data.icons.find(ch))
			elif g.kind=="skulls":
				for ch in m:
					if ch in g.data.icons: g.press((g.data.icons.find(ch)+1)%6)
			else:
				var mass=Array(m.split_floats(" "))
				for i in 4:
					var idx=mass.find(mass.min())
					g.press(idx)
					mass[idx]=INF
		"scales":
			if junior:
				for part in note.split(" "):
					if part.is_valid_int(): g.press(g.WEIGHTS.find(int(part)))
			else:
				for a in 6:
					for b in 6:
						for c in 6:
							if a!=b and b!=c and a!=c and 2*g.WEIGHTS[a]+g.WEIGHTS[b]+g.WEIGHTS[c]==g.goal:
								for i in [a,b,c]: g.press(i)
								return
		"bells":
			if junior:
				for word in note.substr(5).trim_suffix(".").split(" · "): g.press(g.data.names.find(word))
			else:
				for i in range(m.length()-1,-1,-1):
					if m[i]!=" ": g.press("IBJA".find(m[i]))
		"mirrors":
			for i in 4:
				if junior:
					if g.data.romans[i+1] in note.replace(",","").split(" "): g.press(i)
				elif g.wheels[i]%2!=g.target[i]: g.press(i)
		"gears","statues":
			for i in 4:
				if junior:
					if g.kind=="gears":
						var word=note.split("wheel ")[i+1].split(",")[0].split(" and")[0].split(" ",true,1)[1]
						for j in g.TIMES.find(word): g.press(i)
					else: dial(g,i,g.BEARINGS.find(note.split("face ")[1].trim_suffix(".").split(", ")[i]),4)
				elif g.kind=="gears": dial(g,i,"NESW".find(m.split("  ")[i])+2,4)
				else: dial(g,i,int(m.split("  ")[i].trim_suffix("°"))/90+1,4)
		"painting":
			var a=g.numerals()
			if not junior: a.reverse()
			for i in 3: dial(g,i,a[i],6)
		"key":
			if junior:
				for name in note.substr(5).split(",")[0].split(" + "): g.press(g.PARTS.find(name))
			else:
				var start=["BOW","SHAFT","BIT"].find(m.split(" ")[0])
				for i in 3: g.press((start+i)%3)
			var i=0
			for ch in (note if junior else m):
				if ch in g.data.dirs:
					dial(g,i,g.data.dirs.find(ch)+(0 if junior else 2),4)
					i+=1
