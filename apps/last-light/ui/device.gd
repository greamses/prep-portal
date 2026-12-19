extends Control
# The mechanisms share an orthographic workbench. Touch zones and captions
# use its same 680 x 380 coordinates, including on wide displays.
signal changed
var g
var view
var stage
var zones=[]
var captions=[]
var brass
var steel
var dark
var ivory
var glass
var red
var beam
var reveal=false
var portrait

func alloy(color,metal=0.55):
	var m=StandardMaterial3D.new()
	m.albedo_color=Color(color)
	m.metallic=metal
	m.roughness=0.33
	return m

func make(shape,p,material):
	var m=MeshInstance3D.new()
	m.mesh=shape
	m.position=Vector3(p.x-340,190-p.y,p.z)
	m.material_override=material
	stage.add_child(m)
	return m

func oval(x,y,z,w,h,d,mat):
	var shape=SphereMesh.new()
	shape.radial_segments=18
	shape.rings=10
	var m=make(shape,Vector3(x,y,z),mat)
	m.scale=Vector3(w,h,d)
	return m

func disc(x,y,z,r,mat,depth=12):
	var c=CylinderMesh.new()
	c.top_radius=r
	c.bottom_radius=r
	c.height=depth
	c.radial_segments=48
	var m=make(c,Vector3(x,y,z),mat)
	m.rotation.x=PI/2
	return m

func stem(p,q,z,w,mat):
	var c=CylinderMesh.new()
	c.top_radius=w
	c.bottom_radius=w
	c.height=p.distance_to(q)
	var m=make(c,Vector3((p.x+q.x)/2,(p.y+q.y)/2,z),mat)
	m.rotation.z=PI*0.5-(q-p).angle()
	return m

func setup(gate):
	g=gate
	brass=alloy("e1a553")
	steel=alloy("788393")
	dark=alloy("251a17",0.22)
	ivory=alloy("eee1bd",0.12)
	glass=alloy("83bcd5",0.38)
	red=alloy("ba331f",0.25)
	beam=alloy("f6cf77",0)
	beam.emission_enabled=true
	beam.emission=Color("ffbb45")
	view=SubViewport.new()
	view.size=Vector2i(1224,684)
	view.own_world_3d=true
	view.transparent_bg=true
	view.render_target_update_mode=SubViewport.UPDATE_ONCE
	add_child(view)
	var cam=Camera3D.new()
	view.add_child(cam)
	cam.projection=Camera3D.PROJECTION_ORTHOGONAL
	cam.size=380
	cam.position.z=480
	var env=Environment.new()
	env.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color=Color("e2d5c3")
	env.ambient_light_energy=0.75
	cam.environment=env
	for side in [-1,1]:
		var lamp=DirectionalLight3D.new()
		lamp.rotation=Vector3(-0.53,side*0.62,0)
		lamp.light_energy=1.5 if side==-1 else 0.62
		lamp.light_color=Color("ffdbad" if side==-1 else "b7d7ff")
		view.add_child(lamp)
	rebuild()

func label(x,y,value,px=24,ink=false):
	captions.append([Vector2(x,y),str(value),px,ink])

func zone(x,y,index,w=106,h=114):
	zones.append([Rect2(x-w/2,y-h/2,w,h),index])

func pointer(x,y,angle,r):
	var p=Vector2(x,y)
	var u=Vector2.UP.rotated(angle)
	stem(p,p+u*r,45,4,red)
	stem(p+u*r,p+u*(r-11)+u.orthogonal()*7,46,3,red)
	stem(p+u*r,p+u*(r-11)-u.orthogonal()*7,46,3,red)
	disc(x,y,53,7,brass)

func _draw():
	if not view: return
	draw_texture_rect(view.get_texture(),Rect2(Vector2.ZERO,size),false)
	if g.kind=="painting":
		draw_texture_rect(preload("res://content/icons/light.svg"),Rect2(514,80,58,58),false,Color("2f1810"))
	draw_set_transform(Vector2.ZERO,0,size/Vector2(680,380))
	var font=ThemeDB.fallback_font
	for t in captions:
		var ink=Color("251c17") if t[3] else Color("ffe3a1")
		var at=t[0]+Vector2(-330,t[2]*0.34)
		if not t[3]: draw_string_outline(font,at,t[1],HORIZONTAL_ALIGNMENT_CENTER,660,t[2],6,Color("180e0a"))
		draw_string(font,at,t[1],HORIZONTAL_ALIGNMENT_CENTER,660,t[2],ink)

