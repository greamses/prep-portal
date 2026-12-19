extends Node3D
const Story=preload("res://logic/story.gd")
const Layout=preload("res://logic/maze_layout.gd")
const Gate=preload("res://logic/puzzles.gd")
const Deck=preload("res://logic/reasoning.gd")
const World=preload("res://world_builder.gd")
const Screen=preload("res://ui/screen.gd")

var ui
var data
var book
var run
var deck
var world
var mode="title"
var target
var seconds
var gate
var quiz
var coffer_seed
var interact
var stick=Vector2.ZERO
var move_id=-1
var view_id=-1
var energy=100.0
var rest=0.0
var exhausted=false
var testing=false
var turn_delta=0.0
var guard=0.0

func _ready():
	# boot.gd mounted any update before loading this script.
	var updated=get_meta("updated",false)
	var updates=get_meta("updates") if has_meta("updates") else null
	if updates:
		updates.app_needed.connect(app_notice)
		updates.staged.connect(func():
			if mode=="title": ui.text("Update downloaded. It applies next time you open the game.",240,560,800,36,19,ui.GOLD))
	data=Story.read(Story.DATA)
	ui=Screen.new()
	add_child(ui)
	book=Story.read(Story.SAVE) if not testing else null
	if not (book is Dictionary and book.has("run") and book.run is Dictionary and book.run.has("seed")):
		book={"grade":"junior","unlocked":0,"run":{},"endings":[]}
	title()
	if updated: ui.text("Content updated",330,615,620,40,21,ui.GOLD)

func change(state):
	mode=state
	move_id=-1
	view_id=-1
	stick=Vector2.ZERO
	turn_delta=0.0

func title():
	change("title")
	if world:
		world.hide()
		world.queue_free()
		world=null
	ui.cover(not book.run.is_empty() and not book.run.get("finished",false),grades,restore,guide)
	var updates=get_meta("updates") if has_meta("updates") else null
	if updates and updates.needs_app: app_notice()

# Only shown when an update needs a newer app shell than this install.
func app_notice():
	if mode!="title": return
	var updates=get_meta("updates")
	ui.button("new","Get the new version of the app",598,620,84,84,func():OS.shell_open(updates.APP_URL),true,true)

func guide():
	change("guide")
	ui.guide(title)

func journal():
	if mode!="live": return
	change("journal")
	var entry=data.chapters[0].note
	if run.gate in run.notes and run.gate<10:
		create_gate()
		entry=ui.readable(gate.note(),gate)
	ui.card("The Awakening  /  %d of 2 prisoners freed"%run.freed.size(),"Field journal",entry,[["back","Return",resume,true]])

func grades():
	change("grades")
	ui.grades(data,choose,title,book.get("grade","senior"))

func choose(grade,hero="Ninja"):
	change("intro")
	book.grade=grade
	ui.card("Chapter 1 / 5",data.chapters[0].title,data.chapters[0].line,[
		["enter","Enter",new_run.bind(grade,randi(),hero),true],["back","Back",grades]])

func new_run(grade,seed_value,hero="Ninja"):
	run=Story.fresh(0,seed_value)
	run.merge({"grade":grade,"anchor":0,"lost":[]})
	run.hero=hero
	run.weapon="Sword" if hero=="Maria" else "Steel stars"
	book.grade=grade
	deck=Deck.new(data)
	checkpoint()
	restore()

func persist():
	if not testing: ui.save_error=not Story.save(book)

func checkpoint():
	book.run=run.duplicate(true)
	book.decks=deck.decks.duplicate(true)
	book.last=deck.last.duplicate()
	book.figures=deck.seen.keys()
	persist()

func restore():
	if world:
		world.hide()
		world.queue_free()
	run=book.run.duplicate(true)
	deck=Deck.new(data)
	deck.decks=book.get("decks",{}).duplicate(true)
	deck.last=book.get("last",{}).duplicate()
	for key in book.get("figures",[]): deck.seen[key]=true
	energy=100.0
	rest=0.0
	exhausted=false
	var maze=Layout.new(data.chapters[0].size).generate(run.seed,run.get("shift",{}))
	maze.milestones(run.anchor)
	ui.hero=run.get("hero","Ninja")
	world=World.new()
	add_child(world)
	world.build(maze,run,{"cages":Story.cages(data,0,maze.first)})
	reset_time()
	if run.get("pendingStory",false): story()
	else: resume()

