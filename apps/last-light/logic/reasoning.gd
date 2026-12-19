extends RefCounted

const Story=preload("res://logic/story.gd")
const INVERSE={"+":"−","−":"+","×":"÷","÷":"×"}
var bank
var decks={}
var last={}
var seen={}
var r
var junior
var senior

func _init(content):
	bank=content.bank

func deal(tier):
	if decks.get(tier,[]).is_empty():
		var a=r.mix(bank[tier])
		if a[0]==last.get(tier): a.append(a.pop_front())
		decks[tier]=a
	last[tier]=decks[tier].pop_front()
	return last[tier]

func question(seed_value,tier):
	if not bank.has(tier): tier="senior"
	r=Story.RandomSource.new((seed_value&0xffffffff)*2654435761)
	junior=tier=="junior"
	senior=tier=="senior"
	var kind=deal(tier)
	var q
	var key
	for trial in 20:
		q=call("make_"+kind)
		key=kind+JSON.stringify(q[0],"",false)
		if not seen.has(key): break
	seen[key]=true
	var choices=[q[1]]
	for v in q[2]:
		if choices.size()<4 and v>=0 and int(v)==v and not choices.has(int(v)): choices.append(int(v))
	var delta=1
	while choices.size()<4:
		for v in [q[1]+delta,q[1]-delta]:
			if choices.size()<4 and v>=0 and not choices.has(v): choices.append(v)
		delta+=1
	return {"type":kind,"data":q[0],"tier":tier,"text":q[3],"answer":str(q[1]),"choices":r.mix(choices).map(func(v):return str(v))}

func make_chain():
	var d=r.draw(2,9)
	if not r.draw(0,2): d=-d
	var s=r.draw(1,25) if d>0 else r.draw(-d*4+1,-d*4+30)
	var seq=range(5).map(func(i):return s+d*i)
	var h=r.draw(1,4)
	var a=seq[h]
	return [{"seq":seq,"hole":h},a,[a+d,a-d,a+1,a-1],"Find the missing number in the chain."]

func make_pyramid():
	var base=[]
	for i in (3 if junior else 4): base.append(r.draw(1,9) if junior else r.draw(3,15))
	var rows=[base]
	while rows[0].size()>1:
		var next=[]
		for i in rows[0].size()-1: next.append(rows[0][i]+rows[0][i+1])
		rows.push_front(next)
	var flat=[]
	for row in rows: flat.append_array(row)
	var h=r.draw(0,flat.size()-1)
	var a=flat[h]
	return [{"levels":rows,"hole":h},a,[a+base[0],abs(a-base[1]),a+1,a*2],"Each brick is the sum of the two bricks below it. Find the missing number."]

static func machine(x,m,k):
	return (x*x if m==0 else x*m)+k

func make_machine():
	var m=1
	var k=0
	var label=""
	if junior:
		if r.draw(0,1):
			k=r.draw(2,12)
			label="x+"+str(k)
		else:
			m=r.draw(2,5)
			label=str(m)+"x"
	else:
		var square=senior and r.draw(0,1)==1
		m=r.draw(2,6 if senior else 5)
		if square: m=0
		k=r.draw(1,12 if senior else 9)
		if not r.draw(0,1 if senior else 2): k=-k
		label=("x²" if square else str(m)+"x")+("+" if k>0 else "")+str(k)
	var ins=r.mix(range(1,11) if junior else [2,3,4,5,6,7,8,9,11,12]).slice(0,4 if senior else 3)
	var outs=ins.map(func(x):return machine(x,m,k))
	if outs.min()<0: return make_machine()
	var back=not junior and r.draw(0,2)==0
	var x=ins[-1]
	var y=outs[-1]
	for slope in 7:
		var offset=outs[0]-machine(ins[0],slope,0)
		if abs(offset)>20: continue
		var fits=true
		for i in ins.size()-1:
			if machine(ins[i],slope,offset)!=outs[i]: fits=false
		if not fits: continue
		if back:
			for v in 31:
				if v!=x and machine(v,slope,offset)==y: return make_machine()
		elif machine(x,slope,offset)!=y: return make_machine()
	var near=[x+1,x-1,y-x,roundi(y/2.0)] if back else [y+1,y-1,x+outs[0]-ins[0],y+2]
	return [{"ins":ins,"outs":outs,"back":back,"label":label},x if back else y,near,"The machine does the same thing to every number. Which number "+("went in?" if back else "comes out?")]

