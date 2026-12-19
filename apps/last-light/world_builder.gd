extends Node3D
var maze
var hero
var camera
var yaw=0.0
var boom=2.8
var doors=[]
var party=[]
var chests=[]
var actor
var materials={}
var lantern
var wall_body
var trail=[]
var lamp_phase=0.0
var exit_pos

func surface(key,color,texture="",metal=0.0,normal=false):
	var mat=StandardMaterial3D.new()
	mat.albedo_color=Color(color)
	mat.metallic=metal
	mat.roughness=0.84-metal*0.48
	if texture:
		mat.albedo_texture=load("res://content/"+texture+"_diff.jpg")
		mat.texture_filter=BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
		if normal:
			mat.normal_enabled=true
			mat.normal_texture=load("res://content/"+texture+"_nor_gl.jpg")
			mat.normal_scale=0.8
	materials[key]=mat

func group(parent,p):
	var node=Node3D.new()
	parent.add_child(node)
	node.position=p
	return node

func mesh(parent,shape,p,key):
	var m=MeshInstance3D.new()
	m.mesh=shape
	parent.add_child(m)
	m.position=p
	m.material_override=materials[key]
	m.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return m

func box(parent,dimensions,p,key):
	var shape=BoxMesh.new()
	shape.size=dimensions
	return mesh(parent,shape,p,key)

func post(parent,r,h,p,key,top=-1.0):
	var shape=CylinderMesh.new()
	shape.top_radius=r if top<0 else top
	shape.bottom_radius=r
	shape.height=h
	shape.radial_segments=10
	return mesh(parent,shape,p,key)

func ring(parent,r,t,p,key):
	var shape=TorusMesh.new()
	shape.inner_radius=r-t
	shape.outer_radius=r+t
	shape.rings=28
	shape.ring_segments=8
	return mesh(parent,shape,p,key)

func collision(parent,p,dimensions):
	var c=CollisionShape3D.new()
	var shape=BoxShape3D.new()
	shape.size=dimensions
	c.shape=shape
	parent.add_child(c)
	c.position=p
	return c

func center(cell):
	return Vector3(cell%maze.size*4,0,-(cell/maze.size)*4)

func point(i):
	return center(maze.path[i])

func light_at(parent,p,color,energy,radius):
	var light=OmniLight3D.new()
	parent.add_child(light)
	light.position=p
	light.light_color=Color(color)
	light.light_energy=energy
	light.omni_range=radius
	return light

func build(layout,run,data):
	maze=layout
	surface("stone","b7c2dd","old_stone_wall",0,true)
	surface("paving","99939f","stone_floor",0,true)
	surface("timber","925b39","brown_planks_03")
	surface("iron","b9aba1","rusty_metal_02",0.46)
	surface("brass","e2aa59","",0.66)
	surface("ink","241c23")
	surface("mark","8aceff")
	surface("fire","ffd884")
	for key in ["mark","fire"]:
		var mat=materials[key]
		mat.emission_enabled=true
		mat.emission=mat.albedo_color
		mat.emission_energy_multiplier=2.5
	var env=Environment.new()
	env.background_mode=Environment.BG_COLOR
	env.background_color=Color("121223")
	env.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color=Color("b1c8ff")
	env.ambient_light_energy=0.52
	env.fog_enabled=true
	env.fog_light_color=Color("242339")
	env.fog_density=0.051
	var sky=WorldEnvironment.new()
	sky.environment=env
	add_child(sky)
	wall_body=StaticBody3D.new()
	add_child(wall_body)
	walls()
	for i in 10:
		door(i,i<run.gate)
		coffer(i,i in run.loot)
	for mark in maze.marks:
		ring(self,0.77,0.036,point(mark)+Vector3.UP*0.025,"mark")
		light_at(self,point(mark)+Vector3.UP*0.24,"70beff",0.9,2.8)
	exit_pos=point(maze.path.size()-1)
	post(self,0.84,0.15,exit_pos,"brass")
	ring(self,0.72,0.065,exit_pos+Vector3.UP*0.11,"fire")
	light_at(self,exit_pos+Vector3.UP*1.45,"ffdf91",7.0,5.0)
	hero=CharacterBody3D.new()
	hero.motion_mode=CharacterBody3D.MOTION_MODE_FLOATING
	add_child(hero)
	var capsule=CapsuleShape3D.new()
	capsule.radius=0.34
	capsule.height=1.7
	var shape=CollisionShape3D.new()
	shape.shape=capsule
	shape.position.y=0.9
	hero.add_child(shape)
	actor=person("hero",hero,1.73)
	lantern=light_at(hero,Vector3(0,1.59,0),"ffbc74",3.9,6.8)
	camera=Camera3D.new()
	camera.near=0.055
	camera.far=55
	camera.fov=63
	add_child(camera)
	camera.current=true
	var start=maxi(maze.first[run.gate],run.get("anchor",0))
	hero.position=point(start)
	var dir=point(start+1)-point(start)
	yaw=atan2(dir.x,-dir.z)
	actor.node.rotation.y=PI-yaw
	for entry in data.cages:
		cage(entry[0],entry[1],run)
	follow(1.0)

