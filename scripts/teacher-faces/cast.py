import json
def T(sex,race,old,k): return {f"{race}-{sex}-young":1-old,f"{race}-{sex}-old":old,**k}
dk=[1.55,1.42,1.36]
def p(sex,race,old,skin,eye,hair,ht,brow,shirt,cl=None,glasses=None,gain=2.2,**k):
    d=dict(sex=sex,skin=skin,eye=eye,hair=hair,hairTint=ht,hairGain=gain,brow=brow,browTint=ht,clothes=cl or ("female_casualsuit02" if sex=="female" else "male_casualsuit02"),shirtTint=shirt,targets=T(sex,race,old,{a.replace("_","-"):b for a,b in k.items()}))
    if race=="african": d["skinTint"]=dk
    if glasses: d["glasses"]=glasses
    return d
W,M="female","male"; C="caucasian";A="african";S="asian"
BLACK,DBR,BR,RED,BLO,GREY="#17120f","#3a2417","#5c3a22","#8a3f1e","#c99a55","#a9a6a0"
json.dump({
# ElevenLabs
"alice":p(W,C,.15,"young_caucasian_female","blue","long01",BLO,"eyebrow010","#c2527a",head_oval=.4),
"brian":p(M,C,.4,"middleage_caucasian_male","green","short02",BR,"eyebrow006","#4f8a3f",head_square=.4),
"matilda":p(W,A,.15,"young_african_female","brown","afro01",BLACK,"eyebrow010","#e09a30",head_round=.3),
"charlie":p(M,S,.1,"young_asian_male","brown","short04",BLACK,"eyebrow006","#7a62b5","male_casualsuit04"),
"lily":p(W,C,.1,"young_caucasian_female2","brownlight","braid01",RED,"eyebrow010","#3b9a8f",glasses="#7a3f2a",head_round=.4),
"dansum":p(M,A,.35,"middleage_african_male","brown","short04",BLACK,"eyebrow006","#2f7fa8","male_casualsuit05",glasses="#26221f",head_oval=.4),
# free
"melo":p(W,S,.1,"young_asian_female","brown","long01",BLACK,"eyebrow010","#e2725b"),
"heart":p(W,A,.4,"middleage_african_female","brown","braid01",BLACK,"eyebrow010","#c2527a"),
"bella":p(W,C,.1,"young_caucasian_female2","green","long01",RED,"eyebrow012","#5b8fd0",head_oval=.6),
"nicole":p(W,A,.1,"young_african_female","brown","ponytail01",BLACK,"eyebrow012","#6fae5a",glasses="#26221f"),
"sarah":p(W,C,.45,"middleage_caucasian_female","brownlight","ponytail01",DBR,"eyebrow010","#e09a30",head_round=.3),
"michael":p(M,A,.1,"young_african_male","brown","short01",BLACK,"eyebrow006","#e2725b","male_casualsuit04"),
"fenrir":p(M,C,.2,"young_caucasian_male","blue","short01",BLO,"eyebrow006","#4a5a78",head_square=.8),
"puck":p(M,S,.3,"middleage_asian_male","brown","short01",DBR,"eyebrow006","#6fae5a",head_round=.5),
"emma":p(W,S,.35,"middleage_asian_female","brown","braid01",DBR,"eyebrow010","#7a62b5",glasses="#5a4a8a"),
"isabella":p(W,C,.05,"young_caucasian_female","brown","long01",DBR,"eyebrow012","#e2725b",head_round=.2),
"george":p(M,C,.85,"old_caucasian_male","blue","short02",GREY,"eyebrow006","#2f7fa8","male_casualsuit05"),
"fable":p(M,A,.3,"middleage_african_male","brown","afro01",BLACK,"eyebrow006","#e09a30",head_round=.5),
"lewis":p(M,C,.1,"young_caucasian_male2","green","short04",DBR,"eyebrow006","#3b9a8f",glasses="#26221f",head_oval=.5),
},open("cast.json","w"))
