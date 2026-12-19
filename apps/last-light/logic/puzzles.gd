extends RefCounted

const Story=preload("res://logic/story.gd")
const WEIGHTS=[1,2,3,5,8,13]
const PARTS=["Bow","Shaft","Bit"]
const BEARINGS=["north","east","south","west"]
const TIMES=["never","once","twice","3 times"]
var data
var kind
var c
var tier
var wheels
var selected
var joined
var minutes
var bell
var goal
var target
var weights
var quiz_seed
var unlocked=false

func _init(content, mechanism, seed_value, index, grade):
	data=content
	kind=mechanism
	tier=grade
	var rng=Story.RandomSource.new(seed_value+41*index)
	c=[]
	quiz_seed=3
	for i in 6:
		c.append(rng.draw(0,59))
		quiz_seed=(quiz_seed*61+c[-1])&0xffffffff
	weights=range(6).map(func(i):return 6*(c[i]%14)+i+11)
	goal=12+c[2]%8
	bell=((c[0]+1)%12)*60+c[1]%12*5
	target=[]
	match kind:
		"stones":
			var order=range(6)
			order.sort_custom(func(i,j):return weights[i]<weights[j])
			target=order.slice(0,4)
		"skulls","painting": target=c.slice(0,3).map(func(v):return v%6)
		"bells","key": target=c.slice(0,5 if kind=="bells" else 3).map(func(v):return v%4)
		"mirrors": target=c.slice(0,4).map(func(v):return v%2)
		"gears","statues": target=c.slice(0,4).map(func(v):return v%4)
	reset()

func reset():
	wheels=[2,1,3,2]
	selected=[]
	joined=false
	minutes=185

func clock(v,roman=true):
	var hour=v/60
	return "%s:%02d"%[data.romans[hour] if roman else str(12 if hour==0 else hour),v%60]

func mark():
	var a=target.duplicate()
	match kind:
		"clock": return "BELL  "+clock(bell)
		"skulls": return "   ".join(a.map(func(i):return data.icons[(i+5)%6]))
		"bells":
			a.reverse()
			return "  ".join(a.map(func(i):return data.names[i][0]))
		"scales": return "2 : 1  /  III"
		"statues": return "  ".join(a.map(func(i):return str(((i+3)%4)*90)+"°"))
		"stones": return " ".join(weights.map(func(v):return str(v)))
		"gears": return "  ".join(a.map(func(i):return "NESW"[(i+2)%4]))
		"mirrors": return "I ↝ II ↝ III ↝ IV"
		"painting": return "III   II   I"
		"key": return PARTS[c[3]%3].to_upper()+"  /  "+" ".join(a.map(func(i):return data.dirs[(i+2)%4]))

func presses(base):
	var result=[]
	var prev=0
	for i in 4:
		prev=posmod(target[i]-[2,1,3,2][i]+prev,base)
		result.append(prev)
	return result

func triple():
	for a in 6:
		for b in 6:
			for d in range(b+1,6):
				if a!=b and a!=d and 2*WEIGHTS[a]+WEIGHTS[b]+WEIGHTS[d]==goal:
					return [a,b,d]
	return []

func note():
	if tier=="senior": return data.cryptic[kind]
	if tier=="middle": return data.rules[kind]+'<span class="etch-copy">'+mark()+'</span>'
	match kind:
		"clock": return "Set the hands to "+clock((bell+625)%720)+"."
		"skulls": return "Press "+"  ".join(target.map(func(i):return data.icons[i]))+" from left to right."
		"scales": return "Put the %d oz weight on first (it counts twice), then %d oz and %d oz."%triple().map(func(i):return WEIGHTS[i])
		"bells": return "Ring "+" · ".join(target.map(func(i):return data.names[i]))+"."
		"mirrors":
			var ps=presses(2)
			var names=[]
			for i in 4:
				if ps[i]: names.append(data.romans[i+1])
			if names.is_empty(): return "The mirrors are already lined up. Turn the handle."
			return "Pull lever"+("s " if names.size()>1 else " ")+", ".join(names)+" once each, from left to right."
		"statues": return "From left to right the guards face "+", ".join(target.map(func(i):return BEARINGS[i]))+"."
		"stones": return "Set the stones "+"  ".join(target.map(func(i):return data.icons[i]))+" in that order."
		"gears": return "Turn wheel I %s, wheel II %s, wheel III %s and wheel IV %s, in that order."%presses(4).map(func(i):return TIMES[i])
		"painting": return "Hold the lantern over the canvas. Set the dials to the numbers you see, from left to right."
		"key": return "Join "+" + ".join(range(3).map(func(i):return PARTS[(c[3]+i)%3]))+", then turn the teeth to "+"  ".join(target.map(func(i):return data.dirs[i]))+"."

func numerals():
	var a=target.duplicate()
	if tier!="junior": a.reverse()
	return a

func mass():
	var total=0
	for i in selected.size(): total+=WEIGHTS[selected[i]]*(2 if i==0 else 1)
	return total

func question(deck):
	var q=deck.question(quiz_seed,tier)
	quiz_seed+=1
	return q

func answer(q,choice):
	unlocked=q.choices[choice]==q.answer
	return unlocked

func press(i):
	if kind=="clock":
		minutes=(minutes+(60 if i==0 else 5))%720
	elif kind=="key" and not joined:
		if i==(c[3]+selected.size())%3: selected.append(i)
		else: selected.clear()
		joined=selected.size()==3
	elif kind in ["stones","skulls","bells"]:
		if selected.size()==target.size(): selected.clear()
		selected.append(i)
	elif kind=="scales":
		if selected.has(i): selected.erase(i)
		else: selected.append(i)
	else:
		wheels[i]+=1
		if kind in ["mirrors","gears"] and i<3:
			wheels[i+1]=posmod(wheels[i+1]-1,4)

func correct():
	match kind:
		"clock": return (minutes+95)%720==bell
		"skulls","stones","bells": return selected==target
		"scales": return selected.size()==3 and mass()==goal
		"key":
			if not joined: return false
	var m=2 if kind=="mirrors" else 6 if kind=="painting" else 4
	for i in target.size():
		if wheels[i]%m!=target[i]: return false
	return true