func walls():
	# One shared stone mesh and draw call for walls in either direction.
	var wall=BoxMesh.new()
	wall.size=Vector3(4.35,3.8,0.35)
	var poses=[]
	var n=maze.size
	for i in maze.grid.size():
		var p=center(i)+Vector3.UP*1.9
		var mask=maze.grid[i]
		for side in 4:
			if side==1 and i%n<n-1 or side==2 and i<n*n-n: continue
			if not mask&(1<<side): continue
			var at=p+[Vector3.BACK,Vector3.RIGHT,Vector3.FORWARD,Vector3.LEFT][side]*2
			poses.append(Transform3D(Basis(Vector3.UP,PI/2 if side%2 else 0.0),at))
			collision(wall_body,at,Vector3(0.35,3.8,4.35) if side%2 else wall.size)
	var batch=MultiMesh.new()
	batch.transform_format=MultiMesh.TRANSFORM_3D
	batch.mesh=wall
	batch.instance_count=poses.size()
	for i in poses.size(): batch.set_instance_transform(i,poses[i])
	var stone=MultiMeshInstance3D.new()
	stone.multimesh=batch
	stone.material_override=materials.stone
	add_child(stone)
	var plane=PlaneMesh.new()
	plane.size=Vector2.ONE*n*4
	materials.paving.uv1_scale=Vector3(n,n,1)
	mesh(self,plane,Vector3(2*(n-1),0,-2*(n-1)),"paving")

func door(i,opened):
	var cut=maze.cuts[i]
	var at=point(cut).lerp(point(cut+1),0.5)
	var gate=StaticBody3D.new()
	add_child(gate)
	gate.position=at
	var dir=point(cut+1)-point(cut)
	gate.rotation.y=atan2(-dir.x,-dir.z)
	var blocker=collision(gate,Vector3(0,1.9,0),Vector3(3.88,3.8,0.29))
	box(gate,Vector3(3.8,3.84,0.25),Vector3(0,1.92,0),"timber")
	for y in [0.23,1.1,2.75,3.6]:
		box(gate,Vector3(3.74,0.15,0.06),Vector3(0,y,0.143),"iron")
		for x in [-1.57,-0.4,0.4,1.57]:
			post(gate,0.048,0.07,Vector3(x,y,0.17),"brass").rotation.x=PI/2
	for x in [-1.66,0,1.66]:
		box(gate,Vector3(0.15,3.8,0.07),Vector3(x,1.9,0.145),"iron")
	for r in [0.44,0.54]:
		ring(gate,r,0.034,Vector3(0,1.88,0.21),"brass").rotation.x=PI/2
	post(gate,0.44,0.06,Vector3(0,1.88,0.2),"ink").rotation.x=PI/2
	var number=Label3D.new()
	number.text="%02d"%(i+1)
	number.font_size=116
	number.modulate=Color("ffdc8f")
	number.position=Vector3(0,1.88,0.25)
	gate.add_child(number)
	light_at(gate,Vector3(0,2.4,0.95),"ff9b43",2.4,3.8)
	doors.append({"node":gate,"at":at,"shape":blocker})
	if opened:
		blocker.disabled=true
		gate.visible=false

func lift(i):
	var d=doors[i]
	d.shape.set_deferred("disabled",true)
	var tween=create_tween()
	tween.tween_property(d.node,"position:y",4.4,0.91).set_trans(Tween.TRANS_SINE)
	tween.tween_callback(d.node.hide)

func coffer(i,opened):
	var idx=maze.first[i]+1
	var dir=(point(idx+1)-point(idx)).normalized()
	var p=point(idx)+Vector3(-dir.z,0,dir.x)*1.07
	var root=group(self,p)
	root.rotation.y=atan2(dir.x,dir.z)+PI
	collision(wall_body,p+Vector3.UP*0.36,Vector3(1.14,0.74,1.14))
	box(root,Vector3(1.05,0.48,0.68),Vector3(0,0.24,0),"timber")
	var hinge=group(root,Vector3(0,0.48,-0.34))
	box(hinge,Vector3(1.07,0.15,0.69),Vector3(0,0.075,0.34),"timber")
	for x in [-0.37,0.37]:
		box(root,Vector3(0.08,0.5,0.7),Vector3(x,0.25,0),"iron")
		box(hinge,Vector3(0.08,0.17,0.71),Vector3(x,0.075,0.34),"brass")
	box(hinge,Vector3(0.17,0.2,0.05),Vector3(0,0,0.7),"brass")
	if opened: hinge.rotation.x=-1.85
	chests.append({"at":p,"hinge":hinge})

func person(id,parent,h):
	var node=group(parent,Vector3.ZERO)
	var rig=load("res://content/"+id+".glb").instantiate()
	node.add_child(rig)
	var player=rig.find_children("*","AnimationPlayer",true,false)[0]
	var visual=rig.find_children("*","MeshInstance3D",true,false)[0]
	var bounds=visual.transform*visual.get_aabb()
	var factor=h/maxf(0.01,bounds.size.y)
	rig.scale*=factor
	rig.position.y=-bounds.position.y*factor
	for clip in ["idle","run"]:
		player.get_animation(clip).loop_mode=Animation.LOOP_LINEAR
	player.play("idle")
	return {"node":node,"anim":player,"body":rig}