func reset_time():
	var maze=world.maze
	var anchor=maxi(maze.first[run.gate],run.anchor)
	var end=maze.cuts[run.gate] if run.gate<10 else maze.path.size()-1
	target=end
	for mark in maze.marks:
		if mark>anchor and mark<end:
			target=mark
			break
	seconds=ceilf(15+2.6*(target-anchor)+(45 if target==end and run.gate<10 else 0))

func resume():
	change("live")
	ui.hud(pause_game,use,heal,journal,world,run,move.bind("jump"),move.bind("roll"))
	nearby()
	hud()
	tick_label()

func hud():
	ui.vitals.size.x=272*run.health/100.0
	ui.supply.text=run.get("hero","Ninja")+"  ·  %d / 10 seals  ·  %d / 2 freed"%[run.gate,run.freed.size()]
	ui.heals.text=str(run.heals)

func heal():
	if mode=="live" and run.heals and run.health<100:
		run.heals-=1
		run.health=mini(100,run.health+45)
		hud()

func move(kind):
	var cost={"jump":8.0,"roll":18.0}[kind]
	if mode=="live" and energy>=cost and world.act(kind):
		energy-=cost
		rest=0.6

# A trap hit costs health and throws the hero back to safe ground.
func wounded(hurt):
	guard=1.6
	run.health=maxi(0,run.health-hurt[1])
	hud()
	ui.flash({"spikes":"Spikes!","pit":"You fell!","wall":"Spikes from the wall!","drop":"The ceiling dropped!"}[hurt[0]]+"   -"+str(hurt[1]))
	if hurt[2]>=0:
		# Pits and path traps: back to the cell two before the trap.
		world.hero.position=world.point(maxi(0,hurt[2]-2))
	else:
		# Seal spikes: pushed back one cell along the path.
		var here=world.path_index(world.hero.position)
		if here>0: world.hero.position=world.hero.position.move_toward(world.point(here-1),1.6)
	if run.health<=0: lost(false)

func pause_game():
	if mode!="live": return
	change("pause")
	ui.card("Checkpoint  /  "+str(run.gate)+" seals","The Awakening",data.chapters[0].note,[
		["play","Resume",resume,true],["reset","Restart checkpoint",restore],["home","Title",title]])

func nearby():
	var p=world.hero.position
	interact=Callable()
	var prompt=""
	for a in world.party:
		if not a.rescued and a.at.distance_to(p)<1.96:
			prompt="Talk"
			interact=prisoner.bind(a)
			break
	if not prompt and run.gate<10:
		var i=run.gate
		if world.doors[i].at.distance_to(p)<1.93:
			prompt="Examine seal"
			interact=open_gate
		elif not i in run.loot and world.chests[i].at.distance_to(p)<1.65:
			prompt="Open coffer"
			interact=open_chest
	ui.ready_action(not prompt.is_empty())
	if prompt and ui.action.tooltip_text!=prompt:
		ui.set_icon(ui.action,{"Talk":"talk","Examine seal":"seal","Open coffer":"chest"}[prompt],prompt)
	elif not prompt and not ui.action.tooltip_text.begins_with("Nothing"):
		ui.set_icon(ui.action,"seal","Nothing to use here")

func use():
	if mode=="live" and interact.is_valid(): interact.call()

func prisoner(a,reply=false):
	change("talk")
	var info=data.inmates[a.id]
	var choices=[["unlock","Open cage",release.bind(a),true],["back","Leave",resume]]
	if not reply: choices.push_front(["talk",info[2],prisoner.bind(a,true)])
	ui.card("Behind the bars",info[0],info[3] if reply else info[1],choices)

func release(a):
	if a.rescued:return
	world.release(a)
	run.freed.append(a.id)
	checkpoint()
	resume()

func create_gate():
	gate=Gate.new(data,data.chapters[0].puzzles[run.gate],run.seed,run.gate,run.grade)

