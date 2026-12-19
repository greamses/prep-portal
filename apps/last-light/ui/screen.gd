extends CanvasLayer
const Diagram=preload("res://ui/diagram.gd")
const Device=preload("res://ui/device.gd")
const GOLD=Color("ffd18c")
const PALE=Color("ffedd2")
const MUTED=Color("c6ae95")
var frame
var overlay
var timer
var action
var pad
var knob
var compass
var status
var rig
var strip
var note
var page
var feedback
var lens
var handle
var heading
var save_error=false

func _ready():
	var bg=ColorRect.new()
	bg.color=Color("0d0a0c")
	bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	bg.mouse_filter=Control.MOUSE_FILTER_IGNORE
	add_child(bg)
	overlay=bg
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

func boxstyle(bg,edge,radius=10,width=2):
	var s=StyleBoxFlat.new()
	s.bg_color=Color(bg)
	s.border_color=Color(edge)
	s.set_corner_radius_all(radius)
	s.set_border_width_all(width)
	return s

func panel(x,y,w,h,bg="180f0eee",edge="946533",radius=10):
	var n=put(Panel.new(),x,y,w,h)
	n.add_theme_stylebox_override("panel",boxstyle(bg,edge,radius))
	return n

func text(value,x,y,w,h,px=26,color=PALE):
	var n=put(Label.new(),x,y,w,h)
	n.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
	n.vertical_alignment=VERTICAL_ALIGNMENT_CENTER
	n.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
	n.add_theme_color_override("font_color",color)
	n.add_theme_font_size_override("font_size",px)
	n.text=value
	return n

func pic(id,x,y,w,h):
	var n=put(TextureRect.new(),x,y,w,h)
	n.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
	n.stretch_mode=TextureRect.STRETCH_KEEP_ASPECT_COVERED
	n.texture=load("res://content/"+id)
	return n

func button(title,x,y,w,h,fn,primary=false,px=24):
	var n=put(Button.new(),x,y,w,h)
	n.mouse_filter=Control.MOUSE_FILTER_STOP
	n.text=title
	n.focus_mode=Control.FOCUS_NONE
	n.add_theme_font_size_override("font_size",px)
	n.add_theme_color_override("font_color",PALE)
	n.add_theme_stylebox_override("normal",boxstyle("802d18" if primary else "251913eb","efb870" if primary else "967047"))
	n.add_theme_stylebox_override("hover",boxstyle("6b3722","ffe5a2"))
	n.add_theme_stylebox_override("pressed",boxstyle("b45529","fff1c9"))
	n.pressed.connect(fn)
	return n

func clear(dim=true):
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
	if dim:
		pic("old_stone_wall_diff.jpg",0,0,1280,720).modulate=Color(0.34,0.27,0.27)
		panel(25,24,1230,672,"100c10c9","795135",4)
	if save_error: text("Checkpoint unavailable • storage full",370,0,540,25,18)

func header(tag,title):
	text(tag.to_upper(),60,47,1160,39,22,GOLD)
	text(title,72,81,1136,78,45)

func cover(resume,choose,play):
	clear()
	pic("Ninja.jpg",54,52,463,614)
	panel(535,54,686,610,"100c0de8","543820")
	text("I    /    THE AWAKENING",568,112,620,52,23,GOLD)
	text("THE LAST LIGHT",551,174,657,90,60)
	text("Four shards. Seven prisoners.\nOne name you cannot remember.",568,277,620,94,27,MUTED)
	if resume: button("Continue",643,403,468,81,play,true,30)
	button("Begin the escape" if not resume else "New journey",643,510,468,81,choose,not resume,28)

func grades(data,choose,back):
	clear()
	header("The Last Light","Choose your grade band")
	for i in 3:
		var id=["junior","middle","senior"][i]
		var x=72+i*387
		panel(x,218,360,308)
		text(data.tiers[id].name,x+8,253,344,67,36,GOLD)
		text(["Direct notes","Decoded engravings","Cryptic notes & lens"][i],x+8,323,344,53,23,MUTED)
		button(data.tiers[id].label,x+20,400,320,86,choose.bind(id),true,28)
	button("Back",490,587,300,70,back)

func card(tag,title,words,options):
	clear()
	header(tag,title)
	text(words,128,166,1024,169,29)
	for i in options.size():
		var x=options[i]
		button(x[0],136,358+i*100,1008,82,x[1],x.size()>2 and x[2],23 if x[0].length()>55 else 26)

