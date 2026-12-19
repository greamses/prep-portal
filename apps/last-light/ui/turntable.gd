extends SubViewportContainer
# A lit plinth that shows one survivor. Drag to spin them, double-tap or
# use the lens button to look closely at the face, drag again to go round.
var view
var spin
var camera
var model
var close=0.0
var close_goal=0.0
var idle_for=0.0
var held=false
var last_tap=-1.0

func _ready():
	stretch=true
	mouse_filter=Control.MOUSE_FILTER_STOP
	view=SubViewport.new()
	view.own_world_3d=true
	view.transparent_bg=true
	view.msaa_3d=Viewport.MSAA_4X
	add_child(view)
	var env=Environment.new()
	env.background_mode=Environment.BG_CLEAR_COLOR
	env.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color=Color("d9c8b4")
	env.ambient_light_energy=0.42
	env.tonemap_mode=Environment.TONE_MAPPER_FILMIC
	var world=WorldEnvironment.new()
	world.environment=env
	view.add_child(world)
	for light in [[Vector3(-0.55,-0.6,0),Color("ffd9a8"),1.5],[Vector3(-0.25,2.6,0),Color("8fb7ff"),0.9],[Vector3(-1.2,0.9,0),Color("ffb26b"),0.35]]:
		var sun=DirectionalLight3D.new()
		sun.rotation=light[0]
		sun.light_color=light[1]
		sun.light_energy=light[2]
		view.add_child(sun)
	var stone=StandardMaterial3D.new()
	stone.albedo_color=Color("2a201c")
	stone.roughness=0.85
	var plinth=MeshInstance3D.new()
	plinth.mesh=CylinderMesh.new()
	plinth.mesh.top_radius=0.78
	plinth.mesh.bottom_radius=0.86
	plinth.mesh.height=0.12
	plinth.mesh.material=stone
	plinth.position.y=-0.06
	view.add_child(plinth)
	var brass=StandardMaterial3D.new()
	brass.albedo_color=Color("c79a52")
	brass.metallic=0.8
	brass.roughness=0.35
	brass.emission_enabled=true
	brass.emission=Color("6a3c12")
	var rim=MeshInstance3D.new()
	rim.mesh=TorusMesh.new()
	rim.mesh.inner_radius=0.77
	rim.mesh.outer_radius=0.81
	rim.mesh.material=brass
	rim.position.y=0.005
	view.add_child(rim)
	spin=Node3D.new()
	view.add_child(spin)
	camera=Camera3D.new()
	camera.fov=30
	view.add_child(camera)
	frame_camera()

func show_person(id,h):
	if model: model.queue_free()
	model=load("res://content/"+id+".glb").instantiate()
	spin.add_child(model)
	var visual=model.find_children("*","MeshInstance3D",true,false)[0]
	var bounds=visual.transform*visual.get_aabb()
	var factor=h/maxf(0.01,bounds.size.y)
	model.scale*=factor
	model.position.y=-bounds.position.y*factor
	var player=model.find_children("*","AnimationPlayer",true,false)[0]
	player.get_animation("idle").loop_mode=Animation.LOOP_LINEAR
	player.play("idle")
	spin.rotation.y=0.0
	close_goal=0.0

func inspect():
	close_goal=0.0 if close_goal>0.5 else 1.0

func frame_camera():
	var at=Vector3(0,0.92,0).lerp(Vector3(0,1.5,0),close)
	camera.position=Vector3(0,1.05,4.1).lerp(Vector3(0,1.55,1.25),close)
	camera.look_at(at)

func _process(dt):
	if not camera: return
	close=lerpf(close,close_goal,1-exp(-6*dt))
	frame_camera()
	idle_for+=dt
	if not held and idle_for>2.5: spin.rotation.y+=dt*0.45

func _gui_input(event):
	if event is InputEventMouseButton:
		if event.button_index==MOUSE_BUTTON_LEFT:
			held=event.pressed
			idle_for=0.0
			if event.pressed:
				var now=Time.get_ticks_msec()/1000.0
				if now-last_tap<0.32: inspect()
				last_tap=now
		elif event.pressed and event.button_index in [MOUSE_BUTTON_WHEEL_UP,MOUSE_BUTTON_WHEEL_DOWN]:
			close_goal=clampf(close_goal+(0.25 if event.button_index==MOUSE_BUTTON_WHEEL_UP else -0.25),0,1)
		accept_event()
	elif event is InputEventMouseMotion and held:
		spin.rotation.y+=event.relative.x*0.012
		idle_for=0.0
		accept_event()