func open_chest():
	create_gate()
	coffer_seed=(run.seed^((run.gate+1)*2654435761))&0xffffffff
	show_question(true)

func open_gate():
	create_gate()
	gate.unlocked=run.gate in run.notes
	if gate.unlocked: workbench()
	else: show_question(false)

func show_question(coffer,warning=""):
	change("coffer" if coffer else "quiz")
	quiz=deck.question(coffer_seed,run.grade) if coffer else gate.question(deck)
	ui.quiz(quiz,data,answer,resume,warning,coffer,run.gate+1)
	tick_label()

func answer(i):
	if not mode in ["coffer","quiz"]: return
	var coffer=mode=="coffer"
	if not gate.answer(quiz,i):
		if coffer:
			seconds-=5
			coffer_seed+=7
			if seconds<=0:
				lost(true)
				return
		show_question(coffer,"The lock jams. −5 s." if coffer else "Not quite. Try this one.")
		return
	if coffer:
		run.loot.append(run.gate)
		run.notes.append(run.gate)
		if run.gate==1: run.lantern=true
		elif run.gate%2: run.heals+=1
		else: run.arrows+=6
		world.create_tween().tween_property(world.chests[run.gate].hinge,"rotation:x",1.91,0.6)
		checkpoint()
		change("note")
		ui.card("Coffer  /  seal %02d"%(run.gate+1),"Keeper’s note",ui.readable(gate.note(),gate),[["forward","Continue",resume,true]])
	else: workbench()

func workbench():
	change("bench")
	ui.bench(gate,run.gate+1,3-run.misses,resume,unseal)
	tick_label()

func unseal():
	if mode!="bench":return
	change("handle")
	var t=create_tween()
	t.tween_property(ui.handle,"rotation",0.44,0.14)
	t.tween_property(ui.handle,"rotation",0.0,0.11)
	t.tween_callback(resolve)

func resolve():
	if mode!="handle": return
	if not gate.correct():
		run.misses+=1
		if run.misses>=3:
			lost(false)
			return
		book.run.misses=run.misses
		persist()
		mode="bench"
		ui.feedback.text="Sealed · %d left"%(3-run.misses)
		return
	world.lift(run.gate)
	run.misses=0
	run.gate+=1
	run.anchor=0
	run.health=mini(100,run.health+22)
	reset_time()
	run.pendingStory=Story.encounter(data,0,run.gate,run.seed)!=null
	checkpoint()
	if run.pendingStory: story()
	else: resume()

func story(offset=0):
	var beat=Story.encounter(data,0,run.gate,run.seed)
	change("story")
	if beat.has("lines"):
		ui.talk(beat,offset,story.bind(offset+1) if offset+1<beat.lines.size() else end_story,story.bind(offset-1) if offset>0 else Callable())
		return
	var choices=[]
	for i in 3: choices.append(["check",beat.choices[i],decide.bind(i)])
	ui.card("A mistake costs 55 health  /  %d left"%run.health,beat.title,beat.question,choices)

func decide(i):
	if mode!="story":return
	change("verdict")
	var beat=Story.encounter(data,0,run.gate,run.seed)
	var safe=beat.correct==i
	if safe: run.heals+=1
	else: run.health=maxi(0,run.health-55)
	ui.card("Medicine +1" if safe else "Health −55","Safe passage" if safe else "The keeper strikes",
		beat.result if safe else beat.reason,[["forward","Continue",end_story,true]])

func end_story():
	if run.health<=0:
		lost(false)
		return
	run.pendingStory=false
	checkpoint()
	resume()

func lost(timeout):
	change("lost")
	if timeout:
		var anchor=maxi(run.anchor,world.maze.first[run.gate])
		book.run.shift=world.maze.reshuffle(anchor,run.seed,run.get("shift",{}).get("count",0)+1)
	for a in world.party:
		if a.rescued:
			book.run.freed.erase(a.id)
			if not a.id in book.run.lost: book.run.lost.append(a.id)
	book.run.misses=0
	persist()
	ui.card("The Awakening","The walls close" if timeout else "The light fades",
		"The maze has shifted beyond your checkpoint." if timeout else "The keeper has claimed this passage.",
		[["reset","Retry checkpoint",restore,true],["home","Title",title]])

