extends Control
# Draw in exam-paper coordinates and let CanvasItem render at native density.
var question
const INK=Color("362515")
const PAPER=Color("f7eacc")
const GOLD=Color("dfa954")
const RED=Color("a1241b")

func label(p,text,px=25):
	if str(text)=="?":
		draw_circle(p,px*0.74,Color("ffd0aa"))
	draw_string(ThemeDB.fallback_font,p+Vector2(-78,px*0.34),str(text),HORIZONTAL_ALIGNMENT_CENTER,156,px,RED if str(text)=="?" else INK)

func box(p,w,h,t="",col=Color("eddbb0")):
	var rect=Rect2(p-Vector2(w,h)/2,Vector2(w,h))
	draw_rect(rect,col)
	draw_rect(rect,INK,false,2)
	label(p,t,20 if str(t).length()>3 else 23)

func disc(p,r,t):
	draw_circle(p,r,Color("f1dbad"))
	draw_circle(p,r,INK,false,2,true)
	label(p,t,19 if str(t).length()>2 else 23)

func arrow(a,b):
	draw_line(a,b,INK,2,true)
	draw_colored_polygon(PackedVector2Array([b,b+Vector2(-9,-5),b+Vector2(-9,5)]),INK)

func item(p,name):
	match name:
		"tri":
			draw_colored_polygon(PackedVector2Array([p+Vector2(0,-18),p+Vector2(-20,15),p+Vector2(20,15)]),Color("bf5124"))
		"sq","book":
			box(p,34,32,"",Color("4384aa"))
			if name=="book": draw_line(p+Vector2(-10,-15),p+Vector2(-10,15),INK,2)
		"pencil":
			box(p,36,12,"",GOLD)
			draw_colored_polygon(PackedVector2Array([p+Vector2(18,-7),p+Vector2(30,0),p+Vector2(18,7)]),INK)
		"cup":
			draw_circle(p+Vector2(14,0),10,INK,false,3)
			box(p,28,34,"",Color("789954"))
		_:
			draw_circle(p,17,Color("619745") if name=="dot" else Color("cc6531"))
			if name=="ball": draw_arc(p+Vector2(0,16),22,-2.4,-0.74,15,INK,2)

