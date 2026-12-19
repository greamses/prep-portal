extends Node3D
# The web dungeon's obstacles (hazards.js and the seal traps in world.js).
# Path slots, two cells before each checkpoint, cycle pit / wall / drop:
#   pit   a hole across the corridor. Jump it.
#   wall  pikes shoot across from a side wall when you come near. Roll.
#   drop  a pressure plate drops the ceiling rack. Roll through.
# Before every seal a floor rack rises on a 3.8 s beat. The red strips
# glow first. Jump or roll through it.
var world
var list=[]
var spikes=[]
var clock=0.0
var steel
var glow

func setup(w):
	world=w
	steel=StandardMaterial3D.new()
	# Pale, only half metallic: full metal turns black in the dim maze.
	steel.albedo_color=Color("e2ddd4")
	steel.metallic=0.35
	steel.roughness=0.4
	steel.emission_enabled=true
	steel.emission=Color("3a2a20")
	glow=StandardMaterial3D.new()
	glow.albedo_color=Color("f45127")
	glow.emission_enabled=true
	glow.emission=Color("f45127")
	var maze=world.maze
	var kinds=["pit","wall","drop","pit"]
	for k in maze.marks.size():
		var i=maze.marks[k]-2
		if i<2 or i>=maze.path.size()-1: continue
		var p=maze.path[i]
		var x_axis=absi(maze.path[i+1]-p)==1
		var h={"kind":kinds[k%4],"index":i,"pos":world.point(i),"x_axis":x_axis,"t":-1.0}
		build(h,maze.grid[p])
		list.append(h)
	for g in 10:
		var at=maxi(maze.first[g]+2,maze.cuts[g]-1)
		if at>=maze.path.size(): continue
		var root=Node3D.new()
		add_child(root)
		root.position=world.point(at)
		var x_axis=absi(maze.path[at+1]-maze.path[at])==1 if at+1<maze.path.size() else true
		root.rotation.y=0.0 if x_axis else PI/2
		var warn=StandardMaterial3D.new()
		warn.albedo_color=Color("4a1208")
		warn.emission_enabled=true
		warn.emission=Color("f45127")
		warn.emission_energy_multiplier=0.15
		for side in [-1,1]:
			var strip=MeshInstance3D.new()
			strip.mesh=BoxMesh.new()
			strip.mesh.size=Vector3(2.2,0.04,0.08)
			strip.position=Vector3(0,0.02,side*1.15)
			strip.material_override=warn
			root.add_child(strip)
		var plate=MeshInstance3D.new()
		plate.mesh=BoxMesh.new()
		plate.mesh.size=Vector3(2.0,0.03,2.0)
		plate.material_override=world.materials.iron
		plate.position.y=0.015
		root.add_child(plate)
		var teeth=rack(root,Vector3.UP,2.0,2.0)
		teeth.position.y=-0.85
		spikes.append({"pos":root.position,"warn":warn,"teeth":teeth,"phase":float(g)*1.3})

# A bed of iron cones pointing along `up`, sized w by d.
func rack(parent,up,w,d):
	var bed=Node3D.new()
	parent.add_child(bed)
	var cone=CylinderMesh.new()
	cone.top_radius=0.0
	cone.bottom_radius=0.085
	cone.height=0.8
	cone.radial_segments=6
	var rows=int(d/0.36)
	var cols=int(w/0.36)
	for r in rows:
		for c in cols:
			var m=MeshInstance3D.new()
			m.mesh=cone
			m.material_override=steel
			m.position=Vector3((c-(cols-1)/2.0)*0.36,0.4,(r-(rows-1)/2.0)*0.36)
			bed.add_child(m)
	if up.dot(Vector3.UP)<-0.99: bed.basis=Basis(Vector3.RIGHT,PI)
	else: bed.basis=Basis(Quaternion(Vector3.UP,up.normalized()))
	return bed