func finish():
	change("complete")
	run.finished=true
	book.unlocked=1
	checkpoint()
	ui.card("Ember recovered","The Awakening",data.chapters[0].revelation+"\n\n%d of 2 prisoners reached safety."%run.freed.size(),[["home","Return to title",title,true]])

func tick_label():
	var t=maxi(0,ceili(seconds))
	if ui.timer:
		ui.timer.text="%d:%02d"%[t/60,t%60]
		ui.timer.add_theme_color_override("font_color",Color("ff8766") if t<=10 else ui.GOLD)

func _physics_process(dt):
	if not mode in ["live","quiz","bench"]:return
	if mode=="live":
		var keyboard=Vector2(int(Input.is_key_pressed(KEY_D))-int(Input.is_key_pressed(KEY_A)),int(Input.is_key_pressed(KEY_S))-int(Input.is_key_pressed(KEY_W)))
		world.yaw+=turn_delta+(int(Input.is_key_pressed(KEY_R))-int(Input.is_key_pressed(KEY_Q)))*dt*2.4
		turn_delta=0
		var motion=(stick+keyboard).limit_length()
		if motion.length()>0.85 and not exhausted:
			energy=maxf(0,energy-12*dt)
			rest=0.45
			exhausted=energy<1
		else:
			rest-=dt
			if rest<=0: energy=minf(100,energy+19*dt)
			if energy>20: exhausted=false
		world.walk(motion.limit_length(0.82) if exhausted else motion,dt)
		world.lead(target,dt)
		guard-=dt
		var hurt=world.hazards.update(dt,world.hero.position,world.move)
		if hurt and guard<=0: wounded(hurt)
		if mode!="live": return
		ui.stamina.size.x=272*energy/100
		ui.map.update_arrow(world)
		nearby()
		var p=world.hero.position
		var maze=world.maze
		var cell=roundi(p.x/4)-roundi(p.z/4)*maze.size
		if target in maze.marks and maze.path.find(cell)>=target:
			run.anchor=target
			checkpoint()
			reset_time()
		if run.gate==10 and p.distance_to(world.exit_pos)<1.65:
			finish()
			return
		var delta=world.point(target)-p
		var bearing=wrapf(atan2(delta.x,-delta.z)-world.yaw,-PI,PI)
		var objective="Open seal %d of 10"%(run.gate+1) if run.gate<10 else "Reach daylight"
		ui.compass.text=objective+"   ·   "+("‹  " if bearing < -0.35 else "  ")+str(ceili(delta.length()))+" m"+("  ›" if bearing>0.35 else "")
	seconds-=dt
	if seconds<=0: lost(true)
	else: tick_label()

func _input(event):
	if mode!="live": return
	if event is InputEventKey and event.pressed and not event.echo:
		match event.keycode:
			KEY_E: use()
			KEY_ESCAPE: pause_game()
			KEY_H: heal()
			KEY_SPACE: move("jump")
			KEY_SHIFT: move("roll")
	if event is InputEventScreenTouch or event is InputEventScreenDrag:
		var p=(event.position-ui.frame.position)/ui.frame.scale
		if event is InputEventScreenTouch:
			if event.pressed:
				if p.y<130 or ui.on_control(p):return
				if p.x<460 and move_id<0:
					move_id=event.index
					ui.pad.position=p-Vector2(107,107)
					ui.knob.position=p-Vector2(39,39)
				elif view_id<0: view_id=event.index
			else:
				if event.index==move_id:
					move_id=-1
					stick=Vector2.ZERO
					ui.pad.position=Vector2(65,432)
					ui.knob.position=Vector2(133,500)
				if event.index==view_id:view_id=-1
		elif event.index==move_id:
			var center=ui.pad.position+Vector2(107,107)
			stick=((p-center)/85).limit_length()
			ui.knob.position=center+stick*72-Vector2(39,39)
		elif event.index==view_id: turn_delta+=event.relative.x*0.005/ui.frame.scale.x

func _notification(what):
	if what==NOTIFICATION_APPLICATION_PAUSED and mode=="live":pause_game()