func _draw():
	if not question: return
	var scale_factor=minf(size.x/520,size.y/230)
	draw_set_transform(size/2-Vector2(260,115)*scale_factor,0,Vector2.ONE*scale_factor)
	draw_rect(Rect2(0,0,520,230),PAPER)
	var d=question.data
	match question.type:
		"chain","sequence":
			var step=480.0/d.seq.size()
			draw_line(Vector2(55,115),Vector2(455,115),INK,2)
			for i in d.seq.size():
				var p=Vector2(20+(i+0.5)*step,115)
				var t="?" if i==d.hole else str(d.seq[i])
				if i%2 and question.type=="sequence": box(p,60,58,t)
				else: disc(p,31,t)
		"pyramid":
			var k=0
			for row in d.levels:
				for i in row.size():
					box(Vector2(260+92*(i-(row.size()-1)*0.5),-6+51*row.size()),92,51,"?" if k==d.hole else str(row[i]))
					k+=1
		"machine":
			box(Vector2(260,115),95,195,"f",GOLD)
			for i in d.ins.size():
				var y=115+49*(i-(d.ins.size()-1)*0.5)
				var unknown=i==d.ins.size()-1
				box(Vector2(96,y),94,43,"?" if unknown and d.back else str(d.ins[i]))
				arrow(Vector2(147,y),Vector2(205,y))
				arrow(Vector2(315,y),Vector2(372,y))
				box(Vector2(424,y),94,43,"?" if unknown and not d.back else str(d.outs[i]))
		"shapes":
			var y=35
			for row in d.rows:
				for i in row[0].size():
					item(Vector2(90+87*i,y),row[0][i])
					if i: label(Vector2(46+87*i,y),row[1])
				label(Vector2(337,y),"=")
				label(Vector2(412,y),row[2])
				y+=53
		"grid","totals":
			var total=question.type=="totals"
			for y in 3:
				for x in 3:
					var blank=(y==d.hr and x==d.hc) if total else (y==2 and x==2)
					var t=d.grid[y][x] if total else d.rows[y][x]
					box(Vector2(110+x*89,55+y*60),89,60,"?" if blank else str(t),GOLD if x==2 and not total else Color("eddbb0"))
				if total:
					arrow(Vector2(343,55+60*y),Vector2(379,55+60*y))
					box(Vector2(422,55+60*y),76,55,d.rows[y],GOLD)
		"triangle":
			for i in 3:
				var x=90+i*170
				draw_polyline(PackedVector2Array([Vector2(x,23),Vector2(x-81,200),Vector2(x+81,200),Vector2(x,23)]),INK,3,true)
				for j in 3: label(Vector2(x,0)+[Vector2(0,65),Vector2(-52,179),Vector2(52,179)][j],d.sets[i][j],19)
				label(Vector2(x,130),d.centres[i] if i<2 else "?",22)
		"wheel":
			for i in 3:
				var p=Vector2(90+i*170,115)
				disc(p,79,"")
				for j in 4:
					draw_line(p,p+Vector2(79,0).rotated(PI*0.25+j*PI/2),INK,2,true)
					label(p+Vector2(0,-49).rotated(j*PI/2),"?" if i==2 and j==d.hole else str(d.wheels[i][j]),22)
		"steps":
			var n=d.ops.size()+2
			var w=500.0/n
			for i in n:
				var p=Vector2(10+w*(i+0.5),110)
				if i: arrow(p+Vector2(-w+32,0),p-Vector2(32,0))
				if i==0: disc(p,30,"?" if d.back else str(d.start))
				elif i==n-1: disc(p,30,str(d.end) if d.back else "?")
				else: box(p,60,49,d.ops[i-1][0]+str(d.ops[i-1][1]),GOLD)
		"series":
			if d.has("n"):
				for i in 3:
					for j in d.shown[i]: box(Vector2(65+i*90,168-j*21),55,21,"",GOLD)
					label(Vector2(65+i*90,201),"Step "+str(i+1),17)
				label(Vector2(327,111),"…")
				label(Vector2(416,90),"Steps 1–"+str(d.n),20)
				label(Vector2(416,132),"?")
			else:
				var terms=d.shown+["…",d.last]
				for i in 5:
					if i: label(Vector2(6+i*101,95),"+")
					box(Vector2(57+i*101,95),74,60,terms[i])
				label(Vector2(260,166),"= ?")
		"shop":
			var i=0
			for key in d.price:
				item(Vector2(42+i*170,65),key)
				label(Vector2(115+i*170,65),"₦"+str(d.price[key]),21)
				i+=1
			draw_line(Vector2(14,116),Vector2(506,116),INK,2)
			for j in d.basket.size():
				label(Vector2(48+j*130,168),str(d.basket[j][1])+" ×",21)
				item(Vector2(100+j*130,168),d.basket[j][0])
			if d.paid: box(Vector2(451,168),105,55,"₦"+str(d.paid),Color("a1c995"))
		"gears":
			var x=260.0-(d.ta+d.tb+d.tc)*1.48-59
			for i in 3:
				var teeth=[d.ta,d.tb,d.tc][i]
				var rad=22+1.48*teeth
				x+=rad
				var p=Vector2(x,100)
				for j in teeth:
					var u=Vector2.RIGHT.rotated(TAU*j/teeth)
					draw_line(p+u*(rad-8),p+u*(rad+5),INK,7,true)
				disc(p,rad-4,teeth)
				label(Vector2(x,201),"ABC"[i],20)
				x+=rad-5
		"balance":
			draw_colored_polygon(PackedVector2Array([Vector2(260,100),Vector2(235,182),Vector2(285,182)]),INK)
			box(Vector2(260,95),462,12,"",GOLD)
			for i in range(-4,5):
				if i: label(Vector2(260+53*i,62),abs(i),18)
			for pair in d.left+[[-d.d2,"?"]]:
				var x=260-53*pair[0]
				draw_line(Vector2(x,101),Vector2(x,150),INK,2)
				box(Vector2(x,161),51,50,str(pair[1]))
