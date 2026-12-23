# The people with a head of their own. Targets are the CC0 face targets of MakeHuman; keys without l-/r- in eyes/cheek/ears get a small left/right difference.
# hair: crop back bob long tied perm bald   line: hairline as (degrees around the head, metres above the eyes)   iris: colour factor + saturation   crease: strength of the wrinkle scan
MALE=[[0,.071],[20,.071],[34,.073],[48,.060],[60,.038],[73,.008],[82,-.022],[90,-.018],[97,.022],[112,.012],[126,-.03],[145,-.066],[180,-.076]]
FEMALE=[[0,.066],[20,.064],[36,.058],[50,.046],[62,.026],[74,.002],[82,-.014],[90,-.004],[97,.022],[112,.012],[126,-.03],[145,-.062],[180,-.072]]
RECEDE=[[0,.092],[14,.090],[28,.098],[42,.086],[56,.050],[70,.012],[82,-.020],[90,-.016],[97,.022],[112,.012],[126,-.03],[145,-.066],[180,-.076]]
def P(info,look,**k):
    d=dict(info=dict(gender=1.,age=.56,muscle=.6,weight=.5,proportions=.6,height=.52),look=look,skin='toigo_light_skin_male_freckles',brow='eyebrow012',browcol=(.13,.085,.06),iris=(.66,.70,.74,.45),hair='crop',line=MALE,crease=.42,lips=None,lash=1.2);d['info'].update(info);d.update(k);return d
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
  'cheek/cheek-volume-incr':.3,'cheek/cheek-trans-down':.35,'eyes/eye-bag-incr':.6,'eyes/eye-eyefold-down':.5,'eyes/eye-corner2-down':.35,'ears/ear-lobe-incr':.5,'ears/ear-scale-incr':.15,'neck/neck-double-incr':.35,'chin/chin-width-decr':.1},
  skin='old_caucasian_female',brow='eyebrow009',browcol=(.42,.38,.35),iris=(.62,.74,.92,.5),hair='perm',line=FEMALE,crease=.75,lips=(1.02,.86,.86)),
# mid fifties, broad, broken nose, full beard
'ede':P(dict(age=.78,weight=.76,muscle=.7),{'head/head-square':.4,'head/head-fat-incr':.45,'head/head-scale-horiz-incr':.12,'nose/nose-volume-incr':.45,'nose/nose-width2-incr':.45,'nose/nose-hump-incr':.5,'nose/nose-flaring-incr':.25,'nose/nose-trans-out':.2,'eyebrows/eyebrows-trans-forward':.45,'mouth/mouth-laugh-lines-in':.4,'mouth/mouth-angles-up':.12,
  'cheek/cheek-volume-incr':.35,'eyes/eye-bag-incr':.6,'eyes/eye-scale-decr':.15,'eyes/eye-corner2-down':.3,'ears/ear-scale-incr':.3,'ears/ear-wing-incr':.25,'chin/chin-width-incr':.4,'neck/neck-scale-horiz-incr':.45,'neck/neck-double-incr':.3},
  skin='middleage_caucasian_male',brow='eyebrow010',browcol=(.20,.17,.15),iris=(.62,.66,.55,.4),hair='bald',crease=.6),
# thin, sharp, restless
'kralle':P(dict(age=.6,weight=.26,muscle=.5),{'head/head-triangular':.0,'head/head-invertedtriangular':.45,'head/head-fat-decr':.6,'head/head-scale-horiz-decr':.35,'nose/nose-scale-depth-incr':.35,'nose/nose-hump-incr':.7,'nose/nose-point-down':.4,'nose/nose-width1-decr':.3,'mouth/mouth-scale-horiz-incr':.3,'mouth/mouth-upperlip-volume-decr':.45,'mouth/mouth-angles-up':.2,
  'chin/chin-width-decr':.4,'chin/chin-prominent-incr':.45,'chin/chin-triangle':.3,'cheek/cheek-bones-incr':.65,'cheek/cheek-volume-decr':.7,'cheek/cheek-inner-decr':.4,'eyes/eye-bag-incr':.5,'eyes/eye-trans-in':.15,'eyes/eye-height2-decr':.3,'ears/ear-wing-incr':.4,'eyebrows/eyebrows-angle-up':.35},
  skin='young_caucasian_male',brow='eyebrow004',browcol=(.10,.07,.06),iris=(.60,.70,.42,.6),crease=.6),
