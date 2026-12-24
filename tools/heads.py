# The people with a head of their own. Targets are the CC0 face targets of MakeHuman; keys without l-/r- in eyes/cheek/ears get a small left/right difference.
# hair: crop back bob long tied perm bald   line: hairline as (degrees around the head, metres above the eyes)   iris: colour factor + saturation   crease: strength of the wrinkle scan
MALE=[[0,.071],[20,.071],[34,.073],[48,.060],[60,.038],[73,.008],[82,-.022],[90,-.018],[97,.022],[112,.012],[126,-.03],[145,-.066],[180,-.076]]
FEMALE=[[0,.066],[20,.064],[36,.058],[50,.046],[62,.026],[74,.002],[82,-.014],[90,-.004],[97,.022],[112,.012],[126,-.03],[145,-.062],[180,-.072]]
RECEDE=[[0,.092],[14,.090],[28,.098],[42,.086],[56,.050],[70,.012],[82,-.020],[90,-.016],[97,.022],[112,.012],[126,-.03],[145,-.066],[180,-.076]]
def P(info,look,**k):
    d=dict(info=dict(gender=1.,age=.56,muscle=.6,weight=.5,proportions=.6,height=.52),look=look,skin='toigo_light_skin_male_freckles',brow='eyebrow012',browcol=(.13,.085,.06),iris=(.66,.70,.74,.45),hair='crop',line=MALE,crease=.42,lips=None,lash=1.2,size=1.,sat=1.06,browk=.93);d['info'].update(info);d.update(k);return d