func build(h,mask):
	var root=Node3D.new()
	add_child(root)
	root.position=h.pos
	# Local frame: x runs along the corridor, z runs across it.
	root.rotation.y=0.0 if h.x_axis else PI/2
	h.root=root
	match h.kind:
		"pit":
			var hole=MeshInstance3D.new()
			hole.mesh=BoxMesh.new()
			hole.mesh.size=Vector3(1.5,0.02,3.9)
			var dark=StandardMaterial3D.new()
			dark.albedo_color=Color("050405")
			dark.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
			hole.material_override=dark
			hole.position.y=0.012
			root.add_child(hole)
			for side in [-1,1]:
				var lip=MeshInstance3D.new()
				lip.mesh=BoxMesh.new()
				lip.mesh.size=Vector3(0.14,0.09,3.9)
				lip.material_override=world.materials.stone
				lip.position=Vector3(side*0.8,0.045,0)
				root.add_child(lip)
		"wall":
			# Mount the rack on whichever side wall the cell has.
			# Wall bits: 1 is +z, 2 is +x, 4 is -z, 8 is -x (see walls()).
			var side=1.0
			if h.x_axis: side=1.0 if mask&1 else -1.0
			else: side=1.0 if mask&2 else -1.0
			var plate=MeshInstance3D.new()
			plate.mesh=BoxMesh.new()
			plate.mesh.size=Vector3(2.2,2.0,0.12)
			plate.material_override=world.materials.iron
			plate.position=Vector3(0,1.24,side*1.78)
			root.add_child(plate)
			h.teeth=rack(root,Vector3(0,0,-side),2.0,1.8)
			# The spikes grow out of the plate: lift stretches their length.
			h.teeth.position=Vector3(0,1.24,side*1.72)
			h.teeth.scale.y=0.02
			h.side=side
		"drop":
			var tread=MeshInstance3D.new()
			tread.mesh=BoxMesh.new()
			tread.mesh.size=Vector3(1.45,0.05,1.45)
			tread.material_override=world.materials.brass
			tread.position.y=0.025
			root.add_child(tread)
			h.tread=tread
			var housing=MeshInstance3D.new()
			housing.mesh=BoxMesh.new()
			housing.mesh.size=Vector3(2.4,0.1,3.4)
			housing.material_override=world.materials.iron
			housing.position.y=3.6
			root.add_child(housing)
			h.teeth=rack(root,Vector3.DOWN,2.2,3.2)
			h.teeth.position.y=3.55
			h.teeth.scale.y=0.02

# Returns [kind, damage, slot] when the hero is hurt, else [].
func update(dt,p,move):
	clock+=dt
	var rolling=move=="roll"
	var airborne=move=="jump"
	var hurt=[]
	for s in spikes:
		var t=fmod(clock+s.phase,3.8)
		var height=clampf(minf((t-2.84)/0.12,(3.66-t)/0.32),0,1)
		s.warn.emission_energy_multiplier=2.6 if t>2.1 else 0.15
		s.teeth.position.y=-0.85+1.1*height*height*(3-2*height)
		if height>0.42 and p.distance_to(s.pos)<1.33 and not rolling and not airborne and hurt.is_empty():
			hurt=["spikes",40,-1]
	for h in list:
		var d=p-h.pos
		var along=d.x if h.x_axis else d.z
		var across=d.z if h.x_axis else d.x
		if h.t<0 and (p.distance_to(h.pos)>7 or absf(across)>1.98): continue
		match h.kind:
			"pit":
				if absf(along)<0.75 and absf(across)<1.95 and not airborne: hurt=["pit",30,h.index]
			"wall","drop":
				var drop=h.kind=="drop"
				if h.t<0:
					if absf(along)>(1.68 if drop else 2.1): continue
					h.t=0.0
					if drop: h.tread.position.y=0.005
				h.t+=dt
				var lift=clampf(minf((h.t-0.32)/0.14,(1.15-h.t)/0.4),0,1)
				if drop:
					h.teeth.scale.y=0.02+lift*3.6
					if h.t>=0.39 and not h.get("checked",false):
						h.checked=true
						if not rolling and absf(along)<1.5 and hurt.is_empty(): hurt=["drop",45,h.index]
				else:
					h.teeth.scale.y=0.02+lift*4.2
					if lift>0.55 and not rolling and absf(along)<1.15 and hurt.is_empty(): hurt=["wall",40,h.index]
				if h.t>1.6:
					h.t=-1.0
					h.checked=false
					if drop: h.tread.position.y=0.025
	return hurt
