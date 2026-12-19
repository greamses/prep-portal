extends SceneTree

const Game=preload("res://game.gd")
const Checks=preload("res://tests/checks.gd")
var game
var taps=0

func _initialize():
	call_deferred("run")

func expect(ok,label):
	if not ok:
		printerr("PLAY FAILURE ",label)
		quit(1)
		assert(ok,label)

func check_icons():
	for b in game.ui.page.find_children("*","Button",true,false):
		# A button shows an icon or words, never both, and always describes itself.
		expect((b.icon!=null)!=(not b.text.is_empty()) and not b.tooltip_text.is_empty(),"button label: "+b.name)

func capture(id):
	check_icons()
	if DisplayServer.get_name()=="headless": return
	await RenderingServer.frame_post_draw
	var image=root.get_texture().get_image()
	expect(image!=null and image.get_width()>=1280,"render")
	DirAccess.make_dir_recursive_absolute("res://build/preview")
	image.save_jpg("res://build/preview/"+id+".jpg",0.91)

func run():
	game=Game.new()
	game.testing=true
	root.add_child(game)
	await capture("title")
	game.guide()
	await capture("controls")
	game.grades()
	for i in 20: await process_frame
	await capture("grades")
	check_icons()
	game.ui.pick_survivor(1,Callable())
	await capture("grades-maria")
	game.ui.pick_survivor(2,Callable())
	expect(game.ui.survivor_go.disabled,"Erika is locked")
	game.ui.stage.inspect()
	for i in 30: await process_frame
	await capture("grades-erika")
	for who in game.ui.HEROES: expect(who[0]!="Medea","the guide is not playable")
	game.ui.survivor=0
	game.new_run("junior",5,"Maria")
	await physics_frame
	await physics_frame
	expect(game.world.actor.anim.has_animation("run"),"Maria rig")
	await capture("maria")
	game.choose("middle")
	await capture("intro")
	game.new_run("middle",91)
	await physics_frame
	await physics_frame
	expect(game.world.doors.size()==10,"ten gates")
	expect(game.world.party.size()==2,"two cages")
	expect(game.world.sister.anim.has_animation("run"),"Medea guides")
	for move in ["jump","roll"]: expect(game.world.actor.anim.has_animation(move),move+" clip")
	for person in game.world.party+[game.world.actor,game.world.sister]:
		expect(person.anim.has_animation("idle") and person.anim.has_animation("run"),"animation clips")
		var bones=person.body.find_children("*","Skeleton3D",true,false)[0]
		var head=bones.global_transform*bones.get_bone_global_rest(game.world.bone(bones,"HeadTop_End")).origin
		expect(game.world.bone(bones,"HeadTop_End")>=0,"head bone")
		var tall=head.y-person.node.global_position.y
		expect(tall>1.2 and tall<2.2,"model size "+str(tall))
	var touch=InputEventScreenTouch.new()
	touch.index=2
	touch.position=game.ui.frame.position+Vector2(184,525)*game.ui.frame.scale
	touch.pressed=true
	game._input(touch)
	var drag=InputEventScreenDrag.new()
	drag.index=2
	drag.position=touch.position-Vector2(0,102)*game.ui.frame.scale
	game._input(drag)
	var p=game.world.hero.position
	for i in 6: await physics_frame
	expect(game.world.hero.position.distance_to(p)>0.1,"touch movement")
	touch.pressed=false
	game._input(touch)
	game.stick=Vector2.ZERO
	for i in 40: await physics_frame
	await capture("maze")
	var before=game.world.hero.position
	game.move("roll")
	expect(game.world.move=="roll","roll starts")
	for i in 12: await physics_frame
	expect(game.world.hero.position.distance_to(before)>0.5,"roll dashes")
	await capture("roll")
	for i in 60: await physics_frame
	game.move("jump")
	for i in 14: await physics_frame
	await capture("jump")
	var traps=game.world.hazards
	expect(traps.list.size()>=3 and traps.spikes.size()==10,"obstacles placed")
	var home_at=game.world.hero.position
	var home_yaw=game.world.yaw
	var seen={}
	for h in traps.list:
		if h.kind in seen: continue
		seen[h.kind]=true
		# Slots are straight, so one cell back looks right down the trap.
		var from=game.world.point(h.index-1)
		game.world.hero.position=from
		var ahead=game.world.point(h.index+1)-from
		game.world.yaw=atan2(ahead.x,-ahead.z)
		game.world.actor.node.rotation.y=PI-game.world.yaw
		if h.kind!="pit":
			h.t=0.5
		for i in 3: await physics_frame
		await capture("trap-"+h.kind)
	var pit=traps.list.filter(func(h):return h.kind=="pit")[0]
	var health=game.run.health
	game.guard=0
	game.world.move=""
	game.world.hero.position=pit.pos
	for i in 3: await physics_frame
	expect(game.run.health<health,"falling in a pit hurts")
	expect(game.world.hero.position.distance_to(pit.pos)>3,"pit respawns behind it")
	var seal=traps.spikes[game.run.gate]
	var at=game.world.path_index(seal.pos)
	game.world.hero.position=game.world.point(maxi(0,at-1))
	var toward=seal.pos-game.world.hero.position
	game.world.actor.node.rotation.y=atan2(toward.x,toward.z)
	game.world.yaw=atan2(toward.x,-toward.z)
	for i in 90: await physics_frame
	traps.clock=3.1-seal.phase
	for i in 2: await physics_frame
	await capture("trap-seal")
	game.run.health=100
	game.hud()
	game.world.hero.position=home_at
	game.world.yaw=home_yaw
	for i in 2: await physics_frame
	game.journal()
	await capture("journal")
	game.resume()
	game.pause_game()
	check_icons()
	game.resume()
	var original_yaw=game.world.yaw
	touch.pressed=true
	touch.position=game.ui.frame.position+Vector2(940,350)*game.ui.frame.scale
	game._input(touch)
	drag.relative=Vector2(145,0)*game.ui.frame.scale
	drag.position=touch.position+drag.relative
	game._input(drag)
	await physics_frame
	await physics_frame
	expect(game.world.yaw>original_yaw+0.5,"camera drag")
	touch.pressed=false
	game._input(touch)
	game.world.hero.position=game.world.chests[0].at
	game.nearby()
	game.use()
	expect(game.mode=="coffer","chest")
	await capture("coffer")
	game.answer(game.quiz.choices.find(game.quiz.answer))
	game.resume()
	for i in 10:
		if i==0 or i==5:
			var a=game.world.party[0 if i==0 else 1]
			game.world.hero.position=game.world.point(game.world.maze.first[i]+3)
			await physics_frame
			await capture("prisoner"+str(i))
			game.prisoner(a)
			check_icons()
			game.release(a)
			expect(a.rescued,"prisoner")
		game.world.hero.position=game.world.point(game.world.maze.cuts[i]).lerp(game.world.doors[i].at,0.44)
		game.nearby()
		game.use()
		if game.mode=="quiz":
			game.answer((game.quiz.choices.find(game.quiz.answer)+1)%4)
			game.answer(game.quiz.choices.find(game.quiz.answer))
		expect(game.mode=="bench","gate "+str(i))
		await process_frame
		await capture(game.gate.kind)
		# Exercise the same GUI hit test used by Android's emulated mouse.
		var rig=game.ui.rig
		rig.changed.connect(func(): taps+=1)
		var click=InputEventMouseButton.new()
		click.button_index=MOUSE_BUTTON_LEFT
		click.position=rig.get_global_transform_with_canvas()*rig.zones[0][0].get_center()
		click.pressed=true
		root.push_input(click,true)
		click.pressed=false
		root.push_input(click,true)
		expect(taps==i+1,"device hit test "+game.gate.kind)
		game.gate.reset()
		Checks.follow(game.gate)
		game.ui.rig.rebuild()
		game.unseal()
		# Software rendering may take several frames to play both halves of the pull.
		for frame in 150:
			if game.mode!="handle": break
			await process_frame
		expect(game.mode!="handle","stalled handle")
		expect(game.run.gate==i+1,"unlock "+str(i))
		if game.mode=="story":
			var beat=game.Story.encounter(game.data,0,i+1,91)
			if beat.has("lines"):
				await capture("talk"+str(i))
				game.story(4)
			else: game.decide(beat.correct)
			game.end_story()
		if i==3:
			var slot="user://test-slot.json"
			expect(game.Story.save(game.book,slot),"save to disk")
			game.book=game.Story.read(slot)
			DirAccess.remove_absolute(slot)
			game.restore()
			await physics_frame
			expect(game.run.gate==4 and game.world.party[0].rescued,"checkpoint resume")
	game.world.hero.position=game.world.exit_pos
	await physics_frame
	await physics_frame
	expect(game.mode=="complete" and game.run.freed.size()==2,"exit")
	game.title()
	game.new_run("senior",777)
	game.open_gate()
	game.answer(game.quiz.choices.find(game.quiz.answer))
	game.ui.lens.pressed.emit()
	await capture("lens")
	game.ui.lens.pressed.emit()
	game.seconds=0
	await physics_frame
	await physics_frame
	expect(game.mode=="lost" and game.book.run.has("shift"),"timer")
	game.restore()
	expect(game.mode=="live","retry")
	game.change("quiz")
	var deck=game.Deck.new(game.data)
	for tier in ["junior","middle","senior"]:
		for i in 10:
			var q=deck.question(i+1,tier)
			game.ui.quiz(q,game.data,game.answer,game.resume,"",false)
			await process_frame
			if tier=="middle": await capture("q-"+q.type)
	print("Chapter smoke test passed")
	quit(0)