func _gui_input(event):
	if event is InputEventMouseButton and event.button_index==MOUSE_BUTTON_LEFT and event.pressed:
		for z in zones:
			if z[0].has_point(event.position/size*Vector2(680,380)):
				if z[1]==-1: reveal=not reveal
				else: g.press(z[1])
				rebuild()
				changed.emit()
				accept_event()
				return

func rebuild():
	if stage: stage.queue_free()
	stage=Node3D.new()
	view.add_child(stage)
	zones.clear()
	captions.clear()
	match g.kind:
		"clock": clock_face()
		"skulls","stones": emblems()
		"mirrors": mirrors()
		"bells": bells()
		"scales": scales()
		"statues","gears": wheels()
		"painting": painting()
		"key": key()
	view.render_target_update_mode=SubViewport.UPDATE_ONCE
	queue_redraw()

func clock_face():
	disc(340,167,0,162,brass)
	disc(340,167,8,151,dark)
	disc(340,167,15,142,ivory)
	for i in 60:
		var u=Vector2.UP.rotated(i*TAU/60)
		var c=Vector2(340,167)
		stem(c+u*131,c+u*138,24,1.6 if i%5==0 else 0.7,dark)
		if i%5==0:
			var p=c+u*113
			label(p.x,p.y,g.data.romans[i/5],21,true)
	for pair in [[g.minutes*TAU/720,68],[g.minutes%60*TAU/60,103]]:
		stem(Vector2(340,167),Vector2(340,167)+Vector2.UP.rotated(pair[0])*pair[1],32,4,dark)
	disc(340,167,44,10,brass)
	for i in 2:
		var x=80+520*i
		disc(x,182,0,53,brass)
		disc(x,182,10,44,dark)
		label(x,182,["+1 h","+5 m"][i])
		zone(x,182,i,135,140)
	label(340,351,g.clock(g.minutes),30)

func emblems():
	var skull=g.kind=="skulls"
	for i in 6:
		var x=65+i*110
		zone(x,228,i,108,210)
		if skull:
			oval(x,202,0,94,113,78,ivory)
			oval(x,248,0,59,68,56,ivory)
			for side in [-1,1]: oval(x+side*20,212,35,29,32,16,dark)
			for j in 5: oval(x-18+j*9,257,28,8,17,12,brass)
		else:
			oval(x,220,0,98,132,58,red if i in g.selected else steel)
		label(x,314,["Moon","Star","Crown","Sun","Rook","Spade"][i],22)
	for j in g.target.size():
		var x=340+(j-(g.target.size()-1)*0.5)*124
		disc(x,66,0,49,brass)
		disc(x,66,9,43,dark)
		label(x,66,["Moon","Star","Crown","Sun","Rook","Spade"][g.selected[j]] if j<g.selected.size() else "·",21)

func bells():
	label(340,53,"   ·   ".join(g.selected.map(func(i):return g.data.names[i])),25)
	stem(Vector2(40,102),Vector2(640,102),0,7,brass)
	for i in 4:
		var x=98+i*161
		var mat=[ivory,brass,alloy("579887"),steel][i]
		var y=201-16 if not g.selected.is_empty() and i==g.selected[-1] else 201
		stem(Vector2(x,103),Vector2(x,y),0,5,brass)
		oval(x,y-28,0,89,88,89,mat)
		var shape=CylinderMesh.new()
		shape.top_radius=44
		shape.bottom_radius=64
		shape.height=78
		make(shape,Vector3(x,y+11,0),mat)
		oval(x,y+51,0,137,17,124,brass)
		oval(x,y+60,0,25,34,24,steel)
		label(x,318,g.data.names[i])
		zone(x,214,i,150,226)