func make_shapes():
	var a=r.draw(2,9)
	var b=r.draw(1,9)
	var c=r.draw(2,9)
	var rows
	var ask
	var result
	var op="+"
	if junior:
		rows=[[["tri","tri"],"+",2*a],[["tri","sq"],"+",a+b]]
		var i=r.draw(0,2)
		ask=[["sq"],["sq","sq","sq"],["tri","sq","sq"]][i]
		result=[b,3*b,a+2*b][i]
	elif senior:
		rows=[[["tri","tri"],"×",a*a],[["tri","sq"],"+",a+b],[["sq","dot"],"×",b*c]]
		ask=["dot","tri"]
		result=c*a
		op="×"
	else:
		rows=[[["sq","sq"],"+",2*b],[["sq","tri","tri"],"+",b+2*a],[["tri","dot"],"+",a+c]]
		ask=["dot","sq","dot"]
		result=2*c+b
	rows.append([ask,op,"?"])
	return [{"v":{"tri":a,"sq":b,"dot":c},"rows":rows,"ask":ask,"op":op},result,[result+b,result-1,result+a,result*2],"Each shape stands for a number. Find the value of the last line."]

static func grid_rules(a,b):
	return [a+b,a-b,a*b,2*a+b,a+2*b,2*(a+b),a*a+b,a*a-b,a*b-b,a*b+a,a*b-a,a*b+b,(a+b)*(a-b),a*b*2]

static func triangle_rules(v):
	var a=v[0]
	var b=v[1]
	var c=v[2]
	return [a+b+c,a*b+c,a*b-c,a*(b+c),(a+b)*c,b*c-a,a+b*c,b+c-a,a*b*c,a*b+c*c,a*c+b]

static func matches(rows,rule):
	var out=[]
	for i in rows[0].size():
		if rows[0][i]==rows[0][rule] and rows[1][i]==rows[1][rule]: out.append(rows[2][i])
	return out

func make_grid():
	var names=["a+b","a−b","a×b","2a+b","a+2b","2(a+b)","a²+b","a²−b","ab−b","","","","(a+b)(a−b)"]
	var rule=r.pick([0,1,2] if junior else [6,8,7,12] if senior else [3,2,4,5])
	var rows=[]
	var values=[]
	while true:
		rows=[]
		values=[]
		for i in 3:
			var b=r.draw(2,9 if junior else 8)
			var a=b+r.draw(1,8 if junior else 5)
			var v=grid_rules(a,b)
			rows.append([a,b,v[rule]])
			values.append(v)
		if rows[0][0]!=rows[1][0] and not matches(values,rule).any(func(x):return x!=rows[2][2]): break
	return [{"rows":rows,"name":names[rule]},rows[2][2],values[2]+[rows[2][2]+1],"Every row follows the same rule. Find the missing number."]

func make_triangle():
	var names=["a+b+c","ab+c","","a(b+c)","(a+b)c","bc−a","a+bc","b+c−a","","ab+c²"]
	var rule=r.pick([5,3,4,9] if senior else [0,7,1,6])
	var sets=[]
	var values=[]
	while true:
		sets=[]
		values=[]
		while sets.size()<3:
			var row=[r.draw(2,9),r.draw(1,9),r.draw(1,9)]
			var v=triangle_rules(row)
			if v[rule]>0:
				sets.append(row)
				values.append(v)
		if not matches(values,rule).any(func(x):return x!=values[2][rule]): break
	return [{"sets":sets,"name":names[rule],"centres":[values[0][rule],values[1][rule]]},values[2][rule],values[2],"The middle number in each triangle is made from its corners in the same way. Find the missing number."]

func wheel():
	if senior:
		var x=r.draw(2,6)
		var y=r.draw(2,6)
		var z=r.draw(2,6)
		var w=r.draw(2,6)
		return [x*y,x*z,z*w,y*w]
	var a=r.draw(3,20)
	var c=r.draw(3,20)
	var b=r.draw(2,a+c-2)
	return [a,b,c,a+c-b]

