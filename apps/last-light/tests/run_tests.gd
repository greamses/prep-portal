extends SceneTree
const Story=preload("res://logic/story.gd")
const Maze=preload("res://logic/maze_layout.gd")
const Gate=preload("res://logic/puzzles.gd")
const Deck=preload("res://logic/reasoning.gd")
const Checks=preload("res://tests/checks.gd")
var data
var deck
var problems=0
var cases=0
var failed=false

func check(ok,where,detail=null):
	if ok or failed: return
	failed=true
	printerr("FAIL ",where," ",detail)
	quit(1)

func _initialize():
	call_deferred("run")

func run():
	data=Story.read(Story.DATA)
	var fixtures=Story.read("res://tests/fixtures.json")
	check(Story.fresh(0,91)==fixtures.run,"fresh")
	for f in fixtures.events: check(Story.encounter(data,f.level,f.gate,91)==f.value,"story",f)
	var prompts={}
	for level in 5:
		var puzzles=data.chapters[level].puzzles
		check(puzzles.size()==10 and puzzles.all(func(x):return puzzles.count(x)==1),"mechanisms")
		for gate in [1,6]:
			var talk=Story.encounter(data,level,gate,7)
			check(talk.lines.size()>=8 and talk.lines.all(func(l):return l[0] in ["you","her"] and l[1].length()>2),"dialogue")
		for gate in [3,7,9]:
			var ref=Story.encounter(data,level,gate,0)
			prompts[ref.question]=true
			for i in 3:
				var q=Story.encounter(data,level,gate,i<<gate)
				check(q.result and q.reason and q.choices.size()==3 and q.choices.all(func(x):return q.choices.count(x)==1) and q.choices[q.correct]==ref.choices[ref.correct],"choice")
			if gate!=7:
				var lines=Story.encounter(data,level,1 if gate==3 else 6,0).lines
				check(lines.any(func(l):return l[1]==ref.reason),"testimony")
		for gate in [0,2,4,5,8,10]: check(Story.encounter(data,level,gate,7)==null,"story timing")
	check(prompts.size()==15,"decision count")
	var g=Gate.new(data,"clock",1,0,"junior")
	for bell in range(0,720,5):
		g.bell=bell
		for i in 144:
			var t=(185+5*i)%720
			check(g.minutes==t and g.clock(t,false)=="%d:%02d"%[(t/60+11)%12+1,t%60] and g.correct()==(t==(bell+625)%720),"clock")
			g.press(1)
		g.press(0)
		check(g.minutes==245,"hour")
		g.reset()
	print("Clock and conversations passed")
	for f in fixtures.mazes:
		var m=Maze.new(f.size).generate(f.seed)
		check(m.cuts==f.cuts and cells(m)==f.path and walls(m)==f.walls,"JS layout",f.seed)
		var shift=m.reshuffle(m.first[1],f.seed)
		var other=Maze.new(f.size).generate(f.seed,shift)
		check(cells(other)==f.shift and walls(other)==f.changed,"JS reshuffle",f.seed)
	for size in Maze.SIZES:
		for seed_value in range(1,101):
			var m=Maze.new(size).generate(seed_value)
			var small=Maze.new(7+Maze.SIZES.find(size))
			check(m.path.size()-1==10*small.original(Story.RandomSource.new(seed_value)),"distance")
			check(m.path[1]==size and m.cuts.size()==10 and m.cuts.all(func(c):return m.cuts.count(c)==1),"cuts")
			var anchor=m.first[1]
			var other=Maze.new(size).generate(seed_value,m.reshuffle(anchor,seed_value))
			check(other.cuts==m.cuts and other.path.size()==m.path.size() and other.path.slice(0,anchor+2)==m.path.slice(0,anchor+2),"checkpoint")
			for maze in [m,other]:
				verify_maze(maze)
				if failed:return
	print("500 layouts and reshuffles passed")
	deck=Deck.new(data)
	for f in fixtures.locks: lock_test(f)
	for f in fixtures.gates: gate_test(f)
	if failed: return
	var file=FileAccess.open("res://tests/oracle.ndjson",FileAccess.READ)
	if file:
		deck=Deck.new(data)
		problems=0
		cases=0
		while file.get_position()<file.get_length():
			var item=Story.integers(JSON.parse_string(file.get_line()))
			if item.has("q"): lock_test(item)
			else: gate_test(item)
			if failed: return
		check(problems==12000 and cases==9000,"coverage")
	elif OS.has_environment("CI"): check(false,"missing JS oracle")
	if failed:return
	print("PASS ",problems," questions, ",cases," gate solutions")
	quit(0)

func walls(m):
	var s=""
	for mask in m.grid: s+="%x"%mask
	return s

func cells(m):
	return m.path.map(func(p):return [p/m.size,p%m.size])

func verify_maze(m):
	var n=m.size
	check(m.solution()==m.path,"solution")
	for i in m.grid.size():
		var mask=m.grid[i]
		if (mask&1)!=(1 if i<n else (m.grid[i-n]>>2)&1) or (mask&2)!=(2 if i%n==n-1 else (m.grid[i+1]>>2)&2):
			check(false,"wall",i)
		if (i%n==0 and not mask&8) or (i>=n*n-n and not mask&4): check(false,"outer wall")
	for i in range(1,m.path.size()):
		var a=m.path[i-1]
		var b=m.path[i]
		if abs(a%n-b%n)+abs(a/n-b/n)!=1: check(false,"nonadjacent route")
	for i in m.cuts:
		m.wall(m.path[i],m.path[i+1],true)
		check(m.solution().is_empty(),"seal bypass")
		m.wall(m.path[i],m.path[i+1],false)

func lock_test(f):
	var q=deck.question(f.seed,f.q.tier)
	check(q==f.q,"JS question "+str(problems),[q,f.q])
	check(q.choices.size()==4 and q.choices.all(func(x):return q.choices.count(x)==1) and q.answer in q.choices,"choices")
	check(str(Checks.solve(q))==q.answer,"diagram",q)
	problems+=1

func gate_test(f):
	for i in 3:
		var g=Gate.new(data,f.kind,f.seed,f.index,["junior","middle","senior"][i])
		check(g.c==f.c and g.mark()==f.mark and g.note()==f.notes[i],"JS note",[f,g.note()])
		var q=g.question(deck)
		var wrong=(q.choices.find(str(Checks.solve(q)))+1)%4
		check(not g.unlocked and not g.answer(q,wrong),"premature note")
		q=g.question(deck)
		var chosen=q.choices.find(str(Checks.solve(q)))
		check(chosen>=0 and g.answer(q,chosen),"keeper lock",q)
		Checks.follow(g)
		check(g.correct(),"rejected gate",[f,g.tier,g.note(),g.wheels,g.selected])
		cases+=1
