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
	pic("icons/compass.svg",541,60,198,198)
	caps("The Last Light",40,267,1200,135,107,Color("702519"))
	caps("The Last Light",40,261,1200,135,107,PALE)
	text("Four shards. Seven prisoners. One name you cannot remember.",90,400,1100,65,34,PALE,BODY)
	button("play","Continue" if resume else "Begin the escape",568,505,144,100,play if resume else choose,true)
	if resume: button("new","New journey",452,515,85,80,choose)
	button("help","Controls",743,515,85,80,guide)
	if not resume: button("pack","Chapter I",452,515,85,80,chapter.bind(choose,guide))

func chapter(choose,guide):
	card("Chapter I","The Awakening","Break all ten seals. The clock keeps running at each gate. Three wrong attempts cost a life.",[
		["play","Begin the escape",choose,true],["back","Back",func():cover(false,choose,Callable(),guide)]])

func grades(data,choose,back):
	clear()
	header("The escape","Who is playing?")
	for i in 3:
		var id=["junior","middle","senior"][i]
		var x=89+i*374
		var b=button("tier"+str(i+1),data.tiers[id].label,x,236,354,257,choose.bind(id))
		b.icon_alignment=HORIZONTAL_ALIGNMENT_CENTER
		b.vertical_icon_alignment=VERTICAL_ALIGNMENT_TOP
		b.add_theme_constant_override("icon_max_width",63)
		caps(data.tiers[id].label,x+5,316,344,59,31,PALE)
		text(["The note gives the answer","The note explains the rule","Cryptic notes and harder locks"][i],x+25,381,304,90,27,MUTED,BODY)
	button("back","Back",593,550,94,80,back)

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
			var x=584+int((i-(options.size()-1)*0.5)*145)
			if responses: x-=73
			button(opt[0],opt[1],x,500,112,91,opt[2],opt.size()>3 and opt[3])

func talk(beat,offset,advance):
	clear()
	caps(beat.title,80,43,1120,62,35)
	for i in mini(4,beat.lines.size()-offset):
		var line=beat.lines[i+offset]
		var you=line[0]=="you"
		var y=116+i*118
		var x=91 if you else 224
		var face=pic("face-Ninja.jpg" if you else "face-Medea.jpg",x+(0 if you else 872),y+24,80,80)
		panel(face.position.x,face.position.y,80,80,"00000000","c9a25a")
		var left=x+(94 if you else 0)
		panel(left,y,858,104,"f3e7cc" if you else "e4d3ae","bb8d55",12)
		text(line[1],left+15,y+3,828,98,26,INK,BODY)
	button("forward","Continue" if offset+4>=beat.lines.size() else "Next",583,599,114,76,advance,true)

func guide(back):
	clear()
	header("The Last Light","Controls")
	var items=[["run","Move with the left stick. Drag on the right to turn."],["pack","Open the field journal"],["heal","Use medicine"],["seal","Examine a gate"],["chest","Open a coffer"],["talk","Speak to a prisoner"],["lens","Inspect an engraving"],["unlock","Pull the handle or free a prisoner"]]
	for i in items.size():
		var x=99+563*(i%2)
		var y=200+89*(i/2)
		glyph(items[i][0],x,y+10,55)
		text(items[i][1],x+76,y,451,77,26,PALE,BODY).horizontal_alignment=HORIZONTAL_ALIGNMENT_LEFT
	button("back","Back",590,580,100,79,back)

func bar(y,colour):
	var surround=panel(49,y,276,16,"150e11","aa8356",0)
	surround.get_theme_stylebox("panel").skew=Vector2(0.29,0)
	var fill=put(ColorRect.new(),2,2,272,12,surround)
	fill.color=Color(colour)
	return fill

func hud(pause_game,use,heal,journal,world,run):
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
	button("heal","Use medicine",1080,500,115,115,heal,false,true)
	heals=text(str(run.heals),1157,579,50,42,21,PALE)
	heals.add_theme_constant_override("outline_size",5)
	action=button("seal","Examine seal",584,534,112,112,use,true,true)
	action.visible=false

func quiz(q,data,submit,leave,warning,coffer):
	clear()
	caps("Reasoning lock    /    "+data.tiers[q.tier].label,225,44,830,56,25)
	button("back","Back",59,47,90,75,leave)
	timer=text("",1040,43,167,60,26,GOLD)
	text(q.text,160,100,960,90,28,PALE,BODY)
	panel(290,197,700,309,"f7eacc","d7ae63")
	var figure=put(Diagram.new(),300,200,680,303)
	figure.question=q
	text(warning if warning else ("Coffer" if coffer else "Keeper’s note"),217,510,846,44,23,GOLD,BODY)
	for i in 4:
		var x=99+i*273
		var b=button("check","Choose "+q.choices[i],x,561,258,93,submit.bind(i))
		b.icon_alignment=HORIZONTAL_ALIGNMENT_LEFT
		b.add_theme_constant_override("icon_max_width",39)
		text(q.choices[i],x+44,561,203,93,34)

func readable(s,g):
	s=s.replace('<span class="etch-copy">',"\n").replace("</span>","")
	for i in 6: s=s.replace(g.data.icons[i],["Moon","Star","Crown","Sun","Rook","Spade"][i])
	return s.replace("↝","→")

func bench(g,number,tries,back,unlock):
	clear()
	button("back","Back",60,50,91,76,back)
	caps("Seal %02d    /    %s"%[number,g.data.titles[g.kind]],164,47,840,72,32)
	timer=text("",1010,49,193,60,28)
	panel(57,139,697,422,"140d09ca","a16f42")
	rig=put(Device.new(),66,157,680,380)
	rig.mouse_filter=Control.MOUSE_FILTER_STOP
	rig.setup(g)
	button("reset","Reset device",62,581,98,77,func():g.reset();rig.reveal=false;rig.rebuild())
	strip=text("",181,571,549,96,22,GOLD)
	var inscription=readable(g.mark(),g)
	if g.tier=="senior":
		strip.text="·   ·   ·    ◇    ·   ·   ·"
		lens=button("lens","Inspect",640,581,98,77,magnify.bind(inscription))
		strip.size.x=445
	panel(778,139,437,272,"ead1a7","a8783f")
	caps("Keeper’s note",792,150,410,43,21,Color("6f3618"))
	note=text(readable(g.note(),g),795,194,403,203,24,INK,BODY)
	handle=pic("handle.svg",808,426,136,216)
	handle.stretch_mode=TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	handle.pivot_offset=Vector2(45,77)
	button("unlock","Unseal",994,462,127,104,unlock,true)
	var trigger=button("unlock","Pull the handle",790,420,157,233,unlock)
	trigger.self_modulate=Color(1,1,1,0)
	feedback=text("%d attempts left"%tries,930,585,266,69,23,GOLD,BODY)

func magnify(inscription):
	if lens.icon==symbol("lens"):
		set_icon(lens,"close","Close lens")
		strip.text=inscription
		var glass=panel(160,172,486,300,"22160bfb","edbd77",140)
		glass.name="Lens"
		var t=text(inscription,203,211,401,221,36,GOLD)
		t.name="Enlarged"
		rig.mouse_filter=Control.MOUSE_FILTER_IGNORE
	else:
		set_icon(lens,"lens","Inspect")
		strip.text="·   ·   ·    ◇    ·   ·   ·"
		page.get_node("Lens").queue_free()
		page.get_node("Enlarged").queue_free()
		rig.mouse_filter=Control.MOUSE_FILTER_STOP
