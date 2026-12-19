extends CanvasLayer
const Diagram=preload("res://ui/diagram.gd")
const Device=preload("res://ui/device.gd")
const Map=preload("res://ui/map.gd")
const GOLD=Color("f6ca89")
const PALE=Color("fff1ce")
const MUTED=Color("cdb8a3")
const INK=Color("2e1a11")
const BODY=preload("res://content/fonts/imfellenglish.ttf")
var display=FontVariation.new()
var frame
var overlay
var timer
var action
var pad
var knob
var compass
var status
var vitals
var stamina
var heals
var supply
var map
var rig
var strip
var note
var page
var feedback
var lens
var handle
var save_error=false
var icons={}

func _ready():
	display.base_font=preload("res://content/fonts/cinzel.ttf")
	display.variation_opentype={TextServerManager.get_primary_interface().name_to_tag("wght"):800}
	var gradient=Gradient.new()
	gradient.offsets=PackedFloat32Array([0,0.54,1])
	gradient.colors=PackedColorArray([Color("371814"),Color("130f15"),Color("040408")])
	var bg=GradientTexture2D.new()
	bg.gradient=gradient
	bg.fill=GradientTexture2D.FILL_RADIAL
	bg.fill_from=Vector2(0.5,0.35)
	bg.fill_to=Vector2(1,0.85)
	overlay=TextureRect.new()
	overlay.texture=bg
	overlay.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
	overlay.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	overlay.mouse_filter=Control.MOUSE_FILTER_IGNORE
	add_child(overlay)
	frame=Control.new()
	frame.mouse_filter=Control.MOUSE_FILTER_IGNORE
	frame.size=Vector2(1280,720)
	add_child(frame)
	get_viewport().size_changed.connect(fit)
	fit()

func fit():
	var dims=get_viewport().get_visible_rect().size
	var k=minf(dims.x/1280.0,dims.y/720.0)
	frame.scale=Vector2.ONE*k
	frame.position=(dims-frame.size*k)*0.5

func put(node,x,y,w,h,parent=null):
	(parent if parent else page).add_child(node)
	node.position=Vector2(x,y)
	node.size=Vector2(w,h)
	node.mouse_filter=Control.MOUSE_FILTER_IGNORE
	return node

func boxstyle(bg,edge,radius=2,width=2):
	var s=StyleBoxFlat.new()
	s.bg_color=Color(bg)
	s.border_color=Color(edge)
	s.set_corner_radius_all(radius)
	s.set_border_width_all(width)
	return s

func panel(x,y,w,h,bg="140e11dc",edge="93663f",radius=2):
	var n=put(Panel.new(),x,y,w,h)
	n.add_theme_stylebox_override("panel",boxstyle(bg,edge,radius))
	return n

func text(value,x,y,w,h,px=26,color=PALE,font=null):
	var n=put(Label.new(),x,y,w,h)
	n.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	n.vertical_alignment=VERTICAL_ALIGNMENT_CENTER
	n.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
	n.add_theme_color_override("font_color",color)
	n.add_theme_font_size_override("font_size",px)
	n.add_theme_constant_override("line_spacing",0)
	if font: n.add_theme_font_override("font",font)
	n.text=value
	return n

func caps(value,x,y,w,h,px=24,color=GOLD):
	return text(value.to_upper(),x,y,w,h,px,color,display)

func pic(id,x,y,w,h):
	var n=put(TextureRect.new(),x,y,w,h)
	n.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
	n.stretch_mode=TextureRect.STRETCH_KEEP_ASPECT_COVERED
	n.texture=load("res://content/"+id)
	return n

func symbol(id):
	if not icons.has(id): icons[id]=load("res://content/icons/"+id+".svg")
	return icons[id]

func glyph(id,x,y,w,color=GOLD):
	var n=put(TextureRect.new(),x,y,w,w)
	n.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
	n.texture=symbol(id)
	n.modulate=color
	return n

func set_icon(button,id,description):
	button.icon=symbol(id)
	button.tooltip_text=description