func scales():
	var tilt=clampf((g.mass()-g.goal)*0.023,-0.23,0.23)
	var mid=Vector2(340,83)
	var delta=Vector2(202,0).rotated(-tilt)
	stem(mid,Vector2(340,202),0,13,steel)
	stem(mid-delta,mid+delta,10,6,brass)
	disc(340,83,26,15,brass)
	for side in [-1,1]:
		var p=mid+delta*side
		for dx in [-66,66]: stem(p,p+Vector2(dx,83),0,2,brass)
		oval(p.x,p.y+84,0,150,22,65,brass)
		label(p.x,p.y+54,str(g.mass() if side==-1 else g.goal)+" oz")
	for i in 6:
		var x=65+i*110
		var shape=CylinderMesh.new()
		shape.top_radius=26
		shape.bottom_radius=44
		shape.height=66
		make(shape,Vector3(x,295,0),brass if i in g.selected else steel)
		disc(x,254,1,13,brass)
		label(x,296,str(g.WEIGHTS[i]))
		zone(x,295,i)
	label(340,358,"  +  ".join(g.selected.map(func(i):return str(g.WEIGHTS[i])+" oz")),20)

func mirrors():
	var lit=true
	var prev=Vector2(18,179)
	disc(18,179,1,12,beam)
	for i in 4:
		var x=99+159*i
		var y=121 if i%2==0 else 218
		var on=g.wheels[i]%2==g.target[i]
		var p=Vector2(x,y)
		if lit: stem(prev,p,14,3,beam)
		lit=lit and on
		var d=Vector2(34,-34 if on else 34)
		stem(p-d,p+d,22,11,glass)
		stem(p,Vector2(x,288),0,4,steel)
		var knob=Vector2(x+(27 if on else -27),252)
		stem(Vector2(x,301),knob,24,6,brass)
		disc(knob.x,knob.y,37,15,red)
		zone(x,217,i,142,300)
		label(x,338,g.data.romans[i+1])
		prev=p
	disc(657,99,0,19,beam if lit else steel)
	if lit: stem(prev,Vector2(657,99),0,3,beam)

func wheels():
	for i in 4:
		var x=94+164*i
		var angle=g.wheels[i]*PI/2
		if g.kind=="gears":
			for j in 16:
				var u=Vector2.RIGHT.rotated(TAU*j/16+angle)
				stem(Vector2(x,188)+u*58,Vector2(x,188)+u*76,0,8,brass)
			disc(x,188,0,68,brass)
			disc(x,188,8,53,dark)
		else:
			oval(x,132,0,68,88,63,steel)
			oval(x,200,0,121,84,76,steel)
			disc(x,172,7,49,brass)
			disc(x,172,15,43,ivory)
		pointer(x,188 if g.kind=="gears" else 172,angle,43 if g.kind=="gears" else 35)
		label(x,63,g.data.romans[i+1])
		label(x,304,["North","East","South","West"][g.wheels[i]%4],22)
		zone(x,187,i,158,263)

func painting():
	var panel=PlaneMesh.new()
	panel.orientation=PlaneMesh.FACE_Z
	panel.size=Vector2(176,187)
	var pigment=alloy("fff3db" if reveal else "715840",0)
	pigment.albedo_texture=load("res://content/Medea.jpg")
	make(panel,Vector3(340,108,0),pigment)
	for x in [247,433]: stem(Vector2(x,11),Vector2(x,208),0,6,brass)
	disc(543,109,0,47,beam if reveal else brass)
	label(544,177,"",22)
	zone(543,115,-1,153,160)
	zone(340,109,-1,180,185)
	if reveal: label(340,166,"%d  %d  %d"%g.numerals(),31)
	for i in 3:
		var x=180+i*160
		disc(x,290,0,61,brass)
		disc(x,290,10,50,dark)
		label(x,290,g.wheels[i]%6,37)
		zone(x,290,i,145,130)

func key():
	for i in 3:
		var x=135+i*205
		var y=123 if g.joined else 180
		var mat=brass if i in g.selected else steel
		if i==0:
			disc(x,y,0,66,mat)
			disc(x,y,10,44,dark)
		elif i==1: stem(Vector2(192 if g.joined else 265,y),Vector2(570 if g.joined else 415,y),0,12,mat)
		else:
			for dx in [-40,-10,30]: stem(Vector2(x+dx,y),Vector2(x+dx,y+46),0,9,mat)
			stem(Vector2(x-50,y),Vector2(x+45,y),0,13,mat)
		if g.joined:
			disc(x,272,0,61,ivory)
			pointer(x,272,g.wheels[i]*PI/2,46)
		else: label(x,294,g.PARTS[i])
		zone(x,204,i,193,300)
	if not g.joined: label(340,55,"  +  ".join(g.selected.map(func(i):return g.PARTS[i])))