func cage(id,index,run):
	var mask=maze.grid[maze.path[index]]
	var side=Vector3.LEFT if mask&8 else Vector3.RIGHT if mask&2 else Vector3.BACK if mask&1 else Vector3.FORWARD
	var p=point(index)+side*1.08
	var bars=group(self,p)
	bars.rotation.y=atan2(-side.x,-side.z)
	collision(wall_body,p+Vector3.UP,Vector3(1.22,2.25,1.22))
	for y in [0.1,0.27,1.85,2.02]:
		ring(bars,0.65,0.04,Vector3.UP*y,"iron")
	for i in 17:
		var a=0.86+i*(TAU-1.72)/16
		post(bars,0.025,2.02,Vector3(sin(a)*0.64,1.01,cos(a)*0.64),"iron")
	post(bars,0.69,0.35,Vector3.UP*2.17,"iron",0.12)
	var hinge=group(bars,Vector3(-0.49,0,0.43))
	for i in 6: post(hinge,0.024,1.58,Vector3(i*0.19,1.06,0),"iron")
	for y in [0.31,1.07,1.8]: post(hinge,0.032,0.96,Vector3(0.48,y,0),"brass").rotation.z=PI/2
	light_at(bars,Vector3(0,1.9,0.84),"ffae5c",1.8,3.2)
	if id in run.get("lost",[]):
		hinge.rotation.y=-1.8
		return
	var captive=person(["iria","anwen"][id],self,1.66)
	captive.merge({"id":id,"at":p,"hinge":hinge,"rescued":id in run.freed,"delay":0.0})
	captive.node.position=hero.position if captive.rescued else p
	captive.node.rotation.y=bars.rotation.y
	if captive.rescued: hinge.rotation.y=-1.8
	party.append(captive)

func release(a):
	a.rescued=true
	a.delay=0.55
	create_tween().tween_property(a.hinge,"rotation:y",-1.8,0.5)

func update_party(dt):
	if trail.is_empty() or trail[-1].distance_to(hero.position)>0.09:
		trail.append(hero.position)
		if trail.size()>55: trail.pop_front()
	var lag=0.0
	for a in party:
		if not a.rescued:
			a.node.visible=hero.position.distance_to(a.at)<22
			a.anim.active=a.node.visible
			continue
		lag+=1.28
		a.delay-=dt
		if a.delay>0: continue
		a.anim.active=true
		var i=trail.size()-1
		var length=0.0
		while i>0 and length<lag:
			length+=trail[i].distance_to(trail[i-1])
			i-=1
		var offset=trail[i]-a.node.position
		a.node.visible=hero.position.distance_to(a.node.position)>0.55 and camera.global_position.distance_to(a.node.position+Vector3.UP)>1.3
		if offset.length()>0.06:
			a.node.position=a.node.position.move_toward(trail[i],dt*8)
			a.node.rotation.y=atan2(offset.x,offset.z)
			a.anim.play("run",0.16)
		else: a.anim.play("idle",0.16)

func follow(dt):
	var forward=Vector3(sin(yaw),0,-cos(yaw))
	var head=hero.position+Vector3.UP*1.36
	var max_boom=3.55
	var query=PhysicsRayQueryParameters3D.create(head,head-forward*max_boom+Vector3.UP*0.8,1,[hero.get_rid()])
	var space=get_world_3d().direct_space_state
	for side in [-0.21,0.0,0.21]:
		query.from=head+forward.cross(Vector3.UP)*side
		query.to=query.from-forward*max_boom+Vector3.UP*0.8
		var hit=space.intersect_ray(query)
		if hit: max_boom=minf(max_boom,maxf(0.18,(hit.position-query.from).dot(-forward)-0.19))
	boom=minf(max_boom,lerpf(boom,max_boom,1-exp(-9*dt)))
	# Lift the viewpoint in confined corners so the hero stays in frame.
	var close=1.0-smoothstep(0.24,2.05,boom)
	camera.position=head-forward*boom+Vector3.UP*(0.18+boom*0.19+1.3*close)
	camera.look_at(head+forward*0.65-Vector3.UP*(0.36+close*0.16))
	camera.fov=63+maxf(0,2-boom)*9

func walk(stick,dt):
	var dir=Vector3(stick.x,0,stick.y).rotated(Vector3.UP,-yaw)
	hero.velocity=dir*(6.8 if stick.length()>0.85 else 3.35)
	hero.move_and_slide()
	var moving=hero.get_position_delta().length()>0.001
	if moving:
		actor.node.rotation.y=lerp_angle(actor.node.rotation.y,atan2(dir.x,dir.z),1-exp(-16*dt))
	actor.anim.play("run" if moving else "idle",0.15)
	lamp_phase+=dt
	lantern.light_energy=3.95+0.13*sin(lamp_phase*9.1)+0.06*sin(lamp_phase*17)
	follow(dt)
	update_party(dt)