func button(id,description,x,y,w,h,fn,primary=false,round_shape=false):
	var n=put(Button.new(),x,y,w,h)
	n.mouse_filter=Control.MOUSE_FILTER_STOP
	n.focus_mode=Control.FOCUS_ALL
	n.expand_icon=true
	n.icon_alignment=HORIZONTAL_ALIGNMENT_CENTER
	n.add_theme_constant_override("icon_max_width",int(minf(w,h)*0.54))
	set_icon(n,id,description)
	var radius=int(h/2) if round_shape else 3
	for state in ["normal","hover","focus","pressed"]:
		var bg="170f10d9" if not primary else "822c1e"
		if state=="hover": bg="5b271b"
		if state=="pressed": bg="b85427"
		var edge="aa7a48" if state=="normal" and not primary else "ffda91"
		n.add_theme_stylebox_override(state,boxstyle("00000000" if state=="focus" else bg,edge,radius,3 if state=="focus" else 2))
		n.add_theme_color_override("icon_"+state+"_color",PALE if primary or state!="normal" else GOLD)
	n.pressed.connect(fn)
	return n

# Text buttons styled like the web game's: Cinzel capitals, red primary,
# dark secondary, thin gold edge, square corners.
func word(label,description,x,y,w,h,fn,primary=false):
	var n=put(Button.new(),x,y,w,h)
	n.mouse_filter=Control.MOUSE_FILTER_STOP
	n.focus_mode=Control.FOCUS_ALL
	n.text=label.to_upper()
	n.tooltip_text=description
	n.add_theme_font_override("font",display)
	n.add_theme_font_size_override("font_size",17)
	n.add_theme_constant_override("outline_size",0)
	for state in ["normal","hover","focus","pressed"]:
		var bg="8a2a1b" if primary else "120c0dcc"
		if state=="hover": bg="a3361f" if primary else "3a2116"
		if state=="pressed": bg="b85427"
		var edge="e0a35c" if primary else "8f6a45"
		if state=="focus": edge="ffda91"
		n.add_theme_stylebox_override(state,boxstyle(bg,edge,0,2 if primary else 1))
		n.add_theme_color_override("font_color" if state=="normal" else "font_"+state+"_color",Color("ffe9c7") if primary else Color("e6c79a"))
	n.pressed.connect(fn)
	return n

# A pointy-sided hexagon behind an icon, like the gate toolbar on the web.
func hexbutton(id,description,x,y,fn):
	var w=66.0
	var h=58.0
	var back=put(Control.new(),x,y,w,h)
	back.draw.connect(func():
		var pts=PackedVector2Array([Vector2(w*0.22,0),Vector2(w*0.78,0),Vector2(w,h*0.5),Vector2(w*0.78,h),Vector2(w*0.22,h),Vector2(0,h*0.5)])
		back.draw_colored_polygon(pts,Color("1b1310e6"))
		pts.append(pts[0])
		back.draw_polyline(pts,Color("6e5136"),1.5,true))
	var n=button(id,description,x,y,w,h,fn)
	n.add_theme_constant_override("icon_max_width",24)
	for state in ["normal","hover","focus","pressed"]:
		n.add_theme_stylebox_override(state,StyleBoxEmpty.new())
	n.add_theme_color_override("icon_normal_color",Color("e9cf9d"))
	return n

# The gate room: a dark stone wall, a rusty side rail with two slots, the
# toolbar (back, reset, clock, try-lamps) and the room's title.
func gate_room(title,number,tries,back,reset=Callable()):
	clear(false)
	var wall=put(TextureRect.new(),0,0,1280,720)
	wall.texture=load("res://content/old_stone_wall_diff.jpg")
	wall.stretch_mode=TextureRect.STRETCH_TILE
	wall.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
	wall.modulate=Color(0.46,0.4,0.34)
	var shade=put(ColorRect.new(),0,0,1280,74)
	shade.color=Color(0.05,0.035,0.03,0.55)
	var rail=put(TextureRect.new(),1166,0,114,720)
	rail.texture=load("res://content/rusty_metal_02_diff.jpg")
	rail.stretch_mode=TextureRect.STRETCH_TILE
	rail.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
	rail.modulate=Color(0.5,0.4,0.33)
	var seam=put(ColorRect.new(),1160,0,8,720)
	seam.color=Color(0,0,0,0.5)
	panel(1178,14,88,88,"1a120ee0","7d5a3a",0)
	hexbutton("back","Back",20,9,back)
	if reset.is_valid(): hexbutton("reset","Reset device",160,9,reset)
	panel(228,21,80,36,"0b0807f2","00000000",0)
	timer=text("",228,19,80,38,24,Color("f3dfb6"),display)
	for i in 3:
		var lit=i<tries
		panel(320+i*20,31,14,14,"d34a30" if lit else "3a1f18","ff9a6e" if lit else "57352a",7)
	caps(title,380,14,560,50,29,Color("e9c78a"))
	var tag=caps("Gate %d / 10"%number,1166,676,110,36,15,Color("e9c78a"))
	return tag