func make_wheel():
	var w
	while true:
		w=[wheel(),wheel(),wheel()]
		var ok=true
		for a in w.slice(0,2):
			if (a[0]+a[2]==a[1]+a[3] if senior else a[0]*a[2]==a[1]*a[3]): ok=false
		for v in w[2]:
			if w[2].count(v)>1: ok=false
		if ok: break
	var h=r.draw(0,3)
	var o=w[2]+w[2]
	var a=o[h]
	var b=o[h+1]
	var c=o[h+2]
	var d=o[h+3]
	return [{"wheels":w,"hole":h,"prod":senior},a,[b+d-c,b*d,a+1,a*2] if senior else [b+d,c+b,a+2,abs(b-d)],"In every wheel, opposite numbers are linked by the same rule. Find the missing number."]

# A family's constraints are linear in the one missing term. Find each
# possible integer root using the residuals at 0 and 1, then check all rows.
static func residuals(t):
	var out=[[],[],[],[]]
	for i in range(2,t.size()):
		out[0].append(t[i]-2*t[i-1]+t[i-2]-(t[2]-2*t[1]+t[0]))
		out[1].append(t[i]-t[i-1]-t[i-2])
		out[2].append(t[i]-2*t[i-1]-t[1]+2*t[0])
		if i>=3: out[3].append(t[i]-t[i-1]-t[i-2]+t[i-3])
	return out

static func sequence_answers(t,h):
	var copy=t.duplicate()
	copy[h]=0
	var z=residuals(copy)
	copy[h]=1
	var one=residuals(copy)
	var answers=[]
	for k in 4:
		for i in z[k].size():
			var slope=one[k][i]-z[k][i]
			if slope==0: continue
			var x=-z[k][i]/slope
			copy[h]=x
			if x>=0 and x<=6000 and x not in answers and residuals(copy)[k].all(func(v):return v==0):
				answers.append(x)
			break
	return answers

func make_sequence():
	var kind=r.pick(["alternate","double","growing"] if junior else ["growing","sum","double","alternate"] if senior else ["growing","alternate","sum","double"])
	var seq=[]
	match kind:
		"growing":
			var s=r.draw(1,12)
			var d=r.draw(1,3 if junior else 6)
			var e=r.draw(1,4 if senior else 1 if junior else 3)
			for i in 6: seq.append(s+d*i+e*i*(i-1)/2)
		"alternate":
			var a=r.draw(3,9 if junior else 15)
			var b=r.draw(1,a-1)
			seq=[r.draw(2,20)]
			while seq.size()<7: seq.append(seq[-1]+(a if seq.size()%2 else -b))
		"sum":
			seq=[r.draw(1,6),r.draw(2,8)]
			while seq.size()<7: seq.append(seq[-1]+seq[-2])
		_:
			seq=[r.draw(2,7)]
			var c=0 if junior else r.draw(1,3)
			if not junior and not r.draw(0,1): c=-c
			while seq.size()<6: seq.append(seq[-1]*2+c)
	if seq.min()<1: return make_sequence()
	var h=r.draw(2,seq.size()-1)
	var a=seq[h]
	if sequence_answers(seq,h).size()!=1: return make_sequence()
	return [{"seq":seq,"hole":h,"kind":kind},a,[a+1,a-1,2*seq[h-1]-seq[h-2],seq[h-1]+seq[1]-seq[0]],"The numbers follow a pattern. Find the missing number."]

static func operation(v,op,k):
	match op:
		"+": return v+k
		"−": return v-k
		"×": return v*k
	return float(v)/k

func make_steps():
	var n=r.draw(2,3) if junior else 4 if senior else 3
	var back=r.draw(0,3 if junior else 1 if senior else 2)==0
	var start=r.draw(2,15) if junior else r.draw(3,25)
	var v=start
	var ops=[]
	for i in n:
		var opts=[["+",r.draw(2,15 if junior else 30)],["−",r.draw(2,mini(v-1,9 if junior else 20))],["×",r.draw(2,3 if junior else 5)]]
		if not junior:
			for k in range(2,6):
				if v%k==0 and v>k:
					opts.append(["÷",k])
					break
		var ok=[]
		for pair in opts:
			var o=pair[0]
			var w=operation(v,o,pair[1])
			if w>0 and w<=(120 if junior else 400 if senior else 200) and pair[1]>=2 and (ops.is_empty() or ops[-1][0] not in [o,INVERSE[o]]):
				ok.append(pair)
		if ok.is_empty(): return make_steps()
		var step=r.pick(ok)
		ops.append(step)
		v=int(operation(v,step[0],step[1]))
	var a=start if back else v
	var rev=v if back else start
	for i in range(n-1,-1,-1): rev=operation(rev,ops[i][0],ops[i][1])
	return [{"start":start,"end":v,"ops":ops,"back":back},a,[rev if int(rev)==rev else a+2,a+ops[0][1],a-1,a+1],
		"A number went through every step and came out as %d. Which number went in?"%v if back else "Start at the left and do each step in order. Which number comes out?"]