func talk(beat,offset,advance):
	clear()
	text(beat.title,80,42,1120,62,35,GOLD)
	for i in mini(4,beat.lines.size()-offset):
		var line=beat.lines[i+offset]
		var you=line[0]=="you"
		var y=113+i*118
		var x=90 if you else 196
		panel(x,y,994,107,"21161aef" if you else "171d23ef","805f3a")
		pic("face-Ninja.jpg" if you else "face-Medea.jpg",x+(9 if you else 897),y+9,88,88)
		text(line[1],x+(115 if you else 15),y+4,860,99,24)
	button("Continue" if offset+4>=beat.lines.size() else "Next",443,609,394,67,advance,true)

func hud(pause_game,use,heal):
	clear(false)
	panel(34,26,312,90)
	status=text("",42,30,296,82,20)
	panel(470,26,340,85)
	timer=text("",473,29,334,77,23,GOLD)
	button("II",1155,27,85,75,pause_game)
	button("+",1040,27,85,75,heal)
	pad=panel(65,432,214,214,"1c110e68","ffe0a899",110)
	knob=panel(133,500,78,78,"ebbd83ae","ffe6b7ee",43)
	action=button("",936,536,290,97,use,true,26)
	action.visible=false
	compass=text("",800,35,226,56,19,GOLD)

func quiz(q,data,submit,leave,warning,coffer):
	clear()
	text("REASONING LOCK    /    "+data.tiers[q.tier].label,265,36,750,49,24,GOLD)
	button("Back",52,43,150,65,leave)
	timer=text("",1040,43,167,60,26,GOLD)
	text(q.text,160,99,960,95,27)
	panel(290,197,700,309,"f7eacc","d7ae63")
	var figure=put(Diagram.new(),300,200,680,303)
	figure.question=q
	text(warning if warning else ("Coffer" if coffer else "Keeper’s note"),217,511,846,46,22,GOLD)
	for i in 4:
		button("ABCD"[i]+"    "+q.choices[i],99+i*273,568,258,91,submit.bind(i),false,29)

func readable(s,g):
	s=s.replace('<span class="etch-copy">',"\n").replace("</span>","")
	for i in 6: s=s.replace(g.data.icons[i],["Moon","Star","Crown","Sun","Rook","Spade"][i])
	return s.replace("↝","→")

func bench(g,number,tries,back,unlock):
	clear()
	button("Back",54,46,148,65,back)
	text("SEAL %02d    /    %s"%[number,g.data.titles[g.kind].to_upper()],210,40,770,69,33,GOLD)
	timer=text("",1010,42,193,60,28)
	panel(57,139,697,422,"140d09ca","a16f42")
	rig=put(Device.new(),66,157,680,380)
	rig.mouse_filter=Control.MOUSE_FILTER_STOP
	rig.setup(g)
	button("Reset",58,589,143,77,func():g.reset();rig.reveal=false;rig.rebuild())
	strip=text("",205,580,549,96,23,GOLD)
	var inscription=readable(g.mark(),g)
	if g.tier=="senior":
		strip.text="·  ·  ·     ⟡     ·  ·  ·"
		lens=button("Inspect",526,592,206,70,func():magnify(inscription))
		strip.size.x=320
	panel(778,139,437,272,"ead1a7","a8783f")
	text("KEEPER’S NOTE",792,151,410,43,20,Color("6f3618"))
	note=text(readable(g.note(),g),799,196,395,198,23,Color("2c1810"))
	handle=pic("handle.svg",808,426,136,216)
	handle.stretch_mode=TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	handle.pivot_offset=Vector2(45,77)
	button("UNSEAL",953,486,228,87,unlock,true,28)
	var trigger=button("",790,420,157,233,unlock)
	trigger.self_modulate=Color(1,1,1,0.001)
	feedback=text("%d attempts left"%tries,904,594,290,69,20,GOLD)

func magnify(inscription):
	if lens.text=="Inspect":
		lens.text="Close"
		strip.text=inscription
		strip.add_theme_font_size_override("font_size",26)
		var glass=panel(160,172,486,300,"22160bfb","edbd77",140)
		glass.name="Lens"
		var t=text(inscription,203,211,401,221,36,GOLD)
		t.name="Enlarged"
		rig.mouse_filter=Control.MOUSE_FILTER_IGNORE
	else:
		lens.text="Inspect"
		page.get_node("Lens").queue_free()
		page.get_node("Enlarged").queue_free()
		rig.mouse_filter=Control.MOUSE_FILTER_STOP