func clear(dim=true,framed=true):
	if page:
		page.hide()
		page.queue_free()
	timer=null
	rig=null
	page=Control.new()
	frame.add_child(page)
	page.size=frame.size
	page.mouse_filter=Control.MOUSE_FILTER_IGNORE
	overlay.visible=dim
	if dim and framed:
		panel(35,26,1210,668,"211313b5","a07041")
		panel(43,34,1194,652,"100c108c","69452f")
	if save_error: text("Checkpoint unavailable • storage full",370,0,540,25,18)

func header(tag,title):
	caps(tag,80,67,1120,42,22)
	caps(title,64,111,1152,83,47,PALE)

func cover(resume,choose,play,guide):
	clear(true,false)
	pic("icons/compass.svg",580,78,120,120)
	caps("Dread Maze",440,200,400,28,15,Color("b08a5c"))
	caps("The Last",240,228,800,96,82,Color("702519"))
	caps("The Last",240,224,800,96,82,PALE)
	caps("Light",240,316,800,96,82,Color("702519"))
	caps("Light",240,312,800,96,82,PALE)
	text("Four shards. Seven prisoners. One name you cannot remember.",190,412,900,44,24,PALE,BODY)
	# Icon buttons only; the tooltip names each one.
	var row=[["play","Continue the escape",play,true],["new","Start a new journey",choose,false],["help","Controls",guide,false]] if resume else [["play","Begin the escape",choose,true],["compass","Chapter I",chapter.bind(choose,guide),false],["help","Controls",guide,false]]
	for i in row.size():
		var big=i==0
		var size=104 if big else 84
		var x=640+(i-1)*150-size/2
		button(row[i][0],row[i][1],x,476+(0 if big else 10),size,size,row[i][2],row[i][3],true)

func chapter(choose,guide):
	card("Chapter I","The Awakening","Break all ten seals. The clock keeps running at each gate. Three wrong attempts cost a life.",[
		["play","Begin the escape",choose,true],["back","Back",func():cover(false,choose,Callable(),guide)]])

# Medea is the guide (an NPC), so she is never on this list.
const HEROES=[["Ninja","Ninja","Stars & swift rolls","hero",1.73],["Maria","Maria","Sword combos","maria",1.73],["Erika","Erika Archer","Recurve bow","erika",1.72]]
const PLAYABLE=["Ninja","Maria"]
const Turntable=preload("res://ui/turntable.gd")
var picked_grade="senior"
var survivor=0
var stage
var survivor_name
var survivor_tag
var survivor_go
var chooser

func play_survivor():
	var who=HEROES[survivor]
	if who[0] in PLAYABLE: chooser.call(picked_grade,who[0])

func grades(data,choose,back,grade="senior"):
	picked_grade=grade
	clear(true,false)
	caps("The escape",240,22,800,22,14,Color("b08a5c"))
	caps("Choose your survivor",240,44,800,52,36,PALE)
	var bands=["junior","middle","senior"]
	var hints=["The note gives the answer","The note explains the rule","Cryptic notes and harder locks"]
	for i in 3:
		var id=bands[i]
		# Grade band: a tier icon button with its label beside it.
		var x=236+i*272
		var b=button("tier"+str(i+1),data.tiers[id].label+": "+hints[i],x,104,60,60,func():grades(data,choose,back,id),false,true)
		if id==picked_grade:
			for state in ["normal","hover","focus","pressed"]:
				b.add_theme_stylebox_override(state,boxstyle("3a2416","f1c46d",30,3))
		var label=caps(data.tiers[id].label,x+68,106,196,28,15,GOLD if id==picked_grade else PALE)
		label.horizontal_alignment=HORIZONTAL_ALIGNMENT_LEFT
		var hint=text(hints[i],x+68,134,200,26,13,MUTED,BODY)
		hint.horizontal_alignment=HORIZONTAL_ALIGNMENT_LEFT
	# The plinth: drag to turn the survivor, lens for a close look.
	var glow=put(ColorRect.new(),340,186,600,400)
	glow.color=Color(0.32,0.12,0.07,0.22)
	stage=put(Turntable.new(),340,186,600,400)
	button("back","Previous survivor",226,346,80,80,func():pick_survivor((survivor+HEROES.size()-1)%HEROES.size(),choose),false,true)
	button("forward","Next survivor",974,346,80,80,func():pick_survivor((survivor+1)%HEROES.size(),choose),false,true)
	button("lens","Look closely",974,500,80,80,func():stage.inspect(),false,true)
	survivor_name=caps("",340,560,600,38,28,PALE)
	survivor_tag=text("",340,596,600,26,18,MUTED,BODY)
	chooser=choose
	survivor_go=button("play","Play as this survivor",592,640,96,76,play_survivor,true,true)
	survivor_go.name="Choose"
	button("home","Back to the title",40,640,76,76,back,false,true)
	pick_survivor(survivor,choose)