func make_series():
	var geo=senior and r.draw(0,1)==1
	var s=r.draw(1,3 if junior else 5 if geo else 9)
	var d=r.draw(1,2) if junior else r.draw(2,3 if geo else 6)
	var n=r.draw(5,7) if junior else r.draw(5,8 if d==2 else 6) if geo else r.draw(10,20) if senior else r.draw(6,12)
	var terms=[s]
	var total=s
	while terms.size()<n:
		terms.append(terms[-1]*d if geo else terms[-1]+d)
		total+=terms[-1]
	var end=terms[-1]
	if junior:
		return [{"shown":terms.slice(0,3),"n":n,"geo":false},total,[end,total-end,total+s+d*n,n*(s+2*d)],"Each step has the same number more blocks than the step before. How many blocks are in steps 1 to %d altogether?"%n]
	return [{"shown":terms.slice(0,3),"last":end,"geo":geo},total,[total-end,total+end,end*n,total+s],"The terms follow one pattern from the first to the last. Add them all."]

func make_shop():
	var goods=r.mix(["pencil","book","ball","cup"]).slice(0,3)
	var price={}
	for g in goods: price[g]=r.draw(2,12) if junior else r.draw(5,40)
	var basket=[]
	var total=0
	for g in goods.slice(0,2 if junior else 3):
		var qty=r.draw(1,3) if junior else r.draw(2,5)
		basket.append([g,qty])
		total+=price[g]*qty
	var paid=null
	if not junior or r.draw(0,1):
		for v in [20,50,100,200,500,1000]:
			if v>total:
				paid=v
				break
	var a=paid-total if paid else total
	var p=price[goods[0]]
	var q=price[goods[1]]
	var near=[total,a+p,abs(a-q),a+10] if paid else [total-p,p+q,total+1,total+q]
	return [{"price":price,"basket":basket,"paid":paid},a,near,"The basket shows what Ada buys. "+("She pays with the note on the right. How much change does she get?" if paid else "How much does she spend altogether?")]

func make_gears():
	var pair=r.pick([[12,24],[10,20],[16,8],[12,36],[15,30],[18,12],[20,10],[24,8],[16,24],[30,20]])
	var a=pair[0]
	var b=r.pick([9,14,21,25])
	var c=pair[1]
	var step=1
	while step*a%c: step+=1
	var turns=step*r.draw(1,3)
	return [{"ta":a,"tb":b,"tc":c,"turns":turns},turns*a/c,[roundi(float(turns*a)/b),roundi(float(turns*b)/c),turns,roundi(float(turns*c)/a)],"The numbers show how many teeth each wheel has. A turns %d times. How many times does C turn?"%turns]

func make_balance():
	var d=r.draw(1,4)
	var left=[[r.draw(1,2),r.draw(2,6)],[r.draw(3,4),r.draw(2,6)]] if r.draw(0,1) else [[r.draw(1,4),r.draw(2,9)]]
	var moment=0
	var mass=0
	for pair in left:
		moment+=pair[0]*pair[1]
		mass+=pair[1]
	if moment%d or moment/d>30: return make_balance()
	var a=moment/d
	return [{"left":left,"d2":d},a,[mass,a+d,moment,a-1],"The beam balances. The marks are 1 m apart. How many kilograms hang on the right?"]

func make_totals():
	var g=[]
	var rows=[]
	for i in 3:
		var t=[r.draw(1,9),r.draw(1,9),r.draw(1,9)]
		g.append(t)
		rows.append(t[0]+t[1]+t[2])
	var hr=r.draw(0,2)
	var hc=r.draw(0,2)
	var a=g[hr][hc]
	return [{"grid":g,"hr":hr,"hc":hc,"rows":rows},a,[a+1,a+2,rows[hr]-a,a-1],"Each row adds up to the number at its end. Find the missing number."]