# late thirties, weathered at sea, strong jaw
'jo':P({**F,'age':.6,'weight':.45,'muscle':.6},{'head/head-oval':.3,'head/head-square':.15,'nose/nose-hump-incr':.15,'nose/nose-scale-vert-incr':.1,'mouth/mouth-scale-horiz-incr':.2,'mouth/mouth-lowerlip-volume-incr':.2,'chin/chin-width-incr':.2,'chin/chin-prominent-incr':.15,'cheek/cheek-bones-incr':.5,'cheek/cheek-volume-decr':.25,'eyes/eye-eyefold-down':.2,'eyes/eye-corner2-up':.1,'eyebrows/eyebrows-trans-down':.12},
  skin='middleage_caucasian_female',brow='eyebrow009',browcol=(.24,.12,.07),iris=(.52,.78,.55,.7),hair='long',line=FEMALE,crease=.35,lips=(1.02,.80,.78)),
# mid twenties, soft face, made up
'voltage':P({**F,'age':.45,'weight':.42},{'head/head-invertedtriangular':.2,'head/head-oval':.3,'nose/nose-scale-horiz-decr':.3,'nose/nose-point-up':.3,'nose/nose-scale-vert-decr':.15,'mouth/mouth-upperlip-volume-incr':.4,'mouth/mouth-lowerlip-volume-incr':.4,'mouth/mouth-cupidsbow-incr':.3,'chin/chin-width-decr':.25,'cheek/cheek-bones-incr':.35,'eyes/eye-scale-incr':.2,'eyes/eye-corner2-up':.3,'eyebrows/eyebrows-angle-up':.2},
  skin='young_caucasian_female',brow='eyebrow006',browcol=(.07,.07,.08),iris=(.75,.85,1.05,.8),hair='bob',line=FEMALE,crease=.1,lips=(.62,.30,.42),lash=2.2),
# late forties, tired, upright
'brandl':P({**F,'age':.68,'weight':.46},{'head/head-rectangular':.35,'head/head-fat-decr':.15,'nose/nose-scale-vert-incr':.25,'nose/nose-greek-incr':.3,'nose/nose-width1-decr':.15,'mouth/mouth-upperlip-volume-decr':.25,'mouth/mouth-angles-down':.2,'mouth/mouth-laugh-lines-in':.35,'chin/chin-height-incr':.2,'chin/chin-prominent-incr':.12,'cheek/cheek-bones-incr':.45,'cheek/cheek-volume-decr':.35,'eyes/eye-bag-incr':.4,'eyes/eye-eyefold-down':.35,'eyebrows/eyebrows-trans-down':.2},
  skin='middleage_caucasian_female',brow='eyebrow009',browcol=(.16,.10,.07),iris=(.55,.60,.68,.35),hair='tied',line=FEMALE,crease=.5,lips=(1.,.84,.82)),
# seventy, patriarch: long face, hawk nose
'falkenhorst':P(dict(age=.92,weight=.42,muscle=.5),{'head/head-rectangular':.5,'head/head-scale-vert-incr':.1,'forehead/forehead-scale-vert-incr':.2,'nose/nose-curve-convex':.6,'nose/nose-hump-incr':.55,'nose/nose-scale-depth-incr':.3,'nose/nose-point-down':.35,'nose/nose-width1-decr':.2,'eyebrows/eyebrows-trans-forward':.4,'eyebrows/eyebrows-angle-up':.25,'mouth/mouth-upperlip-volume-decr':.5,'mouth/mouth-lowerlip-volume-decr':.25,'mouth/mouth-angles-down':.35,'mouth/mouth-laugh-lines-in':.6,
  'chin/chin-prominent-incr':.35,'chin/chin-height-incr':.25,'chin/chin-cleft-incr':.35,'cheek/cheek-bones-incr':.6,'cheek/cheek-volume-decr':.55,'eyes/eye-bag-incr':.6,'eyes/eye-eyefold-down':.55,'eyes/eye-height2-decr':.25,'ears/ear-scale-incr':.3,'ears/ear-lobe-incr':.4},
  skin='old_caucasian_male',brow='eyebrow010',browcol=(.45,.43,.42),iris=(.70,.80,.95,.35),hair='back',line=RECEDE,crease=.7),
}