func pick_survivor(i,choose):
	survivor=i
	var who=HEROES[i]
	var open=who[0] in PLAYABLE
	stage.show_person(who[3],who[4])
	survivor_name.text=who[1]
	survivor_tag.text=("%s   ·   %d of %d"%[who[2],i+1,HEROES.size()]) if open else "Coming in the next update"
	set_icon(survivor_go,"play" if open else "unlock","Play as "+who[1] if open else who[1]+" arrives in the next update")
	survivor_go.disabled=not open
	survivor_go.modulate=Color.WHITE if open else Color(1,1,1,0.45)

func card(tag,title,words,options):
	clear()
	header(tag,title)
	var responses=options[0][0]=="talk" or options[0][0]=="check"
	text(words,133,198,1014,142 if responses else 236,31,PALE,BODY)
	for i in options.size():
		var opt=options[i]
		if opt[0]=="check" or opt[0]=="talk":
			var y=353+i*99
			var b=button(opt[0],opt[1],121,y,1038,85,opt[2])
			b.icon_alignment=HORIZONTAL_ALIGNMENT_LEFT
			b.add_theme_constant_override("icon_max_width",45)
			text(opt[1],195,y+1,929,83,26,PALE,BODY)
		else:
			var x=640+int((i-(options.size()-1)*0.5)*130)
			var primary=opt.size()>3 and opt[3]
			var size=96 if primary else 80
			button(opt[0],opt[1],x-size/2,(560 if responses else 520)+(0 if primary else 8),size,size,opt[2],primary,true)

var hero="Ninja"

# One turn of the conversation at a time, like a carousel. The speaker's
# face sits beside their words; back and next arrows move between turns.
func talk(beat,offset,advance,back=Callable()):
	clear()
	caps(beat.title,80,43,1120,62,35)
	var line=beat.lines[offset]
	var you=line[0]=="you"
	var face_x=96 if you else 984
	var face=pic("face-"+hero+".jpg" if you else "face-Medea.jpg",face_x,170,200,200)
	panel(face_x,170,200,200,"00000000","c9a25a")
	caps(hero if you else "Medea",face_x,378,200,30,18,GOLD)
	var left=320 if you else 96
	panel(left,150,864,300,"f3e7cc" if you else "e4d3ae","bb8d55",14)
	var said=text(line[1],left+34,166,796,268,34,INK,BODY)
	said.horizontal_alignment=HORIZONTAL_ALIGNMENT_LEFT
	var last=offset+1>=beat.lines.size()
	var prev=button("back","Previous line",470,520,80,80,back if back.is_valid() else func():pass,false,true)
	prev.disabled=not back.is_valid()
	prev.modulate.a=1.0 if back.is_valid() else 0.35
	caps("%d / %d"%[offset+1,beat.lines.size()],560,540,160,40,18,MUTED)
	button("check" if last else "forward","Continue" if last else "Next line",730,512,96,96,advance,true,true)

func guide(back):
	clear()
	header("The Last Light","Controls")
	var items=[["run","Move with the left stick. Drag on the right to turn."],["pack","Open the field journal"],["heal","Use medicine"],["seal","Examine a gate"],["chest","Open a coffer"],["talk","Speak to a prisoner"],["lens","Inspect an engraving"],["unlock","Pull the handle or free a prisoner"],["jump","Jump  (Space)"],["roll","Dodge roll  (Shift)"]]
	for i in items.size():
		var x=99+563*(i%2)
		var y=186+76*(i/2)
		glyph(items[i][0],x,y+11,50)
		text(items[i][1],x+76,y,451,72,24,PALE,BODY).horizontal_alignment=HORIZONTAL_ALIGNMENT_LEFT
	button("back","Back",600,590,80,80,back)

func bar(y,colour):
	var surround=panel(49,y,276,16,"150e11","aa8356",0)
	surround.get_theme_stylebox("panel").skew=Vector2(0.29,0)
	var fill=put(ColorRect.new(),2,2,272,12,surround)
	fill.color=Color(colour)
	return fill

