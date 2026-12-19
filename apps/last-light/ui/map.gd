extends Control
# Draw the walls once. Only the heading arrow moves during play.
var maze
var arrow
var gate_pos
var step
const EDGE=9.0

func setup(world,index):
	maze=world.maze
	step=(size.x-2*EDGE)/maze.size
	gate_pos=at(world.doors[index].at if index<10 else world.exit_pos)
	arrow=TextureRect.new()
	arrow.texture=preload("res://content/icons/north.svg")
	arrow.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
	arrow.size=Vector2(17,17)
	arrow.pivot_offset=arrow.size/2
	arrow.modulate=Color("ffab46")
	arrow.mouse_filter=Control.MOUSE_FILTER_IGNORE
	add_child(arrow)
	update_arrow(world)

func at(p):
	return Vector2(p.x/4+0.5,maxf(0.2,-p.z/4+0.5))*step+Vector2.ONE*EDGE

func update_arrow(world):
	arrow.position=at(world.hero.position)-arrow.pivot_offset
	arrow.rotation=PI-world.yaw

func _draw():
	if not maze:return
	draw_rect(Rect2(Vector2.ZERO,size),Color("09090bd8"))
	var edges=PackedVector2Array()
	var x=Vector2.RIGHT*step
	var y=Vector2.DOWN*step
	for i in maze.grid.size():
		var mask=maze.grid[i]
		var p=Vector2(i%maze.size,i/maze.size)*step+Vector2.ONE*EDGE
		if mask&1 and i: edges.append_array([p,p+x])
		if mask&8: edges.append_array([p,p+y])
	var w=size.x
	edges.append_array([Vector2(w-EDGE,EDGE),size-Vector2.ONE*EDGE,Vector2(EDGE,w-EDGE),size-Vector2.ONE*EDGE])
	draw_multiline(edges,Color("ece7d8c9"),1.1)
	for p in [Vector2.ZERO,Vector2(w,0),size,Vector2(0,w)]:
		var v=(size/2-p).sign()
		var a=p+v*3
		draw_polyline(PackedVector2Array([a+Vector2(14*v.x,0),a,a+Vector2(0,14*v.y)]),Color("f0a868"),2)
	draw_circle(gate_pos,6,Color("070909"))
	draw_circle(gate_pos,4,Color("67ffbf"))