F=dict(gender=0.,muscle=.45,proportions=.7,height=.5)
PEOPLE={
'mika':P(dict(muscle=.66,weight=.46,proportions=.62),{'head/head-square':.1,'head/head-rectangular':.12,'head/head-oval':.25,'head/head-scale-horiz-decr':.3,'head/head-fat-decr':.35,'forehead/forehead-temple-decr':.2,'forehead/forehead-scale-vert-decr':.45,
  'eyebrows/eyebrows-trans-down':.35,'eyebrows/eyebrows-trans-forward':.35,'nose/nose-hump-incr':.45,'nose/nose-width1-incr':.35,'nose/nose-width2-incr':.08,'nose/nose-scale-vert-incr':.12,'nose/nose-trans-in':.18,'nose/nose-point-down':.12,'nose/nose-flaring-decr':.1,
  'mouth/mouth-scale-horiz-incr':.18,'mouth/mouth-upperlip-volume-decr':.3,'mouth/mouth-lowerlip-volume-incr':.08,'mouth/mouth-laugh-lines-in':.35,'mouth/mouth-angles-down':.12,'chin/chin-width-incr':.35,'chin/chin-prominent-incr':.3,'chin/chin-height-incr':.18,'chin/chin-bones-incr':.35,'chin/chin-cleft-incr':.22,
  'cheek/l-cheek-bones-incr':.4,'cheek/r-cheek-bones-incr':.36,'cheek/l-cheek-volume-decr':.4,'cheek/r-cheek-volume-decr':.45,'cheek/l-cheek-inner-decr':.15,'cheek/r-cheek-inner-decr':.2,
  'eyes/l-eye-scale-decr':.12,'eyes/r-eye-scale-decr':.12,'eyes/l-eye-height2-decr':.3,'eyes/r-eye-height2-decr':.38,'eyes/l-eye-bag-incr':.3,'eyes/r-eye-bag-incr':.34,'eyes/l-eye-eyefold-down':.35,'eyes/r-eye-eyefold-down':.42,
  'ears/l-ear-wing-incr':.18,'ears/r-ear-wing-incr':.12,'ears/l-ear-scale-incr':.1,'ears/r-ear-scale-incr':.1,'neck/neck-scale-horiz-incr':.2,'neck/neck-scale-depth-incr':.1}),
# 78, round, friendly, sees everything
'hilde':P({**F,'age':.97,'weight':.62,'muscle':.35},{'head/head-round':.45,'head/head-fat-incr':.25,'nose/nose-volume-incr':.3,'nose/nose-point-down':.25,'nose/nose-scale-vert-incr':.15,'mouth/mouth-angles-up':.4,'mouth/mouth-upperlip-volume-decr':.45,'mouth/mouth-lowerlip-volume-decr':.2,'mouth/mouth-laugh-lines-in':.7,
  'chin/chin-width-decr':.35,'chin/chin-bones-decr':.3,'eyebrows/eyebrows-trans-backward':.4,'nose/nose-scale-horiz-decr':.15,'cheek/cheek-bones-incr':.3,'cheek/cheek-volume-incr':.2,'cheek/cheek-trans-down':.2,'eyes/eye-bag-incr':.45,'eyes/eye-eyefold-down':.5,'eyes/eye-corner2-down':.35,'ears/ear-lobe-incr':.5,'ears/ear-scale-incr':.15,'neck/neck-double-incr':.35},
  skin='old_caucasian_female',brow='eyebrow009',browcol=(.42,.38,.35),iris=(.42,.48,.56,.28),sat=.74,browk=.4,hair='perm',size=1.09,line=FEMALE,crease=.75,lips=(.98,.70,.70)),
# mid fifties, broad, broken nose, full beard
'ede':P(dict(age=.78,weight=.76,muscle=.7),{'head/head-square':.4,'head/head-fat-incr':.45,'head/head-scale-horiz-incr':.12,'nose/nose-volume-incr':.45,'nose/nose-width2-incr':.45,'nose/nose-hump-incr':.5,'nose/nose-flaring-incr':.25,'nose/nose-trans-out':.2,'eyebrows/eyebrows-trans-forward':.45,'mouth/mouth-laugh-lines-in':.4,'mouth/mouth-angles-up':.12,
  'cheek/cheek-volume-incr':.35,'eyes/eye-bag-incr':.6,'eyes/eye-scale-decr':.15,'eyes/eye-corner2-down':.3,'ears/ear-scale-incr':.3,'ears/ear-wing-incr':.25,'chin/chin-width-incr':.4,'neck/neck-scale-horiz-incr':.45,'neck/neck-double-incr':.3},
  skin='middleage_caucasian_male',brow='eyebrow010',browcol=(.20,.17,.15),iris=(.42,.40,.32,.25),sat=.80,hair='bald',crease=.6,beard=.017),
# thin, sharp, restless
'kralle':P(dict(age=.6,weight=.26,muscle=.5),{'head/head-triangular':.0,'head/head-invertedtriangular':.45,'head/head-fat-decr':.6,'head/head-scale-horiz-decr':.35,'nose/nose-scale-depth-incr':.35,'nose/nose-hump-incr':.7,'nose/nose-point-down':.4,'nose/nose-width1-decr':.3,'mouth/mouth-scale-horiz-incr':.3,'mouth/mouth-upperlip-volume-decr':.45,'mouth/mouth-angles-up':.2,
  'chin/chin-width-decr':.4,'chin/chin-prominent-incr':.45,'chin/chin-triangle':.3,'cheek/cheek-bones-incr':.65,'cheek/cheek-volume-decr':.7,'cheek/cheek-inner-decr':.4,'eyes/eye-bag-incr':.5,'eyes/eye-trans-in':.15,'eyes/eye-height2-decr':.3,'ears/ear-wing-incr':.4,'eyebrows/eyebrows-angle-up':.35},
  skin='young_caucasian_male',brow='eyebrow004',browcol=(.10,.07,.06),iris=(.40,.42,.27,.35),sat=.9,crease=.6),
# late thirties, weathered at sea, strong jaw
'jo':P({**F,'age':.6,'weight':.45,'muscle':.6},{'head/head-oval':.3,'chin/chin-bones-decr':.3,'eyes/eye-scale-incr':.15,'neck/neck-scale-horiz-decr':.3,'nose/nose-hump-incr':.15,'nose/nose-scale-vert-incr':.1,'mouth/mouth-scale-horiz-incr':.2,'mouth/mouth-lowerlip-volume-incr':.35,'mouth/mouth-upperlip-volume-incr':.2,'chin/chin-prominent-incr':.15,'cheek/cheek-bones-incr':.5,'cheek/cheek-volume-decr':.25,'eyes/eye-eyefold-down':.2,'eyes/eye-corner2-up':.1,'eyebrows/eyebrows-trans-down':.12},
  skin='middleage_caucasian_female',brow='eyebrow006',browcol=(.24,.12,.07),iris=(.36,.46,.32,.35),sat=.95,browk=.62,hair='long',size=1.09,line=FEMALE,crease=.35,lips=(.95,.64,.62),lash=1.7),
# mid twenties, soft face, made up
'voltage':P({**F,'age':.45,'weight':.42},{'head/head-invertedtriangular':.2,'head/head-oval':.3,'nose/nose-scale-horiz-decr':.3,'nose/nose-point-up':.3,'nose/nose-scale-vert-decr':.15,'mouth/mouth-upperlip-volume-incr':.4,'mouth/mouth-lowerlip-volume-incr':.4,'mouth/mouth-cupidsbow-incr':.3,'chin/chin-width-decr':.25,'cheek/cheek-bones-incr':.35,'eyes/eye-scale-incr':.2,'eyes/eye-corner2-up':.3,'eyebrows/eyebrows-angle-up':.2},
  skin='young_caucasian_female',brow='eyebrow006',browcol=(.07,.07,.08),iris=(.50,.55,.62,.40),browk=.8,hair='bob',size=1.09,line=FEMALE,crease=.1,lips=(.62,.30,.42),lash=2.2),
# late forties, tired, upright
'brandl':P({**F,'age':.68,'weight':.46},{'head/head-oval':.5,'head/head-scale-horiz-decr':.35,'neck/neck-scale-horiz-decr':.4,'forehead/forehead-scale-vert-decr':.35,'eyes/eye-scale-incr':.2,'chin/chin-bones-decr':.4,'head/head-fat-decr':.15,'chin/chin-width-decr':.3,'mouth/mouth-lowerlip-volume-incr':.2,'nose/nose-scale-vert-incr':.25,'nose/nose-greek-incr':.3,'nose/nose-width1-decr':.15,'mouth/mouth-upperlip-volume-incr':.15,'mouth/mouth-angles-down':.2,'mouth/mouth-laugh-lines-in':.35,'chin/chin-height-incr':.2,'chin/chin-prominent-incr':.12,'cheek/cheek-bones-incr':.45,'cheek/cheek-volume-decr':.35,'eyes/eye-bag-incr':.4,'eyes/eye-eyefold-down':.35,'eyebrows/eyebrows-trans-down':.2},
  skin='middleage_caucasian_female',brow='eyebrow006',browcol=(.16,.10,.07),iris=(.40,.36,.32,.15),sat=.92,browk=.8,hair='tied',size=1.09,line=FEMALE,crease=.5,lips=(.92,.58,.58),lash=1.8),
# seventy, patriarch: long face, hawk nose
'falkenhorst':P(dict(age=.92,weight=.42,muscle=.5),{'head/head-rectangular':.5,'head/head-scale-vert-incr':.1,'forehead/forehead-scale-vert-incr':.2,'nose/nose-curve-convex':.6,'nose/nose-hump-incr':.55,'nose/nose-scale-depth-incr':.3,'nose/nose-point-down':.35,'nose/nose-width1-decr':.2,'eyebrows/eyebrows-trans-forward':.4,'eyebrows/eyebrows-angle-up':.25,'mouth/mouth-upperlip-volume-decr':.5,'mouth/mouth-lowerlip-volume-decr':.25,'mouth/mouth-angles-down':.35,'mouth/mouth-laugh-lines-in':.6,
  'chin/chin-prominent-incr':.35,'chin/chin-height-incr':.25,'chin/chin-cleft-incr':.35,'cheek/cheek-bones-incr':.6,'cheek/cheek-volume-decr':.55,'eyes/eye-bag-incr':.6,'eyes/eye-eyefold-down':.55,'eyes/eye-height2-decr':.25,'ears/ear-scale-incr':.3,'ears/ear-lobe-incr':.4},
  skin='old_caucasian_male',brow='eyebrow010',browcol=(.45,.43,.42),iris=(.46,.50,.56,.20),sat=.66,hair='back',line=RECEDE,crease=.7),
# ---- outside the old city ----
# near seventy, heavy farmer: round red face, big ears, potato nose
'harms':P(dict(age=.86,weight=.78,muscle=.62),{'head/head-round':.4,'head/head-fat-incr':.55,'nose/nose-volume-incr':.7,'nose/nose-width2-incr':.4,'nose/nose-point-down':.2,'nose/nose-flaring-incr':.35,'mouth/mouth-laugh-lines-in':.6,'mouth/mouth-angles-up':.3,'mouth/mouth-upperlip-volume-decr':.4,
  'cheek/cheek-volume-incr':.5,'cheek/cheek-trans-down':.3,'eyes/eye-bag-incr':.7,'eyes/eye-scale-decr':.25,'eyes/eye-eyefold-down':.5,'ears/ear-scale-incr':.5,'ears/ear-lobe-incr':.45,'ears/ear-wing-incr':.35,'chin/chin-width-incr':.25,'neck/neck-scale-horiz-incr':.4,'neck/neck-double-incr':.5},
  skin='old_caucasian_male',brow='eyebrow010',browcol=(.50,.47,.44),iris=(.42,.52,.62,.35),sat=.98,hair='bald',crease=.7,beard=.022),
# fifty, showwoman: wide smile, strong make-up
'rosi':P({**F,'age':.74,'weight':.6,'muscle':.4},{'head/head-round':.3,'head/head-fat-incr':.18,'chin/chin-bones-decr':.2,'nose/nose-scale-horiz-incr':.12,'nose/nose-point-up':.25,'mouth/mouth-scale-horiz-incr':.45,'mouth/mouth-angles-up':.45,'mouth/mouth-lowerlip-volume-incr':.35,'mouth/mouth-laugh-lines-in':.5,
  'cheek/cheek-bones-incr':.45,'cheek/cheek-volume-incr':.25,'eyes/eye-scale-incr':.15,'eyes/eye-bag-incr':.35,'eyes/eye-eyefold-down':.3,'eyebrows/eyebrows-angle-up':.35,'eyebrows/eyebrows-trans-up':.25,'neck/neck-double-incr':.2},
  skin='middleage_caucasian_female',brow='eyebrow006',browcol=(.22,.09,.05),iris=(.34,.50,.38,.40),sat=1.0,browk=.8,hair='perm',size=1.09,line=FEMALE,crease=.5,lips=(.86,.24,.26),lash=2.2),
# seventy, old captain: long narrow face, deep eyes, weathered
'fiete':P(dict(age=.94,weight=.36,muscle=.55),{'head/head-rectangular':.35,'head/head-fat-decr':.35,'nose/nose-hump-incr':.35,'nose/nose-scale-vert-incr':.3,'nose/nose-width2-incr':.2,'nose/nose-trans-out':.15,'mouth/mouth-upperlip-volume-decr':.55,'mouth/mouth-laugh-lines-in':.8,'mouth/mouth-angles-up':.15,
  'cheek/cheek-bones-incr':.5,'cheek/cheek-volume-decr':.6,'cheek/cheek-inner-decr':.3,'eyes/eye-bag-incr':.8,'eyes/eye-height2-decr':.45,'eyes/eye-eyefold-down':.6,'eyes/eye-corner2-down':.35,'ears/ear-scale-incr':.45,'ears/ear-lobe-incr':.5,'eyebrows/eyebrows-trans-forward':.5,'chin/chin-prominent-incr':.2},
  skin='old_caucasian_male',brow='eyebrow010',browcol=(.62,.60,.58),iris=(.44,.56,.68,.45),sat=.9,hair='crop',line=RECEDE,crease=.85,beard=.028),
# late thirties, astronomer: fine face, tired from the nights
'selma':P({**F,'age':.6,'weight':.44},{'head/head-oval':.45,'head/head-scale-horiz-decr':.15,'neck/neck-scale-horiz-decr':.35,'nose/nose-scale-vert-incr':.2,'nose/nose-hump-incr':.25,'nose/nose-scale-horiz-decr':.1,'mouth/mouth-lowerlip-volume-incr':.3,'mouth/mouth-upperlip-volume-incr':.25,'mouth/mouth-angles-up':.12,
  'chin/chin-width-decr':.3,'chin/chin-bones-decr':.35,'cheek/cheek-bones-incr':.35,'eyes/eye-scale-incr':.3,'eyes/eye-bag-incr':.45,'eyes/eye-corner2-up':.12,'eyebrows/eyebrows-trans-down':.1},
  skin='middleage_caucasian_female',brow='eyebrow006',browcol=(.06,.04,.035),iris=(.24,.16,.10,.45),sat=1.02,browk=.95,hair='bob',size=1.09,line=FEMALE,crease=.25,lips=(.88,.52,.50),lash=1.9),
# mid twenties, lanky: ears that stick out, long nose, grin
'lasse':P(dict(age=.44,weight=.34,muscle=.46),{'head/head-oval':.35,'head/head-scale-horiz-decr':.25,'nose/nose-scale-vert-incr':.35,'nose/nose-point-up':.35,'nose/nose-width1-decr':.2,'mouth/mouth-scale-horiz-incr':.4,'mouth/mouth-angles-up':.35,'mouth/mouth-lowerlip-volume-incr':.2,'chin/chin-width-decr':.25,'chin/chin-height-incr':.2,
  'cheek/cheek-bones-incr':.2,'cheek/cheek-volume-decr':.3,'eyes/eye-scale-incr':.2,'eyes/eye-trans-out':.1,'ears/ear-wing-incr':.75,'ears/ear-scale-incr':.3,'eyebrows/eyebrows-trans-up':.35},
  skin='young_caucasian_male2',brow='eyebrow004',browcol=(.40,.28,.16),iris=(.46,.60,.70,.55),sat=1.0,hair='back',crease=.12),
# mid fifties, road builder: smooth, well fed, poster smile
'kessler':P(dict(age=.74,weight=.64,muscle=.5),{'head/head-square':.3,'head/head-fat-incr':.3,'forehead/forehead-scale-vert-incr':.25,'nose/nose-scale-horiz-incr':.15,'nose/nose-greek-incr':.3,'mouth/mouth-scale-horiz-incr':.35,'mouth/mouth-angles-up':.3,'mouth/mouth-upperlip-volume-decr':.3,'mouth/mouth-laugh-lines-in':.55,
  'chin/chin-cleft-incr':.5,'chin/chin-width-incr':.3,'chin/chin-prominent-incr':.25,'cheek/cheek-volume-incr':.3,'eyes/eye-bag-incr':.35,'eyes/eye-height2-decr':.35,'eyes/eye-trans-in':.12,'eyebrows/eyebrows-angle-up':.3,'neck/neck-double-incr':.35},
  skin='middleage_caucasian_male',brow='eyebrow012',browcol=(.16,.11,.08),iris=(.36,.38,.34,.2),sat=.95,hair='back',line=RECEDE,crease=.4),
}