# Bottom-right thumb cluster, spaced so no two buttons touch.
const CLUSTER={"use":Rect2(1112,552,120,120),"jump":Rect2(986,584,90,90),"roll":Rect2(1128,438,90,90),"heal":Rect2(1004,468,82,82)}
var controls=[]

func hud(pause_game,use,heal,journal,world,run,jump=Callable(),roll=Callable()):
	clear(false)
	status=caps("I   The Awakening",45,23,315,34,20)
	status.horizontal_alignment=HORIZONTAL_ALIGNMENT_LEFT
	vitals=bar(64,"c94937")
	stamina=bar(87,"60b6a5")
	supply=text("",46,111,348,39,18)
	supply.horizontal_alignment=HORIZONTAL_ALIGNMENT_LEFT
	for label in [status,supply]:
		label.add_theme_color_override("font_outline_color",Color("09070a"))
		label.add_theme_constant_override("outline_size",6)
	panel(456,18,368,52,"100b0bcf","00000000")
	compass=text("",460,19,360,49,21,PALE)
	panel(557,71,166,47,"120d0dd8","9a704b")
	timer=text("",561,70,158,48,25,GOLD)
	button("pause","Pause",914,23,76,76,pause_game)
	button("pack","Field journal",1006,23,76,76,journal)
	map=put(Map.new(),1096,23,158,158)
	map.setup(world,run.gate)
	pad=panel(65,432,214,214,"130c0d8f","e9b56b99",105)
	knob=panel(133,500,78,78,"ebbd83ae","ffe6b7ee",39)
	controls=[]
	var r=CLUSTER.heal
	controls.append(button("heal","Use medicine",r.position.x,r.position.y,r.size.x,r.size.y,heal,false,true))
	heals=text(str(run.heals),r.end.x-30,r.end.y-30,40,32,20,PALE)
	heals.add_theme_constant_override("outline_size",5)
	for move in [["jump","Jump",jump],["roll","Dodge roll",roll]]:
		r=CLUSTER[move[0]]
		controls.append(button(move[0],move[1],r.position.x,r.position.y,r.size.x,r.size.y,move[2],false,true))
	r=CLUSTER.use
	action=button("seal","Nothing to use here",r.position.x,r.position.y,r.size.x,r.size.y,use,true,true)
	controls.append(action)
	ready_action(false)

# The use button never hides; it dims until something is in reach.
func ready_action(on):
	action.disabled=not on
	action.modulate=Color.WHITE if on else Color(1,1,1,0.62)

# A short warning in the middle of the screen that fades away.
func flash(words):
	var label=caps(words,240,250,800,60,34,Color("ff8766"))
	label.add_theme_color_override("font_outline_color",Color("1a0806"))
	label.add_theme_constant_override("outline_size",8)
	var fade=label.create_tween()
	fade.tween_interval(0.7)
	fade.tween_property(label,"modulate:a",0.0,0.6)
	fade.tween_callback(label.queue_free)

func on_control(p):
	for b in controls:
		if b.get_rect().has_point(p): return true
	return false

func quiz(q,data,submit,leave,warning,coffer,number=1):
	gate_room("A locked coffer" if coffer else "Reasoning lock",number,3,leave)
	var veil=put(ColorRect.new(),0,74,1160,646)
	veil.color=Color(0,0,0,0.38)
	# Card: cream paper, dark header strip, bold question, figure, A–D.
	panel(178,92,804,606,"fbf3df","8a5a2b",0)
	panel(184,98,792,594,"00000000","c99a5c",0)
	var head=panel(186,100,788,42,"2a1a10","2a1a10",0)
	caps("Reasoning lock",204,100,400,42,15,Color("f1dcb4")).horizontal_alignment=HORIZONTAL_ALIGNMENT_LEFT
	var band=caps(data.tiers[q.tier].label,560,100,396,42,15,Color("e3b062"))
	band.horizontal_alignment=HORIZONTAL_ALIGNMENT_RIGHT
	var ask=text(q.text,210,148,740,74,25,INK,BODY)
	ask.horizontal_alignment=HORIZONTAL_ALIGNMENT_LEFT
	panel(206,226,748,334,"fbf3df","e1cfa8",0)
	var figure=put(Diagram.new(),214,232,732,322)
	figure.question=q
	var said=text(warning,206,560,748,34,20,Color("a3241a"),BODY)
	if warning.is_empty(): said.text="Coffer" if coffer else "Answer to open the keeper’s note"
	if warning.is_empty(): said.add_theme_color_override("font_color",Color("7a6040"))
	for i in 4:
		var x=206+i*190
		var b=put(Button.new(),x,598,178,74)
		b.mouse_filter=Control.MOUSE_FILTER_STOP
		b.tooltip_text="Choose "+q.choices[i]
		b.text="   "+q.choices[i]
		b.add_theme_font_override("font",display)
		b.add_theme_font_size_override("font_size",28)
		for state in ["normal","hover","focus","pressed"]:
			b.add_theme_stylebox_override(state,boxstyle("fffaf0" if state=="normal" else "f3e2bf","24170b",0,2))
			b.add_theme_color_override("font_color" if state=="normal" else "font_"+state+"_color",INK)
		b.pressed.connect(submit.bind(i))
		var letter=panel(x+22,622,28,28,"24170b","24170b",14)
		caps("ABCD"[i],x+22,622,28,28,15,Color("fbf3df"))

func readable(s,g):
	s=s.replace('<span class="etch-copy">',"\n").replace("</span>","")
	for i in 6: s=s.replace(g.data.icons[i],["Moon","Star","Crown","Sun","Rook","Spade"][i])
	return s.replace("↝","→")

func bench(g,number,tries,back,unlock):
	gate_room(g.data.titles[g.kind],number,tries,back,func():g.reset();rig.reveal=false;rig.rebuild())
	rig=put(Device.new(),40,96,760,424)
	rig.mouse_filter=Control.MOUSE_FILTER_STOP
	rig.setup(g)
	var plaque=panel(170,548,500,64,"2b1b10e6","8a6239",0)
	strip=text("",176,548,488,64,20,GOLD)
	var inscription=readable(g.mark(),g)
	if g.tier=="senior":
		strip.text="·   ·   ·    ◇    ·   ·   ·"
		lens=button("lens","Inspect",1178,116,88,88,magnify.bind(inscription))
		lens.add_theme_constant_override("icon_max_width",52)
		for state in ["normal","hover","focus","pressed"]:
			lens.add_theme_stylebox_override(state,boxstyle("1a120ee0" if state=="normal" else "3a2416","7d5a3a" if state=="normal" else "e9c78a",0,2))
	else:
		plaque.visible=false
	# Parchment note pinned to the wall, slightly askew.
	var paper=panel(846,96,304,262,"e8d3a3","c7a66b",0)
	paper.pivot_offset=paper.size/2
	paper.rotation=-0.03
	paper.get_theme_stylebox("panel").shadow_color=Color(0,0,0,0.45)
	paper.get_theme_stylebox("panel").shadow_size=8
	var pin=panel(990,102,14,14,"8a8780","4a4640",7)
	pin.pivot_offset=pin.size/2
	var heading=caps("Keeper’s note",860,118,276,24,13,Color("8a5a2b"))
	heading.rotation=-0.03
	note=text(readable(g.note(),g),862,142,272,206,19,INK,BODY)
	note.rotation=-0.03
	# Iron backplate and brass lever, then the gold UNSEAL plate.
	handle=pic("handle.svg",970,376,138,200)
	handle.stretch_mode=TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	handle.pivot_offset=Vector2(45,77)
	var trigger=button("unlock","Pull the handle",960,372,158,208,unlock)
	trigger.self_modulate=Color(1,1,1,0)
	# Brass unseal plate: an unlock icon, no words.
	var plate=button("unlock","Turn the handle to unseal",1003,588,72,56,unlock)
	for state in ["normal","hover","focus","pressed"]:
		plate.add_theme_stylebox_override(state,boxstyle("c9a04e" if state=="normal" else "e3bc63","7a5a22",0,1))
		plate.add_theme_color_override("icon_"+state+"_color",Color("2a1a0a"))
	feedback=text("",846,636,304,40,18,Color("f0cf95"),BODY)

func magnify(inscription):
	if lens.icon==symbol("lens"):
		set_icon(lens,"close","Close lens")
		strip.text=inscription
		var glass=panel(160,172,486,300,"22160bfb","edbd77",140)
		glass.name="Lens"
		var t=text(inscription,203,211,401,221,36,GOLD)
		t.name="Enlarged"
		rig.visible=false
	else:
		set_icon(lens,"lens","Inspect")
		strip.text="·   ·   ·    ◇    ·   ·   ·"
		page.get_node("Lens").queue_free()
		page.get_node("Enlarged").queue_free()
		rig.visible=true
